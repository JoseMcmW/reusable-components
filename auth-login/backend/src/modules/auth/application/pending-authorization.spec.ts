import type { ConfigService } from '@nestjs/config';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hmacBase64Url } from '../../../common/crypto/tokens.js';
import type { Env } from '../../../config/env.schema.js';
import { PENDING_AUTHORIZATION_TTL_MS, PendingAuthorizations } from './pending-authorization.js';

const SECRET = 'x'.repeat(32);

const withSecret = (secret: string) =>
  new PendingAuthorizations({ get: () => secret } as unknown as ConfigService<Env, true>);

const encode = (value: string) => Buffer.from(value).toString('base64url');
const signed = (payload: string) => `${payload}.${hmacBase64Url(SECRET, `oauth-pending-authorization:${payload}`)}`;

describe('PendingAuthorizations', () => {
  const authorizations = withSecret(SECRET);

  afterEach(() => {
    vi.useRealTimers();
  });

  it('creates independent random values and opens what it sealed', () => {
    const pending = authorizations.create('/admin');
    const other = authorizations.create('/admin');

    const secrets = [pending, other].flatMap(({ state, nonce, codeVerifier }) => [state, nonce, codeVerifier]);
    expect(new Set(secrets).size).toBe(6);
    for (const value of secrets) expect(Buffer.from(value, 'base64url')).toHaveLength(32);
    expect(authorizations.open(authorizations.seal(pending))).toEqual(pending);
  });

  it('expires ten minutes after it was created', () => {
    vi.useFakeTimers({ now: 1_000_000 });
    const sealed = authorizations.seal(authorizations.create('/'));

    vi.advanceTimersByTime(PENDING_AUTHORIZATION_TTL_MS - 1);
    expect(authorizations.open(sealed)).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(authorizations.open(sealed)).toBeNull();
  });

  it('rejects a value that is missing, altered or signed with another secret', () => {
    const pending = authorizations.create('/');
    const sealed = authorizations.seal(pending);
    const [payload = '', signature = ''] = sealed.split('.');
    const altered = encode(JSON.stringify({ ...pending, returnTo: '/admin' }));

    for (const value of [
      undefined,
      '',
      payload,
      signature,
      `${payload}.`,
      `${payload}.${signature}.extra`,
      `${altered}.${signature}`,
      withSecret('y'.repeat(32)).seal(pending),
    ]) {
      expect(authorizations.open(value)).toBeNull();
    }
  });

  it('rejects a signature made with the same secret for another purpose', () => {
    const [payload = ''] = authorizations.seal(authorizations.create('/')).split('.');

    expect(authorizations.open(`${payload}.${hmacBase64Url(SECRET, payload)}`)).toBeNull();
  });

  it('rejects a signed value without the expected fields', () => {
    expect(authorizations.open(signed(encode(JSON.stringify({ state: 's' }))))).toBeNull();
  });
});
