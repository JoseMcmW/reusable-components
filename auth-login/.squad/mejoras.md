# Mejoras detectadas en la skill
Solo hallazgos generales (ver `automejora.md`). Estado: nuevo, aplicar, descartado, esperar.

| Tipo | Dónde | Qué pasó | Propuesta general | Impacto | Veces | Estado |
|---|---|---|---|---|---|---|
| Falla | `SKILL.md`, «Cómo usar los roles» | Al retomar (2026-12-07), `dev-squad:squad-reviewer` y `squad-reviewer` no estaban disponibles en la sesión (solo agentes generales). Se usó un agente general con el mismo encargo | Que el arranque compruebe si los agentes del plugin existen y avise una vez, o que la skill explique cómo instalarlos | Bajo: el reemplazo funciona, pero el Reviewer pierde la restricción de no editar archivos | 1 | Nuevo |
| Mejora | `plantillas/agents.md` | La plantilla supone un proyecto en la raíz del repo. En un repo con varios componentes (`reusable-components`) hay que decidir dónde va y qué comandos lleva | Agregar una nota: en un repo con varios componentes, `AGENTS.md` va en la raíz y lista comandos por componente | Bajo | 1 | Nuevo |
