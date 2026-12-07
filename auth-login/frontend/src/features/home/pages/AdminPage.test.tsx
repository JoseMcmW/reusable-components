// Tests of the example admin page: delete them together with it.
import { act, screen, waitFor } from '@testing-library/react';
import { delay, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { apiError, mockUser } from '@/mocks/handlers';
import { renderApp } from '@/test/render-app';
import { api, recordRequests, server } from '@/test/server';
import { privatePages } from '@/app/private-pages';
import { paths } from '@/app/routes';
import { texts } from '@/shared/content/texts';

describe('AdminPage', () => {
  it('is reachable by an administrator from the home page', async () => {
    api.user = mockUser('admin@example.com', 'admin');
    const { user } = renderApp(paths.home, privatePages);

    await user.click(await screen.findByRole('link', { name: texts.home.adminLink }));

    expect(await screen.findByText(texts.admin.confirmed)).toBeInTheDocument();
  });

  it('is closed to other users without calling the API', async () => {
    api.user = mockUser('user@example.com');
    const requests = recordRequests();

    renderApp(paths.admin, privatePages);

    expect(await screen.findByRole('heading', { name: texts.forbidden.title })).toBeInTheDocument();
    expect(requests.map(({ call }) => call)).not.toContain('GET /api/admin/ping');
  });

  it('keeps its content during a background refetch', async () => {
    api.user = mockUser('admin@example.com', 'admin');
    const { client } = renderApp(paths.admin, privatePages);
    await screen.findByText(texts.admin.confirmed);
    server.use(http.get('*/api/admin/ping', () => delay('infinite')));

    void client.refetchQueries({ queryKey: ['admin', 'ping'] });
    await waitFor(() => expect(client.isFetching({ queryKey: ['admin', 'ping'] })).toBe(1));
    // Let the observers render the fetching state
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

    expect(screen.getByText(texts.admin.confirmed)).toBeInTheDocument();
    expect(screen.queryByText(texts.admin.checking)).not.toBeInTheDocument();
  });

  it('reports a refusal of the API', async () => {
    api.user = mockUser('admin@example.com', 'admin');
    server.use(http.get('*/api/admin/ping', () => apiError('FORBIDDEN')));

    renderApp(paths.admin, privatePages);

    expect(await screen.findByRole('alert')).toHaveTextContent(texts.errors.FORBIDDEN);
  });

  it('leads to the login when the session no longer exists', async () => {
    api.user = mockUser('admin@example.com', 'admin');
    server.use(
      http.get('*/api/admin/ping', () => {
        api.user = null;
        return apiError('UNAUTHENTICATED');
      }),
    );

    const { location } = renderApp(paths.admin, privatePages);

    expect(await screen.findByRole('heading', { name: texts.login.title })).toBeInTheDocument();
    expect(location()).toBe('/login?returnTo=%2Fadmin');
  });
});
