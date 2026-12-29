import type { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import type { Env } from '../../../config/env.schema.js';
import type { UserRecord, UserRepository } from '../data/user.repository.js';
import type { AuthEvents } from './auth-events.js';
import { LoginService } from './login.service.js';
import type { PasswordHasher } from './password-hasher.js';
import type { SessionService } from './session.service.js';

const user: UserRecord = {
  id: 'user-1',
  email: 'user@example.com',
  passwordHash: 'stored-hash',
  emailVerifiedAt: new Date(),
  role: 'user',
};

function setup(options: { found?: UserRecord | null; matches?: boolean; token?: string | null; env?: object } = {}) {
  const { found = user, matches = true, token = 'session-token', env = {} } = options;
  const verify = vi.fn().mockResolvedValue(matches);
  const create = vi.fn().mockResolvedValue(token);
  const revoke = vi.fn();
  const record = vi.fn();
  const service = new LoginService(
    { findByEmail: vi.fn().mockResolvedValue(found) } as unknown as UserRepository,
    { verify } as unknown as PasswordHasher,
    { create, revoke } as unknown as SessionService,
    { record } as unknown as AuthEvents,
    { get: (name: string) => (env as Record<string, string>)[name] } as unknown as ConfigService<Env, true>,
  );
  const execute = (previousToken?: string) => service.execute({ email: user.email, password: 'password' }, previousToken);
  return { service, execute, verify, create, revoke, record };
}

describe('LoginService', () => {
  it('opens a session bound to the verified hash and returns the public user', async () => {
    const { execute, create } = setup();

    await expect(execute()).resolves.toEqual({
      sessionToken: 'session-token',
      user: { id: 'user-1', email: user.email, role: 'user', emailVerified: true, hasPassword: true },
    });
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ id: 'user-1', passwordHash: 'stored-hash' }));
  });

  it('records the outcome, with the user only when there is one', async () => {
    const success = setup();
    await success.execute();
    expect(success.record.mock.calls).toEqual([['login_succeeded', 'user-1']]);

    for (const [options, userId] of [
      [{ matches: false }, 'user-1'],
      [{ found: { ...user, emailVerifiedAt: null } }, 'user-1'],
      [{ token: null }, 'user-1'],
      [{ found: null, matches: false }, undefined],
    ] as const) {
      const failure = setup(options);
      await expect(failure.execute()).rejects.toThrow();
      expect(failure.record.mock.calls).toEqual([['login_failed', userId]]);
    }
  });

  it('revokes the previous session only when the new one is opened', async () => {
    const success = setup();
    await success.execute('previous-token');
    expect(success.revoke).toHaveBeenCalledWith('previous-token');

    const failure = setup({ matches: false });
    await expect(failure.execute('previous-token')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(failure.revoke).not.toHaveBeenCalled();
  });

  it('verifies a hash even for an unknown email', async () => {
    const { execute, verify, create } = setup({ found: null, matches: false });

    await expect(execute()).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(verify).toHaveBeenCalledWith(null, 'password');
    expect(create).not.toHaveBeenCalled();
  });

  it('does not reveal that an account is unverified to someone without the password', async () => {
    const unverified = { ...user, emailVerifiedAt: null };

    await expect(setup({ found: unverified, matches: false }).execute()).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    await expect(setup({ found: unverified }).execute()).rejects.toMatchObject({ code: 'EMAIL_NOT_VERIFIED' });
  });

  it('fails when the password changed while it was being checked', async () => {
    await expect(setup({ token: null }).execute()).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
  });

  it.each([
    [{}, false],
    [{ GOOGLE_CLIENT_ID: 'id' }, false],
    [{ GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret' }, true],
  ])('reports Google availability for %o', (env, googleEnabled) => {
    expect(setup({ env }).service.publicConfig()).toEqual({ googleEnabled });
  });
});
