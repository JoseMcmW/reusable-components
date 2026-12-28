import { setTimeout } from 'node:timers/promises';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/prisma/prisma.service.js';

/** An unreachable host can take minutes to fail; whoever asks for the health gives up long before. */
const TIMEOUT_MS = 2000;

@Injectable()
export class DatabaseProbe {
  constructor(private readonly prisma: PrismaService) {}

  async isReachable(): Promise<boolean> {
    const query = this.prisma.$queryRaw`SELECT 1`.then(
      () => true,
      () => false,
    );
    return Promise.race([query, setTimeout(TIMEOUT_MS, false, { ref: false })]);
  }
}
