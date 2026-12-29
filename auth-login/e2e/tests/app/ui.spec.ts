import type { CDPSession, Locator, Page } from '@playwright/test';
import {
  ADMINS,
  button,
  emailField,
  googleButton,
  heading,
  link,
  login,
  newEmail,
  passwordField,
  register,
  scrollToEnd,
  scrollTop,
  setRootFontSize,
  settled,
  submitLogin,
  toast,
  closeToast,
} from '../../support/app';
import { expectAdminConfirmed, expectSignedInAs } from '../../support/home';
import { expect, test } from '../../support/fixtures';
import { paths, texts } from '../../support/texts';

const { first } = ADMINS;

/** The theme button is named after its action: "switch to <theme>" is there only while another theme is shown. */
const themeToggle = (page: Page) =>
  page.getByRole('button', { name: new RegExp(`^(${texts.theme.light}|${texts.theme.dark})$`) });

async function showTheme(page: Page, theme: 'light' | 'dark') {
  await expect(themeToggle(page)).toBeVisible();
  const toggle = button(page, texts.theme[theme]);
  if (await toggle.count()) await toggle.click();
  await expect(button(page, texts.theme[theme === 'light' ? 'dark' : 'light'])).toBeVisible();
}

const showGoogle = (page: Page) =>
  page.route('**/api/auth/config', (route) => route.fulfill({ json: { googleEnabled: true } }));

test('the access pages work with the keyboard and focus is visible', async ({ page }) => {
  await showGoogle(page);
  await page.goto(paths.login);
  await expect(googleButton(page)).toBeVisible();
  const order = [
    googleButton(page),
    emailField(page),
    passwordField(page),
    button(page, texts.fields.showPassword),
    link(page, texts.login.forgotPassword),
    link(page, texts.login.createAccount),
    button(page, texts.login.submit),
    themeToggle(page),
  ];
  for (const element of order) {
    await page.keyboard.press('Tab');
    await expect(element).toBeFocused();
    await expect(element).toHaveCSS('outline-style', 'solid');
    await expect(element).toHaveCSS('outline-width', '2px');
  }
  // Submitting the empty form focuses the first error
  await button(page, texts.login.submit).focus();
  await page.keyboard.press('Enter');
  await expect(emailField(page)).toBeFocused();
  await page.keyboard.type(first.email);
  await page.keyboard.press('Tab');
  await page.keyboard.type(first.password);
  await page.keyboard.press('Enter');
  await expectSignedInAs(page, first.email);
});

/** Contrast of the border against the backdrop and of the text against the own fill. */
function contrast(locator: Locator) {
  return locator.evaluate((node) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    const paint = (...colors: string[]) => {
      context.clearRect(0, 0, 1, 1);
      for (const color of colors) {
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
      }
      return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const backdrop: string[] = [];
    for (let parent = node.parentElement; parent; parent = parent.parentElement) {
      backdrop.unshift(getComputedStyle(parent).backgroundColor);
    }
    const style = getComputedStyle(node);
    const luminance = (rgb: number[]) =>
      rgb
        .map((v) => v / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0);
    const ratio = (a: number[], b: number[]) => {
      const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (light! + 0.05) / (dark! + 0.05);
    };
    return {
      border: ratio(paint(...backdrop, style.backgroundColor, style.borderTopColor), paint(...backdrop)),
      text: ratio(paint(...backdrop, style.backgroundColor, style.color), paint(...backdrop, style.backgroundColor)),
    };
  });
}

for (const theme of ['light', 'dark'] as const) {
  test(`fields and buttons meet the contrast minimums in the ${theme} theme`, async ({ page }) => {
    await showGoogle(page);
    // Starts from the opposite system preference: the choice must win over it
    await page.emulateMedia({ colorScheme: theme === 'light' ? 'dark' : 'light' });
    const check = async (name: string, locator: Locator) => {
      await expect(locator).toBeVisible();
      await page.mouse.move(0, 0);
      await settled(page);
      const ratios = await contrast(locator);
      expect.soft(ratios.border, `${name} border`).toBeGreaterThanOrEqual(3);
      expect.soft(ratios.text, `${name} text`).toBeGreaterThanOrEqual(4.5);
    };
    await page.goto(paths.login);
    await showTheme(page, theme);
    await check('email field', emailField(page));
    await check('password field', passwordField(page));
    await check('Google button', googleButton(page));
    await check('theme button', themeToggle(page));
    const textRatio = async (locator: Locator) => {
      await settled(page);
      return (await contrast(locator)).text;
    };
    expect.soft(await textRatio(button(page, texts.login.submit)), 'submit button text').toBeGreaterThanOrEqual(4.5);
    expect.soft(await textRatio(link(page, texts.login.createAccount)), 'link text').toBeGreaterThanOrEqual(4.5);
    expect.soft(await textRatio(page.getByText(texts.login.description)), 'secondary text').toBeGreaterThanOrEqual(4.5);
    await register(page, newEmail(`contrast-${theme}`));
    await check('resend button', button(page, texts.verification.resendButton));
  });
}

test('the theme follows the system until one is chosen, and the choice is remembered', async ({ page }) => {
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(paths.login);
  const light = await background();
  await page.emulateMedia({ colorScheme: 'dark' });
  const dark = await background();
  expect(dark).not.toBe(light);

  // Without a choice the system rules and nothing is stored; one click picks the opposite of what is shown
  await page.emulateMedia({ colorScheme: 'light' });
  await page.reload();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  expect(await background()).toBe(light);
  await button(page, texts.theme.dark).click();
  // The change is drawn by a view transition: it lands a frame later
  await expect.poll(background).toBe(dark);
  await page.reload();
  expect(await background()).toBe(dark);
  await expect(button(page, texts.theme.light)).toBeVisible();

  await button(page, texts.theme.light).click();
  await expect.poll(background).toBe(light);
  await page.reload();
  expect(await background()).toBe(light);
  await expect(button(page, texts.theme.dark)).toBeVisible();
  // The choice wins over the system
  await page.emulateMedia({ colorScheme: 'dark' });
  expect(await background()).toBe(light);
  await expect(button(page, texts.theme.dark)).toBeVisible();
});

test('without a chosen theme the button follows the system while the page is open', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(paths.login);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  const icon = themeToggle(page).locator('svg');
  await expect(button(page, texts.theme.dark)).toBeVisible();
  const lightIcon = await icon.innerHTML();

  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(button(page, texts.theme.light)).toBeVisible();
  expect(await icon.innerHTML()).not.toBe(lightIcon);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(button(page, texts.theme.dark)).toBeVisible();
  expect(await icon.innerHTML()).toBe(lightIcon);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test('the theme button measures 20 px of icon and does not cover the content at 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.goto(paths.login);
  // While the session loads there is only a short notice, with nothing to scroll
  await expect(emailField(page)).toBeVisible();
  const toggle = themeToggle(page);
  await expect(toggle).toBeVisible();
  const icon = await toggle.locator('svg').boundingBox();
  expect(icon?.width).toBe(20);
  expect(icon?.height).toBe(20);

  const buttonBox = await toggle.boundingBox();
  const content = await page.locator('main').evaluate((main) => {
    // The first thing the person sees: the top of the first child of the main content
    const rect = (main.firstElementChild as HTMLElement).getBoundingClientRect();
    return { top: rect.top, left: rect.left, right: rect.right };
  });
  expect(buttonBox).not.toBeNull();
  // The button sits at the top of the page: the content must start below it
  expect(content.top).toBeGreaterThanOrEqual(buttonBox!.y + buttonBox!.height);
  // It leaves with the page, so scrolled content never passes under it
  await scrollToEnd(page);
  const scrolled = await scrollTop(page);
  expect(scrolled).toBeGreaterThan(0);
  expect((await toggle.boundingBox())!.y).toBeCloseTo(buttonBox!.y - scrolled, 0);
});

test('in the pages with a session the theme button also leaves with the page', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 320 });
  await login(page, first.email, first.password);
  await expectSignedInAs(page, first.email);
  await setRootFontSize(page, '32px');
  const top = async () => (await themeToggle(page).boundingBox())!.y;
  const before = await top();
  await scrollToEnd(page);
  const scrolled = await scrollTop(page);
  expect(scrolled).toBeGreaterThan(0);
  expect(await top()).toBeCloseTo(before - scrolled, 0);
});

/** A finger that moves up from a point, in short steps. */
async function dragUp(cdp: CDPSession, x: number, from: number, distance: number) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: from }] });
  for (let moved = 4; moved <= distance; moved += 4) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: from - moved }] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('a general error fits a small screen with large text', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.route('**/api/auth/login', (route) => route.fulfill({ status: 500, json: {} }));
  await page.goto(paths.login);
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  await submitLogin(page, newEmail('large'), 'wrong-password-000');
  const shown = toast(page);
  await expect(shown).toContainText(texts.errors.INTERNAL_ERROR);
  await expect(closeToast(page)).toBeInViewport({ ratio: 1 });
  const box = (await shown.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);
  // Whatever does not fit is reached by scrolling the toast, not cut
  expect(await shown.evaluate((element) => getComputedStyle(element).overflowY)).toBe('auto');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  // A finger scrolls it, and the close button stays in sight
  await settled(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await dragUp(cdp, box.x + box.width / 2, box.y + box.height - 20, 200);
  await expect.poll(() => shown.evaluate((element) => element.scrollHeight - element.clientHeight - element.scrollTop)).toBeLessThan(1);
  expect(await shown.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await expect(closeToast(page)).toBeInViewport({ ratio: 1 });
  expect((await closeToast(page).boundingBox())!.y).toBeGreaterThanOrEqual(box.y);

  await closeToast(page).click();
  await expect(shown).toHaveCount(0);
});

test('the arrow and page keys scroll from the start, before any click', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 400 });
  await page.goto(paths.login);
  await expect(emailField(page)).toBeVisible();
  await page.keyboard.press('PageDown');
  await expect.poll(() => scrollTop(page)).toBeGreaterThan(0);
});

test('after closing the toast with the mouse the keys keep scrolling the page', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 450 });
  await page.route('**/api/auth/login', (route) => route.fulfill({ status: 500, json: {} }));
  await page.goto(paths.login);
  await submitLogin(page, newEmail('click'), 'wrong-password-000');
  await closeToast(page).click();
  await expect(toast(page)).toBeHidden();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.keyboard.press('PageDown');
  await expect.poll(() => scrollTop(page)).toBeGreaterThan(0);
});

test('a theme chosen in another tab applies to this one', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(paths.login);
  await expect(button(page, texts.theme.dark)).toBeVisible();
  const other = await page.context().newPage();
  await other.emulateMedia({ colorScheme: 'light' });
  await other.goto(paths.login);
  await button(other, texts.theme.dark).click();

  await expect(button(page, texts.theme.light)).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('the home page with very large text has no horizontal scroll at 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await login(page, first.email, first.password);
  await expectSignedInAs(page, first.email);
  await setRootFontSize(page, '40px');
  await expectNoHorizontalScroll(page, 'home');
});

async function expectNoHorizontalScroll(page: Page, name: string) {
  const size = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, visible: document.documentElement.clientWidth }));
  expect.soft(size.content, name).toBeLessThanOrEqual(size.visible);
}

/** The brand panel appears from this width on. */
const SPLIT = 760;
const viewports = [
  [320, 640],
  [375, 812],
  [759, 800],
  [760, 800],
  [1280, 800],
] as const;
const publicPaths = [
  paths.login,
  paths.register,
  paths.verifyEmail,
  paths.forgotPassword,
  paths.resetPassword,
  `${paths.resetPassword}?token=${'a'.repeat(43)}`,
  paths.confirmEmailChange,
  `${paths.confirmEmailChange}?token=${'a'.repeat(43)}`,
  '/nothing',
];

for (const [width, height] of viewports) {
  test(`layout at ${width}px has no horizontal scroll`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await showGoogle(page);
    for (const path of publicPaths) {
      await page.goto(path);
      await expect(page.getByRole('heading').first()).toBeVisible();
      await expect(page.getByRole('complementary')).toBeVisible({ visible: width >= SPLIT });
      await expectNoHorizontalScroll(page, path);
    }
    await register(page, newEmail(`${'a'.repeat(40)}-${width}`, `${'b'.repeat(60)}.test`));
    await expectNoHorizontalScroll(page, 'registration with a long email');
    await login(page, first.email, first.password);
    await expectSignedInAs(page, first.email);
    await expectNoHorizontalScroll(page, 'home');
    await page.goto(paths.changeEmail);
    await expect(heading(page, texts.changeEmail.title)).toBeVisible();
    await expectNoHorizontalScroll(page, 'change email');
    await page.goto(paths.admin);
    await expectAdminConfirmed(page);
    await expectNoHorizontalScroll(page, 'admin');
  });
}

test('going back in the history also starts the screen at its top', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 400 });
  await page.goto(paths.login);
  await expect(emailField(page)).toBeVisible();
  await scrollToEnd(page);
  expect(await scrollTop(page)).toBeGreaterThan(0);
  await link(page, texts.login.createAccount).click();
  await expect(heading(page, texts.register.title)).toBeFocused();

  await page.goBack();
  await expect(heading(page, texts.login.title)).toBeFocused();
  expect(await scrollTop(page)).toBe(0);
});

test('a short finger drag on the toast does not leave it out of place', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.route('**/api/auth/login', (route) => route.fulfill({ status: 500, json: {} }));
  await page.goto(paths.login);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await submitLogin(page, newEmail('drag'), 'wrong-password-000');
  await expect(toast(page)).toBeVisible();
  await settled(page);
  const start = (await toast(page).boundingBox())!;

  await dragUp(cdp, start.x + start.width / 2, start.y + start.height / 2, 32);

  // The swipe does not dismiss it: it stays where it was, with its close button in view
  await expect(toast(page)).toBeVisible();
  await expect.poll(async () => (await toast(page).boundingBox())?.y).toBeCloseTo(start.y, 0);
  await expect(closeToast(page)).toBeInViewport({ ratio: 1 });
});
