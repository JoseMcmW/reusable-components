import { delay, http, HttpResponse } from 'msw';
import type { ErrorCode, ErrorDetail, PublicUser } from '@auth-login/contract';

/**
 * In-memory imitation of the API contract, shared by the tests and by `npm run dev:mock`.
 * Special inputs: password "wrong-password" (login, email verification and email change), emails starting with "unverified", "limited"
 * or "admin", and the one-time token "valid-token" (any other token is rejected).
 */
export interface MockState {
  user: PublicUser | null;
  googleEnabled: boolean;
  /** Incremented to invalidate the CSRF tokens already issued. */
  csrfVersion: number;
}

export const initialState = (): MockState => ({ user: null, googleEnabled: true, csrfVersion: 1 });

export const csrfTokenOf = (state: MockState) => `csrf-${state.csrfVersion}`;

export const mockUser = (email: string, role: PublicUser['role'] = 'user'): PublicUser => ({
  id: '0190a000-0000-7000-8000-000000000001',
  email,
  role,
  emailVerified: true,
  hasPassword: true,
});

const statusByCode: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  INVALID_OR_EXPIRED_TOKEN: 400,
  UNAUTHENTICATED: 401,
  INVALID_CREDENTIALS: 401,
  EMAIL_NOT_VERIFIED: 403,
  CSRF_INVALID: 403,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
};

export function apiError(code: ErrorCode, details?: ErrorDetail[]) {
  return HttpResponse.json(
    { error: { code, message: code, details } },
    { status: statusByCode[code], headers: code === 'RATE_LIMITED' ? { 'Retry-After': '120' } : undefined },
  );
}

const accepted = () => HttpResponse.json({ status: 'accepted' }, { status: 202 });
const noContent = () => new HttpResponse(null, { status: 204 });

type Body = Record<string, string>;

export function createHandlers(state: MockState, { delayMs = 0, onChange = () => {} } = {}) {
  const get = (path: string, resolve: () => Response) =>
    http.get(`*/api${path}`, async () => {
      if (delayMs) await delay(delayMs);
      return resolve();
    });

  /** Every POST requires the CSRF token, as in the real API. */
  const post = (path: string, resolve: (body: Body) => Response) =>
    http.post(`*/api${path}`, async ({ request }) => {
      if (delayMs) await delay(delayMs);
      if (request.headers.get('X-CSRF-Token') !== csrfTokenOf(state)) return apiError('CSRF_INVALID');
      const text = await request.text();
      const response = resolve(text ? (JSON.parse(text) as Body) : {});
      onChange();
      return response;
    });

  const sendLink = ({ email }: Body) => (email?.startsWith('limited') ? apiError('RATE_LIMITED') : accepted());
  const consumeToken = ({ token }: Body) =>
    token === 'valid-token' ? noContent() : apiError('INVALID_OR_EXPIRED_TOKEN');

  // A wrong password does not consume the token
  const consumeTokenWithPassword = (body: Body) => {
    if (!body.password) return apiError('VALIDATION_ERROR', [{ path: 'password', message: 'Required' }]);
    if (body.token !== 'valid-token') return consumeToken(body);
    return body.password === 'wrong-password' ? apiError('INVALID_CREDENTIALS') : consumeToken(body);
  };

  return [
    get('/auth/config', () => HttpResponse.json({ googleEnabled: state.googleEnabled })),
    get('/auth/csrf', () => HttpResponse.json({ csrfToken: csrfTokenOf(state) })),
    get('/auth/me', () => (state.user ? HttpResponse.json({ user: state.user }) : apiError('UNAUTHENTICATED'))),
    get('/admin/ping', () => {
      if (!state.user) return apiError('UNAUTHENTICATED');
      return state.user.role === 'admin' ? HttpResponse.json({ ok: true }) : apiError('FORBIDDEN');
    }),
    post('/auth/login', ({ email = '', password }) => {
      if (email.startsWith('limited')) return apiError('RATE_LIMITED');
      if (password === 'wrong-password') return apiError('INVALID_CREDENTIALS');
      if (email.startsWith('unverified')) return apiError('EMAIL_NOT_VERIFIED');
      state.user = mockUser(email, email.startsWith('admin') ? 'admin' : 'user');
      state.csrfVersion += 1;
      return HttpResponse.json({ user: state.user });
    }),
    post('/auth/logout', () => {
      state.user = null;
      state.csrfVersion += 1;
      return noContent();
    }),
    post('/auth/register', sendLink),
    post('/auth/email/resend', sendLink),
    post('/auth/password/forgot', sendLink),
    post('/auth/email/verify', consumeTokenWithPassword),
    post('/auth/password/reset', (body) => {
      const response = consumeToken(body);
      if (response.ok) state.user = null;
      return response;
    }),
    post('/auth/email/change', ({ newEmail = '', password }) => {
      if (!state.user) return apiError('UNAUTHENTICATED');
      if (!state.user.hasPassword) return apiError('FORBIDDEN');
      if (password === 'wrong-password') return apiError('INVALID_CREDENTIALS');
      return sendLink({ email: newEmail });
    }),
    post('/auth/email/change/confirm', consumeTokenWithPassword),
  ];
}
