import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/prisma/prisma.service.js';
import type { Transaction } from './transaction.js';
import type { UserRecord } from './user.repository.js';

export interface NewSession {
  userId: string;
  tokenHash: string;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
}

export type SessionRecord = NewSession & { id: string; user: UserRecord };

@Injectable()
export class SessionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(session: NewSession, tx: Transaction): Promise<void> {
    await tx.session.create({ data: session });
  }

  findByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    return this.prisma.session.findUnique({ where: { tokenHash }, include: { user: true } });
  }

  // The "many" variants do not fail when the row was removed by a concurrent request
  async touch(id: string, lastSeenAt: Date): Promise<void> {
    await this.prisma.session.updateMany({ where: { id }, data: { lastSeenAt } });
  }

  async deleteByTokenHash(tokenHash: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { tokenHash } });
  }

  /** Those of the user that `SessionService.authenticate` rejects: past their absolute expiry, or not seen since `idleSince`. */
  async deleteExpired(userId: string, now: Date, idleSince: Date, tx: Transaction): Promise<void> {
    await tx.session.deleteMany({
      where: { userId, OR: [{ expiresAt: { lte: now } }, { lastSeenAt: { lte: idleSince } }] },
    });
  }

  async deleteAllForUser(userId: string, tx: Transaction): Promise<void> {
    await tx.session.deleteMany({ where: { userId } });
  }

  /** Every session of the user except the one with `keepTokenHash`; without it, all of them. */
  async deleteOthersForUser(userId: string, keepTokenHash: string | undefined, tx: Transaction): Promise<void> {
    await tx.session.deleteMany({ where: { userId, ...(keepTokenHash && { tokenHash: { not: keepTokenHash } }) } });
  }
}
