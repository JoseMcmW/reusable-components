import { Injectable, Logger } from '@nestjs/common';

export type AuthEvent =
  | 'login_succeeded'
  | 'login_failed'
  | 'email_verified'
  | 'password_changed'
  | 'google_linked'
  /** Google took over an account whose email nobody had verified: its password and sessions ended. */
  | 'google_claimed';

/** One log line per event worth following in production. Only the id of the user: no addresses, tokens or IPs. */
@Injectable()
export class AuthEvents {
  private readonly logger = new Logger(AuthEvents.name);

  /** Without `userId`: a login with an email that has no account. */
  record(event: AuthEvent, userId?: string): void {
    this.logger.log(userId ? `${event} user=${userId}` : event);
  }
}
