import { expect, type Page } from '@playwright/test';
import accounts from '../test-accounts.json' with { type: 'json' };
import { emailLink, subjects } from './mail';

export const PASSWORD = accounts.userPassword;
/** Created by run.mjs with `seed:admin` before the suite starts. */
export const ADMINS = { first: accounts.admins[0]!, second: accounts.admins[1]! };

const run = Date.now().toString(36);
let emails = 0;
/** Unique per run and call: tests never share accounts. */
export const newEmail = (tag: string, domain = 'e2e.test') => `${tag}-${run}-${++emails}@${domain}`;

export const field = (page: Page, label: string) => page.getByLabel(label, { exact: true });
export const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
export const googleButton = (page: Page) => page.getByRole('link', { name: 'Continuar con Google' });

export async function register(page: Page, email: string, password = PASSWORD) {
  await page.goto('/register');
  await field(page, 'Email').fill(email);
  await field(page, 'Contraseña').fill(password);
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(heading(page, 'Revisá tu email')).toBeVisible();
}

export async function submitVerification(page: Page, link: string, password = PASSWORD) {
  await page.goto(link);
  await field(page, 'Contraseña').fill(password);
  await page.getByRole('button', { name: 'Verificar email' }).click();
}

export async function createVerifiedUser(page: Page, tag: string, domain?: string) {
  const email = newEmail(tag, domain);
  await register(page, email);
  await submitVerification(page, await emailLink(email, subjects.verify));
  await expect(page.getByRole('status')).toContainText('quedó verificado');
  return email;
}

export async function submitLogin(page: Page, email: string, password: string) {
  await field(page, 'Email').fill(email);
  await field(page, 'Contraseña').fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

export async function login(page: Page, email: string, password = PASSWORD) {
  await page.goto('/login');
  await submitLogin(page, email, password);
  await expect(page).not.toHaveURL(/\/login/);
}

export async function logout(page: Page) {
  await page.getByRole('button', { name: 'Salir' }).click();
  await expect(page).toHaveURL(/\/login/);
}

export const expectSignedInAs = (page: Page, email: string) =>
  expect(page.getByText(`Sesión iniciada como ${email}`)).toBeVisible();

export const expectAdminConfirmed = (page: Page) =>
  expect(page.getByRole('status').filter({ hasText: 'confirmó tu acceso' })).toBeVisible();
