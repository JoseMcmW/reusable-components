import type { PublicUser } from '@auth-login/contract';
import type { UserRecord } from '../data/user.repository.js';

/** Picks the fields explicitly: the password hash never leaves the application layer. */
export const toPublicUser = (user: UserRecord): PublicUser => ({
  id: user.id,
  email: user.email,
  role: user.role,
  emailVerified: user.emailVerifiedAt !== null,
  hasPassword: user.passwordHash !== null,
});
