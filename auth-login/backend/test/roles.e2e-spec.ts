import { authConfigSchema } from '@auth-login/contract';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AdminSeedService } from '../src/modules/auth/application/admin-seed.service.js';
import { type AuthApp, createAuthApp, PASSWORD } from './support/auth-app.js';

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

    expect(first).toEqual({ outcome: 'created', emailVerified: true });
    expect(second).toEqual({ outcome: 'unchanged', emailVerified: true });
    expect(await find(email)).toEqual(created);
    const client = await ctx.signedIn(email);
    expect((await client.get('/api/admin/ping')).status).toBe(200);
  });

  it.each([true, false])('promotes an existing user (verified: %s) changing only the role', async (verified) => {
    const user = await ctx.createUser({ verified });

    const result = await seed.ensureAdmin(user.email, 'a different password');

    expect(result).toEqual({ outcome: 'promoted', emailVerified: verified });
    expect(await find(user.email)).toMatchObject({
      role: 'admin',
      passwordHash: user.passwordHash,
      emailVerifiedAt: user.emailVerifiedAt,
    });
  });

  it('rejects an admin password that breaks the policy', async () => {
    const email = ctx.newEmail();

    await expect(seed.ensureAdmin(email, 'short')).rejects.toThrow();
    expect(await ctx.prisma.user.findUnique({ where: { email } })).toBeNull();
  });

  it('GET /auth/config reports Google as disabled without credentials', async () => {
    const response = await ctx.client().get('/api/auth/config');

    expect(authConfigSchema.parse(response.body)).toEqual({ googleEnabled: false });
  });
});
