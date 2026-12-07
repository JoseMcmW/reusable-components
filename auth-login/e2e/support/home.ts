/**
 * Everything the suite knows about the private pages of the application.
 * If you replace the example home page or move the sign out button, adjust THIS file only
 * (and delete tests/app/example-home.spec.ts).
 */
import { expect, type Page } from '@playwright/test';
import { paths, texts } from './texts';
import { BASE } from './fixtures';

/** Address a user lands on after signing in. */
export const HOME_URL = `${BASE}${paths.home}`;

/** The page shows that this user is signed in. */
export const expectSignedInAs = (page: Page, email: string) =>
  expect(page.getByText(texts.home.signedInAs(email))).toBeVisible();

/** Presses sign out, from a signed in page. If it sits inside a menu, open the menu here. */
export async function clickLogout(page: Page) {
  await page.getByRole('button', { name: texts.session.logout }).click();
}

export async function logout(page: Page) {
  await clickLogout(page);
  await expect(page).toHaveURL((url) => url.pathname === paths.login);
}

/** Link to the page of the admin role: only administrators see it. */
export const adminLink = (page: Page) => page.getByRole('link', { name: texts.home.adminLink });

export const expectAdminConfirmed = (page: Page) =>
  expect(page.getByRole('status').filter({ hasText: texts.admin.confirmed })).toBeVisible();

export const adminConfirmation = (page: Page) => page.getByText(texts.admin.confirmed);
