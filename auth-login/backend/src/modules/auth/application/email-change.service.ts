import type { ChangeEmailInput, TokenInput } from '@auth-login/contract';
import { Injectable } from '@nestjs/common';
import { BackgroundTasks } from '../../../common/background/background-tasks.js';
import { sha256Hex } from '../../../common/crypto/tokens.js';
import { AppError } from '../../../common/errors/app-error.js';
import { AuthMailer } from '../../mail/application/auth-mailer.js';
import { SessionRepository } from '../data/session.repository.js';
import { UserRepository } from '../data/user.repository.js';
import { AuthEvents } from './auth-events.js';
import { OneTimeTokenService } from './one-time-token.service.js';
import { PasswordHasher } from './password-hasher.js';

/**
 * Change of the account email: the password proves who asks, and a link sent to the NEW address proves
 * that its owner agrees. Nothing here may reveal whether the new address already has an account.
 */
@Injectable()
export class EmailChangeService {
  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionRepository,
    private readonly tokens: OneTimeTokenService,
    private readonly hasher: PasswordHasher,
    private readonly mailer: AuthMailer,
    private readonly background: BackgroundTasks,
    private readonly events: AuthEvents,
  ) {}

  /**
   * A wrong password and an account without password are the only visible failures, and both are about
   * the caller's own account. Whatever depends on the new address happens after the response, and a
   * pending request is replaced even when the address is not usable, so that its link cannot tell.
   */
  async request(userId: string, { newEmail, password }: ChangeEmailInput): Promise<void> {
    const user = await this.users.findById(userId);
    if (!user) throw new AppError('UNAUTHENTICATED');
    // Created with Google and never given a password: password recovery gives it one first
    if (!user.passwordHash) throw new AppError('FORBIDDEN');
    if (!(await this.hasher.verify(user.passwordHash, password))) throw new AppError('INVALID_CREDENTIALS');

    this.background.run('email change request', async () => {
      const token = await this.tokens.issue(user.id, 'email_change', newEmail);
      // Nothing is sent to an address of another account (or to the current one)
      if (newEmail === user.email || (await this.users.findByEmail(newEmail))) return;
      await this.mailer.sendEmailChange(newEmail, token);
    });
  }

  /**
   * Using the link is what changes the address, which counts as verified. Every other session and
   * pending token of the account ends (also the ones of the old mailbox); the session making this request,
   * if it belongs to the same user, stays. The previous address is told afterwards.
   */
  async confirm({ token }: TokenInput, currentSessionToken: string | undefined): Promise<void> {
    const keep = currentSessionToken ? sha256Hex(currentSessionToken) : undefined;
    let change: { from: string; to: string } | undefined;

    const ownerId = await this.tokens.consume(token, 'email_change', async (userId, tx, { newEmail }) => {
      const user = await this.users.findById(userId, tx);
      // The address may have been taken since the link was sent
      if (!user || !newEmail || !(await this.users.setEmail(userId, newEmail, new Date(), tx))) {
        throw new AppError('INVALID_OR_EXPIRED_TOKEN');
      }
      await this.sessions.deleteOthersForUser(userId, keep, tx);
      await this.tokens.invalidateAll(userId, tx);
      change = { from: user.email, to: newEmail };
    });

    this.events.record('email_changed', ownerId);
    this.background.run('email change notice', async () => {
      if (change) await this.mailer.sendEmailChanged(change.from, change.to);
    });
  }
}
