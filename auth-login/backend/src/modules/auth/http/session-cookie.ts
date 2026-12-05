import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { CookiesService } from '../../../common/cookies/cookies.service.js';
import type { Env } from '../../../config/env.schema.js';
import { DAY_MS } from '../application/session.service.js';

/** The session cookie. The CSRF token is bound to the session, so both change together. */
@Injectable()
export class SessionCookie {
  private readonly maxAgeMs: number;

  constructor(
    private readonly cookies: CookiesService,
    config: ConfigService<Env, true>,
  ) {
    this.maxAgeMs = config.get('SESSION_TTL_DAYS', { infer: true }) * DAY_MS;
  }

  read(request: Request): string | undefined {
    return this.cookies.read(request, 'sid');
  }

  start(response: Response, token: string): void {
    this.cookies.set(response, 'sid', token, this.maxAgeMs);
    this.cookies.clear(response, 'csrf');
  }

  end(response: Response): void {
    this.cookies.clear(response, 'sid');
    this.cookies.clear(response, 'csrf');
  }
}
