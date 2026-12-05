import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BackgroundTasks } from './background-tasks.js';

describe('BackgroundTasks', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('logs failures without their message, which may quote personal data', async () => {
    const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    const tasks = new BackgroundTasks();

    tasks.run('send', () => Promise.reject(Object.assign(new Error('no route to user@example.com'), { code: 'ESOCKET' })));
    await tasks.idle();

    expect(log).toHaveBeenCalledWith('Task "send" failed: Error (ESOCKET)');
  });

  it('makes shutdown wait for the pending work', async () => {
    const tasks = new BackgroundTasks();
    let done = false;

    tasks.run('slow', () => new Promise<void>((resolve) => setTimeout(resolve, 20)).then(() => void (done = true)));
    await tasks.beforeApplicationShutdown();

    expect(done).toBe(true);
  });
});
