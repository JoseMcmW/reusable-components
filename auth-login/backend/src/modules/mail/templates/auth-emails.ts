import type { MailMessage } from '../application/mail.port.js';

/** Copy of the account emails: edit it here when reusing the component. */
type Content = Omit<MailMessage, 'to'>;

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

function layout(subject: string, intro: string, action: { label: string; url: string }, outro: string): Content {
  return {
    subject,
    text: `${intro}\n\n${action.label}: ${action.url}\n\n${outro}\n`,
    html: [
      `<p>${escapeHtml(intro)}</p>`,
      `<p><a href="${escapeHtml(action.url)}">${escapeHtml(action.label)}</a></p>`,
      `<p>${escapeHtml(outro)}</p>`,
    ].join(''),
  };
}

export const verificationEmail = (url: string): Content =>
  layout(
    'Verificá tu email',
    'Para activar tu cuenta, confirmá tu dirección de email.',
    { label: 'Verificar email', url },
    'Si no creaste esta cuenta, ignorá este mensaje.',
  );

export const passwordResetEmail = (url: string): Content =>
  layout(
    'Restablecé tu contraseña',
    'Recibimos un pedido para restablecer la contraseña de tu cuenta.',
    { label: 'Elegir una contraseña nueva', url },
    'El enlace vence pronto y se usa una sola vez. Si no lo pediste, ignorá este mensaje.',
  );

export const alreadyRegisteredEmail = (loginUrl: string, recoveryUrl: string): Content =>
  layout(
    'Ya tenés una cuenta',
    `Alguien intentó registrarse con tu email, pero ya tenés una cuenta. Si olvidaste la contraseña, recuperala en ${recoveryUrl}`,
    { label: 'Iniciar sesión', url: loginUrl },
    'Tu cuenta no cambió. Si no fuiste vos, ignorá este mensaje.',
  );
