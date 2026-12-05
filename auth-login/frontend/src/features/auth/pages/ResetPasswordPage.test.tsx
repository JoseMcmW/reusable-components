import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockUser } from '@/mocks/handlers';
import { renderApp } from '@/test/render-app';
import { api, recordRequests } from '@/test/server';

async function submit(url: string, password: string) {
  const app = renderApp(url);
  await app.user.type(await screen.findByLabelText('Contraseña nueva'), password);
  await app.user.click(screen.getByRole('button', { name: 'Guardar contraseña' }));
  return app;
}

describe('ResetPasswordPage', () => {
  it('changes the password with the token of the link and leads to the login', async () => {
    api.user = mockUser('user@example.com');
    const requests = recordRequests();

    const { user } = await submit('/reset-password?token=valid-token', 'a'.repeat(12));

    expect(await screen.findByRole('heading', { name: 'Contraseña actualizada' })).toBeInTheDocument();
    expect(requests.find(({ call }) => call === 'POST /api/auth/password/reset')?.body).toEqual({
      token: 'valid-token',
      password: 'a'.repeat(12),
    });
    // The session was closed: the login page does not redirect
    await user.click(screen.getByRole('link', { name: 'Iniciar sesión' }));
    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument();
  });

  it('removes the token from the address without adding a history entry', async () => {
    const { location, router } = renderApp('/reset-password?token=valid-token');

    await screen.findByLabelText('Contraseña nueva');

    await waitFor(() => expect(location()).toBe('/reset-password'));
    expect(router.state.historyAction).toBe('REPLACE');
    expect(screen.getByLabelText('Contraseña nueva')).toBeInTheDocument();
  });

  it('applies the password policy', async () => {
    await submit('/reset-password?token=valid-token', 'short');

    expect(await screen.findByText('La contraseña debe tener al menos 12 caracteres.')).toBeInTheDocument();
  });

  it('reports a used or expired link', async () => {
    await submit('/reset-password?token=used-token', 'a'.repeat(12));

    expect(await screen.findByRole('alert')).toHaveTextContent('El enlace no es válido o ya venció.');
    expect(screen.getByRole('link', { name: 'Pedir un enlace nuevo' })).toHaveAttribute('href', '/forgot-password');
  });

  it('rejects an address without token', async () => {
    renderApp('/reset-password');

    expect(await screen.findByRole('alert')).toHaveTextContent('El enlace no es válido o ya venció.');
    expect(screen.queryByLabelText('Contraseña nueva')).not.toBeInTheDocument();
  });
});
