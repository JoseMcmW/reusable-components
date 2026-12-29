// Server of the production image (see Dockerfile). Static files only, with SPA fallback
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, relative, sep } from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';

const root = join(import.meta.dirname, 'public');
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
// The other types are already compressed
const compressible = new Set(['.css', '.html', '.js', '.json', '.svg', '.txt']);

const securityHeaders = {
  // Only what this origin serves, and never inside a page of another one. An application that loads from elsewhere
  // (analytics, images, fonts) has to add it here
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
  // For browsers without frame-ancestors
  'X-Frame-Options': 'DENY',
  // No window of another origin keeps a handle on this one, nor can another origin embed these files
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  // Browsers ignore it over http. Only this host: its subdomains may not have https
  'Strict-Transport-Security': 'max-age=31536000',
  // The links of the emails carry a token in the URL: no other site may receive it
  'Referrer-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), geolocation=(), microphone=()',
  'X-Content-Type-Options': 'nosniff',
};

async function load(file) {
  const type = extname(file);
  const path = `/${relative(root, file).replaceAll(sep, '/')}`;
  const body = await readFile(file);
  return {
    body,
    compressed: compressible.has(type) ? await promisify(gzip)(body) : undefined,
    // Weak: the same one for both encodings
    etag: `W/"${createHash('sha256').update(body).digest('base64url')}"`,
    path,
    headers: {
      ...securityHeaders,
      'Content-Type': types[type] ?? 'application/octet-stream',
      'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      ...(compressible.has(type) && { Vary: 'Accept-Encoding' }),
    },
  };
}

// The files of the image never change: they are read and compressed once. Nothing outside this map can be served
const entries = await readdir(root, { recursive: true, withFileTypes: true });
const files = new Map();
for (const entry of entries) {
  if (!entry.isFile()) continue;
  const file = await load(join(entry.parentPath, entry.name));
  files.set(file.path, file);
}
const index = files.get('/index.html');

/** `gzip;q=0` means "anything but gzip". */
const acceptsGzip = (header = '') =>
  header.split(',').some((item) => {
    const [name, weight = 1] = item.trim().split(/\s*;\s*q=/i);
    return name.toLowerCase() === 'gzip' && Number(weight) > 0;
  });
const reply = (res, status) => res.writeHead(status, securityHeaders).end();

const server = createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return reply(res, 405);
  let path;
  try {
    path = decodeURIComponent(new URL(`http://localhost${req.url}`).pathname);
  } catch {
    return reply(res, 400);
  }
  if (path === '/api' || path.startsWith('/api/') || path.includes('\0')) return reply(res, 404);
  const file = files.get(path) ?? (path.startsWith('/assets/') ? undefined : index);
  if (!file) return reply(res, 404);

  const headers = { ...file.headers, ETag: file.etag };
  if (req.headers['if-none-match']?.includes(file.etag)) return res.writeHead(304, headers).end();
  const compressed = file.compressed && acceptsGzip(req.headers['accept-encoding']);
  const body = compressed ? file.compressed : file.body;
  res.writeHead(200, { ...headers, ...(compressed && { 'Content-Encoding': 'gzip' }), 'Content-Length': body.length });
  res.end(req.method === 'HEAD' ? undefined : body);
});

server.listen(Number(process.env.PORT), '0.0.0.0');
process.on('SIGTERM', () => process.exit(0));
