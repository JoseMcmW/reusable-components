import type { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sha256Hex } from '../../../common/crypto/tokens.js';
import type { Env } from '../../../config/env.schema.js';
import type { SessionRecord, SessionRepository } from '../data/session.repository.js';
import type { TransactionRunner } from '../data/transaction.js';
import type { UserRepository } from '../data/user.repository.js';
import { DAY_MS, SessionService, TOUCH_INTERVAL_MS } from './session.service.js';

const NOW = new Date('2026-01-31T12:00:00Z').getTime();
const ago = (ms: number) => new Date(NOW - ms);

const session = (overrides: Partial<SessionRecord> = {}): SessionRecord => ({
  id: 'session-1',
  userId: 'user-1',
  tokenHash: sha256Hex('token'),
  createdAt: ago(DAY_MS),
  lastSeenAt: ago(0),
  expiresAt: new Date(NOW + DAY_MS),
  user: { id: 'user-1', email: 'user@example.com', passwordHash: 'hash', emailVerifiedAt: new Date(), role: 'user' },
  ...overrides,
});

const verified = { id: 'user-1', email: 'user@example.com', passwordHash: 'hash' };

function setup(found: SessionRecord | null = session()) {
  const sessions = {
    create: vi.fn(),
    deleteExpired: vi.fn(),
    findByTokenHash: vi.fn().mockResolvedValue(found),
    touch: vi.fn(),
    deleteByTokenHash: vi.fn(),
  };
  const config: Record<string, number> = { SESSION_TTL_DAYS: 30, SESSION_IDLE_DAYS: 7 };
  const service = new SessionService(
    sessions as unknown as SessionRepository,
    { lock: vi.fn().mockResolvedValue({ email: 'user@example.com', passwordHash: 'hash' }) } as unknown as UserRepository,
    { run: (work: (tx: object) => unknown) => work({}) } as unknown as TransactionRunner,
    { get: (name: string) => config[name] } as unknown as ConfigService<Env, true>,
  );
  return { service, sessions };
}

describe('SessionService', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('stores only the hash of a new token, with the absolute expiry', async () => {
    const { service, sessions } = setup();

    const token = await service.create(verified);

    expect(sessions.create.mock.calls[0]?.[0]).toEqual({
      userId: 'user-1',
      tokenHash: sha256Hex(token!),
      createdAt: ago(0),
      lastSeenAt: ago(0),
      expiresAt: new Date(NOW + 30 * DAY_MS),
    });
  });

  it.each([
    ['password', { passwordHash: 'previous-hash' }],
    ['email', { email: 'previous@example.com' }],
  ])('creates nothing if the %s changed since it was verified', async (_name, stale) => {
    const { service, sessions } = setup();

    await expect(service.create({ ...verified, ...stale })).resolves.toBeNull();
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it('resolves a valid session by the hash of the token', async () => {
    const { service, sessions } = setup();

    await expect(service.authenticate('token')).resolves.toEqual({
      id: 'user-1',
      email: 'user@example.com',
      role: 'user',
    });
    expect(sessions.findByTokenHash).toHaveBeenCalledWith(sha256Hex('token'));
    expect(sessions.touch).not.toHaveBeenCalled();
  });

  it.each([
    ['the absolute expiry', { expiresAt: ago(0) }],
    ['the idle limit', { lastSeenAt: ago(7 * DAY_MS) }],
  ])('rejects and deletes a session past %s', async (_name, overrides) => {
    const { service, sessions } = setup(session(overrides));

    await expect(service.authenticate('token')).resolves.toBeNull();
    expect(sessions.deleteByTokenHash).toHaveBeenCalledWith(sha256Hex('token'));
  });

  it.each([
    [TOUCH_INTERVAL_MS - 1, 0],
    [TOUCH_INTERVAL_MS, 1],
    [7 * DAY_MS - 1, 1],
  ])('after %i ms without use writes lastSeenAt %i times', async (idle, writes) => {
    const { service, sessions } = setup(session({ lastSeenAt: ago(idle) }));

    await expect(service.authenticate('token')).resolves.not.toBeNull();
    expect(sessions.touch).toHaveBeenCalledTimes(writes);
  });

  it('rejects an unknown token', async () => {
    await expect(setup(null).service.authenticate('token')).resolves.toBeNull();
  });
});
