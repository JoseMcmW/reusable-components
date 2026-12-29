import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from './create-app.js';

const COMMON = {
  'content-security-policy': "default-src 'none';base-uri 'none';form-action 'none';frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin',
};

describe('security headers', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it.each([
    ['a public response', '/api/health', 200],
    ['an unknown route', '/api/missing', 404],
    ['a rejected request', '/api/auth/me', 401],
    ['the Swagger path, which only exists in development', '/api/docs', 404],
  ])('are sent with %s', async (_name, path, status) => {
    const response = await request(app.getHttpServer()).get(path).expect(status);

    expect(response.headers).toMatchObject(COMMON);
    expect(response.headers).not.toHaveProperty('x-powered-by');
    expect(response.headers).not.toHaveProperty('strict-transport-security');
  });
});

describe('security headers by environment', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('adds HSTS in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('COOKIE_SECURE', 'true');
    vi.stubEnv('APP_URL', 'https://app.example.com');
    vi.stubEnv('TRUST_PROXY', '1');
    // Production refuses the public value of .env.example
    vi.stubEnv('COOKIE_SECRET', 'another-test-only-secret-0123456789abcdef');
    const app = await createApp();

    const response = await request(app.getHttpServer()).get('/api/health').expect(200);

    expect(response.headers).toMatchObject({ ...COMMON, 'strict-transport-security': 'max-age=31536000' });
    await app.close();
  });

  it('lets Swagger UI load in development, without HSTS', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    const app = await createApp();

    const response = await request(app.getHttpServer()).get('/api/docs').expect(200);

    const csp = response.headers['content-security-policy'];
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("style-src 'self' 'unsafe-inline'");
    expect(csp).not.toMatch(/unsafe-eval|script-src/);
    expect(response.headers).not.toHaveProperty('strict-transport-security');
    // A script without src would be blocked by that policy
    expect(response.text).not.toMatch(/<script(?![^>]*\ssrc=)[^>]*>/);
    await app.close();
  });
});
