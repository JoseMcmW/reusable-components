import { Module } from '@nestjs/common';
import { normalizeIp, type ThrottlerOptions, ThrottlerModule } from '@nestjs/throttler';
import { emailOfBody } from './rate-limit.guard.js';
import { RATE_LIMIT_KEY, RATE_LIMIT_SCOPES, type RateLimits, type RateLimitScope } from './rate-limit.js';

const throttler = (name: RateLimitScope): ThrottlerOptions => ({
  name,
  // Placeholders: `@RateLimit` sets the real values on each endpoint, and the rest is skipped
  limit: 1,
  ttl: 1000,
  skipIf: (context) => !(Reflect.getMetadata(RATE_LIMIT_KEY, context.getHandler()) as RateLimits | undefined)?.[name],
  ...(name === 'ipEmail' && {
    // `request.ip` follows TRUST_PROXY; IPv6 addresses are grouped by subnet, as in the `ip` scope
    getTracker: (request) => `${normalizeIp(String(request.ip))}|${emailOfBody(request.body)}`,
  }),
});

/** In-memory counters: limits are per process (documented limitation, one instance). */
@Module({
  imports: [ThrottlerModule.forRoot({ throttlers: RATE_LIMIT_SCOPES.map(throttler), setHeaders: false })],
})
export class RateLimitModule {}
