import { ApiResponse, type ApiResponseSchemaHost, type StandardSchemaConverter } from '@nestjs/swagger';
import type { z } from 'zod';
import { createSchema } from 'zod-openapi';

/** Version of the document built by `@nestjs/swagger`. */
const OPENAPI_VERSION = '3.0.0';

const isZodSchema = (schema: unknown): schema is z.ZodType =>
  (schema as { '~standard'?: { vendor?: string } } | undefined)?.['~standard']?.vendor === 'zod';

/** Documents the bodies, queries and params declared with Zod schemas. */
export const zodSchemaConverter: StandardSchemaConverter = (schema, { schemaType }) =>
  isZodSchema(schema) ? createSchema(schema, { io: schemaType, openapiVersion: OPENAPI_VERSION }) : undefined;

/** Documents a response described by a Zod schema. */
export function zodResponse(schema: z.ZodType, options: { status?: number; description?: string } = {}) {
  const { schema: openApiSchema, components } = createSchema(schema, { io: 'output', openapiVersion: OPENAPI_VERSION });
  // Schemas with an `id` become components, which a response decorator cannot register
  if (Object.keys(components).length > 0) {
    throw new Error('zodResponse does not support schemas registered as OpenAPI components');
  }
  return ApiResponse({
    status: options.status ?? 200,
    description: options.description ?? '',
    schema: openApiSchema as ApiResponseSchemaHost['schema'],
  });
}
