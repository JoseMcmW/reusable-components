# auth-login 0.11.0

Login listo para copiar a una app nueva, para no volver a planificarlo ni programarlo:

- Registro con email y contraseña, verificación de email y reenvío.
- Login, logout y sesión en el servidor (cookie), protección CSRF y límite de intentos.
- Recuperación de contraseña y cambio de email (con la contraseña, al pedirlo y al confirmarlo, y un enlace a la dirección nueva).
- Login con Google (OpenID Connect, código + PKCE). **Probado solo contra dobles y un proveedor falso: nunca con credenciales reales.**
- Roles `user` y `admin`, con guard en el backend, ruta protegida en el frontend y seed del primer admin.
- Interfaz completa (tema claro y oscuro, textos en español centralizados) y un modo para desarrollarla sin backend.
- Script para crear una app con su propio nombre y [guía para traer después las correcciones](docs/new-app.md).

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

Versiones fijadas en `package-lock.json` al publicar la 0.1.0 (2026-12-05); la 0.2.0 no las cambia.

| Pieza | Versión |
|---|---|
| Node.js | 26.14.0 (`.nvmrc`; `engines`: `>=26.14 <27`), npm 11 |
| TypeScript | 6.0.3 (`strict`; no usar 7: `@nestjs/swagger` 12 no lo admite) |
| NestJS | 12.6.3 (ESM), `@nestjs/swagger` 12.1.3, `@nestjs/throttler` 6.8.0, `helmet` 9.0.0 |
| Prisma | 7.10.1 (la 8 es un cambio mayor y no está probada con este componente) |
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
├── scripts/     rename.mjs: crea una app con otro nombre
├── docs/        guía para apps nuevas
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

Necesitan Docker y cualquier Node reciente en el host (el script no instala nada). Una corrida completa tarda alrededor de 10 minutos en Windows. Leen los textos de los mismos archivos que la app.

```powershell
node e2e/run.mjs           # o npm run test:e2e
node e2e/run.mjs --keep    # deja el entorno levantado para investigar un fallo
npm run test:e2e -- ui.spec.ts            # solo ese archivo
npm run test:e2e -- session.spec.ts:88    # solo el test de esa línea
```

Mientras queden tareas, para revalidar lo que falló alcanza con filtrar. Antes de abrir el PR, corré la suite completa.

Levanta un proyecto Compose propio (`auth-login-e2e`, configurable con `E2E_PROJECT`; **borra sus contenedores y volúmenes**, por eso el script rechaza un nombre que no contenga `e2e` o que sea el del entorno de desarrollo: `auth-login` o tu `COMPOSE_PROJECT_NAME`), sin puertos en el host, aplica migraciones, crea dos admins de prueba (`e2e/test-accounts.json`) y corre tres suites en el contenedor de Playwright: `app` (sin Google), `google` (flujo completo contra un proveedor OIDC falso, `e2e/support/fake-oidc.mjs`) y `prod` (humo contra la imagen de producción de la web: falla ante cualquier violación de su `Content-Security-Policy` en los recorridos que visita, que no incluyen `/admin` ni las pantallas que sumes; `e2e/compose.prod.yaml`). Las dos primeras usan el servidor de desarrollo, que no envía esa política. Reportes en `e2e/playwright-report/`.

- Detené antes el entorno de desarrollo (`docker compose down`): ambos montan la misma carpeta y compilan sobre ella.
- Al terminar se borran contenedores y volúmenes, pero **las imágenes quedan en disco**; la del runner de Playwright pesa unos 3,7 GB. Se ven con `docker image ls` y se borran con `docker image rm`.
- El entorno E2E fuerza `TRUST_PROXY=true` para simular un cliente distinto por test. Es solo para pruebas.

## Variables de entorno

Una sola plantilla, `.env.example`. El backend valida al arrancar y termina con el nombre de la variable que falta o está mal. `.env` está ignorado por git.

| Variable | Valor en `.env.example` | Requerida | Uso |
|---|---|---|---|
| `NODE_ENV` | `development` | sí | `production` desactiva Swagger y exige una configuración segura (ver [Producción](#producción)) |
| `PORT` | `3000` | no | Puerto del backend |
| `DATABASE_URL` | `postgresql://auth:auth@localhost:5432/auth_login` | sí | PostgreSQL |
| `APP_URL` | `http://localhost:5173` | sí | Origen público del frontend: enlaces de correo, control de `Origin` y redirects |
| `COOKIE_SECRET` | valor de desarrollo | sí | 32 caracteres o más; firma las cookies `csrf` y `oauth` y las claves de los contadores del límite (cambiarlo los reinicia). **Generá uno propio**: en producción, el de desarrollo no se acepta |
| `COOKIE_SECURE` | `false` | sí | `true` en producción (cookies `Secure` con prefijo `__Host-`) |
| `TRUST_PROXY` | `false` | no | Número de proxies delante de la API (ver [avisos](#limitaciones-y-avisos)) |
| `SESSION_TTL_DAYS` | `30` | no | Vencimiento absoluto de la sesión |
| `SESSION_IDLE_DAYS` | `7` | no | Vencimiento por inactividad |
| `EMAIL_VERIFICATION_TTL_HOURS` | `24` | no | Vida del enlace de verificación |
| `PASSWORD_RESET_TTL_MINUTES` | `30` | no | Vida del enlace de recuperación |
| `EMAIL_CHANGE_TTL_MINUTES` | `60` | no | Vida del enlace de cambio de email |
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

Requiere las migraciones aplicadas. Si ese admin cambia su email y volvés a correr el seed con el `ADMIN_EMAIL` anterior, se crea **otro** admin: actualizá la variable. La contraseña cumple la misma política que el registro (12 a 128 caracteres). En producción no se acepta la de `.env.example`.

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

Cuando Google se vincula a una cuenta que ya existía (reglas 4 y 5), su dueño recibe un aviso por correo.

Todavía no se puede vincular ni desvincular Google desde la interfaz.

## Correo

En local, Mailpit recibe todo y no envía nada afuera. En producción, apuntá a un proveedor SMTP (se elige en cada app):

- `SMTP_SECURE=true` para TLS implícito (habitualmente el puerto 465).
- `SMTP_SECURE=false` para puertos con STARTTLS (habitualmente 587). Si hay `SMTP_USER`, STARTTLS es obligatorio: las credenciales no viajan en claro. Sin usuario, el cifrado es solo oportunista.
- `MAIL_FROM` con un dominio verificado en el proveedor; configurá SPF, DKIM y DMARC.
- `APP_URL` debe ser la URL pública real: con ella se arman los enlaces (`/verify-email?token=…`, `/reset-password?token=…`, `/confirm-email-change?token=…`).

Además de los enlaces de verificación y recuperación, se avisa a la persona cuando cambia su contraseña, cuando cambia su email (a la dirección anterior) y cuando se vincula Google a su cuenta. La promoción con `seed:admin`, que también redefine la contraseña, no avisa: la hace quien opera la app.

El envío se hace después de responder, en una cola en memoria, sin reintentos: si falla queda solo un error en el log (sin la dirección) y la persona tiene que volver a pedir el correo. El envío real con un proveedor no está probado.

## Personalización

| Qué | Dónde |
|---|---|
| Nombre, título, lema y logo | `frontend/src/shared/content/brand.ts` (la imagen va en `frontend/public/`; sin ella se dibuja una marca con el color principal) |
| Textos de la interfaz, tono e idioma | `frontend/src/shared/content/texts.ts` |
| Textos de los correos y nombre de marca que muestran (`common.brand`) | `backend/src/modules/mail/templates/texts.ts` (el diseño, en `layout.ts`; repite los colores de `frontend/src/index.css`, cambialos juntos) |
| Color de la marca, colores de ambos temas, radios, tipografía y punto de quiebre | tokens en `frontend/src/index.css` (`--primary` es el color de la marca) |
| Tiempos y curva de las animaciones | `--ease-enter`, `--dur-enter`, `--dur-theme`, `--stagger`, `--press-scale` y `--press-dur` en `frontend/src/index.css` |
| Aspecto de botones, campos, avisos y tarjeta | clases `ui-*` en `frontend/src/index.css` |
| Composición de las pantallas de acceso | `frontend/src/app/layouts/PublicLayout.tsx`, `BrandPanel.tsx` y `Motif.tsx` (los anillos del fondo) |
| Aviso de error general (Sonner): posición y comportamiento | `frontend/src/shared/ui/toaster.tsx`; su aspecto, las reglas `.ui-toaster` de `frontend/src/index.css` |
| Imagen del panel lateral de las pantallas de acceso | `panelImage` en `frontend/src/shared/content/brand.ts` (ver [Imagen del panel](#imagen-del-panel)) |
| Páginas con sesión, incluida la de inicio | `frontend/src/app/private-pages.tsx` |
| Ruta del inicio | `paths.home` en `frontend/src/app/routes.ts`; si no es `/`, `/` redirige ahí |
| Cierre de sesión | `<LogoutButton />` de `@/features/auth`, en el lugar que quieras |
| Cómo reconocen los E2E la sesión y cómo salen | `e2e/support/home.ts` |
| Favicon | `frontend/index.html` |
| Duración de sesiones y enlaces | variables de entorno |
| Límites de intentos | `backend/src/common/rate-limit/rate-limit.ts` |
| Política de contraseña | `contract/src/common.ts` |
| Roles | `contract/src/`, `backend/prisma/schema.prisma` (con migración) y `RequireRole` |

Si cambiás las rutas `/verify-email`, `/reset-password` o `/confirm-email-change`, cambialas también en `backend/src/modules/mail/application/auth-mailer.ts`.

### Imagen del panel

El panel izquierdo de las pantallas de acceso admite una imagen propia, aparte del logo: poné el archivo en `frontend/public/` y su ruta en `panelImage` de `brand.ts` (por ejemplo `'/panel.svg'`). Va debajo del lema, con su proporción, sin pasar el ancho de la columna ni el 40 % del alto de la pantalla. Es decorativa: los lectores de pantalla no la leen, así que no pongas en ella información que haga falta. Por debajo de 47,5rem de ancho el panel no se muestra, y la imagen tampoco. Si es un SVG, dale `width` y `height`. Vacío, las pantallas quedan sin imagen.

### Tema

Cada token se define una vez con `light-dark(<claro>, <oscuro>)`. Por defecto manda la preferencia del sistema; un botón de icono (sol o luna, arriba a la derecha en las pantallas de acceso y en las páginas con sesión) alterna entre claro y oscuro, y la elección se guarda en `localStorage` (clave `theme`, que `public/theme-init.js` aplica antes de pintar). Mientras nadie elige, no se guarda nada y el botón sigue los cambios del sistema; el botón es `frontend/src/shared/ui/theme-toggle.tsx` y sus textos accesibles están en `texts.ts`. Una vez elegido, volver a seguir al sistema exige borrar la clave `theme` del navegador. Si cambiás colores, mantené el texto en 4,5:1 y los bordes de controles en 3:1; la suite E2E lo mide en ambos temas.

### Pantalla de inicio y pruebas

Las pruebas de los flujos de acceso montan páginas de reemplazo (`frontend/src/test/pages.tsx`), así que cambiar tu inicio no las rompe. Los textos que buscan, también en los E2E, salen de los archivos de contenido. Lo propio de las páginas de ejemplo está en `features/home/*.test.tsx` y `e2e/tests/app/example-home.spec.ts`: borralo junto con ellas.

Límites actuales:

| Endpoint | Límite |
|---|---|
| Login | 5 por minuto por IP + email y 20 cada 15 min por IP |
| Registro | 5 por hora por IP |
| Reenvío de verificación y "olvidé mi contraseña" | 3 por hora por IP + email y 10 por hora por IP |
| Verificar email, restablecer contraseña y confirmar el cambio de email | 10 cada 15 min por IP |
| Pedir el cambio de email | 5 cada 15 min por IP y 5 cada 15 min por usuario |
| Endpoints de Google | 20 cada 15 min por IP (al superarlo redirigen al login) |

## Integrarlo en una app nueva

### A. La app arranca desde este componente (lo más simple)

```powershell
node scripts/rename.mjs mi-app --out ..\..\mi-app
```

Los pasos completos, y cómo traer después las correcciones, están en [`docs/new-app.md`](docs/new-app.md).

### B. Sumarlo a una app existente (NestJS + React)

Supuestos (es lo único ensayado, ver [el alcance del ensayo](#alcance-del-ensayo-de-la-opción-b)): un repositorio con npm workspaces y las carpetas `backend/` y `frontend/` en la raíz; backend NestJS 12 en **ESM** con Prisma 7 y PostgreSQL; frontend React con Vite; Node 26.14. Con otra disposición hay que ajustar las rutas relativas a `.env` (`config/config.module.ts`, `cli/seed-admin.ts`, `prisma.config.ts`, `vite.config.ts`).

#### 1. Copiar los archivos

Desde un clon limpio de `reusable-components`. El script no pisa nada: avisa lo que ya existe para que lo fusiones a mano.

```powershell
$src = "C:\ruta\a\reusable-components\auth-login"
$dst = "C:\ruta\a\mi-app"
$items = @(
  "contract",
  "backend\src\common", "backend\src\config", "backend\src\cli", "backend\src\app.setup.ts",
  "backend\src\modules\auth", "backend\src\modules\mail", "backend\src\modules\admin", "backend\src\modules\health",
  "backend\prisma\seed-admin.ts", "backend\prisma.config.ts",
  "backend\test", "backend\vitest.config.ts",
  "frontend\src\app", "frontend\src\features\auth", "frontend\src\features\home", "frontend\src\shared",
  "frontend\src\test", "frontend\src\mocks", "frontend\src\vite-env.d.ts", "frontend\src\index.css",
  "frontend\public\theme-init.js",
  ".env.example"
)
foreach ($item in $items) {
  $target = Join-Path $dst $item
  if (Test-Path -LiteralPath $target) { Write-Warning "Ya existe, fusionalo a mano: $item"; continue }
  New-Item -ItemType Directory -Force -Path ([System.IO.Path]::GetDirectoryName($target)) | Out-Null
  Copy-Item -Recurse -LiteralPath (Join-Path $src $item) -Destination $target
}
```

`admin/` y `health/` son obligatorios con estos pasos: `app.module.ts` y los tests usan `health`, y la ruta `/admin` de `features/home` y los tests de roles usan `admin`.

#### 2. Sumar scripts y dependencias

Fusioná estos bloques en tus `package.json` (salen de los del componente). `contract` ya trae el suyo. Si ya tenés alguna de estas dependencias en otra versión mayor, esa combinación no está probada.

Raíz. `contract` va primero: `npm run build --workspaces` respeta ese orden. `overrides` solo tiene efecto acá:

<!-- package:root -->
```json
{
  "workspaces": ["contract", "backend", "frontend"],
  "engines": { "node": ">=26.14 <27" },
  "scripts": {
    "build": "npm run build --workspaces --if-present",
    "typecheck": "npm run typecheck --workspaces --if-present",
    "test": "npm run test --workspaces --if-present"
  },
  "overrides": { "effect": "3.22.6", "mysql2": "3.27.0" },
  "devDependencies": { "typescript": "~6.0.3" }
}
```

`backend/package.json`:

<!-- package:backend -->
```json
{
  "type": "module",
  "scripts": {
    "prisma:generate": "prisma generate",
    "dev": "npm run prisma:generate && nest start --watch",
    "build": "npm run prisma:generate && nest build",
    "start": "node dist/main.js",
    "typecheck": "npm run prisma:generate && tsc -p tsconfig.json --noEmit",
    "test": "npm run prisma:generate && vitest run",
    "db:migrate": "prisma migrate deploy",
    "db:migrate:new": "prisma migrate dev",
    "seed:admin": "node prisma/seed-admin.ts"
  },
  "dependencies": {
    "@auth-login/contract": "*",
    "@nestjs/common": "~12.6.3",
    "@nestjs/config": "~12.1.1",
    "@nestjs/core": "~12.6.3",
    "@nestjs/platform-express": "~12.6.3",
    "@nestjs/swagger": "~12.1.3",
    "@nestjs/throttler": "~6.8.0",
    "@prisma/adapter-pg": "~7.10.1",
    "@prisma/client": "~7.10.1",
    "argon2": "~0.45.2",
    "cookie-parser": "~1.4.7",
    "helmet": "~9.0.0",
    "nodemailer": "~10.6.3",
    "openid-client": "~6.9.1",
    "reflect-metadata": "~0.2.2",
    "rxjs": "~7.8.2",
    "zod": "~4.6.7",
    "zod-openapi": "~6.0.3"
  },
  "devDependencies": {
    "@nestjs/cli": "~12.1.0",
    "@nestjs/schematics": "~12.0.0",
    "@nestjs/testing": "~12.6.3",
    "@types/cookie-parser": "~1.4.10",
    "@types/express": "~5.0.6",
    "@types/node": "~26.1.0",
    "@types/supertest": "~7.2.1",
    "prisma": "~7.10.1",
    "supertest": "~7.3.2",
    "vitest": "~5.1.2"
  }
}
```

`frontend/package.json`:

<!-- package:frontend -->
```json
{
  "type": "module",
  "scripts": {
    "dev": "vite",
    "dev:mock": "vite --mode mock",
    "build": "vite build",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "@auth-login/contract": "*",
    "@fontsource-variable/inter": "~5.3.0",
    "@hookform/resolvers": "~7.0.12",
    "@tanstack/react-query": "~5.108.4",
    "axios": "~1.22.0",
    "class-variance-authority": "~0.7.1",
    "cn": "~0.5.2",
    "radix-ui": "~1.8.2",
    "react": "~19.3.1",
    "react-dom": "~19.3.1",
    "react-hook-form": "~7.92.0",
    "react-router": "~8.5.3",
    "zod": "~4.6.7"
  },
  "devDependencies": {
    "@tailwindcss/vite": "~4.3.5",
    "@testing-library/dom": "~10.4.2",
    "@testing-library/jest-dom": "~8.0.0",
    "@testing-library/react": "~16.3.3",
    "@testing-library/user-event": "~14.6.14",
    "@types/node": "~26.1.0",
    "@types/react": "~19.3.3",
    "@types/react-dom": "~19.3.0",
    "@vitejs/plugin-react": "~6.3.1",
    "jsdom": "~31.0.1",
    "msw": "~3.0.8",
    "tailwindcss": "~4.3.5",
    "vite": "~8.4.1",
    "vitest": "~5.1.2"
  }
}
```

El lint del componente (`eslint.config.js`, `.dependency-cruiser.cjs` y sus dependencias) es opcional y no forma parte de estos pasos.

#### 3. Fusionar la configuración

| Archivo de tu app | Qué hacer, tomando como referencia el mismo archivo del componente |
|---|---|
| `backend/prisma.config.ts` | Usá el del componente (lee `.env` de la raíz y define esquema, migraciones y `DATABASE_URL`) y sumá lo tuyo |
| `backend/tsconfig.json`, `tsconfig.build.json`, `nest-cli.json` | Usá los del componente y volvé a sumar tus opciones. Hacen falta ESM (`nodenext`), `experimentalDecorators`, `emitDecoratorMetadata`, `isolatedModules`, y que el build deje `dist/main.js` y `dist/cli/` |
| `backend/src/app.module.ts` | Sumá los `imports` y los cuatro guards globales, **en ese orden** (CSRF, sesión, límite de intentos, roles), y dejá tus módulos |
| `backend/src/main.ts` | `import 'reflect-metadata'`, `NestFactory.create<NestExpressApplication>`, `configureApp(app)`, hooks de apagado y puerto desde `ConfigService`. Los tests importan `AppModule` desde `src/app.module.ts` y `configureApp` desde `src/app.setup.ts` |
| `backend/prisma/schema.prisma` | Usá el `generator` y el `datasource` del componente (el código importa `src/generated/prisma/`; ajustá tus imports) y sumá sus enums y modelos a los tuyos |
| `frontend/tsconfig.json` | Usá el del componente (alias `@`, tipos de Vite) y volvé a sumar tus opciones |
| `frontend/vite.config.ts` | Sumá los plugins (`content`, `react`, `tailwindcss`, `msw` en modo `mock` y `noInjectedStyles`, copiando `frontend/no-injected-styles.ts`), el alias `@`, `optimizeDeps`, el proxy `/api` y el bloque `test` |
| `frontend/src/main.tsx` | Usá el del componente: importa `./index.css` y monta `app/App` (que ya trae `QueryClientProvider` y el router) |
| `frontend/src/app/private-pages.tsx` y `router.tsx` | Tus páginas con sesión van en `private-pages.tsx`; las públicas, dentro de `PublicLayout` en `router.tsx` |
| `frontend/src/index.css` | Si ya tenías uno, dejá primero el del componente (los `@import` y tokens) y tus estilos después |
| `frontend/index.html` | Que cargue `/src/main.tsx` y `/theme-init.js`, y tenga `<meta name="referrer" content="no-referrer" />` (los enlaces de correo llevan tokens) |
| `.gitignore` | `node_modules/`, `dist/`, `.env`, `backend/src/generated/` |
| `.env` | En la **raíz** de tu app, a partir de `.env.example`. Ajustá `DATABASE_URL`, `COOKIE_SECRET` y SMTP |

Efectos sobre tu código: con `SessionGuard` global **todos** tus endpoints exigen sesión salvo los marcados `@Public()`; los que modifican datos exigen además el token CSRF (en el frontend, usá `shared/lib/http.ts` como único cliente de la API). `configureApp` pone el prefijo global `api` y reemplaza el formato de errores y la validación.

#### 4. Instalar, migrar y comprobar

Con PostgreSQL y un servidor SMTP disponibles (en local sirve Mailpit), desde la raíz de tu app:

```powershell
npm install
npm run build -w contract
npm run db:migrate:new -w backend -- --name add_auth   # crea y aplica la migración
npm run typecheck
npm run build
npm run seed:admin -w backend                          # opcional; necesita el build
npm run dev -w backend                                 # en otra terminal: npm run dev -w frontend
```

Tests. El backend usa una base real: creá una de pruebas y apuntá ahí `DATABASE_URL`.

```powershell
$env:DATABASE_URL = "postgresql://usuario:clave@localhost:5432/mi_app_test"
npm run db:migrate -w backend
npm test
Remove-Item Env:DATABASE_URL
```

Hay tests del componente que asumen que no hay nada más en la app:

- `backend/test/openapi.e2e-spec.ts` compara la lista exacta de endpoints documentados: falla hasta que agregues los tuyos.
- `features/home/pages/*.test.tsx` son de las páginas de ejemplo: borralos si las reemplazás. El resto no depende de ellas.

Después: serví frontend y API en el **mismo origen** (`/api` detrás de un proxy), configurá SMTP y Google, y revisá dependencias desactualizadas y vulnerabilidades antes de adoptarlo.

#### Alcance del ensayo de la opción B

El ensayo es de la 0.1.0: **no se repitió con la 0.2.0**.

Se ensayó el 2026-12-05 sobre una app nueva y mínima, creada para la prueba: un backend NestJS ESM con un módulo y endpoint propios, un modelo de Prisma con una migración previa, y un frontend React + Vite con una página y una hoja de estilos propias. El script de copia corrió en Windows PowerShell 5.1; el resto, en contenedores Linux `node:26.14.0-bookworm-slim` (npm 11.21.3), instalando sin el `package-lock.json` del componente. Los `tsconfig*.json`, `nest-cli.json`, `prisma.config.ts`, `vite.config.ts` y los dos `main` se tomaron del componente tal cual, porque la app de prueba no tenía opciones propias que conservar.

Resultado: la migración nueva se aplicó sobre la existente; `typecheck` y `build` pasaron; los tests pasaron (26 de contract, 267 de backend y 87 de frontend) después de agregar el endpoint propio a `openapi.e2e-spec.ts`, que antes era el único que fallaba; y con `npm run dev` en backend y frontend funcionaron, por HTTP a través del proxy de Vite, el registro, el correo en Mailpit, la verificación, el login, el endpoint propio (401 sin sesión, 200 con sesión), el logout, y el seed y acceso del admin.

**No se ensayó:** la interfaz de la app destino en un navegador, la suite E2E, el modo `dev:mock`, el arranque o las imágenes de producción, Google, la ejecución sin contenedores, un backend CommonJS, otra disposición de carpetas, ni una app con autenticación, estilos o configuración propios de mayor tamaño.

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
- **API**: `docker run --env-file prod.env -p 3000:3000 auth-api`. `GET /api/health` responde 200, o 503 si la base de datos no contesta. Las dos imágenes traen su `HEALTHCHECK`.
- **Registro de actividad**: la API escribe en su salida una línea `AuthEvents` por cada acceso correcto o fallido (con contraseña o con Google), email verificado, contraseña cambiada, email cambiado y cuenta vinculada con Google. Incluye solo el identificador del usuario, sin emails, IP ni tokens. No registra los pedidos que frena el límite de intentos ni lo que hace `seed:admin`. Recuperar la contraseña (`password_changed`) y vincular Google a una cuenta sin verificar (`google_claimed`) también verifican el email, sin otra línea.
- **Primer admin**, con `ADMIN_EMAIL` y `ADMIN_PASSWORD` en el entorno:
  ```powershell
  docker run --rm --env-file prod.env -e ADMIN_EMAIL=admin@tu-dominio.com -e ADMIN_PASSWORD=<contraseña> auth-api npm run seed:admin
  ```
- **Web**: la imagen sirve solo los archivos estáticos en el puerto 8080 (con fallback de SPA). `/api` responde 404 ahí: el proxy o el hosting que va delante tiene que enviar `/api` a la API bajo el mismo dominio.
- **Cabeceras de seguridad**: la imagen web envía las de abajo. `Content-Security-Policy` impide cargar código de otros sitios y mostrar el login dentro de otra página: si tu app usa analítica, imágenes o fuentes externas, agregá sus orígenes en `frontend/server.mjs` y en su prueba. `Permissions-Policy` bloquea cámara, micrófono y ubicación: sacá de ahí lo que tu app use. `Cross-Origin-Opener-Policy` corta el vínculo con ventanas de otros orígenes (si sumás un login por ventana emergente, revisalo) y `Cross-Origin-Resource-Policy` impide que otro origen incruste los archivos de la web (por ejemplo, el logo en un correo). `Strict-Transport-Security` hace que el navegador recuerde por un año que ese dominio va siempre por HTTPS. Los estilos de Sonner (el aviso de error) van en la hoja de la app: el build quita el `<style>` que la librería inyecta al ejecutarse (`frontend/vite.config.ts`), así que la política no necesita `'unsafe-inline'`. Si servís los archivos con otro hosting, configurá ahí las mismas:
  ```text
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Resource-Policy: same-origin
  Permissions-Policy: camera=(), geolocation=(), microphone=()
  Referrer-Policy: same-origin
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  ```
- **Cabeceras de la API**: las pone `helmet` (`backend/src/common/security/security-headers.ts`). `Content-Security-Policy: default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy` sin cámara, micrófono, ubicación, pagos ni USB, `X-Content-Type-Options: nosniff`, `Cross-Origin-Opener-Policy` y `Cross-Origin-Resource-Policy` en `same-origin` y el resto de las que trae `helmet` por defecto. `Strict-Transport-Security` (un año, solo ese dominio) se envía únicamente con `NODE_ENV=production`. En desarrollo, `/api/docs` usa una política propia para que Swagger cargue.
- **Compresión**: la imagen web comprime los textos con gzip y evita reenviar lo que el navegador ya tiene.
- `docker run --env-file` toma las comillas como parte del valor: en ese archivo escribí `MAIL_FROM` sin comillas.

Antes de publicar:

- `NODE_ENV=production`. Con ese valor, la API no arranca si falta algo de esto:
  - `COOKIE_SECURE=true`.
  - `COOKIE_SECRET` propio, no el de `.env.example`.
  - `APP_URL` y, si usás Google, `GOOGLE_REDIRECT_URI` con `https://`.
  - `TRUST_PROXY` en `false` o con el número de saltos reales, no `true`.
- Contraseña de base de datos real, SMTP real.
- Las cabeceras de seguridad en la respuesta de las páginas, con los orígenes externos que use tu app.
- Backups de PostgreSQL: son responsabilidad de la app. Para volver atrás, redesplegá la imagen anterior; Prisma no genera migraciones inversas, así que probá cada migración con un backup a mano.

## Limitaciones y avisos

Seguridad y operación:

- **Google no está probado con credenciales reales.**
- **`TRUST_PROXY=true` permite saltear los límites por IP**: la API cree cualquier `X-Forwarded-For` que mande el cliente. Por eso en producción no se acepta: usá el número de saltos (por ejemplo `1`).
- Salvo el cambio de email, que además cuenta por usuario, los límites dependen de la IP (sola o junto al email): no hay un tope global por email. Quien rote direcciones puede seguir disparando registros, reenvíos y recuperaciones.
- Los contadores del límite están en PostgreSQL (tabla `rate_limits`): se comparten entre instancias y sobreviven a un reinicio. Cada pedido limitado suma una escritura por cada límite del endpoint, y **si la base no puede contarlo, se rechaza** con `500` (en Google, vuelve al login con `google_failed`). Las filas vencidas se barren cada minuto.
- La cola de tareas posteriores a la respuesta (correos y trabajo asociado) está en memoria y **no tiene tope**; un apagado normal la espera, una caída la pierde.
- No hay limpieza periódica de sesiones ni de tokens. Las sesiones vencidas de una persona se borran cuando vuelve a entrar: quedan solo las de quien no vuelve. De cada tipo de token queda como mucho uno por persona, aunque ya esté usado o vencido, hasta que pida otro.
- Frontend y API deben compartir origen. No hay CORS; separar orígenes obliga a configurarlo con credenciales y revisar `SameSite`.
- La sesión es tan segura como su configuración: en producción son imprescindibles HTTPS y `COOKIE_SECURE=true`.

Funcionales:

- Si en otra pestaña cambia el usuario o se cierra la sesión, esta pestaña **muestra el usuario anterior** hasta que vuelve a tener el foco pasados 60 segundos desde la última comprobación, o hasta que la API responde 401.
- Sin segundo factor, passkeys, otros proveedores, panel de administración ni gestión de perfil más allá del cambio de email. Los textos están centralizados, pero hay un solo idioma a la vez (sin selector).
- Cambiar el email no desvincula Google: quien tenga la cuenta de Google vinculada sigue entrando, aunque sea la del email anterior.
- El aviso del cambio de email va solo a la dirección anterior y no trae forma de deshacerlo: la recuperación de contraseña pasa a la dirección nueva, así que revertirlo lo hace quien opera la app.
- La ruta `/admin` y `GET /api/admin/ping` son un ejemplo de rol; la autorización real es la del backend.
- Las rutas de la API fuera de `/api` responden el 404 por defecto de Express (HTML), no el formato de error JSON.

Pantallas:

- Se comprueban desde 320 px de ancho y con letra de hasta el 200 %. En pantallas muy bajas con esa letra, Firefox y Safari pueden dejar cortado en parte un campo al recorrer con Tab.
- Al volver atrás, la página empieza arriba.

Dependencias (estado al 2026-12-28):

- La imagen de producción del backend incluye `prisma`, `@prisma/engines` y `effect` aunque se instale con `npm ci --omit=dev`: son dependencia opcional (peer) de `@prisma/client`.
- `npm audit` no informa avisos. Para lograrlo, `overrides` fuerza `mysql2` 3.27.0: `prisma` 7.10.1 pide la 3.24.4, que tiene uno de severidad alta ([GHSA-f763-mv98-7rv9](https://github.com/advisories/GHSA-f763-mv98-7rv9)). Este componente solo se conecta a PostgreSQL, así que no usa ese paquete. Sacá esa línea cuando Prisma lo actualice.
- Scripts de instalación, a revisar antes de cambiar a una versión de npm que exija aprobarlos: `prisma`, `@prisma/engines` y `argon2` son necesarios (`fsevents` solo en macOS); el de `@scarf/scarf` (dependencia de Swagger UI) es telemetría y se puede negar.
- El componente envejece: revisá versiones y vulnerabilidades antes de reutilizarlo.

## Problemas conocidos

- **`EACCES` en Linux** con un usuario cuyo uid no es 1000: los contenedores corren como uid 1000 y escriben en la carpeta montada. Usá un usuario con uid 1000 o dale permisos de escritura a la copia de trabajo (el CI usa `chmod -R a+rwX .`; no lo hagas en un equipo compartido).
- **Un import guardado antes de crear el archivo** puede dejar la recarga con el error aunque el archivo ya exista (se observó durante el desarrollo; en la verificación final backend y Vite se recuperaron solos). Si pasa, volvé a guardar el archivo que importa o ejecutá `docker compose restart api web`.
- **Windows**: la recarga usa polling; con proyectos grandes consume más CPU.
- Los avisos de Prisma sobre la versión 8 durante `db:migrate` se ignoran a propósito.
