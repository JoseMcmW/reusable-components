import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, createAuthApp, PASSWORD } from './support/auth-app.js';
import { setCookies } from './support/client.js';

describe('cookies with COOKIE_SECURE=true', () => {
  let ctx: AuthApp;

  beforeAll(async () => {
    process.env.COOKIE_SECURE = 'true';
    ctx = await createAuthApp();
  });

  afterAll(async () => {
    await ctx.close();
    process.env.COOKIE_SECURE = 'false';
  });

  it('uses the __Host- prefix with Secure, Path=/ and no Domain, also when clearing', async () => {
    const user = await ctx.createUser();
    const client = ctx.client();

    const csrf = await client.get('/api/auth/csrf');
    const login = await client.post('/api/auth/login', { email: user.email, password: PASSWORD });
    const me = await client.get('/api/auth/me');
    const logout = await client.post('/api/auth/logout');

    expect([login.status, me.status, logout.status]).toEqual([200, 200, 204]);
    const all = [csrf, login, logout].flatMap(setCookies);
    expect(all.map((cookie) => cookie.split('=')[0])).toEqual([
      '__Host-csrf',
      '__Host-sid',
      '__Host-csrf',
      '__Host-sid',
      '__Host-csrf',
    ]);
    for (const cookie of all) {
      expect(cookie.split('; ')).toEqual(expect.arrayContaining(['Path=/', 'HttpOnly', 'Secure', 'SameSite=Lax']));
      expect(cookie).not.toContain('Domain=');
    }
  });

  it('ignores a session cookie without the prefix', async () => {
    const user = await ctx.createUser();
    const client = await ctx.signedIn(user.email);
    client.cookies.set('sid', client.cookies.get('__Host-sid')!);
    client.cookies.delete('__Host-sid');

    expect((await client.get('/api/auth/me')).status).toBe(401);
  });
});
