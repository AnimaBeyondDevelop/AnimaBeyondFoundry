# QA: verificación de features

Procedimientos para comprobar que una feature funciona, tanto dentro de Foundry como con
tests y comprobaciones de repo. Octubre 2026, Foundry v13, system animabf 2.2.3.

No contiene pendientes ni el estado de los bugs (van en [../TODO.md](../TODO.md)) ni explica cómo
funciona el sistema (va en [../system-docs/](../system-docs/README.md)).

## Estructura

Una subcarpeta por feature, con dos archivos:

| Archivo | Contenido |
|---|---|
| `manual-foundry.md` | Preparación, escenarios clic a clic y resultado esperado |
| `automated-checks.md` | Tests (`npm run test:run`), comprobaciones de repo (`rg`, scripts) y checklist antes de un PR |

## Reglas

- Solo se escribe el **resultado esperado**; nunca "hoy falla" ni "tras el fix". El estado de un
  bug vive en `TODO.md`.
- Cada procedimiento aparece una sola vez. Los pendientes de `TODO.md` lo enlazan con una línea
  `Verificar:` que cita el escenario.
- Si una feature cambia, se actualiza su `qa/` junto con su doc de `system-docs/`.

## Features

| Carpeta | Feature |
|---|---|
| `applied-external-effect/` | Efectos externos aplicados: [manual-foundry.md](applied-external-effect/manual-foundry.md), [automated-checks.md](applied-external-effect/automated-checks.md) |
| `active-effects/` | Tope de copias en el Active Effect: [manual-foundry.md](active-effects/manual-foundry.md), [automated-checks.md](active-effects/automated-checks.md) |
| `copy-data-path/` | Copiar ruta en el menú contextual: [manual-foundry.md](copy-data-path/manual-foundry.md), [automated-checks.md](copy-data-path/automated-checks.md) |
| `daily-regeneration/` | Macro de regeneración diaria: [manual-foundry.md](daily-regeneration/manual-foundry.md), [automated-checks.md](daily-regeneration/automated-checks.md) |

## Añadir una feature

1. Crea `qa/<feature>/` copiando la estructura de arriba.
2. Añade la fila a la tabla de este archivo y a la sección "Verificación" de
   [../system-docs/index.md](../system-docs/index.md).
3. Enlaza los escenarios desde los pendientes de `TODO.md` con `Verificar:`.
