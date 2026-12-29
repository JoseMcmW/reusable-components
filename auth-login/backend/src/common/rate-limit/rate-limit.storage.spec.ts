import { describe, expect, it, vi } from 'vitest';
import { DatabaseRateLimitStorage } from './rate-limit.storage.js';

describe('DatabaseRateLimitStorage', () => {
  const increment = (expiresInMs: number, blockedForMs: number | null) => {
    const repository = { hit: async () => ({ totalHits: 6, expiresInMs, blockedForMs }) };
    const config = { get: () => 'x'.repeat(32) };
    return new DatabaseRateLimitStorage(repository as never, config as never).increment('key', 900_000, 5, 900_000);
  };

  it('sweeps expired counters every minute until the app closes', async () => {
    vi.useFakeTimers();
    const repository = { deleteExpired: vi.fn(async () => 0) };
    const config = { get: () => 'x'.repeat(32) };
    const storage = new DatabaseRateLimitStorage(repository as never, config as never);
    storage.onModuleInit();
    await vi.advanceTimersByTimeAsync(120_000);
    storage.onModuleDestroy();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(repository.deleteExpired).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  // The columns round to the millisecond: a new window reads up to half a millisecond longer than asked
  it('never answers more seconds than the window because of the rounding of the database', async () => {
    expect(await increment(900_000.4, 900_000.4)).toMatchObject({ timeToExpire: 900, timeToBlockExpire: 900, isBlocked: true });
  });

  it('rounds up what is left and tells a blocked counter from a free one', async () => {
    expect(await increment(1500, 1)).toMatchObject({ timeToExpire: 2, timeToBlockExpire: 1, isBlocked: true });
    expect(await increment(1500, null)).toMatchObject({ isBlocked: false, timeToBlockExpire: 0 });
  });
});
