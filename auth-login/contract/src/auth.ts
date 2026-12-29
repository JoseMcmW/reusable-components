import { z } from './zod.js';
import { emailSchema, PASSWORD_MAX_LENGTH, passwordSchema } from './common.js';

const oneTimeTokenSchema = z.string().min(1).max(256);

export const registerSchema = z.object({ email: emailSchema, password: passwordSchema });
export type RegisterInput = z.infer<typeof registerSchema>;

/** An existing password being checked: no minimum length policy; the maximum still protects the hash. */
const currentPasswordSchema = z.string().min(1).max(PASSWORD_MAX_LENGTH);

export const loginSchema = z.object({ email: emailSchema, password: currentPasswordSchema });
export type LoginInput = z.infer<typeof loginSchema>;

export const emailOnlySchema = z.object({ email: emailSchema });
export type EmailOnlyInput = z.infer<typeof emailOnlySchema>;

export const verifyEmailSchema = z.object({ token: oneTimeTokenSchema, password: currentPasswordSchema });
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

export const resetPasswordSchema = z.object({ token: oneTimeTokenSchema, password: passwordSchema });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const tokenSchema = z.object({ token: oneTimeTokenSchema });
export type TokenInput = z.infer<typeof tokenSchema>;

/** Authenticated: asks for a link to confirm `newEmail`, proving the current password. */
export const changeEmailSchema = z.object({ newEmail: emailSchema, password: currentPasswordSchema });
export type ChangeEmailInput = z.infer<typeof changeEmailSchema>;

export const authConfigSchema = z.object({ googleEnabled: z.boolean() });
export type AuthConfig = z.infer<typeof authConfigSchema>;

export const csrfResponseSchema = z.object({ csrfToken: z.string().min(1) });
export type CsrfResponse = z.infer<typeof csrfResponseSchema>;
