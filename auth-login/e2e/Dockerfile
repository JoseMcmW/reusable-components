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
# Texts and paths the suite shares with the application (see support/texts.ts)
COPY frontend/src/shared/content/ frontend/src/shared/content/
COPY frontend/src/app/routes.ts frontend/src/app/
COPY backend/src/modules/mail/templates/texts.ts backend/src/modules/mail/templates/
WORKDIR /work/e2e
CMD ["npx", "playwright", "test", "--project=app"]
