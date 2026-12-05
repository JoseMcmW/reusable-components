import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { apiError, mockUser } from '@/mocks/handlers';
import { renderApp } from '@/test/render-app';
import { api, server } from '@/test/server';

describe('HomePage', () => {
  it.each([
    ['/', '/login?returnTo=%2F'],
    ['/admin?tab=1', '/login?returnTo=%2Fadmin%3Ftab%3D1'],
  ])('sends a visitor of %s to the login', async (url, expected) => {
    const { location } = renderApp(url);

    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument();
    expect(location()).toBe(expected);
  });

  it('shows the email and signs out', async () => {
    api.user = mockUser('user@example.com');
    const { user, location } = renderApp('/');

    expect(await screen.findByText('Sesión iniciada como user@example.com')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Panel de administración' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Salir' }));

    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument();
    expect(location()).toMatch(/^\/login/);
    expect(api.user).toBeNull();
  });

  it('keeps the session and reports a failed sign out', async () => {
    api.user = mockUser('user@example.com');
    server.use(http.post('*/api/auth/logout', () => apiError('INTERNAL_ERROR')));
    const { user, location } = renderApp('/');

    await user.click(await screen.findByRole('button', { name: 'Salir' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Ocurrió un error inesperado.');
    expect(location()).toBe('/');
  });

  it('offers a retry when the session cannot be checked', async () => {
    api.user = mockUser('user@example.com');
    server.use(http.get('*/api/auth/me', () => HttpResponse.error(), { once: true }));
    const { user, location } = renderApp('/');

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos conectar con el servidor.');
    expect(location()).toBe('/');
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('heading', { name: 'Tu cuenta' })).toBeInTheDocument();
  });

  it('shows the not found page for unknown addresses', async () => {
    renderApp('/nothing-here');

    expect(await screen.findByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument();
  });
});
