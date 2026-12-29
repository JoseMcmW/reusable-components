# Contrato (versión 4) — `auth-login`

Estado: aprobado. Solo el Arquitecto modifica este documento.
Cambio v2 (2026-12-04, aprobado por Jose): verificar el email exige la contraseña (cierra el pre-registro por un tercero) y el seed de admin redefine la contraseña al promover.
Cambio v3 (2026-12-04, aprobado por Jose): la vinculación automática de Google a una cuenta verificada exige que Google sea autoritativo para el email, y el rate limit de los endpoints de Google redirige al login.
Cambio v4 (2026-12-29, aprobado por Jose, RC-058): cambio de correo (`POST /auth/email/change` y `/email/change/confirm`, este último con la contraseña), tipo de token `email_change` y límite de intentos por usuario.
Lo que cambió desde entonces sin alterar las rutas ni los esquemas de entrada está en `../CHANGELOG.md` y en `decisiones.md`.

## Stack

Versiones consultadas en el registro de npm, Docker Hub y nodejs.org el 2026-12-04. Se fijan con `~` (parches) y lockfile; se anotan en el README.

| Pieza | Versión | Verificado | Nota |
|---|---|---|---|
| Node.js | 26.14.0 (LTS "Lithium") | Sí | `.nvmrc` + `engines: ">=26.14 <27"`. Prisma 7 y zod-openapi exigen Node >= 22 |
| npm (workspaces) | 11, el que trae Node 26 | Sí | Un solo lockfile en `auth-login/` |
| TypeScript | 6.0.x (`strict`) | Sí | **No 7.x**: `@nestjs/swagger` 12 declara `typescript ^5.5 \|\| ^6` |
| NestJS (`common`, `core`, `platform-express`, `testing`) | 12.6.x | Sí | Paquetes ESM puros (`"type": "module"`). El backend también es ESM (NodeNext, imports con `.js`) |
| `@nestjs/cli` / `@nestjs/schematics` | 12.1.x / 12.0.x | Sí | |
| `@nestjs/config` | 12.1.x | Sí | Config validada con Zod al arrancar |
| `@nestjs/swagger` | 12.1.x | Sí | Solo en desarrollo, en `/api/docs` |
| `@nestjs/throttler` | 6.8.x | Sí | Peer `@nestjs/core ^12` |
| Zod | 4.6.x | Sí | Única fuente del contrato (paquete `contract/`) |
| zod-openapi | 6.0.x | Sí | Conversor Zod → OpenAPI para Swagger |
| Prisma (`prisma`, `@prisma/client`, `@prisma/adapter-pg`) | **7.10.x** | Sí | El tag `latest` de `prisma` apunta a `8.0.0-rc.40` (release candidate): **no usar 8** |
| PostgreSQL | 18.7 (imagen `postgres:18.7-bookworm`) | Sí | Existe 19.0, recién salida; se elige 18 por estabilidad |
| argon2 (paquete `argon2`) | 0.45.x | Sí | argon2id |
| openid-client | 6.9.x | Sí | OIDC Google: discovery, PKCE, `state`, `nonce`, validación del ID token |
| nodemailer | 10.6.x | Sí | SMTP |
| Mailpit (local) | `axllent/mailpit:v1.34.1` | Sí | SMTP 1025, UI/API 8025 |
| React | 19.3.x | Sí | |
| Vite / `@vitejs/plugin-react` | 8.4.x / 6.3.x | Sí | Proxy `/api` → backend en desarrollo |
| Tailwind CSS / `@tailwindcss/vite` | 4.3.x | Sí | |
| shadcn/ui (CLI `shadcn`) | 4.24.x | Sí | Solo para generar componentes: no es una dependencia |
| React Router | 8.5.x | Sí | `createBrowserRouter` + `<Outlet />` |
| TanStack Query | 5.108.x | Sí | Estado del servidor (`me`) |
| React Hook Form / `@hookform/resolvers` | 7.92.x / 7.0.x | Sí | `zodResolver` con los esquemas de Zod 4 del contrato |
| axios | 1.22.x | Sí | Cliente HTTP con interceptor CSRF |
| Zustand | 5.1.x | — | **No se usa**: no hay estado de cliente que lo justifique |
| Tests backend | Vitest 5.1.x + Supertest 7.3.x | Sí | Nest 12 genera proyectos con Vitest (docs oficiales). Se aparta del estándar (Jest): ver decisiones |
| Tests frontend | Vitest 5.1.x + Testing Library + MSW 3.0.x | Versiones sí | |
| E2E | `@playwright/test` 1.65.x | Sí | |
| Lint | ESLint (flat config) + `dependency-cruiser` (backend) + reglas de imports (frontend) | Sí | ESLint 10.16.x, `dependency-cruiser` 18.9.x |

### Integración Zod + Swagger (verificado en documentación oficial)
- **Validación:** Nest 12 trae `StandardSchemaValidationPipe` (en `@nestjs/common`) y la opción `schema` en `@Body()`, `@Query()` y `@Param()`. Se registra global: `app.useGlobalPipes(new StandardSchemaValidationPipe({ exceptionFactory }))`. Solo valida parámetros que declaran `schema`. Fuente: docs.nestjs.com/techniques/validation.
- **Swagger:** `@nestjs/swagger` 12 agrega la opción de documento `standardSchemaConverter`; para Zod el ejemplo oficial usa `createSchema` de `zod-openapi` filtrando por `schema['~standard'].vendor === 'zod'`. Aplica a bodies, queries y params. Fuente: release notes de `@nestjs/swagger` 12.0.0.
- **No usar `nestjs-zod`**: su versión 5.6.0 declara peers `@nestjs/common ^10 || ^11` y `@nestjs/swagger` hasta `^11`; es incompatible con Nest 12.
- **Respuestas:** `@nestjs/swagger` no toma esquemas Zod para las respuestas. El helper `zodResponse(schema)` (`backend/src/common/openapi/zod-openapi.ts`) usa `createSchema(...)` dentro de `@ApiResponse`; `backend/test/openapi.e2e-spec.ts` lo comprueba.
- **Paquete `contract`:** Nest y Vite lo importan compilado (ESM); por eso se construye antes que el resto (`npm run build -w contract`).

### Nivel de arquitectura
**Estándar** (`http`, `application`, `data`) para todos los módulos: reglas acotadas y bien definidas en el PRD. Integraciones externas (correo, Google) detrás de interfaces. Límites verificados con `dependency-cruiser` en `npm run lint`.

## Modelo de datos

Prisma, PostgreSQL. Tablas en `snake_case` (`@@map`), campos en camelCase en el código. IDs UUID v7 generados en la app (o `uuid()` de Prisma si v7 no está disponible).

```prisma
enum Role { user admin }
enum AuthTokenType { email_verification password_reset email_change }

model User {
  id              String    @id @db.Uuid
  email           String    @unique            // normalizado: trim + minúsculas, máx. 254
  passwordHash    String?                       // null = cuenta solo Google (o contraseña anulada)
  emailVerifiedAt DateTime?
  role            Role      @default(user)
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
  sessions        Session[]
  tokens          AuthToken[]
  oauthAccounts   OAuthAccount[]
  @@map("users")
}

model Session {
  id         String   @id @db.Uuid
  tokenHash  String   @unique                  // SHA-256 (hex) del token de la cookie; el token nunca se guarda
  userId     String   @db.Uuid
  user       User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt  DateTime @default(now())
  lastSeenAt DateTime @default(now())
  expiresAt  DateTime                           // vencimiento absoluto
  @@index([userId])
  @@map("sessions")
}

model AuthToken {                               // tokens de un solo uso
  id        String        @id @db.Uuid
  userId    String        @db.Uuid
  user      User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  type      AuthTokenType
  tokenHash String        @unique               // SHA-256 (hex)
  expiresAt DateTime
  usedAt    DateTime?
  createdAt DateTime      @default(now())
  newEmail  String?                             // solo `email_change`: la dirección a la que se cambia
  @@index([userId, type])
  @@map("auth_tokens")
}

model OAuthAccount {
  id                String   @id @db.Uuid
  userId            String   @db.Uuid
  user              User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  provider          String                      // "google"
  providerAccountId String                      // claim `sub`
  createdAt         DateTime @default(now())
  @@unique([provider, providerAccountId])
  @@unique([userId, provider])
  @@map("oauth_accounts")
}
```

Limpieza: una sesión vencida se borra al intentar usarla y cuando su dueño vuelve a entrar; los tokens de un tipo, al emitir otro. La tabla `rate_limits` (0.9.0: `key` con el HMAC del contador, `hits`, `blockedUntil`, `expiresAt`) la barre la API cada minuto. Para las sesiones y los tokens no hay job periódico: quedan las sesiones vencidas de quien no vuelve y, como mucho, un token de cada tipo por usuario (limitación documentada).

## Auth y permisos

### Contraseñas
- Política: 12 a 128 caracteres (el máximo evita abuso del hash), sin reglas de composición. Esquema `passwordSchema` en `contract`.
- Hash argon2id con parámetros OWASP: `memoryCost 19456` (KiB), `timeCost 2`, `parallelism 1`.
- Si el usuario no existe o no tiene contraseña, el login igual calcula un hash ficticio para igualar tiempos.

### Sesión (cookie)
- Token opaco de 32 bytes aleatorios (`crypto.randomBytes`, base64url). En la base solo se guarda su SHA-256.
- Cookie de sesión:
  | Atributo | Valor |
  |---|---|
  | Nombre | `__Host-sid` si `COOKIE_SECURE=true`; `sid` si no (desarrollo en http) |
  | `HttpOnly` | sí |
  | `Secure` | `COOKIE_SECURE` (obligatorio `true` en producción; la config falla al arrancar si `NODE_ENV=production` y es `false`) |
  | `SameSite` | `Lax` (necesario para volver del redirect de Google) |
  | `Path` | `/` (sin `Domain`) |
  | `Max-Age` | `SESSION_TTL_DAYS` (30 por defecto): persiste al cerrar el navegador |
- Validez: `expiresAt > now` **y** `now - lastSeenAt < SESSION_IDLE_DAYS` (7 por defecto). `lastSeenAt` se actualiza como máximo una vez por hora.
- Login siempre crea una sesión nueva (evita fijación de sesión). Logout borra la fila y limpia la cookie.
- Recuperar contraseña y vincular Google sobre una cuenta no verificada borran **todas** las sesiones del usuario. Confirmar un cambio de email borra las demás: queda la del pedido de confirmación, si es del mismo usuario.
- `SessionGuard` global: todo endpoint requiere sesión salvo los marcados con `@Public()`. Deja `req.user = { id, email, role }`.

### CSRF
Doble defensa en métodos que cambian estado (`POST`, `PUT`, `PATCH`, `DELETE`), incluidos login y registro:
1. **Origen:** si viene `Origin`, debe ser igual al origen de `APP_URL`; si no viene y viene `Sec-Fetch-Site`, debe ser `same-origin` o `none`. Si no, `403 CSRF_INVALID`.
2. **Token sincronizado con firma (double-submit firmado):** `GET /api/auth/csrf` genera `r` aleatorio y setea la cookie `__Host-csrf` / `csrf` (`HttpOnly`, `SameSite=Lax`, `Path=/`, sesión de navegador) con `r.firma`, donde `firma = HMAC-SHA256(COOKIE_SECRET, r + "|" + (tokenHash de la sesión o "anon"))`. Devuelve `{ csrfToken: "r.firma" }`. El cliente lo envía en `X-CSRF-Token`. El servidor exige header == cookie y firma válida para la sesión actual.
- Login y logout limpian la cookie `csrf` (el token queda ligado a la sesión anterior). El frontend vuelve a pedir el token; ante `403 CSRF_INVALID` lo renueva y reintenta **una** vez.
- Exentos: métodos seguros (`GET`, `HEAD`, `OPTIONS`); los `GET` nunca cambian estado (el callback de Google se protege con `state`).

### Límite de intentos
`@nestjs/throttler`, contadores en PostgreSQL (0.9.0): ventana deslizante, clave guardada como HMAC, compartidos entre instancias. Si no se puede contar, el pedido se rechaza con `500 INTERNAL_ERROR` (los endpoints de Google, que son navegaciones, redirigen con `error=google_failed`). IP real con `TRUST_PROXY`. Respuesta `429 RATE_LIMITED` con `Retry-After`. Alcances: por IP, por IP+email y **por usuario** (solo pedidos con sesión, sume la IP que sea). Orden de los guards: CSRF, sesión, límite, roles; así un pedido sin sesión a un endpoint privado responde 401 sin gastar ningún contador.

| Endpoint | Límites |
|---|---|
| `POST /auth/login` | 5 / 1 min por IP+email · 20 / 15 min por IP |
| `POST /auth/register` | 5 / 1 h por IP |
| `POST /auth/email/resend` | 3 / 1 h por IP+email · 10 / 1 h por IP |
| `POST /auth/password/forgot` | 3 / 1 h por IP+email · 10 / 1 h por IP |
| `POST /auth/password/reset`, `POST /auth/email/verify`, `POST /auth/email/change/confirm` | 10 / 15 min por IP (cada uno con su contador) |
| `POST /auth/email/change` | 5 / 15 min por IP · 5 / 15 min por usuario (cuentan también las contraseñas erradas) |
| `GET /auth/google`, `/auth/google/callback` | 20 / 15 min por IP |

### Tokens de un solo uso (verificación, recuperación y cambio de email)
- 32 bytes aleatorios base64url; se guarda el SHA-256. Vencen: verificación `EMAIL_VERIFICATION_TTL_HOURS` (24), recuperación `PASSWORD_RESET_TTL_MINUTES` (30), cambio de email `EMAIL_CHANGE_TTL_MINUTES` (60).
- Emitir uno nuevo borra los anteriores del mismo tipo y usuario, usados o no.
- Consumo atómico: `updateMany where { tokenHash, type, usedAt: null, expiresAt > now } set usedAt = now`; si no afecta 1 fila → `400 INVALID_OR_EXPIRED_TOKEN` (mismo error para inexistente, usado o vencido).
- Los enlaces apuntan al **frontend** (`APP_URL/verify-email?token=…`, `APP_URL/reset-password?token=…`, `APP_URL/confirm-email-change?token=…`), que hace `POST` a la API. Así los escáneres de correo que abren enlaces no consumen el token.
- Verificar email exige token **y contraseña** de la cuenta. Orden: validar el token (si no sirve, 400), comprobar la contraseña (si no coincide o la cuenta no tiene, `401 INVALID_CREDENTIALS` y el token **no** se consume), y recién entonces consumirlo. Quien no conozca la contraseña (por ejemplo, porque un tercero registró su email) usa "recuperar contraseña", que define la propia y marca el email verificado.
- Verificar email no inicia sesión. Restablecer contraseña marca el email como verificado (prueba control del correo), borra todas las sesiones, anula los demás tokens de recuperación y avisa a la persona por correo.

### Cambio de email
- `POST /auth/email/change` exige sesión y la contraseña actual. Sin contraseña (cuenta creada con Google) → `403 FORBIDDEN`: primero se crea una con "recuperar contraseña". Contraseña errada → `401 INVALID_CREDENTIALS`.
- Con la contraseña correcta responde siempre `202 AcceptedResponse`, esté libre la dirección, sea de otra cuenta o la actual. Después de responder emite el token (reemplaza el pedido anterior, también cuando la dirección no sirve) y solo si está libre envía el enlace, **a la dirección nueva**.
- `POST /auth/email/change/confirm` es pública: exige el token del enlace **y la contraseña** de la cuenta, con el mismo orden que verificar email (token, contraseña y recién entonces consumo; contraseña errada → `401 INVALID_CREDENTIALS` sin consumir). Así nadie hace que el dueño de una dirección confirme una cuenta con una contraseña ajena. En una transacción cambia el email, lo marca verificado, borra las demás sesiones y anula los tokens pendientes (verificación, recuperación y cambio). Si la dirección se ocupó mientras tanto → `400 INVALID_OR_EXPIRED_TOKEN`, sin cambiar nada. Después avisa a la dirección **anterior**.
- La cuenta de Google vinculada sigue vinculada (se reconoce por `sub`, no por email).
- Toda escritura decidida sobre un email o un hash leídos antes (emitir un token, crear una sesión, vincular Google, promover al admin) los compara bajo el bloqueo del usuario y no escribe si cambiaron.

### Respuestas que no revelan existencia de cuentas
- `register`, `email/resend` y `password/forgot` responden siempre `202` con el mismo cuerpo, y el trabajo pesado (hash, envío) se hace igual en todos los casos.
- Registro con email existente: no cambia la cuenta. Si está verificada, se envía un aviso "ya tenés cuenta, iniciá sesión o recuperá la contraseña"; si no, se reenvía la verificación.
- `login` con contraseña correcta pero email sin verificar → `403 EMAIL_NOT_VERIFIED` (solo revela algo a quien ya conoce la contraseña).

### OAuth Google (OIDC, código + PKCE)
- `openid-client` 6 con discovery de `https://accounts.google.com`. Scopes `openid email profile`.
- `GET /api/auth/google?returnTo=/ruta`: genera `state`, `nonce` y `code_verifier` (PKCE S256). Los guarda en la cookie `__Host-oauth` / `oauth` (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=600`) con valor `base64url(json).HMAC(COOKIE_SECRET)`. Redirige a Google.
- `returnTo` solo se acepta si empieza con `/` y no con `//` ni `/\` (evita open redirect), no tiene caracteres de control y no supera 1024 bytes; si no, `/`.
- `GET /api/auth/google/callback`: verifica firma y vencimiento de la cookie, `state`, intercambia el código con el `code_verifier`, valida el ID token (firma, `iss`, `aud`, `exp`, `nonce`). Borra la cookie `oauth` siempre.
- **Reglas de vinculación (anti-secuestro):**
  1. Existe `OAuthAccount(google, sub)` → inicia sesión con ese usuario (aunque el email de Google haya cambiado; el email local no se modifica).
  2. Si no, y `email_verified !== true` → rechaza (`google_email_not_verified`). Nunca se crea ni vincula con un email no verificado por Google.
  3. Si no, busca `User` por email normalizado:
     - **No existe** → crea `User` (`emailVerifiedAt = now`, `passwordHash = null`, rol `user`) + `OAuthAccount`.
     - **Existe y está verificado** → crea `OAuthAccount` y vincula **solo si Google es autoritativo para el email**: el email termina en `@gmail.com`, o el ID token trae `hd` igual al dominio del email (comparación sin distinguir mayúsculas). Si no lo es, no vincula ni crea sesión y rechaza (`google_link_requires_password`).
     - **Existe y NO está verificado** → posible pre-registro de un atacante: vincula, marca verificado, **anula `passwordHash`**, borra todas las sesiones y tokens pendientes. El dueño real puede definir contraseña con "recuperar contraseña".
     - **Ya tiene otra cuenta Google vinculada** (otro `sub`) → rechaza (`google_account_conflict`).
     - Al vincular Google a una cuenta que ya existía, se avisa a su dueño por correo.
  4. Crea sesión (misma cookie que el login) y redirige a `APP_URL + returnTo`.
- Errores del callback: redirige a `APP_URL/login?error=<code>` con `code` en `google_failed`, `google_email_not_verified`, `google_account_conflict`, `google_disabled`, `google_link_requires_password`, `google_rate_limited`. Nunca muestra detalles técnicos.
- Al superar el rate limit, `/auth/google` y `/auth/google/callback` responden `302 APP_URL/login?error=google_rate_limited` con `Retry-After` (no JSON, porque son navegaciones del navegador). El callback borra la cookie `oauth` también en este caso.
- Si faltan `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`, Google queda deshabilitado: `GET /auth/config` informa `googleEnabled: false` y el frontend oculta el botón.

### Roles
- `user` (por defecto) y `admin`. `@Roles('admin')` + `RolesGuard` (después de `SessionGuard`) → `403 FORBIDDEN`.
- Primer admin: `npm run seed:admin -w backend` con `ADMIN_EMAIL` y `ADMIN_PASSWORD`; crea el usuario verificado como admin. Si existe y no es admin o no está verificado, lo promueve **redefiniendo la contraseña** con `ADMIN_PASSWORD`, lo marca verificado y borra sus sesiones y tokens. Si ya es admin verificado no cambia nada (e informa que `ADMIN_PASSWORD` se ignora). Idempotente. En producción no acepta la contraseña de `.env.example`.
- Frontend: `RequireRole` en la ruta padre `/admin`; la autorización real es la del backend.

## Endpoints (entrada, salida, errores)

Prefijo global `/api`. JSON. Esquemas en `contract/src/` (nombres entre paréntesis). Todos los `POST` exigen CSRF.

### Formato de error
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Human readable", "details": [{ "path": "email", "message": "Invalid email address" }] } }
```
`details` solo en `VALIDATION_ERROR`. Códigos (`errorCodeSchema`): `VALIDATION_ERROR` 400, `INVALID_OR_EXPIRED_TOKEN` 400, `UNAUTHENTICATED` 401, `INVALID_CREDENTIALS` 401, `EMAIL_NOT_VERIFIED` 403, `CSRF_INVALID` 403, `FORBIDDEN` 403, `NOT_FOUND` 404, `PAYLOAD_TOO_LARGE` 413, `UNSUPPORTED_MEDIA_TYPE` 415, `RATE_LIMITED` 429, `INTERNAL_ERROR` 500. Un filtro global traduce toda excepción a este formato; los 500 no exponen detalles y se loguean.

### Tipos comunes
- `PublicUser` (`publicUserSchema`): `{ id: string, email: string, role: "user" | "admin", emailVerified: boolean, hasPassword: boolean }`
- `AcceptedResponse` (`acceptedResponseSchema`): `{ status: "accepted" }`

| Método y ruta | Auth | Entrada | Salida OK | Errores |
|---|---|---|---|---|
| `GET /health` | pública | — | `200 { status: "ok" }` | `503 { status: "unavailable" }` si la base de datos no contesta en 2 s |
| `GET /auth/config` | pública | — | `200 { googleEnabled: boolean }` | — |
| `GET /auth/csrf` | pública | — | `200 { csrfToken: string }` + cookie `csrf` | — |
| `POST /auth/register` | pública | `{ email, password }` (`registerSchema`) | `202 AcceptedResponse` | 400, 403 CSRF, 429 |
| `POST /auth/email/verify` | pública | `{ token, password }` (`verifyEmailSchema`, sin política de largo mínimo) | `204` | 400 `VALIDATION_ERROR` / `INVALID_OR_EXPIRED_TOKEN`, 401 `INVALID_CREDENTIALS`, 403 CSRF, 429 |
| `POST /auth/email/resend` | pública | `{ email }` (`emailOnlySchema`) | `202 AcceptedResponse` | 400, 403 CSRF, 429 |
| `POST /auth/login` | pública | `{ email, password }` (`loginSchema`, sin política de largo mínimo) | `200 { user: PublicUser }` + cookie `sid` | 400, 401 `INVALID_CREDENTIALS`, 403 `EMAIL_NOT_VERIFIED` / CSRF, 429 |
| `POST /auth/logout` | pública (idempotente) | — | `204`, limpia `sid` y `csrf` | 403 CSRF |
| `GET /auth/me` | sesión | — | `200 { user: PublicUser }` | 401 `UNAUTHENTICATED` |
| `POST /auth/password/forgot` | pública | `{ email }` | `202 AcceptedResponse` | 400, 403 CSRF, 429 |
| `POST /auth/password/reset` | pública | `{ token, password }` (`resetPasswordSchema`) | `204` | 400 `VALIDATION_ERROR` / `INVALID_OR_EXPIRED_TOKEN`, 403 CSRF, 429 |
| `POST /auth/email/change` | sesión | `{ newEmail, password }` (`changeEmailSchema`, sin política de largo mínimo) | `202 AcceptedResponse` | 400, 401 `UNAUTHENTICATED` / `INVALID_CREDENTIALS`, 403 `FORBIDDEN` / CSRF, 429 |
| `POST /auth/email/change/confirm` | pública | `{ token, password }` (`confirmEmailChangeSchema`) | `204` | 400 `VALIDATION_ERROR` / `INVALID_OR_EXPIRED_TOKEN`, 401 `INVALID_CREDENTIALS`, 403 CSRF, 429 |
| `GET /auth/google` | pública | query `returnTo?` | `302` a Google + cookie `oauth` | `302 /login?error=google_disabled` |
| `GET /auth/google/callback` | pública | query `code`, `state` (o `error`) | `302 APP_URL+returnTo` + cookie `sid` | `302 /login?error=…` (ver Google) |
| `GET /admin/ping` | sesión + `admin` | — | `200 { ok: true }` | 401, 403 `FORBIDDEN` |

Swagger: `/api/docs` solo con `NODE_ENV=development`.

## Variables de entorno

`.env.example` en `auth-login/` (una sola para el ejemplo con Compose). Backend valida al arrancar con Zod (`backend/src/config/env.schema.ts`) y falla con mensaje claro.

| Variable | Ejemplo / defecto | Requerida | Uso |
|---|---|---|---|
| `NODE_ENV` | `development` | sí | `production` exige `COOKIE_SECURE=true`, URLs con `https`, un `COOKIE_SECRET` que no sea el de `.env.example` y `TRUST_PROXY` distinto de `true` |
| `PORT` | `3000` | no | Puerto del backend |
| `DATABASE_URL` | `postgresql://auth:auth@localhost:5432/auth_login` | sí | Prisma |
| `APP_URL` | `http://localhost:5173` | sí | Origen público del frontend: enlaces de correo, chequeo de `Origin`, redirects |
| `COOKIE_SECRET` | 32+ caracteres aleatorios | sí | HMAC de cookies `csrf` y `oauth` |
| `COOKIE_SECURE` | `false` | sí | `true` en producción (activa prefijo `__Host-`) |
| `TRUST_PROXY` | `false` | no | Número de saltos detrás de un proxy. `true` confía en cualquiera: solo para pruebas |
| `SESSION_TTL_DAYS` | `30` | no | Vencimiento absoluto |
| `SESSION_IDLE_DAYS` | `7` | no | Vencimiento por inactividad |
| `EMAIL_VERIFICATION_TTL_HOURS` | `24` | no | |
| `PASSWORD_RESET_TTL_MINUTES` | `30` | no | |
| `EMAIL_CHANGE_TTL_MINUTES` | `60` | no | |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` | `localhost` / `1025` / `false` | sí | Mailpit en local |
| `SMTP_USER` / `SMTP_PASS` | vacío | no | Proveedor real |
| `MAIL_FROM` | `"App <no-reply@example.com>"` | sí | |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | vacío | no | Sin ellas Google se deshabilita |
| `GOOGLE_REDIRECT_URI` | `http://localhost:5173/api/auth/google/callback` | si hay Google | Debe coincidir con la consola de Google |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | — | solo seed | No las usa el servidor |
| `API_PROXY_TARGET` (frontend, Vite) | `http://localhost:3000` | no | En Compose: `http://api:3000` |

El frontend llama siempre a rutas relativas `/api/...` (mismo origen): en desarrollo vía proxy de Vite, en producción vía el proxy o hosting de la app. Sin CORS. Si una app necesita API en otro origen, debe habilitar CORS con credenciales y revisar `SameSite` (limitación documentada).

## Carpetas y dueños

```
reusable-components/                   (repo público JoseMcmW/reusable-components)
├── .gitignore, .gitattributes         devops
├── CATALOG.md                         devops
├── .github/workflows/auth-login.yml   devops — corre solo si cambia auth-login/**
└── auth-login/
    ├── .squad/                        arquitecto / orquestador
    ├── package.json, package-lock.json, .nvmrc, .env.example   devops (workspaces: contract, backend, frontend, e2e)
    ├── compose.yaml                   devops
    ├── README.md, CHANGELOG.md        devops; cada rol aporta su sección
    ├── contract/                      backend (cambios de esquemas requieren aprobación del arquitecto)
    │   └── src/ auth.ts, user.ts, errors.ts, common.ts, index.ts
    ├── backend/                       backend (Dockerfile: devops)
    │   ├── prisma/ schema.prisma, migrations/, seed-admin.ts
    │   ├── src/
    │   │   ├── main.ts, app.module.ts
    │   │   ├── config/                env.schema.ts, config.module.ts
    │   │   ├── common/                errors/ (filtro, códigos), csrf/, guards/ (session, roles), decorators/ (public, roles, current-user), openapi/, prisma/
    │   │   ├── modules/
    │   │   │   ├── auth/              (módulo de ejemplo, ver abajo)
    │   │   │   ├── mail/              application/mail.port.ts, data/smtp-mail.adapter.ts, templates/
    │   │   │   ├── admin/             http/admin.controller.ts
    │   │   │   └── health/
    │   └── test/                      e2e de API con Supertest (*.e2e-spec.ts)
    ├── frontend/                      frontend (Dockerfile: devops)
    │   └── src/
    │       ├── app/                   providers, router.tsx, routes.ts (paths), layouts/ (PublicLayout, ProtectedLayout, RequireRole)
    │       ├── features/auth/         api/, hooks/, components/, pages/, schemas (re-export de contract), index.ts
    │       ├── features/home/         página protegida (email + salir), página /admin
    │       └── shared/                ui/ (shadcn), lib/http.ts (axios + CSRF), hooks/
    └── e2e/                           QA (Playwright; lee correos por la API de Mailpit)
```

## Módulo de ejemplo: `auth` (nivel estándar)

```
backend/src/modules/auth/
├── auth.module.ts
├── http/
│   ├── auth.controller.ts            register, email/*, login, logout, me, password/*, csrf, config
│   ├── google.controller.ts          google, google/callback
│   └── session-cookie.ts             set/clear de cookies (atributos centralizados)
├── application/
│   ├── registration.service.ts       H1, H2
│   ├── login.service.ts              H3
│   ├── password-reset.service.ts     H5
│   ├── google-login.service.ts       H4: reglas de vinculación
│   ├── session.service.ts            crear, validar, revocar
│   ├── one-time-token.service.ts     emitir y consumir
│   ├── password-hasher.ts            interfaz + implementación argon2id
│   └── google-oidc.port.ts           interfaz (implementación con openid-client en data/)
├── data/
│   ├── user.repository.ts, session.repository.ts, auth-token.repository.ts, oauth-account.repository.ts
│   └── google-oidc.client.ts
└── *.spec.ts junto a cada servicio
```

Patrón de controller (Zod nativo de Nest 12):
```ts
import { Body, Controller, HttpCode, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { loginSchema, type LoginInput, type PublicUser } from '@auth-login/contract';
import { Public } from '../../../common/decorators/public.js';
import { LoginService } from '../application/login.service.js';
import { setSessionCookie } from './session-cookie.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly login: LoginService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  async signIn(@Body({ schema: loginSchema }) input: LoginInput, @Res({ passthrough: true }) res: Response): Promise<{ user: PublicUser }> {
    const { user, sessionToken } = await this.login.execute(input);
    setSessionCookie(res, sessionToken);
    return { user };
  }
}
```
Reglas: controllers sin lógica de negocio; Prisma solo en `data/`; Google y SMTP detrás de interfaces (`GoogleOidcPort`, `MailPort`) para testear con dobles.

## Cómo se integra en una app nueva
1. Copiar `auth-login/contract`, `backend` y `frontend` (o sus partes) al proyecto; anotar origen y versión en `decisiones.md` del proyecto.
2. Backend: importar `AuthModule`, `MailModule` y los guards globales (`SessionGuard`, `CsrfGuard`, throttler) en el `AppModule`; agregar los modelos Prisma al schema de la app y generar una migración.
3. Frontend: montar las rutas de `features/auth` en el router, envolver la app con `QueryClientProvider`, usar `ProtectedLayout`/`RequireRole` en las rutas privadas y `shared/lib/http.ts` como cliente.
4. Configurar variables (`.env.example`), SMTP real y credenciales de Google con el redirect `https://<app>/api/auth/google/callback`.
5. Personalizar: textos y plantillas de correo (`mail/templates`), tokens de tema de Tailwind, TTLs por variables, ruta post-login.
6. En producción: `COOKIE_SECURE=true`, HTTPS, frontend y API bajo el mismo origen, `TRUST_PROXY` según el hosting, una instancia (o cambiar el storage del throttler).
7. Revisar dependencias desactualizadas y vulnerabilidades antes de adoptarlo.
