import { createHmac, randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { RateLimitRepository } from '../src/common/rate-limit/data/rate-limit.repository.js';
import type { DatabaseRateLimitStorage } from '../src/common/rate-limit/rate-limit.storage.js';
import { type AuthApp, createAuthApp, PASSWORD } from './support/auth-app.js';
import { Client, randomIp } from './support/client.js';

/** The repository and the storage of one app: each app has its own module graph, so import right after creating it. */
async function countersOf({ app }: AuthApp) {
  const data = await import('../src/common/rate-limit/data/rate-limit.repository.js');
  const service = await import('../src/common/rate-limit/rate-limit.storage.js');
  return {
    repository: app.get<RateLimitRepository>(data.RateLimitRepository),
    storage: app.get<DatabaseRateLimitStorage>(service.DatabaseRateLimitStorage),
  };
}

const attempt = (ctx: AuthApp, ip: string, email: string, password = 'a wrong password') =>
  new Client(ctx.app, ip).post('/api/auth/login', { email, password });

/** The counters live in PostgreSQL, shared by every instance. */
describe('rate limit counters', () => {
  let first: AuthApp;
  let second: AuthApp;
  let counters: Awaited<ReturnType<typeof countersOf>>;

  beforeAll(async () => {
    first = await createAuthApp();
    second = await createAuthApp();
    counters = await countersOf(second);
  });

  afterEach(() => vi.restoreAllMocks());

  afterAll(async () => {
    await first.close();
    await second.close();
  });

  it('keeps the counters when the application is created again', async () => {
    const ip = randomIp();
    const before = await createAuthApp();
    const email = before.newEmail();
    for (let index = 0; index < 5; index += 1) expect((await attempt(before, ip, email)).status).toBe(401);
    await before.close();

    const after = await createAuthApp();

    expect((await attempt(after, ip, email)).status).toBe(429);
    await after.close();
  });

  it.each([
    ['5 per address and email', 5, () => 'same'],
    ['20 per address', 20, () => randomUUID()],
  ])('requests at once to two instances do not pass the limit of %s', async (_name, limit, local) => {
    const ip = randomIp();
    const domain = `${randomUUID()}.example.com`;

    const responses = await Promise.all(
      Array.from({ length: 30 }, (_, i) => attempt(i % 2 ? second : first, ip, `${local()}@${domain}`)),
    );

    const count = (status: number) => responses.filter((response) => response.status === status).length;
    expect(count(401)).toBe(limit);
    expect(count(429)).toBe(30 - limit);
  });

  it('stores a keyed digest, never the address, the email or their unkeyed hash', async () => {
    const ip = randomIp();
    // Only the keys of this request: other test files share the table
    const increment = vi.spyOn(counters.storage, 'increment');

    await attempt(second, ip, second.newEmail());

    const raw = increment.mock.calls.map(([key]) => key);
    const digests = raw.map((key) =>
      createHmac('sha256', process.env.COOKIE_SECRET!).update(`rate-limit:${key}`).digest('base64url'),
    );
    expect(raw).toHaveLength(2);
    expect(await second.prisma.rateLimit.count({ where: { key: { in: digests } } })).toBe(2);
    expect(await second.prisma.rateLimit.count({ where: { key: { in: raw } } })).toBe(0);
  });

  it('counts in a sliding window, blocks without counting and starts over when the block ends', async () => {
    const key = randomUUID();
    const hit = () => counters.repository.hit(key, 1500, 2, 1500);

    expect(await hit()).toMatchObject({ totalHits: 1, blockedForMs: null });
    await sleep(900);
    expect(await hit()).toMatchObject({ totalHits: 2, blockedForMs: null });
    await sleep(900);
    // The first one left the window, so this one fits
    expect(await hit()).toMatchObject({ totalHits: 2, blockedForMs: null });

    const over = await hit();
    expect(over).toMatchObject({ totalHits: 3 });
    expect(over.blockedForMs).toBeGreaterThan(1400);
    await sleep(500);
    const during = await hit();
    expect(during.totalHits).toBe(3);
    expect(during.blockedForMs).toBeLessThan(over.blockedForMs! - 400);

    await sleep(1100);
    expect(await hit()).toMatchObject({ totalHits: 1, blockedForMs: null });
  });

  it('sweeps the counters whose window ended and keeps the others', async () => {
    const [ended, alive, blocked] = [randomUUID(), randomUUID(), randomUUID()];
    await counters.repository.hit(ended, 1, 5, 1);
    await counters.repository.hit(alive, 60_000, 5, 60_000);
    await counters.repository.hit(blocked, 60_000, 1, 60_000);
    await counters.repository.hit(blocked, 60_000, 1, 60_000);
    await sleep(20);

    await counters.storage.sweep();

    const rows = await second.prisma.rateLimit.findMany({ where: { key: { in: [ended, alive, blocked] } } });
    expect(rows.map((row) => row.key).sort()).toEqual([alive, blocked].sort());
  });

  it('refuses the request when it cannot be counted, and the Google pages go back to the login', async () => {
    vi.spyOn(counters.repository, 'hit').mockRejectedValue(new Error('database down'));
    const user = await second.createUser();

    // Even the right password does not sign in
    const response = await attempt(second, randomIp(), user.email, PASSWORD);
    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe('INTERNAL_ERROR');
    expect(await second.prisma.session.count({ where: { userId: user.id } })).toBe(0);

    for (const url of ['/api/auth/google', '/api/auth/google/callback']) {
      const client = second.client();
      client.cookies.set('oauth', 'pending');
      const redirected = await client.get(url);
      expect(redirected.status).toBe(302);
      expect(redirected.headers.location).toBe(`${process.env.APP_URL}/login?error=google_failed`);
      expect(redirected.headers['cache-control']).toBe('no-store');
      // Only the callback drops the pending sign-in
      expect(client.cookies.has('oauth')).toBe(url === '/api/auth/google');
    }
  });
});
