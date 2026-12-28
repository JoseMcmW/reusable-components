import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.spec.ts', 'test/**/*.e2e-spec.ts'],
    setupFiles: ['test/setup-env.ts'],
    // Creating the app and hashing passwords with argon2 can exceed the defaults (10 s and 5 s) on a slow or busy machine
    hookTimeout: 30_000,
    testTimeout: 30_000,
  },
});
