import { publicUserSchema, registerSchema, type RegisterInput } from '@auth-login/contract';
import { Body, Controller, Post } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { Public } from '../src/common/decorators/public.js';
import { zodResponse } from '../src/common/openapi/zod-openapi.js';
import { createApp } from './create-app.js';
import { Client } from './support/client.js';

/** Test-only endpoint that exercises the Zod integration as the real controllers will. */
@Public()
@Controller('probe')
class ProbeController {
  @Post()
  @zodResponse(z.object({ user: publicUserSchema }), { status: 201 })
  create(@Body({ schema: registerSchema }) input: RegisterInput) {
    return { received: input };
  }
}

describe('Zod contract integration', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    process.env.NODE_ENV = 'development';
    app = await createApp([ProbeController]);
  });

  afterAll(async () => {
    await app.close();
    process.env.NODE_ENV = 'test';
  });

  it('passes the parsed value of the contract schema to the handler', async () => {
    const response = await new Client(app).post('/api/probe', {
      email: '  User@Example.COM ',
      password: 'a'.repeat(12),
      role: 'admin',
    });

    expect(response.status).toBe(201);

    expect(response.body).toEqual({ received: { email: 'user@example.com', password: 'a'.repeat(12) } });
  });

  it('answers 400 VALIDATION_ERROR with one detail per field', async () => {
    const response = await new Client(app).post('/api/probe', { email: 'nope', password: 'short' });

    expect(response.status).toBe(400);

    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: expect.any(String),
        details: [
          { path: 'email', message: expect.any(String) },
          { path: 'password', message: expect.any(String) },
        ],
      },
    });
  });

  it.each([
    ['a missing body', undefined],
    ['an array body', '[]'],
  ])('rejects %s', async (_name, body) => {
    const client = new Client(app);
    const token = await client.csrfToken();
    const response = await request(app.getHttpServer())
      .post('/api/probe')
      .set({ 'Content-Type': 'application/json', 'X-CSRF-Token': token, Cookie: `csrf=${token}` })
      .send(body)
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('serves the Swagger UI in development', async () => {
    await request(app.getHttpServer()).get('/api/docs').expect(200);
  });

  it('documents the request body from the Zod schema', async () => {
    const { body } = await request(app.getHttpServer()).get('/api/docs-json').expect(200);
    const schema = body.paths['/api/probe'].post.requestBody.content['application/json'].schema;

    expect(schema.required).toEqual(['email', 'password']);
    expect(schema.properties.password).toMatchObject({ type: 'string', minLength: 12, maxLength: 128 });
    expect(schema.properties.email).toMatchObject({ type: 'string' });
  });

  it('documents PublicUser through the response helper', async () => {
    const { body } = await request(app.getHttpServer()).get('/api/docs-json').expect(200);
    const user = body.paths['/api/probe'].post.responses['201'].content['application/json'].schema.properties.user;

    expect(Object.keys(user.properties)).toEqual(['id', 'email', 'role', 'emailVerified', 'hasPassword']);
    expect(user.properties.role).toMatchObject({ type: 'string', enum: ['user', 'admin'] });
    expect(user.required).toEqual(['id', 'email', 'role', 'emailVerified', 'hasPassword']);
  });

  it('documents every endpoint of the contract with its statuses', async () => {
    const { body } = await request(app.getHttpServer()).get('/api/docs-json').expect(200);
    const documented = Object.fromEntries(
      Object.entries(body.paths as Record<string, Record<string, { responses: object }>>)
        .filter(([path]) => !path.startsWith('/api/probe'))
        .flatMap(([path, operations]) =>
          Object.entries(operations).map(([method, operation]) => [
            `${method.toUpperCase()} ${path}`,
            Object.keys(operation.responses).join(' '),
          ]),
        ),
    );

    expect(documented).toEqual({
      'GET /api/health': '200 503',
      'GET /api/auth/config': '200',
      'GET /api/auth/csrf': '200',
      'POST /api/auth/register': '202 400 403 429',
      'POST /api/auth/email/verify': '204 400 401 403 429',
      'POST /api/auth/email/resend': '202 400 403 429',
      'POST /api/auth/login': '200 400 401 403 429',
      'POST /api/auth/logout': '204 403',
      'GET /api/auth/me': '200 401',
      'GET /api/auth/google': '302',
      'GET /api/auth/google/callback': '302',
      'POST /api/auth/password/forgot': '202 400 403 429',
      'POST /api/auth/password/reset': '204 400 403 429',
      'POST /api/auth/email/change': '202 400 401 403 429',
      'POST /api/auth/email/change/confirm': '204 400 401 403 429',
      'GET /api/admin/ping': '200 401 403',
    });
    expect(Object.values(body.components.securitySchemes)).toEqual([{ type: 'apiKey', in: 'cookie', name: 'sid' }]);
  });
});
