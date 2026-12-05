import type { Page } from '@playwright/test';
import {
  ADMINS,
  createVerifiedUser,
  expectAdminConfirmed,
  expectSignedInAs,
  heading,
  login,
  logout,
  PASSWORD,
  submitLogin,
} from '../../support/app';
import { expect, newPage, test } from '../../support/fixtures';

const { first, second } = ADMINS;

test('the admin page follows the role, also when the user changes in the same tab', async ({ page, newContext }) => {
  const user = await createVerifiedUser(await newPage(newContext), 'plain');
  await login(page, first.email, first.password);
  const pings: number[] = [];
  page.on('response', (r) => {
    if (r.url().endsWith('/api/admin/ping')) pings.push(r.status());
  });
  await page.getByRole('link', { name: 'Panel de administración' }).click();
  await expectAdminConfirmed(page);
  await page.getByRole('link', { name: 'Volver al inicio' }).click();
  await logout(page);

  await submitLogin(page, user, PASSWORD);
  await expectSignedInAs(page, user);
  await expect(page.getByRole('link', { name: 'Panel de administración' })).toHaveCount(0);
  await expect(page.getByText(first.email)).toHaveCount(0);
  const asUser = pings.length;
  await page.goto('/admin');
  await expect(heading(page, 'No tenés acceso')).toBeVisible();
  await expect(page.getByText('confirmó tu acceso')).toHaveCount(0);
  expect(pings.length).toBe(asUser);
  expect((await page.request.get('/api/admin/ping')).status()).toBe(403);

  await page.getByRole('link', { name: 'Volver al inicio' }).click();
  await logout(page);
  expect((await page.request.get('/api/admin/ping')).status()).toBe(401);
  await submitLogin(page, second.email, second.password);
  await expectSignedInAs(page, second.email);
  const before = pings.length;
  await page.getByRole('link', { name: 'Panel de administración' }).click();
  await expectAdminConfirmed(page);
  expect(pings.slice(before)).toEqual([200]);
});

/** Another tab is noticed when this one is refocused after the 60 s the user is considered fresh. */
async function refocus(page: Page) {
  await page.clock.fastForward('02:00');
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
}

test('a user change in another tab is picked up on refocus', async ({ newContext }) => {
  const user = await createVerifiedUser(await newPage(newContext), 'tabs');
  const context = await newContext();
  const one = await context.newPage();
  await one.clock.install();
  const two = await context.newPage();
  await login(one, first.email, first.password);
  await one.getByRole('link', { name: 'Panel de administración' }).click();
  await expectAdminConfirmed(one);
  const pings: number[] = [];
  one.on('response', (r) => {
    if (r.url().endsWith('/api/admin/ping')) pings.push(r.status());
  });
  const swap = async (email: string, password: string) => {
    await two.goto('/');
    await logout(two);
    await submitLogin(two, email, password);
    await expectSignedInAs(two, email);
  };

  await swap(second.email, second.password);
  await refocus(one);
  await expect.poll(() => pings).toContain(200); // remounted: asks again as the new admin
  await expectAdminConfirmed(one);
  await swap(user, PASSWORD);
  await refocus(one);
  await expect(heading(one, 'No tenés acceso')).toBeVisible();
  await one.getByRole('link', { name: 'Volver al inicio' }).click();
  await expectSignedInAs(one, user);
  await two.goto('/');
  await logout(two);
  await refocus(one);
  await expect(one).toHaveURL(/\/login/);
});

test('a stale tab can still sign out, and a revoked session leads to the login', async ({ newContext }) => {
  const user = await createVerifiedUser(await newPage(newContext), 'stale');
  const context = await newContext();
  const one = await context.newPage();
  const two = await context.newPage();
  await login(one, user);
  await two.goto('/');
  await logout(two);
  await submitLogin(two, first.email, first.password);
  await expectSignedInAs(two, first.email);

  // The first tab holds a CSRF token of the previous session
  await one.getByRole('button', { name: 'Salir' }).click();
  await expect(one).toHaveURL(/\/login/);
  await two.reload();
  await expect(two).toHaveURL(/\/login/);

  await submitLogin(two, first.email, first.password);
  await expectSignedInAs(two, first.email);
  await context.clearCookies({ name: 'sid' });
  await two.getByRole('link', { name: 'Panel de administración' }).click();
  await expect(two).toHaveURL(/\/login\?returnTo=%2Fadmin/);
});
