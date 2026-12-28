import { errorResponseSchema, publicUserSchema } from '@auth-login/contract';
import { Logger } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { type AuthApp, createAuthApp, PASSWORD, sha256 } from './support/auth-app.js';
import { setCookies } from './support/client.js';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

describe('login, session and logout (H3)', () => {
  let ctx: AuthApp;

  beforeAll(async () => {
    ctx = await createAuthApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  const login = (email: string, password = PASSWORD) => ctx.client().post('/api/auth/login', { email, password });
  const sessionsOf = (userId: string) => ctx.prisma.session.findMany({ where: { userId } });
  const sessionOf = (token: string) => ctx.prisma.session.findUnique({ where: { tokenHash: sha256(token) } });

  it('answers the same 401 for a wrong password, an unknown email and an account without password', async () => {
    const user = await ctx.createUser();
    const unverified = await ctx.createUser({ verified: false });
    const googleOnly = await ctx.createUser({ password: null });

    const responses = [];
    for (const email of [user.email, ctx.newEmail(), unverified.email, googleOnly.email]) {
      responses.push(await login(email, 'a wrong password'));
    }

    for (const response of responses) {
      expect(response.status).toBe(401);
      expect(response.text).toBe(responses[0]?.text);
      expect(errorResponseSchema.parse(response.body).error.code).toBe('INVALID_CREDENTIALS');
      expect(setCookies(response)).toEqual([]);
    }
  });

  it('answers 403 EMAIL_NOT_VERIFIED without creating a session', async () => {
    const user = await ctx.createUser({ verified: false });

    const response = await login(user.email);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('EMAIL_NOT_VERIFIED');
    expect(setCookies(response)).toEqual([]);
    expect(await sessionsOf(user.id)).toEqual([]);
  });

  it('sets the session cookie of the contract, stores only the token hash and clears the csrf cookie', async () => {
    const user = await ctx.createUser();

    const response = await login(`  ${user.email.toUpperCase()}`);

    expect(response.status).toBe(200);
    expect(publicUserSchema.parse(response.body.user)).toEqual({
      id: user.id,
      email: user.email,
      role: 'user',
      emailVerified: true,
      hasPassword: true,
    });
    expect(response.text).not.toContain('argon2');
    const cookies = setCookies(response);
    const session = cookies.find((cookie) => cookie.startsWith('sid='))!;
    const attributes = session.split('; ').slice(1);
    expect(attributes).toEqual(expect.arrayContaining(['HttpOnly', 'SameSite=Lax', 'Path=/', 'Max-Age=2592000']));
    expect(session).not.toMatch(/Domain=|Secure/);
    expect(cookies.find((cookie) => cookie.startsWith('csrf='))).toMatch(/^csrf=;.*Expires=Thu, 01 Jan 1970/);

    const token = session.slice(4, session.indexOf(';'));
    expect(Buffer.from(token, 'base64url')).toHaveLength(32);
    const [stored, ...others] = await sessionsOf(user.id);
    expect(others).toEqual([]);
    expect(stored?.tokenHash).toBe(sha256(token));
    expect(JSON.stringify(stored)).not.toContain(token);
    expect(stored!.expiresAt.getTime() - stored!.createdAt.getTime()).toBe(30 * DAY);
  });

  it('creates a new session on every login and revokes the one of the cookie sent', async () => {
    const user = await ctx.createUser();
    const client = await ctx.signedIn(user.email);
    const other = await ctx.signedIn(user.email);
    const first = client.cookies.get('sid')!;

    expect((await client.post('/api/auth/login', { email: user.email, password: PASSWORD })).status).toBe(200);
    const planted = ctx.client();
    planted.cookies.set('sid', 'chosen-by-an-attacker');
    await planted.post('/api/auth/login', { email: user.email, password: PASSWORD });

    expect(client.cookies.get('sid')).not.toBe(first);
    expect(planted.cookies.get('sid')).not.toBe('chosen-by-an-attacker');
    expect(await sessionOf(first)).toBeNull();
    expect((await other.get('/api/auth/me')).status).toBe(200);
    expect(await sessionsOf(user.id)).toHaveLength(3);
  });

  it('revokes the session of another account when signing in over it, but not on a failed login', async () => {
    const before = await ctx.createUser();
    const after = await ctx.createUser();
    const client = await ctx.signedIn(before.email);

    expect((await client.post('/api/auth/login', { email: after.email, password: 'a wrong password' })).status).toBe(401);
    expect(await sessionsOf(before.id)).toHaveLength(1);
    expect((await client.post('/api/auth/login', { email: after.email, password: PASSWORD })).status).toBe(200);

    expect(await sessionsOf(before.id)).toEqual([]);
    expect(await sessionsOf(after.id)).toHaveLength(1);
  });

  it('logs who signs in and who fails to, only with the id of the account', async () => {
    const user = await ctx.createUser();
    const log = vi.spyOn(Logger.prototype, 'log');

    try {
      await login(user.email);
      await login(user.email, 'a wrong password');
      await login(ctx.newEmail());
      expect(log.mock.calls).toEqual([
        [`login_succeeded user=${user.id}`],
        [`login_failed user=${user.id}`],
        ['login_failed'],
      ]);
    } finally {
      log.mockRestore();
    }
  });

  it('deletes the expired sessions of the user on the next login, and only those', async () => {
    const user = await ctx.createUser();
    const bystander = await ctx.createUser();
    await ctx.signedIn(user.email);
    await ctx.signedIn(bystander.email);
    const [active] = await sessionsOf(user.id);
    const expired = { expiresAt: new Date(Date.now() - 1) };
    const idle = { expiresAt: new Date(Date.now() + 60_000), lastSeenAt: new Date(Date.now() - 7 * DAY) };
    await ctx.prisma.session.createMany({
      data: [
        { userId: user.id, tokenHash: `expired-${user.id}`, ...expired },
        { userId: user.id, tokenHash: `idle-${user.id}`, ...idle },
        { userId: bystander.id, tokenHash: `expired-${bystander.id}`, ...expired },
      ],
    });

    await ctx.signedIn(user.email);

    const left = await sessionsOf(user.id);
    expect(left).toHaveLength(2);
    expect(left.map(({ tokenHash }) => tokenHash)).toContain(active!.tokenHash);
    expect(await sessionsOf(bystander.id)).toHaveLength(2);
  });

  it('GET /auth/me returns the user of the cookie', async () => {
    const user = await ctx.createUser();
    const client = await ctx.signedIn(user.email);

    const response = await client.get('/api/auth/me');

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({ id: user.id, email: user.email });
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it.each([
    ['no cookie', undefined],
    ['an unknown cookie', 'made-up'],
  ])('GET /auth/me answers 401 with %s', async (_name, token) => {
    const client = ctx.client();
    if (token) client.cookies.set('sid', token);

    const response = await client.get('/api/auth/me');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it.each([
    ['its absolute lifetime', { expiresAt: new Date(Date.now() - 1000) }],
    ['7 days without use', { lastSeenAt: new Date(Date.now() - 7 * DAY - 1000) }],
  ])('GET /auth/me answers 401 after %s and deletes the session', async (_name, data) => {
    const user = await ctx.createUser();
    const client = await ctx.signedIn(user.email);
    await ctx.prisma.session.updateMany({ where: { userId: user.id }, data });

    expect((await client.get('/api/auth/me')).status).toBe(401);
    expect(await sessionsOf(user.id)).toEqual([]);
  });

  it('updates lastSeenAt at most once per hour', async () => {
    const user = await ctx.createUser();
    const client = await ctx.signedIn(user.email);
    const token = client.cookies.get('sid')!;
    const seen = async (ago: number) => {
      const lastSeenAt = new Date(Date.now() - ago);
      await ctx.prisma.session.updateMany({ where: { userId: user.id }, data: { lastSeenAt } });
      expect((await client.get('/api/auth/me')).status).toBe(200);
      return (await sessionOf(token))!.lastSeenAt.getTime() - lastSeenAt.getTime();
    };

    expect(await seen(HOUR / 2)).toBe(0);
    expect(await seen(2 * HOUR)).toBeGreaterThanOrEqual(2 * HOUR);
  });

  it('logout deletes the session, clears both cookies and the old cookie stops working', async () => {
    const user = await ctx.createUser();
    const client = await ctx.signedIn(user.email);
    const other = await ctx.signedIn(user.email);
    const token = client.cookies.get('sid')!;

    const response = await client.post('/api/auth/logout');

    expect(response.status).toBe(204);
    for (const name of ['sid', 'csrf']) {
      expect(setCookies(response).find((cookie) => cookie.startsWith(`${name}=;`))).toContain('Expires=Thu, 01 Jan 1970');
    }
    expect(await sessionOf(token)).toBeNull();
    client.cookies.set('sid', token);
    expect((await client.get('/api/auth/me')).status).toBe(401);
    expect((await other.get('/api/auth/me')).status).toBe(200);
    // Idempotent, with the dead cookie and without any
    expect((await client.post('/api/auth/logout')).status).toBe(204);
    expect((await ctx.client().post('/api/auth/logout')).status).toBe(204);
  });
});
