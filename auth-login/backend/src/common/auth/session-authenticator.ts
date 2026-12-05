import type { AuthenticatedUser } from './authenticated-user.js';

/** Port that resolves the session cookie; implemented by the auth module. */
export abstract class SessionAuthenticator {
  abstract authenticate(sessionToken: string): Promise<AuthenticatedUser | null>;
}
