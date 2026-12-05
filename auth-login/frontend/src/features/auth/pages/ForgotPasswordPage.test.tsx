import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '@/test/render-app';

async function request(address: string) {
  const app = renderApp('/forgot-password');
  await app.user.type(await screen.findByLabelText('Email'), address);
  await app.user.click(screen.getByRole('button', { name: 'Enviar enlace' }));
  return app;
}

describe('ForgotPasswordPage', () => {
  it('confirms without revealing whether the account exists', async () => {
    await request('user@example.com');

    expect(await screen.findByRole('status')).toHaveTextContent('Si hay una cuenta con ese email');
  });

  it('validates the email', async () => {
    await request('user@');

    expect(await screen.findByText('Ingresá un email válido.')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveFocus();
  });

  it('reports the rate limit', async () => {
    await request('limited@example.com');

    expect(await screen.findByRole('alert')).toHaveTextContent('Demasiados intentos.');
  });
});
