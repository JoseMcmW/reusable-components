import { randomUUID } from 'node:crypto';
import { authConfigSchema } from '@auth-login/contract';
import { ConfigService } from '@nestjs/config';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AdminSeedService } from '../src/modules/auth/application/admin-seed.service.js';
import { type AuthApp, createAuthApp, PASSWORD, sha256 } from './support/auth-app.js';

const NEW_PASSWORD = 'a brand new password';

describe('roles and admin seed (H6)', () => {
  let ctx: AuthApp;
  let seed: AdminSeedService;

  beforeAll(async () => {
    ctx = await createAuthApp();
    const { AdminSeedService } = await import('../src/modules/auth/application/admin-seed.service.js');
    seed = ctx.app.get(AdminSeedService);
  });

  afterAll(async () => {
    await ctx.close();
  });

  const find = (email: string) => ctx.prisma.user.findUniqueOrThrow({ where: { email } });
  /** A session row as login creates it, also for accounts that could not sign in. */
  const openSession = async (userId: string) => {
    const token = randomUUID();
    await ctx.prisma.session.create({
      data: { userId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 60_000) },
    });
    return token;
  };

  it('GET /admin/ping answers 401 without a session', async () => {
    const response = await ctx.client().get('/api/admin/ping');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('GET /admin/ping answers 403 to a user and 200 to an admin, following the current role', async () => {
    const user = await ctx.createUser();
    const client = await ctx.signedIn(user.email);

    const forbidden = await client.get('/api/admin/ping');
    await ctx.prisma.user.update({ where: { id: user.id }, data: { role: 'admin' } });
    const allowed = await client.get('/api/admin/ping');

    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');
    expect([allowed.status, allowed.body]).toEqual([200, { ok: true }]);
  });

  it('seeds a verified admin that can sign in, and is idempotent', async () => {
    const email = ctx.newEmail();

    const first = await seed.ensureAdmin(` ${email.toUpperCase()}`, PASSWORD);
    const created = await find(email);
    const second = await seed.ensureAdmin(email, 'a different password');

    expect(first).toBe('created');
    expect(second).toBe('unchanged');
    expect(await find(email)).toEqual(created);
    const client = await ctx.signedIn(email);
    expect((await client.get('/api/admin/ping')).status).toBe(200);
  });

  it.each([
    ['a verified user', { verified: true }],
    ['an unverified user', { verified: false }],
    ['an account without password', { password: null }],
    ['an unverified admin', { verified: false, role: 'admin' as const }],
  ])('promotes %s, replacing the password and ending sessions and tokens', async (_name, options) => {
    const user = await ctx.createUser(options);
    // A session and a pending token obtained before the promotion
    const client = ctx.client();
    client.cookies.set('sid', await openSession(user.id));
    await ctx.client().post('/api/auth/password/forgot', { email: user.email });
    await ctx.idle();
    const token = ctx.mail.token(user.email);
    expect((await client.get('/api/auth/me')).status).toBe(200);

    expect(await seed.ensureAdmin(user.email, NEW_PASSWORD)).toBe('promoted');
    const promoted = await find(user.email);

    expect(promoted.role).toBe('admin');
    expect(promoted.emailVerifiedAt).toBeInstanceOf(Date);
    if (user.emailVerifiedAt) expect(promoted.emailVerifiedAt).toEqual(user.emailVerifiedAt);
    expect((await client.get('/api/auth/me')).status).toBe(401);
    expect(await ctx.prisma.session.count({ where: { userId: user.id } })).toBe(0);
    const reset = await ctx.client().post('/api/auth/password/reset', { token, password: PASSWORD });
    expect(reset.body.error.code).toBe('INVALID_OR_EXPIRED_TOKEN');
    expect((await ctx.client().post('/api/auth/login', { email: user.email, password: PASSWORD })).status).toBe(401);
    const admin = await ctx.signedIn(user.email, NEW_PASSWORD);
    // Running it again changes nothing, whatever the password
    expect(await seed.ensureAdmin(user.email, 'yet another password')).toBe('unchanged');
    expect(await find(user.email)).toEqual(promoted);
    expect((await admin.get('/api/admin/ping')).status).toBe(200);
  });

  it('rejects an admin password that breaks the policy', async () => {
    const email = ctx.newEmail();

    await expect(seed.ensureAdmin(email, 'short')).rejects.toThrow();
    expect(await ctx.prisma.user.findUnique({ where: { email } })).toBeNull();
    const user = await ctx.createUser();
    await expect(seed.ensureAdmin(user.email, 'short')).rejects.toThrow();
    expect(await find(user.email)).toEqual(user);
  });

  it('rejects the published password in production, and only there', async () => {
    const published = 'dev-only-admin-password';
    const email = ctx.newEmail();
    const config = ctx.app.get(ConfigService);
    const get = vi.spyOn(config, 'get').mockReturnValue('production');

    await expect(seed.ensureAdmin(email, published)).rejects.toThrow('ADMIN_PASSWORD must not be the value of .env.example');
    expect(await ctx.prisma.user.findUnique({ where: { email } })).toBeNull();

    get.mockRestore();
    expect(await seed.ensureAdmin(email, published)).toBe('created');
  });

  it('GET /auth/config reports Google as disabled without credentials', async () => {
    const response = await ctx.client().get('/api/auth/config');

    expect(authConfigSchema.parse(response.body)).toEqual({ googleEnabled: false });
  });
});
