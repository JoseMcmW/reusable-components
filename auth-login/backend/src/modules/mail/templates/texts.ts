/**
 * Every text of the account emails. Edit this file to change the tone or to translate them.
 * The E2E suite reads the subjects from here, so keep it free of imports.
 */
export const mailTexts = {
  verification: {
    subject: 'Verificá tu email',
    intro: 'Para activar tu cuenta, confirmá tu dirección de email.',
    action: 'Verificar email',
    outro: 'Si no creaste esta cuenta, ignorá este mensaje.',
  },
  passwordReset: {
    subject: 'Restablecé tu contraseña',
    intro: 'Recibimos un pedido para restablecer la contraseña de tu cuenta.',
    action: 'Elegir una contraseña nueva',
    outro: 'El enlace vence pronto y se usa una sola vez. Si no lo pediste, ignorá este mensaje.',
  },
  alreadyRegistered: {
    subject: 'Ya tenés una cuenta',
    intro: (recoveryUrl: string) =>
      `Alguien intentó registrarse con tu email, pero ya tenés una cuenta. Si olvidaste la contraseña, recuperala en ${recoveryUrl}`,
    action: 'Iniciar sesión',
    outro: 'Tu cuenta no cambió. Si no fuiste vos, ignorá este mensaje.',
  },
} as const;
