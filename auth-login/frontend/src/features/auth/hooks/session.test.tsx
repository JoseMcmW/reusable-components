import type { QueryClient } from '@tanstack/react-query';
import { act, screen, waitFor } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { mockUser } from '@/mocks/handlers';
import { http } from '@/shared/lib/http';
import { renderApp } from '@/test/render-app';
import { api, recordRequests } from '@/test/server';

const privateKey = ['private', 'data'];
const seed = (client: QueryClient) => client.setQueryData(privateKey, 'data of the previous user');

async function signedIn() {
  api.user = mockUser('first@example.com');
  const app = renderApp('/');
  await waitFor(() => expect(app.client.getQueryData(['auth', 'me'])).toEqual(api.user));
  seed(app.client);
  return app;
}

async function signIn(user: UserEvent, email: string) {
  await user.type(await screen.findByLabelText('Email'), email);
  await user.type(screen.getByLabelText('Contraseña'), 'my-secret-password');
  await user.click(screen.getByRole('button', { name: 'Entrar' }));
}

describe('private data across sessions', () => {
  it('is gone for the next user after the session expires with a 401', async () => {
    const { client, user, location } = await signedIn();
    api.user = null;

    await act(() =>
      client.fetchQuery({ queryKey: ['private', 'other'], queryFn: () => http.get('/admin/ping') }).catch(() => {}),
    );

    await waitFor(() => expect(location()).toBe('/login?returnTo=%2F'));
    expect(client.getQueryData(privateKey)).toBeUndefined();
    await signIn(user, 'second@example.com');
    await waitFor(() => expect(location()).toBe('/'));
    expect(client.getQueryData(privateKey)).toBeUndefined();
  });

  it('is removed when the session check finds no session', async () => {
    const { client, location } = await signedIn();
    api.user = null;

    await act(() => client.refetchQueries({ queryKey: ['auth', 'me'] }));

    await waitFor(() => expect(location()).toBe('/login?returnTo=%2F'));
    expect(client.getQueryData(privateKey)).toBeUndefined();
  });

  it('is removed when the session check finds another user', async () => {
    const { client } = await signedIn();
    api.user = { ...mockUser('second@example.com'), id: '0190a000-0000-7000-8000-000000000002' };

    await act(() => client.refetchQueries({ queryKey: ['auth', 'me'] }));

    expect(client.getQueryData(privateKey)).toBeUndefined();
  });

  it('is requested again by a mounted page when the session now belongs to another user', async () => {
    api.user = mockUser('admin@example.com', 'admin');
    const requests = recordRequests();
    const pings = () => requests.filter(({ call }) => call === 'GET /api/admin/ping');
    const { client } = renderApp('/admin');
    await screen.findByText('La API confirmó tu acceso de administrador.');
    expect(pings()).toHaveLength(1);
    api.user = { ...mockUser('other-admin@example.com', 'admin'), id: '0190a000-0000-7000-8000-000000000002' };

    await act(() => client.refetchQueries({ queryKey: ['auth', 'me'] }));

    await waitFor(() => expect(pings()).toHaveLength(2));
    expect(await screen.findByText('La API confirmó tu acceso de administrador.')).toBeInTheDocument();
  });

  it('is removed by a password reset', async () => {
    api.user = mockUser('first@example.com');
    const { client, user } = renderApp('/reset-password?token=valid-token');
    seed(client);

    await user.type(await screen.findByLabelText('Contraseña nueva'), 'a'.repeat(12));
    await user.click(screen.getByRole('button', { name: 'Guardar contraseña' }));

    await screen.findByRole('heading', { name: 'Contraseña actualizada' });
    await waitFor(() => expect(client.getQueryData(privateKey)).toBeUndefined());
  });

  it('is removed before a new user signs in', async () => {
    const { client, user, location } = renderApp('/login');
    await screen.findByLabelText('Email');
    seed(client);

    await signIn(user, 'second@example.com');

    await waitFor(() => expect(location()).toBe('/'));
    expect(client.getQueryData(privateKey)).toBeUndefined();
  });
});
