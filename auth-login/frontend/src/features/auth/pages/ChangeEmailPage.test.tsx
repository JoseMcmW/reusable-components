import { screen, waitFor } from '@testing-library/react';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { paths } from '@/app/routes';
import { apiError, mockUser } from '@/mocks/handlers';
import { renderApp } from '@/test/render-app';
import { api, recordRequests, server } from '@/test/server';
import { expectToast, shownToast } from '@/test/toast';
import { texts } from '@/shared/content/texts';

const copy = texts.changeEmail;

async function submit(newEmail: string, password: string) {
  api.user = mockUser('user@example.com');
  const app = renderApp(paths.changeEmail);
  await app.user.type(await screen.findByLabelText(copy.newEmail), newEmail);
  await app.user.type(screen.getByLabelText(texts.fields.password), password);
  await app.user.click(screen.getByRole('button', { name: copy.submit }));
  return app;
}

describe('ChangeEmailPage', () => {
  it('asks for the new email and the current password, and says to check the mailbox', async () => {
    const requests = recordRequests();

    await submit('New@Example.com', 'my-password');

    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent(copy.sent);
    await waitFor(() => expect(status).toHaveFocus());
    expect(screen.getByText(copy.description('user@example.com'))).toBeInTheDocument();
    expect(requests.find(({ call }) => call === 'POST /api/auth/email/change')?.body).toEqual({
      newEmail: 'new@example.com',
      password: 'my-password',
    });
  });

  it('validates the fields before sending anything and focuses the first problem', async () => {
    api.user = mockUser('user@example.com');
    const requests = recordRequests();
    const { user } = renderApp(paths.changeEmail);
    await user.click(await screen.findByRole('button', { name: copy.submit }));

    const field = screen.getByLabelText(copy.newEmail);
    await waitFor(() => expect(field).toHaveFocus());
    expect(field).toHaveAccessibleDescription(texts.validation.emailRequired);
    expect(screen.getByText(texts.validation.passwordRequired)).toBeInTheDocument();

    await user.type(field, 'not-an-email');
    await user.click(screen.getByRole('button', { name: copy.submit }));
    expect(await screen.findByText(texts.validation.emailInvalid)).toBeInTheDocument();
    expect(requests.filter(({ call }) => call.startsWith('POST'))).toEqual([]);
  });

  it('says a wrong password under its field', async () => {
    await submit('new@example.com', 'wrong-password');

    const field = screen.getByLabelText(texts.fields.password);
    await waitFor(() => expect(field).toHaveAttribute('aria-invalid', 'true'));
    expect(field).toHaveAccessibleDescription(new RegExp(copy.wrongPassword));
    expect(shownToast()).toContain(copy.wrongPassword);
    expect(screen.queryByText(copy.sent)).not.toBeInTheDocument();
  });

  it('tells when the limit is reached', async () => {
    server.use(http.post('*/api/auth/email/change', () => apiError('RATE_LIMITED')));

    await submit('new@example.com', 'my-password');

    await expectToast(texts.errors.RATE_LIMITED);
  });

  it('offers to create a password instead of the form to an account without one', async () => {
    api.user = { ...mockUser('google@example.com'), hasPassword: false };
    renderApp(paths.changeEmail);

    expect(await screen.findByText(copy.noPassword)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: copy.createPassword })).toHaveAttribute('href', paths.forgotPassword);
    expect(screen.queryByRole('button', { name: copy.submit })).not.toBeInTheDocument();
  });

  it('asks to sign in first, and comes back afterwards', async () => {
    const { location } = renderApp(paths.changeEmail);

    await waitFor(() => expect(location()).toBe('/login?returnTo=%2Fchange-email'));
  });
});
