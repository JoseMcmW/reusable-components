import { errorResponseSchema } from '@auth-login/contract';
import { Body, Controller, ForbiddenException, Get, Logger, Post, ServiceUnavailableException } from '@nestjs/common';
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

  it('GET /api/health answers 503 while the database does not', async () => {
    const { PrismaService } = await import('../src/common/prisma/prisma.service.js');
    const query = vi.spyOn(app.get(PrismaService), '$queryRaw');
    const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const unavailable = () => server().get('/api/health').expect(503, { status: 'unavailable' });

    try {
      query.mockRejectedValueOnce(Object.assign(new Error('refused by db.internal'), { code: 'ECONNREFUSED' }));
      await unavailable();
      // Never settles, like an unreachable host. The calls that arrive meanwhile share it
      query.mockReturnValueOnce(new Promise(() => undefined) as never);
      await Promise.all([unavailable(), unavailable()]);

      expect(query).toHaveBeenCalledTimes(2);
      const reason = 'The database does not answer:';
      expect(log.mock.calls).toEqual([
        [`${reason} Error (ECONNREFUSED)`],
        [`${reason} TimeoutError`],
        [`${reason} TimeoutError`],
      ]);
    } finally {
      query.mockRestore();
      log.mockRestore();
    }
    await server().get('/api/health').expect(200, { status: 'ok' });
  });

  it.each(['/api/health', '/api/missing'])('%s forbids guessing the content type', async (path) => {
    expect((await server().get(path)).headers['x-content-type-options']).toBe('nosniff');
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
    ['malformed JSON', 'application/json', '{"email":', 400, 'VALIDATION_ERROR'],
    ['a body that is too large', 'application/json', JSON.stringify({ value: 'a'.repeat(200_000) }), 413, 'PAYLOAD_TOO_LARGE'],
    ['an unknown charset', 'application/json; charset=other', '{}', 415, 'UNSUPPORTED_MEDIA_TYPE'],
  ])('rejects %s', async (_name, contentType, body, status, code) => {
    const response = await server()
      .post('/api/probe/echo')
      .set('Content-Type', contentType)
      .send(body)
      .expect(status);

    expect(errorResponseSchema.parse(response.body).error.code).toBe(code);
  });
});

describe('Swagger outside development', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ['test', {}],
    [
      'production',
      {
        COOKIE_SECURE: 'true',
        COOKIE_SECRET: 'another-test-only-secret-0123456789abcdef',
        APP_URL: 'https://app.example.com',
        TRUST_PROXY: '1',
      },
    ],
  ])('is not served with NODE_ENV=%s', async (nodeEnv, env) => {
    for (const [name, value] of Object.entries({ NODE_ENV: nodeEnv, ...env })) vi.stubEnv(name, value);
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
    [{ NODE_ENV: 'production', APP_URL: 'http://app.example.com' }, 'APP_URL: must use https when NODE_ENV=production'],
  ])('fails with a clear message for %o', async (env, message) => {
    for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);

    await expect(createApp()).rejects.toThrow(message);
  });
});
