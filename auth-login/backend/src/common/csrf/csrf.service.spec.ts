import type { ConfigService } from '@nestjs/config';
import { describe, expect, it } from 'vitest';
import type { Env } from '../../config/env.schema.js';
import { CsrfService } from './csrf.service.js';

const csrfWith = (secret: string) => {
  const values: Record<string, string> = { COOKIE_SECRET: secret, APP_URL: 'https://app.example.com/base' };
  return new CsrfService({ get: (name: string) => values[name] } as unknown as ConfigService<Env, true>);
};

describe('CsrfService', () => {
  const csrf = csrfWith('s'.repeat(32));

  it('accepts its own token for the same session only', () => {
    const anonymous = csrf.issue(undefined);
    const signed = csrf.issue('session-a');

    expect(csrf.isValidToken(anonymous, anonymous, undefined)).toBe(true);
    expect(csrf.isValidToken(signed, signed, 'session-a')).toBe(true);
    expect(csrf.isValidToken(signed, signed, 'session-b')).toBe(false);
    expect(csrf.isValidToken(signed, signed, undefined)).toBe(false);
    expect(csrf.isValidToken(anonymous, anonymous, 'session-a')).toBe(false);
    expect(csrf.issue(undefined)).not.toBe(anonymous);
  });

  it('rejects missing, different, malformed and foreign tokens', () => {
    const token = csrf.issue(undefined);
    const foreign = csrfWith('t'.repeat(32)).issue(undefined);

    expect(csrf.isValidToken(undefined, token, undefined)).toBe(false);
    expect(csrf.isValidToken(token, undefined, undefined)).toBe(false);
    expect(csrf.isValidToken(token, csrf.issue(undefined), undefined)).toBe(false);
    for (const value of [foreign, 'abc', 'abc.', '.abc', `${token}.extra`]) {
      expect(csrf.isValidToken(value, value, undefined)).toBe(false);
    }
  });

  it.each([
    ['https://app.example.com', undefined, true],
    ['https://app.example.com', 'cross-site', true],
    ['http://app.example.com', undefined, false],
    ['https://app.example.com:8443', undefined, false],
    ['https://evil.example.com', 'same-origin', false],
    ['null', undefined, false],
    [undefined, 'same-origin', true],
    [undefined, 'none', true],
    [undefined, 'same-site', false],
    [undefined, 'cross-site', false],
    [undefined, undefined, true],
  ])('origin %s with Sec-Fetch-Site %s: %s', (origin, fetchSite, expected) => {
    expect(csrf.isAllowedOrigin(origin, fetchSite)).toBe(expected);
  });
});
