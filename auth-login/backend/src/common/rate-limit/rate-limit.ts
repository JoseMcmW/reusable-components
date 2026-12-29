import { applyDecorators, SetMetadata } from '@nestjs/common';
import { minutes, Throttle } from '@nestjs/throttler';

export const RATE_LIMIT_KEY = 'auth:rate-limit';

/**
 * `ip`: per client address. `ipEmail`: per client address and email of the body. `user`: per signed in user,
 * whatever the address (a stolen session used from many addresses); it never applies to anonymous requests.
 */
export const RATE_LIMIT_SCOPES = ['ip', 'ipEmail', 'user'] as const;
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
  /** Sends a link to an address the user chooses, and checks the password: keep it scarce. */
  emailChange: { ip: { limit: 5, ttl: minutes(15) }, user: { limit: 5, ttl: minutes(15) } },
  tokenUse: { ip: { limit: 10, ttl: minutes(15) } },
  google: { ip: { limit: 20, ttl: minutes(15) } },
} satisfies Record<string, RateLimits>;

/** Endpoints without this decorator are not limited. */
export const RateLimit = (limits: RateLimits) =>
  applyDecorators(SetMetadata(RATE_LIMIT_KEY, limits), Throttle(limits as Record<string, Limit>));
