/**
 * Smoke test of the production image of the web: any Content-Security-Policy violation fails it. The other suites run
 * on the development server, which sends no policy, so a dependency that injects styles or scripts passes there.
 */
import type { BrowserContext, Page } from '@playwright/test';
import {
  button,
  createVerifiedUser,
  emailField,
  field,
  googleButton,
  login,
  newEmail,
  newPasswordField,
  passwordField,
  submitLogin,
  toast,
} from '../../support/app';
import { BASE, expect, test as base } from '../../support/fixtures';
import { expectSignedInAs, logout } from '../../support/home';
import { emailLink, subjects } from '../../support/mail';
import { paths, texts } from '../../support/texts';

/** Collects the violations of every page of the context, including the ones opened or reloaded later. */
async function recordViolations(context: BrowserContext) {
  const violations: string[] = [];
  await context.exposeFunction('cspViolation', (violation: string) => violations.push(violation));
  await context.addInitScript(() =>
    document.addEventListener('securitypolicyviolation', (event) =>
      (window as unknown as { cspViolation: (violation: string) => void }).cspViolation(
        `${event.effectiveDirective} ${event.blockedURI} on ${location.pathname}`,
      ),
    ),
  );
  return violations;
}

const test = base.extend({
  page: async ({ page }, use) => {
    const violations = await recordViolations(page.context());
    await use(page);
    expect(violations, 'Content-Security-Policy violations').toEqual([]);
  },
});

async function expectAssetsLoaded(page: Page) {
  const state = await page.evaluate(async () => {
    await document.fonts.ready;
    return {
      fonts: [...document.fonts].filter((font) => font.status === 'loaded').map((font) => font.family),
      brokenImages: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src),
      styleSheets: document.styleSheets.length,
      developmentServer: !!document.querySelector('script[src*="@vite"]'),
    };
  });
  expect(state.developmentServer, 'served by the production image').toBe(false);
  expect(state.fonts.join()).toContain('Inter');
  expect(state.brokenImages).toEqual([]);
  expect(state.styleSheets).toBeGreaterThan(0);
}

// Without this, a missing policy or a deaf listener would leave the rest passing. Its own context: the violation it
// provokes also reaches the console, which the fixtures watch
test('positive control: the policy blocks an inline script and the violation is seen', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: BASE });
  const violations = await recordViolations(context);
  const page = await context.newPage();
  await page.goto(paths.login);
  await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'window.inlineRan = true';
    document.body.append(script);
  });
  await expect.poll(() => violations.join()).toContain('script-src');
  expect(await page.evaluate(() => 'inlineRan' in window)).toBe(false);
  await context.close();
});

test('registration, error notice, theme, login and password recovery', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  const email = await createVerifiedUser(page, 'csp');
  await expectAssetsLoaded(page);

  await page.goto(paths.login);
  await submitLogin(page, email, 'wrong-password-000');
  await expect(toast(page)).toBeVisible();
  // The style sheet of Sonner applies: the notice sits at the top, not in the flow of the page
  await expect.poll(async () => (await toast(page).boundingBox())?.y).toBe(16);

  await button(page, texts.theme.dark).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  // theme-init.js applies the choice again
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await login(page, email);
  await expectSignedInAs(page, email);
  await expectAssetsLoaded(page);
  await logout(page);

  await page.goto(paths.forgotPassword);
  await emailField(page).fill(email);
  await button(page, texts.recovery.submit).click();
  await page.goto(await emailLink(email, subjects.reset));
  await newPasswordField(page).fill('another-password-123');
  await button(page, texts.reset.submit).click();
  await expect(page.getByText(texts.reset.done)).toBeVisible();
  await login(page, email, 'another-password-123');
  await expectSignedInAs(page, email);

  const next = newEmail('csp-changed');
  await page.goto(paths.changeEmail);
  await field(page, texts.changeEmail.newEmail).fill(next);
  await passwordField(page).fill('another-password-123');
  await button(page, texts.changeEmail.submit).click();
  await expect(page.getByText(texts.changeEmail.sent)).toBeVisible();
  await page.goto(await emailLink(next, subjects.emailChange));
  await passwordField(page).fill('another-password-123');
  await button(page, texts.confirmEmailChange.submit).click();
  await expect(page.getByText(texts.confirmEmailChange.success)).toBeVisible();
});

test('sign in with Google', async ({ page }) => {
  const email = newEmail('csp-google', 'gmail.com');
  const identity = await fetch(`${process.env.FAKE_GOOGLE_URL}/identity`, {
    method: 'POST',
    body: JSON.stringify({ sub: email, email, email_verified: true }),
  });
  expect(identity.ok).toBe(true);
  await page.goto(paths.login);
  await googleButton(page).click();
  await expectSignedInAs(page, email);
  await expectAssetsLoaded(page);
});
