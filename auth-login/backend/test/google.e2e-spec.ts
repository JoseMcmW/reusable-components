import { createHash, createHmac, randomUUID } from 'node:crypto';
import { publicUserSchema } from '@auth-login/contract';
import type { Response } from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { GoogleIdentity } from '../src/modules/auth/application/google-oidc.port.js';
import { mailTexts } from '../src/modules/mail/templates/texts.js';
import { type AuthApp, createAuthApp, PASSWORD, sha256 } from './support/auth-app.js';
import { type Client, setCookies } from './support/client.js';
import { FakeGoogle } from './support/fake-google.js';

const START = '/api/auth/google';
const CALLBACK = '/api/auth/google/callback';

const CREDENTIALS = {
  GOOGLE_CLIENT_ID: 'test-client-id',
  GOOGLE_CLIENT_SECRET: 'test-client-secret',
  GOOGLE_REDIRECT_URI: 'http://localhost:5173/api/auth/google/callback',
};

const useCredentials = () => Object.assign(process.env, CREDENTIALS);
const dropCredentials = () => {
  for (const name of Object.keys(CREDENTIALS)) delete process.env[name];
};

const identity = (email: string, overrides: Partial<GoogleIdentity> = {}): GoogleIdentity => ({
  subject: randomUUID(),
  email,
  emailVerified: true,
  hostedDomain: undefined,
  ...overrides,
});

const cookieNamed = (response: Response, name: string) =>
  setCookies(response).find((cookie) => cookie.startsWith(`${name}=`));

const decodePending = (value: string) =>
  JSON.parse(Buffer.from(value.split('.')[0]!, 'base64url').toString()) as Record<string, string>;

describe('sign-in with Google (H4)', () => {
  let ctx: AuthApp;
  let google: FakeGoogle;
  let app: string;

  beforeAll(async () => {
    useCredentials();
    google = new FakeGoogle();
    ctx = await createAuthApp({ google });
    app = process.env.APP_URL!.replace(/\/+$/, '');
  });

  afterAll(async () => {
    await ctx.close();
    dropCredentials();
  });

  afterEach(() => {
    vi.useRealTimers();
    google.unavailable = false;
  });

  /** The browser leaves for Google and Google approves: returns the callback URL it would follow. */
  const approved = async (client: Client, who: GoogleIdentity, returnTo?: string, forged: { nonce?: string } = {}) => {
    const query = returnTo === undefined ? '' : `?${new URLSearchParams({ returnTo })}`;
    const start = await client.get(`${START}${query}`);
    expect(start.status).toBe(302);
    return `${CALLBACK}?${google.approve(start.headers.location!, who, forged)}`;
  };

  const signIn = async (client: Client, who: GoogleIdentity, returnTo?: string) =>
    client.get(await approved(client, who, returnTo));

  const userByEmail = (email: string) =>
    ctx.prisma.user.findUnique({ where: { email }, include: { sessions: true, oauthAccounts: true, tokens: true } });

  const domainOf = (email: string) => email.slice(email.indexOf('@') + 1);

  const linkGoogle = (userId: string, subject: string) =>
    ctx.prisma.oAuthAccount.create({ data: { userId, provider: 'google', providerAccountId: subject } });

  const expectRejected = (response: Response, code = 'google_failed') => {
    expect(response.status).toBe(302);
    expect(response.headers.location).toBe(`${app}/login?error=${code}`);
    expect(cookieNamed(response, 'sid')).toBeUndefined();
    expect(cookieNamed(response, 'oauth')).toMatch(/^oauth=;.*Expires=Thu, 01 Jan 1970/);
  };

  it('reports Google as enabled', async () => {
    expect((await ctx.client().get('/api/auth/config')).body).toEqual({ googleEnabled: true });
  });

  it('redirects to Google with PKCE, state and nonce, kept in a signed cookie of ten minutes', async () => {
    const response = await ctx.client().get(`${START}?returnTo=/admin`);

    expect(response.status).toBe(302);
    expect(response.headers['cache-control']).toBe('no-store');
    const target = new URL(response.headers.location!);
    expect(target.origin).toBe('https://google.test');

    const cookie = cookieNamed(response, 'oauth')!;
    const [pair = '', ...attributes] = cookie.split('; ');
    expect(attributes).toEqual(expect.arrayContaining(['HttpOnly', 'SameSite=Lax', 'Path=/', 'Max-Age=600']));
    expect(cookie).not.toMatch(/Domain=|Secure/);

    const value = pair.slice('oauth='.length);
    const [payload = '', signature] = value.split('.');
    const signed = `oauth-pending-authorization:${payload}`;
    expect(signature).toBe(createHmac('sha256', process.env.COOKIE_SECRET!).update(signed).digest('base64url'));
    const pending = decodePending(value);
    expect(pending.returnTo).toBe('/admin');
    expect(target.searchParams.get('state')).toBe(pending.state);
    expect(target.searchParams.get('nonce')).toBe(pending.nonce);
    expect(target.searchParams.get('code_challenge')).toBe(
      createHash('sha256').update(pending.codeVerifier!).digest('base64url'),
    );
    expect(response.headers.location).not.toContain(pending.codeVerifier);
  });

  it('answers google_failed when the redirect to Google cannot be built', async () => {
    google.unavailable = true;

    const response = await ctx.client().get(START);

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe(`${app}/login?error=google_failed`);
    expect(setCookies(response)).toEqual([]);
  });

  it('rule: an unknown email creates a verified account without password and signs it in', async () => {
    const email = ctx.newEmail();
    const who = identity(email.toUpperCase());
    const client = ctx.client();

    const response = await signIn(client, who, '/settings?tab=1');

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe(`${app}/settings?tab=1`);
    expect(response.headers['cache-control']).toBe('no-store');
    const session = cookieNamed(response, 'sid')!;
    expect(session.split('; ')).toEqual(expect.arrayContaining(['HttpOnly', 'SameSite=Lax', 'Path=/', 'Max-Age=2592000']));
    for (const name of ['oauth', 'csrf']) {
      expect(cookieNamed(response, name)).toMatch(new RegExp(`^${name}=;.*Expires=Thu, 01 Jan 1970`));
    }

    const user = await userByEmail(email);
    expect(user).toMatchObject({ role: 'user', passwordHash: null });
    expect(user!.emailVerifiedAt).not.toBeNull();
    expect(user!.oauthAccounts).toMatchObject([{ provider: 'google', providerAccountId: who.subject }]);
    expect(user!.sessions.map((stored) => stored.tokenHash)).toEqual([sha256(client.cookies.get('sid')!)]);
    const me = await client.get('/api/auth/me');
    expect(publicUserSchema.parse(me.body.user)).toMatchObject({ email, emailVerified: true, hasPassword: false });
  });

  it('rule: a linked subject signs into its user, even with another and unverified email', async () => {
    const user = await ctx.createUser();
    const who = identity(ctx.newEmail(), { emailVerified: false });
    await linkGoogle(user.id, who.subject);
    const client = ctx.client();

    const response = await signIn(client, who);

    expect(response.headers.location).toBe(`${app}/`);
    expect((await client.get('/api/auth/me')).body.user).toMatchObject({ id: user.id, email: user.email });
    expect(await userByEmail(who.email!)).toBeNull();
  });

  it.each([
    ['no account', undefined],
    ['a verified account', { verified: true }],
    ['an unverified account', { verified: false }],
  ])('rule: an email Google has not verified neither creates nor links, with %s', async (_name, options) => {
    const existing = options && (await ctx.createUser(options));
    const email = existing?.email ?? ctx.newEmail();
    const before = await userByEmail(email);
    const who = identity(email, { emailVerified: false });
    const client = ctx.client();

    expectRejected(await signIn(client, who), 'google_email_not_verified');

    expect(await userByEmail(email)).toEqual(before);
    expect(await ctx.prisma.oAuthAccount.count({ where: { providerAccountId: who.subject } })).toBe(0);
  });

  it('rule: a verified account is linked and keeps its password, sessions and tokens', async () => {
    const user = await ctx.createUser();
    const other = await ctx.signedIn(user.email);
    await ctx.client().post('/api/auth/password/forgot', { email: user.email });
    await ctx.idle();
    const who = identity(user.email, { hostedDomain: domainOf(user.email) });
    const client = ctx.client();

    await signIn(client, who);

    const stored = await userByEmail(user.email);
    expect(stored).toMatchObject({ id: user.id, passwordHash: user.passwordHash });
    expect(stored!.emailVerifiedAt).toEqual(user.emailVerifiedAt);
    expect(stored!.oauthAccounts).toMatchObject([{ providerAccountId: who.subject }]);
    expect(stored!.sessions).toHaveLength(2);
    expect(stored!.tokens).toMatchObject([{ usedAt: null }]);
    expect((await other.get('/api/auth/me')).status).toBe(200);
    expect((await client.get('/api/auth/me')).body.user).toMatchObject({ id: user.id, hasPassword: true });

    // The owner is told once, not on every sign-in
    await signIn(ctx.client(), who);
    await ctx.idle();
    const notices = ctx.mail.to(user.email).filter(({ subject }) => subject === mailTexts.googleLinked.subject);
    expect(notices).toHaveLength(1);
    expect(notices[0]!.text).toContain(mailTexts.googleLinked.intro);
  });

  it('rule: a verified Gmail account is linked, without a hosted domain', async () => {
    const email = `${randomUUID()}@gmail.com`;
    const user = await ctx.prisma.user.create({ data: { email, role: 'user', emailVerifiedAt: new Date() } });
    const who = identity(email.toUpperCase());
    const client = ctx.client();

    try {
      expect((await signIn(client, who)).headers.location).toBe(`${app}/`);

      expect((await userByEmail(email))!.oauthAccounts).toMatchObject([{ providerAccountId: who.subject }]);
      expect((await client.get('/api/auth/me')).body.user).toMatchObject({ id: user.id });
    } finally {
      // Outside the test domain, which is what the suite cleans up
      await ctx.prisma.user.delete({ where: { id: user.id } });
    }
  });

  it('rule: a verified account is linked when the hosted domain is that of the email, in any case', async () => {
    const user = await ctx.createUser();
    const who = identity(user.email, { hostedDomain: domainOf(user.email).toUpperCase() });
    const client = ctx.client();

    expect((await signIn(client, who)).headers.location).toBe(`${app}/`);

    expect((await userByEmail(user.email))!.oauthAccounts).toMatchObject([{ providerAccountId: who.subject }]);
    expect((await client.get('/api/auth/me')).body.user).toMatchObject({ id: user.id });
  });

  it.each([
    ['without a hosted domain', undefined],
    ['with the hosted domain of another one', 'other.example.com'],
  ])('rule: a verified account is not linked %s: it requires the password', async (_name, hostedDomain) => {
    const user = await ctx.createUser();
    const client = await ctx.signedIn(user.email);
    const previous = client.cookies.get('sid');
    const before = await userByEmail(user.email);
    const who = identity(user.email, { hostedDomain });

    expectRejected(await signIn(client, who), 'google_link_requires_password');

    expect(await userByEmail(user.email)).toEqual(before);
    expect(await ctx.prisma.oAuthAccount.count({ where: { providerAccountId: who.subject } })).toBe(0);
    // The password and the session the browser already had keep working
    expect(client.cookies.get('sid')).toBe(previous);
    expect((await client.get('/api/auth/me')).status).toBe(200);
    expect((await ctx.client().post('/api/auth/login', { email: user.email, password: PASSWORD })).status).toBe(200);
  });

  it('rule: an unverified account is linked, losing its password, sessions and pending tokens', async () => {
    // Someone registers an email that is not theirs
    const email = ctx.newEmail();
    await ctx.client().post('/api/auth/register', { email, password: PASSWORD });
    await ctx.idle();
    const verification = ctx.mail.token(email);
    await ctx.client().post('/api/auth/password/forgot', { email });
    await ctx.idle();
    const reset = ctx.mail.token(email);
    const registered = (await userByEmail(email))!;
    const planted = ctx.client();
    planted.cookies.set('sid', 'planted-session');
    await ctx.prisma.session.create({
      data: { userId: registered.id, tokenHash: sha256('planted-session'), expiresAt: new Date(Date.now() + 60_000) },
    });
    const client = ctx.client();

    // The owner of the email arrives with Google
    await signIn(client, identity(email));

    const stored = (await userByEmail(email))!;
    expect(stored).toMatchObject({ id: registered.id, passwordHash: null, role: 'user' });
    expect(stored.emailVerifiedAt).not.toBeNull();
    expect(stored.oauthAccounts).toHaveLength(1);
    expect(stored.sessions.map((session) => session.tokenHash)).toEqual([sha256(client.cookies.get('sid')!)]);
    expect(stored.tokens).toHaveLength(2);
    expect(stored.tokens.filter((token) => token.usedAt === null)).toEqual([]);
    await ctx.idle();
    expect(ctx.mail.to(email).at(-1)!.text).toContain(mailTexts.googleClaimed.intro);

    expect((await planted.get('/api/auth/me')).status).toBe(401);
    expect((await ctx.client().post('/api/auth/login', { email, password: PASSWORD })).status).toBe(401);
    for (const [path, token] of [
      ['email/verify', verification],
      ['password/reset', reset],
    ]) {
      const response = await ctx.client().post(`/api/auth/${path}`, { token, password: PASSWORD });
      expect(response.body.error.code).toBe('INVALID_OR_EXPIRED_TOKEN');
    }
    // The owner can still choose a password
    await ctx.client().post('/api/auth/password/forgot', { email });
    await ctx.idle();
    const chosen = { token: ctx.mail.token(email), password: 'a password of the owner' };
    expect((await ctx.client().post('/api/auth/password/reset', chosen)).status).toBe(204);
    expect((await ctx.client().post('/api/auth/login', { email, password: chosen.password })).status).toBe(200);
  });

  it.each([true, false])('rule: rejects a second Google account for a user (verified: %s)', async (verified) => {
    const user = await ctx.createUser({ verified });
    await linkGoogle(user.id, randomUUID());
    const before = await userByEmail(user.email);

    expectRejected(await signIn(ctx.client(), identity(user.email)), 'google_account_conflict');

    expect(await userByEmail(user.email)).toEqual(before);
  });

  it('creates one account when the same new user returns twice at once', async () => {
    const who = identity(ctx.newEmail());
    const clients = [ctx.client(), ctx.client()];
    const urls = [await approved(clients[0]!, who), await approved(clients[1]!, who)];

    const responses = await Promise.all(clients.map((client, index) => client.get(urls[index]!)));

    expect(responses.map((response) => response.headers.location)).toEqual([`${app}/`, `${app}/`]);
    const user = (await userByEmail(who.email!))!;
    expect(user.oauthAccounts).toHaveLength(1);
    expect(user.sessions).toHaveLength(2);
  });

  it('revokes the session sent with a successful callback, but not with a failed one', async () => {
    const before = await ctx.createUser();
    const client = await ctx.signedIn(before.email);
    const previous = client.cookies.get('sid')!;
    const sessionOf = (token: string) => ctx.prisma.session.findUnique({ where: { tokenHash: sha256(token) } });

    await signIn(client, identity(ctx.newEmail(), { emailVerified: false }));
    expect(await sessionOf(previous)).not.toBeNull();

    const email = ctx.newEmail();
    await signIn(client, identity(email));

    expect(await sessionOf(previous)).toBeNull();
    expect(client.cookies.get('sid')).not.toBe(previous);
    expect((await client.get('/api/auth/me')).body.user.email).toBe(email);
  });

  describe('rejects a callback', () => {
    const attempt = async (tamper: (client: Client, url: string) => string | void, forged: { nonce?: string } = {}) => {
      const who = identity(ctx.newEmail());
      const client = ctx.client();
      const url = await approved(client, who, '/admin', forged);
      const response = await client.get(tamper(client, url) ?? url);
      expectRejected(response);
      expect(await userByEmail(who.email!)).toBeNull();
    };

    const withQuery = (url: string, change: (query: URLSearchParams) => void) => {
      const target = new URL(url, 'http://test');
      change(target.searchParams);
      return `${target.pathname}${target.search}`;
    };

    it('without the oauth cookie', () => attempt((client) => void client.cookies.delete('oauth')));

    it('with a forged signature', () =>
      attempt((client) => {
        const [payload] = client.cookies.get('oauth')!.split('.');
        client.cookies.set('oauth', `${payload}.${createHmac('sha256', 'other').update(payload!).digest('base64url')}`);
      }));

    it('with an altered content', () =>
      attempt((client) => {
        const value = client.cookies.get('oauth')!;
        const altered = Buffer.from(JSON.stringify({ ...decodePending(value), returnTo: '/' })).toString('base64url');
        client.cookies.set('oauth', `${altered}.${value.split('.')[1]}`);
      }));

    it('more than ten minutes after it started', () =>
      attempt(() => {
        vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 10 * 60 * 1000 + 1000 });
      }));

    it('with another state', () => attempt((_client, url) => withQuery(url, (query) => query.set('state', 'other'))));

    it('without state', () => attempt((_client, url) => withQuery(url, (query) => query.delete('state'))));

    it('without code', () => attempt((_client, url) => withQuery(url, (query) => query.delete('code'))));

    it('when the user did not consent', () =>
      attempt((_client, url) =>
        withQuery(url, (query) => {
          query.delete('code');
          query.set('error', 'access_denied');
        }),
      ));

    it('whose ID token has another nonce', () => attempt(() => undefined, { nonce: 'other' }));

    it('with a code Google does not know', () =>
      attempt((_client, url) => withQuery(url, (query) => query.set('code', 'made-up'))));

    it('with the cookie of another sign-in', async () => {
      const victim = ctx.client();
      await victim.get(START);
      const attackerUrl = await approved(ctx.client(), identity(ctx.newEmail()));
      const exchanges = google.exchanges;

      expectRejected(await victim.get(attackerUrl));
      expect(google.exchanges).toBe(exchanges);
    });

    it('a second time', async () => {
      const client = ctx.client();
      const url = await approved(client, identity(ctx.newEmail()));
      expect((await client.get(url)).headers.location).toBe(`${app}/`);

      expectRejected(await client.get(url));
    });
  });

  it.each(['https://evil.com', '//evil.com', '/\\evil.com', '/\t/evil.com', 'evil.com'])(
    'returnTo=%j ends at /',
    async (returnTo) => {
      const response = await signIn(ctx.client(), identity(ctx.newEmail()), returnTo);

      expect(response.headers.location).toBe(`${app}/`);
    },
  );

  it('ignores a returnTo given twice', async () => {
    const client = ctx.client();
    const start = await client.get(`${START}?returnTo=/admin&returnTo=//evil.com`);

    expect(decodePending(client.cookies.get('oauth')!).returnTo).toBe('/');
    expect(start.status).toBe(302);
  });
});

describe('sign-in with Google, secure cookies', () => {
  let ctx: AuthApp;

  beforeAll(async () => {
    useCredentials();
    process.env.COOKIE_SECURE = 'true';
    ctx = await createAuthApp({ google: new FakeGoogle() });
  });

  afterAll(async () => {
    await ctx.close();
    process.env.COOKIE_SECURE = 'false';
    dropCredentials();
  });

  it('names the cookie __Host-oauth', async () => {
    const response = await ctx.client().get(START);

    const cookie = cookieNamed(response, '__Host-oauth')!;
    expect(cookie.split('; ')).toEqual(expect.arrayContaining(['Path=/', 'HttpOnly', 'Secure', 'SameSite=Lax']));
    expect(cookie).not.toContain('Domain=');
  });
});

describe('sign-in with Google without credentials', () => {
  let ctx: AuthApp;
  const google = new FakeGoogle();

  beforeAll(async () => {
    dropCredentials();
    ctx = await createAuthApp({ google });
  });

  afterAll(async () => {
    await ctx.close();
  });

  it('is reported as disabled', async () => {
    expect((await ctx.client().get('/api/auth/config')).body).toEqual({ googleEnabled: false });
  });

  it.each([START, `${CALLBACK}?code=code&state=state`])('%s redirects to google_disabled', async (url) => {
    const response = await ctx.client().get(url);

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe(`${process.env.APP_URL}/login?error=google_disabled`);
    expect(cookieNamed(response, 'sid')).toBeUndefined();
    expect(google.exchanges).toBe(0);
  });
});
