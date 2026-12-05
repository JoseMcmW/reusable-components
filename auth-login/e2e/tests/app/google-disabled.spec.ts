import { field, googleButton, heading, submitLogin } from '../../support/app';
import { BASE, expect, test } from '../../support/fixtures';
import { googleMessages } from '../../support/google-messages';

test('without credentials there is no Google button and the endpoint answers google_disabled', async ({ page }) => {
  const config = page.waitForResponse('**/api/auth/config');
  await page.goto('/login');
  expect(await (await config).json()).toEqual({ googleEnabled: false });
  await expect(field(page, 'Email')).toBeVisible();
  await expect(googleButton(page)).toHaveCount(0);

  await page.goto('/api/auth/google?returnTo=/admin');
  await expect(page).toHaveURL(`${BASE}/login?error=google_disabled`);
  await expect(page.getByText(googleMessages.google_disabled)).toBeVisible();
});

test('?error= codes are shown as messages, never as codes, and clear on a new attempt', async ({ page }) => {
  const unknown = 'No pudimos completar el inicio de sesión.';
  const cases = [
    ...Object.entries(googleMessages),
    ['constructor', unknown],
    ['<img src=x onerror=alert(1)>', unknown],
  ] as const;
  for (const [code, text] of cases) {
    await page.goto(`/login?error=${encodeURIComponent(code)}`);
    await expect(page.getByText(text, { exact: true }), code).toBeVisible();
    await expect(page.locator('body'), code).not.toContainText(code);
  }
  await page.goto('/login?error=google_failed');
  await submitLogin(page, 'nobody@e2e.test', 'wrong-password-000');
  await expect(page.getByRole('alert')).toHaveText('Email o contraseña incorrectos.');
  await expect(page.getByText(googleMessages.google_failed)).toHaveCount(0);
});

test('the Google button keeps only a local returnTo', async ({ page }) => {
  await page.route('**/api/auth/config', (route) => route.fulfill({ json: { googleEnabled: true } }));
  await page.goto('/login?returnTo=%2Fadmin');
  await expect(googleButton(page)).toHaveAttribute('href', '/api/auth/google?returnTo=%2Fadmin');
  await page.goto('/login?returnTo=%2F%2Fevil.com');
  await expect(googleButton(page)).toHaveAttribute('href', /returnTo=%2F$/);
});

test('unknown routes show the not found page', async ({ page }) => {
  await page.goto('/no/such/page');
  await expect(heading(page, 'Página no encontrada')).toBeVisible();
});
