import { act, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { mockUser } from '@/mocks/handlers';
import { findSignedInAs } from '@/test/pages';
import { renderApp } from '@/test/render-app';
import { api, recordRequests, server } from '@/test/server';
import { texts } from '@/shared/content/texts';

const copy = texts.confirmEmailChange;
const confirmButton = () => screen.findByRole('button', { name: copy.submit });

describe('ConfirmEmailChangePage', () => {
  it('sends the token only with the button, never by opening the link', async () => {
    const requests = recordRequests();
    const { user } = renderApp('/confirm-email-change?token=valid-token');
    const button = await confirmButton();
    expect(requests.filter(({ call }) => call.startsWith('POST'))).toEqual([]);

    await user.click(button);

    expect(await screen.findByText(copy.success)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: copy.successTitle })).toBeInTheDocument();
    const posts = requests.filter(({ call }) => call === 'POST /api/auth/email/change/confirm');
    expect(posts.map(({ body }) => body)).toEqual([{ token: 'valid-token' }]);
  });

  it('works with a session in the browser: home shows the new address at once', async () => {
    api.user = mockUser('user@example.com');
    server.use(
      http.post('*/api/auth/email/change/confirm', () => {
        api.user = mockUser('new@example.com');
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user, router } = renderApp('/');
    await findSignedInAs('user@example.com');
    await act(() => router.navigate('/confirm-email-change?token=valid-token'));

    await user.click(await confirmButton());
    await user.click(await screen.findByRole('link', { name: texts.links.goHome }));

    expect(await findSignedInAs('new@example.com')).toBeInTheDocument();
  });

  it('removes the token from the address without adding a history entry', async () => {
    const { location, router } = renderApp('/confirm-email-change?token=valid-token');

    await confirmButton();

    await waitFor(() => expect(location()).toBe('/confirm-email-change'));
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('reports an expired or used link with an alert that takes the focus', async () => {
    const { user } = renderApp('/confirm-email-change?token=used-token');

    await user.click(await confirmButton());

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(copy.invalidLink);
    await waitFor(() => expect(alert).toHaveFocus());
    expect(screen.queryByRole('button', { name: copy.submit })).not.toBeInTheDocument();
    expect(screen.queryByText(copy.description)).not.toBeInTheDocument();
  });

  it('rejects an address without token', async () => {
    renderApp('/confirm-email-change');

    expect(await screen.findByRole('alert')).toHaveTextContent(copy.invalidLink);
    expect(screen.queryByRole('button', { name: copy.submit })).not.toBeInTheDocument();
  });
});
