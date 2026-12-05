# Changelog

Los cambios de este componente se registran acá. Las versiones siguen [SemVer](https://semver.org/lang/es/) y cada una se etiqueta como `auth-login-vX.Y.Z`.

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
