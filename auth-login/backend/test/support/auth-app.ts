import { createHash, randomUUID } from 'node:crypto';
import type { Role } from '@auth-login/contract';
import type { NestExpressApplication } from '@nestjs/platform-express';
import argon2 from 'argon2';
import type { PrismaService } from '../../src/common/prisma/prisma.service.js';
import { createApp } from '../create-app.js';
import { Client } from './client.js';
import { FakeMail } from './fake-mail.js';

export const PASSWORD = 'correct horse battery';
export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

/** The whole application against the real database, with the mail captured in memory. */
export async function createAuthApp(doubles: { google?: object } = {}) {
  process.env.TRUST_PROXY = '1';
  const mail = new FakeMail();
  const app: NestExpressApplication = await createApp([], { mail, ...doubles });
  const { PrismaService } = await import('../../src/common/prisma/prisma.service.js');
  const { BackgroundTasks } = await import('../../src/common/background/background-tasks.js');
  const prisma: PrismaService = app.get(PrismaService);
  const background = app.get(BackgroundTasks);
  const domain = `${randomUUID()}.example.com`;
  const newEmail = () => `${randomUUID()}@${domain}`;

  return {
    app,
    mail,
    prisma,
    newEmail,
    client: () => new Client(app),
    /** Waits for the work that happens after a response. */
    idle: () => background.idle(),
    async createUser(options: { verified?: boolean; role?: Role; password?: string | null } = {}) {
      const { verified = true, role = 'user', password = PASSWORD } = options;
      return prisma.user.create({
        data: {
          email: newEmail(),
          role,
          emailVerifiedAt: verified ? new Date() : null,
          passwordHash: password === null ? null : await argon2.hash(password),
        },
      });
    },
    async signedIn(email: string, password = PASSWORD) {
      const client = new Client(app);
      const response = await client.post('/api/auth/login', { email, password });
      if (response.status !== 200) throw new Error(`login failed with ${response.status}`);
      return client;
    },
    async close() {
      await background.idle();
      await prisma.user.deleteMany({ where: { email: { endsWith: `@${domain}` } } });
      await app.close();
    },
  };
}

export type AuthApp = Awaited<ReturnType<typeof createAuthApp>>;
