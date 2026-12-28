import type { ErrorCode, ErrorResponse } from '@auth-login/contract';
import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AppError, ERRORS } from './app-error.js';

const CODE_BY_STATUS: Partial<Record<number, ErrorCode>> = {
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  413: 'PAYLOAD_TOO_LARGE',
  415: 'UNSUPPORTED_MEDIA_TYPE',
  429: 'RATE_LIMITED',
};

/** Status of framework exceptions and of the errors raised by Express middleware. */
function statusOf(exception: unknown): number {
  if (exception instanceof HttpException) return exception.getStatus();
  const { status, expose } = (exception ?? {}) as { status?: unknown; expose?: unknown };
  return typeof status === 'number' && expose === true ? status : 500;
}

function toAppError(exception: unknown): AppError {
  if (exception instanceof AppError) return exception;
  const status = statusOf(exception);
  if (status >= 400 && status < 500) return new AppError(CODE_BY_STATUS[status] ?? 'VALIDATION_ERROR');
  return new AppError('INTERNAL_ERROR');
}

/** Turns every exception into the error format of the contract. Internal details are only logged. */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const error = toAppError(exception);

    if (error.code === 'INTERNAL_ERROR') {
      // The path only: query strings and bodies may carry tokens or passwords
      const { method, path } = http.getRequest<Request>();
      this.logger.error(`${method} ${path} failed`, exception instanceof Error ? exception.stack : String(exception));
    }
    if (response.headersSent) {
      response.end();
      return;
    }

    const body: ErrorResponse = {
      error: { code: error.code, message: error.message, ...(error.details && { details: error.details }) },
    };
    response.status(ERRORS[error.code].status).json(body);
  }
}
