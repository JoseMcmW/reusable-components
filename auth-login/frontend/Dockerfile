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
CMD ["sh", "-c", "npm ci -w contract -w frontend --include-workspace-root --no-audit --no-fund && npm run build -w contract && exec npm run dev -w frontend -- --host 0.0.0.0 --port 5173 --strictPort"]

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
COPY server.mjs ./
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/`).then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "server.mjs"]
