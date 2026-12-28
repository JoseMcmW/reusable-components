import { spawn, type ChildProcess } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { request, type IncomingMessage } from 'node:http';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

// Changing it is a decision about security: the README tells applications what to set in other hostings
const CSP =
  "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";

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

const ask = (path: string, method = 'GET') =>
  new Promise<IncomingMessage>((resolve, reject) => {
    request({ host: '127.0.0.1', port, path, method }, (response) => resolve(response.resume()))
      .on('error', reject)
      .end();
  });

// As in the image: the server next to the folder "public"
beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'auth-web-'));
  await mkdir(join(folder, 'public'));
  await writeFile(join(folder, 'public', 'index.html'), '<!doctype html>');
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
])('%s %s brings the page with its security headers', async (method, path) => {
  const { statusCode, headers } = await ask(path, method);

  expect(statusCode).toBe(200);
  expect(headers['content-type']).toBe('text/html; charset=utf-8');
  expect(headers['content-security-policy']).toBe(CSP);
  expect(headers['x-content-type-options']).toBe('nosniff');
});

it.each(['/api/auth/me', '/assets/missing.js'])('does not answer %s with the page', async (path) => {
  expect((await ask(path)).statusCode).toBe(404);
});
