import {
  createVerifiedUser,
  expectSignedInAs,
  field,
  heading,
  login,
  newEmail,
  PASSWORD,
  register,
  submitLogin,
  submitVerification,
} from '../../support/app';
import { expect, newPage, test } from '../../support/fixtures';
import { emailLink, subjects } from '../../support/mail';

const INVALID_LINK = 'El enlace no es válido o ya venció. Pedí uno nuevo.';

test('registration: validation, focus, success and an existing email is not revealed', async ({ page }) => {
  await page.goto('/register');
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(field(page, 'Email')).toBeFocused();
  await expect(page.getByText('Ingresá tu email.')).toBeVisible();
  await field(page, 'Email').fill('someone@e2e.test');
  await field(page, 'Contraseña').fill('x'.repeat(11));
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(field(page, 'Contraseña')).toBeFocused();
  await expect(field(page, 'Contraseña')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText('al menos 12 caracteres')).toBeVisible();
  await field(page, 'Contraseña').fill('x'.repeat(129));
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page.getByText('no puede superar los 128')).toBeVisible();

  const email = newEmail('register');
  await register(page, `  ${email.toUpperCase()} `);
  await expect(page.getByRole('status')).toBeFocused();
  await emailLink(email, subjects.verify);
  await register(page, email, 'another-password-123');
  await emailLink(email, subjects.verify, 2);
  await page.getByRole('button', { name: 'Reenviar enlace de verificación' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Si el email corresponde' })).toBeFocused();
  await emailLink(email, subjects.verify, 3);
});

test('email verification: required to sign in, a wrong password keeps the link, single use', async ({ page }) => {
  const email = newEmail('verify');
  await register(page, email);
  const first = await emailLink(email, subjects.verify);
  await page.goto('/login');
  await submitLogin(page, email, PASSWORD);
  await expect(page.getByRole('alert')).toContainText('Todavía no verificaste');
  await page.getByRole('button', { name: 'Reenviar enlace de verificación' }).click();
  await expect(page.getByRole('status')).toContainText('Si el email corresponde');
  const second = await emailLink(email, subjects.verify, 2);
  expect(second).not.toBe(first);

  // The resend invalidated the first link
  await submitVerification(page, first);
  await expect(page.getByText(INVALID_LINK)).toBeVisible();

  await page.goto(second);
  await expect(page).toHaveURL(/\/verify-email$/);
  await field(page, 'Contraseña').fill('wrong-password-000');
  await page.getByRole('button', { name: 'Verificar email' }).click();
  await expect(page.getByRole('alert')).toContainText('no coincide');
  await expect(page.getByRole('alert')).toBeFocused();
  await expect(page.getByRole('link', { name: 'Recuperar contraseña' })).toBeVisible();
  await field(page, 'Contraseña').fill(PASSWORD);
  await page.getByRole('button', { name: 'Verificar email' }).click();
  await expect(page.getByRole('status')).toContainText('quedó verificado');
  // Verifying does not sign in
  expect((await page.request.get('/api/auth/me')).status()).toBe(401);

  await submitVerification(page, second);
  await expect(page.getByText(INVALID_LINK)).toBeVisible();
  await page.goto('/verify-email');
  await expect(page.getByRole('button', { name: 'Reenviar enlace' })).toBeVisible();
});

test('password recovery: same answer, the reset closes sessions, single-use link', async ({ page, newContext }) => {
  const email = await createVerifiedUser(page, 'recover');
  const other = await newPage(newContext);
  await login(other, email);

  const requestReset = async (address: string) => {
    await page.goto('/login');
    await page.getByRole('link', { name: '¿Olvidaste tu contraseña?' }).click();
    await expect(heading(page, 'Recuperar contraseña')).toBeVisible();
    await field(page, 'Email').fill(address);
    await page.getByRole('button', { name: 'Enviar enlace' }).click();
    await expect(page.getByRole('status')).toBeFocused();
    return page.getByRole('status').innerText();
  };
  expect(await requestReset(newEmail('ghost'))).toBe(await requestReset(email));

  const link = await emailLink(email, subjects.reset);
  await page.goto(link);
  await expect(page).toHaveURL(/\/reset-password$/);
  await field(page, 'Contraseña nueva').fill('short');
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await expect(field(page, 'Contraseña nueva')).toBeFocused();
  const next = 'e2e-only-new-password';
  await field(page, 'Contraseña nueva').fill(next);
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await expect(heading(page, 'Contraseña actualizada')).toBeVisible();

  await other.reload();
  await expect(other).toHaveURL(/\/login/);
  await page.getByRole('link', { name: 'Iniciar sesión' }).click();
  await submitLogin(page, email, PASSWORD);
  await expect(page.getByRole('alert')).toContainText('incorrectos');
  await login(page, email, next);
  await expectSignedInAs(page, email);

  await page.goto(link);
  await field(page, 'Contraseña nueva').fill(next);
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await expect(page.getByRole('alert')).toContainText('no es válido');
  await expect(page.getByRole('link', { name: 'Pedir un enlace nuevo' })).toBeVisible();
  await page.goto('/reset-password');
  await expect(page.getByRole('alert')).toContainText('no es válido');
});

test('password recovery of an unverified account, also with a session open in the tab', async ({ page }) => {
  const email = newEmail('unverified');
  await register(page, email);
  const reset = async (count: number) => {
    await page.goto('/forgot-password');
    await field(page, 'Email').fill(email);
    await page.getByRole('button', { name: 'Enviar enlace' }).click();
    await expect(page.getByRole('status')).toBeVisible();
    await page.goto(await emailLink(email, subjects.reset, count));
    await field(page, 'Contraseña nueva').fill(PASSWORD);
    await page.getByRole('button', { name: 'Guardar contraseña' }).click();
    await expect(heading(page, 'Contraseña actualizada')).toBeVisible();
  };
  await reset(1);
  // Recovering also verified the email
  await login(page, email);
  await expectSignedInAs(page, email);
  await reset(2);
  await page.getByRole('link', { name: 'Iniciar sesión' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(field(page, 'Email')).toBeVisible();
});
