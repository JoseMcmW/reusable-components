import { screen, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { apiError, mockUser } from '@/mocks/handlers';
import { renderApp } from '@/test/render-app';
import { api, recordRequests, server } from '@/test/server';

const email = () => screen.findByLabelText('Email');
const password = () => screen.getByLabelText('Contraseña');

async function signIn(url: string, address: string, secret = 'a-long-password') {
  const app = renderApp(url);
  await app.user.type(await email(), address);
  await app.user.type(password(), secret);
  await app.user.click(screen.getByRole('button', { name: 'Entrar' }));
  return app;
}

describe('LoginPage', () => {
  it('signs in with the normalized email and opens the home page', async () => {
    const requests = recordRequests();

    const { location } = await signIn('/login', '  User@Example.com ');

    expect(await screen.findByText('Sesión iniciada como user@example.com')).toBeInTheDocument();
    expect(location()).toBe('/');
    expect(requests.find(({ call }) => call === 'POST /api/auth/login')?.body).toEqual({
      email: 'user@example.com',
      password: 'a-long-password',
    });
  });

  it('returns to the requested page after signing in', async () => {
    const { location } = await signIn('/login?returnTo=%2Fadmin', 'admin@example.com');

    expect(await screen.findByRole('heading', { name: 'Administración' })).toBeInTheDocument();
    expect(location()).toBe('/admin');
  });

  it('ignores an external return address', async () => {
    const { location } = await signIn('/login?returnTo=%2F%2Fevil.com', 'user@example.com');

    expect(await screen.findByRole('heading', { name: 'Tu cuenta' })).toBeInTheDocument();
    expect(location()).toBe('/');
  });

  it('validates the fields and focuses the first invalid one', async () => {
    const requests = recordRequests();
    const { user } = renderApp('/login');
    const input = await email();

    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText('Ingresá tu email.')).toBeInTheDocument();
    expect(screen.getByText('Ingresá tu contraseña.')).toBeInTheDocument();
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Ingresá tu email.');
    expect(requests.filter(({ call }) => call.startsWith('POST'))).toEqual([]);
  });

  it('can be used with the keyboard only', async () => {
    const { user } = renderApp('/login');
    const google = await screen.findByRole('link', { name: 'Continuar con Google' });

    await user.tab();
    expect(google).toHaveFocus();
    await user.tab();
    await user.keyboard('user@example.com');
    await user.tab();
    await user.keyboard('a-long-password{Enter}');

    expect(await screen.findByRole('heading', { name: 'Tu cuenta' })).toBeInTheDocument();
  });

  it('shows the loading state while signing in', async () => {
    server.use(http.post('*/api/auth/login', () => delay('infinite')));

    await signIn('/login', 'user@example.com');

    expect(await screen.findByRole('button', { name: 'Entrando…' })).toBeDisabled();
  });

  it('reports wrong credentials and moves the focus to the message', async () => {
    await signIn('/login', 'user@example.com', 'wrong-password');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Email o contraseña incorrectos.');
    expect(alert).toHaveFocus();
  });

  it.each([
    ['limited@example.com', 'Demasiados intentos. Intentá de nuevo en 2 minutos.'],
    ['unverified@example.com', 'Todavía no verificaste tu email.'],
  ])('translates the error for %s', async (address, message) => {
    await signIn('/login', address);

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });

  it('offers to resend the link to an unverified account', async () => {
    const { user } = await signIn('/login', 'unverified@example.com');
    const requests = recordRequests();

    await user.click(await screen.findByRole('button', { name: 'Reenviar enlace de verificación' }));

    expect(await screen.findByRole('status')).toHaveTextContent('te enviamos un enlace nuevo');
    expect(requests.find(({ call }) => call === 'POST /api/auth/email/resend')?.body).toEqual({
      email: 'unverified@example.com',
    });
  });

  it('shows on the field a value rejected by the server', async () => {
    server.use(
      http.post('*/api/auth/login', () => apiError('VALIDATION_ERROR', [{ path: 'email', message: 'Invalid' }])),
    );

    await signIn('/login', 'user@example.com');

    expect(await screen.findByText('Ingresá un email válido.')).toBeInTheDocument();
    expect(await email()).toHaveFocus();
  });

  it('offers Google keeping the return address', async () => {
    renderApp('/login?returnTo=%2Fadmin');

    expect(await screen.findByRole('link', { name: 'Continuar con Google' })).toHaveAttribute(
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

    expect(screen.queryByRole('link', { name: 'Continuar con Google' })).not.toBeInTheDocument();
  });

  it.each([
    ['google_failed', 'No pudimos iniciar sesión con Google. Intentá de nuevo.'],
    ['google_email_not_verified', 'Google no confirmó tu email.'],
    ['google_account_conflict', 'Ya hay otra cuenta de Google vinculada a este email.'],
    ['google_disabled', 'El acceso con Google no está disponible.'],
    ['<script>', 'No pudimos completar el inicio de sesión.'],
  ])('explains the callback error %s', async (code, message) => {
    renderApp(`/login?error=${encodeURIComponent(code)}`);

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });

  it('redirects a user with a session to the home page', async () => {
    api.user = mockUser('user@example.com');

    const { location } = renderApp('/login');

    expect(await screen.findByRole('heading', { name: 'Tu cuenta' })).toBeInTheDocument();
    expect(location()).toBe('/');
  });

  it('can still be used when the session cannot be checked', async () => {
    server.use(http.get('*/api/auth/me', () => HttpResponse.error()));

    renderApp('/login');

    expect(await email()).toBeInTheDocument();
  });
});
