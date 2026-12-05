import { Controller, Get, Header, Query, Redirect, Req, Res } from '@nestjs/common';
import { ApiFoundResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { CookiesService } from '../../../common/cookies/cookies.service.js';
import { Public } from '../../../common/decorators/public.js';
import { apiErrors } from '../../../common/openapi/api-docs.js';
import { RateLimit, RATE_LIMITS } from '../../../common/rate-limit/rate-limit.js';
import { GoogleLoginService } from '../application/google-login.service.js';
import { PENDING_AUTHORIZATION_TTL_MS } from '../application/pending-authorization.js';
import { SessionCookie } from './session-cookie.js';

const found = (url: string) => ({ url, statusCode: 302 });

const optionalQuery = (name: string) => ApiQuery({ name, required: false, type: String });

/** Full page navigations: both endpoints answer with a redirect. */
@ApiTags('auth')
@Controller('auth/google')
export class GoogleController {
  constructor(
    private readonly google: GoogleLoginService,
    private readonly sessionCookie: SessionCookie,
    private readonly cookies: CookiesService,
  ) {}

  @Public()
  @Get()
  @RateLimit(RATE_LIMITS.google)
  @Header('Cache-Control', 'no-store')
  @Redirect()
  @optionalQuery('returnTo')
  @ApiFoundResponse({ description: 'To Google, setting the oauth cookie; to /login?error=… if it cannot start' })
  @apiErrors('RATE_LIMITED')
  async start(@Query('returnTo') returnTo: unknown, @Res({ passthrough: true }) response: Response) {
    const { redirectUrl, pendingCookie } = await this.google.start(returnTo);
    if (pendingCookie) this.cookies.set(response, 'oauth', pendingCookie, PENDING_AUTHORIZATION_TTL_MS);
    return found(redirectUrl);
  }

  @Public()
  @Get('callback')
  @RateLimit(RATE_LIMITS.google)
  @Header('Cache-Control', 'no-store')
  @Redirect()
  @optionalQuery('code')
  @optionalQuery('state')
  @optionalQuery('error')
  @ApiFoundResponse({
    description:
      'To returnTo with a new session cookie; or to /login?error= google_failed, google_email_not_verified, google_account_conflict or google_disabled',
  })
  @apiErrors('RATE_LIMITED')
  async callback(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const pendingCookie = this.cookies.read(request, 'oauth');
    // Single use, whatever the outcome
    this.cookies.clear(response, 'oauth');
    const { redirectUrl, sessionToken } = await this.google.complete({
      // The provider validates the whole query; only the query of this URL is used, never its host
      query: new URL(request.originalUrl, 'http://callback.invalid').searchParams,
      pendingCookie,
      previousToken: this.sessionCookie.read(request),
    });
    if (sessionToken) this.sessionCookie.start(response, sessionToken);
    return found(redirectUrl);
  }
}
