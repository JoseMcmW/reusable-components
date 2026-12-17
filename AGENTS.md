# reusable-components
Repositorio privado de componentes listos para copiar a apps nuevas. Una carpeta por componente, con su README, changelog y versión (tags `<componente>-vX.Y.Z`). Hoy: `auth-login` (login con email y Google, sesión por cookie y roles; React + NestJS).

## Stack
React 19, Vite 8, Tailwind 4 y shadcn/ui; NestJS 12 (ESM), Prisma 7 y PostgreSQL 18; esquemas Zod compartidos; Vitest, MSW y Playwright; Docker Compose; GitHub Actions. Node 26.14 (`auth-login/.nvmrc`), TypeScript 6 y npm workspaces. Versiones exactas en `auth-login/README.md` y `package-lock.json`.

## Comandos
Desde `auth-login/`:
- Instalar: `npm ci`
- Desarrollo: `docker compose up -d --build --wait`, luego `docker compose exec api npm run db:migrate -w backend` (copiar antes `.env.example` a `.env`). El administrador inicial, opcional: `docker compose exec api npm run seed:admin -w backend`
- Lint y typecheck: `npm run lint` y `npm run typecheck`. Typecheck, tests y build necesitan antes `npm run build -w contract`: backend y frontend importan el contrato compilado
- Tests: `npm test`. Los del backend usan una base real: `DATABASE_URL` con PostgreSQL y las migraciones aplicadas (en Docker, la base `auth_login_test` del README)
- E2E (Playwright): `npm run test:e2e` (corre en contenedores; tarda unos 10 minutos). Solo algunos: `npm run test:e2e -- ui.spec.ts` o `-- session.spec.ts:87`; la suite completa va antes de abrir el PR
- Build: `npm run build`
- Docker: `docker compose up`

## Estructura
- `CATALOG.md`: versiones de los componentes.
- `auth-login/contract/`: esquemas y tipos Zod; única fuente del contrato HTTP.
- `auth-login/backend/`: API NestJS por módulos (`auth`, `mail`, `admin`, `health`); Google y SMTP detrás de interfaces.
- `auth-login/frontend/`: `src/app` (rutas y layouts), `src/features/auth`, `src/features/home` (páginas de ejemplo) y `src/shared` (UI, textos, tema).
- `auth-login/e2e/`: suite Playwright; `e2e/support/home.ts` es el único punto que depende de la pantalla de inicio.
- `auth-login/scripts/rename.mjs` y `auth-login/docs/new-app.md`: crear una app con otro nombre y traer correcciones después.
- `auth-login/.squad/`: estado, decisiones, contrato y diseño del proyecto.

## Convenciones
- Código, ramas y commits en inglés; documentación en español (voseo).
- Textos de la interfaz en `frontend/src/shared/content/texts.ts` y de los correos en `backend/src/modules/mail/templates/texts.ts`; la marca en `brand.ts`. No dejes textos sueltos en los componentes.
- Colores como tokens `light-dark()` en `frontend/src/index.css`: texto 4.5:1 y bordes de controles 3:1.
- Seguí el contrato en `auth-login/.squad/contrato.md`; no inventes endpoints ni formas distintas.
- No cambies el comportamiento de seguridad (sesión, CSRF, límites, roles) sin una decisión registrada y aprobada.
- Comandos de la documentación en PowerShell.
- Todo cambio en el código de un componente se anota en su changelog y sale con versión nueva: `version` de sus `package.json`, `CHANGELOG.md`, `CATALOG.md` y, tras el merge, el tag `<componente>-vX.Y.Z`. Sin eso, una app no puede saber si está al día.
- Nunca subas secretos: `.env` está ignorado; usá `.env.example`.

## Flujo
- Ramas `feat/<ID>-<slug>`, `fix/…` o `docs/…`; todo cambio por PR, nunca directo a `main`.
- Documentos del proyecto (`.squad/`, README, guías) por PR desde una rama `docs/`.
- Tareas en Linear; estado y decisiones en `auth-login/.squad/`.
- Un PR se mergea (squash) solo con Reviewer, QA y CI en verde sobre el mismo SHA.
