import type { Role } from '@auth-login/contract';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/prisma/prisma.service.js';
import type { Transaction } from './transaction.js';

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string | null;
  emailVerifiedAt: Date | null;
  role: Role;
}

@Injectable()
export class UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findById(id: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  /** null when the email is already taken, also by a concurrent request. */
  async create(data: Omit<UserRecord, 'id'>): Promise<UserRecord | null> {
    const [user] = await this.prisma.user.createManyAndReturn({ data: [data], skipDuplicates: true });
    return user ?? null;
  }

  /**
   * Locks the row until the transaction ends. Every change to the sessions, tokens or password of a user
   * takes this lock first, which serializes them (and always in this order, so they cannot deadlock).
   */
  async lock(id: string, tx: Transaction): Promise<{ passwordHash: string | null } | null> {
    const rows = await tx.$queryRaw<{ passwordHash: string | null }[]>`
      SELECT "passwordHash" FROM "users" WHERE "id" = ${id}::uuid FOR UPDATE`;
    return rows[0] ?? null;
  }

  async setPasswordHash(id: string, passwordHash: string, tx: Transaction): Promise<void> {
    await tx.user.update({ where: { id }, data: { passwordHash } });
  }

  /** Keeps the date of an earlier verification. */
  async markEmailVerified(id: string, at: Date, tx: Transaction): Promise<void> {
    await tx.user.updateMany({ where: { id, emailVerifiedAt: null }, data: { emailVerifiedAt: at } });
  }

  async setRole(id: string, role: Role, tx: Transaction): Promise<void> {
    await tx.user.update({ where: { id }, data: { role } });
  }
}
