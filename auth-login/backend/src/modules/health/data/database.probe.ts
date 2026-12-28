import { setTimeout } from 'node:timers/promises';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/prisma/prisma.service.js';

/** An unreachable host can take minutes to fail; whoever asks for the health gives up long before. */
const TIMEOUT_MS = 2000;

class TimeoutError extends Error {
  override readonly name = 'TimeoutError';
}

@Injectable()
export class DatabaseProbe {
  private running?: Promise<void>;

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Rejects if the database fails or does not answer in time. The calls that arrive meanwhile share the
   * query: with the database hung, each one would leave another waiting.
   */
  check(): Promise<void> {
    this.running ??= this.query().finally(() => {
      this.running = undefined;
    });
    return this.running;
  }

  private async query(): Promise<void> {
    await Promise.race([
      this.prisma.$queryRaw`SELECT 1`,
      setTimeout(TIMEOUT_MS, undefined, { ref: false }).then(() => {
        throw new TimeoutError();
      }),
    ]);
  }
}
