import { type ArgumentsHost, Catch, type ExceptionFilter, Injectable } from '@nestjs/common';
import type { Response } from 'express';
import { CookiesService } from '../../../common/cookies/cookies.service.js';
import { RateLimitExceededError } from '../../../common/rate-limit/rate-limit.guard.js';
import { GoogleLoginService } from '../application/google-login.service.js';

/**
 * The Google endpoints are page navigations: over the rate limit they redirect to the login page instead
 * of showing the JSON error. The guard has already set `Retry-After`.
 */
@Injectable()
@Catch(RateLimitExceededError)
export class GoogleRateLimitFilter implements ExceptionFilter {
  constructor(private readonly google: GoogleLoginService) {}

  catch(_error: RateLimitExceededError, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    response.setHeader('Cache-Control', 'no-store');
    response.redirect(302, this.google.rateLimited().redirectUrl);
  }
}

/** The callback never leaves the pending sign-in behind, not even when it is refused. */
@Injectable()
@Catch(RateLimitExceededError)
export class GoogleCallbackRateLimitFilter extends GoogleRateLimitFilter {
  constructor(
    google: GoogleLoginService,
    private readonly cookies: CookiesService,
  ) {
    super(google);
  }

  override catch(error: RateLimitExceededError, host: ArgumentsHost): void {
    this.cookies.clear(host.switchToHttp().getResponse<Response>(), 'oauth');
    super.catch(error, host);
  }
}
