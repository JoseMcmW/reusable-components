import { describe, expect, it } from 'vitest';
import { oauthErrorMessage } from './oauth-errors';

describe('oauthErrorMessage', () => {
  it.each([
    [
      'google_link_requires_password',
      'Ya hay una cuenta con este email. Entrá con tu contraseña; si no la recordás, usá «recuperar contraseña».',
    ],
    ['google_rate_limited', 'Demasiados intentos con Google. Esperá unos minutos y volvé a probar.'],
  ])('explains %s', (code, message) => {
    expect(oauthErrorMessage(code)).toBe(message);
  });

  it('says nothing without an error, and nothing specific about an unknown one', () => {
    expect(oauthErrorMessage(null)).toBeUndefined();
    expect(oauthErrorMessage('toString')).toBe('No pudimos completar el inicio de sesión.');
  });
});
