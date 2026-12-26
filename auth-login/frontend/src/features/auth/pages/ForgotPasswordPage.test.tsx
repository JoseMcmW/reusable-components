import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '@/test/render-app';
import { expectToast } from '@/test/toast';
import { texts } from '@/shared/content/texts';

async function request(address: string) {
  const app = renderApp('/forgot-password');
  await app.user.type(await screen.findByLabelText(texts.fields.email), address);
  await app.user.click(screen.getByRole('button', { name: texts.recovery.submit }));
  return app;
}

describe('ForgotPasswordPage', () => {
  it('confirms without revealing whether the account exists', async () => {
    await request('user@example.com');

    expect(await screen.findByRole('status')).toHaveTextContent(texts.recovery.success);
  });

  it('validates the email', async () => {
    await request('user@');

    expect(await screen.findByText(texts.validation.emailInvalid)).toBeInTheDocument();
    expect(screen.getByLabelText(texts.fields.email)).toHaveFocus();
  });

  it('reports the rate limit', async () => {
    await request('limited@example.com');

    await expectToast(texts.errors.RATE_LIMITED);
  });
});
