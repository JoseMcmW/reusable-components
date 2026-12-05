import { screen } from '@testing-library/react';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { apiError } from '@/mocks/handlers';
import { renderApp } from '@/test/render-app';
import { recordRequests, server } from '@/test/server';

async function submit(address: string, password: string) {
  const app = renderApp('/register');
  await app.user.type(await screen.findByLabelText('Email'), address);
  await app.user.type(screen.getByLabelText('Contraseña'), password);
  await app.user.click(screen.getByRole('button', { name: 'Crear cuenta' }));
  return app;
}

describe('RegisterPage', () => {
  it('creates the account and asks to check the email', async () => {
    const requests = recordRequests();

    await submit('new@example.com', 'a'.repeat(12));

    expect(await screen.findByRole('heading', { name: 'Revisá tu email' })).toBeInTheDocument();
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

    expect(await screen.findByText('La contraseña debe tener al menos 12 caracteres.')).toBeInTheDocument();
    expect(screen.getByLabelText('Contraseña')).toHaveFocus();
    expect(requests.filter(({ call }) => call.startsWith('POST'))).toEqual([]);
  });

  it('rejects an invalid email and a too long password', async () => {
    await submit('not-an-email', 'a'.repeat(129));

    expect(await screen.findByText('Ingresá un email válido.')).toBeInTheDocument();
    expect(screen.getByText('La contraseña no puede superar los 128 caracteres.')).toBeInTheDocument();
  });

  it('keeps the form when the server fails', async () => {
    server.use(http.post('*/api/auth/register', () => apiError('INTERNAL_ERROR')));

    await submit('new@example.com', 'a'.repeat(12));

    expect(await screen.findByRole('alert')).toHaveTextContent('Ocurrió un error inesperado.');
    expect(screen.getByLabelText('Email')).toHaveValue('new@example.com');
  });
});
