# Changelog

Los cambios de este componente se registran acá. Las versiones siguen [SemVer](https://semver.org/lang/es/) y cada una se etiqueta como `auth-login-vX.Y.Z`.

## Sin publicar

## 0.11.1 (2026-12-29)

Sin cambios en el contrato HTTP, la base de datos ni las dependencias.

### Cambiado

- La pantalla «Cambiar email» de una cuenta sin contraseña avisa que crearla cierra la sesión y que hay que volver a abrirla.

### Al actualizar

- Si mantenés tus propios textos, actualizá `texts.changeEmail.noPassword`.

## 0.11.0 (2026-12-29)

Cambia el contrato HTTP (solo se suma). **Hay una migración nueva** y cambia el orden de los guards: leé «Al actualizar».

### Agregado

- Cambio de email: `POST /api/auth/email/change` (sesión y contraseña actual) y `POST /api/auth/email/change/confirm` (con el enlace que llega a la dirección nueva y la contraseña de la cuenta). La respuesta no revela si la dirección ya tiene cuenta, confirmar cierra las demás sesiones y anula los enlaces pendientes, y la dirección anterior recibe un aviso. Una cuenta sin contraseña tiene que crear una antes.
- Pantallas `/change-email` (con sesión, enlazada desde el inicio de ejemplo) y `/confirm-email-change`.
- Alcance `user` en el límite de intentos: cuenta por usuario, use la IP que use. Pedir un cambio de email admite 5 cada 15 min por IP y por usuario.
- `EMAIL_CHANGE_TTL_MINUTES` (60).
- La suite E2E suma el recorrido del cambio de email, también en `prod`.
- Migración que solo agrega: valor `email_change` en `AuthTokenType` y columna `auth_tokens.newEmail`.

### Cambiado

- `UserRepository.lock` devuelve el email además del hash, y las escrituras decididas sobre datos leídos antes (tokens, sesiones, vínculo con Google, promoción del admin) los comparan bajo el bloqueo: `OneTimeTokenService.issue` recibe la cuenta leída y puede devolver `null`, y `SessionService.create` recibe la cuenta verificada.
- El guard de sesión corre antes que el del límite de intentos. Un pedido sin sesión a un endpoint privado responde 401 sin gastar contadores (hoy no había ninguno privado con límite).

### Al actualizar

- Aplicá la migración antes de publicar la API (`npm run db:migrate -w backend`).
- En `app.module.ts`, el orden de los guards globales es CSRF, **sesión**, **límite de intentos**, roles. Con el orden anterior el límite por usuario no se aplica y nada falla a la vista.
- Sumá `EMAIL_CHANGE_TTL_MINUTES` a tu entorno si no querés 60.
- Si mantenés tus propios textos, sumá `changeEmail` y `confirmEmailChange` (interfaz) y `emailChange` y `emailChanged` (correos). Revisá el aviso al email anterior: dice que se contacte a quien administra la aplicación.
- Con una pantalla de inicio propia, enlazá `paths.changeEmail` desde donde la persona administra su cuenta.

## 0.10.0 (2026-12-29)

Sin cambios en el contrato HTTP, la base de datos, las rutas ni las dependencias.

### Agregado

- Suite E2E `prod`: prueba de humo contra la imagen de producción de la web que falla ante cualquier violación de la `Content-Security-Policy` en los recorridos que visita (registro, login, recuperación, tema, aviso de error y Google). Corre con `npm run test:e2e`. Si tu app carga algo de otro origen y lo sumaste a `frontend/server.mjs`, sigue pasando; si no, ahora lo vas a ver ahí.

### Cambiado

- Las pruebas E2E que agrandaban el texto con un `<style>` inyectado lo hacen por el CSSOM, que la política permite.
- Todos los correos usan una plantilla HTML común (`backend/src/modules/mail/templates/layout.ts`): nombre de marca, título, botón y el enlace para copiar, con tema claro y oscuro, sin imágenes ni recursos remotos. El texto plano suma el nombre y el título.
- El correo "Ya tenés una cuenta" ofrece "Olvidé mi contraseña" como enlace aparte, en lugar de la dirección dentro del párrafo.
- `scripts/rename.mjs` pone también el nombre de la app en los correos.

### Corregido

- La prueba del modo producción de la API usa su propio `COOKIE_SECRET`: fallaba con el de `.env.example` en el entorno.

### Al actualizar

- Poné el nombre de tu app en `mailTexts.common.brand` (`backend/src/modules/mail/templates/texts.ts`) y, si cambiaste los colores, también en `layout.ts`.
- Si mantenés tus propios textos de correo, sumá `common` y `alreadyRegistered.recovery`, y sacá la dirección del `intro` de ese correo (ahora es un texto fijo).

## 0.9.0 (2026-12-29)

Sin cambios en el contrato HTTP ni en las rutas. **Hay una migración nueva** y cambian las cabeceras de la API y de la web: leé «Al actualizar».

### Agregado

- Tabla `rate_limits` (migración que solo agrega) para los contadores del límite de intentos.
- Cabeceras de seguridad en la API con `helmet` 9.0: `Content-Security-Policy` con `default-src 'none'`, `X-Frame-Options`, `Permissions-Policy`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy` y, en producción, `Strict-Transport-Security`.
- En la imagen web: `script-src`, `style-src`, `font-src` y `connect-src` explícitos en la CSP, `X-Frame-Options`, `Cross-Origin-Opener-Policy` y `Cross-Origin-Resource-Policy`.

### Cambiado

- Los contadores del límite de intentos pasan de la memoria a PostgreSQL, con la clave guardada como HMAC: se comparten entre instancias y un reinicio ya no los borra. Los límites de cada endpoint no cambian.
- Si la base no puede contar un pedido limitado, se rechaza con `500 INTERNAL_ERROR`; los endpoints de Google vuelven al login con `google_failed`.

### Al actualizar

- Instalá las dependencias (`npm ci`; con Docker, volvé a levantar `api` y `web`): se suma `helmet`.
- **Aplicá la migración antes de publicar** (`npm run db:migrate -w backend`): sin la tabla, todos los endpoints con límite responden 500.
- Si tenés tu propio esquema de Prisma, sumá el modelo `RateLimit` y creá la migración.
- Si tu app carga algo de otro origen, o si otro origen usa archivos o respuestas de la tuya, sumalo en `frontend/server.mjs` (web) o en `backend/src/common/security/security-headers.ts` (API). Si tu app usa la cámara o el micrófono, revisá `Permissions-Policy`.
- Si mantenés tu propio `app.setup.ts`, reemplazá el middleware de `nosniff` por `useSecurityHeaders`.

## 0.8.0 (2026-12-28)

Sin cambios en el contrato HTTP, la base de datos ni las rutas. Cambian la forma del aviso de error y dónde se desplaza la página: leé «Al actualizar».

### Agregado

- `brand.panelImage`: imagen propia para el panel izquierdo de las pantallas de acceso. Vacía, se ven como antes.

### Cambiado

- Los errores generales se muestran con Sonner (`sonner` 2.0), arriba al centro y encima de la página, en lugar del aviso acoplado al pie. Siguen de a uno, los que esperan no vencen y el resto dura 8 s (ahora el tiempo se detiene con el puntero encima o la pestaña oculta), y se cierran con su botón o con Escape. Un clic sobre el aviso ya no lo cierra, y los lectores de pantalla lo anuncian sin interrumpir (`polite`, antes `assertive`). El atajo Alt+T de Sonner queda desactivado, y también el gesto de deslizarlo para descartarlo: el dedo desplaza el mensaje largo, con el botón de cerrar siempre a la vista.
- La página se desplaza en la ventana, ya no en `#app-scroll`. Cada pantalla sigue arrancando arriba, también al volver con Atrás (`history.scrollRestoration` en `manual`).
- El build del frontend quita los estilos que Sonner inyecta al ejecutarse y usa su hoja como archivo, para no cambiar la `Content-Security-Policy`.

### Quitado

- `AppShell` y la clase `ui-scroll`. `Screens` pasa a `app/layouts/Screens.tsx`, y `getToast` y `subscribeToToast` dejan de existir.

### Al actualizar

- Instalá las dependencias (`npm ci`; con Docker, volvé a levantar el servicio `web`): se suma `sonner`.
- Si tu código usaba `#app-scroll` para desplazar la página, usá la ventana (`window.scrollTo`, `<ScrollRestoration>`). Lo mismo en tus pruebas: `e2e/support/app.ts` ya no exporta `scroller` ni `scrollToStart`.
- Agregá el texto `texts.common.notices` y `panelImage: ''` en `brand.ts` si mantenés esos archivos con tus valores.
- Si cambiaste `AppShell.tsx`, `toaster.tsx` o `vite.config.ts`, resolvé el conflicto quedándote con `<Toaster />` de `App.tsx` y el plugin `noInjectedStyles` (`frontend/no-injected-styles.ts`): sin él, la CSP bloquea los estilos del aviso.
- Si actualizás `sonner` y el build falla por sus estilos, revisá cómo los inyecta antes de tocar la CSP.
- Los toques al aspecto del aviso van en las reglas `.ui-toaster` de `index.css`.

## 0.7.0 (2026-12-28)

Sin cambios en la base de datos ni en las rutas. Cambian la configuración que se acepta en producción y tres respuestas de la API: leé «Al actualizar».

### Agregado

- Correos de aviso cuando cambia la contraseña de una cuenta y cuando se le vincula Google.
- La API registra en su salida los accesos, correctos o fallidos, y los cambios de una cuenta, sin datos personales.
- Las imágenes de producción traen `HEALTHCHECK`.
- La imagen web envía `Strict-Transport-Security`, `Referrer-Policy` y `Permissions-Policy`. La API envía `X-Content-Type-Options`.
- La imagen web comprime los textos con gzip y responde 304 a lo que el navegador ya tiene.

### Cambiado

- Con `NODE_ENV=production`, la API no arranca con el `COOKIE_SECRET` de `.env.example`, con `APP_URL` o `GOOGLE_REDIRECT_URI` sin HTTPS ni con `TRUST_PROXY=true`. El seed tampoco acepta la contraseña de `.env.example`.
- `GET /api/health` consulta la base de datos y responde 503 si no contesta. Antes respondía siempre 200.
- Un cuerpo demasiado grande responde 413 `PAYLOAD_TOO_LARGE` y uno con un juego de caracteres o una compresión que la API no lee, 415 `UNSUPPORTED_MEDIA_TYPE`. Antes, los dos daban 400 `VALIDATION_ERROR`.

### Corregido

- Los tokens usados y las sesiones vencidas ya no se acumulan: se borran al emitir un token nuevo y al volver a entrar.
- `docker compose up --wait` espera hasta 6 minutos a que terminen de instalarse las dependencias, en lugar de 3: en una máquina ocupada daba por fallido el primer arranque.

### Al actualizar

- Revisá las variables de producción antes de publicar: con una de las de arriba, la API no arranca y dice cuál es.
- Los códigos de error nuevos necesitan su texto en `frontend/src/shared/content/texts.ts` (`errors`).
- Si tu app usa la cámara, el micrófono o la ubicación, ajustá `Permissions-Policy` en `frontend/server.mjs` y en `frontend/server.test.ts`.
- Si cambiaste `frontend/server.mjs`, volvé a aplicar tu cambio: ahora lee los archivos una sola vez, al arrancar.
- Si servís el frontend con otro hosting, configurá ahí las cabeceras nuevas (README, «Producción»).

## 0.6.1 (2026-12-28)

Sin cambios en el contrato HTTP, la base de datos, las rutas ni los textos.

### Cambiado

- `@nestjs/cli` pasa a 12.1.0 y `overrides` fuerza `mysql2` 3.27.0: `npm audit` ya no informa avisos.
- Los tests del backend esperan hasta 30 s cada uno, en lugar de 5: con la máquina ocupada fallaban por tiempo sin que hubiera un error.
- El tamaño `icon` del botón mide 44 px, la medida con la que ya se mostraba el de la contraseña. Su ojo está con los demás íconos (`icons.tsx`) y usa el mismo grosor de línea.

### Quitado

- Código sin uso: `tokenSchema` y `TokenInput` del contrato, `buttonVariants`, la variante `secondary` del botón (era igual a `outline`), `useLogout` en el índice de `features/auth`, los colores `card-foreground`, `secondary` y `secondary-foreground`, y clases de shadcn/ui que no aplicaban a nada en el botón, el campo y la etiqueta.
- Restos de cuando el proyecto estaba vacío, en los `Dockerfile` y en el workflow.

### Al actualizar

- Si tu app usa algo de lo quitado:
  - `variant="secondary"`: usá `outline`.
  - `buttonVariants`: usá `<Button asChild>`.
  - `useLogout`: usá `<LogoutButton />`, o importalo desde `features/auth/hooks/session`.
  - `tokenSchema` y `TokenInput`: definilos en tu app.
  - Colores: `text-foreground` en lugar de `card-foreground` y `secondary-foreground`, y `bg-card` en lugar de `secondary`.
- Los demás botones con `size="icon"` pasan de 32 a 44 px. Para conservar la medida: `className="size-8"`.
- Las clases quitadas sí hacían algo en `<Input type="file">`, en un botón con un ícono marcado con `data-icon` y en una `Label` junto a un control deshabilitado (`peer` o `group`). Si usás alguno, volvé a agregarlas.

## 0.6.0 (2026-12-28)

Sin cambios en el contrato HTTP, la base de datos, las rutas ni los textos.

### Agregado

- La imagen web de producción envía `Content-Security-Policy`: solo carga lo que sirve el mismo origen y ninguna otra página puede mostrar el login adentro. El servidor de desarrollo no la envía.
- Zod no genera código en el navegador (`contract/src/zod.ts`), porque esa cabecera no lo permite. Los esquemas importan `z` desde ahí y el lint lo exige.

### Cambiado

- El servidor de la imagen web pasa del `Dockerfile` a `frontend/server.mjs`, para poder probarlo.

### Al actualizar

- Si tu app carga algo de otro origen (analítica, imágenes, fuentes), agregalo a la cabecera en `frontend/server.mjs` y en `frontend/server.test.ts`.
- Si agregaste esquemas al contrato, importá `z` desde `./zod.js` y no desde `zod`.
- Si servís el frontend con otro hosting, configurá la cabecera ahí (README, «Producción»).

## 0.5.0 (2026-12-28)

Sin cambios en el contrato HTTP, la base de datos, las rutas ni los textos. Cambia el aspecto del aviso de error y quién desplaza la página: leé «Al actualizar».

### Cambiado

- El aviso de error ocupa su propia franja al pie de la pantalla, en lugar de flotar sobre la página. Ya no puede tapar un botón, un enlace ni un campo, y el formulario no se mueve cuando aparece o se va.
- La página se desplaza dentro de `#app-scroll` (`frontend/src/app/layouts/AppShell.tsx`) y no en la ventana. Cada pantalla empieza arriba.
- Al cambiar de pantalla, el foco pasa al título de la nueva: los lectores de pantalla la anuncian y el teclado sigue desde ahí.
- El formulario de acceso espera la respuesta que dice si Google está activo, que se pide junto con la sesión. Así el botón ya no baja el formulario al aparecer. Si esa consulta falla, el formulario se muestra sin Google.
- El tema elegido se aplica también en las otras pestañas abiertas.

### Corregido

- Al enviar con Enter desde «Entrar», el botón queda a la vista cuando aparece el error.
- Si el aviso se cierra solo mientras tiene el foco, el foco vuelve a donde estaba.
- Si el enlace de verificación no es válido, el foco pasa al mensaje.
- El inicio no tiene desplazamiento horizontal a 320 px con letra muy grande.

### Quitado

- `shared/ui/alert.tsx` y los tamaños `xs`, `sm`, `lg`, `icon-xs`, `icon-sm` e `icon-lg` de `Button`, que el componente no usaba.

### Al actualizar

- En `App.tsx`, `<AppShell>` envuelve a `<RouterProvider>` y ya incluye `<Toaster />`: no lo montes aparte.
- Si tu app usa `window.scrollTo`, `window.scrollY`, el evento `scroll` de la ventana o `<ScrollRestoration>`, pasalos al elemento `#app-scroll`.
- Al volver atrás, la página empieza arriba: ya no se recupera la posición anterior.
- Si tu app usa `Alert` o alguno de los tamaños quitados, conservá esos archivos.

## 0.4.5 (2026-12-28)

Sin cambios en el contrato HTTP, la base de datos, las rutas ni los textos.

### Corregido

- Al recorrer la página con el teclado, un control que queda en parte bajo el aviso se desplaza hasta verse, también en Firefox y WebKit.
- El aviso ocupa como máximo el 40 % del alto de la pantalla (o 4rem, si es más) y desplaza su texto, así con letra muy grande quedan a la vista los controles.

## 0.4.4 (2026-12-27)

Sin cambios en el contrato HTTP, la base de datos, las rutas ni los textos.

### Corregido

- Cuando el aviso tapa un botón, un enlace o un campo, se puede alcanzar desplazando la página o con el teclado.
- Un nuevo intento, también el frenado por la validación del navegador, quita cualquier aviso del anterior.
- Un valor que el servidor rechazó por inválido tampoco se marca si se editó mientras la respuesta estaba en camino.
- En Safari, el Escape que cancela una composición de texto (IME) no cierra el aviso.

### Pruebas

- E2E nuevas del rechazo de campos editados en vuelo (`rejection-in-flight.spec.ts`).

## 0.4.3 (2026-12-27)

Sin cambios en el contrato HTTP, la base de datos, las rutas ni los textos.

### Corregido

- En la verificación de email, como en el login, editar mientras la respuesta está en camino ya no marca lo nuevo.
- En ese caso, el aviso del rechazo queda hasta que se cierra, se reintenta o se cambia de pantalla, porque el mensaje no está en otro lado.
- Escape no cierra el aviso si cancela una composición de texto (IME) o si la tecla queda apretada.

## 0.4.2 (2026-12-27)

Sin cambios en el contrato HTTP, la base de datos, las rutas ni los textos. Cambian `compose.yaml` y los Dockerfiles: reconstruí las imágenes con `docker compose up -d --build`.

### Cambiado

- El toast también se cierra con Escape.

### Corregido

- `docker compose up` ya no falla con permisos cuando hay `node_modules` creados en la máquina.
- Si el email o la contraseña se editan mientras el login está en curso, el rechazo sale solo en el toast, sin marcar lo nuevo.
- Al cerrar el toast, el foco vuelve a su origen también después de cambiar de ventana.

## 0.4.1 (2026-12-27)

Correcciones de las pantallas de acceso. Sin cambios en el contrato HTTP, la base de datos ni las rutas. Un texto nuevo: `common.closeNotice`.

### Cambiado

- El toast de un error general ya no se cierra solo: queda hasta que se cierra (clic o botón «Cerrar aviso», también con teclado; el foco vuelve a donde estaba), se reintenta o se cambia de pantalla. Con pantalla chica y texto grande, entra completo. El de la contraseña rechazada sigue durando 8 segundos, porque el mensaje queda bajo el campo.
- El botón de tema se desplaza con la página en lugar de quedar fijo, así no tapa el contenido.

### Corregido

- En el login, corregir solo el email quita el error de la contraseña rechazada.
- Al rechazarse las credenciales, el campo de email queda descrito por el mismo mensaje que la contraseña.

### Pruebas

- La verificación de email vuelve a comprobar que el mensaje sale bajo el campo.
- Las dos pruebas E2E más largas tienen el triple de tiempo, para que no fallen con la máquina cargada.

## 0.4.0 (2026-12-27)

Cambia el aspecto de las pantallas de acceso. Sin cambios en el contrato HTTP, la base de datos, las rutas ni los textos.

### Cambiado

- Nueva composición: una sola escena con la marca a un lado (lema grande y anillos de fondo que giran despacio) y el formulario en una tarjeta. En pantallas angostas, el logo y el nombre encabezan la tarjeta.
- Campos de 52 px con icono, botones en forma de píldora, botón de Google con su logo y avisos con icono y fondo del tono.
- El botón enviado conserva su tamaño y recupera el foco si la respuesta no lo lleva a otro lado.
- El cambio de tema se abre en círculo desde el botón (View Transitions). Los bloques entran escalonados. Con movimiento reducido no se desplaza nada.
- Los errores generales de la API salen solo en un toast, ya no también en un cartel. El toast se anuncia a los lectores de pantalla y dura 8 segundos en vez de 5. Siguen a la vista: email sin verificar, enlace vencido, correo enviado y errores de la vuelta de Google.
- Cuando la API rechaza las credenciales (login) o la contraseña (verificación de email), el mensaje sale debajo del campo de contraseña y en el toast, y el foco queda en la contraseña. En el login se marcan los dos campos y el texto sigue siendo genérico: no dice cuál está mal.
- La contraseña nueva (registro y restablecimiento) muestra mientras se escribe si cumple el requisito.

### Para apps que ya copiaron el componente

- Los tokens y las propiedades de los componentes conservan sus nombres. Se suman tokens en `index.css` y las clases `ui-*`; `FormField` acepta `meets`.
- `brand.ts` no cambia de forma. La imagen de `brand.logo` ahora acompaña al nombre (antes solo se veía en el panel lateral).
- Archivos nuevos: `shared/ui/icons.tsx`, `brand-mark.tsx`, `error-toast.tsx` y `app/layouts/Motif.tsx`.
- Si una pantalla propia dependía de que `FormError` o `LogoutButton` dejaran un cartel, ahora ese error va en el toast.
- `StatusMessage` ya no acepta `toast` ni `toastKey`: para eso está `ErrorToast`.

## 0.3.1 (2026-12-17)

Solo cambian las herramientas de prueba: la app es la misma que en la 0.3.0.

### Agregado

- `npm run test:e2e -- <archivo>[:línea]` corre solo esas pruebas E2E. Sin filtro sigue corriendo la suite completa, y un filtro que no coincide con ningún archivo es un error.

## 0.3.0 (2026-12-17)

Sin cambios en el contrato HTTP ni en la base de datos.

### Agregado

- Botón para mostrar u ocultar la contraseña en todos los campos de contraseña (`shared/ui/password-input.tsx`).
- Aviso emergente (toast) cuando falla una acción de acceso, además del mensaje en la página (`shared/ui/toaster.tsx`). No se anuncia dos veces a los lectores de pantalla.
- `scripts/check-version.mjs`: dice qué versión del componente tiene una app y cuál es la última publicada.

### Corregido

- La guarda de `E2E_PROJECT` resuelve las variables de `COMPOSE_PROJECT_NAME` en el `.env` y, si no puede, se niega a correr (el script borra volúmenes).
- Los E2E eligen el correo más nuevo por fecha, sin depender del orden en que responde Mailpit.
- La etapa `build` de los Dockerfiles ya no copia `e2e/`.

### Cambiado (importa al traerlo a una app existente)

- `App.tsx` monta `<Toaster />`, `FormField` usa `PasswordInput` para `type="password"` y `texts.fields` suma `showPassword` y `hidePassword`.
- El selector desplegable de tema se reemplaza por un botón de icono (sol o luna) arriba a la derecha que alterna claro y oscuro. Ya no existe la opción «Sistema»: sin elección guardada se sigue al sistema y, tras elegir, se guarda en `localStorage` (clave `theme`).
- `ThemeSelect` (`shared/ui/theme-select.tsx`) pasa a `ThemeToggle` (`shared/ui/theme-toggle.tsx`) y `texts.theme` solo tiene `light` y `dark`, con el texto accesible de la acción. Los E2E ya no usan `selectOption` para el tema.

## 0.2.0 (2026-12-07)

Facilita adaptar el componente a una app. Sin cambios en el contrato HTTP, la base de datos ni el comportamiento de seguridad (sesión, CSRF, límites, roles).

### Agregado

- Tema claro además del oscuro, según el sistema o a elección (se recuerda en el navegador).
- Textos de la interfaz en `frontend/src/shared/content/texts.ts` y de los correos en `backend/src/modules/mail/templates/texts.ts`.
- Marca en `frontend/src/shared/content/brand.ts`.
- `LogoutButton` y `app/private-pages.tsx` para reemplazar la pantalla de inicio; `paths.home` configurable.
- `scripts/rename.mjs` y la guía `docs/new-app.md`.

### Cambiado (importa al traerlo a una app existente)

- `app/router.tsx` exporta `createRoutes()` en lugar de `routes`.
- Desaparecen `features/auth/lib/messages.ts` y `e2e/support/google-messages.ts`.
- Las pruebas unitarias usan páginas de reemplazo y leen los textos de los archivos de contenido; los E2E concentran lo propio del inicio en `e2e/support/home.ts`.
- `frontend/index.html` toma título e idioma de los archivos de contenido y carga `public/theme-init.js`.

## 0.1.0 (2026-12-05)

Primera versión.

### Incluye

- Registro con email y contraseña (hash argon2id), verificación de email con enlace de un solo uso (exige la contraseña) y reenvío.
- Login, logout y sesión en el servidor con cookie `HttpOnly` y `SameSite=Lax` (`__Host-` con `COOKIE_SECURE=true`).
- Recuperación de contraseña, que cierra las sesiones activas.
- Login con Google (OpenID Connect, código + PKCE) con reglas de vinculación contra el secuestro de cuentas. **Sin probar con credenciales reales.**
- Protección CSRF y límite de intentos.
- Roles `user` y `admin`, con script de seed del primer administrador.
- Interfaz en React (tema oscuro, textos en español) y modo sin backend (`dev:mock`).
- Paquete `contract` con los esquemas Zod compartidos.
- Entorno local con Docker Compose (PostgreSQL, Mailpit, API y web), Dockerfiles de producción, tests, suite E2E de Playwright (que rechaza un nombre de proyecto Compose capaz de pisar el entorno de desarrollo) y CI.

Las limitaciones conocidas están en el [README](README.md#limitaciones-y-avisos).
