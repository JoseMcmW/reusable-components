import { applyDecorators, SetMetadata } from '@nestjs/common';
import { minutes, Throttle } from '@nestjs/throttler';

export const RATE_LIMIT_KEY = 'auth:rate-limit';

/** `ip`: per client address. `ipEmail`: per client address and email of the body. */
export const RATE_LIMIT_SCOPES = ['ip', 'ipEmail'] as const;
export type RateLimitScope = (typeof RATE_LIMIT_SCOPES)[number];

interface Limit {
  limit: number;
  ttl: number;
}
export type RateLimits = Partial<Record<RateLimitScope, Limit>>;

/** Limits of the contract. Each endpoint keeps its own counters. */
export const RATE_LIMITS = {
  login: { ipEmail: { limit: 5, ttl: minutes(1) }, ip: { limit: 20, ttl: minutes(15) } },
  register: { ip: { limit: 5, ttl: minutes(60) } },
  emailRequest: { ipEmail: { limit: 3, ttl: minutes(60) }, ip: { limit: 10, ttl: minutes(60) } },
  tokenUse: { ip: { limit: 10, ttl: minutes(15) } },
  google: { ip: { limit: 20, ttl: minutes(15) } },
} satisfies Record<string, RateLimits>;

/** Endpoints without this decorator are not limited. */
export const RateLimit = (limits: RateLimits) =>
  applyDecorators(SetMetadata(RATE_LIMIT_KEY, limits), Throttle(limits as Record<string, Limit>));
