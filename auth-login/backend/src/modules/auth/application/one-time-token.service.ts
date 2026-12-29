import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomToken, sha256Hex } from '../../../common/crypto/tokens.js';
import { AppError } from '../../../common/errors/app-error.js';
import type { Env } from '../../../config/env.schema.js';
import { type AuthTokenRecord, AuthTokenRepository, type TokenType } from '../data/auth-token.repository.js';
import { type Transaction, TransactionRunner } from '../data/transaction.js';
import { UserRepository, type UserRecord } from '../data/user.repository.js';

/** Single-use tokens for email verification, password recovery and email change. */
@Injectable()
export class OneTimeTokenService {
  private readonly lifetimeMs: Record<TokenType, number>;

  constructor(
    private readonly tokens: AuthTokenRepository,
    private readonly users: UserRepository,
    private readonly transactions: TransactionRunner,
    config: ConfigService<Env, true>,
  ) {
    this.lifetimeMs = {
      email_verification: config.get('EMAIL_VERIFICATION_TTL_HOURS', { infer: true }) * 60 * 60 * 1000,
      password_reset: config.get('PASSWORD_RESET_TTL_MINUTES', { infer: true }) * 60 * 1000,
      email_change: config.get('EMAIL_CHANGE_TTL_MINUTES', { infer: true }) * 60 * 1000,
    };
  }

  /**
   * The new token replaces those of the same type, so each user has one row per type at most. `newEmail` is
   * only for `email_change`.
   *
   * `user` is the account as the caller read it. Nothing is issued (null) if its email changed meanwhile, as
   * the link would go to a mailbox that is no longer the account's; nor, for `email_change`, if the password
   * that authorized the request did.
   */
  issue(
    user: Pick<UserRecord, 'id' | 'email' | 'passwordHash'>,
    type: TokenType,
    newEmail?: string,
  ): Promise<string | null> {
    const { id: userId } = user;
    return this.transactions.run(async (tx) => {
      const current = await this.users.lock(userId, tx);
      if (!current || current.email !== user.email) return null;
      if (type === 'email_change' && current.passwordHash !== user.passwordHash) return null;
      const token = randomToken();
      await this.tokens.deleteAll(userId, type, tx);
      await this.tokens.create(
        { userId, type, newEmail, tokenHash: sha256Hex(token), expiresAt: new Date(Date.now() + this.lifetimeMs[type]) },
        tx,
      );
      return token;
    });
  }

  /** Owner of a usable token, without using it. Expired tokens are deleted when read. */
  async ownerOf(token: string, type: TokenType): Promise<string> {
    return (await this.usable(token, type)).userId;
  }

  private async usable(token: string, type: TokenType): Promise<AuthTokenRecord> {
    const found = await this.tokens.findByHash(sha256Hex(token));
    if (!found || found.type !== type || found.usedAt) throw new AppError('INVALID_OR_EXPIRED_TOKEN');
    if (found.expiresAt.getTime() <= Date.now()) {
      await this.tokens.delete(found.id);
      throw new AppError('INVALID_OR_EXPIRED_TOKEN');
    }
    return found;
  }

  /**
   * Uses the token and applies its effect in one transaction. Unknown, used, expired and wrong type
   * tokens all fail with the same error. Returns the owner.
   */
  async consume(
    token: string,
    type: TokenType,
    apply: (userId: string, tx: Transaction, record: AuthTokenRecord) => Promise<void>,
  ): Promise<string> {
    const record = await this.usable(token, type);
    const { userId } = record;
    await this.transactions.run(async (tx) => {
      await this.users.lock(userId, tx);
      if (!(await this.tokens.consume(sha256Hex(token), type, new Date(), tx))) {
        throw new AppError('INVALID_OR_EXPIRED_TOKEN');
      }
      await apply(userId, tx, record);
    });
    return userId;
  }

  async invalidateAll(userId: string, tx: Transaction): Promise<void> {
    await this.tokens.invalidatePending(userId, new Date(), tx);
  }
}
