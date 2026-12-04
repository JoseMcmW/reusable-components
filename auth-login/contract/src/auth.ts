import { z } from 'zod';
import { emailSchema, PASSWORD_MAX_LENGTH, passwordSchema } from './common.js';

const oneTimeTokenSchema = z.string().min(1).max(256);

export const registerSchema = z.object({ email: emailSchema, password: passwordSchema });
export type RegisterInput = z.infer<typeof registerSchema>;

/** No minimum length policy on login; the maximum still protects the password hash. */
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const emailOnlySchema = z.object({ email: emailSchema });
export type EmailOnlyInput = z.infer<typeof emailOnlySchema>;

export const tokenSchema = z.object({ token: oneTimeTokenSchema });
export type TokenInput = z.infer<typeof tokenSchema>;

export const resetPasswordSchema = z.object({ token: oneTimeTokenSchema, password: passwordSchema });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const authConfigSchema = z.object({ googleEnabled: z.boolean() });
export type AuthConfig = z.infer<typeof authConfigSchema>;

export const csrfResponseSchema = z.object({ csrfToken: z.string().min(1) });
export type CsrfResponse = z.infer<typeof csrfResponseSchema>;
