import { spawn, type ChildProcess } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { request, type IncomingHttpHeaders } from 'node:http';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buffer } from 'node:stream/consumers';
import { gunzipSync } from 'node:zlib';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

// Changing it is a decision about security: the README tells applications what to set in other hostings
const SECURITY_HEADERS = {
  'content-security-policy':
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin',
  'x-frame-options': 'DENY',
  'permissions-policy': 'camera=(), geolocation=(), microphone=()',
  'referrer-policy': 'same-origin',
  'strict-transport-security': 'max-age=31536000',
  'x-content-type-options': 'nosniff',
};
const PAGE = '<!doctype html>';
const SCRIPT = 'console.log("auth");'.repeat(100);

let folder: string;
let server: ChildProcess;
let port: number;

const freePort = () =>
  new Promise<number>((resolve) => {
    const probe = createServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as AddressInfo;
      probe.close(() => resolve(port));
    });
  });

const ask = (path: string, { method = 'GET', headers = {} }: { method?: string; headers?: Record<string, string> } = {}) =>
  new Promise<{ status?: number; headers: IncomingHttpHeaders; body: Buffer }>((resolve, reject) => {
    request({ host: '127.0.0.1', port, path, method, headers }, (response) => {
      buffer(response).then(
        (body) => resolve({ status: response.statusCode, headers: response.headers, body }),
        reject,
      );
    })
      .on('error', reject)
      .end();
  });

// As in the image: the server next to the folder "public"
beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'auth-web-'));
  await mkdir(join(folder, 'public', 'assets'), { recursive: true });
  await writeFile(join(folder, 'public', 'index.html'), PAGE);
  await writeFile(join(folder, 'public', 'assets', 'app.js'), SCRIPT);
  await writeFile(join(folder, 'public', 'assets', 'font.woff2'), 'font');
  await copyFile(join(import.meta.dirname, 'server.mjs'), join(folder, 'server.mjs'));
  port = await freePort();
  server = spawn(process.execPath, [join(folder, 'server.mjs')], { env: { ...process.env, PORT: String(port) } });
  await vi.waitFor(() => ask('/'), { timeout: 10_000 });
}, 15_000);

afterAll(async () => {
  const closed = new Promise((resolve) => server.once('exit', resolve));
  server.kill();
  await closed;
  await rm(folder, { recursive: true, force: true });
});

it.each([
  ['GET', '/'],
  ['GET', '/login?returnTo=%2Fadmin'],
  ['HEAD', '/login'],
  ['GET', '/..%2Fserver.mjs'],
])('%s %s brings the page with its security headers', async (method, path) => {
  const { status, headers, body } = await ask(path, { method });

  expect(status).toBe(200);
  expect(headers).toMatchObject({
    ...SECURITY_HEADERS,
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-cache',
    'content-length': String(PAGE.length),
  });
  expect(body.toString()).toBe(method === 'HEAD' ? '' : PAGE);
});

it.each(['gzip', 'br, GZIP;q=0.5'])('compresses the text for a client that accepts %s', async (accepted) => {
  const { headers, body } = await ask('/assets/app.js', { headers: { 'Accept-Encoding': accepted } });

  expect(headers).toMatchObject({
    'cache-control': 'public, max-age=31536000, immutable',
    'content-encoding': 'gzip',
    'content-length': String(body.length),
    vary: 'Accept-Encoding',
  });
  expect(body.length).toBeLessThan(SCRIPT.length);
  expect(gunzipSync(body).toString()).toBe(SCRIPT);
});

it.each([
  ['/assets/app.js', '', SCRIPT],
  ['/assets/app.js', 'br, gzip;q=0', SCRIPT],
  ['/assets/font.woff2', 'gzip', 'font'],
])('sends %s as it is to a client that accepts "%s"', async (path, accepted, content) => {
  const { headers, body } = await ask(path, { headers: { 'Accept-Encoding': accepted } });

  expect(headers['content-encoding']).toBeUndefined();
  expect(body.toString()).toBe(content);
});

it('does not send again what the browser already has', async () => {
  const { headers } = await ask('/');

  const known = await ask('/login', { headers: { 'If-None-Match': headers.etag! } });
  expect(known.status).toBe(304);
  expect(known.body).toHaveLength(0);
  expect((await ask('/', { headers: { 'If-None-Match': 'W/"other"' } })).status).toBe(200);
});

it.each([
  ['GET', '/api/auth/me', 404],
  ['GET', '/assets/missing.js', 404],
  ['GET', '/assets/..%2F..%2Fserver.mjs', 404],
  ['GET', '/%', 400],
  ['POST', '/', 405],
])('answers %s %s with an empty %i, also with the security headers', async (method, path, expected) => {
  const { status, headers, body } = await ask(path, { method });

  expect(status).toBe(expected);
  expect(headers).toMatchObject(SECURITY_HEADERS);
  expect(body).toHaveLength(0);
});
