const messages: Record<string, string> = {
  google_failed: 'No pudimos iniciar sesión con Google. Intentá de nuevo.',
  google_email_not_verified:
    'Google no confirmó tu email. Verificalo en tu cuenta de Google o entrá con tu email y contraseña.',
  google_account_conflict: 'Ya hay otra cuenta de Google vinculada a este email.',
  google_disabled: 'El acceso con Google no está disponible.',
};

/** Message for the ?error= code of the OAuth callback. The code itself is never displayed. */
export function oauthErrorMessage(code: string | null): string | undefined {
  if (code === null) return undefined;
  return Object.hasOwn(messages, code) ? messages[code] : 'No pudimos completar el inicio de sesión.';
}
