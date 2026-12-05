import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../../../config/env.schema.js';
import type { OAuthAccountRepository } from '../data/oauth-account.repository.js';
import type { SessionRepository } from '../data/session.repository.js';
import type { TransactionRunner } from '../data/transaction.js';
import type { UserRepository } from '../data/user.repository.js';
import { GoogleLoginService } from './google-login.service.js';
import type { GoogleIdentity, GoogleOidcPort } from './google-oidc.port.js';
import type { OneTimeTokenService } from './one-time-token.service.js';
import { PendingAuthorizations } from './pending-authorization.js';
import type { SessionService } from './session.service.js';

const APP = 'http://app.test';
const env: Record<string, string> = {
  APP_URL: `${APP}/`,
  COOKIE_SECRET: 'x'.repeat(32),
  GOOGLE_CLIENT_ID: 'id',
  GOOGLE_CLIENT_SECRET: 'secret',
};
const identity: GoogleIdentity = { subject: 'sub-1', email: 'User@Example.com', emailVerified: true };

function setup(options: { env?: Record<string, string>; identity?: GoogleIdentity; linked?: object | null } = {}) {
  const config = { get: (name: string) => (options.env ?? env)[name] } as unknown as ConfigService<Env, true>;
  const google = {
    authorizationUrl: vi.fn().mockResolvedValue(new URL('https://google.test/auth')),
    exchangeCode: vi.fn().mockResolvedValue(options.identity ?? identity),
  };
  const users = { create: vi.fn().mockResolvedValue({ id: 'user-1' }), lock: vi.fn() };
  const accounts = { findByProviderAccount: vi.fn().mockResolvedValue(options.linked ?? null), create: vi.fn() };
  const sessions = { open: vi.fn().mockResolvedValue('session-token'), revoke: vi.fn() };
  const pending = new PendingAuthorizations(config);
  const service = new GoogleLoginService(
    google as unknown as GoogleOidcPort,
    pending,
    users as unknown as UserRepository,
    accounts as unknown as OAuthAccountRepository,
    {} as SessionRepository,
    sessions as unknown as SessionService,
    {} as OneTimeTokenService,
    { run: (work: (tx: object) => unknown) => work({}) } as unknown as TransactionRunner,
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
  return { service, complete, google, users, accounts, sessions };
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
    const { complete, google, sessions } = setup();

    await expect(complete(query)).resolves.toEqual({ redirectUrl: `${APP}/login?error=google_failed` });
    expect(google.exchangeCode).not.toHaveBeenCalled();
    expect(sessions.revoke).not.toHaveBeenCalled();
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

  it('turns a failure of Google into google_failed and logs no detail', async () => {
    const { service, complete, google } = setup();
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
  });
});
