import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.spec.ts', 'test/**/*.e2e-spec.ts'],
    setupFiles: ['test/setup-env.ts'],
    // Creating the app can take longer than the default 10 s on slow disks (Docker on Windows)
    hookTimeout: 30_000,
  },
});
