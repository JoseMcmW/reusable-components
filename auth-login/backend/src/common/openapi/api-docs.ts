import { type ErrorCode, errorResponseSchema } from '@auth-login/contract';
import { applyDecorators } from '@nestjs/common';
import { ApiHeader } from '@nestjs/swagger';
import { ERRORS } from '../errors/app-error.js';
import { zodResponse } from './zod-openapi.js';

/** Documents the error codes an endpoint can answer, grouped by status. */
export function apiErrors(...codes: ErrorCode[]) {
  const statuses = [...new Set(codes.map((code) => ERRORS[code].status))];
  return applyDecorators(
    ...statuses.map((status) =>
      zodResponse(errorResponseSchema, {
        status,
        description: codes.filter((code) => ERRORS[code].status === status).join(', '),
      }),
    ),
  );
}

/** Documents the header required by state changing endpoints (value from `GET /api/auth/csrf`). */
export const ApiCsrf = () => ApiHeader({ name: 'X-CSRF-Token', required: true });
