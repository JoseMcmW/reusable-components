import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ThrottlerStorage } from '@nestjs/throttler';
import type { Env } from '../../config/env.schema.js';
import { hmacBase64Url } from '../crypto/tokens.js';
import { errorLabel } from '../errors/error-label.js';
import { RateLimitRepository } from './data/rate-limit.repository.js';
import { RateLimitUnavailableError } from './rate-limit.guard.js';

const SWEEP_INTERVAL_MS = 60_000;

/**
 * Whole seconds, rounded up. The fraction of a millisecond goes first: the columns round to the millisecond, so a
 * new window can read as 900000.4 ms left, which must not become 901 s.
 */
const seconds = (ms: number) => Math.ceil(Math.floor(ms) / 1000);

/**
 * Counters of the rate limit in PostgreSQL, shared by every instance of the API.
 *
 * If the database fails the request is refused (500): counting nothing would leave the sign in open to brute
 * force, and every limited endpoint needs the database anyway.
 */
@Injectable()
export class DatabaseRateLimitStorage implements ThrottlerStorage, OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseRateLimitStorage.name);
  private readonly secret: string;
  private sweeper?: NodeJS.Timeout;

  constructor(
    private readonly repository: RateLimitRepository,
    config: ConfigService<Env, true>,
  ) {
    this.secret = config.get('COOKIE_SECRET', { infer: true });
  }

  onModuleInit(): void {
    this.sweeper = setInterval(() => void this.sweep(), SWEEP_INTERVAL_MS);
    this.sweeper.unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.sweeper);
  }

  async increment(key: string, ttl: number, limit: number, blockDuration: number) {
    // The key comes from addresses and emails as an unkeyed hash, which can be reversed by trying: only a keyed
    // digest of it reaches the database
    const digest = hmacBase64Url(this.secret, `rate-limit:${key}`);
    let hit;
    try {
      hit = await this.repository.hit(digest, ttl, limit, blockDuration);
    } catch (error) {
      // Not the message: it may quote the statement and its values
      this.logger.error(`Could not count a request: ${errorLabel(error)}`);
      throw new RateLimitUnavailableError();
    }
    // A request that waited for the row carries an earlier now() than the one before it, so what is left can read
    // a little longer than the window or the block
    return {
      totalHits: hit.totalHits,
      timeToExpire: seconds(Math.min(hit.expiresInMs, Math.max(ttl, blockDuration))),
      isBlocked: hit.blockedForMs !== null,
      timeToBlockExpire: hit.blockedForMs === null ? 0 : seconds(Math.min(hit.blockedForMs, blockDuration)),
    };
  }

  /** Removes the counters whose window ended. A failure only delays it to the next round. */
  async sweep(): Promise<void> {
    try {
      await this.repository.deleteExpired();
    } catch (error) {
      this.logger.warn(`Could not remove expired counters: ${errorLabel(error)}`);
    }
  }
}
