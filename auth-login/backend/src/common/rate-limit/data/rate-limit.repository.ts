import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

export interface Hit {
  totalHits: number;
  /** Milliseconds left of the window and of the block (null: not blocked), by the clock of the database. */
  expiresInMs: number;
  blockedForMs: number | null;
}

@Injectable()
export class RateLimitRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Counts one request in a sliding window of `ttlMs`; the one that goes over `limit` blocks the counter for
   * `blockMs`, and requests are not counted while blocked. When the block ends the counter starts over.
   *
   * A single statement: `ON CONFLICT DO UPDATE` locks the row and reads its last committed version, so requests
   * that arrive at once (to this instance or to another) are counted one after the other. Every time comes from
   * `now()`, so instances with skewed clocks agree.
   */
  async hit(key: string, ttlMs: number, limit: number, blockMs: number): Promise<Hit> {
    const [row] = await this.prisma.$queryRaw<[Hit]>`
      INSERT INTO "rate_limits" AS r ("key", "hits", "expiresAt")
      VALUES (${key}, ARRAY[now() + ${ttlMs}::float8 * interval '1 millisecond'], now() + ${ttlMs}::float8 * interval '1 millisecond')
      ON CONFLICT ("key") DO UPDATE SET
        "hits" = CASE
          WHEN r."blockedUntil" > now() THEN r."hits"
          WHEN r."blockedUntil" IS NOT NULL THEN EXCLUDED."hits"
          ELSE ARRAY(SELECT h FROM unnest(r."hits") AS h WHERE h > now()) || EXCLUDED."hits"
        END,
        "blockedUntil" = CASE
          WHEN r."blockedUntil" > now() THEN r."blockedUntil"
          WHEN r."blockedUntil" IS NULL AND (SELECT count(*) FROM unnest(r."hits") AS h WHERE h > now()) >= ${limit}::int
            THEN now() + ${blockMs}::float8 * interval '1 millisecond'
        END,
        "expiresAt" = CASE
          WHEN r."blockedUntil" > now() THEN r."expiresAt"
          ELSE now() + GREATEST(${ttlMs}::float8, ${blockMs}::float8) * interval '1 millisecond'
        END
      RETURNING
        cardinality(r."hits")::int AS "totalHits",
        (EXTRACT(EPOCH FROM (r."expiresAt" - now())) * 1000)::float8 AS "expiresInMs",
        (EXTRACT(EPOCH FROM (r."blockedUntil" - now())) * 1000)::float8 AS "blockedForMs"`;
    return row;
  }

  async deleteExpired(): Promise<number> {
    return this.prisma.$executeRaw`DELETE FROM "rate_limits" WHERE "expiresAt" <= now()`;
  }
}
