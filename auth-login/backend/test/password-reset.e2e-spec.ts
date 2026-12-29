import argon2 from 'argon2';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mailTexts } from '../src/modules/mail/templates/texts.js';
import { type AuthApp, createAuthApp, PASSWORD, sha256 } from './support/auth-app.js';

const NEW_PASSWORD = 'a brand new password';

describe('password recovery (H5)', () => {
  let ctx: AuthApp;

  beforeAll(async () => {
    ctx = await createAuthApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  const forgot = async (email: string) => {
    const response = await ctx.client().post('/api/auth/password/forgot', { email });
    await ctx.idle();
    return response;
  };
  const reset = (token: string, password = NEW_PASSWORD) =>
    ctx.client().post('/api/auth/password/reset', { token, password });
  const find = (id: string) => ctx.prisma.user.findUniqueOrThrow({ where: { id } });

  it('answers the same whether or not the account exists and emails only existing ones', async () => {
    const user = await ctx.createUser();
    const unknown = ctx.newEmail();

    const known = await forgot(user.email);
    const missing = await forgot(unknown);

    expect([known.status, known.text]).toEqual([202, '{"status":"accepted"}']);
    expect([missing.status, missing.text]).toEqual([known.status, known.text]);
    expect(ctx.mail.to(unknown)).toEqual([]);
    expect(ctx.mail.to(user.email)[0]?.text).toContain(`${process.env.APP_URL}/reset-password?token=`);
    const stored = await ctx.prisma.authToken.findUniqueOrThrow({ where: { tokenHash: sha256(ctx.mail.token(user.email)) } });
    const lifetime = stored.expiresAt.getTime() - Date.now();
    expect(lifetime).toBeGreaterThan(29 * 60_000);
    expect(lifetime).toBeLessThanOrEqual(30 * 60_000);
  });

  it('changes the password, verifies the email, ends every session and annuls the other tokens', async () => {
    const user = await ctx.createUser();
    const sessions = [await ctx.signedIn(user.email), await ctx.signedIn(user.email)];
    const bystander = await ctx.createUser();
    const untouched = await ctx.signedIn(bystander.email);
    await ctx.prisma.user.update({ where: { id: user.id }, data: { emailVerifiedAt: null } });
    await ctx.client().post('/api/auth/email/resend', { email: user.email });
    await ctx.idle();
    const verification = ctx.mail.token(user.email);
    await forgot(user.email);
    const token = ctx.mail.token(user.email);

    expect((await reset(token)).status).toBe(204);

    const after = await find(user.id);
    expect(after.emailVerifiedAt).toBeInstanceOf(Date);
    expect(await argon2.verify(after.passwordHash!, NEW_PASSWORD)).toBe(true);
    expect(await ctx.prisma.session.count({ where: { userId: user.id } })).toBe(0);
    expect(await ctx.prisma.authToken.count({ where: { userId: user.id, usedAt: null } })).toBe(0);
    for (const client of sessions) expect((await client.get('/api/auth/me')).status).toBe(401);
    expect((await untouched.get('/api/auth/me')).status).toBe(200);
    expect((await ctx.client().post('/api/auth/login', { email: user.email, password: PASSWORD })).status).toBe(401);
    await ctx.signedIn(user.email, NEW_PASSWORD);
    for (const used of [token, verification]) {
      const response = used === token ? await reset(used) : await ctx.client().post('/api/auth/email/verify', { token: used, password: NEW_PASSWORD });
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_OR_EXPIRED_TOKEN');
    }
  });

  it('tells the owner by email, without a token, and only when the password changed', async () => {
    const user = await ctx.createUser();
    const notices = () => ctx.mail.to(user.email).filter(({ subject }) => subject === mailTexts.passwordChanged.subject);
    await forgot(user.email);
    const token = ctx.mail.token(user.email);

    await reset(token, 'short');
    await ctx.idle();
    expect(notices()).toEqual([]);

    await reset(token);
    await ctx.idle();
    expect(notices()).toHaveLength(1);
    expect(notices()[0]!.text).toContain(`${process.env.APP_URL}/forgot-password\n`);
    expect(notices()[0]!.text).not.toContain('token=');
  });

  it('changes the password although the notice cannot be sent', async () => {
    const user = await ctx.createUser();
    await forgot(user.email);
    const token = ctx.mail.token(user.email);

    ctx.mail.failing = true;
    try {
      expect((await reset(token)).status).toBe(204);
      await ctx.idle();
    } finally {
      ctx.mail.failing = false;
    }
    await ctx.signedIn(user.email, NEW_PASSWORD);
  });

  it('lets an account without password define one', async () => {
    const user = await ctx.createUser({ password: null });
    await forgot(user.email);

    expect((await reset(ctx.mail.token(user.email))).status).toBe(204);
    await ctx.signedIn(user.email, NEW_PASSWORD);
  });

  it('rejects expired and replaced tokens without changing the account', async () => {
    const user = await ctx.createUser();
    await forgot(user.email);
    const replaced = ctx.mail.token(user.email);
    await forgot(user.email);
    const expired = ctx.mail.token(user.email);
    await ctx.prisma.authToken.update({ where: { tokenHash: sha256(expired) }, data: { expiresAt: new Date(Date.now() - 1) } });

    for (const token of [replaced, expired]) {
      const response = await reset(token);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_OR_EXPIRED_TOKEN');
    }
    expect((await find(user.id)).passwordHash).toBe(user.passwordHash);
  });

  it('keeps the token usable after a password that breaks the policy', async () => {
    const user = await ctx.createUser();
    await forgot(user.email);
    const token = ctx.mail.token(user.email);

    const weak = await reset(token, 'short');

    expect(weak.status).toBe(400);
    expect(weak.body.error.code).toBe('VALIDATION_ERROR');
    expect((await reset(token)).status).toBe(204);
  });

  it('lets only one of several concurrent requests use a token', async () => {
    const user = await ctx.createUser();
    await forgot(user.email);
    const token = ctx.mail.token(user.email);

    const responses = await Promise.all(Array.from({ length: 5 }, () => reset(token)));

    expect(responses.map((response) => response.status).sort()).toEqual([204, 400, 400, 400, 400]);
  });

  it('leaves a single token after concurrent requests, without piling up the previous ones', async () => {
    const user = await ctx.createUser();

    await Promise.all([forgot(user.email), forgot(user.email), forgot(user.email)]);
    await ctx.idle();

    expect(await ctx.prisma.authToken.findMany({ where: { userId: user.id } })).toMatchObject([{ usedAt: null }]);
    await reset(ctx.mail.token(user.email));
    await forgot(user.email);
    expect(await ctx.prisma.authToken.findMany({ where: { userId: user.id } })).toMatchObject([{ usedAt: null }]);
  });
});
