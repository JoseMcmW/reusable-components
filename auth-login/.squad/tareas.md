# Tareas propuestas (fase 2 y 3) — `auth-login` v0.1.0

Pendientes de aprobación del usuario antes de crearlas en Linear. Cada tarjeta sigue `flujo-pr.md` (rama `feat/<ID>-<slug>`, Reviewer, QA con E2E en `e2e/`, merge del autor). Rutas relativas a la raíz del repo `reusable-components`.

Orden: T1 → T2 → (T3 ∥ T5) → T4 → T6. T5 arranca con MSW apenas T2 publica el paquete `contract`.

---

## T1. Base del repo y entorno local — rol: devops
**Carpetas permitidas:** `.gitignore`, `.gitattributes`, `.github/workflows/`, `auth-login/package.json`, `auth-login/package-lock.json`, `auth-login/.nvmrc`, `auth-login/.env.example`, `auth-login/compose.yaml`, `auth-login/backend/Dockerfile`, `auth-login/frontend/Dockerfile`, `auth-login/backend/.dockerignore`, `auth-login/frontend/.dockerignore`.
**Depende de:** nada (requiere repo privado creado y `gh` en la cuenta correcta; ver `estado.md`).
**Criterios de aceptación:**
- [ ] Repo `reusable-components` privado; `.gitignore` excluye `.env`, `node_modules`, `dist`, `.worktrees/`; `.gitattributes` fuerza LF en `*.sh`.
- [ ] `auth-login/package.json` define workspaces `contract`, `backend`, `frontend`, `e2e`, `engines.node` `>=26.14 <27` y scripts raíz `lint`, `typecheck`, `test`, `build` que delegan con `--workspaces --if-present`.
- [ ] `compose.yaml` levanta `db` (`postgres:18.7-bookworm`), `mail` (`axllent/mailpit:v1.34.1`), `api` y `web` (etapa de desarrollo con recarga), con healthchecks, volumen para la base y `node_modules` en volumen propio. Nombre de proyecto y puertos configurables por variable.
- [ ] Dockerfiles multi-etapa (dev y prod mínima, usuario sin privilegios, base `node:26.14.0-bookworm-slim`).
- [ ] `.env.example` con todas las variables del contrato y valores de desarrollo.
- [ ] Workflow de CI `auth-login.yml` con filtro `paths: auth-login/**`, Postgres como servicio, que ejecuta `npm ci`, lint, typecheck, tests y build. En verde sobre la rama.
- [ ] `docker compose up` con los workspaces vacíos no falla por configuración (los servicios `api`/`web` pueden quedar a la espera de T2/T5; se documenta).

## T2. Contrato compartido y núcleo del backend — rol: backend
**Carpetas permitidas:** `auth-login/contract/`, `auth-login/backend/` (salvo `Dockerfile`).
**Depende de:** T1.
**Criterios de aceptación:**
- [ ] **Prueba mínima primero** (se informa al Arquitecto antes de seguir): Nest 12 ESM consume `@auth-login/contract` compilado; `@Body({ schema })` con `StandardSchemaValidationPipe` valida; `standardSchemaConverter` + `zod-openapi` muestra el body en `/api/docs`; el helper de respuestas documenta `PublicUser`. Si algo falla, se frena y se avisa.
- [ ] `contract/` exporta todos los esquemas y tipos del contrato (`registerSchema`, `loginSchema`, `emailOnlySchema`, `tokenSchema`, `resetPasswordSchema`, `publicUserSchema`, `acceptedResponseSchema`, `errorResponseSchema`, `errorCodeSchema`, `authConfigSchema`, `csrfResponseSchema`), con tests de los casos límite (email normalizado, contraseña de 11/12/128/129 caracteres).
- [ ] Config validada con Zod: arrancar sin `DATABASE_URL` o con `NODE_ENV=production` y `COOKIE_SECURE=false` termina con error claro.
- [ ] `schema.prisma` y migración inicial según el modelo de datos del contrato; `npm run db:migrate -w backend` la aplica.
- [ ] Filtro global de errores con el formato del contrato; validación inválida → `400 VALIDATION_ERROR` con `details`.
- [ ] `GET /api/health` → 200. Swagger en `/api/docs` solo con `NODE_ENV=development` (test que verifica 404 en otro entorno).
- [ ] `dependency-cruiser` en CI impide que `http/` importe `data/` y que `application/` importe Prisma.
- [ ] Tests con Vitest + Supertest en verde en CI.

## T3. Login con email y contraseña, sesión, CSRF, recuperación y roles — rol: backend
Historias: H1, H2, H3, H5, H6.
**Carpetas permitidas:** `auth-login/backend/` (salvo `Dockerfile`); `auth-login/contract/` solo con aprobación del Arquitecto.
**Depende de:** T2.
**Criterios de aceptación:**
- [ ] Registro: crea usuario sin verificar con hash argon2id (parámetros del contrato) y envía email de verificación a Mailpit. Email nuevo y existente devuelven la misma respuesta `202` (test).
- [ ] Verificación: token de un solo uso, vence según `EMAIL_VERIFICATION_TTL_HOURS`; segundo uso o vencido → `400 INVALID_OR_EXPIRED_TOKEN`. Reenvío anula el anterior.
- [ ] Login: credenciales malas → `401 INVALID_CREDENTIALS` (mismo mensaje exista o no el email); sin verificar → `403 EMAIL_NOT_VERIFIED`; correcto → cookie con los atributos del contrato (test que inspecciona `Set-Cookie`) y sesión nueva en la base con solo el hash del token.
- [ ] `GET /auth/me` con cookie válida → usuario; con sesión vencida por TTL o por inactividad → 401.
- [ ] Logout borra la sesión en la base; reusar la cookie → 401.
- [ ] CSRF: `POST` sin token, con token de otra sesión o con `Origin` ajeno → `403 CSRF_INVALID`; con token válido → OK. Login/logout limpian la cookie `csrf`.
- [ ] Rate limit: superar los límites del contrato → `429 RATE_LIMITED` con `Retry-After` (test en login y forgot).
- [ ] Recuperación: respuesta idéntica exista o no el email; reset cambia el hash, marca verificado, borra todas las sesiones del usuario e invalida otros tokens.
- [ ] Roles: `GET /api/admin/ping` → 401 sin sesión, 403 con `user`, 200 con `admin`. `npm run seed:admin -w backend` crea o promueve el admin y es idempotente.
- [ ] Tests unitarios de servicios y e2e de API para cada criterio; documentado en Swagger.

## T4. Login con Google (OIDC + PKCE) — rol: backend
Historia: H4.
**Carpetas permitidas:** `auth-login/backend/` (salvo `Dockerfile`).
**Depende de:** T3 (sesión y cookies).
**Criterios de aceptación:**
- [ ] `GET /api/auth/google` redirige a Google con `code_challenge` S256, `state` y `nonce`, y setea la cookie `oauth` firmada con `Max-Age=600`.
- [ ] Callback rechaza: cookie ausente, firma inválida, vencida, `state` distinto, `nonce` distinto (tests con un `GoogleOidcPort` doble).
- [ ] Las cuatro reglas de vinculación del contrato tienen un test cada una, incluido: cuenta local sin verificar + Google verificado → vincula, anula contraseña, borra sesiones y tokens; `email_verified=false` → no crea ni vincula.
- [ ] `returnTo` externo (`https://evil.com`, `//evil.com`, `/\evil.com`) termina en `/`.
- [ ] Sin `GOOGLE_CLIENT_ID` → `GET /auth/config` devuelve `googleEnabled: false` y `/auth/google` redirige a `/login?error=google_disabled`.
- [ ] Verificación manual con credenciales reales del usuario documentada en el PR (si el usuario no las provee, se informa como no probado).

## T5. Interfaz de autenticación — rol: frontend
Historias: H1 a H6 (lado cliente).
**Carpetas permitidas:** `auth-login/frontend/` (salvo `Dockerfile`).
**Depende de:** T2 (paquete `contract`). Desarrollo con MSW; integración real al mergear T3 y T4.
**Criterios de aceptación:**
- [ ] Vite + React + Tailwind + shadcn/ui; proxy `/api` → `API_PROXY_TARGET`. Tema por tokens, sin marca.
- [ ] Rutas: `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/` (protegida: email del usuario y botón "Salir"), `/admin` (solo `admin`), 404. Paths como constantes, carga diferida por página, layouts público y protegido con `<Outlet />`.
- [ ] Formularios con React Hook Form + esquemas de `@auth-login/contract`; errores de la API mapeados por `code` a mensajes en español.
- [ ] `shared/lib/http.ts`: obtiene el token CSRF, lo envía en `X-CSRF-Token`, y ante `403 CSRF_INVALID` lo renueva y reintenta una vez. Componentes sin llamadas HTTP directas.
- [ ] Sesión vía `useMe` (TanStack Query); ruta protegida sin sesión → `/login?returnTo=…`; con sesión, `/login` → `/`.
- [ ] Botón "Continuar con Google" solo si `googleEnabled`; muestra los errores `?error=` del callback.
- [ ] Accesible: labels, foco en el primer error, navegable con teclado.
- [ ] Tests con Vitest + Testing Library + MSW de cada página y del interceptor CSRF.

## T6. Ejemplo ejecutable, documentación y catálogo — rol: devops
Historia: H7.
**Carpetas permitidas:** `auth-login/README.md`, `auth-login/CHANGELOG.md`, `auth-login/compose.yaml`, `auth-login/.env.example`, `.github/workflows/`.
**Depende de:** T3, T4, T5.
**Criterios de aceptación:**
- [ ] Desde un clon limpio: copiar `.env.example` a `.env` y `docker compose up` deja la app en `http://localhost:5173`, migraciones aplicadas con un paso explícito documentado, Mailpit en `http://localhost:8025`.
- [ ] README: qué resuelve, stack y versiones, instalación, variables, cómo crear credenciales de Google (redirect URI), correo en producción, seed de admin, personalización, cómo integrarlo en una app nueva, limitaciones (throttler en memoria, mismo origen, sin limpieza periódica, Google sin probar si no hay credenciales).
- [ ] `CHANGELOG.md` con `0.1.0`; tag `auth-login-v0.1.0` tras el merge.
- [ ] `CATALOG.md` (raíz) con nombre, descripción, stack, versión y fecha.
- [ ] CI incluye los E2E de Playwright de QA contra Compose (o servicios equivalentes) y está en verde.
