import { emailSchema, passwordSchema } from '@auth-login/contract';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type Env, isPublishedSecret } from '../../../config/env.schema.js';
import { SessionRepository } from '../data/session.repository.js';
import { TransactionRunner } from '../data/transaction.js';
import { UserRepository } from '../data/user.repository.js';
import { OneTimeTokenService } from './one-time-token.service.js';
import { PasswordHasher } from './password-hasher.js';

/** `unchanged`: it already was a verified admin, and the password given was ignored. */
export type AdminSeedOutcome = 'created' | 'promoted' | 'unchanged';

/** Creates the first administrator. Idempotent. */
@Injectable()
export class AdminSeedService {
  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionRepository,
    private readonly tokens: OneTimeTokenService,
    private readonly transactions: TransactionRunner,
    private readonly hasher: PasswordHasher,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async ensureAdmin(rawEmail: string, rawPassword: string): Promise<AdminSeedOutcome> {
    const email = emailSchema.parse(rawEmail);
    let user = await this.users.findByEmail(email);
    if (!user) {
      const passwordHash = await this.hashPassword(rawPassword);
      const created = await this.users.create({ email, passwordHash, emailVerifiedAt: new Date(), role: 'admin' });
      if (created) return 'created';
      user = await this.users.findByEmail(email);
      if (!user) throw new Error('The account disappeared while seeding; run the seed again');
    }
    if (user.role === 'admin' && user.emailVerifiedAt) return 'unchanged';
    await this.promote(user.id, email, await this.hashPassword(rawPassword));
    return 'promoted';
  }

  /**
   * Whoever registered the account may not be the administrator: the password is replaced, and the
   * sessions and pending tokens obtained with the previous one end.
   */
  private promote(userId: string, email: string, passwordHash: string): Promise<void> {
    return this.transactions.run(async (tx) => {
      if ((await this.users.lock(userId, tx))?.email !== email) {
        throw new Error('The account changed its email while seeding; run the seed again');
      }
      await this.users.setPasswordHash(userId, passwordHash, tx);
      await this.users.markEmailVerified(userId, new Date(), tx);
      await this.users.setRole(userId, 'admin', tx);
      await this.sessions.deleteAllForUser(userId, tx);
      await this.tokens.invalidateAll(userId, tx);
    });
  }

  private async hashPassword(rawPassword: string): Promise<string> {
    if (this.config.get('NODE_ENV', { infer: true }) === 'production' && isPublishedSecret(rawPassword)) {
      throw new Error('ADMIN_PASSWORD must not be the value of .env.example when NODE_ENV=production');
    }
    return this.hasher.hash(passwordSchema.parse(rawPassword));
  }
}
