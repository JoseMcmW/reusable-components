import {
  button,
  createVerifiedUser,
  emailField,
  heading,
  link,
  login,
  newEmail,
  newPasswordField,
  PASSWORD,
  passwordField,
  register,
  submitLogin,
  submitVerification,
} from '../../support/app';
import { expect, newPage, test } from '../../support/fixtures';
import { emailLink, subjects } from '../../support/mail';
import { expectSignedInAs } from '../../support/home';
import { texts } from '../../support/texts';

const INVALID_LINK = texts.verification.invalidLink;

test('registration: validation, focus, success and an existing email is not revealed', async ({ page }) => {
  await page.goto('/register');
  await button(page, texts.register.submit).click();
  await expect(emailField(page)).toBeFocused();
  await expect(page.getByText(texts.validation.emailRequired)).toBeVisible();
  await emailField(page).fill('someone@e2e.test');
  await passwordField(page).fill('x'.repeat(11));
  await button(page, texts.register.submit).click();
  await expect(passwordField(page)).toBeFocused();
  await expect(passwordField(page)).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText(texts.validation.passwordTooShort(12))).toBeVisible();
  await passwordField(page).fill('x'.repeat(129));
  await button(page, texts.register.submit).click();
  await expect(page.getByText(texts.validation.passwordTooLong(128))).toBeVisible();

  const email = newEmail('register');
  await register(page, `  ${email.toUpperCase()} `);
  await expect(page.getByRole('status')).toBeFocused();
  await emailLink(email, subjects.verify);
  await register(page, email, 'another-password-123');
  await emailLink(email, subjects.verify, 2);
  await button(page, texts.verification.resendButton).click();
  await expect(page.getByRole('status').filter({ hasText: texts.verification.resendSuccess })).toBeFocused();
  await emailLink(email, subjects.verify, 3);
});

test('email verification: required to sign in, a wrong password keeps the link, single use', async ({ page }) => {
  const email = newEmail('verify');
  await register(page, email);
  const first = await emailLink(email, subjects.verify);
  await page.goto('/login');
  await submitLogin(page, email, PASSWORD);
  await expect(page.getByRole('alert')).toContainText(texts.errors.EMAIL_NOT_VERIFIED);
  await button(page, texts.verification.resendButton).click();
  await expect(page.getByRole('status')).toContainText(texts.verification.resendSuccess);
  const second = await emailLink(email, subjects.verify, 2);
  expect(second).not.toBe(first);

  // The resend invalidated the first link
  await submitVerification(page, first);
  await expect(page.getByText(INVALID_LINK)).toBeVisible();

  await page.goto(second);
  await expect(page).toHaveURL(/\/verify-email$/);
  await passwordField(page).fill('wrong-password-000');
  await button(page, texts.verification.submit).click();
  await expect(page.getByTestId('toast')).toContainText(texts.verification.wrongPassword);
  await expect(page.locator('form').getByText(texts.verification.wrongPassword)).toBeVisible();
  await expect(passwordField(page)).toBeFocused();
  await expect(link(page, texts.verification.recoverPassword)).toBeVisible();
  await passwordField(page).fill(PASSWORD);
  await button(page, texts.verification.submit).click();
  await expect(page.getByRole('status')).toContainText(texts.verification.success);
  // Verifying does not sign in
  expect((await page.request.get('/api/auth/me')).status()).toBe(401);

  await submitVerification(page, second);
  await expect(page.getByText(INVALID_LINK)).toBeVisible();
  await page.goto('/verify-email');
  await expect(button(page, texts.verification.requestLink)).toBeVisible();
});

test('password recovery: same answer, the reset closes sessions, single-use link', async ({ page, newContext }) => {
  test.slow(); // Many emails and sessions: over the default time when the machine is busy
  const email = await createVerifiedUser(page, 'recover');
  const other = await newPage(newContext);
  await login(other, email);

  const requestReset = async (address: string) => {
    await page.goto('/login');
    await link(page, texts.login.forgotPassword).click();
    await expect(heading(page, texts.recovery.title)).toBeVisible();
    await emailField(page).fill(address);
    await button(page, texts.recovery.submit).click();
    await expect(page.getByRole('status')).toBeFocused();
    return page.getByRole('status').innerText();
  };
  expect(await requestReset(newEmail('ghost'))).toBe(await requestReset(email));

  const resetLink = await emailLink(email, subjects.reset);
  await page.goto(resetLink);
  await expect(page).toHaveURL(/\/reset-password$/);
  await newPasswordField(page).fill('short');
  await button(page, texts.reset.submit).click();
  await expect(newPasswordField(page)).toBeFocused();
  const next = 'e2e-only-new-password';
  await newPasswordField(page).fill(next);
  await button(page, texts.reset.submit).click();
  await expect(heading(page, texts.reset.doneTitle)).toBeVisible();

  await other.reload();
  await expect(other).toHaveURL(/\/login/);
  await link(page, texts.links.signIn).click();
  await submitLogin(page, email, PASSWORD);
  await expect(page.getByTestId('toast')).toContainText(texts.errors.INVALID_CREDENTIALS);
  await login(page, email, next);
  await expectSignedInAs(page, email);

  await page.goto(resetLink);
  await newPasswordField(page).fill(next);
  await button(page, texts.reset.submit).click();
  await expect(page.getByRole('alert')).toContainText(texts.reset.invalidLink);
  await expect(link(page, texts.reset.requestNewLink)).toBeVisible();
  await page.goto('/reset-password');
  await expect(page.getByRole('alert')).toContainText(texts.reset.invalidLink);
});

test('password recovery of an unverified account, also with a session open in the tab', async ({ page }) => {
  const email = newEmail('unverified');
  await register(page, email);
  const reset = async (count: number) => {
    await page.goto('/forgot-password');
    await emailField(page).fill(email);
    await button(page, texts.recovery.submit).click();
    await expect(page.getByRole('status')).toBeVisible();
    await page.goto(await emailLink(email, subjects.reset, count));
    await newPasswordField(page).fill(PASSWORD);
    await button(page, texts.reset.submit).click();
    await expect(heading(page, texts.reset.doneTitle)).toBeVisible();
  };
  await reset(1);
  // Recovering also verified the email
  await login(page, email);
  await expectSignedInAs(page, email);
  await reset(2);
  await link(page, texts.links.signIn).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(emailField(page)).toBeVisible();
});
