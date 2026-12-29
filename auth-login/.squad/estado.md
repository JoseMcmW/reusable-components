# Estado
Para continuar este proyecto en otra sesión: `/dev-squad retomar`.

- Versión de la skill: 5
- Proyecto: componente reusable `auth-login`
- Fase actual: terminado, en mantenimiento. Última versión: 0.11.1 (2026-12-29)
- Último avance: ronda 3: plantilla común de correos (0.10.0, JOS-164), E2E de CSP sobre la imagen de producción (JOS-165) y cambio de correo con límite por usuario (0.11.0, JOS-166). Correr la E2E en paralelo quedó analizado y sin implementar (RC-064)
- Próximo paso: ninguno en curso. En el diseño de acceso manda el del componente (JOS-161); queda pendiente que mis-finanzas lo adopte en su repo (RC-062). La baja de cuenta (RC-059) y la E2E en paralelo (RC-064) se rechazaron. Las mejoras abiertas están en el personal brain (`reusable-components-improvements`)
- Esperando del usuario: nada
- Vía de GitHub: `gh` (cuenta JoseMcmW)
- Identidades de Reviewer y QA: comentarios en el PR; Jose decidió no crear las GitHub Apps por ahora
- CI: sin GitHub Actions desde el 2026-12-17, por falta de crédito. Los pasos del workflow se corren en local y se informan en el PR como `CI-LOCAL`. La E2E completa tarda entre 13 y 20 minutos en el equipo de Jose
- GitHub: desde el 2026-12-28, `main` solo cambia por PR (sin borrado ni push forzado) y las alertas de Dependabot están encendidas
- Tareas: ver `config.md`

## Sin probar
- Google con credenciales reales (las carga Jose en `.env`), también contra la imagen web con sus cabeceras.
- SMTP real y HTTPS en producción.
- Safari, dispositivos móviles reales, lector de pantalla e IME. El toque sobre el aviso de la 0.8.0 se probó solo emulado en Chromium.
- La integración de la 0.2.0 en la app de finanzas no se verificó desde este repositorio.

## Versiones
El detalle de cada una está en `../CHANGELOG.md` y sus decisiones, en `decisiones.md`.

| Versión | Fecha | PR | Verificación |
|---|---|---|---|
| 0.11.1 | 2026-12-29 | #51 | Reviewer y QA sobre 76a7fd3; CI local completa sobre 7c7d433 (app 57/57, Google 14/14, prod 3/3). Después solo cambió el título del README |
| 0.11.0 | 2026-12-29 | #48 | Reviewer y QA; CI local completa sobre b8ad90c (app 57/57, Google 13/13, prod 3/3). Después solo se sumó una E2E de Google: spec 14/14 sobre 2a8f8be |
| 0.10.0 | 2026-12-29 | #46 y #47 | Reviewer y QA en cada PR; en el #47 el Reviewer aprobó 01a834b y después hubo rebase y cambios de documentación. CI local completa sobre 4423937: 56/56, 13/13 y 3/3 |
| 0.9.0 | 2026-12-29 | #44 | Reviewer sobre 8f362dc y QA sobre 961018e; después solo cambiaron pruebas y documentos. E2E completa sobre 0483374: 56/56 y 13/13 |
| 0.8.0 | 2026-12-28 | #42 | QA sobre b73fbed; Reviewer sobre 76b99f8 (después solo cambió una E2E). E2E completa sobre 76b99f8: 56/56 y 13/13 |
| 0.7.0 | 2026-12-28 | #40 | Reviewer sobre 4d5dc1e y QA sobre 3c0ee3d; entre los dos solo cambiaron el README, el changelog y un test. E2E 69/70 sobre 8106d66: el que falló medía la pantalla antes de que cargara; corregido, pasó sobre 3c0ee3d |
| 0.6.1 | 2026-12-28 | #39 | Reviewer sobre 010ff04 y QA sobre 4315bdb; después solo cambió el changelog. E2E 70/70 sobre 4315bdb |
| 0.6.0 | 2026-12-28 | #37 | Reviewer y QA sobre f1e1ab9. E2E 70/70 sobre 61f2bd1, antes de mover el servidor a `frontend/server.mjs` |
| 0.5.0 | 2026-12-28 | #36 | Reviewer sobre b684b1b y QA sobre 441388d; el Orquestador verificó el resto en tres navegadores. E2E 70/70 |
| 0.4.5 | 2026-12-28 | #34 | Reviewer y QA sobre cff985d. E2E 64/64 |
| 0.4.4 | 2026-12-27 | #32 | QA sobre 3b3c06c (último punto) y Reviewer sobre 60041fa, no el último commit: se mergeó así por decisión. E2E 61/61 |
| 0.4.3 | 2026-12-27 | #30 | Reviewer y QA sobre ea4a619. E2E 43/43 |
| 0.4.2 | 2026-12-27 | #28 | Reviewer y QA sobre 632d39d. E2E 43/43 |
| 0.4.1 | 2026-12-27 | #26 | Reviewer y QA sobre 518f4f6; después solo cambió el changelog. E2E 42/42 antes de las correcciones y `ui.spec.ts` 12/12 después |
| 0.4.0 | 2026-12-27 | #24 | Mergeada por decisión de Jose: Reviewer y E2E 42/42 sobre 60ff290, QA sobre el commit anterior. Incluye la 0.3.2 (#23, cerrado), que no se publicó |
| 0.3.1 | 2026-12-17 | #21 | JOS-105 |
| 0.3.0 | 2026-12-17 | #20 | JOS-104. Mergeada por decisión de Jose con E2E 41/42: `session.spec.ts:87` falló por falta de memoria del equipo |
| 0.2.0 | 2026-12-07 | #9 | Reviewer y QA. E2E 40/40. El PR #10 tiene ajustes que el tag no incluye |
| 0.1.0 | 2026-12-05 | #6 | JOS-10. Primera versión |

## Mejoras pendientes
Ninguna sin volcar.
