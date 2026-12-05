import { describe, expect, it } from 'vitest';
import { parseEnv } from './env.schema.js';

const valid = {
  NODE_ENV: 'development',
  DATABASE_URL: 'postgresql://auth:auth@localhost:5432/auth_login',
  APP_URL: 'http://localhost:5173',
  COOKIE_SECRET: 'x'.repeat(32),
  COOKIE_SECURE: 'false',
  SMTP_HOST: 'localhost',
  SMTP_PORT: '1025',
  SMTP_SECURE: 'false',
  MAIL_FROM: 'App <no-reply@example.com>',
};

describe('parseEnv', () => {
  it('converts types and applies the defaults of the contract', () => {
    expect(parseEnv(valid)).toMatchObject({
      PORT: 3000,
      COOKIE_SECURE: false,
      SMTP_PORT: 1025,
      TRUST_PROXY: false,
      SESSION_TTL_DAYS: 30,
      SESSION_IDLE_DAYS: 7,
      EMAIL_VERIFICATION_TTL_HOURS: 24,
      PASSWORD_RESET_TTL_MINUTES: 30,
    });
  });

  it.each([
    'NODE_ENV',
    'DATABASE_URL',
    'APP_URL',
    'COOKIE_SECRET',
    'COOKIE_SECURE',
    'SMTP_HOST',
    'SMTP_PORT',
    'SMTP_SECURE',
    'MAIL_FROM',
  ])('requires %s', (name) => {
    expect(() => parseEnv({ ...valid, [name]: undefined })).toThrow(`- ${name}: is required`);
    expect(() => parseEnv({ ...valid, [name]: '' })).toThrow(`- ${name}: is required`);
  });

  it('requires secure cookies in production', () => {
    expect(() => parseEnv({ ...valid, NODE_ENV: 'production' })).toThrow(
      '- COOKIE_SECURE: must be true when NODE_ENV=production',
    );
    expect(parseEnv({ ...valid, NODE_ENV: 'production', COOKIE_SECURE: 'true' }).COOKIE_SECURE).toBe(true);
  });

  it.each([
    ['true', true],
    ['false', false],
    ['2', 2],
  ])('reads TRUST_PROXY=%s', (value, expected) => {
    expect(parseEnv({ ...valid, TRUST_PROXY: value }).TRUST_PROXY).toBe(expected);
  });

  it.each([
    ['DATABASE_URL', 'mysql://localhost/db'],
    ['COOKIE_SECRET', 'too-short'],
    ['COOKIE_SECURE', 'yes'],
    ['TRUST_PROXY', 'loopback'],
    ['PORT', '70000'],
    ['SESSION_TTL_DAYS', '0'],
  ])('rejects an invalid %s', (name, value) => {
    expect(() => parseEnv({ ...valid, [name]: value })).toThrow(`- ${name}:`);
  });

  it('never prints the received values', () => {
    expect(() => parseEnv({ ...valid, COOKIE_SECRET: 'hunter2' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('hunter2') }),
    );
  });

  it.each([
    ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
    ['GOOGLE_CLIENT_SECRET', 'GOOGLE_CLIENT_ID'],
  ])('rejects %s without %s', (present, missing) => {
    for (const absent of [undefined, '']) {
      expect(() => parseEnv({ ...valid, [present]: 'value', [missing]: absent })).toThrow(
        `- ${missing}: is required when ${present} is set (set both or none)`,
      );
    }
  });

  it('accepts both Google credentials, or none even with a redirect URI', () => {
    const redirect = { GOOGLE_REDIRECT_URI: 'http://localhost:5173/api/auth/google/callback' };
    expect(parseEnv({ ...valid, ...redirect }).GOOGLE_CLIENT_ID).toBeUndefined();
    expect(parseEnv({ ...valid, ...redirect, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret' })).toMatchObject({
      GOOGLE_CLIENT_ID: 'id',
    });
  });

  it('treats empty optional variables as unset and requires the redirect URI with Google', () => {
    const empty = { SMTP_USER: '', SMTP_PASS: '', GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: '' };
    expect(parseEnv({ ...valid, ...empty }).SMTP_USER).toBeUndefined();
    expect(() => parseEnv({ ...valid, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret' })).toThrow(
      '- GOOGLE_REDIRECT_URI: is required',
    );
  });
});
