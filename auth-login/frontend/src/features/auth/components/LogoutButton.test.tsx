import { screen } from '@testing-library/react';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { paths } from '@/app/routes';
import { apiError, mockUser } from '@/mocks/handlers';
import { texts } from '@/shared/content/texts';
import { findSignedInAs } from '@/test/pages';
import { renderApp } from '@/test/render-app';
import { api, server } from '@/test/server';
import { expectToast } from '@/test/toast';

const button = () => screen.findByRole('button', { name: texts.session.logout });

describe('LogoutButton', () => {
  it('signs out and leads to the login', async () => {
    api.user = mockUser('user@example.com');
    const { user, location } = renderApp(paths.home);
    expect(await findSignedInAs('user@example.com')).toBeInTheDocument();

    await user.click(await button());

    expect(await screen.findByRole('heading', { name: texts.login.title })).toBeInTheDocument();
    expect(location()).toMatch(new RegExp(`^${paths.login}`));
    expect(api.user).toBeNull();
  });

  it('keeps the session and reports a failed sign out', async () => {
    api.user = mockUser('user@example.com');
    server.use(http.post('*/api/auth/logout', () => apiError('INTERNAL_ERROR')));
    const { user, location } = renderApp(paths.home);

    await user.click(await button());

    await expectToast(texts.errors.INTERNAL_ERROR);
    expect(location()).toBe(paths.home);
  });
});
