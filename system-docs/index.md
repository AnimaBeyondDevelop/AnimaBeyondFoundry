# Índice de la documentación de Anima Beyond Foundry

Tabla de enrutado de `system-docs/`. El punto de entrada de sesión es [README.md](README.md);
este índice sirve para elegir el doc o los dos que encajan con tu tarea. Reglas de
mantenimiento: [update-docs.md](update-docs.md). Pendientes: [`TODO.md`](../TODO.md).
Revisión completa: octubre 2026, Foundry v13, system `animabf` 2.2.3.

## Arquitectura

| Doc | Léelo cuando necesites |
|---|---|
| [Arquitectura/startup-lifecycle.md](Arquitectura/startup-lifecycle.md) | Qué hace cada hook `init`/`ready`, ajustes registrados, API `game.animabf.*`, hooks globales de `animabf.mjs` |

## Actor

| Doc | Léelo cuando necesites |
|---|---|
| [Actor/data-preparation.md](Actor/data-preparation.md) | Orden de `prepareDerivedData` y `prepareActor`, reset desde `_source`, API de items internos y externos |
| [Actor/typed-nodes.md](Actor/typed-nodes.md) | Marcadores `__type`, `BaseType`, registro de tipos, inflado, tipos concretos, editor genérico |
| [Actor/effect-flow.md](Actor/effect-flow.md) | `runEffectFlow`: ops, ordenación topológica, aplicadores, declaración `abfFlow` de los `mutate*` |
| [Actor/actor-sheet.md](Actor/actor-sheet.md) | `ABFActorSheet`: pestañas, ruta de actualización `system.dynamic.*`, click handlers, menús contextuales |
| [Actor/excel-importer.md](Actor/excel-importer.md) | Importación de personajes desde Excel y de equipo de combate |

## Items

| Doc | Léelo cuando necesites |
|---|---|
| [Items/item-configs.md](Items/item-configs.md) | `ABFItemConfigFactory`, registro, tabla de tipos interno/externo, pasos para añadir un tipo |

## Interfaz

| Doc | Léelo cuando necesites |
|---|---|
| [Interfaz/handlebars-templates.md](Interfaz/handlebars-templates.md) | `Templates`, `HandlebarsPartials`, precarga, reglas de partials de bloque y de ruta |
| [Interfaz/dialogs.md](Interfaz/dialogs.md) | Inventario de diálogos y helpers `utils/dialogs/*` |
| [Interfaz/scss-i18n.md](Interfaz/scss-i18n.md) | Estructura SCSS y build, estructura de claves de `src/lang/*.json` |

## Combate

| Doc | Léelo cuando necesites |
|---|---|
| [Combate/websocket-combat.md](Combate/websocket-combat.md) | Flujo clásico atacante -> GM -> defensor por `game.socket`, tipos de mensaje, `GMCombatDialog` |
| [Combate/chat-combat.md](Combate/chat-combat.md) | Flujo por chat: `ABFAttackData`, defensa, `computeCombatResult`, aplicación de daño, chat actions |
| [Combate/defense-rules.md](Combate/defense-rules.md) | Tipos de defensa, penalizador de defensas múltiples, contraataque, escudos sobrenaturales, masas |

## Rolls

| Doc | Léelo cuando necesites |
|---|---|
| [Rolls/rolls.md](Rolls/rolls.md) | `ABFFoundryRoll` y delegados, reglas de tiradas abiertas, pifias y maestría, fórmulas de dado |

## Efectos

| Doc | Léelo cuando necesites |
|---|---|
| [Efectos/active-effects.md](Efectos/active-effects.md) | Vínculo item <-> ActiveEffect, sincronización, desglose de modificadores |
| [Efectos/applied-external-effect.md](Efectos/applied-external-effect.md) | Modelo `appliedEffect`, regla `application`, ejecución en el propietario, resistir, AE, expiración y liberación, QA |

## Migraciones

| Doc | Léelo cuando necesites |
|---|---|
| [Migraciones/migrations.md](Migraciones/migrations.md) | Cómo se descubren y ejecutan, ajustes de estado, tabla de migraciones 1-27 |

## Compendios

| Doc | Léelo cuando necesites |
|---|---|
| [Compendios/packs.md](Compendios/packs.md) | Los 7 packs, nombres de archivo, `_key`, carpetas, pack/unpack |

## Macros

| Doc | Léelo cuando necesites |
|---|---|
| [Macros/macros.md](Macros/macros.md) | `ABFMacros`, creadores y ejecutores de macros, macros de combate y ajustes por defecto |

## Herramientas

| Doc | Léelo cuando necesites |
|---|---|
| [Herramientas/build-and-deploy.md](Herramientas/build-and-deploy.md) | Scripts npm, Vite, `foundryconfig.json`, copia a `Data/systems` |
| [Herramientas/release-and-ci.md](Herramientas/release-and-ci.md) | `npm run release`, workflows de GitHub, campos de `system.json` |
| [Herramientas/testing.md](Herramientas/testing.md) | Vitest, ubicación de los tests, Cypress, lint y prettier |
| [Herramientas/debug-helpers.md](Herramientas/debug-helpers.md) | `game.animabf.debug`, `game.animabf.migrations`, macro "Ejecutar migración seleccionada" |

## Verificación (`qa/`, fuera de `system-docs/`)

| Doc | Léelo cuando necesites |
|---|---|
| [../qa/README.md](../qa/README.md) | Propósito de `qa/`, estructura por feature, reglas y cómo añadir una feature |
| [../qa/applied-external-effect/manual-foundry.md](../qa/applied-external-effect/manual-foundry.md) | Escenarios clic a clic en Foundry de los efectos externos aplicados |
| [../qa/applied-external-effect/automated-checks.md](../qa/applied-external-effect/automated-checks.md) | Tests y comprobaciones de repo de los efectos externos aplicados, checklist antes de un PR |
| [../qa/active-effects/manual-foundry.md](../qa/active-effects/manual-foundry.md) | Escenarios clic a clic del tope de copias en el panel del Active Effect |
| [../qa/active-effects/automated-checks.md](../qa/active-effects/automated-checks.md) | Tests del helper de acumulación de efectos |
| [../qa/copy-data-path/manual-foundry.md](../qa/copy-data-path/manual-foundry.md) | Clic derecho "Copiar ruta" en la ficha y en las ventanas de edición |
| [../qa/copy-data-path/automated-checks.md](../qa/copy-data-path/automated-checks.md) | Tests del resolvedor de ruta calculada |
| [../qa/daily-regeneration/manual-foundry.md](../qa/daily-regeneration/manual-foundry.md) | Macro de regeneración diaria: descanso, omisión de recursos |
| [../qa/daily-regeneration/automated-checks.md](../qa/daily-regeneration/automated-checks.md) | Tests del cálculo de regeneración diaria |
