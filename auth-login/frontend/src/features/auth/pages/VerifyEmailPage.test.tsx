import { screen } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { renderApp } from '@/test/render-app';
import { recordRequests, server } from '@/test/server';

describe('VerifyEmailPage', () => {
  it('sends the token of the link once with a POST', async () => {
    const requests = recordRequests();

    renderApp('/verify-email?token=valid-token');

    expect(await screen.findByText('Tu email quedó verificado. Ya podés iniciar sesión.')).toBeInTheDocument();
    const posts = requests.filter(({ call }) => call === 'POST /api/auth/email/verify');
    expect(posts).toHaveLength(1);
    expect(posts[0]?.body).toEqual({ token: 'valid-token' });
  });

  it('shows a loading state', async () => {
    server.use(http.post('*/api/auth/email/verify', () => delay('infinite')));

    renderApp('/verify-email?token=valid-token');

    expect(await screen.findByText('Verificando tu email…')).toBeInTheDocument();
  });

  it.each(['/verify-email?token=used-token', '/verify-email'])('offers a new link for %s', async (url) => {
    const { user } = renderApp(url);

    expect(await screen.findByRole('alert')).toHaveTextContent('El enlace no es válido o ya venció.');
    await user.type(screen.getByLabelText('Email'), 'user@example.com');
    await user.click(screen.getByRole('button', { name: 'Reenviar enlace' }));

    expect(await screen.findByText(/te enviamos un enlace nuevo/)).toBeInTheDocument();
  });

  it('allows retrying after a connection failure', async () => {
    server.use(http.post('*/api/auth/email/verify', () => HttpResponse.error(), { once: true }));
    const { user } = renderApp('/verify-email?token=valid-token');

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos conectar con el servidor.');
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText(/Tu email quedó verificado/)).toBeInTheDocument();
  });
});
