import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, createAuthApp, PASSWORD, sha256 } from './support/auth-app.js';
import { setCookies } from './support/client.js';

describe('registration and email verification (H1, H2)', () => {
  let ctx: AuthApp;

  beforeAll(async () => {
    ctx = await createAuthApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  afterEach(() => {
    ctx.mail.failing = false;
  });

  const register = async (email: string, password = PASSWORD) => {
    const response = await ctx.client().post('/api/auth/register', { email, password });
    await ctx.idle();
    return response;
  };
  const verify = (token: string, password = PASSWORD) =>
    ctx.client().post('/api/auth/email/verify', { token, password });
  const resend = async (email: string) => {
    const response = await ctx.client().post('/api/auth/email/resend', { email });
    await ctx.idle();
    return response;
  };
  const findUser = (email: string) => ctx.prisma.user.findUniqueOrThrow({ where: { email } });

  it('creates an unverified user with an argon2id hash and emails a verification link', async () => {
    const email = ctx.newEmail();

    const response = await register(`  ${email.toUpperCase()} `);

    expect(response.status).toBe(202);
    expect(response.body).toEqual({ status: 'accepted' });
    const user = await findUser(email);
    expect(user).toMatchObject({ role: 'user', emailVerifiedAt: null });
    expect(user.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(ctx.mail.to(email)).toHaveLength(1);
    expect(ctx.mail.to(email)[0]?.text).toContain(`${process.env.APP_URL}/verify-email?token=`);
    const stored = await ctx.prisma.authToken.findMany({ where: { userId: user.id } });
    expect(stored.map((token) => token.tokenHash)).toEqual([sha256(ctx.mail.token(email))]);
    const lifetime = stored[0]!.expiresAt.getTime() - Date.now();
    expect(lifetime).toBeGreaterThan(23.9 * 3_600_000);
    expect(lifetime).toBeLessThanOrEqual(24 * 3_600_000);
  });

  it('answers the same for new, unverified and verified accounts, and never changes an existing one', async () => {
    const verified = await ctx.createUser();
    const unverified = await ctx.createUser({ verified: false });
    const fresh = ctx.newEmail();

    const responses = [];
    for (const email of [fresh, unverified.email, verified.email]) {
      responses.push(await register(email, 'another long password'));
    }

    for (const response of responses) {
      expect([response.status, response.text]).toEqual([202, '{"status":"accepted"}']);
      expect(setCookies(response)).toEqual([]);
    }
    expect((await findUser(verified.email)).passwordHash).toBe(verified.passwordHash);
    expect((await findUser(unverified.email)).passwordHash).toBe(unverified.passwordHash);
    // Verified: a notice without token. Unverified: the verification again
    expect(ctx.mail.to(verified.email)[0]?.text).toContain('/forgot-password');
    expect(ctx.mail.to(verified.email)[0]?.text).not.toContain('token=');
    expect(ctx.mail.token(unverified.email)).toBeTruthy();
  });

  it('answers 202 when the mail server fails', async () => {
    ctx.mail.failing = true;

    expect((await register(ctx.newEmail())).status).toBe(202);
    expect((await resend((await ctx.createUser({ verified: false })).email)).status).toBe(202);
  });

  it('rejects invalid input with 400 VALIDATION_ERROR', async () => {
    const response = await register('nope', 'short');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('verifies the email once and does not sign in', async () => {
    const email = ctx.newEmail();
    await register(email);
    const token = ctx.mail.token(email);

    const first = await verify(token);
    const second = await verify(token);

    expect(first.status).toBe(204);
    expect(setCookies(first).join()).not.toContain('sid=');
    expect((await findUser(email)).emailVerifiedAt).toBeInstanceOf(Date);
    expect(second.status).toBe(400);
    expect(second.body.error.code).toBe('INVALID_OR_EXPIRED_TOKEN');
  });

  it('answers 401 to a wrong password without using the token', async () => {
    const email = ctx.newEmail();
    await register(email);
    const token = ctx.mail.token(email);

    const wrong = await verify(token, 'x');

    expect(wrong.status).toBe(401);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
    expect((await findUser(email)).emailVerifiedAt).toBeNull();
    expect((await verify(token)).status).toBe(204);
  });

  it('answers 401 for an account without password, keeping the token', async () => {
    const email = ctx.newEmail();
    await register(email);
    const token = ctx.mail.token(email);
    await ctx.prisma.user.update({ where: { email }, data: { passwordHash: null } });

    const response = await verify(token);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
    const stored = await ctx.prisma.authToken.findUniqueOrThrow({ where: { tokenHash: sha256(token) } });
    expect(stored.usedAt).toBeNull();
  });

  it('requires the password, without applying the length policy', async () => {
    const missing = await ctx.client().post('/api/auth/email/verify', { token: 'unknown-token' });

    expect(missing.status).toBe(400);
    expect(missing.body.error.code).toBe('VALIDATION_ERROR');
    expect((await verify('unknown-token', 'x')).body.error.code).toBe('INVALID_OR_EXPIRED_TOKEN');
  });

  it('lets only one of several concurrent verifications use the token', async () => {
    const email = ctx.newEmail();
    await register(email);
    const token = ctx.mail.token(email);

    const responses = await Promise.all(Array.from({ length: 5 }, () => verify(token)));

    expect(responses.map((response) => response.status).sort()).toEqual([204, 400, 400, 400, 400]);
  });

  it('protects the owner of an email registered by someone else, who recovers it with forgot and reset', async () => {
    const email = ctx.newEmail();
    const attackers = 'chosen by a third party';
    const owners = 'chosen by the real owner';
    await register(email, attackers);
    const verification = ctx.mail.token(email);

    // The owner receives the link but does not know the password
    expect((await verify(verification, owners)).status).toBe(401);
    expect((await findUser(email)).emailVerifiedAt).toBeNull();

    await ctx.client().post('/api/auth/password/forgot', { email });
    await ctx.idle();
    const reset = await ctx.client().post('/api/auth/password/reset', { token: ctx.mail.token(email), password: owners });

    expect(reset.status).toBe(204);
    expect((await findUser(email)).emailVerifiedAt).toBeInstanceOf(Date);
    await ctx.signedIn(email, owners);
    expect((await ctx.client().post('/api/auth/login', { email, password: attackers })).status).toBe(401);
    expect((await verify(verification, attackers)).status).toBe(400);
  });

  it('rejects expired, unknown and wrong type tokens, deleting the expired one', async () => {
    const email = ctx.newEmail();
    await register(email);
    const token = ctx.mail.token(email);
    await ctx.prisma.authToken.update({ where: { tokenHash: sha256(token) }, data: { expiresAt: new Date(Date.now() - 1) } });
    const user = await ctx.createUser();
    await ctx.client().post('/api/auth/password/forgot', { email: user.email });
    await ctx.idle();

    for (const candidate of [token, 'unknown-token', ctx.mail.token(user.email)]) {
      const response = await verify(candidate);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_OR_EXPIRED_TOKEN');
    }
    expect((await findUser(email)).emailVerifiedAt).toBeNull();
    expect(await ctx.prisma.authToken.findUnique({ where: { tokenHash: sha256(token) } })).toBeNull();
  });

  it('annuls the previous token when the verification is sent again', async () => {
    const email = ctx.newEmail();
    await register(email);
    const first = ctx.mail.token(email);

    expect((await resend(email)).status).toBe(202);
    const second = ctx.mail.token(email);

    expect(second).not.toBe(first);
    expect((await verify(first)).status).toBe(400);
    expect((await verify(second)).status).toBe(204);
  });

  it('resends only to unverified accounts, with the same answer for any email', async () => {
    const verified = await ctx.createUser();
    const unknown = ctx.newEmail();
    const unverified = await ctx.createUser({ verified: false });

    const responses = [await resend(verified.email), await resend(unknown), await resend(unverified.email)];

    for (const response of responses) expect([response.status, response.text]).toEqual([202, '{"status":"accepted"}']);
    expect(ctx.mail.to(verified.email)).toEqual([]);
    expect(ctx.mail.to(unknown)).toEqual([]);
    expect(ctx.mail.to(unverified.email)).toHaveLength(1);
  });
});
