import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, createAuthApp } from './support/auth-app.js';
import type { Client } from './support/client.js';

const wrong = 'a wrong password';

describe('rate limits', () => {
  let ctx: AuthApp;

  beforeAll(async () => {
    ctx = await createAuthApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  const statuses = async (times: number, call: (index: number) => Promise<{ status: number }>) => {
    const result = [];
    for (let index = 0; index < times; index += 1) result.push((await call(index)).status);
    return result;
  };

  const expectLimited = async (client: Client, path: string, body: object, windowSeconds: number) => {
    const response = await client.post(path, body);
    expect(response.status).toBe(429);
    expect(response.body.error.code).toBe('RATE_LIMITED');
    const retryAfter = Number(response.headers['retry-after']);
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(windowSeconds);
  };

  it('login: 5 per minute for an address and email, whatever the case of the email', async () => {
    const client = ctx.client();
    const email = ctx.newEmail();
    const login = (address: string) => client.post('/api/auth/login', { email: address, password: wrong });

    expect(await statuses(5, (i) => login(i % 2 ? ` ${email.toUpperCase()}` : email))).toEqual(Array(5).fill(401));
    await expectLimited(client, '/api/auth/login', { email, password: wrong }, 60);
    // Another email from the same address, and the same email from another address, still pass
    expect((await login(ctx.newEmail())).status).toBe(401);
    expect((await ctx.client().post('/api/auth/login', { email, password: wrong })).status).toBe(401);
  });

  it('login: 20 per 15 minutes for an address', async () => {
    const client = ctx.client();
    const login = () => client.post('/api/auth/login', { email: ctx.newEmail(), password: wrong });

    expect(await statuses(20, login)).toEqual(Array(20).fill(401));
    await expectLimited(client, '/api/auth/login', { email: ctx.newEmail(), password: wrong }, 900);
  });

  describe.each(['password/forgot', 'email/resend'])('%s', (path) => {
    const url = `/api/auth/${path}`;

    it('3 per hour for an address and email', async () => {
      const client = ctx.client();
      const email = ctx.newEmail();

      expect(await statuses(3, () => client.post(url, { email }))).toEqual([202, 202, 202]);
      await expectLimited(client, url, { email: email.toUpperCase() }, 3600);
      expect((await client.post(url, { email: ctx.newEmail() })).status).toBe(202);
    });

    it('10 per hour for an address', async () => {
      const client = ctx.client();

      expect(await statuses(10, () => client.post(url, { email: ctx.newEmail() }))).toEqual(Array(10).fill(202));
      await expectLimited(client, url, { email: ctx.newEmail() }, 3600);
    });
  });

  it.each([
    ['register', 5, 3600, {}],
    ['password/reset', 10, 900, { token: 'unknown', password: 'long enough password' }],
    ['email/verify', 10, 900, { token: 'unknown', password: 'password' }],
  ])('%s: %i per window for an address, counting rejected input', async (path, limit, window, body) => {
    const client = ctx.client();
    const url = `/api/auth/${path}`;

    expect(await statuses(limit, () => client.post(url, body))).not.toContain(429);
    await expectLimited(client, url, body, window);
  });

  it.each(['google', 'google/callback'])('%s: 20 per 15 minutes for an address', async (path) => {
    const client = ctx.client();
    const url = `/api/auth/${path}`;

    expect(await statuses(20, () => client.get(url))).toEqual(Array(20).fill(302));
    const response = await client.get(url);
    expect(response.status).toBe(429);
    expect(response.body.error.code).toBe('RATE_LIMITED');
    expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
    expect(Number(response.headers['retry-after'])).toBeLessThanOrEqual(900);
    // Per address
    expect((await ctx.client().get(url)).status).toBe(302);
  });

  it('does not count requests rejected by the CSRF check', async () => {
    const client = ctx.client();
    const body = { email: ctx.newEmail(), password: wrong };

    expect(await statuses(8, () => client.send('/api/auth/login', body))).toEqual(Array(8).fill(403));
    expect((await client.post('/api/auth/login', body)).status).toBe(401);
  });

  it('does not limit the other endpoints', async () => {
    const client = ctx.client();

    expect(await statuses(30, () => client.get('/api/auth/csrf'))).toEqual(Array(30).fill(200));
  });
});
