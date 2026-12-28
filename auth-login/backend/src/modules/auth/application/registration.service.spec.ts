import { describe, expect, it, vi } from 'vitest';
import { BackgroundTasks } from '../../../common/background/background-tasks.js';
import type { AuthMailer } from '../../mail/application/auth-mailer.js';
import type { SessionRepository } from '../data/session.repository.js';
import type { UserRecord, UserRepository } from '../data/user.repository.js';
import type { AuthEvents } from './auth-events.js';
import type { OneTimeTokenService } from './one-time-token.service.js';
import type { PasswordHasher } from './password-hasher.js';
import { PasswordResetService } from './password-reset.service.js';
import { RegistrationService } from './registration.service.js';

const user: UserRecord = {
  id: 'user-1',
  email: 'user@example.com',
  passwordHash: 'hash',
  emailVerifiedAt: null,
  role: 'user',
};

/** `existing`: the account already in the database, if any. */
function setup(existing: UserRecord | null) {
  const users = {
    create: vi.fn().mockResolvedValue(existing ? null : user),
    findByEmail: vi.fn().mockResolvedValue(existing),
  };
  const hash = vi.fn().mockResolvedValue('new-hash');
  const mailer = { sendVerification: vi.fn(), sendPasswordReset: vi.fn(), sendAlreadyRegistered: vi.fn() };
  const background = new BackgroundTasks();
  const common = [
    { issue: vi.fn().mockResolvedValue('token') } as unknown as OneTimeTokenService,
    { hash } as unknown as PasswordHasher,
    mailer as unknown as AuthMailer,
    background,
    { record: vi.fn() } as unknown as AuthEvents,
  ] as const;
  const registration = new RegistrationService(users as unknown as UserRepository, ...common);
  const recovery = new PasswordResetService(users as unknown as UserRepository, {} as SessionRepository, ...common);
  return { registration, recovery, users, hash, mailer, background };
}

describe('email verification', () => {
  function verification(passwordMatches: boolean) {
    const tokens = { ownerOf: vi.fn().mockResolvedValue(user.id), consume: vi.fn() };
    const verify = vi.fn().mockResolvedValue(passwordMatches);
    const service = new RegistrationService(
      { findById: vi.fn().mockResolvedValue(user) } as unknown as UserRepository,
      tokens as unknown as OneTimeTokenService,
      { verify } as unknown as PasswordHasher,
      {} as AuthMailer,
      new BackgroundTasks(),
      { record: vi.fn() } as unknown as AuthEvents,
    );
    const execute = () => service.verifyEmail({ token: 'token', password: 'password' });
    return { execute, tokens, verify };
  }

  it('does not use the token when the password does not match', async () => {
    const { execute, tokens, verify } = verification(false);

    await expect(execute()).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(verify).toHaveBeenCalledWith('hash', 'password');
    expect(tokens.consume).not.toHaveBeenCalled();
  });

  it('uses the token with the right password', async () => {
    const { execute, tokens } = verification(true);

    await execute();

    expect(tokens.consume).toHaveBeenCalledWith('token', 'email_verification', expect.any(Function));
  });

  it('checks the token before the password', async () => {
    const { execute, tokens, verify } = verification(true);
    tokens.ownerOf.mockRejectedValue(new Error('invalid token'));

    await expect(execute()).rejects.toThrow('invalid token');
    expect(verify).not.toHaveBeenCalled();
  });
});

describe('anti-enumeration of the email requests', () => {
  it.each([
    ['a new email', null, 'sendVerification'],
    ['an unverified account', user, 'sendVerification'],
    ['a verified account', { ...user, emailVerifiedAt: new Date() }, 'sendAlreadyRegistered'],
  ] as const)('register hashes the password and sends one email for %s', async (_name, existing, method) => {
    const { registration, hash, mailer, background } = setup(existing);

    await registration.register({ email: user.email, password: 'a long password' });
    await background.idle();

    expect(hash).toHaveBeenCalledWith('a long password');
    expect(mailer[method]).toHaveBeenCalledTimes(1);
    const sent = Object.values(mailer).flatMap((send) => send.mock.calls);
    expect(sent).toHaveLength(1);
  });

  it('answers before looking up the account', () => {
    const { registration, recovery, users, mailer } = setup(user);
    users.findByEmail.mockReturnValue(new Promise(() => {}));

    expect(registration.resendVerification(user.email)).toBeUndefined();
    expect(recovery.requestReset(user.email)).toBeUndefined();
    expect(mailer.sendVerification).not.toHaveBeenCalled();
    expect(mailer.sendPasswordReset).not.toHaveBeenCalled();
  });

  it('sends nothing for an unknown email', async () => {
    const { registration, recovery, mailer, background } = setup(null);

    registration.resendVerification('unknown@example.com');
    recovery.requestReset('unknown@example.com');
    await background.idle();

    expect(Object.values(mailer).flatMap((send) => send.mock.calls)).toEqual([]);
  });
});
