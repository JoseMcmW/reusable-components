import type { PublicUser } from '@auth-login/contract';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AuthenticatedUser } from '../../../common/auth/authenticated-user.js';
import { SessionAuthenticator } from '../../../common/auth/session-authenticator.js';
import { randomToken, sha256Hex } from '../../../common/crypto/tokens.js';
import { AppError } from '../../../common/errors/app-error.js';
import type { Env } from '../../../config/env.schema.js';
import { SessionRepository } from '../data/session.repository.js';
import { type Transaction, TransactionRunner } from '../data/transaction.js';
import { UserRepository, type UserRecord } from '../data/user.repository.js';
import { toPublicUser } from './public-user.js';

export const DAY_MS = 24 * 60 * 60 * 1000;
/** `lastSeenAt` is written at most this often. */
export const TOUCH_INTERVAL_MS = 60 * 60 * 1000;

/** Creates, validates and revokes sessions. Only the SHA-256 of a session token is stored. */
@Injectable()
export class SessionService extends SessionAuthenticator {
  private readonly idleMs: number;
  private readonly ttlMs: number;

  constructor(
    private readonly sessions: SessionRepository,
    private readonly users: UserRepository,
    private readonly transactions: TransactionRunner,
    config: ConfigService<Env, true>,
  ) {
    super();
    this.ttlMs = config.get('SESSION_TTL_DAYS', { infer: true }) * DAY_MS;
    this.idleMs = config.get('SESSION_IDLE_DAYS', { infer: true }) * DAY_MS;
  }

  /**
   * Always a new session (no fixation). `verified` is the account the credentials were checked against: null
   * result if its email or password changed meanwhile, so a concurrent reset or email change leaves no
   * session behind.
   */
  create(verified: Pick<UserRecord, 'id' | 'email' | 'passwordHash'>): Promise<string | null> {
    return this.transactions.run(async (tx) => {
      const current = await this.users.lock(verified.id, tx);
      if (!current || current.email !== verified.email || current.passwordHash !== verified.passwordHash) return null;
      return this.open(verified.id, tx);
    });
  }

  /**
   * A new session, in a transaction that created the user or holds its lock. Returns its token. The
   * expired ones of the user go away here: most are never read again.
   */
  async open(userId: string, tx: Transaction): Promise<string> {
    const token = randomToken();
    const now = new Date();
    await this.sessions.deleteExpired(userId, now, new Date(now.getTime() - this.idleMs), tx);
    await this.sessions.create(
      {
        userId,
        tokenHash: sha256Hex(token),
        createdAt: now,
        lastSeenAt: now,
        expiresAt: new Date(now.getTime() + this.ttlMs),
      },
      tx,
    );
    return token;
  }

  /** Expired sessions (absolute or idle) are deleted when read. */
  async authenticate(token: string): Promise<AuthenticatedUser | null> {
    const tokenHash = sha256Hex(token);
    const session = await this.sessions.findByTokenHash(tokenHash);
    if (!session) return null;

    const now = Date.now();
    const idleFor = now - session.lastSeenAt.getTime();
    // The same rule as `SessionRepository.deleteExpired`: change both
    if (session.expiresAt.getTime() <= now || idleFor >= this.idleMs) {
      await this.sessions.deleteByTokenHash(tokenHash);
      return null;
    }
    if (idleFor >= TOUCH_INTERVAL_MS) await this.sessions.touch(session.id, new Date(now));

    const { id, email, role } = session.user;
    return { id, email, role };
  }

  async currentUser(userId: string): Promise<PublicUser> {
    const user = await this.users.findById(userId);
    if (!user) throw new AppError('UNAUTHENTICATED');
    return toPublicUser(user);
  }

  async revoke(token: string): Promise<void> {
    await this.sessions.deleteByTokenHash(sha256Hex(token));
  }
}
