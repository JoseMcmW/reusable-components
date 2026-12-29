import type { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import { sha256Hex } from '../../../common/crypto/tokens.js';
import type { Env } from '../../../config/env.schema.js';
import type { AuthTokenRecord, AuthTokenRepository } from '../data/auth-token.repository.js';
import type { TransactionRunner } from '../data/transaction.js';
import type { UserRepository } from '../data/user.repository.js';
import { OneTimeTokenService } from './one-time-token.service.js';

const pending: AuthTokenRecord = {
  id: 'token-1',
  userId: 'user-1',
  type: 'password_reset',
  tokenHash: sha256Hex('secret'),
  expiresAt: new Date(Date.now() + 60_000),
  usedAt: null,
  newEmail: null,
};

const user = { id: 'user-1', email: 'user@example.com', passwordHash: 'hash' };

function setup(found: AuthTokenRecord | null = pending, consumed = true) {
  const tokens = {
    create: vi.fn(),
    findByHash: vi.fn().mockResolvedValue(found),
    consume: vi.fn().mockResolvedValue(consumed),
    deleteAll: vi.fn(),
    invalidatePending: vi.fn(),
    delete: vi.fn(),
  };
  const config: Record<string, number> = {
    EMAIL_VERIFICATION_TTL_HOURS: 24,
    PASSWORD_RESET_TTL_MINUTES: 30,
    EMAIL_CHANGE_TTL_MINUTES: 60,
  };
  const service = new OneTimeTokenService(
    tokens as unknown as AuthTokenRepository,
    { lock: vi.fn().mockResolvedValue({ email: user.email, passwordHash: user.passwordHash }) } as unknown as UserRepository,
    { run: (work: (tx: object) => unknown) => work({}) } as unknown as TransactionRunner,
    { get: (name: string) => config[name] } as unknown as ConfigService<Env, true>,
  );
  return { service, tokens };
}

describe('OneTimeTokenService', () => {
  it.each([
    ['email_verification' as const, 24 * 3_600_000],
    ['password_reset' as const, 30 * 60_000],
    ['email_change' as const, 60 * 60_000],
  ])('issues a %s token, replacing the previous ones', async (type, lifetime) => {
    const { service, tokens } = setup();

    const token = (await service.issue(user, type))!;

    expect(tokens.deleteAll).toHaveBeenCalledWith('user-1', type, {});
    const [created] = tokens.create.mock.calls[0] as [AuthTokenRecord];
    expect(created.tokenHash).toBe(sha256Hex(token));
    expect(Math.abs(created.expiresAt.getTime() - Date.now() - lifetime)).toBeLessThan(5000);
  });

  it.each([
    ['password_reset' as const, { email: 'previous@example.com' }],
    ['email_change' as const, { email: 'previous@example.com' }],
    ['email_change' as const, { passwordHash: 'previous-hash' }],
  ])('issues no %s token when the account read before is stale: %o', async (type, stale) => {
    const { service, tokens } = setup();

    await expect(service.issue({ ...user, ...stale }, type)).resolves.toBeNull();
    expect(tokens.deleteAll).not.toHaveBeenCalled();
    expect(tokens.create).not.toHaveBeenCalled();
  });

  it('applies the effect for the owner of a valid token', async () => {
    const apply = vi.fn();

    await expect(setup().service.consume('secret', 'password_reset', apply)).resolves.toBe('user-1');

    expect(apply).toHaveBeenCalledWith('user-1', {}, pending);
  });

  it('tells the owner of a token without using it', async () => {
    const { service, tokens } = setup();

    await expect(service.ownerOf('secret', 'password_reset')).resolves.toBe('user-1');
    expect(tokens.consume).not.toHaveBeenCalled();
  });

  it.each([
    ['unknown', null, true],
    ['of another type', { ...pending, type: 'email_verification' as const }, true],
    ['expired', { ...pending, expiresAt: new Date(Date.now() - 1) }, true],
    ['already used', { ...pending, usedAt: new Date() }, true],
    ['used by a concurrent request', pending, false],
  ])('rejects a token that is %s', async (_name, found, consumed) => {
    const apply = vi.fn();

    await expect(setup(found, consumed).service.consume('secret', 'password_reset', apply)).rejects.toMatchObject({
      code: 'INVALID_OR_EXPIRED_TOKEN',
    });
    expect(apply).not.toHaveBeenCalled();
  });
});
