import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@auth-login/contract';

// The schemas of the contract are the only validation rules; here they only get Spanish texts.
export { emailOnlySchema, loginSchema, registerSchema, resetPasswordSchema, verifyEmailSchema } from '@auth-login/contract';

export const passwordHint = `Mínimo ${PASSWORD_MIN_LENGTH} caracteres.`;

/** Used when the server rejects a field that the client considered valid. */
export const invalidFieldMessages = {
  email: 'Ingresá un email válido.',
  password: `La contraseña debe tener entre ${PASSWORD_MIN_LENGTH} y ${PASSWORD_MAX_LENGTH} caracteres.`,
} as const;

interface Issue {
  code?: string;
  path?: PropertyKey[];
  input?: unknown;
  minimum?: unknown;
}

/** Zod error map applied by the form resolvers. */
export function validationMessage(issue: Issue): string | undefined {
  const field = issue.path?.at(-1);
  const isEmpty = typeof issue.input === 'string' && issue.input.trim() === '';

  if (field === 'email') {
    if (isEmpty) return 'Ingresá tu email.';
    return issue.code === 'too_big' ? 'El email es demasiado largo.' : invalidFieldMessages.email;
  }
  if (field === 'password') {
    if (issue.input === '') return 'Ingresá tu contraseña.';
    if (issue.code === 'too_small') return `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`;
    if (issue.code === 'too_big') return `La contraseña no puede superar los ${PASSWORD_MAX_LENGTH} caracteres.`;
  }
  return undefined;
}
