import { expect, type Page } from '@playwright/test';
import accounts from '../test-accounts.json' with { type: 'json' };
import { emailLink, subjects } from './mail';
import { paths, texts } from './texts';

export const PASSWORD = accounts.userPassword;
/** Created by run.mjs with `seed:admin` before the suite starts. */
export const ADMINS = { first: accounts.admins[0]!, second: accounts.admins[1]! };

const run = Date.now().toString(36);
let emails = 0;
/** Unique per run and call: tests never share accounts. */
export const newEmail = (tag: string, domain = 'e2e.test') => `${tag}-${run}-${++emails}@${domain}`;

export const field = (page: Page, label: string) => page.getByLabel(label, { exact: true });
export const emailField = (page: Page) => field(page, texts.fields.email);
export const passwordField = (page: Page) => field(page, texts.fields.password);
export const newPasswordField = (page: Page) => field(page, texts.fields.newPassword);
export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
export const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
export const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
export const googleButton = (page: Page) => link(page, texts.google.button);

export const scrollTop = (page: Page) => page.evaluate(() => document.documentElement.scrollTop);
export const scrollToEnd = (page: Page) => page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

/** Larger text, as a browser setting would. Through the CSSOM: the CSP of the production image blocks a <style>. */
export const setRootFontSize = (page: Page, size: string) =>
  page.evaluate((value) => {
    document.documentElement.style.fontSize = value;
  }, size);

/** The toast that shows. One that was just replaced stays behind it for as long as Sonner takes to remove it. */
export const toast = (page: Page) => page.locator('[data-testid="toast"][data-front="true"]');
export const closeToast = (page: Page) => toast(page).getByRole('button', { name: texts.common.closeNotice, exact: true });

/** Colors transition when the theme or the hover state changes: wait a frame so they started, then until they end. */
export async function settled(page: Page) {
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  // The background rings never stop: only the animations that end are waited for
  await page.waitForFunction(() => document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity));
}

export async function register(page: Page, email: string, password = PASSWORD) {
  await page.goto(paths.register);
  await emailField(page).fill(email);
  await passwordField(page).fill(password);
  await button(page, texts.register.submit).click();
  await expect(heading(page, texts.register.sentTitle)).toBeVisible();
}

export async function submitVerification(page: Page, url: string, password = PASSWORD) {
  await page.goto(url);
  await passwordField(page).fill(password);
  await button(page, texts.verification.submit).click();
}

export async function createVerifiedUser(page: Page, tag: string, domain?: string) {
  const email = newEmail(tag, domain);
  await register(page, email);
  await submitVerification(page, await emailLink(email, subjects.verify));
  await expect(page.getByRole('status')).toContainText(texts.verification.success);
  return email;
}

export async function submitLogin(page: Page, email: string, password: string) {
  await emailField(page).fill(email);
  await passwordField(page).fill(password);
  await button(page, texts.login.submit).click();
}

export async function login(page: Page, email: string, password = PASSWORD) {
  await page.goto(paths.login);
  await submitLogin(page, email, password);
  await expect(page).not.toHaveURL((url) => url.pathname === paths.login);
}
