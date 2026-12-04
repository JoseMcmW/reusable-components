# PRD: componente reusable `auth-login` (v0.1.0)

## Problema
Cada app nueva vuelve a planificar y programar el mismo login. Se necesita una base lista para copiar y adaptar.

## Usuarios
- Jose, como desarrollador que arranca una app nueva.
- Usuarios finales de esas apps (rol `user` o `admin`).

## MVP (historias y criterios de aceptación)

### H1. Registro con email y contraseña
- Crea la cuenta con email válido y contraseña que cumple la política (mínimo 12 caracteres).
- La contraseña se guarda solo como hash (argon2id).
- La respuesta no revela si el email ya existe.
- La cuenta queda sin verificar y se envía el email de verificación.

### H2. Verificación de email
- El enlace es de un solo uso y vence.
- Sin verificar no se puede iniciar sesión con contraseña; se puede reenviar el enlace.

### H3. Login, sesión y logout
- Sesión en el servidor, identificada por cookie `HttpOnly`, `Secure` en producción y `SameSite`.
- La sesión sobrevive a recargar la página y reiniciar el navegador, hasta vencer.
- Logout invalida la sesión en el servidor.
- Protección CSRF en operaciones que cambian estado.
- Límite de intentos en login, registro y recuperación.
- Tras el login se muestra una página protegida en blanco con el email del usuario y botón de salir.

### H4. Login con Google
- Flujo OAuth 2.0 / OpenID Connect con `state` y PKCE, resuelto en el backend.
- Crea la cuenta si no existe; solo vincula con una cuenta existente si Google informa el email verificado, sin permitir secuestro de cuentas no verificadas.
- Termina con la misma cookie de sesión que H3.

### H5. Recuperar contraseña
- Enlace de un solo uso con vencimiento; la respuesta no revela si el email existe.
- Al cambiar la contraseña se cierran las sesiones activas.

### H6. Roles básicos
- Roles `user` (por defecto) y `admin`; guard en backend y ruta protegida en frontend.
- El primer admin se crea con un script de seed.

### H7. Reutilización (objetivo principal)
- `frontend/`, `backend/`, tests y ejemplo ejecutable con un comando documentado (Docker Compose).
- `README.md` (instalación, variables, Google OAuth, correo, personalización, limitaciones), `.env.example`, `CHANGELOG.md`.
- Entrada en el catálogo local `CATALOGO.md`.
- Una app nueva lo adopta copiando la carpeta y configurando variables, sin replanificar.

## Después
Segundo factor, passkeys, otros proveedores sociales, panel de administración, gestión de perfil, i18n.

## Fuera de alcance
Diseño de marca, deploy a producción, lógica de negocio.

## Restricciones y riesgos
- Stack: React + Vite + Tailwind + shadcn/ui; NestJS + PostgreSQL + Prisma.
- Correo por SMTP configurable; en local, Mailpit (sin costo). El proveedor de producción se elige en cada app.
- Google requiere un Client ID y Secret que crea el usuario en Google Cloud. Sin ellos el flujo real no se puede verificar.
- El componente se desactualiza: revisar dependencias al reutilizarlo.
- Ninguna sesión es "segura" solo por usar cookies: depende de los atributos, CSRF y expiración definidos arriba.
