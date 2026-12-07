# Mejoras a evaluar en agentes y flujo (dev-squad)

Registro abierto: el Orquestador suma puntos durante el proyecto y se revisan con Jose al terminar. El 2026-12-05 Jose informó que aplicó las mejoras a la skill; no se verificó punto por punto.

## Observado hasta T2 (2026-12-04)

| # | Área | Qué pasó | Propuesta |
|---|---|---|---|
| 1 | Fase 0 | ~~La estructura del repo, el idioma de los nombres y la carpeta local no se confirmaron al inicio: el repo se reestructuró dos veces, la carpeta se renombró y hubo que frenar a DevOps tres veces~~ | ~~Preguntar estructura, nombres y rutas antes de crear nada~~ ✅ aplicada (2026-12-07) |
| 2 | Fase 0 | ~~`gh` y el MCP de GitHub usaban cuentas distintas y el MCP no pudo crear el repo (403)~~ | ~~Comprobar cuenta y permisos de escritura de ambas vías al arrancar~~ ✅ aplicada (2026-12-07) |
| 3 | Skill | ~~`ubicaciones.md` sigue apuntando a `Componentes reusables` y a `componentes-reusables`~~ | ~~Actualizar a `reusable-components` y `CATALOG.md`~~ ✅ aplicada (2026-12-07) |
| 4 | Arquitecto | Las carpetas permitidas quedaron cortas (`package-lock.json`, `package.json` raíz) | Revisar en fase 1 qué archivos compartidos toca cada tarjeta |
| 5 | Tarjeta de base | ~~T1 se revisó con workspaces vacíos: el CI podía dar verde en falso y la recarga rota apareció recién en QA (3 rondas)~~ | ~~La tarjeta de base incluye una app mínima real que ejercite CI y Docker~~ ✅ aplicada (2026-12-07) |
| 6 | Consumo | ~~Reanudar agentes para arreglos chicos arrastra contexto grande (reportado: 160k a 240k tokens por agente)~~ | ~~Para correcciones puntuales, comparar contra un agente nuevo con instrucciones cortas; acotar la lectura de estándares~~ ✅ aplicada (2026-12-07) |
| 7 | Consumo | ~~Cada entrega de un subagente genera además un aviso de tarea terminada, que dispara otro turno~~ | ~~Responder esos avisos con lo mínimo~~ ✅ aplicada (2026-12-07) |
| 8 | Docker | ~~Las pruebas de T1 dejaron 105 volúmenes y 29 imágenes~~ | ~~Desde el prompt inicial, cada agente borra lo que él creó (aplicado desde QA de T2 en adelante)~~ ✅ aplicada (2026-12-07) |
| 9 | Flujo de PR | ~~No está definido cómo subir cambios solo de `.squad/` una vez que hay CI: quedan sin commit~~ | ~~Definir una vía liviana para documentación del Orquestador~~ ✅ aplicada (2026-12-07) |
| 10 | Flujo de PR | El flujo dice que mergea el autor; mergeó el Orquestador para no reanudar un agente pesado | Permitir que mergee el Orquestador tras verificar veredictos, SHA y CI |
| 11 | Linear | Faltan los estados In QA y Ready to Merge; la integración pasa a Done y deja la etiqueta | Crear los estados o dejar documentada la limpieza de etiquetas |
| 12 | Orquestador | ~~Editar documentos con scripts de consola rompió una ruta y una tabla en `decisiones.md`~~ | ~~Editar documentos con la herramienta de edición, no con scripts~~ ✅ aplicada (2026-12-07) |
| 13 | UX/UI | ~~Los prototipos se presentaron sin revisión con capturas~~ | ~~Capturarlos antes de pedir la elección~~ ✅ aplicada (2026-12-07) |

## Qué funcionó
- El Reviewer detectó dos casos de CI en verde falso y una regla de capas incompleta.
- QA encontró un fallo real de recarga en Docker ejecutando, no leyendo.
- Exigir veredicto sobre el SHA actual evitó mergear cambios sin revalidar.

## Sumados en T3 y T5
- ~~14. El diseño aprobado tenía un hueco de pre-registro; lo detectó Backend al implementar. Revisar amenazas de auth en fase 1.~~ ✅ aplicada (2026-12-07)
- ~~15. Los tokens de diseño aprobados no cumplen contraste en bordes (WCAG 1.4.11); validar contraste antes de aprobar.~~ ✅ aplicada (2026-12-07)
- 16. Lanzar dos agentes largos en paralelo agotó el límite de uso del plan.
- ~~17. T5 necesitó 3 rondas de Review por datos del usuario anterior en caché: sumar a los estándares de frontend la limpieza de caché al cambiar de sesión.~~ ✅ aplicada (2026-12-07)
- ~~18. La suite E2E que pide cada tarjeta quedó diferida a T6 y los scripts de QA viven fuera del repo: definir en fase 2 quién crea `e2e/` y cuándo.~~ ✅ aplicada (2026-12-07)
- ~~19. Los documentos `.squad/` viajaron dentro de la rama de una feature y obligaron a conciliar la copia local al mergear (relacionado con el punto 9).~~ ✅ aplicada (2026-12-07)
- ~~20. (Pedido de Jose) Reviewer y QA deberían aprobar el PR con la revisión formal de GitHub (Approve), además del comentario con el veredicto. Hoy no es posible: todos los agentes usan la cuenta autora y GitHub no deja aprobar un PR propio. Requiere identidades separadas para Reviewer y QA (GitHub Apps o cuentas con acceso al repo) y definir en `flujo-pr.md` cómo se usan; dos aprobaciones distintas necesitan dos identidades.~~ ✅ aplicada (2026-12-07)

## Sumados en T4 y T6
- 21. La regla de vinculación con Google tenía un hueco (emails fuera de Gmail/Workspace) y el 429 mostraba JSON: se cambió el contrato después de implementar. Sumar ambos casos a la revisión de fase 1 (ampliación del punto 14).
- ~~22. Cada cambio posterior a un veredicto repite Review y QA completos o casi: el PR #6 necesitó 3 rondas. Definir en `flujo-pr.md` una revalidación corta para cambios solo de documentación.~~ ✅ aplicada (2026-12-07)
- ~~23. El README de integración se declaró sin ensayar y QA encontró que no compilaba: la instrucción de reutilizar el componente debe ser un criterio de aceptación que se ensaya.~~ ✅ aplicada (2026-12-07)
- ~~24. Varios agentes dejaron comandos pasar a segundo plano o procesos de espera: pedir desde el prompt que esperen en primer plano.~~ ✅ aplicada (2026-12-07)
