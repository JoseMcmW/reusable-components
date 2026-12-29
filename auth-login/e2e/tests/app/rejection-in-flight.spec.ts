/** A rejection that arrives after the fields were edited, and how its toast is closed. */
import type { Page } from '@playwright/test';
import {
  button,
  createVerifiedUser,
  emailField,
  heading,
  link,
  newEmail,
  PASSWORD,
  passwordField,
  register,
  scrollToEnd,
  scrollTop,
  settled,
  submitLogin,
  closeToast,
  toast,
} from '../../support/app';
import { expect, test } from '../../support/fixtures';
import { emailLink, subjects } from '../../support/mail';
import { paths, texts } from '../../support/texts';

const WRONG = 'wrong-password-123';

/** Holds the answers of an endpoint until released; the request then reaches the real API. */
async function hold(page: Page, url: string) {
  let release = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route(url, async (route) => {
    await gate;
    await route.continue();
  });
  return async () => {
    const answered = page.waitForResponse(url);
    release();
    await answered;
    await page.unroute(url);
  };
}

const LOGIN = '**/api/auth/login';
const VERIFY = '**/api/auth/email/verify';

async function expectUnmarked(page: Page) {
  await expect(passwordField(page)).not.toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('[id$="-error"]')).toHaveCount(0);
}

/** A login rejected after `edit` changed a field while the answer was on its way. */
async function untoldLogin(page: Page, edit: () => Promise<void>) {
  await page.goto(paths.login);
  const release = await hold(page, LOGIN);
  await submitLogin(page, newEmail('nobody'), WRONG);
  await edit();
  await release();
  await expect(toast(page)).toHaveText(texts.errors.INVALID_CREDENTIALS);
}

async function verificationPage(page: Page) {
  const email = newEmail('inflight');
  await register(page, email);
  await page.goto(await emailLink(email, subjects.verify));
}

async function untoldVerification(page: Page) {
  await verificationPage(page);
  const release = await hold(page, VERIFY);
  await passwordField(page).fill(WRONG);
  await button(page, texts.verification.submit).click();
  await passwordField(page).press('x');
  await release();
  await expect(toast(page)).toHaveText(texts.verification.wrongPassword);
}

for (const field of ['email', 'password'] as const) {
  test(`login: editing the ${field} in flight leaves no mark and a toast that waits`, async ({ page }) => {
    await page.clock.install();
    await untoldLogin(page, () => (field === 'email' ? emailField(page) : passwordField(page)).press('x'));

    await expect(emailField(page)).not.toHaveAttribute('aria-invalid', 'true');
    await expectUnmarked(page);
    await page.clock.fastForward(10 * 60_000);
    await expect(toast(page)).toBeVisible();

    await closeToast(page).click();
    await expect(toast(page)).toHaveCount(0);
  });
}

test('login: retrying takes the waiting toast away, and the new rejection behaves as usual', async ({ page }) => {
  await page.clock.install();
  await untoldLogin(page, () => passwordField(page).press('x'));

  const release = await hold(page, LOGIN);
  await button(page, texts.login.submit).click();
  await expect(toast(page)).toHaveCount(0);
  await release();

  await expect(passwordField(page)).toHaveAttribute('aria-invalid', 'true');
  await expect(toast(page)).toHaveText(texts.errors.INVALID_CREDENTIALS);
  await page.clock.fastForward(8_500);
  await expect(toast(page)).toHaveCount(0);
});

test('login: leaving the screen takes the waiting toast away', async ({ page }) => {
  await untoldLogin(page, () => passwordField(page).press('x'));

  await link(page, texts.login.forgotPassword).click();
  await expect(page).toHaveURL((url) => url.pathname === paths.forgotPassword);
  await expect(toast(page)).toHaveCount(0);
  await page.goBack();
  await expect(emailField(page)).toBeVisible();
  await expect(toast(page)).toHaveCount(0);
});

test('login: without editing, the field is marked and the toast lasts 8 s', async ({ page }) => {
  await page.clock.install();
  await page.goto(paths.login);
  const release = await hold(page, LOGIN);
  await submitLogin(page, newEmail('nobody'), WRONG);
  await release();

  await expect(passwordField(page)).toHaveAttribute('aria-invalid', 'true');
  await expect(passwordField(page)).toBeFocused();
  await expect(passwordField(page)).toHaveAccessibleDescription(texts.errors.INVALID_CREDENTIALS);
  await expect(emailField(page)).toHaveAttribute('aria-invalid', 'true');
  await page.clock.fastForward(6_000);
  await expect(toast(page)).toBeVisible();
  await page.clock.fastForward(2_500);
  await expect(toast(page)).toHaveCount(0);
});

test('verification: editing in flight leaves no mark, and retrying still verifies', async ({ page }) => {
  await page.clock.install();
  await untoldVerification(page);

  await expectUnmarked(page);
  await expect(page.getByText(texts.verification.wrongPasswordHelp)).toBeVisible();
  await page.clock.fastForward(10 * 60_000);
  await expect(toast(page)).toBeVisible();

  await passwordField(page).fill(PASSWORD);
  await button(page, texts.verification.submit).click();
  await expect(page.getByRole('status')).toContainText(texts.verification.success);
  await expect(toast(page)).toHaveCount(0);
});

test('verification: closing and leaving take the waiting toast away', async ({ page }) => {
  await untoldVerification(page);
  await closeToast(page).click();
  await expect(toast(page)).toHaveCount(0);

  await untoldVerification(page);
  await link(page, texts.verification.recoverPassword).click();
  await expect(page).toHaveURL((url) => url.pathname === paths.forgotPassword);
  await expect(toast(page)).toHaveCount(0);
});

test('verification: without editing, the field is marked and the toast lasts 8 s', async ({ page }) => {
  await page.clock.install();
  await verificationPage(page);
  await passwordField(page).fill(WRONG);
  await button(page, texts.verification.submit).click();

  await expect(passwordField(page)).toHaveAttribute('aria-invalid', 'true');
  await expect(passwordField(page)).toBeFocused();
  await expect(toast(page)).toHaveText(texts.verification.wrongPassword);
  await page.clock.fastForward(8_500);
  await expect(toast(page)).toHaveCount(0);
});

test('Escape closes the toast from a field without moving the focus', async ({ page }) => {
  await untoldLogin(page, () => passwordField(page).press('x'));
  await passwordField(page).focus();

  await page.keyboard.press('Escape');
  await expect(toast(page)).toHaveCount(0);
  await expect(passwordField(page)).toBeFocused();
});

test('the Escape that cancels an IME composition leaves the toast open', async ({ page }) => {
  await untoldLogin(page, () => passwordField(page).press('x'));
  await emailField(page).focus();
  await page.evaluate(() => {
    document.addEventListener('keydown', (event) => (document.body.dataset.composing = String(event.isComposing)), true);
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'ka', selectionStart: 2, selectionEnd: 2 });

  await page.keyboard.press('Escape');
  // Proves that the browser really was composing
  await expect(page.locator('body')).toHaveAttribute('data-composing', 'true');
  await expect(toast(page)).toBeVisible();

  await cdp.send('Input.insertText', { text: 'ka' });
  await page.keyboard.press('Escape');
  await expect(toast(page)).toHaveCount(0);
});

test('a held Escape does not close a toast that appears under it', async ({ page }) => {
  await page.goto(paths.login);
  const release = await hold(page, LOGIN);
  await submitLogin(page, newEmail('nobody'), WRONG);
  await page.keyboard.down('Escape');
  await release();
  await expect(toast(page)).toBeVisible();

  // Pressing a key that is already down is its auto repeat
  await page.keyboard.down('Escape');
  await page.keyboard.down('Escape');
  await expect(toast(page)).toBeVisible();
  await page.keyboard.up('Escape');
  await page.keyboard.press('Escape');
  await expect(toast(page)).toHaveCount(0);
});

test('an attempt the browser stops takes the toast of the previous one away', async ({ page }) => {
  await page.route(LOGIN, (route) => route.fulfill({ status: 500, json: {} }));
  await page.goto(paths.login);
  await submitLogin(page, newEmail('nobody'), WRONG);
  await expect(toast(page)).toBeVisible();

  await passwordField(page).fill('');
  await button(page, texts.login.submit).click();
  await expect(toast(page)).toHaveCount(0);
});

test('a new screen starts at its top, with the focus on its title, also with the toast open', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.goto(paths.login);
  await submitLogin(page, newEmail('nobody'), WRONG);
  await expect(toast(page)).toBeVisible();
  await scrollToEnd(page);
  expect(await scrollTop(page)).toBeGreaterThan(0);

  await link(page, texts.login.createAccount).click();
  await expect(heading(page, texts.register.title)).toBeFocused();
  expect(await scrollTop(page)).toBe(0);
  await expect(toast(page)).toBeVisible();
});

test('the button that was pressed with the keyboard stays in view when the toast arrives', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.route(LOGIN, (route) => route.fulfill({ status: 500, json: {} }));
  await page.goto(paths.login);
  await emailField(page).fill(newEmail('nobody'));
  await passwordField(page).fill(WRONG);
  const submit = button(page, texts.login.submit);
  await submit.focus();
  await page.keyboard.press('Enter');
  await expect(toast(page)).toBeVisible();

  await expect(submit).toBeFocused();
  await expect(submit).toBeInViewport({ ratio: 1 });
});

test('a toast that closes on its own gives the focus back', async ({ page }) => {
  await page.goto(paths.login);
  await submitLogin(page, newEmail('nobody'), WRONG);
  await expect(toast(page)).toBeVisible();
  await expect(passwordField(page)).toBeFocused();
  await closeToast(page).focus();

  await expect(toast(page)).toHaveCount(0);
  await expect(passwordField(page)).toBeFocused();
});

test('with very large text on a short screen, the toast leaves most of it free', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.route(LOGIN, (route) => route.fulfill({ status: 500, json: {} }));
  await page.goto(paths.login);
  await page.addStyleTag({ content: 'html { font-size: 32px }' });
  await submitLogin(page, newEmail('nobody'), WRONG);
  await expect(toast(page)).toBeVisible();
  // The entry animation scales the toast: measure it at rest
  await settled(page);
  expect((await toast(page).boundingBox())!.height).toBeLessThanOrEqual(165);
  await expect(closeToast(page)).toBeInViewport({ ratio: 1 });
});

test('the toast shows at the top center', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.route(LOGIN, (route) => route.fulfill({ status: 500, json: {} }));
  await page.goto(paths.login);
  await submitLogin(page, newEmail('nobody'), WRONG);

  // The one of the double effect of StrictMode, in this development build, does not stay
  await expect(page.getByTestId('toast')).toHaveCount(1);
  await expect.poll(async () => (await toast(page).boundingBox())?.y).toBe(16);
  const box = (await toast(page).boundingBox())!;
  // The page keeps room for a scrollbar, and everything in it is centered without that room
  const width = await page.evaluate(() => document.body.getBoundingClientRect().width);
  expect(box.x + box.width / 2).toBeCloseTo(width / 2, -1);
});

test('the page does not move when the toast comes or goes', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.route(LOGIN, (route) => route.fulfill({ status: 500, json: {} }));
  await page.goto(paths.login);
  await emailField(page).fill(newEmail('nobody'));
  await settled(page);
  const top = async () => (await emailField(page).boundingBox())!.y;
  const before = await top();
  await submitLogin(page, newEmail('nobody'), WRONG);
  await expect(toast(page)).toBeVisible();
  expect(await top()).toBe(before);

  await closeToast(page).click();
  await expect(toast(page)).toHaveCount(0);
  expect(await top()).toBe(before);
});

test('the waiting toast at 320 px can be read and closed to reach the form', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const email = await createVerifiedUser(page, 'small');
  await page.goto(paths.login);
  const release = await hold(page, LOGIN);
  await submitLogin(page, email, WRONG);
  await passwordField(page).press('x');
  await release();
  await expect(toast(page)).toBeVisible();

  const box = (await toast(page).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);

  await closeToast(page).click();
  await expect(toast(page)).toHaveCount(0);
  await passwordField(page).fill(PASSWORD);
  await button(page, texts.login.submit).click();
  await expect(page).not.toHaveURL((url) => url.pathname === paths.login);
});
