import { randomInt } from 'node:crypto';
import { expect, test as base, type Browser, type BrowserContext, type Page } from '@playwright/test';

export const BASE = process.env.BASE_URL ?? 'http://localhost:5173';

let clients = 0;
const subnet = `10.${randomInt(250)}`;
/** A new client address per context, so that tests do not share rate limit counters (needs TRUST_PROXY=true). */
export const nextIp = () => {
  clients += 1;
  return `${subnet}.${Math.floor(clients / 250)}.${(clients % 250) + 1}`;
};

const consoleProblems: string[] = [];

export function watchConsole(context: BrowserContext) {
  context.on('console', (message) => {
    // Failed requests are expected in many scenarios and are asserted through the interface
    if (['error', 'warning'].includes(message.type()) && !message.text().startsWith('Failed to load resource')) {
      consoleProblems.push(`${message.type()} ${message.text()}`);
    }
  });
  context.on('weberror', (error) => consoleProblems.push(`page error: ${error.error().message}`));
}

async function openContext(browser: Browser) {
  const context = await browser.newContext({
    baseURL: BASE,
    // The fake Google of the "google" suite has a throwaway certificate
    ignoreHTTPSErrors: true,
    extraHTTPHeaders: { 'X-Forwarded-For': nextIp() },
  });
  // Nothing in the suite may reach the real Google
  await context.route(/^https?:\/\/accounts\.google\.com\//, (route) => route.abort());
  watchConsole(context);
  return context;
}

interface Fixtures {
  /** Opens another isolated browser context (its own cookies and client address). */
  newContext: () => Promise<BrowserContext>;
  consoleGuard: void;
}

export const test = base.extend<Fixtures>({
  consoleGuard: [
    // eslint-disable-next-line no-empty-pattern
    async ({}, use) => {
      consoleProblems.length = 0;
      await use();
      expect.soft(consoleProblems, 'console errors and warnings').toEqual([]);
    },
    { auto: true },
  ],
  newContext: async ({ browser }, use) => {
    const opened: BrowserContext[] = [];
    await use(async () => {
      const context = await openContext(browser);
      opened.push(context);
      return context;
    });
    await Promise.all(opened.map((context) => context.close()));
  },
  page: async ({ newContext }, use) => {
    await use(await (await newContext()).newPage());
  },
});

export const newPage = async (newContext: Fixtures['newContext']): Promise<Page> => (await newContext()).newPage();

export { expect };
