/** A rejection that arrives after the fields were edited, and how its toast is closed. */
import type { Page } from '@playwright/test';
import { button, createVerifiedUser, emailField, link, newEmail, PASSWORD, passwordField, register, submitLogin } from '../../support/app';
import { expect, test } from '../../support/fixtures';
import { emailLink, subjects } from '../../support/mail';
import { paths, texts } from '../../support/texts';

const WRONG = 'wrong-password-123';
const toast = (page: Page) => page.getByTestId('toast');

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

    await button(page, texts.common.closeNotice).click();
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
  await button(page, texts.common.closeNotice).click();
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

for (const [width, height] of [
  [760, 641],
  [1280, 650],
]) {
  test(`at ${width}x${height}, tabbing to the submit button takes it out from under the toast`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.route(LOGIN, (route) => route.fulfill({ status: 500, json: {} }));
    await page.goto(paths.login);
    await submitLogin(page, newEmail('nobody'), WRONG);
    await expect(toast(page)).toBeVisible();

    await page.evaluate(() => window.scrollTo(0, 0));
    await passwordField(page).focus();
    const submit = button(page, texts.login.submit);
    for (let i = 0; i < 4 && !(await submit.evaluate((element) => element === document.activeElement)); i++) {
      await page.keyboard.press('Tab');
    }
    await expect(submit).toBeFocused();
    const box = (await submit.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual((await toast(page).boundingBox())!.y);
  });
}

test('messages that appear under the fields while the toast waits also get room', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 684 });
  await page.route(LOGIN, (route) => route.fulfill({ status: 500, json: {} }));
  await page.goto(paths.login);
  await submitLogin(page, newEmail('nobody'), WRONG);
  await expect(toast(page)).toBeVisible();

  await emailField(page).fill('');
  await passwordField(page).fill('');
  await expect(page.locator('[id$="-error"]')).toHaveCount(2);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const submit = (await button(page, texts.login.submit).boundingBox())!;
  expect(submit.y + submit.height).toBeLessThanOrEqual((await toast(page).boundingBox())!.y);
});

test('changing screens with the toast open leaves no room behind', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 670 });
  await page.goto(paths.login);
  await submitLogin(page, newEmail('nobody'), WRONG);
  await expect(toast(page)).toBeVisible();

  await link(page, texts.login.createAccount).click();
  await expect(page).toHaveURL((url) => url.pathname === paths.register);
  // The screen enters with a motion: measured in the middle of it, its controls seem lower than they are
  // Well within the 8 s of the toast: once it closes, the page is back to its height anyway
  const height = () => page.evaluate(() => document.documentElement.scrollHeight);
  await expect.poll(height, { timeout: 3_000 }).toBeLessThanOrEqual(670);
  await expect(toast(page)).toBeVisible();
});

test('a control focused under the toast is scrolled out from under it, also if the browser does not', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.route(LOGIN, (route) => route.fulfill({ status: 500, json: {} }));
  await page.goto(paths.login);
  await submitLogin(page, newEmail('nobody'), WRONG);
  await expect(toast(page)).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await passwordField(page).focus();
  await page.keyboard.press('Shift');

  // Without the browser's own scroll, as Firefox and WebKit do with what is already partly in view
  const submit = button(page, texts.login.submit);
  const hidden = async () => (await submit.boundingBox())!.y + 48 - (await toast(page).boundingBox())!.y;
  expect(await hidden()).toBeGreaterThan(0);
  await submit.evaluate((element) => element.focus({ preventScroll: true }));
  await expect.poll(hidden).toBeLessThanOrEqual(0);
});

test('clicking a field partly under the toast does not move the page', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 500 });
  await page.route(LOGIN, (route) => route.fulfill({ status: 500, json: {} }));
  await page.goto(paths.login);
  await submitLogin(page, newEmail('nobody'), WRONG);
  await expect(toast(page)).toBeVisible();
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());

  // Leaves the lower half of the password field under the toast
  const top = (await toast(page).boundingBox())!.y;
  await passwordField(page).evaluate((element, y) => window.scrollBy(0, element.getBoundingClientRect().top + 24 - y), top);
  const box = (await passwordField(page).boundingBox())!;
  expect(box.y + box.height).toBeGreaterThan(top);
  const before = await page.evaluate(() => window.scrollY);

  await page.mouse.click(box.x + 20, box.y + 8);
  await expect(passwordField(page)).toBeFocused();
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
});

test('with very large text on a short screen, the toast leaves room for the controls', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.route(LOGIN, (route) => route.fulfill({ status: 500, json: {} }));
  await page.goto(paths.login);
  await page.addStyleTag({ content: 'html { font-size: 32px }' });
  await submitLogin(page, newEmail('nobody'), WRONG);
  await expect(toast(page)).toBeVisible();
  expect((await toast(page).boundingBox())!.height).toBeLessThanOrEqual(130);
  await expect(button(page, texts.common.closeNotice)).toBeInViewport({ ratio: 1 });
});

test('a toast that covers nothing leaves the page as it was', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1200 });
  await page.route(LOGIN, (route) => route.fulfill({ status: 500, json: {} }));
  await page.goto(paths.login);
  await submitLogin(page, newEmail('nobody'), WRONG);
  await expect(toast(page)).toBeVisible();

  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(1200);
});

test('the waiting toast at 320 px does not keep the form out of reach', async ({ page }) => {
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
  // Scrolling to the end takes the submit button out from under it
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const submit = (await button(page, texts.login.submit).boundingBox())!;
  expect(submit.y + submit.height).toBeLessThanOrEqual((await toast(page).boundingBox())!.y);

  await button(page, texts.common.closeNotice).click();
  await expect(toast(page)).toHaveCount(0);
  await passwordField(page).fill(PASSWORD);
  await button(page, texts.login.submit).click();
  await expect(page).not.toHaveURL((url) => url.pathname === paths.login);
});
