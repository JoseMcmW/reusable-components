import {
  authConfigSchema,
  publicUserSchema,
  type AuthConfig,
  type ChangeEmailInput,
  type EmailOnlyInput,
  type LoginInput,
  type PublicUser,
  type RegisterInput,
  type ResetPasswordInput,
  type ConfirmEmailChangeInput,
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

/** Signed in: sends a confirmation link to the new address. The answer is the same for any address. */
export async function changeEmail(input: ChangeEmailInput): Promise<void> {
  await http.post('/auth/email/change', input);
}

/** The link and the password are the proof: the session of the browser, if it is the account's, stays open. */
export async function confirmEmailChange(input: ConfirmEmailChangeInput): Promise<void> {
  await http.post('/auth/email/change/confirm', input);
}

export async function resetPassword(input: ResetPasswordInput): Promise<void> {
  await http.post('/auth/password/reset', input);
  // Every session of the user is closed, including a current one
  resetCsrfToken();
}
