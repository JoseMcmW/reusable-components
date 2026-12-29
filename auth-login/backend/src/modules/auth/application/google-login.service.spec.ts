import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BackgroundTasks } from '../../../common/background/background-tasks.js';
import type { Env } from '../../../config/env.schema.js';
import type { AuthMailer } from '../../mail/application/auth-mailer.js';
import type { OAuthAccountRepository } from '../data/oauth-account.repository.js';
import type { SessionRepository } from '../data/session.repository.js';
import type { TransactionRunner } from '../data/transaction.js';
import type { UserRepository } from '../data/user.repository.js';
import type { AuthEvents } from './auth-events.js';
import { GoogleLoginService } from './google-login.service.js';
import type { GoogleIdentity, GoogleOidcPort } from './google-oidc.port.js';
import type { OneTimeTokenService } from './one-time-token.service.js';
import { PendingAuthorizations } from './pending-authorization.js';
import type { SessionService } from './session.service.js';

const APP = 'http://app.test';
const env: Record<string, string> = {
  APP_URL: APP,
  COOKIE_SECRET: 'x'.repeat(32),
  GOOGLE_CLIENT_ID: 'id',
  GOOGLE_CLIENT_SECRET: 'secret',
};
const identity: GoogleIdentity = {
  subject: 'sub-1',
  email: 'User@Example.com',
  emailVerified: true,
  hostedDomain: undefined,
};

interface Options {
  env?: Record<string, string>;
  identity?: GoogleIdentity;
  linked?: object | null;
  /** The account that already has the email, and its Google account if any. */
  existing?: { emailVerifiedAt: Date | null; googleSubject?: string };
  /** The email the account has once locked, if it changed after being found. */
  lockedEmail?: string;
}

function setup(options: Options = {}) {
  const config = { get: (name: string) => (options.env ?? env)[name] } as unknown as ConfigService<Env, true>;
  const google = {
    authorizationUrl: vi.fn().mockResolvedValue(new URL('https://google.test/auth')),
    exchangeCode: vi.fn().mockResolvedValue(options.identity ?? identity),
  };
  const { existing } = options;
  const address = (options.identity ?? identity).email?.toLowerCase();
  const stored = existing && { id: 'user-1', email: address, ...existing };
  const users = {
    create: vi.fn().mockResolvedValue(existing ? null : { id: 'user-1' }),
    findByEmail: vi.fn().mockResolvedValue(stored),
    findById: vi.fn().mockResolvedValue(stored),
    lock: vi.fn().mockResolvedValue({ email: options.lockedEmail ?? address }),
    setPasswordHash: vi.fn(),
    markEmailVerified: vi.fn(),
  };
  const accounts = {
    findByProviderAccount: vi.fn().mockResolvedValue(options.linked ?? null),
    findByUser: vi.fn().mockResolvedValue(existing?.googleSubject ? { providerAccountId: existing.googleSubject } : null),
    create: vi.fn(),
  };
  const sessionRepository = { deleteAllForUser: vi.fn() };
  const tokens = { invalidateAll: vi.fn() };
  const sessions = { open: vi.fn().mockResolvedValue('session-token'), revoke: vi.fn() };
  const mailer = { sendGoogleLinked: vi.fn(), sendGoogleClaimed: vi.fn() };
  const events = { record: vi.fn() };
  const pending = new PendingAuthorizations(config);
  const service = new GoogleLoginService(
    google as unknown as GoogleOidcPort,
    pending,
    users as unknown as UserRepository,
    accounts as unknown as OAuthAccountRepository,
    sessionRepository as unknown as SessionRepository,
    sessions as unknown as SessionService,
    tokens as unknown as OneTimeTokenService,
    { run: (work: (tx: object) => unknown) => work({}) } as unknown as TransactionRunner,
    mailer as unknown as AuthMailer,
    new BackgroundTasks(),
    events as unknown as AuthEvents,
    config,
  );
  const complete = (query: Record<string, string> = {}, returnTo = '/admin') => {
    const started = pending.create(returnTo);
    return service.complete({
      query: new URLSearchParams({ code: 'code', state: started.state, ...query }),
      pendingCookie: pending.seal(started),
      previousToken: 'previous-token',
    });
  };
  return { service, complete, google, users, accounts, sessions, mailer, events };
}

describe('GoogleLoginService', () => {
  const log = vi.spyOn(Logger.prototype, 'error');

  beforeEach(() => {
    log.mockReset().mockImplementation(() => undefined);
  });

  afterEach(() => {
    log.mockReset();
  });

  it('redirects to google_disabled without credentials, never calling Google', async () => {
    const { service, complete, google } = setup({ env: { APP_URL: APP, COOKIE_SECRET: env.COOKIE_SECRET! } });
    const disabled = { redirectUrl: `${APP}/login?error=google_disabled` };

    await expect(service.start('/')).resolves.toEqual(disabled);
    await expect(complete()).resolves.toEqual(disabled);
    expect(google.authorizationUrl).not.toHaveBeenCalled();
    expect(google.exchangeCode).not.toHaveBeenCalled();
  });

  it('creates the account with the normalized email, opens a session and revokes the previous one', async () => {
    const { complete, users, sessions } = setup();

    await expect(complete()).resolves.toEqual({ redirectUrl: `${APP}/admin`, sessionToken: 'session-token' });
    expect(users.create.mock.calls[0]?.[0]).toMatchObject({ email: 'user@example.com', passwordHash: null });
    expect(sessions.revoke).toHaveBeenCalledWith('previous-token');
  });

  it.each([
    ['another state', { state: 'other' }],
    ['an error from Google', { error: 'access_denied' }],
    ['an empty code', { code: '' }],
  ])('does not redeem a callback with %s', async (_name, query) => {
    const { complete, google, sessions, events } = setup();

    await expect(complete(query)).resolves.toEqual({ redirectUrl: `${APP}/login?error=google_failed` });
    expect(google.exchangeCode).not.toHaveBeenCalled();
    expect(sessions.revoke).not.toHaveBeenCalled();
    expect(events.record.mock.calls).toEqual([['login_failed', undefined]]);
  });

  it('keeps the previous session when the sign-in is rejected', async () => {
    const { complete, sessions } = setup({ identity: { ...identity, emailVerified: false } });

    await expect(complete()).resolves.toEqual({ redirectUrl: `${APP}/login?error=google_email_not_verified` });
    expect(sessions.open).not.toHaveBeenCalled();
    expect(sessions.revoke).not.toHaveBeenCalled();
  });

  it('refuses an identity without email', async () => {
    const { complete, users } = setup({ identity: { ...identity, email: undefined } });

    await expect(complete()).resolves.toEqual({ redirectUrl: `${APP}/login?error=google_failed` });
    expect(users.create).not.toHaveBeenCalled();
  });

  const verified = { emailVerifiedAt: new Date() };

  it.each([
    ['a Gmail address', 'User@GMail.com', undefined],
    ['the hosted domain of the address', 'user@example.com', 'example.com'],
    ['the hosted domain in another case', 'user@example.com', 'EXAMPLE.Com'],
  ])('links a verified account for %s', async (_name, email, hostedDomain) => {
    const { complete, accounts, mailer, events } = setup({
      identity: { ...identity, email, hostedDomain },
      existing: verified,
    });

    await expect(complete()).resolves.toMatchObject({ sessionToken: 'session-token' });
    expect(accounts.create).toHaveBeenCalledOnce();
    expect(mailer.sendGoogleLinked).toHaveBeenCalledExactlyOnceWith(email.toLowerCase());
    expect(mailer.sendGoogleClaimed).not.toHaveBeenCalled();
    expect(events.record.mock.calls).toEqual([
      ['google_linked', 'user-1'],
      ['login_succeeded', 'user-1'],
    ]);
  });

  it.each([
    ['no hosted domain', 'user@example.com', undefined],
    ['another hosted domain', 'user@example.com', 'other.com'],
    ['the hosted domain of a parent', 'user@mail.example.com', 'example.com'],
    ['the hosted domain of a subdomain', 'user@example.com', 'mail.example.com'],
    ['a domain that only ends like Gmail', 'user@notgmail.com', undefined],
    ['a domain that only starts like Gmail', 'user@gmail.com.example.com', undefined],
  ])('requires the password to link a verified account with %s', async (_name, email, hostedDomain) => {
    const { complete, accounts, sessions, events } = setup({
      identity: { ...identity, email, hostedDomain },
      existing: verified,
    });

    await expect(complete()).resolves.toEqual({ redirectUrl: `${APP}/login?error=google_link_requires_password` });
    expect(accounts.create).not.toHaveBeenCalled();
    expect(sessions.open).not.toHaveBeenCalled();
    expect(sessions.revoke).not.toHaveBeenCalled();
    expect(events.record.mock.calls).toEqual([['login_failed', 'user-1']]);
  });

  it('reports the conflict with another Google account before asking for the password', async () => {
    const { complete, events } = setup({ existing: { ...verified, googleSubject: 'sub-2' } });

    await expect(complete()).resolves.toEqual({ redirectUrl: `${APP}/login?error=google_account_conflict` });
    expect(events.record.mock.calls).toEqual([['login_failed', 'user-1']]);
  });

  it('links nothing to an account that left the address while it was being linked', async () => {
    const { complete, accounts, sessions } = setup({
      identity: { ...identity, email: 'user@gmail.com' },
      existing: { emailVerifiedAt: new Date() },
      lockedEmail: 'other@example.com',
    });

    await expect(complete()).resolves.toEqual({ redirectUrl: `${APP}/login?error=google_failed` });
    expect(accounts.create).not.toHaveBeenCalled();
    expect(sessions.open).not.toHaveBeenCalled();
  });

  it('links and takes over an unverified account whatever the domain', async () => {
    const { complete, accounts, users, mailer, events } = setup({ existing: { emailVerifiedAt: null } });

    await expect(complete()).resolves.toMatchObject({ sessionToken: 'session-token' });
    expect(users.setPasswordHash).toHaveBeenCalledWith('user-1', null, expect.anything());
    expect(accounts.create).toHaveBeenCalledOnce();
    expect(mailer.sendGoogleClaimed).toHaveBeenCalledExactlyOnceWith('user@example.com');
    expect(mailer.sendGoogleLinked).not.toHaveBeenCalled();
    expect(events.record).toHaveBeenCalledWith('google_claimed', 'user-1');
  });

  it.each([
    [
      'fails at once',
      () => {
        throw new Error('broken template');
      },
    ],
    ['never ends', () => new Promise(() => undefined)],
  ])('signs in although the notice of the link %s', async (_name, send) => {
    const { complete, mailer } = setup({ existing: { emailVerifiedAt: null } });
    mailer.sendGoogleClaimed.mockImplementation(send);

    await expect(complete()).resolves.toMatchObject({ sessionToken: 'session-token' });
  });

  it.each([
    ['a new account', {}],
    ['an account already linked', { linked: { userId: 'user-1' } }],
    ['an account that another request has just linked', { existing: { ...verified, googleSubject: 'sub-1' } }],
  ])('sends no notice for %s', async (_name, options) => {
    const { complete, mailer, events } = setup(options);

    await expect(complete()).resolves.toMatchObject({ sessionToken: 'session-token' });
    expect(mailer.sendGoogleLinked).not.toHaveBeenCalled();
    expect(mailer.sendGoogleClaimed).not.toHaveBeenCalled();
    expect(events.record.mock.calls).toEqual([['login_succeeded', 'user-1']]);
  });

  it('turns a failure of Google into google_failed and logs no detail', async () => {
    const { service, complete, google, events } = setup();
    const failure = Object.assign(new Error('token abc for user@example.com'), { code: 'OAUTH_X' });
    google.authorizationUrl.mockRejectedValue(failure);
    google.exchangeCode.mockRejectedValue(failure);
    const failed = { redirectUrl: `${APP}/login?error=google_failed` };

    await expect(service.start('/')).resolves.toEqual(failed);
    await expect(complete()).resolves.toEqual(failed);
    expect(log.mock.calls).toEqual([
      ['Google sign-in failed: Error (OAUTH_X)'],
      ['Google sign-in failed: Error (OAUTH_X)'],
    ]);
    // Only the callback is an attempt: before it nobody has been identified
    expect(events.record.mock.calls).toEqual([['login_failed', undefined]]);
  });
});
