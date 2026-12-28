import { z } from './zod.js';

export const roleSchema = z.enum(['user', 'admin']);
export type Role = z.infer<typeof roleSchema>;

export const publicUserSchema = z.object({
  id: z.string(),
  email: z.string(),
  role: roleSchema,
  emailVerified: z.boolean(),
  hasPassword: z.boolean(),
});
export type PublicUser = z.infer<typeof publicUserSchema>;
