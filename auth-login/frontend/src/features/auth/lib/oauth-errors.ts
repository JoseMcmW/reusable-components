import { texts } from '@/shared/content/texts';

const messages: Record<string, string> = texts.google.errors;

/** Message for the ?error= code of the OAuth callback. The code itself is never displayed. */
export function oauthErrorMessage(code: string | null): string | undefined {
  if (code === null) return undefined;
  return Object.hasOwn(messages, code) ? messages[code] : texts.google.unknownError;
}
