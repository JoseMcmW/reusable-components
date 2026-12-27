import { screen } from '@testing-library/react';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { apiError } from '@/mocks/handlers';
import { renderApp } from '@/test/render-app';
import { expectToast } from '@/test/toast';
import { recordRequests, server } from '@/test/server';
import { texts } from '@/shared/content/texts';
import { passwordHint } from '../schemas';

async function submit(address: string, password: string) {
  const app = renderApp('/register');
  await app.user.type(await screen.findByLabelText(texts.fields.email), address);
  await app.user.type(screen.getByLabelText(texts.fields.password), password);
  await app.user.click(screen.getByRole('button', { name: texts.register.submit }));
  return app;
}

describe('RegisterPage', () => {
  it('creates the account and asks to check the email', async () => {
    const requests = recordRequests();

    await submit('new@example.com', 'a'.repeat(12));

    expect(await screen.findByRole('heading', { name: texts.register.sentTitle })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('new@example.com');
    expect(screen.getByRole('status')).toHaveFocus();
    expect(requests.find(({ call }) => call === 'POST /api/auth/register')?.body).toEqual({
      email: 'new@example.com',
      password: 'a'.repeat(12),
    });
  });

  it('applies the password policy of the contract', async () => {
    const requests = recordRequests();

    await submit('new@example.com', 'a'.repeat(11));

    expect(await screen.findByText(texts.validation.passwordTooShort(12))).toBeInTheDocument();
    expect(screen.getByLabelText(texts.fields.password)).toHaveFocus();
    expect(requests.filter(({ call }) => call.startsWith('POST'))).toEqual([]);
  });

  it('rejects an invalid email and a too long password', async () => {
    await submit('not-an-email', 'a'.repeat(129));

    expect(await screen.findByText(texts.validation.emailInvalid)).toBeInTheDocument();
    expect(screen.getByText(texts.validation.passwordTooLong(128))).toBeInTheDocument();
  });

  it('keeps the form when the server fails', async () => {
    server.use(http.post('*/api/auth/register', () => apiError('INTERNAL_ERROR')));

    await submit('new@example.com', 'a'.repeat(12));

    await expectToast(texts.errors.INTERNAL_ERROR);
    expect(screen.getByLabelText(texts.fields.email)).toHaveValue('new@example.com');
  });

  it('marks the password requirement as met while it is typed', async () => {
    const { user } = renderApp('/register');
    const password = await screen.findByLabelText(texts.fields.password);
    const requirement = screen.getByText(passwordHint);

    await user.type(password, 'too-short');
    expect(requirement).toHaveAttribute('data-met', 'false');
    await user.type(password, '-and-now-long');
    expect(requirement).toHaveAttribute('data-met', 'true');
  });
});
