import { csrfResponseSchema } from '@auth-login/contract';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, createAuthApp } from './support/auth-app.js';
import { type Client, setCookies } from './support/client.js';

const LOGOUT = '/api/auth/logout';

describe('CSRF protection', () => {
  let ctx: AuthApp;
  let appOrigin: string;

  beforeAll(async () => {
    ctx = await createAuthApp();
    appOrigin = new URL(process.env.APP_URL!).origin;
  });

  afterAll(async () => {
    await ctx.close();
  });

  const expectRejected = async (client: Client, headers: Record<string, string>) => {
    const response = await client.send(LOGOUT, undefined, headers);
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('CSRF_INVALID');
  };

  it('GET /auth/csrf returns the token that it also sets as an HttpOnly session cookie', async () => {
    const response = await ctx.client().get('/api/auth/csrf');

    const { csrfToken } = csrfResponseSchema.parse(response.body);
    const [cookie] = setCookies(response);
    expect(cookie).toBe(`csrf=${csrfToken}; Path=/; HttpOnly; SameSite=Lax`);
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it.each([
    'register',
    'email/verify',
    'email/resend',
    'login',
    'logout',
    'password/forgot',
    'password/reset',
    'email/change',
    'email/change/confirm',
  ])('requires a token on POST /auth/%s', async (path) => {
    const response = await ctx.client().send(`/api/auth/${path}`, {});

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('CSRF_INVALID');
  });

  it('rejects a missing header, a missing cookie, a mismatch and a forged signature', async () => {
    const client = ctx.client();
    const token = await client.csrfToken();
    await expectRejected(client, {});
    await expectRejected(ctx.client(), { 'X-CSRF-Token': token });
    await expectRejected(client, { 'X-CSRF-Token': await ctx.client().csrfToken() });

    // Equal header and cookie are not enough: the signature must be ours
    const forged = `${token.split('.')[0]}.${'A'.repeat(43)}`;
    client.cookies.set('csrf', forged);
    await expectRejected(client, { 'X-CSRF-Token': forged });
  });

  it('binds the token to the session', async () => {
    const user = await ctx.createUser();
    const anonymous = await ctx.client().csrfToken();
    const first = await ctx.signedIn(user.email);
    const second = await ctx.signedIn(user.email);
    const ofSecond = await second.csrfToken();

    for (const token of [anonymous, ofSecond]) {
      first.cookies.set('csrf', token);
      await expectRejected(first, { 'X-CSRF-Token': token });
    }
    // And a token of a session is useless without it
    const visitor = ctx.client();
    visitor.cookies.set('csrf', ofSecond);
    await expectRejected(visitor, { 'X-CSRF-Token': ofSecond });

    expect((await first.get('/api/auth/me')).status).toBe(200);
    expect((await first.post(LOGOUT)).status).toBe(204);
  });

  it.each([
    ['a foreign Origin', { Origin: 'https://evil.example.com' }],
    ['an opaque Origin', { Origin: 'null' }],
    ['a cross-site request without Origin', { 'Sec-Fetch-Site': 'cross-site' }],
    ['a same-site request without Origin', { 'Sec-Fetch-Site': 'same-site' }],
  ])('rejects %s even with a valid token', async (_name, headers: Record<string, string>) => {
    const response = await ctx.client().post(LOGOUT, undefined, headers);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('CSRF_INVALID');
  });

  it.each([
    ['the origin of APP_URL', () => ({ Origin: appOrigin })],
    ['Sec-Fetch-Site: same-origin', () => ({ 'Sec-Fetch-Site': 'same-origin' })],
    ['Sec-Fetch-Site: none', () => ({ 'Sec-Fetch-Site': 'none' })],
  ])('accepts a valid token with %s', async (_name, headers: () => Record<string, string>) => {
    expect((await ctx.client().post(LOGOUT, undefined, headers())).status).toBe(204);
  });
});
