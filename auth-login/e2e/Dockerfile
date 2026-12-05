# Playwright runner. The context is the workspace root (auth-login/), see compose.e2e.yaml.
# The image tag must match the version of @playwright/test in e2e/package.json.
FROM mcr.microsoft.com/playwright:v1.65.2-noble
WORKDIR /work
COPY package.json package-lock.json ./
COPY contract/package.json contract/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
COPY e2e/package.json e2e/
RUN npm ci -w e2e --include-workspace-root=false --no-audit --no-fund
COPY e2e/ e2e/
WORKDIR /work/e2e
CMD ["npx", "playwright", "test", "--project=app"]
