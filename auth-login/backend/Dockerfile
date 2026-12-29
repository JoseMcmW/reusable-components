# syntax=docker/dockerfile:1.19
#
# The main context is this folder (filtered by .dockerignore). The npm workspace
# root is passed as the named context "workspace". From auth-login/:
#   docker build -f backend/Dockerfile --target prod --build-context workspace=. backend

FROM node:26.14.0-bookworm-slim AS base
# openssl is required by the Prisma CLI
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates openssl \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# Development: sources are bind mounted on /app and dependencies live in volumes.
FROM base AS dev
ENV NODE_ENV=development
# procps provides "ps", which "nest start --watch" needs to stop the previous process
# before restarting; without it the old server keeps the port (EADDRINUSE)
RUN apt-get update \
  && apt-get install -y --no-install-recommends procps \
  && rm -rf /var/lib/apt/lists/*
# Volume mount points must belong to the unprivileged user
RUN mkdir -p node_modules backend/node_modules contract/node_modules contract/dist frontend/node_modules e2e/node_modules \
  && chown -R node:node /app
USER node
EXPOSE 3000
CMD ["sh", "-c", "npm ci -w contract -w backend --include-workspace-root --no-audit --no-fund && npm run build -w contract && exec npm run dev -w backend"]

# Full dependencies and compiled output. Also usable to run migrations.
FROM base AS build
COPY --from=workspace --exclude=backend --exclude=e2e --exclude=.squad --exclude=**/node_modules --exclude=**/dist --exclude=**/.env --exclude=**/.env.* . ./
COPY . ./backend/
RUN npm ci --no-audit --no-fund
RUN npm run build -w contract && npm run build -w backend

# Same tree with production dependencies of contract and backend only.
FROM build AS prod-deps
RUN rm -rf node_modules backend/node_modules contract/node_modules \
  && npm ci --omit=dev --no-audit --no-fund --workspace contract --workspace backend \
  && rm -rf backend/src backend/test contract/src \
  && mkdir -p backend/node_modules contract/node_modules

FROM base AS prod
ENV NODE_ENV=production
COPY --from=prod-deps /app/package.json ./
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/contract ./contract
COPY --from=prod-deps /app/backend ./backend
WORKDIR /app/backend
USER node
EXPOSE 3000
# 503 while the database does not answer
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT || 3000}/api/health`).then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "dist/main.js"]
