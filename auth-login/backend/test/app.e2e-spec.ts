import { errorResponseSchema } from '@auth-login/contract';
import { Body, Controller, ForbiddenException, Get, Post, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { Public } from '../src/common/decorators/public.js';
import type { Env } from '../src/config/env.schema.js';
import { createApp } from './create-app.js';

@Public()
@Controller('probe')
class FailingController {
  @Get('crash')
  crash(): never {
    throw new Error('connection string postgresql://secret');
  }

  @Get('unavailable')
  unavailable(): never {
    throw new ServiceUnavailableException('internal detail');
  }

  @Get('forbidden')
  forbidden(): never {
    throw new ForbiddenException('internal detail');
  }

  @Post('echo')
  echo(@Body() body: unknown) {
    return body;
  }
}

describe('API core', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createApp([FailingController]);
  });

  afterAll(async () => {
    await app.close();
  });

  const server = () => request(app.getHttpServer());

  it('GET /api/health answers 200', async () => {
    await server().get('/api/health').expect(200, { status: 'ok' });
  });

  it('exposes the converted configuration', () => {
    const config = app.get<ConfigService<Env, true>>(ConfigService);

    expect(config.get('COOKIE_SECURE', { infer: true })).toBe(false);
    expect(config.get('PORT', { infer: true })).toBeTypeOf('number');
    expect(config.get('TRUST_PROXY', { infer: true })).toBe(false);
  });

  it.each([
    ['an unknown route', '/api/missing', 404, 'NOT_FOUND'],
    ['a framework exception', '/api/probe/forbidden', 403, 'FORBIDDEN'],
    ['an unexpected error', '/api/probe/crash', 500, 'INTERNAL_ERROR'],
    ['a server exception', '/api/probe/unavailable', 500, 'INTERNAL_ERROR'],
  ])('formats %s as in the contract', async (_name, path, status, code) => {
    const response = await server().get(path).expect(status);

    expect(errorResponseSchema.parse(response.body).error.code).toBe(code);
    expect(response.body.error).not.toHaveProperty('details');
    expect(response.text).not.toMatch(/secret|internal detail|stack/);
  });

  it.each([
    ['malformed JSON', '{"email":'],
    ['a body that is too large', JSON.stringify({ value: 'a'.repeat(200_000) })],
  ])('rejects %s with 400 VALIDATION_ERROR', async (_name, body) => {
    const response = await server()
      .post('/api/probe/echo')
      .set('Content-Type', 'application/json')
      .send(body)
      .expect(400);

    expect(errorResponseSchema.parse(response.body).error.code).toBe('VALIDATION_ERROR');
  });
});

describe('Swagger outside development', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ['test', 'false'],
    ['production', 'true'],
  ])('is not served with NODE_ENV=%s', async (nodeEnv, cookieSecure) => {
    vi.stubEnv('NODE_ENV', nodeEnv);
    vi.stubEnv('COOKIE_SECURE', cookieSecure);
    const app = await createApp();

    expect(app.get<ConfigService<Env, true>>(ConfigService).get('NODE_ENV', { infer: true })).toBe(nodeEnv);
    for (const path of ['/api/docs', '/api/docs/', '/api/docs-json', '/api/docs-yaml']) {
      await request(app.getHttpServer()).get(path).expect(404);
    }
    await app.close();
  });
});

describe('startup with an invalid environment', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    [{ DATABASE_URL: '' }, 'DATABASE_URL: is required'],
    [{ NODE_ENV: 'production', COOKIE_SECURE: 'false' }, 'COOKIE_SECURE: must be true when NODE_ENV=production'],
  ])('fails with a clear message for %o', async (env, message) => {
    for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);

    await expect(createApp()).rejects.toThrow(message);
  });
});
