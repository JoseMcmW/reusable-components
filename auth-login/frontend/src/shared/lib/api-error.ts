import { errorResponseSchema, type ErrorCode, type ErrorDetail } from '@auth-login/contract';
import { isAxiosError } from 'axios';

/** Codes of the contract plus the case in which the server never answered. */
export type ApiErrorCode = ErrorCode | 'NETWORK_ERROR';

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly details: ErrorDetail[];
  readonly retryAfterSeconds?: number;

  constructor(
    code: ApiErrorCode,
    options: { details?: ErrorDetail[]; retryAfterSeconds?: number; cause?: unknown } = {},
  ) {
    super(code, { cause: options.cause });
    this.name = 'ApiError';
    this.code = code;
    this.details = options.details ?? [];
    this.retryAfterSeconds = options.retryAfterSeconds;
  }
}

export function isApiError(error: unknown, code?: ApiErrorCode): error is ApiError {
  return error instanceof ApiError && (code === undefined || error.code === code);
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (!isAxiosError(error)) return new ApiError('INTERNAL_ERROR', { cause: error });

  const { response } = error;
  if (!response) return new ApiError('NETWORK_ERROR', { cause: error });

  const retryAfter = Number(response.headers['retry-after']);
  const retryAfterSeconds = retryAfter > 0 ? retryAfter : undefined;
  const body = errorResponseSchema.safeParse(response.data);

  if (body.success) {
    const { code, details } = body.data.error;
    return new ApiError(code, { details, retryAfterSeconds, cause: error });
  }

  // Answers that did not come from the API, such as those of a proxy
  const code = response.status === 429 ? 'RATE_LIMITED' : 'INTERNAL_ERROR';
  return new ApiError(code, { retryAfterSeconds, cause: error });
}
