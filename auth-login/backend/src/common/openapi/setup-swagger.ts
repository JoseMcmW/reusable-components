import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { zodSchemaConverter } from './zod-openapi.js';

export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder().setTitle('auth-login API').setVersion('1').build();
  SwaggerModule.setup('api/docs', app, () =>
    SwaggerModule.createDocument(app, config, { standardSchemaConverter: zodSchemaConverter }),
  );
}
