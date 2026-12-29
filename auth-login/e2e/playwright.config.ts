import { defineConfig } from '@playwright/test';

// One report per suite: run.mjs executes each one against a differently configured environment
const suite = process.env.SUITE ?? 'app';

export default defineConfig({
  // Serial: the tests share one API (rate limit counters) and one fake Google identity
  workers: 1,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  timeout: 60_000,
  expect: { timeout: 15_000 },
  outputDir: `./test-results/${suite}`,
  reporter: [['list'], ['html', { outputFolder: `./playwright-report/${suite}`, open: 'never' }]],
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'app', testDir: './tests/app' },
    { name: 'google', testDir: './tests/google' },
    { name: 'prod', testDir: './tests/prod' },
  ],
});
