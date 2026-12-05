/** What the login page shows for each `?error=` code of the contract. */
export const googleMessages = {
  google_failed: 'No pudimos iniciar sesión con Google. Intentá de nuevo.',
  google_email_not_verified:
    'Google no confirmó tu email. Verificalo en tu cuenta de Google o entrá con tu email y contraseña.',
  google_account_conflict: 'Ya hay otra cuenta de Google vinculada a este email.',
  google_disabled: 'El acceso con Google no está disponible.',
  google_link_requires_password:
    'Ya hay una cuenta con este email. Entrá con tu contraseña; si no la recordás, usá «recuperar contraseña».',
  google_rate_limited: 'Demasiados intentos con Google. Esperá unos minutos y volvé a probar.',
} as const;
