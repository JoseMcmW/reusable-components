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

/** Authenticated: asks for a link to confirm `newEmail`, proving the current password. */
export const changeEmailSchema = z.object({ newEmail: emailSchema, password: currentPasswordSchema });
export type ChangeEmailInput = z.infer<typeof changeEmailSchema>;

/** Public: the token of the link plus the current password of the account, as in the email verification. */
export const confirmEmailChangeSchema = verifyEmailSchema;
export type ConfirmEmailChangeInput = z.infer<typeof confirmEmailChangeSchema>;

export const authConfigSchema = z.object({ googleEnabled: z.boolean() });
export type AuthConfig = z.infer<typeof authConfigSchema>;

export const csrfResponseSchema = z.object({ csrfToken: z.string().min(1) });
export type CsrfResponse = z.infer<typeof csrfResponseSchema>;
