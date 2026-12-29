/**
 * Every text of the account emails. Edit this file to change the tone or to translate them.
 * The E2E suite reads the subjects from here, so keep it free of imports.
 */
export const mailTexts = {
  /** Around the content of every message. */
  common: {
    /** Name of the application. rename.mjs sets it, like the `title` of the brand of the frontend. */
    brand: 'Acceso',
    fallback: 'Si el botón no funciona, copiá y pegá este enlace en tu navegador:',
  },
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
    intro: 'Alguien intentó registrarse con tu email, pero ya tenés una cuenta.',
    action: 'Iniciar sesión',
    recovery: 'Olvidé mi contraseña',
    outro: 'Tu cuenta no cambió. Si no fuiste vos, ignorá este mensaje.',
  },
  emailChange: {
    subject: 'Confirmá tu email nuevo',
    intro: 'Alguien pidió usar este email en una cuenta. El cambio vale recién cuando abras el enlace y lo confirmes con la contraseña de esa cuenta.',
    action: 'Confirmar el email nuevo',
    outro: 'El enlace vence pronto y se usa una sola vez. Si no lo pediste, ignorá este mensaje: no cambiará nada.',
  },
  emailChanged: {
    subject: 'Cambió el email de tu cuenta',
    intro: (newEmail: string) =>
      `El email de tu cuenta ahora es ${newEmail}. En esta dirección no vas a recibir más mensajes de la cuenta.`,
    action: 'Iniciar sesión',
    outro: 'Si no fuiste vos, alguien con acceso a tu cuenta lo cambió: avisá cuanto antes a quien administra la aplicación.',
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
