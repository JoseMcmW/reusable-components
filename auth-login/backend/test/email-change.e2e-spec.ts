import { Logger } from '@nestjs/common';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AdminSeedService } from '../src/modules/auth/application/admin-seed.service.js';
import type { PasswordHasher } from '../src/modules/auth/application/password-hasher.js';
import type { UserRepository } from '../src/modules/auth/data/user.repository.js';
import { mailTexts } from '../src/modules/mail/templates/texts.js';
import { type AuthApp, createAuthApp, PASSWORD, sha256 } from './support/auth-app.js';
import { type Client, randomIp } from './support/client.js';

describe('email change (RC-058)', () => {
  let ctx: AuthApp;

  beforeAll(async () => {
    // Unlike the default, so that the lifetime below proves that the variable is read
    process.env.EMAIL_CHANGE_TTL_MINUTES = '90';
    ctx = await createAuthApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  const request = async (client: Client, newEmail: string, password = PASSWORD) => {
    const response = await client.post('/api/auth/email/change', { newEmail, password });
    await ctx.idle();
    return response;
  };
  const confirm = async (client: Client, token: string, password = PASSWORD) => {
    const response = await client.post('/api/auth/email/change/confirm', { token, password });
    await ctx.idle();
    return response;
  };
  const find = (id: string) => ctx.prisma.user.findUniqueOrThrow({ where: { id } });
  const expectInvalidToken = (response: { status: number; body: { error: { code: string } } }) => {
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_OR_EXPIRED_TOKEN');
  };

  /** A signed in user who asked for a change to a free address. */
  async function requested() {
    const user = await ctx.createUser();
    const client = await ctx.signedIn(user.email);
    const newEmail = ctx.newEmail();
    expect((await request(client, newEmail)).status).toBe(202);
    return { user, client, newEmail, token: ctx.mail.token(newEmail) };
  }

  it('sends a single-use link with an expiry to the new address only, and changes nothing yet', async () => {
    const user = await ctx.createUser();
    const client = await ctx.signedIn(user.email);
    const newEmail = ctx.newEmail();

    const response = await request(client, `  ${newEmail.toUpperCase()} `);

    expect([response.status, response.text]).toEqual([202, '{"status":"accepted"}']);
    expect(ctx.mail.to(user.email)).toEqual([]);
    const [message] = ctx.mail.to(newEmail);
    expect(message?.subject).toBe(mailTexts.emailChange.subject);
    expect(message?.text).toContain(`${process.env.APP_URL}/confirm-email-change?token=`);
    const stored = await ctx.prisma.authToken.findUniqueOrThrow({ where: { tokenHash: sha256(ctx.mail.token(newEmail)) } });
    expect(stored).toMatchObject({ userId: user.id, type: 'email_change', newEmail, usedAt: null });
    const lifetime = stored.expiresAt.getTime() - Date.now();
    expect(lifetime).toBeGreaterThan(89 * 60_000);
    expect(lifetime).toBeLessThanOrEqual(90 * 60_000);
    expect((await find(user.id)).email).toBe(user.email);
  });

  it('logs the change only with the id of the account', async () => {
    const { user, client, token } = await requested();
    const log = vi.spyOn(Logger.prototype, 'log');

    try {
      expect((await confirm(client, token)).status).toBe(204);
      expect(log.mock.calls).toEqual([[`email_changed user=${user.id}`]]);
    } finally {
      log.mockRestore();
    }
  });

  it('changes and verifies the email, tells the previous one, ends the other sessions and keeps this one', async () => {
    const { user, client, newEmail, token } = await requested();
    const other = await ctx.signedIn(user.email);
    const untouched = await ctx.signedIn((await ctx.createUser()).email);
    await ctx.prisma.user.update({ where: { id: user.id }, data: { emailVerifiedAt: null } });
    // Pending links of the old mailbox
    await ctx.client().post('/api/auth/password/forgot', { email: user.email });
    await ctx.idle();
    const resetToken = ctx.mail.token(user.email);

    // The one who uses the link is the signed in browser
    expect((await confirm(client, token)).status).toBe(204);

    const after = await find(user.id);
    expect(after.email).toBe(newEmail);
    expect(after.emailVerifiedAt).toBeInstanceOf(Date);
    expect(after.passwordHash).toBe(user.passwordHash);
    const notice = ctx.mail.to(user.email).at(-1);
    expect(notice?.subject).toBe(mailTexts.emailChanged.subject);
    expect(notice?.text).toContain(newEmail);
    expect(ctx.mail.to(newEmail)).toHaveLength(1);
    expect((await client.get('/api/auth/me')).body.user.email).toBe(newEmail);
    expect((await other.get('/api/auth/me')).status).toBe(401);
    expect((await untouched.get('/api/auth/me')).status).toBe(200);
    expect(await ctx.prisma.session.count({ where: { userId: user.id } })).toBe(1);
    expect(await ctx.prisma.authToken.count({ where: { userId: user.id, usedAt: null } })).toBe(0);
    expectInvalidToken(await ctx.client().post('/api/auth/password/reset', { token: resetToken, password: 'another password 1' }));
    expect((await ctx.client().post('/api/auth/login', { email: user.email, password: PASSWORD })).status).toBe(401);
    await ctx.signedIn(newEmail);
  });

  it('closes every session of the account when the link is used without it (or with another one)', async () => {
    const { user, token, newEmail } = await requested();
    const sessions = [await ctx.signedIn(user.email), await ctx.signedIn(user.email)];
    const bystander = await ctx.signedIn((await ctx.createUser()).email);

    expect((await confirm(bystander, token)).status).toBe(204);

    for (const client of sessions) expect((await client.get('/api/auth/me')).status).toBe(401);
    expect((await bystander.get('/api/auth/me')).status).toBe(200);
    expect((await find(user.id)).email).toBe(newEmail);
  });

  it('needs the password of the account, and a wrong one does not use the link', async () => {
    const { user, client, token, newEmail } = await requested();

    const wrong = await confirm(ctx.client(), token, 'not the password');
    const missing = await ctx.client().post('/api/auth/email/change/confirm', { token });

    expect([wrong.status, wrong.body.error.code]).toEqual([401, 'INVALID_CREDENTIALS']);
    expect([missing.status, missing.body.error.code]).toEqual([400, 'VALIDATION_ERROR']);
    expect((await find(user.id)).email).toBe(user.email);
    expect((await client.get('/api/auth/me')).status).toBe(200);
    expect((await confirm(client, token)).status).toBe(204);
    expect((await find(user.id)).email).toBe(newEmail);
  });

  describe('a write decided on what was read before the change or the recovery', () => {
    // Imported after the application, which loads its own copy of the modules
    const provider = async <T>(path: string, name: string) =>
      ctx.app.get<T>(((await import(path)) as Record<string, new () => T>)[name]!);
    let users: UserRepository;
    let hasher: PasswordHasher;
    let seed: AdminSeedService;

    beforeAll(async () => {
      users = await provider('../src/modules/auth/data/user.repository.js', 'UserRepository');
      hasher = await provider('../src/modules/auth/application/password-hasher.js', 'PasswordHasher');
      seed = await provider('../src/modules/auth/application/admin-seed.service.js', 'AdminSeedService');
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    /** Runs `meanwhile` once, after the next call to the method has its answer and before the caller sees it. */
    function interleave<T extends object>(target: T, method: keyof T & string, meanwhile: () => Promise<void>) {
      const original = (target[method] as (...args: unknown[]) => Promise<unknown>).bind(target);
      const spy = vi.spyOn(target as Record<string, (...args: unknown[]) => Promise<unknown>>, method);
      spy.mockImplementationOnce(async (...args) => {
        const result = await original(...args);
        await meanwhile();
        return result;
      });
    }

    const confirmNow = (token: string) => async () => {
      const response = await ctx.client().post('/api/auth/email/change/confirm', { token, password: PASSWORD });
      expect(response.status).toBe(204);
    };
    const pendingTokens = (userId: string) => ctx.prisma.authToken.count({ where: { userId, usedAt: null } });

    it('sends no recovery link to the previous address', async () => {
      const { user, token } = await requested();
      interleave(users, 'findByEmail', confirmNow(token));

      await ctx.client().post('/api/auth/password/forgot', { email: user.email });
      await ctx.idle();

      expect(ctx.mail.to(user.email).map((mail) => mail.subject)).toEqual([mailTexts.emailChanged.subject]);
      expect(await pendingTokens(user.id)).toBe(0);
    });

    it('issues no change link after a password recovery', async () => {
      const user = await ctx.createUser();
      const client = await ctx.signedIn(user.email);
      await ctx.client().post('/api/auth/password/forgot', { email: user.email });
      await ctx.idle();
      const reset = ctx.mail.token(user.email);
      interleave(hasher, 'verify', async () => {
        const response = await ctx.client().post('/api/auth/password/reset', { token: reset, password: 'another password 1' });
        expect(response.status).toBe(204);
      });
      const newEmail = ctx.newEmail();

      await request(client, newEmail);

      expect(ctx.mail.to(newEmail)).toEqual([]);
      expect(await pendingTokens(user.id)).toBe(0);
    });

    it('opens no session for a login with the previous address', async () => {
      const { user, token } = await requested();
      interleave(hasher, 'verify', confirmNow(token));

      const response = await ctx.client().post('/api/auth/login', { email: user.email, password: PASSWORD });
      await ctx.idle();

      expect(response.status).toBe(401);
      // The confirmation closed the session that asked for the change
      expect(await ctx.prisma.session.count({ where: { userId: user.id } })).toBe(0);
    });

    it('does not promote an account that left the address of the administrator', async () => {
      const { user, token, newEmail } = await requested();
      interleave(users, 'findByEmail', confirmNow(token));

      await expect(seed.ensureAdmin(user.email, 'another password 1')).rejects.toThrow(
        'changed its email',
      );

      expect(await find(user.id)).toMatchObject({ email: newEmail, role: 'user', passwordHash: user.passwordHash });
    });
  });

  it('is annulled by a password recovery', async () => {
    const { user, token } = await requested();
    await ctx.client().post('/api/auth/password/forgot', { email: user.email });
    await ctx.idle();
    const reset = ctx.mail.token(user.email);
    expect((await ctx.client().post('/api/auth/password/reset', { token: reset, password: 'another password 1' })).status).toBe(204);

    expectInvalidToken(await confirm(ctx.client(), token));
    expect((await find(user.id)).email).toBe(user.email);
  });

  it('answers a wrong password with the generic error and sends nothing', async () => {
    const user = await ctx.createUser();
    const client = await ctx.signedIn(user.email);
    const newEmail = ctx.newEmail();

    const response = await request(client, newEmail, 'not the password');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(ctx.mail.to(newEmail)).toEqual([]);
    expect(await ctx.prisma.authToken.count({ where: { userId: user.id } })).toBe(0);
  });

  it('needs a session', async () => {
    const newEmail = ctx.newEmail();

    const anonymous = await request(ctx.client(), newEmail);

    expect(anonymous.status).toBe(401);
    expect(anonymous.body.error.code).toBe('UNAUTHENTICATED');
    expect(ctx.mail.to(newEmail)).toEqual([]);
  });

  it('validates the input', async () => {
    const client = await ctx.signedIn((await ctx.createUser()).email);

    for (const body of [{ newEmail: 'nope', password: PASSWORD }, { newEmail: ctx.newEmail(), password: '' }, {}]) {
      const response = await client.post('/api/auth/email/change', body);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('does not open this flow to an account without password', async () => {
    const user = await ctx.createUser({ password: null });
    const client = ctx.client();
    // A session of a Google-only account
    const sessionToken = `google-session-${user.id}`;
    await ctx.prisma.session.create({
      data: { userId: user.id, tokenHash: sha256(sessionToken), expiresAt: new Date(Date.now() + 3_600_000) },
    });
    client.cookies.set('sid', sessionToken);
    const newEmail = ctx.newEmail();

    const response = await request(client, newEmail);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
    expect(ctx.mail.to(newEmail)).toEqual([]);
    expect(await ctx.prisma.authToken.count({ where: { userId: user.id } })).toBe(0);
  });

  it('cannot tell whether the new address has an account, and sends it nothing', async () => {
    const user = await ctx.createUser();
    const taken = await ctx.createUser();
    const client = await ctx.signedIn(user.email);
    const free = ctx.newEmail();

    const forFree = await request(client, free);
    const forTaken = await request(client, taken.email);
    const forOwn = await request(client, user.email.toUpperCase());

    expect([forTaken.status, forTaken.text]).toEqual([forFree.status, forFree.text]);
    expect([forOwn.status, forOwn.text]).toEqual([forFree.status, forFree.text]);
    expect(forFree.status).toBe(202);
    expect(ctx.mail.to(taken.email)).toEqual([]);
    expect(ctx.mail.to(user.email)).toEqual([]);
    // The request for the taken address replaced the link sent for the free one, as any new request would
    expectInvalidToken(await confirm(ctx.client(), ctx.mail.token(free)));
    expect((await find(taken.id)).email).toBe(taken.email);
    expect((await find(user.id)).email).toBe(user.email);
  });

  it('refuses the change when the address was taken after the link was sent', async () => {
    const { user, client, token, newEmail } = await requested();
    await ctx.prisma.user.create({ data: { email: newEmail, passwordHash: null, emailVerifiedAt: new Date() } });

    expectInvalidToken(await confirm(ctx.client(), token));

    expect((await find(user.id)).email).toBe(user.email);
    expect(ctx.mail.to(user.email)).toEqual([]);
    expect((await client.get('/api/auth/me')).status).toBe(200);
  });

  it('is replaced by a newer request', async () => {
    const { user, client, token: first } = await requested();
    const second = ctx.newEmail();
    await request(client, second);

    expectInvalidToken(await confirm(ctx.client(), first));
    expect(await ctx.prisma.authToken.count({ where: { userId: user.id, usedAt: null } })).toBe(1);
    expect((await confirm(ctx.client(), ctx.mail.token(second))).status).toBe(204);
    expect((await find(user.id)).email).toBe(second);
  });

  it('rejects expired, reused and unknown links', async () => {
    const { user, token } = await requested();
    await ctx.prisma.authToken.update({ where: { tokenHash: sha256(token) }, data: { expiresAt: new Date(Date.now() - 1) } });
    expectInvalidToken(await confirm(ctx.client(), token));
    expectInvalidToken(await confirm(ctx.client(), 'unknown'));

    const fresh = await requested();
    expect((await confirm(ctx.client(), fresh.token)).status).toBe(204);
    expectInvalidToken(await confirm(ctx.client(), fresh.token));
    expect((await find(user.id)).email).toBe(user.email);
  });

  it('does not take a token of another kind', async () => {
    const user = await ctx.createUser();
    await ctx.client().post('/api/auth/password/forgot', { email: user.email });
    await ctx.idle();

    expectInvalidToken(await confirm(ctx.client(), ctx.mail.token(user.email)));
  });

  it('lets only one of several concurrent confirmations succeed', async () => {
    const { token } = await requested();

    const responses = await Promise.all(Array.from({ length: 4 }, () => confirm(ctx.client(), token)));

    expect(responses.map((response) => response.status).sort()).toEqual([204, 400, 400, 400]);
  });

  it('limits requests: 5 per 15 minutes for an address, counting wrong passwords', async () => {
    const client = await ctx.signedIn((await ctx.createUser()).email);
    for (let index = 0; index < 5; index += 1) {
      expect((await request(client, ctx.newEmail(), 'wrong password')).status).toBe(401);
    }
    // Another user, so that only the address is over its limit
    const other = await ctx.signedIn((await ctx.createUser()).email);
    other.ip = client.ip;

    const response = await request(other, ctx.newEmail());

    expect(response.status).toBe(429);
    expect(response.body.error.code).toBe('RATE_LIMITED');
    expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
    expect(Number(response.headers['retry-after'])).toBeLessThanOrEqual(900);
  });

  it('limits requests per user too: 5 per 15 minutes whatever the address', async () => {
    const client = await ctx.signedIn((await ctx.createUser()).email);
    // A stolen session used from a different address each time: the address limit never trips
    for (let index = 0; index < 5; index += 1) {
      client.ip = randomIp();
      expect((await request(client, ctx.newEmail(), 'wrong password')).status).toBe(401);
    }

    client.ip = randomIp();
    const response = await request(client, ctx.newEmail());

    expect(response.status).toBe(429);
    expect(response.body.error.code).toBe('RATE_LIMITED');
    expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
    const other = await ctx.signedIn((await ctx.createUser()).email);
    other.ip = client.ip;
    expect((await request(other, ctx.newEmail())).status).toBe(202);
  });

  it('spends no counter on anonymous requests, which are answered 401', async () => {
    const anonymous = ctx.client();
    for (let index = 0; index < 6; index += 1) {
      expect((await request(anonymous, ctx.newEmail())).status).toBe(401);
    }
    const client = await ctx.signedIn((await ctx.createUser()).email);
    client.ip = anonymous.ip;

    expect((await request(client, ctx.newEmail())).status).toBe(202);
  });
});
