import { screen, waitFor } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { apiError } from '@/mocks/handlers';
import { renderApp } from '@/test/render-app';
import { expectToast } from '@/test/toast';
import { recordRequests, server } from '@/test/server';
import { texts } from '@/shared/content/texts';
import { getToast } from '@/shared/lib/toast';

async function submit(user: UserEvent, password: string) {
  await user.type(await screen.findByLabelText(texts.fields.password), password);
  await user.click(screen.getByRole('button', { name: texts.verification.submit }));
}

describe('VerifyEmailPage', () => {
  it('sends the token of the link and the password with a single POST', async () => {
    const requests = recordRequests();
    const { user } = renderApp('/verify-email?token=valid-token');
    await screen.findByLabelText(texts.fields.password);
    expect(requests.filter(({ call }) => call === 'POST /api/auth/email/verify')).toHaveLength(0);

    await submit(user, 'my-secret-password');

    expect(await screen.findByText(texts.verification.success)).toBeInTheDocument();
    const posts = requests.filter(({ call }) => call === 'POST /api/auth/email/verify');
    expect(posts).toHaveLength(1);
    expect(posts[0]?.body).toEqual({ token: 'valid-token', password: 'my-secret-password' });
  });

  it('removes the token from the address without adding a history entry', async () => {
    const { location, router } = renderApp('/verify-email?token=valid-token');

    await screen.findByLabelText(texts.fields.password);

    await waitFor(() => expect(location()).toBe('/verify-email'));
    expect(router.state.historyAction).toBe('REPLACE');
    expect(screen.getByLabelText(texts.fields.password)).toBeInTheDocument();
  });

  it('requires the password', async () => {
    const requests = recordRequests();
    const { user } = renderApp('/verify-email?token=valid-token');

    await user.click(await screen.findByRole('button', { name: texts.verification.submit }));

    expect(await screen.findByText(texts.validation.passwordRequired)).toBeInTheDocument();
    expect(requests.filter(({ call }) => call === 'POST /api/auth/email/verify')).toHaveLength(0);
  });

  it('explains how to recover from a wrong password and allows another attempt', async () => {
    const { user, location } = renderApp('/verify-email?token=valid-token');

    await submit(user, 'wrong-password');

    await expectToast(texts.verification.wrongPassword);
    expect(screen.getByLabelText(texts.fields.password)).toHaveFocus();
    expect(screen.getByLabelText(texts.fields.password)).toBeInvalid();
    expect(screen.getByLabelText(texts.fields.password)).toHaveAccessibleDescription(
      expect.stringContaining(texts.verification.wrongPassword),
    );
    expect(screen.getByText(texts.verification.wrongPasswordHelp)).toBeInTheDocument();
    await user.clear(screen.getByLabelText(texts.fields.password));
    await submit(user, 'my-secret-password');
    expect(await screen.findByText(texts.verification.success)).toBeInTheDocument();
    expect(location()).toBe('/verify-email');
  });

  it('does not mark a password edited while the answer was on its way', async () => {
    let answer = () => {};
    const answered = new Promise<void>((resolve) => (answer = resolve));
    server.use(
      http.post('*/api/auth/email/verify', async () => {
        await answered;
        return apiError('INVALID_CREDENTIALS');
      }),
    );
    const { user } = renderApp('/verify-email?token=valid-token');
    await submit(user, 'wrong-password');

    await user.type(screen.getByLabelText(texts.fields.password), 'x');
    answer();

    await expectToast(texts.verification.wrongPassword);
    expect(screen.getByLabelText(texts.fields.password)).toBeValid();
    expect(screen.getByText(texts.verification.wrongPasswordHelp)).toBeInTheDocument();

    server.use(http.post('*/api/auth/email/verify', () => delay('infinite')));
    await user.click(screen.getByRole('button', { name: texts.verification.submit }));
    await waitFor(() => expect(getToast()).toBeNull());
  });

  it('links to password recovery after a wrong password', async () => {
    const { user, location } = renderApp('/verify-email?token=valid-token');

    await submit(user, 'wrong-password');
    await user.click(await screen.findByRole('link', { name: texts.verification.recoverPassword }));

    await waitFor(() => expect(location()).toBe('/forgot-password'));
  });

  it('shows a pending state', async () => {
    server.use(http.post('*/api/auth/email/verify', () => delay('infinite')));
    const { user } = renderApp('/verify-email?token=valid-token');

    await submit(user, 'my-secret-password');

    expect(await screen.findByRole('button', { name: new RegExp(texts.verification.submitting) })).toBeInTheDocument();
  });

  it('offers a new link for a rejected token', async () => {
    const { user } = renderApp('/verify-email?token=used-token');

    await submit(user, 'my-secret-password');

    expect(await screen.findByRole('alert')).toHaveTextContent(texts.verification.invalidLink);
    expect(screen.getByRole('alert')).toHaveFocus();
    await user.type(screen.getByLabelText(texts.fields.email), 'user@example.com');
    await user.click(screen.getByRole('button', { name: texts.verification.requestLink }));
    expect(await screen.findByText(texts.verification.resendSuccess)).toBeInTheDocument();
  });

  it('offers a new link when the address has no token', async () => {
    renderApp('/verify-email');

    expect(await screen.findByRole('alert')).toHaveTextContent(texts.verification.invalidLink);
    expect(screen.getByRole('alert')).toHaveFocus();
    expect(screen.getByRole('button', { name: texts.verification.requestLink })).toBeInTheDocument();
  });

  it('allows retrying after a connection failure', async () => {
    server.use(http.post('*/api/auth/email/verify', () => HttpResponse.error(), { once: true }));
    const { user } = renderApp('/verify-email?token=valid-token');

    await submit(user, 'my-secret-password');

    await expectToast(texts.errors.NETWORK_ERROR);
    await user.click(screen.getByRole('button', { name: texts.verification.submit }));
    expect(await screen.findByText(texts.verification.success)).toBeInTheDocument();
  });
});
