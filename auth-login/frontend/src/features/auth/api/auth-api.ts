import {
  authConfigSchema,
  publicUserSchema,
  type AuthConfig,
  type EmailOnlyInput,
  type LoginInput,
  type PublicUser,
  type RegisterInput,
  type ResetPasswordInput,
  type VerifyEmailInput,
} from '@auth-login/contract';
import { isApiError } from '@/shared/lib/api-error';
import { http, resetCsrfToken } from '@/shared/lib/http';

/** null when there is no valid session. */
export async function fetchMe(): Promise<PublicUser | null> {
  try {
    const { data } = await http.get('/auth/me');
    return publicUserSchema.parse(data.user);
  } catch (error) {
    if (isApiError(error, 'UNAUTHENTICATED')) return null;
    throw error;
  }
}

export async function fetchAuthConfig(): Promise<AuthConfig> {
  const { data } = await http.get('/auth/config');
  return authConfigSchema.parse(data);
}

/** Full page navigation: the backend runs the whole OAuth flow. */
export const googleSignInUrl = (returnTo: string) => `/api/auth/google?${new URLSearchParams({ returnTo })}`;

export async function login(input: LoginInput): Promise<PublicUser> {
  const { data } = await http.post('/auth/login', input);
  resetCsrfToken();
  return publicUserSchema.parse(data.user);
}

export async function logout(): Promise<void> {
  await http.post('/auth/logout');
  resetCsrfToken();
}

export async function register(input: RegisterInput): Promise<void> {
  await http.post('/auth/register', input);
}

export async function verifyEmail(input: VerifyEmailInput): Promise<void> {
  await http.post('/auth/email/verify', input);
}

export async function resendVerification(input: EmailOnlyInput): Promise<void> {
  await http.post('/auth/email/resend', input);
}

export async function forgotPassword(input: EmailOnlyInput): Promise<void> {
  await http.post('/auth/password/forgot', input);
}

export async function resetPassword(input: ResetPasswordInput): Promise<void> {
  await http.post('/auth/password/reset', input);
  // Every session of the user is closed, including a current one
  resetCsrfToken();
}
