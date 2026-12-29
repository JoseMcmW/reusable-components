import { describe, expect, it } from 'vitest';
import {
  acceptedResponseSchema,
  authConfigSchema,
  changeEmailSchema,
  csrfResponseSchema,
  emailOnlySchema,
  errorCodeSchema,
  errorResponseSchema,
  loginSchema,
  publicUserSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from './index.js';

const email = 'user@example.com';
const password = (length: number) => 'a'.repeat(length);

describe('email', () => {
  it('is trimmed and lowercased', () => {
    expect(emailOnlySchema.parse({ email: '  User@Example.COM \n' })).toEqual({ email });
  });

  it.each(['', '   ', 'not-an-email', 'a@b', 'two words@example.com'])('rejects %j', (value) => {
    expect(emailOnlySchema.safeParse({ email: value }).success).toBe(false);
  });

  it('accepts 254 characters and rejects 255', () => {
    const domain = `${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(57)}.com`;
    const longest = `${'a'.repeat(254 - domain.length - 1)}@${domain}`;
    expect(longest).toHaveLength(254);
    expect(emailOnlySchema.safeParse({ email: longest }).success).toBe(true);
    expect(emailOnlySchema.safeParse({ email: `a${longest}` }).success).toBe(false);
  });

  it('measures the maximum after trimming', () => {
    expect(emailOnlySchema.safeParse({ email: `${' '.repeat(300)}${email}` }).success).toBe(true);
  });
});

describe.each([
  ['registerSchema', registerSchema, { email }],
  ['resetPasswordSchema', resetPasswordSchema, { token: 'token' }],
])('password policy in %s', (_name, schema, rest) => {
  it.each([
    [11, false],
    [12, true],
    [128, true],
    [129, false],
  ])('length %i is valid: %s', (length, valid) => {
    expect(schema.safeParse({ ...rest, password: password(length) }).success).toBe(valid);
  });
});

describe('loginSchema', () => {
  it.each([
    [0, false],
    [1, true],
    [128, true],
    [129, false],
  ])('password length %i is valid: %s', (length, valid) => {
    expect(loginSchema.safeParse({ email, password: password(length) }).success).toBe(valid);
  });

  it('does not alter the password', () => {
    expect(loginSchema.parse({ email, password: '  Secret  ' }).password).toBe('  Secret  ');
  });
});

describe('verifyEmailSchema', () => {
  it('requires a token and a password, without a minimum length policy', () => {
    expect(verifyEmailSchema.safeParse({ token: 'token', password: 'x' }).success).toBe(true);
    expect(verifyEmailSchema.safeParse({ token: 'token', password: '' }).success).toBe(false);
    expect(verifyEmailSchema.safeParse({ token: 'token', password: 'a'.repeat(129) }).success).toBe(false);
    expect(verifyEmailSchema.safeParse({ token: 'token' }).success).toBe(false);
    expect(verifyEmailSchema.safeParse({ password: 'x' }).success).toBe(false);
  });
});

describe('email change', () => {
  it('normalizes the new address and requires the current password, without the length policy', () => {
    expect(changeEmailSchema.parse({ newEmail: ' User@Example.COM ', password: 'x' })).toEqual({ newEmail: email, password: 'x' });
    expect(changeEmailSchema.safeParse({ newEmail: email, password: '' }).success).toBe(false);
    expect(changeEmailSchema.safeParse({ newEmail: 'nope', password: 'x' }).success).toBe(false);
  });
});

describe('responses', () => {
  const user = { id: 'id', email, role: 'user', emailVerified: true, hasPassword: false };

  it('publicUserSchema strips private fields and restricts roles', () => {
    expect(publicUserSchema.parse({ ...user, passwordHash: 'secret' })).toEqual(user);
    expect(publicUserSchema.safeParse({ ...user, role: 'root' }).success).toBe(false);
  });

  it('describes the remaining payloads', () => {
    expect(acceptedResponseSchema.safeParse({ status: 'accepted' }).success).toBe(true);
    expect(acceptedResponseSchema.safeParse({ status: 'ok' }).success).toBe(false);
    expect(authConfigSchema.safeParse({ googleEnabled: false }).success).toBe(true);
    expect(csrfResponseSchema.safeParse({ csrfToken: '' }).success).toBe(false);
  });

  it('errorResponseSchema accepts only known codes', () => {
    expect(errorCodeSchema.options).toHaveLength(12);
    const error = { code: 'VALIDATION_ERROR', message: 'Invalid', details: [{ path: 'email', message: 'x' }] };
    expect(errorResponseSchema.safeParse({ error }).success).toBe(true);
    expect(errorResponseSchema.safeParse({ error: { code: 'OTHER', message: 'x' } }).success).toBe(false);
  });
});
