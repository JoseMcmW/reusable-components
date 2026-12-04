import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PrismaService } from '../src/common/prisma/prisma.service.js';
import { createApp } from './create-app.js';

/** Needs a database with the migrations applied (`npm run db:migrate -w backend`). */
describe('database schema', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  const email = `${randomUUID()}@example.com`;

  beforeAll(async () => {
    app = await createApp();
    const { PrismaService } = await import('../src/common/prisma/prisma.service.js');
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email } });
    await app.close();
  });

  it('stores a user with its related rows and deletes them in cascade', async () => {
    const expiresAt = new Date(Date.now() + 60_000);
    const user = await prisma.user.create({
      data: {
        email,
        sessions: { create: { tokenHash: randomUUID(), expiresAt } },
        tokens: { create: { type: 'email_verification', tokenHash: randomUUID(), expiresAt } },
        oauthAccounts: { create: { provider: 'google', providerAccountId: randomUUID() } },
      },
    });

    expect(user).toMatchObject({ role: 'user', passwordHash: null, emailVerifiedAt: null });
    // UUID version 7
    expect(user.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7/);
    await expect(prisma.user.create({ data: { email } })).rejects.toMatchObject({ code: 'P2002' });
    await expect(
      prisma.oAuthAccount.create({ data: { userId: user.id, provider: 'google', providerAccountId: randomUUID() } }),
    ).rejects.toMatchObject({ code: 'P2002' });

    await prisma.user.delete({ where: { id: user.id } });

    const where = { userId: user.id };
    expect(await prisma.session.count({ where })).toBe(0);
    expect(await prisma.authToken.count({ where })).toBe(0);
    expect(await prisma.oAuthAccount.count({ where })).toBe(0);
  });
});
