import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { button, createVerifiedUser, heading, login, newEmail, PASSWORD, passwordField, submitLogin } from '../../support/app';
import { BASE, expect, newPage, nextIp, test, watchConsole } from '../../support/fixtures';
import { expectSignedInAs, HOME_URL, logout } from '../../support/home';
import { texts } from '../../support/texts';

test('login: generic errors, cookie attributes, reload, guest-only pages and logout', async ({ page, newContext }) => {
  const email = await createVerifiedUser(page, 'login');
  for (const [address, password] of [
    [email, 'wrong-password-000'],
    [newEmail('nobody'), PASSWORD],
  ] as const) {
    await page.goto('/login');
    await submitLogin(page, address, password);
    await expect(passwordField(page)).toHaveAccessibleDescription(texts.errors.INVALID_CREDENTIALS);
    await expect(passwordField(page)).toBeFocused();
    await expect(page.getByTestId('toast')).toHaveText(texts.errors.INVALID_CREDENTIALS);
  }
  await login(page, email);
  await expectSignedInAs(page, email);
  await page.reload();
  await expectSignedInAs(page, email);

  const session = (await page.context().cookies()).find((cookie) => cookie.name === 'sid')!;
  expect(session).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/' });
  expect((session.expires - Date.now() / 1000) / 86_400).toBeGreaterThan(29);
  expect(await page.evaluate(() => document.cookie)).not.toContain('sid');
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).toBe('[{},{}]');

  for (const path of ['/login', '/register']) {
    await page.goto(path);
    await expect(page).toHaveURL(HOME_URL);
  }
  await logout(page);
  await page.goBack();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText(email)).toHaveCount(0);
  await page.goto('/');
  await expect(page).toHaveURL(/\/login\?returnTo=%2F$/);

  // Logout ended the session in the server, not only the cookie
  const replay = await newContext();
  await replay.addCookies([session]);
  expect((await replay.request.get('/api/auth/me')).status()).toBe(401);
});

test('the session survives closing and reopening the browser', async ({ page }) => {
  const email = await createVerifiedUser(page, 'persist');
  const profile = await mkdtemp(join(tmpdir(), 'auth-e2e-profile-'));
  const open = async () => {
    const context = await chromium.launchPersistentContext(profile, {
      baseURL: BASE,
      extraHTTPHeaders: { 'X-Forwarded-For': nextIp() },
    });
    watchConsole(context);
    return context;
  };
  try {
    const before = await open();
    const first = await before.newPage();
    await login(first, email);
    await expectSignedInAs(first, email);
    await before.close();

    const after = await open();
    const reopened = await after.newPage();
    await reopened.goto('/');
    await expectSignedInAs(reopened, email);
    await after.close();
  } finally {
    await rm(profile, { recursive: true, force: true });
  }
});

test('a protected route returns to the requested path after signing in', async ({ page }) => {
  const email = await createVerifiedUser(page, 'return');
  await page.goto('/admin?x=1#h');
  await expect(page).toHaveURL(/\/login\?returnTo=/);
  expect(new URL(page.url()).searchParams.get('returnTo')).toMatch(/^\/admin\?x=1/);
  await submitLogin(page, email, PASSWORD);
  await expect(page).toHaveURL(/\/admin\?x=1/);
});

test('an external returnTo ends in the home page', async ({ page, newContext }) => {
  test.setTimeout(180_000);
  const email = await createVerifiedUser(page, 'evil');
  const values = [
    'https://evil.com',
    '//evil.com',
    '/\\evil.com',
    'javascript:alert(1)',
    '/\t/evil.com',
    '/\n//evil.com',
    '/..//evil.com',
    '/.//evil.com',
    'evil.com',
    '/login?returnTo=%2F%2Fevil.com',
  ];
  for (const value of values) {
    const tab = await newPage(newContext);
    const foreign: string[] = [];
    tab.on('request', (request) => {
      if (!request.url().startsWith(BASE)) foreign.push(request.url());
    });
    await tab.goto(`/login?returnTo=${encodeURIComponent(value)}`);
    await submitLogin(tab, email, PASSWORD);
    await expectSignedInAs(tab, email);
    expect(tab.url(), value).toBe(HOME_URL);
    // Also for a visitor who already has a session
    await tab.goto(`/login?returnTo=${encodeURIComponent(value)}`);
    await expect(tab, value).toHaveURL(HOME_URL);
    expect(foreign, value).toEqual([]);
  }
});

test('a double-encoded backslash in returnTo stays on the same origin', async ({ page }) => {
  const email = await createVerifiedUser(page, 'encoded');
  await page.goto(`/login?returnTo=${encodeURIComponent('/%5Cevil.com')}`);
  await submitLogin(page, email, PASSWORD);
  await expect(heading(page, texts.notFound.title)).toBeVisible();
  expect(new URL(page.url()).origin).toBe(BASE);
});

test('a deleted CSRF cookie is renewed; rate limit and network errors are reported', async ({ page }) => {
  const email = await createVerifiedUser(page, 'csrf');
  await page.goto('/login');
  await submitLogin(page, email, 'wrong-password-000');
  await expect(page.getByTestId('toast')).toBeVisible();
  await page.context().clearCookies({ name: 'csrf' });
  await submitLogin(page, email, PASSWORD);
  await expectSignedInAs(page, email);
  await logout(page);

  // The limit is 5 attempts per minute for the same address and email
  for (let attempt = 0; attempt < 6; attempt++) {
    const answered = page.waitForResponse((r) => r.url().endsWith('/api/auth/login') && r.status() !== 403);
    await submitLogin(page, email, 'wrong-password-000');
    await answered;
  }
  await expect(page.getByTestId('toast')).toContainText(texts.errors.RATE_LIMITED);

  await page.route('**/api/auth/me', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText(texts.errors.NETWORK_ERROR);
  await page.unroute('**/api/auth/me');
  await button(page, texts.common.retry).click();
  await expect(page).toHaveURL(/\/login/);
});
