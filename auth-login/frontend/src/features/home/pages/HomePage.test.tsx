// Tests of the example home page: delete them together with it.
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { privatePages } from '@/app/private-pages';
import { paths } from '@/app/routes';
import { mockUser } from '@/mocks/handlers';
import { texts } from '@/shared/content/texts';
import { renderApp } from '@/test/render-app';
import { api } from '@/test/server';

describe('HomePage', () => {
  it('shows the email and offers to sign out, without the admin link for a user', async () => {
    api.user = mockUser('user@example.com');

    renderApp(paths.home, privatePages);

    expect(await screen.findByRole('heading', { name: texts.home.title })).toBeInTheDocument();
    expect(screen.getByText(texts.home.signedInAs('user@example.com'))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: texts.session.logout })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: texts.changeEmail.title })).toHaveAttribute('href', paths.changeEmail);
    expect(screen.queryByRole('link', { name: texts.home.adminLink })).not.toBeInTheDocument();
  });
});
