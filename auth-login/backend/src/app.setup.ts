import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { ErrorFilter } from './common/errors/error.filter.js';
import { createValidationPipe } from './common/errors/validation.js';
import { setupSwagger } from './common/openapi/setup-swagger.js';
import { useSecurityHeaders } from './common/security/security-headers.js';
import type { Env } from './config/env.schema.js';

/** HTTP setup shared by the server and the API tests. */
export function configureApp(app: NestExpressApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  app.setGlobalPrefix('api');
  app.set('trust proxy', config.get('TRUST_PROXY', { infer: true }));
  app.disable('x-powered-by');
  useSecurityHeaders(app, config.get('NODE_ENV', { infer: true }));
  app.use(cookieParser());
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new ErrorFilter());
  if (config.get('NODE_ENV', { infer: true }) === 'development') setupSwagger(app);
}
