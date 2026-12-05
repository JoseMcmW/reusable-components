import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';
import type { Env } from '../../config/env.schema.js';

export type CookieName = 'sid' | 'csrf' | 'oauth';

/**
 * The only place that defines cookie names and attributes. With `COOKIE_SECURE=true` the names carry the
 * `__Host-` prefix, which browsers accept only with `Secure`, `Path=/` and no `Domain`.
 * Requires the `cookie-parser` middleware (see `app.setup.ts`).
 */
@Injectable()
export class CookiesService {
  private readonly secure: boolean;

  constructor(config: ConfigService<Env, true>) {
    this.secure = config.get('COOKIE_SECURE', { infer: true });
  }

  nameOf(cookie: CookieName): string {
    return this.secure ? `__Host-${cookie}` : cookie;
  }

  read(request: Request, cookie: CookieName): string | undefined {
    const value: unknown = (request.cookies as Record<string, unknown> | undefined)?.[this.nameOf(cookie)];
    return typeof value === 'string' && value !== '' ? value : undefined;
  }

  /** Without `maxAgeMs` the cookie lasts for the browser session. */
  set(response: Response, cookie: CookieName, value: string, maxAgeMs?: number): void {
    response.cookie(this.nameOf(cookie), value, {
      ...this.attributes(),
      ...(maxAgeMs !== undefined && { maxAge: maxAgeMs }),
    });
  }

  clear(response: Response, cookie: CookieName): void {
    response.clearCookie(this.nameOf(cookie), this.attributes());
  }

  private attributes(): CookieOptions {
    // Lax, not Strict: the return from the Google redirect needs the cookies
    return { httpOnly: true, secure: this.secure, sameSite: 'lax', path: '/' };
  }
}
