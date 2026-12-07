import { http as mock, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { apiError, csrfTokenOf } from '@/mocks/handlers';
import { api, recordRequests, server } from '@/test/server';
import { texts } from '../content/texts';
import { ApiError } from './api-error';
import { errorMessage } from './error-messages';
import { http } from './http';

const calls = (requests: { call: string }[]) => requests.map(({ call }) => call);

describe('CSRF', () => {
  it('fetches the token once and sends it on state changing requests', async () => {
    const requests = recordRequests();

    await http.post('/auth/password/forgot', { email: 'a@example.com' });
    await http.post('/auth/password/forgot', { email: 'a@example.com' });

    expect(calls(requests)).toEqual([
      'GET /api/auth/csrf',
      'POST /api/auth/password/forgot',
      'POST /api/auth/password/forgot',
    ]);
    expect(requests[1]?.csrf).toBe(csrfTokenOf(api));
  });

  it('shares one token request between concurrent requests', async () => {
    const requests = recordRequests();

    await Promise.all([http.post('/auth/password/forgot', {}), http.post('/auth/email/resend', {})]);

    expect(calls(requests).filter((call) => call === 'GET /api/auth/csrf')).toHaveLength(1);
  });

  it('sends no token on reads', async () => {
    const requests = recordRequests();

    await http.get('/auth/config');

    expect(requests).toEqual([{ call: 'GET /api/auth/config', csrf: null }]);
  });

  it('renews a rejected token and retries once, keeping the body', async () => {
    await http.post('/auth/password/forgot', {});
    api.csrfVersion += 1;
    const requests = recordRequests();

    const response = await http.post('/auth/password/forgot', { email: 'a@example.com' });

    expect(response.status).toBe(202);
    expect(calls(requests)).toEqual([
      'POST /api/auth/password/forgot',
      'GET /api/auth/csrf',
      'POST /api/auth/password/forgot',
    ]);
    expect(requests[2]?.csrf).toBe(csrfTokenOf(api));
    expect(requests[2]?.body).toEqual({ email: 'a@example.com' });
  });

  it('gives up after one retry', async () => {
    server.use(mock.post('*/api/auth/logout', () => apiError('CSRF_INVALID')));
    const requests = recordRequests();

    await expect(http.post('/auth/logout')).rejects.toMatchObject({ code: 'CSRF_INVALID' });

    expect(calls(requests).filter((call) => call === 'POST /api/auth/logout')).toHaveLength(2);
  });

  it('does not retry other errors', async () => {
    server.use(mock.post('*/api/auth/logout', () => apiError('FORBIDDEN')));
    const requests = recordRequests();

    await expect(http.post('/auth/logout')).rejects.toMatchObject({ code: 'FORBIDDEN' });

    expect(calls(requests)).toEqual(['GET /api/auth/csrf', 'POST /api/auth/logout']);
  });

  it('does not cache a failed token request', async () => {
    server.use(mock.get('*/api/auth/csrf', () => apiError('INTERNAL_ERROR'), { once: true }));

    await expect(http.post('/auth/logout')).rejects.toMatchObject({ code: 'INTERNAL_ERROR' });
    await expect(http.post('/auth/logout')).resolves.toMatchObject({ status: 204 });
  });
});

describe('errors', () => {
  const failure = () => http.get('/auth/me').catch((error: unknown) => error);

  it('exposes the code and the waiting time', async () => {
    server.use(mock.get('*/api/auth/me', () => apiError('RATE_LIMITED')));

    const error = await failure();

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: 'RATE_LIMITED', retryAfterSeconds: 120 });
    expect(errorMessage(error)).toBe(`${texts.errors.RATE_LIMITED} ${texts.retryHint.minutes(2)}`);
  });

  it('treats a response outside the contract as an internal error', async () => {
    server.use(mock.get('*/api/auth/me', () => new HttpResponse('<html>Bad gateway</html>', { status: 502 })));

    expect(await failure()).toMatchObject({ code: 'INTERNAL_ERROR' });
  });

  it('reports an unreachable server', async () => {
    server.use(mock.get('*/api/auth/me', () => HttpResponse.error()));

    expect(await failure()).toMatchObject({ code: 'NETWORK_ERROR' });
  });
});
