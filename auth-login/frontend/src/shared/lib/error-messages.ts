import { isApiError, type ApiErrorCode } from './api-error';

const messages: Record<ApiErrorCode, string> = {
  VALIDATION_ERROR: 'Revisá los datos ingresados.',
  INVALID_OR_EXPIRED_TOKEN: 'El enlace no es válido o ya venció.',
  UNAUTHENTICATED: 'Tu sesión venció. Volvé a iniciar sesión.',
  INVALID_CREDENTIALS: 'Email o contraseña incorrectos.',
  EMAIL_NOT_VERIFIED: 'Todavía no verificaste tu email.',
  CSRF_INVALID: 'No pudimos validar la solicitud. Recargá la página e intentá de nuevo.',
  FORBIDDEN: 'No tenés permiso para hacer esto.',
  NOT_FOUND: 'No encontramos lo que buscabas.',
  RATE_LIMITED: 'Demasiados intentos.',
  INTERNAL_ERROR: 'Ocurrió un error inesperado. Intentá de nuevo en unos minutos.',
  NETWORK_ERROR: 'No pudimos conectar con el servidor. Revisá tu conexión.',
};

function retryHint(seconds: number | undefined): string {
  if (seconds === undefined) return 'Esperá un momento e intentá de nuevo.';
  if (seconds < 60) return 'Intentá de nuevo en menos de un minuto.';
  const minutes = Math.ceil(seconds / 60);
  return `Intentá de nuevo en ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}.`;
}

/** User-facing text of any error. The messages sent by the server are never shown. */
export function errorMessage(error: unknown): string {
  if (!isApiError(error)) return messages.INTERNAL_ERROR;
  if (error.code === 'RATE_LIMITED') return `${messages.RATE_LIMITED} ${retryHint(error.retryAfterSeconds)}`;
  return messages[error.code];
}
