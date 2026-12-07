import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockUser } from '@/mocks/handlers';
import { renderApp } from '@/test/render-app';
import { api, recordRequests } from '@/test/server';
import { texts } from '@/shared/content/texts';

async function submit(url: string, password: string) {
  const app = renderApp(url);
  await app.user.type(await screen.findByLabelText(texts.fields.newPassword), password);
  await app.user.click(screen.getByRole('button', { name: texts.reset.submit }));
  return app;
}

describe('ResetPasswordPage', () => {
  it('changes the password with the token of the link and leads to the login', async () => {
    api.user = mockUser('user@example.com');
    const requests = recordRequests();

    const { user } = await submit('/reset-password?token=valid-token', 'a'.repeat(12));

    expect(await screen.findByRole('heading', { name: texts.reset.doneTitle })).toBeInTheDocument();
    expect(requests.find(({ call }) => call === 'POST /api/auth/password/reset')?.body).toEqual({
      token: 'valid-token',
      password: 'a'.repeat(12),
    });
    // The session was closed: the login page does not redirect
    await user.click(screen.getByRole('link', { name: texts.links.signIn }));
    expect(await screen.findByRole('button', { name: texts.login.submit })).toBeInTheDocument();
  });

  it('removes the token from the address without adding a history entry', async () => {
    const { location, router } = renderApp('/reset-password?token=valid-token');

    await screen.findByLabelText(texts.fields.newPassword);

    await waitFor(() => expect(location()).toBe('/reset-password'));
    expect(router.state.historyAction).toBe('REPLACE');
    expect(screen.getByLabelText(texts.fields.newPassword)).toBeInTheDocument();
  });

  it('applies the password policy', async () => {
    await submit('/reset-password?token=valid-token', 'short');

    expect(await screen.findByText(texts.validation.passwordTooShort(12))).toBeInTheDocument();
  });

  it('reports a used or expired link', async () => {
    await submit('/reset-password?token=used-token', 'a'.repeat(12));

    expect(await screen.findByRole('alert')).toHaveTextContent(texts.reset.invalidLink);
    expect(screen.getByRole('link', { name: texts.reset.requestNewLink })).toHaveAttribute('href', '/forgot-password');
  });

  it('rejects an address without token', async () => {
    renderApp('/reset-password');

    expect(await screen.findByRole('alert')).toHaveTextContent(texts.reset.invalidLink);
    expect(screen.queryByLabelText(texts.fields.newPassword)).not.toBeInTheDocument();
  });
});
