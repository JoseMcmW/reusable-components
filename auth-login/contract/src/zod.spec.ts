import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllGlobals());

const load = async () => {
  vi.resetModules();
  const { z } = await import('./zod.js');
  return z.config().jitless;
};

// In this order: the configuration of zod is global and stays
it('leaves zod as it is outside the browser', async () => {
  expect(await load()).toBeUndefined();
});

it('does not let zod build code in the browser, where the security policy forbids it', async () => {
  vi.stubGlobal('document', {});
  expect(await load()).toBe(true);
});
