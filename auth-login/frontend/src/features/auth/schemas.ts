import { passwordSchema, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@auth-login/contract';
import { texts } from '@/shared/content/texts';

// The schemas of the contract are the only validation rules; here they only get the texts of the interface.
export {
  changeEmailSchema,
  confirmEmailChangeSchema,
  emailOnlySchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '@auth-login/contract';

export const passwordHint = texts.validation.passwordHint(PASSWORD_MIN_LENGTH);

/** Tells, while it is typed, whether a new password already satisfies the rule of the contract. */
export const meetsPasswordRule = (value: string) => passwordSchema.safeParse(value).success;

/** Used when the server rejects a field that the client considered valid. */
export const invalidFieldMessages = {
  email: texts.validation.emailInvalid,
  newEmail: texts.validation.emailInvalid,
  password: texts.validation.passwordLength(PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH),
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

  if (field === 'email' || field === 'newEmail') {
    if (isEmpty) return texts.validation.emailRequired;
    return issue.code === 'too_big' ? texts.validation.emailTooLong : invalidFieldMessages.email;
  }
  if (field === 'password') {
    if (issue.input === '') return texts.validation.passwordRequired;
    if (issue.code === 'too_small') return texts.validation.passwordTooShort(PASSWORD_MIN_LENGTH);
    if (issue.code === 'too_big') return texts.validation.passwordTooLong(PASSWORD_MAX_LENGTH);
  }
  return undefined;
}
