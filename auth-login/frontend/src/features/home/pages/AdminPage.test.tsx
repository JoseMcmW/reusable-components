import { act, screen, waitFor } from '@testing-library/react';
import { delay, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { apiError, mockUser } from '@/mocks/handlers';
import { renderApp } from '@/test/render-app';
import { api, recordRequests, server } from '@/test/server';

describe('AdminPage', () => {
  it('is reachable by an administrator from the home page', async () => {
    api.user = mockUser('admin@example.com', 'admin');
    const { user } = renderApp('/');

    await user.click(await screen.findByRole('link', { name: 'Panel de administración' }));

    expect(await screen.findByText('La API confirmó tu acceso de administrador.')).toBeInTheDocument();
  });

  it('is closed to other users without calling the API', async () => {
    api.user = mockUser('user@example.com');
    const requests = recordRequests();

    renderApp('/admin');

    expect(await screen.findByRole('heading', { name: 'No tenés acceso' })).toBeInTheDocument();
    expect(requests.map(({ call }) => call)).not.toContain('GET /api/admin/ping');
  });

  it('keeps its content during a background refetch', async () => {
    api.user = mockUser('admin@example.com', 'admin');
    const { client } = renderApp('/admin');
    await screen.findByText('La API confirmó tu acceso de administrador.');
    server.use(http.get('*/api/admin/ping', () => delay('infinite')));

    void client.refetchQueries({ queryKey: ['admin', 'ping'] });
    await waitFor(() => expect(client.isFetching({ queryKey: ['admin', 'ping'] })).toBe(1));
    // Let the observers render the fetching state
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

    expect(screen.getByText('La API confirmó tu acceso de administrador.')).toBeInTheDocument();
    expect(screen.queryByText('Comprobando permisos…')).not.toBeInTheDocument();
  });

  it('reports a refusal of the API', async () => {
    api.user = mockUser('admin@example.com', 'admin');
    server.use(http.get('*/api/admin/ping', () => apiError('FORBIDDEN')));

    renderApp('/admin');

    expect(await screen.findByRole('alert')).toHaveTextContent('No tenés permiso para hacer esto.');
  });

  it('leads to the login when the session no longer exists', async () => {
    api.user = mockUser('admin@example.com', 'admin');
    server.use(
      http.get('*/api/admin/ping', () => {
        api.user = null;
        return apiError('UNAUTHENTICATED');
      }),
    );

    const { location } = renderApp('/admin');

    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument();
    expect(location()).toBe('/login?returnTo=%2Fadmin');
  });
});
