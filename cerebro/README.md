# Cerebro de Limphoria

Aquí vive todo lo que sirve para **trabajar** en Limphoria (no lo que ven los clientes):

| Carpeta | Qué es |
|---|---|
| `skills/` | Instrucciones paso a paso que Claude sigue para tareas repetidas: publicar, editar la tienda, cambiar el juego, probarlo, crear fotos. Claude las carga solo (están enlazadas desde `.claude/skills`). |
| `prompts/` | Prompts listos para copiar y pegar: pedirle cosas a Claude o crear imágenes en otra IA. Aquí se guardan los prompts nuevos que funcionen bien. |
| `decisiones.md` | Historial de lo que el dueño ya decidió (para no deshacerlo). |
| `contexto.md` | Lo que hay que saber del proyecto: la marca, las reglas, cómo está hecho. Claude lo lee al empezar (desde `CLAUDE.md` en la raíz). |

## Cómo usarlo

- **Para pedir algo a Claude**: abre `prompts/`, copia la plantilla que se parezca a lo que quieres, completa lo que está entre [corchetes] y pégalo.
- **Para guardar un prompt nuevo**: crea un archivo `.md` en `prompts/` con un nombre corto (por ejemplo `promo-navidad.md`). Escribe arriba para qué sirve.
- **Para una skill nueva**: crea una carpeta en `skills/` con un archivo `SKILL.md` (copia el formato de las que ya existen). O pídele a Claude: «crea una skill para [tarea]».
