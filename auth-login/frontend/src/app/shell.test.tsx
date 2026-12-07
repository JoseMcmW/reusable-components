import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { mockUser } from '@/mocks/handlers';
import { texts } from '@/shared/content/texts';
import { findHome } from '@/test/pages';
import { renderApp } from '@/test/render-app';
import { api, server } from '@/test/server';
import { paths } from './routes';

describe('application shell', () => {
  it.each([paths.home, `${paths.admin}?tab=1`])('sends a visitor of %s to the login', async (url) => {
    const { location } = renderApp(url);

    expect(await screen.findByRole('heading', { name: texts.login.title })).toBeInTheDocument();
    expect(location()).toBe(`${paths.login}?${new URLSearchParams({ returnTo: url })}`);
  });

  it('leads from "/" to the home page', async () => {
    api.user = mockUser('user@example.com');

    const { location } = renderApp('/');

    expect(await findHome()).toBeInTheDocument();
    expect(location()).toBe(paths.home);
  });

  it('offers a retry when the session cannot be checked', async () => {
    api.user = mockUser('user@example.com');
    server.use(http.get('*/api/auth/me', () => HttpResponse.error(), { once: true }));
    const { user, location } = renderApp(paths.home);

    expect(await screen.findByRole('alert')).toHaveTextContent(texts.errors.NETWORK_ERROR);
    expect(location()).toBe(paths.home);
    await user.click(screen.getByRole('button', { name: texts.common.retry }));

    expect(await findHome()).toBeInTheDocument();
  });

  it('keeps a user without the role out of its pages', async () => {
    api.user = mockUser('user@example.com');

    renderApp(paths.admin);

    expect(await screen.findByRole('heading', { name: texts.forbidden.title })).toBeInTheDocument();
  });

  it('shows the not found page for unknown addresses', async () => {
    renderApp('/nothing-here');

    expect(await screen.findByRole('heading', { name: texts.notFound.title })).toBeInTheDocument();
  });
});
