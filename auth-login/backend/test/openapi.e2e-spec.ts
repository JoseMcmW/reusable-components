import { publicUserSchema, registerSchema, type RegisterInput } from '@auth-login/contract';
import { Body, Controller, Post } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { zodResponse } from '../src/common/openapi/zod-openapi.js';
import { createApp } from './create-app.js';

/** Test-only endpoint that exercises the Zod integration as the real controllers will. */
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
    const response = await request(app.getHttpServer())
      .post('/api/probe')
      .send({ email: '  User@Example.COM ', password: 'a'.repeat(12), role: 'admin' })
      .expect(201);

    expect(response.body).toEqual({ received: { email: 'user@example.com', password: 'a'.repeat(12) } });
  });

  it('answers 400 VALIDATION_ERROR with one detail per field', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/probe')
      .send({ email: 'nope', password: 'short' })
      .expect(400);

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
    const call = request(app.getHttpServer()).post('/api/probe').set('Content-Type', 'application/json');
    const response = await call.send(body).expect(400);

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
});
