/**
 * Every visible text of the interface. Edit this file to change the tone or to translate the app.
 * The tests (unit and E2E) read it too, so keep it free of imports.
 */
export const texts = {
  /** Value of <html lang>. */
  lang: 'es',
  common: {
    loading: 'Cargando…',
    retry: 'Reintentar',
    closeNotice: 'Cerrar aviso',
    /** Name of the region where general errors appear, for screen readers. */
    notices: 'Avisos',
    sending: 'Enviando…',
  },
  theme: {
    /** Name of the button: the action it does, not the current theme. */
    light: 'Cambiar a tema claro',
    dark: 'Cambiar a tema oscuro',
  },
  fields: {
    email: 'Email',
    emailPlaceholder: 'vos@ejemplo.com',
    password: 'Contraseña',
    newPassword: 'Contraseña nueva',
    showPassword: 'Mostrar contraseña',
    hidePassword: 'Ocultar contraseña',
  },
  validation: {
    emailRequired: 'Ingresá tu email.',
    emailTooLong: 'El email es demasiado largo.',
    emailInvalid: 'Ingresá un email válido.',
    passwordRequired: 'Ingresá tu contraseña.',
    passwordHint: (min: number) => `Mínimo ${min} caracteres.`,
    passwordLength: (min: number, max: number) => `La contraseña debe tener entre ${min} y ${max} caracteres.`,
    passwordTooShort: (min: number) => `La contraseña debe tener al menos ${min} caracteres.`,
    passwordTooLong: (max: number) => `La contraseña no puede superar los ${max} caracteres.`,
  },
  /** One text for each error code of the API, plus the case in which it never answered. */
  errors: {
    VALIDATION_ERROR: 'Revisá los datos ingresados.',
    INVALID_OR_EXPIRED_TOKEN: 'El enlace no es válido o ya venció.',
    UNAUTHENTICATED: 'Tu sesión venció. Volvé a iniciar sesión.',
    INVALID_CREDENTIALS: 'Email o contraseña incorrectos.',
    EMAIL_NOT_VERIFIED: 'Todavía no verificaste tu email.',
    CSRF_INVALID: 'No pudimos validar la solicitud. Recargá la página e intentá de nuevo.',
    FORBIDDEN: 'No tenés permiso para hacer esto.',
    NOT_FOUND: 'No encontramos lo que buscabas.',
    PAYLOAD_TOO_LARGE: 'Los datos son demasiado grandes.',
    UNSUPPORTED_MEDIA_TYPE: 'No pudimos leer los datos enviados. Recargá la página e intentá de nuevo.',
    RATE_LIMITED: 'Demasiados intentos.',
    INTERNAL_ERROR: 'Ocurrió un error inesperado. Intentá de nuevo en unos minutos.',
    NETWORK_ERROR: 'No pudimos conectar con el servidor. Revisá tu conexión.',
  },
  retryHint: {
    unknown: 'Esperá un momento e intentá de nuevo.',
    underAMinute: 'Intentá de nuevo en menos de un minuto.',
    minutes: (count: number) => `Intentá de nuevo en ${count} ${count === 1 ? 'minuto' : 'minutos'}.`,
  },
  links: {
    signIn: 'Iniciar sesión',
    backToLogin: 'Volver a iniciar sesión',
    backHome: 'Volver al inicio',
    goHome: 'Ir al inicio',
  },
  session: {
    checking: 'Comprobando tu sesión…',
    logout: 'Salir',
    loggingOut: 'Saliendo…',
  },
  login: {
    title: 'Iniciar sesión',
    description: 'Entrá con tu cuenta.',
    submit: 'Entrar',
    submitting: 'Entrando…',
    forgotPassword: '¿Olvidaste tu contraseña?',
    createAccount: 'Crear cuenta',
  },
  google: {
    button: 'Continuar con Google',
    separator: 'o con tu email',
    unknownError: 'No pudimos completar el inicio de sesión.',
    /** One text for each ?error= code of the OAuth callback. */
    errors: {
      google_failed: 'No pudimos iniciar sesión con Google. Intentá de nuevo.',
      google_email_not_verified:
        'Google no confirmó tu email. Verificalo en tu cuenta de Google o entrá con tu email y contraseña.',
      google_account_conflict: 'Ya hay otra cuenta de Google vinculada a este email.',
      google_disabled: 'El acceso con Google no está disponible.',
      google_link_requires_password:
        'Ya hay una cuenta con este email. Entrá con tu contraseña; si no la recordás, usá «recuperar contraseña».',
      google_rate_limited: 'Demasiados intentos con Google. Esperá unos minutos y volvé a probar.',
    },
  },
  register: {
    title: 'Crear cuenta',
    description: 'Registrate con tu email.',
    submit: 'Crear cuenta',
    submitting: 'Creando cuenta…',
    haveAccount: 'Ya tengo cuenta',
    sentTitle: 'Revisá tu email',
    sent: (email: string) => `Te enviamos un mensaje a ${email} con los pasos para continuar.`,
  },
  verification: {
    title: 'Verificar email',
    passwordHint: 'La que elegiste al crear la cuenta.',
    submit: 'Verificar email',
    submitting: 'Verificando…',
    success: 'Tu email quedó verificado. Ya podés iniciar sesión.',
    wrongPassword: 'La contraseña no coincide con la de esta cuenta.',
    wrongPasswordHelp: 'Si no la reconocés, redefinila: al guardar la nueva, tu email también queda verificado.',
    recoverPassword: 'Recuperar contraseña',
    invalidLink: 'El enlace no es válido o ya venció. Pedí uno nuevo.',
    requestLink: 'Reenviar enlace',
    resendButton: 'Reenviar enlace de verificación',
    resendSuccess: 'Si el email corresponde a una cuenta sin verificar, te enviamos un enlace nuevo.',
  },
  recovery: {
    title: 'Recuperar contraseña',
    description: 'Te enviamos un enlace para elegir una nueva.',
    submit: 'Enviar enlace',
    success: 'Si hay una cuenta con ese email, te enviamos un enlace para restablecer la contraseña.',
  },
  reset: {
    title: 'Nueva contraseña',
    description: 'Elegí la contraseña con la que vas a entrar.',
    submit: 'Guardar contraseña',
    submitting: 'Guardando…',
    invalidLink: 'El enlace no es válido o ya venció.',
    requestNewLink: 'Pedir un enlace nuevo',
    doneTitle: 'Contraseña actualizada',
    done: 'Cerramos tus sesiones activas. Entrá con la contraseña nueva.',
  },
  changeEmail: {
    title: 'Cambiar email',
    description: (email: string) => `Tu email actual es ${email}.`,
    newEmail: 'Email nuevo',
    passwordHint: 'La pedimos para confirmar que sos vos.',
    submit: 'Enviar enlace de confirmación',
    // Generic on purpose: it cannot tell whether the address has an account, and the lifetime is configured in the server
    sent: 'Si el email se puede usar y no es el actual, te enviamos un enlace. El cambio vale cuando lo confirmes.',
    wrongPassword: 'La contraseña no es correcta.',
    noPassword: 'Tu cuenta no tiene contraseña (entrás con Google). Para cambiar el email, primero creá una. Al crearla se cierra la sesión: volvé a entrar y abrí esta pantalla de nuevo.',
    createPassword: 'Crear una contraseña',
  },
  confirmEmailChange: {
    title: 'Confirmar email nuevo',
    description: 'Al confirmar, la cuenta pasa a usar esta dirección y se cierran las demás sesiones.',
    passwordHint: 'La de la cuenta que pidió el cambio.',
    wrongPasswordHelp: 'Si no la recordás, recuperala con tu email actual y después pedí el cambio de nuevo.',
    submit: 'Confirmar email nuevo',
    submitting: 'Confirmando…',
    successTitle: 'Email actualizado',
    success: 'Desde ahora entrás con tu email nuevo.',
    invalidLink: 'El enlace no es válido o ya venció. Pedí otro desde tu cuenta.',
  },
  forbidden: {
    title: 'No tenés acceso',
    description: 'Tu cuenta no tiene permiso para ver esta página.',
  },
  notFound: {
    title: 'Página no encontrada',
    description: 'La dirección no existe o cambió.',
  },
  crash: {
    title: 'Algo salió mal',
    description: 'No pudimos mostrar esta página.',
    reload: 'Recargar',
  },
  /** Example home page: replace it together with features/home. */
  home: {
    title: 'Tu cuenta',
    signedInAs: (email: string) => `Sesión iniciada como ${email}`,
    empty: 'Todavía no hay contenido acá.',
    adminLink: 'Panel de administración',
  },
  /** Example page for the admin role. */
  admin: {
    title: 'Administración',
    description: 'Página visible solo para administradores.',
    checking: 'Comprobando permisos…',
    confirmed: 'La API confirmó tu acceso de administrador.',
  },
} as const;
