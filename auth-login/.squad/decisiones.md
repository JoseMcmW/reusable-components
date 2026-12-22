# Decisiones
Formato de 7 columnas desde 2026-12-07. Las filas anteriores a esa fecha conservan su decisión y su motivo, unidos en «Decisión y motivo»; las columnas nuevas quedan en «—» porque no se registraron en su momento y no se reconstruyen.

| Fecha | Problema | Alternativas evaluadas | Decisión y motivo | Riesgos que quedan y verificación | Consultados | Aprobó |
|---|---|---|---|---|---|---|
| 2026-12-04 | — | — | Repo privado `componentes-reusables` en la cuenta JoseMcmW. Motivo: Cuenta principal con proyectos | — | — | Jose |
| 2026-12-04 | — | — | Stack React + NestJS + PostgreSQL + Prisma. Motivo: Predeterminado de dev-squad | — | — | Jose |
| 2026-12-04 | — | — | Alcance: registro, verificación, recuperación, roles, login con Google. Motivo: Pedido del usuario | — | — | Jose |
| 2026-12-04 | — | — | Node 26.14 LTS, TypeScript 6.0.x (no 7), NestJS 12.6, Prisma 7.10 (no 8 RC), PostgreSQL 18.7, Zod 4.6, React 19.3, Vite 8.4, Tailwind 4.3. Motivo: Versiones vigentes verificadas en npm/Docker Hub; `@nestjs/swagger` 12 no admite TS 7; Prisma 8 es release candidate | — | — | Jose |
| 2026-12-04 | — | — | Validación con `StandardSchemaValidationPipe` nativo de Nest 12 y Swagger con `standardSchemaConverter` + `zod-openapi`; no usar `nestjs-zod`. Motivo: Soporte oficial; `nestjs-zod` 5.6 no es compatible con Nest 12. Respuestas en Swagger sin verificar: prueba mínima en T2 | — | — | Jose |
| 2026-12-04 | — | — | Esquemas Zod en el workspace `auth-login/contract` (npm workspaces). Motivo: Única fuente del contrato para backend y frontend | — | — | Jose |
| 2026-12-04 | — | — | Backend ESM y tests con Vitest + Supertest (en vez de Jest). Motivo: Nest 12 es ESM y genera proyectos con Vitest; Jest con ESM agrega fricción | — | — | Jose |
| 2026-12-04 | — | — | Arquitectura backend nivel Estándar en todos los módulos. Motivo: Reglas acotadas; Google y SMTP detrás de interfaces | — | — | Jose |
| 2026-12-04 | — | — | Sesión propia en tabla `sessions` (token opaco, solo hash en base), cookie `HttpOnly`, `SameSite=Lax`, `__Host-` en producción, TTL 30 días + inactividad 7 días; sin `express-session`. Motivo: Control total de revocación y atributos con poco código | — | — | Jose |
| 2026-12-04 | — | — | CSRF: chequeo de `Origin`/`Sec-Fetch-Site` + token double-submit firmado con HMAC y ligado a la sesión. Motivo: Recomendación OWASP sin estado extra en servidor; cubre login CSRF | — | — | Jose |
| 2026-12-04 | — | — | Frontend y API en el mismo origen (`/api` vía proxy de Vite / proxy de la app); sin CORS. Motivo: Cookies de primera parte y CSRF más simple | — | — | Jose |
| 2026-12-04 | — | — | Rate limit con `@nestjs/throttler` en memoria. Motivo: Suficiente para una instancia; limitación documentada | — | — | Jose |
| 2026-12-04 | — | — | Enlaces de correo apuntan al frontend, que hace `POST` con el token. Motivo: Evita que escáneres de correo consuman tokens de un solo uso | — | — | Jose |
| 2026-12-04 | — | — | Google: `openid-client` 6, PKCE S256 + `state` + `nonce` en cookie firmada de 10 min. Motivo: Flujo resuelto en backend sin tabla extra | — | — | Jose |
| 2026-12-04 | — | — | Vinculación Google: por `sub`; exige `email_verified`; si la cuenta local no está verificada se vincula anulando contraseña, sesiones y tokens; conflicto de `sub` se rechaza. Motivo: Evita secuestro por pre-registro | — | — | Jose |
| 2026-12-04 | — | — | Docker Compose para el ejemplo ejecutable (db, Mailpit, api, web). Motivo: Lo pide el PRD (H7), excepción a la regla de componentes sin Docker | — | — | Jose |
| 2026-12-04 | — | — | Sin Zustand en el frontend. Motivo: No hay estado de cliente que lo justifique; la sesión va en TanStack Query | — | — | Jose |
| 2026-12-04 | — | — | Pantalla base: propuesta B (dividida, oscura, acento ámbar). Motivo: Elección del usuario | — | — | Jose |
| 2026-12-04 | — | — | Cuenta sin verificar + Google: vincular y anular contraseña y sesiones. Motivo: Anti-secuestro | — | — | Jose |
| 2026-12-04 | — | — | Credenciales de Google: el usuario las carga más adelante. Motivo: Hasta entonces Google se prueba con dobles | — | — | Jose |
| 2026-12-04 | — | — | Un repo privado por componente: `JoseMcmW/auth-login`, solo el login (reemplaza `componentes-reusables`). `CATALOGO.md` queda local en `Componentes reusables`. Motivo: Pedido del usuario | — | — | Jose |
| 2026-12-04 | — | — | Nombres de repos, carpetas, archivos de código y ramas en inglés. Motivo: Preferencia del usuario | — | — | Jose |
| 2026-12-04 | — | — | Un solo repo privado `JoseMcmW/reusable-components` con una carpeta por componente y `CATALOG.md` (reemplaza el repo por componente). Nombres en inglés. Motivo: Pedido del usuario | — | — | Jose |
| 2026-12-04 | — | — | Carpeta local `Desarrollo web/reusable-components` (reemplaza `Componentes reusables`). Motivo: Pedido del usuario | — | — | Jose |
| 2026-12-04 | — | — | T2 a T5 pueden modificar `auth-login/package-lock.json` solo vía `npm install`; conflictos se resuelven regenerándolo. Motivo: Hallazgo de DevOps y Reviewer | — | — | Orquestador |
| 2026-12-04 | — | — | Los Dockerfiles usan un contexto nombrado `workspace`; un hosting de un solo contexto necesita otro esquema (tenerlo en cuenta al integrar). Motivo: Limitación anotada en la revisión del PR #1 | — | — | Orquestador |
| 2026-12-04 | — | — | En Linux con uid distinto de 1000 el entorno Compose puede fallar con `EACCES`; documentarlo en el README (T6). Motivo: Sugerencia de la revisión del PR #1 | — | — | Orquestador |
| 2026-12-04 | — | — | Contrato v2: verificar email exige contraseña (token no se consume si falla); el seed de admin redefine la contraseña, verifica y borra sesiones y tokens. Motivo: Cierra el pre-registro por un tercero | — | — | Jose |
| 2026-12-04 | — | — | Aclarar el borde de campos y botón secundario hasta 3:1 (WCAG 1.4.11). Motivo: El token aprobado no cumplía contraste | — | — | Jose |
| 2026-12-04 | — | — | Contrato v3: Google vincula automáticamente a una cuenta verificada solo si es autoritativo para el email (`@gmail.com` o `hd` del mismo dominio). Motivo: Quien ya no controla la dirección no debe entrar a la cuenta | — | — | Jose |
| 2026-12-04 | — | — | Contrato v3: el rate limit de los endpoints de Google redirige al login con `google_rate_limited`. Motivo: Evita mostrar JSON crudo en el navegador | — | — | Jose |
| 2026-12-05 | — | — | Reviewer y QA aprueban por comentario; no se crean GitHub Apps por ahora. Motivo: Los comentarios alcanzan | — | — | Jose |
| 2026-12-05 | — | — | 0.2.0: páginas con sesión en `app/private-pages.tsx`, `LogoutButton`, pruebas de acceso con páginas de reemplazo y `e2e/support/home.ts` como único punto de los E2E. Motivo: Reemplazar la pantalla de inicio rompía las pruebas al copiar el componente | — | — | Jose (plan) |
| 2026-12-05 | — | — | 0.2.0: textos en un archivo tipado por capa, sin librería de traducción; se mantiene el voseo; las pruebas leen esos archivos. Motivo: Cambiar tono o idioma sin tocar componentes | — | — | Jose (plan) |
| 2026-12-05 | — | — | 0.2.0: tema claro y oscuro con `light-dark()`, preferencia del sistema y elección en `localStorage`; acento ámbar oscuro en claro. Motivo: Contraste AA con los mismos tokens | — | — | Jose (plan) |
| 2026-12-05 | — | — | 0.2.0: `scripts/rename.mjs` y actualización de copias mediante la rama `component`. Motivo: Traer correcciones con un merge de git | — | — | Jose (plan) |
| 2026-12-07 | Dónde guardar la elección de tema | Cookie | 0.2.0: la elección de tema queda en `localStorage` (clave `theme`) y no se borra al cerrar sesión. Motivo: Es una preferencia del dispositivo, sin datos de usuario; una cookie viajaría al servidor sin que lo use. Si el tema debe seguir a la cuenta, guardarlo en el perfil | — | — | Jose |
| 2026-12-07 | Dónde poner `AGENTS.md` y `CLAUDE.md` en un repo con varios componentes | En `auth-login/` | En la raíz del repo, con `CLAUDE.md` que solo importa `@AGENTS.md`. Motivo: La skill pide la raíz y `rename.mjs` copia `auth-login/` a las apps: un `AGENTS.md` dentro viajaría con texto del componente | Con más componentes, cada uno puede sumar el suyo | — | Orquestador |
| 2026-12-08 | Cómo cambiar de tema: el selector desplegable de tres opciones se veía básico y quedaba debajo del formulario | Mantener el `<select>`; botón de tres estados (sistema, claro, oscuro) | Botón de solo icono (sol/luna) fijo arriba a la derecha que alterna claro y oscuro; sin elección sigue al sistema, incluso si cambia con la página abierta, y al hacer clic guarda la contraria en `localStorage`. Motivo: pedido de Jose; es el patrón habitual y ocupa menos. Se pierde la opción «Sistema» explícita | Volver a seguir al sistema exige borrar la clave `theme` del navegador; el tema no se sincroniza entre pestañas abiertas (tarjeta JOS-59). Verificado: pruebas unitarias, E2E de `ui.spec.ts` y CI en verde; revisión visual en 320, 375 y 1280 px | — | Jose |
| 2026-12-22 | La documentación decía que el repo era privado, pero es público | Volver el repo privado | El repo `JoseMcmW/reusable-components` es público, para mostrarlo en el portfolio. Reemplaza lo de «privado» de las filas del 2026-12-04; el resto sigue igual | Licencia MIT (`LICENSE` en la raíz): cualquiera puede reutilizar el código. Todo lo que se commitee queda visible: secretos solo en `.env`, que está ignorado | — | Jose |

## Aprendizajes
