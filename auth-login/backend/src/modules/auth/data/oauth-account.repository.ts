import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/prisma/prisma.service.js';
import type { Transaction } from './transaction.js';

export interface OAuthAccountRecord {
  userId: string;
  provider: string;
  providerAccountId: string;
}

@Injectable()
export class OAuthAccountRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByProviderAccount(provider: string, providerAccountId: string): Promise<OAuthAccountRecord | null> {
    return this.prisma.oAuthAccount.findUnique({
      where: { provider_providerAccountId: { provider, providerAccountId } },
    });
  }

  findByUser(userId: string, provider: string, tx: Transaction): Promise<OAuthAccountRecord | null> {
    return tx.oAuthAccount.findUnique({ where: { userId_provider: { userId, provider } } });
  }

  async create(account: OAuthAccountRecord, tx: Transaction): Promise<void> {
    await tx.oAuthAccount.create({ data: account });
  }
}
