// Server of the production image (see Dockerfile). Static files only, with SPA fallback
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

const root = join(import.meta.dirname, 'public');
const index = join(root, 'index.html');
const types = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

// Only what this origin serves, and never inside a page of another one. An application that loads from elsewhere
// (analytics, images, fonts) has to add it here
const csp = [
  "default-src 'self'",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const isFile = (path) => stat(path).then((s) => s.isFile(), () => false);
const reply = (res, status) => res.writeHead(status).end();

const server = createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return reply(res, 405);
  let path;
  try {
    path = decodeURIComponent(new URL(`http://localhost${req.url}`).pathname);
  } catch {
    return reply(res, 400);
  }
  if (path === '/api' || path.startsWith('/api/') || path.includes('\0')) return reply(res, 404);
  let file = resolve(root, `.${path}`);
  if (!file.startsWith(root + sep) || !(await isFile(file))) {
    if (path.startsWith('/assets/')) return reply(res, 404);
    file = index;
  }
  res.writeHead(200, {
    'Content-Type': types[extname(file)] ?? 'application/octet-stream',
    'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': csp,
  });
  if (req.method === 'HEAD') return res.end();
  createReadStream(file).on('error', () => res.destroy()).pipe(res);
});

server.listen(Number(process.env.PORT), '0.0.0.0');
process.on('SIGTERM', () => process.exit(0));
