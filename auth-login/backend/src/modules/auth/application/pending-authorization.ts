import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import { hmacBase64Url, randomToken, safeEquals } from '../../../common/crypto/tokens.js';
import type { Env } from '../../../config/env.schema.js';

export const PENDING_AUTHORIZATION_TTL_MS = 10 * 60 * 1000;

/** Signed along with the payload, so that nothing else signed with the same secret passes for it. */
const PURPOSE = 'oauth-pending-authorization';

const schema = z.object({
  state: z.string().min(1),
  nonce: z.string().min(1),
  codeVerifier: z.string().min(1),
  returnTo: z.string().min(1),
  expiresAt: z.number(),
});

/** What the callback needs to finish a sign-in started with Google. */
export type PendingAuthorization = z.infer<typeof schema>;

/**
 * The browser keeps the pending sign-in as `base64url(json).signature`. The signature stops it from
 * being altered, and the expiry is inside it: the browser is not trusted to drop the cookie.
 */
@Injectable()
export class PendingAuthorizations {
  private readonly secret: string;

  constructor(config: ConfigService<Env, true>) {
    this.secret = config.get('COOKIE_SECRET', { infer: true });
  }

  create(returnTo: string): PendingAuthorization {
    return {
      state: randomToken(),
      nonce: randomToken(),
      codeVerifier: randomToken(),
      returnTo,
      expiresAt: Date.now() + PENDING_AUTHORIZATION_TTL_MS,
    };
  }

  seal(pending: PendingAuthorization): string {
    const payload = Buffer.from(JSON.stringify(pending)).toString('base64url');
    return `${payload}.${this.sign(payload)}`;
  }

  /** null if the value is missing, altered or expired. */
  open(value: string | undefined): PendingAuthorization | null {
    const [payload, signature, ...rest] = value?.split('.') ?? [];
    if (!payload || !signature || rest.length > 0) return null;
    if (!safeEquals(signature, this.sign(payload))) return null;

    // Signed by us, so it is the JSON of `seal`; the schema guards against an older shape
    const parsed = schema.safeParse(JSON.parse(Buffer.from(payload, 'base64url').toString()));
    return parsed.success && parsed.data.expiresAt > Date.now() ? parsed.data : null;
  }

  private sign(payload: string): string {
    return hmacBase64Url(this.secret, `${PURPOSE}:${payload}`);
  }
}
