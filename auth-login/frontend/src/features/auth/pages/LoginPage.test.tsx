import { screen, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { apiError, mockUser } from '@/mocks/handlers';
import { renderApp } from '@/test/render-app';
import { api, recordRequests, server } from '@/test/server';
import { paths } from '@/app/routes';
import { getToast } from '@/shared/lib/toast';
import { texts } from '@/shared/content/texts';
import { findAdmin, findHome, findSignedInAs } from '@/test/pages';

const email = () => screen.findByLabelText(texts.fields.email);
const password = () => screen.getByLabelText(texts.fields.password);

async function signIn(url: string, address: string, secret = 'a-long-password') {
  const app = renderApp(url);
  await app.user.type(await email(), address);
  await app.user.type(password(), secret);
  await app.user.click(screen.getByRole('button', { name: texts.login.submit }));
  return app;
}

describe('LoginPage', () => {
  it('signs in with the normalized email and opens the home page', async () => {
    const requests = recordRequests();

    const { location } = await signIn('/login', '  User@Example.com ');

    expect(await findSignedInAs('user@example.com')).toBeInTheDocument();
    expect(location()).toBe(paths.home);
    expect(requests.find(({ call }) => call === 'POST /api/auth/login')?.body).toEqual({
      email: 'user@example.com',
      password: 'a-long-password',
    });
  });

  it('returns to the requested page after signing in', async () => {
    const { location } = await signIn('/login?returnTo=%2Fadmin', 'admin@example.com');

    expect(await findAdmin()).toBeInTheDocument();
    expect(location()).toBe('/admin');
  });

  it('ignores an external return address', async () => {
    const { location } = await signIn('/login?returnTo=%2F%2Fevil.com', 'user@example.com');

    expect(await findHome()).toBeInTheDocument();
    expect(location()).toBe(paths.home);
  });

  it('validates the fields and focuses the first invalid one', async () => {
    const requests = recordRequests();
    const { user } = renderApp('/login');
    const input = await email();

    await user.click(screen.getByRole('button', { name: texts.login.submit }));

    expect(await screen.findByText(texts.validation.emailRequired)).toBeInTheDocument();
    expect(screen.getByText(texts.validation.passwordRequired)).toBeInTheDocument();
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(texts.validation.emailRequired);
    expect(requests.filter(({ call }) => call.startsWith('POST'))).toEqual([]);
  });

  it('can be used with the keyboard only', async () => {
    const { user } = renderApp('/login');
    const google = await screen.findByRole('link', { name: texts.google.button });

    await user.tab();
    expect(google).toHaveFocus();
    await user.tab();
    await user.keyboard('user@example.com');
    await user.tab();
    await user.keyboard('a-long-password{Enter}');

    expect(await findHome()).toBeInTheDocument();
  });

  it('shows the loading state while signing in', async () => {
    server.use(http.post('*/api/auth/login', () => delay('infinite')));

    await signIn('/login', 'user@example.com');

    expect(await screen.findByRole('button', { name: texts.login.submitting })).toBeDisabled();
  });

  it('reports wrong credentials under the password and as a toast', async () => {
    await signIn('/login', 'user@example.com', 'wrong-password');

    const alert = await screen.findByRole('alert');
    const password = screen.getByLabelText(texts.fields.password);
    expect(alert).toHaveTextContent(texts.errors.INVALID_CREDENTIALS);
    expect(password).toHaveAccessibleDescription(texts.errors.INVALID_CREDENTIALS);
    expect(password).toHaveFocus();
    expect(password).toBeInvalid();
    expect(await email()).toBeInvalid();
    expect(getToast()?.message).toBe(texts.errors.INVALID_CREDENTIALS);
  });

  it.each([
    ['limited@example.com', `${texts.errors.RATE_LIMITED} ${texts.retryHint.minutes(2)}`],
    ['unverified@example.com', texts.errors.EMAIL_NOT_VERIFIED],
  ])('translates the error for %s', async (address, message) => {
    await signIn('/login', address);

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });

  it('offers to resend the link to an unverified account', async () => {
    const { user } = await signIn('/login', 'unverified@example.com');
    const requests = recordRequests();

    await user.click(await screen.findByRole('button', { name: texts.verification.resendButton }));

    expect(await screen.findByRole('status')).toHaveTextContent(texts.verification.resendSuccess);
    expect(requests.find(({ call }) => call === 'POST /api/auth/email/resend')?.body).toEqual({
      email: 'unverified@example.com',
    });
  });

  it('shows on the field a value rejected by the server', async () => {
    server.use(
      http.post('*/api/auth/login', () => apiError('VALIDATION_ERROR', [{ path: 'email', message: 'Invalid' }])),
    );

    await signIn('/login', 'user@example.com');

    expect(await screen.findByText(texts.validation.emailInvalid)).toBeInTheDocument();
    expect(await email()).toHaveFocus();
  });

  it('offers Google keeping the return address', async () => {
    renderApp('/login?returnTo=%2Fadmin');

    expect(await screen.findByRole('link', { name: texts.google.button })).toHaveAttribute(
      'href',
      '/api/auth/google?returnTo=%2Fadmin',
    );
  });

  it('hides Google when it is disabled', async () => {
    api.googleEnabled = false;
    const requests = recordRequests();

    renderApp('/login');
    await email();
    await waitFor(() => expect(requests.map(({ call }) => call)).toContain('GET /api/auth/config'));
    await delay(50);

    expect(screen.queryByRole('link', { name: texts.google.button })).not.toBeInTheDocument();
  });

  it.each([
    ['google_failed', texts.google.errors.google_failed],
    ['google_email_not_verified', texts.google.errors.google_email_not_verified],
    ['google_account_conflict', texts.google.errors.google_account_conflict],
    ['google_disabled', texts.google.errors.google_disabled],
    ['<script>', texts.google.unknownError],
  ])('explains the callback error %s', async (code, message) => {
    renderApp(`/login?error=${encodeURIComponent(code)}`);

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });

  it('redirects a user with a session to the home page', async () => {
    api.user = mockUser('user@example.com');

    const { location } = renderApp('/login');

    expect(await findHome()).toBeInTheDocument();
    expect(location()).toBe(paths.home);
  });

  it('can still be used when the session cannot be checked', async () => {
    server.use(http.get('*/api/auth/me', () => HttpResponse.error()));

    renderApp('/login');

    expect(await email()).toBeInTheDocument();
  });
});
