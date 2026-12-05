import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env.schema.js';
import { hmacBase64Url, randomToken, safeEquals, sha256Hex } from '../crypto/tokens.js';

export const CSRF_HEADER = 'x-csrf-token';

/** Signed double-submit token bound to the session cookie, plus the origin check. */
@Injectable()
export class CsrfService {
  private readonly secret: string;
  private readonly appOrigin: string;

  constructor(config: ConfigService<Env, true>) {
    this.secret = config.get('COOKIE_SECRET', { infer: true });
    this.appOrigin = new URL(config.get('APP_URL', { infer: true })).origin;
  }

  /** `random.signature`; the same value goes into the cookie and the `X-CSRF-Token` header. */
  issue(sessionToken: string | undefined): string {
    const random = randomToken();
    return `${random}.${this.sign(random, sessionToken)}`;
  }

  isValidToken(header: string | undefined, cookie: string | undefined, sessionToken: string | undefined): boolean {
    if (!header || !cookie || !safeEquals(header, cookie)) return false;
    const [random, signature, ...rest] = header.split('.');
    if (!random || !signature || rest.length > 0) return false;
    return safeEquals(signature, this.sign(random, sessionToken));
  }

  /** `Origin` wins; `Sec-Fetch-Site` is the fallback. Clients that send neither rely on the token. */
  isAllowedOrigin(origin: string | undefined, fetchSite: string | undefined): boolean {
    if (origin !== undefined) return origin === this.appOrigin;
    if (fetchSite !== undefined) return fetchSite === 'same-origin' || fetchSite === 'none';
    return true;
  }

  private sign(random: string, sessionToken: string | undefined): string {
    const binding = sessionToken ? sha256Hex(sessionToken) : 'anon';
    return hmacBase64Url(this.secret, `${random}|${binding}`);
  }
}
