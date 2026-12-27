// Full browser flow against a fake OpenID provider (support/fake-oidc.mjs). Never talks to Google.
import type { BrowserContext, Page } from '@playwright/test';
import {
  createVerifiedUser,
  emailField,
  googleButton,
  login,
  newEmail,
  PASSWORD,
  register,
  submitLogin,
  submitVerification,
} from '../../support/app';
import { BASE, expect, newPage, test } from '../../support/fixtures';
import { emailLink, subjects } from '../../support/mail';
import { expectSignedInAs, HOME_URL, logout } from '../../support/home';
import { texts } from '../../support/texts';

const FAKE = process.env.FAKE_GOOGLE_URL ?? 'http://fake-google:9090';
/** Outside Gmail and without `hd`, Google is not authoritative for an address. */
const COMPANY = 'corp.e2e.test';

interface Identity {
  sub: string;
  email: string;
  email_verified: boolean;
  hd?: string;
  /** Makes the provider answer with an invalid ID token. */
  tamper?: 'nonce' | 'key' | 'aud' | 'iss' | 'exp';
}

const run = Date.now().toString(36);
let subjectsIssued = 0;
const newSubject = () => `sub-${run}-${++subjectsIssued}`;

/** The identity the provider hands out from now on. */
async function actAs(identity: Identity) {
  const response = await fetch(`${FAKE}/identity`, { method: 'POST', body: JSON.stringify(identity) });
  expect(response.ok).toBe(true);
}

/** Signs in with the button and returns the callback address once the browser has settled. */
async function signInWithGoogle(page: Page, identity: Identity, loginPath = '/login') {
  await actAs(identity);
  await page.goto(loginPath);
  const callback = page.waitForResponse((r) => r.url().includes('/api/auth/google/callback'));
  await googleButton(page).click();
  const response = await callback;
  await page.waitForURL((url) => !url.pathname.startsWith('/api/'));
  return response.url();
}

async function currentUser(page: Page) {
  const response = await page.request.get('/api/auth/me');
  if (response.status() !== 200) return response.status();
  return ((await response.json()) as { user: Record<string, unknown> }).user;
}

const sessionOf = async (context: BrowserContext) => (await context.cookies()).find((c) => c.name === 'sid')?.value;

async function expectRejected(page: Page, code: keyof typeof texts.google.errors) {
  await expect(page).toHaveURL(`${BASE}/login?error=${code}`);
  await expect(page.getByText(texts.google.errors[code])).toBeVisible();
  expect(await sessionOf(page.context())).toBeUndefined();
  expect(await currentUser(page)).toBe(401);
}

test('a new identity creates the account, honors returnTo and cannot be replayed', async ({ page }) => {
  const email = newEmail('google-new', 'gmail.com');
  const sub = newSubject();
  const callback = await signInWithGoogle(
    page,
    { sub, email: email.toUpperCase(), email_verified: true },
    '/login?returnTo=%2Fadmin',
  );
  await expect(page).toHaveURL(`${BASE}/admin`);
  const user = await currentUser(page);
  expect(user).toMatchObject({ email, emailVerified: true, hasPassword: false, role: 'user' });
  const cookies = (await page.context().cookies()).map((c) => c.name);
  expect(cookies).toContain('sid');
  expect(cookies).not.toContain('oauth');
  const replay = await page.request.get(callback, { maxRedirects: 0 });
  expect(replay.headers().location).toBe(`${BASE}/login?error=google_failed`);

  // The linked subject finds the same account whatever its email is now; the old session ends
  const previous = await sessionOf(page.context());
  await actAs({ sub, email: newEmail('google-changed', 'gmail.com'), email_verified: false });
  await page.goto('/api/auth/google?returnTo=%2F');
  await expectSignedInAs(page, email);
  expect(await currentUser(page)).toEqual(user);
  expect(await sessionOf(page.context())).not.toBe(previous);
  const stale = await page.request.get('/api/auth/me', { headers: { cookie: `sid=${previous}` } });
  expect(stale.status()).toBe(401);
  await logout(page);
  expect(await currentUser(page)).toBe(401);
});

test('another Google account for the same email and unverified emails are rejected', async ({ newContext }) => {
  const email = newEmail('google-taken', 'gmail.com');
  await signInWithGoogle(await newPage(newContext), { sub: newSubject(), email, email_verified: true });

  const other = await newPage(newContext);
  await signInWithGoogle(other, { sub: newSubject(), email, email_verified: true });
  await expectRejected(other, 'google_account_conflict');

  const unverified = await newPage(newContext);
  await signInWithGoogle(unverified, {
    sub: newSubject(),
    email: newEmail('google-unverified', 'gmail.com'),
    email_verified: false,
  });
  await expectRejected(unverified, 'google_email_not_verified');
});

test('a verified Gmail account is linked and keeps its password', async ({ newContext }) => {
  const email = await createVerifiedUser(await newPage(newContext), 'google-link', 'gmail.com');
  const page = await newPage(newContext);
  await signInWithGoogle(page, { sub: newSubject(), email, email_verified: true });
  await expect(page).toHaveURL(HOME_URL);
  expect(await currentUser(page)).toMatchObject({ email, hasPassword: true });
  await login(await newPage(newContext), email);
});

test('a verified account of another domain is linked only with the matching hd', async ({ newContext }) => {
  test.slow(); // Several full Google round trips: over the default time when the machine is busy
  const email = await createVerifiedUser(await newPage(newContext), 'google-corp', COMPANY);
  const sub = newSubject();
  for (const hd of [undefined, 'other.e2e.test', 'e2e.test']) {
    const page = await newPage(newContext);
    await signInWithGoogle(page, { sub, email, email_verified: true, hd });
    await expectRejected(page, 'google_link_requires_password');
  }
  const owner = await newPage(newContext);
  await login(owner, email);
  const linked = await newPage(newContext);
  await signInWithGoogle(linked, { sub, email, email_verified: true, hd: COMPANY.toUpperCase() });
  await expect(linked).toHaveURL(HOME_URL);
  expect(await currentUser(linked)).toMatchObject({ email, hasPassword: true });
  // Linking a verified account keeps its sessions
  expect(await currentUser(owner)).toMatchObject({ email });
});

test('an unverified account is taken over: password and pending link stop working', async ({ newContext }) => {
  const email = newEmail('google-preregistered', COMPANY);
  const attacker = await newPage(newContext);
  await register(attacker, email);
  const pending = await emailLink(email, subjects.verify);

  const owner = await newPage(newContext);
  await signInWithGoogle(owner, { sub: newSubject(), email, email_verified: true });
  await expect(owner).toHaveURL(HOME_URL);
  expect(await currentUser(owner)).toMatchObject({ email, emailVerified: true, hasPassword: false });

  await attacker.goto('/login');
  await submitLogin(attacker, email, PASSWORD);
  await expect(attacker.getByTestId('toast')).toHaveText(texts.errors.INVALID_CREDENTIALS);
  await submitVerification(attacker, pending);
  await expect(attacker.getByText(texts.verification.invalidLink)).toBeVisible();
});

test('an unverified Google email does not touch a pending local account', async ({ newContext }) => {
  const email = newEmail('google-keep', 'gmail.com');
  await register(await newPage(newContext), email);
  const page = await newPage(newContext);
  await signInWithGoogle(page, { sub: newSubject(), email, email_verified: false });
  await expectRejected(page, 'google_email_not_verified');
  await submitLogin(page, email, PASSWORD);
  await expect(emailField(page)).toBeVisible();
  await expect(page.getByRole('alert')).toContainText(texts.errors.EMAIL_NOT_VERIFIED);
});

for (const tamper of ['nonce', 'key', 'aud', 'iss', 'exp'] as const) {
  test(`an ID token with an invalid ${tamper} is rejected`, async ({ page }) => {
    await signInWithGoogle(page, {
      sub: newSubject(),
      email: newEmail(`google-${tamper}`, 'gmail.com'),
      email_verified: true,
      tamper,
    });
    await expectRejected(page, 'google_failed');
  });
}

test('an external returnTo ends in the home page', async ({ page }) => {
  const identity = { sub: newSubject(), email: newEmail('google-return', 'gmail.com'), email_verified: true };
  for (const value of ['https://evil.com', '//evil.com', '/\\evil.com']) {
    await actAs(identity);
    await page.goto(`/api/auth/google?returnTo=${encodeURIComponent(value)}`);
    await expect(page, value).toHaveURL(HOME_URL);
    expect(await currentUser(page), value).toMatchObject({ email: identity.email });
  }
});

test('the rate limit of the Google endpoints leads back to the login', async ({ page, newContext }) => {
  // 20 requests per 15 minutes and address, counted per endpoint
  for (let i = 0; i < 20; i++) await page.request.get('/api/auth/google', { maxRedirects: 0 });
  await page.goto('/login');
  const limited = page.waitForResponse((r) => /\/api\/auth\/google\?/.test(r.url()));
  await googleButton(page).click();
  const response = await limited;
  expect(response.status()).toBe(302);
  expect(Number(response.headers()['retry-after'])).toBeGreaterThan(0);
  await expect(page).toHaveURL(`${BASE}/login?error=google_rate_limited`);
  await expect(page.getByText(texts.google.errors.google_rate_limited)).toBeVisible();

  const callback = await newPage(newContext);
  for (let i = 0; i < 20; i++) await callback.request.get('/api/auth/google/callback', { maxRedirects: 0 });
  await callback.request.get('/api/auth/google', { maxRedirects: 0 });
  const hasOauthCookie = async () => (await callback.context().cookies()).some((c) => c.name === 'oauth');
  expect(await hasOauthCookie()).toBe(true);
  await callback.goto('/api/auth/google/callback?code=x&state=y');
  await expect(callback).toHaveURL(`${BASE}/login?error=google_rate_limited`);
  expect(await hasOauthCookie()).toBe(false);
});
