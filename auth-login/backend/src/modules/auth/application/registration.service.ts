import type { RegisterInput, VerifyEmailInput } from '@auth-login/contract';
import { Injectable } from '@nestjs/common';
import { BackgroundTasks } from '../../../common/background/background-tasks.js';
import { AppError } from '../../../common/errors/app-error.js';
import { AuthMailer } from '../../mail/application/auth-mailer.js';
import { UserRepository, type UserRecord } from '../data/user.repository.js';
import { AuthEvents } from './auth-events.js';
import { OneTimeTokenService } from './one-time-token.service.js';
import { PasswordHasher } from './password-hasher.js';

/**
 * Registration and email verification. Nothing here may reveal whether an account exists: the password
 * is always hashed and everything that depends on the account happens after the response.
 */
@Injectable()
export class RegistrationService {
  constructor(
    private readonly users: UserRepository,
    private readonly tokens: OneTimeTokenService,
    private readonly hasher: PasswordHasher,
    private readonly mailer: AuthMailer,
    private readonly background: BackgroundTasks,
    private readonly events: AuthEvents,
  ) {}

  async register({ email, password }: RegisterInput): Promise<void> {
    const passwordHash = await this.hasher.hash(password);
    this.background.run('register', () => this.completeRegistration(email, passwordHash));
  }

  /**
   * The link proves control of the mailbox and the password proves who registered, so that nobody can
   * make the owner of an email activate an account with a password chosen by someone else. A wrong
   * password leaves the token usable.
   */
  async verifyEmail({ token, password }: VerifyEmailInput): Promise<void> {
    const ownerId = await this.tokens.ownerOf(token, 'email_verification');
    const user = await this.users.findById(ownerId);
    if (!(await this.hasher.verify(user?.passwordHash ?? null, password))) throw new AppError('INVALID_CREDENTIALS');
    // Every change of password annuls the pending tokens, so this fails if it changed meanwhile
    await this.tokens.consume(token, 'email_verification', (userId, tx) =>
      this.users.markEmailVerified(userId, new Date(), tx),
    );
    this.events.record('email_verified', ownerId);
  }

  resendVerification(email: string): void {
    this.background.run('resend verification', async () => {
      const user = await this.users.findByEmail(email);
      if (user && !user.emailVerifiedAt) await this.sendVerification(user);
    });
  }

  private async completeRegistration(email: string, passwordHash: string): Promise<void> {
    const created = await this.users.create({ email, passwordHash, emailVerifiedAt: null, role: 'user' });
    if (created) return this.sendVerification(created);

    // The existing account is never modified
    const existing = await this.users.findByEmail(email);
    if (!existing) return;
    if (existing.emailVerifiedAt) return this.mailer.sendAlreadyRegistered(existing.email);
    return this.sendVerification(existing);
  }

  private async sendVerification(user: UserRecord): Promise<void> {
    const token = await this.tokens.issue(user, 'email_verification');
    if (token) await this.mailer.sendVerification(user.email, token);
  }
}
