# auth-login 0.1.0

Login listo para copiar a una app nueva, para no volver a planificarlo ni programarlo:

- Registro con email y contraseña, verificación de email y reenvío.
- Login, logout y sesión en el servidor (cookie), protección CSRF y límite de intentos.
- Recuperación de contraseña.
- Login con Google (OpenID Connect, código + PKCE). **Probado solo contra dobles y un proveedor falso: nunca con credenciales reales.**
- Roles `user` y `admin`, con guard en el backend, ruta protegida en el frontend y seed del primer admin.
- Interfaz completa (tema oscuro, textos en español) y un modo para desarrollarla sin backend.

Contenido:

- [Stack](#stack)
- [Instalación y arranque](#instalación-y-arranque)
- [Comandos](#comandos)
- [Variables de entorno](#variables-de-entorno)
- [Seed del administrador](#seed-del-administrador)
- [Google](#google)
- [Correo](#correo)
- [Personalización](#personalización)
- [Integrarlo en una app nueva](#integrarlo-en-una-app-nueva)
- [Producción](#producción)
- [Limitaciones y avisos](#limitaciones-y-avisos)
- [Problemas conocidos](#problemas-conocidos)

## Stack

Versiones fijadas en `package-lock.json` al publicar la 0.1.0 (2026-12-05).

| Pieza | Versión |
|---|---|
| Node.js | 26.14.0 (`.nvmrc`; `engines`: `>=26.14 <27`), npm 11 |
| TypeScript | 6.0.3 (`strict`; no usar 7: `@nestjs/swagger` 12 no lo admite) |
| NestJS | 12.6.3 (ESM), `@nestjs/swagger` 12.1.3, `@nestjs/throttler` 6.8.0 |
| Prisma | 7.10.1 (no actualizar a la 8 mientras sea release candidate) |
| PostgreSQL | 18.7 |
| Zod | 4.6.7 |
| argon2 / openid-client / nodemailer | 0.45.2 / 6.9.1 / 10.6.3 |
| React / React Router | 19.3.1 / 8.5.3 |
| Vite / Tailwind CSS | 8.4.1 / 4.3.5 |
| TanStack Query / React Hook Form / axios | 5.108.4 / 7.92.0 / 1.22.0 |
| Vitest / MSW / Playwright | 5.1.2 / 3.0.8 / 1.65.2 |
| Mailpit (solo local) | v1.34.1 |

Estructura:

```
auth-login/
├── contract/    esquemas y tipos Zod compartidos (única fuente del contrato HTTP)
├── backend/     API NestJS + Prisma (src/modules/auth, mail, admin, health)
├── frontend/    React + Vite (src/app, src/features/auth, src/features/home, src/shared)
├── e2e/         suite Playwright
└── compose.yaml entorno local
```

## Instalación y arranque

Requisitos: Git y Docker con Compose v2. No hace falta Node instalado para levantar la app.

Desde PowerShell:

```powershell
git clone https://github.com/JoseMcmW/reusable-components.git
cd reusable-components\auth-login
Copy-Item .env.example .env
docker compose up -d --build --wait
```

El primer arranque tarda varios minutos: descarga imágenes e instala dependencias dentro de los contenedores. (`docker compose up`, sin `-d`, también sirve y deja los logs en la terminal; los pasos siguientes van entonces en otra.)

**Paso obligatorio: aplicar las migraciones.** No se aplican solas al arrancar. Hacelo la primera vez y cada vez que haya una migración nueva:

```powershell
docker compose exec api npm run db:migrate -w backend
```

Opcional, crear el administrador (usa `ADMIN_EMAIL` y `ADMIN_PASSWORD` de `.env`):

```powershell
docker compose exec api npm run seed:admin -w backend
```

| Qué | Dónde |
|---|---|
| Aplicación | http://localhost:5173 |
| Correos enviados (Mailpit) | http://localhost:8025 |
| API (salud) | http://localhost:3000/api/health |
| Swagger (solo `NODE_ENV=development`) | http://localhost:3000/api/docs |
| PostgreSQL | `localhost:5432` |

Para probar: registrate, abrí el correo en Mailpit, seguí el enlace (pide la contraseña) e iniciá sesión.

Los puertos se publican solo en `127.0.0.1`. Se cambian en `.env`; si cambiás `WEB_PORT`, cambiá también `APP_URL` y `GOOGLE_REDIRECT_URI`. Para tener dos copias levantadas a la vez, usá un `COMPOSE_PROJECT_NAME` y puertos distintos.

```powershell
docker compose logs -f api web   # logs
docker compose up -d             # volver a crear los contenedores tras cambiar .env
docker compose down              # apagar y conservar la base
docker compose down --volumes    # apagar y BORRAR la base y las dependencias instaladas
```

Las dependencias viven en volúmenes. Si cambia `package-lock.json`, reiniciá con `docker compose restart api web` (reinstalan al arrancar). `docker compose restart` no relee `.env`: para eso, `docker compose up -d`.

## Comandos

`typecheck`, `test` y `build` de backend y frontend importan el paquete `contract` **compilado**: sin `npm run build -w contract` fallan. Los contenedores `api` y `web` lo compilan al arrancar; si cambiás `contract/`, recompilalo (o reiniciá `api` y `web`).

### Con los contenedores levantados

```powershell
# Si cambiaste contract/
docker compose exec api npm run build -w contract
docker compose exec web npm run build -w contract

docker compose exec api npm run lint -w backend
docker compose exec api npm run typecheck -w backend
docker compose exec web npm run lint -w frontend
docker compose exec web npm run typecheck -w frontend
docker compose exec web npm run test -w frontend
docker compose exec api npm run test -w contract
```

Los tests del backend usan una base real. Para no mezclarlos con tus datos, creá una aparte (una sola vez el `createdb`):

```powershell
$testDb = "DATABASE_URL=postgresql://auth:auth@db:5432/auth_login_test"
docker compose exec db createdb -U auth auth_login_test
docker compose exec -e $testDb api npm run db:migrate -w backend
docker compose exec -e $testDb api npm run test -w backend
```

### Con Node 26.14 en el host

```powershell
npm ci
npm run build -w contract
npm run lint
npm run typecheck
npm test              # necesita PostgreSQL (DATABASE_URL) con las migraciones aplicadas
npm run build
```

Para correr la API y la web fuera de Docker: `docker compose up -d db mail`, y después `npm run db:migrate -w backend`, `npm run dev -w backend` y, en otra terminal, `npm run dev -w frontend`. El backend, el seed y Prisma leen `auth-login/.env`.

Migración nueva tras cambiar `backend/prisma/schema.prisma`: `npm run db:migrate:new -w backend`.

### Interfaz sin backend (`dev:mock`)

MSW responde `/api` dentro del navegador. Con Node en el host:

```powershell
npm ci
npm run build -w contract
npm run dev:mock -w frontend
```

Solo con Docker (queda en http://localhost:5174). Usa un proyecto Compose aparte para no reinstalar las dependencias del entorno de desarrollo:

```powershell
docker compose -p auth-login-mock run --rm --no-deps -p 127.0.0.1:5174:5174 web sh -c "npm ci -w contract -w frontend --include-workspace-root && npm run build -w contract && npm run dev:mock -w frontend -- --host 0.0.0.0 --port 5174"
# Al terminar
docker compose -p auth-login-mock down --volumes
```

Entradas especiales del imitador (`frontend/src/mocks/handlers.ts`): la contraseña `wrong-password` falla en login y verificación; los emails que empiezan con `unverified`, `limited` o `admin` simulan cuenta sin verificar, límite de intentos o rol admin; el token `valid-token` es el único válido en los enlaces. El estado dura lo que dure la pestaña. Es una imitación: no reemplaza probar contra la API.

### Tests end to end

Necesitan Docker y cualquier Node reciente en el host (el script no instala nada):

```powershell
node e2e/run.mjs           # o npm run test:e2e
node e2e/run.mjs --keep    # deja el entorno levantado para investigar un fallo
```

Levanta un proyecto Compose propio (`auth-login-e2e`, configurable con `E2E_PROJECT`; **borra sus contenedores y volúmenes**), sin puertos en el host, aplica migraciones, crea dos admins de prueba (`e2e/test-accounts.json`) y corre dos suites en el contenedor de Playwright: `app` (sin Google) y `google` (flujo completo contra un proveedor OIDC falso, `e2e/support/fake-oidc.mjs`). Reportes en `e2e/playwright-report/`.

- Detené antes el entorno de desarrollo (`docker compose down`): ambos montan la misma carpeta y compilan sobre ella.
- El entorno E2E fuerza `TRUST_PROXY=true` para simular un cliente distinto por test. Es solo para pruebas.

## Variables de entorno

Una sola plantilla, `.env.example`. El backend valida al arrancar y termina con el nombre de la variable que falta o está mal. `.env` está ignorado por git.

| Variable | Valor en `.env.example` | Requerida | Uso |
|---|---|---|---|
| `NODE_ENV` | `development` | sí | `production` exige `COOKIE_SECURE=true` y desactiva Swagger |
| `PORT` | `3000` | no | Puerto del backend |
| `DATABASE_URL` | `postgresql://auth:auth@localhost:5432/auth_login` | sí | PostgreSQL |
| `APP_URL` | `http://localhost:5173` | sí | Origen público del frontend: enlaces de correo, control de `Origin` y redirects |
| `COOKIE_SECRET` | valor de desarrollo | sí | 32 caracteres o más; firma las cookies `csrf` y `oauth`. **Generá uno propio** |
| `COOKIE_SECURE` | `false` | sí | `true` en producción (cookies `Secure` con prefijo `__Host-`) |
| `TRUST_PROXY` | `false` | no | Número de proxies delante de la API (ver [avisos](#limitaciones-y-avisos)) |
| `SESSION_TTL_DAYS` | `30` | no | Vencimiento absoluto de la sesión |
| `SESSION_IDLE_DAYS` | `7` | no | Vencimiento por inactividad |
| `EMAIL_VERIFICATION_TTL_HOURS` | `24` | no | Vida del enlace de verificación |
| `PASSWORD_RESET_TTL_MINUTES` | `30` | no | Vida del enlace de recuperación |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | `localhost`, `1025`, `false` | sí | Servidor de correo |
| `SMTP_USER`, `SMTP_PASS` | vacío | no | Credenciales SMTP |
| `MAIL_FROM` | `App <no-reply@example.com>` | sí | Remitente |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | vacío | no | **Van juntas**: con una sola, la API no arranca. Sin ambas, Google queda deshabilitado |
| `GOOGLE_REDIRECT_URI` | `http://localhost:5173/api/auth/google/callback` | si hay Google | Igual a la registrada en Google |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | valores de desarrollo | solo seed | El servidor no las lee |
| `API_PROXY_TARGET` | `http://localhost:3000` | no | Destino del proxy `/api` de Vite |
| `COMPOSE_PROJECT_NAME`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | | no | Solo Compose |
| `DB_PORT`, `MAILPIT_SMTP_PORT`, `MAILPIT_UI_PORT`, `API_PORT`, `WEB_PORT` | `5432`, `1025`, `8025`, `3000`, `5173` | no | Puertos en el host |
| `CHOKIDAR_USEPOLLING` | `true` | no | Recarga sobre carpetas montadas desde Windows |

Dentro de Compose, `NODE_ENV`, `PORT`, `DATABASE_URL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` y `API_PROXY_TARGET` están fijados en `compose.yaml` y lo que diga `.env` no los cambia.

## Seed del administrador

```powershell
docker compose exec api npm run seed:admin -w backend
# o con otros valores
docker compose exec -e ADMIN_EMAIL=otra@example.com -e ADMIN_PASSWORD=<contraseña> api npm run seed:admin -w backend
```

Requiere las migraciones aplicadas. La contraseña cumple la misma política que el registro (12 a 128 caracteres).

- Si el usuario no existe, lo crea verificado y con rol `admin`.
- Si existe y no es admin o no está verificado, lo promueve y **redefine su contraseña**, lo marca verificado y borra sus sesiones y enlaces pendientes.
- Si ya es admin verificado, no cambia nada (ignora `ADMIN_PASSWORD`). Se puede repetir sin riesgo; para cambiar la contraseña de un admin, usá "recuperar contraseña".

Si cambiaste `.env`, ejecutá antes `docker compose up -d` para que `api` reciba los valores nuevos.

## Google

### Crear las credenciales

En [Google Cloud Console](https://console.cloud.google.com/) (los nombres de los menús pueden cambiar):

1. Creá o elegí un proyecto.
2. Configurá la pantalla de consentimiento OAuth (nombre de la app, email de contacto; mientras esté en modo de prueba, agregá tus usuarios de prueba). Solo se piden los scopes `openid email profile`.
3. En credenciales, creá un **ID de cliente de OAuth** de tipo **aplicación web**.
4. Agregá como **URI de redireccionamiento autorizado** `http://localhost:5173/api/auth/google/callback` (en producción, `https://<tu-dominio>/api/auth/google/callback`). La URI apunta al origen del frontend, no al puerto de la API.
5. Copiá el ID y el secreto a `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` en `.env`, revisá `GOOGLE_REDIRECT_URI` y ejecutá `docker compose up -d`.

Con las credenciales puestas aparece el botón "Continuar con Google". La API necesita salida a `accounts.google.com` y a los demás servidores de Google.

> Esta integración **no se probó con credenciales reales**. La verifican los tests del backend con un doble y la suite E2E `google` con un proveedor falso. Probala de punta a punta antes de publicar.

### Reglas de vinculación

Evitan que alguien se quede con la cuenta de otro:

1. Si la cuenta de Google (su identificador `sub`) ya está vinculada, entra a ese usuario, aunque su email en Google haya cambiado.
2. Si no, y Google no informa el email como verificado, se rechaza: no se crea ni se vincula nada.
3. Si no hay usuario con ese email, se crea (verificado, sin contraseña).
4. Si hay un usuario **verificado**, se vincula solo si Google es autoritativo para la dirección: termina en `@gmail.com`, o el dominio de Google Workspace de la cuenta (`hd`) es el del email. En otro caso se rechaza y la persona entra con su contraseña. `googlemail.com` **no** cuenta como autoritativo.
5. Si hay un usuario **sin verificar** (pudo registrarlo un tercero), se vincula, se marca verificado, **se anula su contraseña** y se borran sus sesiones y enlaces pendientes. El dueño puede definir otra con "recuperar contraseña".
6. Si el usuario ya tiene vinculada otra cuenta de Google, se rechaza.

La versión 0.1.0 no permite vincular ni desvincular Google desde la interfaz.

## Correo

En local, Mailpit recibe todo y no envía nada afuera. En producción, apuntá a un proveedor SMTP (se elige en cada app):

- `SMTP_SECURE=true` para TLS implícito (habitualmente el puerto 465).
- `SMTP_SECURE=false` para puertos con STARTTLS (habitualmente 587). Si hay `SMTP_USER`, STARTTLS es obligatorio: las credenciales no viajan en claro. Sin usuario, el cifrado es solo oportunista.
- `MAIL_FROM` con un dominio verificado en el proveedor; configurá SPF, DKIM y DMARC.
- `APP_URL` debe ser la URL pública real: con ella se arman los enlaces (`/verify-email?token=…`, `/reset-password?token=…`).

El envío se hace después de responder, en una cola en memoria, sin reintentos: si falla queda solo un error en el log (sin la dirección) y la persona tiene que volver a pedir el correo. El envío real con un proveedor no está probado.

## Personalización

| Qué | Dónde |
|---|---|
| Colores, radios, tipografía y punto de quiebre | tokens en `frontend/src/index.css` (solo tema oscuro) |
| Panel de marca de las pantallas de acceso | `frontend/src/app/layouts/BrandPanel.tsx`, pensado para reemplazarse |
| Título y favicon | `frontend/index.html` |
| Textos de la interfaz | páginas y componentes de `frontend/src/features/`, `features/auth/lib/messages.ts` y `oauth-errors.ts`, `shared/lib/error-messages.ts` |
| Plantillas de correo | `backend/src/modules/mail/templates/auth-emails.ts` |
| Pantalla posterior al login | `features/home/pages/HomePage.tsx` (la ruta `/`); rutas en `app/routes.ts` y `app/router.tsx` |
| Duración de sesiones y enlaces | variables de entorno |
| Límites de intentos | `backend/src/common/rate-limit/rate-limit.ts` |
| Política de contraseña | `contract/src/common.ts` |
| Roles | `contract/src/`, `backend/prisma/schema.prisma` (con migración) y `RequireRole` |

Si cambiás las rutas `/verify-email` o `/reset-password`, cambialas también en `backend/src/modules/mail/application/auth-mailer.ts`; si cambiás textos, actualizá los tests y la suite E2E que los buscan.

Límites actuales:

| Endpoint | Límite |
|---|---|
| Login | 5 por minuto por IP + email y 20 cada 15 min por IP |
| Registro | 5 por hora por IP |
| Reenvío de verificación y "olvidé mi contraseña" | 3 por hora por IP + email y 10 por hora por IP |
| Verificar email y restablecer contraseña | 10 cada 15 min por IP |
| Endpoints de Google | 20 cada 15 min por IP (al superarlo redirigen al login) |

## Integrarlo en una app nueva

### A. La app arranca desde este componente (lo más simple)

1. Copiá la carpeta `auth-login/` al repositorio nuevo, sin `node_modules`, `dist` ni `.env` (un clon limpio ya cumple). Anotá el origen y la versión (`auth-login-v0.1.0`).
2. Copiá también `.gitignore` y `.gitattributes` de la raíz de `reusable-components`, y `.github/workflows/auth-login.yml` (ajustá rutas y nombre).
3. `Copy-Item .env.example .env`, ajustá `COMPOSE_PROJECT_NAME`, y seguí [Instalación y arranque](#instalación-y-arranque).
4. [Personalizá](#personalización) y agregá tus módulos en `backend/src/modules/` y `frontend/src/features/`.

### B. Sumarlo a una app existente (NestJS + React)

1. Copiá `contract/` como workspace (o paquete) de tu proyecto.
2. Backend: copiá `src/common/`, `src/config/`, `src/modules/auth/`, `src/modules/mail/` (y `admin/` si querés el ejemplo). Importá en tu `AppModule` lo mismo que `src/app.module.ts`, incluidos los guards globales **en ese orden** (CSRF, límite de intentos, sesión, roles). Con `SessionGuard` global, todo endpoint exige sesión salvo los marcados `@Public()`.
3. Aplicá lo que hace `src/app.setup.ts` y `src/main.ts`: prefijo `api`, `trust proxy`, `cookie-parser`, pipe de validación, filtro de errores y hooks de apagado.
4. Agregá los modelos de `prisma/schema.prisma` a tu esquema, generá la migración y traé `src/cli/seed-admin.ts` y `prisma/seed-admin.ts`. El backend es ESM.
5. Frontend: copiá `src/features/auth/`, `src/shared/`, los layouts y `src/app/routes.ts`; montá las rutas como en `app/router.tsx`, envolvé la app con `QueryClientProvider` usando `app/query-client.ts`, y usá `shared/lib/http.ts` como único cliente de la API. Necesita Tailwind 4 con los tokens de `index.css` y el alias `@`.
6. Serví frontend y API en el **mismo origen** (`/api` detrás de un proxy).
7. Configurá variables, SMTP y Google; revisá dependencias desactualizadas y vulnerabilidades antes de adoptarlo.

La opción B no se ensayó sobre un proyecto real: es la guía de qué piezas dependen entre sí.

## Producción

El componente no incluye deploy. Hay Dockerfiles multietapa; necesitan el contexto adicional `workspace` (un hosting que solo admita un contexto necesita otro Dockerfile). Desde `auth-login/`:

```powershell
docker build -f backend/Dockerfile --target prod --build-context workspace=. -t auth-api backend
docker build -f backend/Dockerfile --target build --build-context workspace=. -t auth-api-build backend
docker build -f frontend/Dockerfile --target prod --build-context workspace=. -t auth-web frontend
```

- **Migraciones**, antes de publicar cada versión, con la imagen `build` (`--env-file` con tus variables de producción, fuera del repo):
  ```powershell
  docker run --rm --env-file prod.env auth-api-build npm run db:migrate -w backend
  ```
- **API**: `docker run --env-file prod.env -p 3000:3000 auth-api`.
- **Primer admin**, con `ADMIN_EMAIL` y `ADMIN_PASSWORD` en el entorno:
  ```powershell
  docker run --rm --env-file prod.env -e ADMIN_EMAIL=admin@tu-dominio.com -e ADMIN_PASSWORD=<contraseña> auth-api npm run seed:admin
  ```
- **Web**: la imagen sirve solo los archivos estáticos en el puerto 8080 (con fallback de SPA). `/api` responde 404 ahí: el proxy o el hosting que va delante tiene que enviar `/api` a la API bajo el mismo dominio.
- `docker run --env-file` toma las comillas como parte del valor: en ese archivo escribí `MAIL_FROM` sin comillas.

Antes de publicar:

- `NODE_ENV=production`, `COOKIE_SECURE=true`, HTTPS.
- `COOKIE_SECRET` aleatorio y propio, contraseña de base de datos real, SMTP real.
- `APP_URL` y `GOOGLE_REDIRECT_URI` con el dominio público.
- `TRUST_PROXY` con el número de saltos reales.
- Una sola instancia de la API (o cambiar el almacenamiento del límite de intentos).
- Backups de PostgreSQL: son responsabilidad de la app. Para volver atrás, redesplegá la imagen anterior; Prisma no genera migraciones inversas, así que probá cada migración con un backup a mano.

## Limitaciones y avisos

Seguridad y operación:

- **Google no está probado con credenciales reales.**
- **`TRUST_PROXY=true` permite saltear los límites por IP**: la API cree cualquier `X-Forwarded-For` que mande el cliente. En producción usá el número de saltos (por ejemplo `1`).
- Todos los límites dependen de la IP (sola o junto al email): no hay un tope global por email. Quien rote direcciones puede seguir disparando registros, reenvíos y recuperaciones.
- Los contadores del límite están en memoria: una sola instancia, y se reinician con el proceso.
- La cola de tareas posteriores a la respuesta (correos y trabajo asociado) está en memoria y **no tiene tope**; un apagado normal la espera, una caída la pierde.
- No hay limpieza periódica: sesiones y tokens vencidos se borran recién al intentar usarlos.
- Frontend y API deben compartir origen. No hay CORS; separar orígenes obliga a configurarlo con credenciales y revisar `SameSite`.
- La sesión es tan segura como su configuración: en producción son imprescindibles HTTPS y `COOKIE_SECURE=true`.

Funcionales:

- Si en otra pestaña cambia el usuario o se cierra la sesión, esta pestaña **muestra el usuario anterior** hasta que vuelve a tener el foco pasados 60 segundos desde la última comprobación, o hasta que la API responde 401.
- Sin segundo factor, passkeys, otros proveedores, panel de administración, gestión de perfil ni internacionalización. Solo tema oscuro.
- La ruta `/admin` y `GET /api/admin/ping` son un ejemplo de rol; la autorización real es la del backend.
- Las rutas de la API fuera de `/api` responden el 404 por defecto de Express (HTML), no el formato de error JSON.

Dependencias (estado al 2026-12-05):

- La imagen de producción del backend incluye `prisma`, `@prisma/engines` y `effect` aunque se instale con `npm ci --omit=dev`: son dependencia opcional (peer) de `@prisma/client`.
- `npm audit` (con dependencias de desarrollo) informa 2 avisos de severidad baja: `minimatch` 11.0.9 vía `@nestjs/cli` 12.0.15 ([GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w)). Solo afecta herramientas de desarrollo (`npm audit --omit=dev` no informa ninguna vulnerabilidad). `npm audit fix --force` propone bajar `@nestjs/cli` a 12.0.13: mejor esperar una versión nueva.
- Scripts de instalación, a revisar antes de cambiar a una versión de npm que exija aprobarlos: `prisma`, `@prisma/engines` y `argon2` son necesarios (`fsevents` solo en macOS); el de `@scarf/scarf` (dependencia de Swagger UI) es telemetría y se puede negar.
- El componente envejece: revisá versiones y vulnerabilidades antes de reutilizarlo.

## Problemas conocidos

- **`EACCES` en Linux** con un usuario cuyo uid no es 1000: los contenedores corren como uid 1000 y escriben en la carpeta montada. Usá un usuario con uid 1000 o dale permisos de escritura a la copia de trabajo (el CI usa `chmod -R a+rwX .`; no lo hagas en un equipo compartido).
- **Un import guardado antes de crear el archivo** puede dejar la recarga con el error aunque el archivo ya exista (se observó durante el desarrollo; en la verificación final backend y Vite se recuperaron solos). Si pasa, volvé a guardar el archivo que importa o ejecutá `docker compose restart api web`.
- **Windows**: la recarga usa polling; con proyectos grandes consume más CPU.
- Los avisos de Prisma sobre la versión 8 durante `db:migrate` se ignoran a propósito.
