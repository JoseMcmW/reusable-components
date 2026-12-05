import type { Role } from '@auth-login/contract';
import type { Request } from 'express';

/** Identity that `SessionGuard` leaves on the request. */
export interface AuthenticatedUser {
  id: string;
  email: string;
  role: Role;
}

export type AuthenticatedRequest = Request & { user?: AuthenticatedUser };
