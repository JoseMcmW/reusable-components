import type { ResetPasswordInput } from '@auth-login/contract';
import { Injectable } from '@nestjs/common';
import { BackgroundTasks } from '../../../common/background/background-tasks.js';
import { AuthMailer } from '../../mail/application/auth-mailer.js';
import { SessionRepository } from '../data/session.repository.js';
import { UserRepository } from '../data/user.repository.js';
import { AuthEvents } from './auth-events.js';
import { OneTimeTokenService } from './one-time-token.service.js';
import { PasswordHasher } from './password-hasher.js';

@Injectable()
export class PasswordResetService {
  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionRepository,
    private readonly tokens: OneTimeTokenService,
    private readonly hasher: PasswordHasher,
    private readonly mailer: AuthMailer,
    private readonly background: BackgroundTasks,
    private readonly events: AuthEvents,
  ) {}

  /** Same response and timing whether or not the account exists: all the work happens afterwards. */
  requestReset(email: string): void {
    this.background.run('password reset request', async () => {
      const user = await this.users.findByEmail(email);
      if (!user) return;
      const token = await this.tokens.issue(user, 'password_reset');
      if (token) await this.mailer.sendPasswordReset(user.email, token);
    });
  }

  /**
   * Proves control of the mailbox: verifies the email and ends every session and pending token. The owner
   * is told by email, in case it was someone else with access to the mailbox.
   */
  async reset({ token, password }: ResetPasswordInput): Promise<void> {
    const passwordHash = await this.hasher.hash(password);
    const ownerId = await this.tokens.consume(token, 'password_reset', async (userId, tx) => {
      await this.users.setPasswordHash(userId, passwordHash, tx);
      await this.users.markEmailVerified(userId, new Date(), tx);
      await this.sessions.deleteAllForUser(userId, tx);
      await this.tokens.invalidateAll(userId, tx);
    });
    this.events.record('password_changed', ownerId);
    this.background.run('password changed notice', async () => {
      const user = await this.users.findById(ownerId);
      if (user) await this.mailer.sendPasswordChanged(user.email);
    });
  }
}
