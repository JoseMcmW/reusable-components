# syntax=docker/dockerfile:1.19
#
# The main context is this folder (filtered by .dockerignore). The npm workspace
# root is passed as the named context "workspace". From auth-login/:
#   docker build -f frontend/Dockerfile --target prod --build-context workspace=. frontend

FROM node:26.14.0-bookworm-slim AS base
WORKDIR /app

# Development: sources are bind mounted on /app and dependencies live in volumes.
FROM base AS dev
ENV NODE_ENV=development
# Volume mount points must belong to the unprivileged user
RUN mkdir -p node_modules frontend/node_modules contract/node_modules contract/dist backend/node_modules e2e/node_modules \
  && chown -R node:node /app
USER node
EXPOSE 5173
CMD ["sh", "-c", "if [ ! -f frontend/package.json ]; then echo 'Waiting: frontend/package.json does not exist yet'; exec sleep infinity; fi; npm ci -w contract -w frontend --include-workspace-root --no-audit --no-fund && npm run build -w contract && exec npm run dev -w frontend -- --host 0.0.0.0 --port 5173 --strictPort"]

FROM base AS build
COPY --from=workspace --exclude=frontend --exclude=e2e --exclude=.squad --exclude=**/node_modules --exclude=**/dist --exclude=**/.env --exclude=**/.env.* . ./
COPY . ./frontend/
RUN npm ci --no-audit --no-fund
RUN npm run build -w contract && npm run build -w frontend

# Static files only, with SPA fallback. /api is NOT served here: the proxy or
# hosting in front of this container must route /api to the backend (same origin).
FROM base AS prod
ENV NODE_ENV=production PORT=8080
COPY --from=build /app/frontend/dist ./public
COPY <<'SERVER' ./server.mjs
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

const root = '/app/public';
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
SERVER
USER node
EXPOSE 8080
CMD ["node", "server.mjs"]
