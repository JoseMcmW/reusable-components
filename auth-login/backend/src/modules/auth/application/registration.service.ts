import type { RegisterInput } from '@auth-login/contract';
import { Injectable } from '@nestjs/common';
import { BackgroundTasks } from '../../../common/background/background-tasks.js';
import { AuthMailer } from '../../mail/application/auth-mailer.js';
import { UserRepository, type UserRecord } from '../data/user.repository.js';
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
  ) {}

  async register({ email, password }: RegisterInput): Promise<void> {
    const passwordHash = await this.hasher.hash(password);
    this.background.run('register', () => this.completeRegistration(email, passwordHash));
  }

  async verifyEmail(token: string): Promise<void> {
    await this.tokens.consume(token, 'email_verification', (userId, tx) =>
      this.users.markEmailVerified(userId, new Date(), tx),
    );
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
    const token = await this.tokens.issue(user.id, 'email_verification');
    await this.mailer.sendVerification(user.email, token);
  }
}
