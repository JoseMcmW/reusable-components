import { type BeforeApplicationShutdown, Injectable, Logger } from '@nestjs/common';
import { errorLabel } from '../errors/error-label.js';

/**
 * Work that must not delay or change a response, such as anything that depends on whether an account
 * exists. In process and not persisted: shutdown waits for it, a crash loses it.
 */
@Injectable()
export class BackgroundTasks implements BeforeApplicationShutdown {
  private readonly logger = new Logger(BackgroundTasks.name);
  private readonly pending = new Set<Promise<void>>();

  run(name: string, task: () => Promise<void>): void {
    const running: Promise<void> = task()
      .catch((error: unknown) => this.logger.error(`Task "${name}" failed: ${errorLabel(error)}`))
      .finally(() => this.pending.delete(running));
    this.pending.add(running);
  }

  /** Resolves once nothing is running. */
  async idle(): Promise<void> {
    while (this.pending.size > 0) await Promise.all(this.pending);
  }

  async beforeApplicationShutdown(): Promise<void> {
    await this.idle();
  }
}
