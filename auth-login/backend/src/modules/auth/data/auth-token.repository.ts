import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/prisma/prisma.service.js';
import type { Transaction } from './transaction.js';

export type TokenType = 'email_verification' | 'password_reset' | 'email_change';

export interface AuthTokenRecord {
  id: string;
  userId: string;
  type: TokenType;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  /** Only for `email_change`. */
  newEmail: string | null;
}

@Injectable()
export class AuthTokenRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(token: Omit<AuthTokenRecord, 'id' | 'usedAt' | 'newEmail'> & { newEmail?: string }, tx: Transaction): Promise<void> {
    await tx.authToken.create({ data: token });
  }

  findByHash(tokenHash: string): Promise<AuthTokenRecord | null> {
    return this.prisma.authToken.findUnique({ where: { tokenHash } });
  }

  /** Atomic: true only for the one caller that used a pending, unexpired token. */
  async consume(tokenHash: string, type: TokenType, now: Date, tx: Transaction): Promise<boolean> {
    const { count } = await tx.authToken.updateMany({
      where: { tokenHash, type, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    return count === 1;
  }

  /** Marks every pending token of the user as used. */
  async invalidatePending(userId: string, now: Date, tx: Transaction): Promise<void> {
    await tx.authToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: now } });
  }

  /** Pending, used and expired ones. */
  async deleteAll(userId: string, type: TokenType, tx: Transaction): Promise<void> {
    await tx.authToken.deleteMany({ where: { userId, type } });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.authToken.deleteMany({ where: { id } });
  }
}
