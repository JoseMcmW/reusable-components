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
  passwordChanged: {
    subject: 'Cambió la contraseña de tu cuenta',
    intro: 'La contraseña de tu cuenta cambió y se cerraron todas las sesiones abiertas.',
    action: 'Elegir otra contraseña',
    outro: 'Si fuiste vos, no hace falta que hagas nada. Si no, elegí otra contraseña y revisá quién puede entrar a tu correo.',
  },
  googleLinked: {
    subject: 'Ya podés entrar con Google',
    intro: 'Vinculamos tu cuenta de Google. Tu contraseña, si tenés una, sigue funcionando.',
    action: 'Iniciar sesión',
    outro: 'Si no fuiste vos, alguien puede tener acceso a tu cuenta de Google: revisala cuanto antes.',
  },
  googleClaimed: {
    subject: 'Ya podés entrar con Google',
    intro:
      'Vinculamos tu cuenta de Google. Nadie había verificado este email, así que anulamos la contraseña anterior y cerramos las sesiones abiertas.',
    action: 'Elegir una contraseña',
    outro: 'Podés seguir entrando solo con Google. Si no fuiste vos, revisá tu cuenta de Google cuanto antes.',
  },
} as const;
