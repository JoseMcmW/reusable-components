import type { Role } from '@auth-login/contract';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/prisma/prisma.service.js';
import { Prisma } from '../../../generated/prisma/client.js';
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

  findByEmail(email: string, tx: Transaction = this.prisma): Promise<UserRecord | null> {
    return tx.user.findUnique({ where: { email } });
  }

  findById(id: string, tx: Transaction = this.prisma): Promise<UserRecord | null> {
    return tx.user.findUnique({ where: { id } });
  }

  /** null when the email is already taken, also by a concurrent request. */
  async create(data: Omit<UserRecord, 'id'>, tx: Transaction = this.prisma): Promise<UserRecord | null> {
    const [user] = await tx.user.createManyAndReturn({ data: [data], skipDuplicates: true });
    return user ?? null;
  }

  /**
   * Locks the row until the transaction ends. Every change to the sessions, tokens or password of a user
   * takes this lock first, which serializes them (and always in this order, so they cannot deadlock).
   * Returns the current email and hash: a write decided on what was read before must compare them.
   */
  async lock(id: string, tx: Transaction): Promise<Pick<UserRecord, 'email' | 'passwordHash'> | null> {
    const rows = await tx.$queryRaw<Pick<UserRecord, 'email' | 'passwordHash'>[]>`
      SELECT "email", "passwordHash" FROM "users" WHERE "id" = ${id}::uuid FOR UPDATE`;
    return rows[0] ?? null;
  }

  /** null annuls the password. */
  async setPasswordHash(id: string, passwordHash: string | null, tx: Transaction): Promise<void> {
    await tx.user.update({ where: { id }, data: { passwordHash } });
  }

  /** Keeps the date of an earlier verification. */
  async markEmailVerified(id: string, at: Date, tx: Transaction): Promise<void> {
    await tx.user.updateMany({ where: { id, emailVerifiedAt: null }, data: { emailVerifiedAt: at } });
  }

  /**
   * Switches the address, which counts as verified because the link reached it. False when another account
   * has it, also if it was taken by a concurrent request; the transaction is then unusable.
   */
  async setEmail(id: string, email: string, verifiedAt: Date, tx: Transaction): Promise<boolean> {
    try {
      await tx.user.update({ where: { id }, data: { email, emailVerifiedAt: verifiedAt } });
      return true;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return false;
      throw error;
    }
  }

  async setRole(id: string, role: Role, tx: Transaction): Promise<void> {
    await tx.user.update({ where: { id }, data: { role } });
  }
}
