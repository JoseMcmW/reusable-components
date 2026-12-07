import { isApiError, type ApiErrorCode } from './api-error';
import { texts } from '../content/texts';

const messages: Record<ApiErrorCode, string> = texts.errors;

function retryHint(seconds: number | undefined): string {
  if (seconds === undefined) return texts.retryHint.unknown;
  if (seconds < 60) return texts.retryHint.underAMinute;
  return texts.retryHint.minutes(Math.ceil(seconds / 60));
}

/** User-facing text of any error. The messages sent by the server are never shown. */
export function errorMessage(error: unknown): string {
  if (!isApiError(error)) return messages.INTERNAL_ERROR;
  if (error.code === 'RATE_LIMITED') return `${messages.RATE_LIMITED} ${retryHint(error.retryAfterSeconds)}`;
  return messages[error.code];
}
