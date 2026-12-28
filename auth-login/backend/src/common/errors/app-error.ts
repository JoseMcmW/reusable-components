import type { ErrorCode, ErrorDetail } from '@auth-login/contract';

/** HTTP status and default message of every error code in the contract. */
export const ERRORS: Record<ErrorCode, { status: number; message: string }> = {
  VALIDATION_ERROR: { status: 400, message: 'The request is not valid' },
  INVALID_OR_EXPIRED_TOKEN: { status: 400, message: 'The token is invalid or has expired' },
  UNAUTHENTICATED: { status: 401, message: 'Authentication is required' },
  INVALID_CREDENTIALS: { status: 401, message: 'Invalid email or password' },
  EMAIL_NOT_VERIFIED: { status: 403, message: 'The email address has not been verified' },
  CSRF_INVALID: { status: 403, message: 'Invalid CSRF token' },
  FORBIDDEN: { status: 403, message: 'You do not have access to this resource' },
  NOT_FOUND: { status: 404, message: 'Resource not found' },
  PAYLOAD_TOO_LARGE: { status: 413, message: 'The request body is too large' },
  UNSUPPORTED_MEDIA_TYPE: { status: 415, message: 'The format of the request body is not supported' },
  RATE_LIMITED: { status: 429, message: 'Too many requests, try again later' },
  INTERNAL_ERROR: { status: 500, message: 'Unexpected error' },
};

/** Error raised on purpose by the application; the global filter turns it into the response. */
export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly details?: ErrorDetail[],
  ) {
    super(ERRORS[code].message);
    this.name = 'AppError';
  }
}
