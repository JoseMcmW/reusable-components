import { StandardSchemaValidationPipe } from '@nestjs/common';
import { AppError } from './app-error.js';

type Issues = Parameters<NonNullable<NonNullable<ConstructorParameters<typeof StandardSchemaValidationPipe>[0]>['exceptionFactory']>>[0];

const toPath = (path: Issues[number]['path']) =>
  (path ?? []).map((segment) => String(typeof segment === 'object' ? segment.key : segment)).join('.');

/** Validates every parameter that declares a `schema`, e.g. `@Body({ schema })`. */
export const createValidationPipe = () =>
  new StandardSchemaValidationPipe({
    exceptionFactory: (issues) =>
      new AppError(
        'VALIDATION_ERROR',
        issues.map((issue) => ({ path: toPath(issue.path), message: issue.message })),
      ),
  });
