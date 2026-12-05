import { screen, waitFor } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { renderApp } from '@/test/render-app';
import { recordRequests, server } from '@/test/server';

async function submit(user: UserEvent, password: string) {
  await user.type(await screen.findByLabelText('Contraseña'), password);
  await user.click(screen.getByRole('button', { name: 'Verificar email' }));
}

describe('VerifyEmailPage', () => {
  it('sends the token of the link and the password with a single POST', async () => {
    const requests = recordRequests();
    const { user } = renderApp('/verify-email?token=valid-token');
    await screen.findByLabelText('Contraseña');
    expect(requests.filter(({ call }) => call === 'POST /api/auth/email/verify')).toHaveLength(0);

    await submit(user, 'my-secret-password');

    expect(await screen.findByText('Tu email quedó verificado. Ya podés iniciar sesión.')).toBeInTheDocument();
    const posts = requests.filter(({ call }) => call === 'POST /api/auth/email/verify');
    expect(posts).toHaveLength(1);
    expect(posts[0]?.body).toEqual({ token: 'valid-token', password: 'my-secret-password' });
  });

  it('removes the token from the address without adding a history entry', async () => {
    const { location, router } = renderApp('/verify-email?token=valid-token');

    await screen.findByLabelText('Contraseña');

    await waitFor(() => expect(location()).toBe('/verify-email'));
    expect(router.state.historyAction).toBe('REPLACE');
    expect(screen.getByLabelText('Contraseña')).toBeInTheDocument();
  });

  it('requires the password', async () => {
    const requests = recordRequests();
    const { user } = renderApp('/verify-email?token=valid-token');

    await user.click(await screen.findByRole('button', { name: 'Verificar email' }));

    expect(await screen.findByText('Ingresá tu contraseña.')).toBeInTheDocument();
    expect(requests.filter(({ call }) => call === 'POST /api/auth/email/verify')).toHaveLength(0);
  });

  it('explains how to recover from a wrong password and allows another attempt', async () => {
    const { user, location } = renderApp('/verify-email?token=valid-token');

    await submit(user, 'wrong-password');

    expect(await screen.findByRole('alert')).toHaveTextContent('La contraseña no coincide con la de esta cuenta.');
    expect(screen.getByText(/Si no la reconocés, redefinila/)).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Contraseña'));
    await submit(user, 'my-secret-password');
    expect(await screen.findByText(/Tu email quedó verificado/)).toBeInTheDocument();
    expect(location()).toBe('/verify-email');
  });

  it('links to password recovery after a wrong password', async () => {
    const { user, location } = renderApp('/verify-email?token=valid-token');

    await submit(user, 'wrong-password');
    await user.click(await screen.findByRole('link', { name: 'Recuperar contraseña' }));

    await waitFor(() => expect(location()).toBe('/forgot-password'));
  });

  it('shows a pending state', async () => {
    server.use(http.post('*/api/auth/email/verify', () => delay('infinite')));
    const { user } = renderApp('/verify-email?token=valid-token');

    await submit(user, 'my-secret-password');

    expect(await screen.findByRole('button', { name: /Verificando…/ })).toBeInTheDocument();
  });

  it('offers a new link for a rejected token', async () => {
    const { user } = renderApp('/verify-email?token=used-token');

    await submit(user, 'my-secret-password');

    expect(await screen.findByRole('alert')).toHaveTextContent('El enlace no es válido o ya venció.');
    await user.type(screen.getByLabelText('Email'), 'user@example.com');
    await user.click(screen.getByRole('button', { name: 'Reenviar enlace' }));
    expect(await screen.findByText(/te enviamos un enlace nuevo/)).toBeInTheDocument();
  });

  it('offers a new link when the address has no token', async () => {
    renderApp('/verify-email');

    expect(await screen.findByRole('alert')).toHaveTextContent('El enlace no es válido o ya venció.');
    expect(screen.getByRole('button', { name: 'Reenviar enlace' })).toBeInTheDocument();
  });

  it('allows retrying after a connection failure', async () => {
    server.use(http.post('*/api/auth/email/verify', () => HttpResponse.error(), { once: true }));
    const { user } = renderApp('/verify-email?token=valid-token');

    await submit(user, 'my-secret-password');

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos conectar con el servidor.');
    await user.click(screen.getByRole('button', { name: 'Verificar email' }));
    expect(await screen.findByText(/Tu email quedó verificado/)).toBeInTheDocument();
  });
});
