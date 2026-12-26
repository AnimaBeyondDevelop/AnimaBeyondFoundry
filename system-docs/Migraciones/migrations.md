# Migraciones de datos

Cómo se descubren, ordenan y ejecutan las migraciones, qué estado guardan y la tabla de las
migraciones existentes. Skill: `.cursor/skills/data-migration`. Guía para personas:
`docs/develop/es/migrations.md`. Herramientas de ejecución manual:
[../Herramientas/debug-helpers.md](../Herramientas/debug-helpers.md). Octubre 2026, Foundry v13,
system animabf 2.2.3.

## Descubrimiento (`src/module/migration/migrate.js`)

- `import.meta.glob` carga de forma ansiosa todos los `.js` bajo `./migrations/` (y variantes
  anidadas), excluyendo `*.test.js`.
- Se registra todo export que sea un objeto con `id`, `version` y `title`: `default` (objeto o
  array), un array `migrations` o cualquier otro export con nombre. El nombre del archivo y el
  nombre del export no influyen. Un `id` duplicado emite `console.warn` y el último registrado
  sustituye al anterior.
- Tipo: `src/module/migration/migrations/Migration.d.ts`. Campos usados: `id`, `version`, `order`,
  `title`, `description`, `filterItems`, `filterActors`, `updateItem`, `updateActor`,
  `updateToken` (no implementado), `migrate`.

## Estado

| Ajuste (`ABFSettingsKeys`) | Contenido |
|---|---|
| `APPLIED_MIGRATIONS` | `{ [id]: systemVersionAlAplicar }` |
| `WORLD_CREATION_SYSTEM_VERSION` | Versión del sistema cuando el mundo se creó (la fija el primer GM en `ready`) |

`migrationApplies(m)` es verdadero si `m.id` no figura en `APPLIED_MIGRATIONS` y
`m.version` es mayor que `WORLD_CREATION_SYSTEM_VERSION` (`isVersionGreater`,
`src/module/utils/functions/isVersionGreater.js`).

## Orden y ejecución

- `compareMigrations`: por `version` y después por `order ?? 0`.
- `applyMigrations()` (GM, hook `ready`): recorre las pendientes en orden, pide confirmación por
  cada una (`ABFDialogs.confirm`) y se detiene en la primera rechazada.
- `applyMigration(m)`: marca `game.animabf._migrationActive = true`; ejecuta
  `migrateWorldItems`, `migrateWorldActors` (actores del mundo y de tokens no enlazados; incluye sus
  items), `migratePacks` (solo compendios de mundo, nunca los de módulos o del sistema),
  `migrateTokens` (lanza error si la migración define `updateToken`) y `migration.migrate?.()`;
  registra `applied[id] = game.system.version` y muestra un aviso de éxito o error.
- Persistencia: un `updateItem` debe devolver el item (se guarda `{ _id, name, system }`); un
  `updateActor` devuelve el actor (se guarda `system`) o `false` si ya persistió por su cuenta.
- La idempotencia depende de cada migración; el ajuste solo evita repetir el mismo `id`.
- Manual (GM): `game.animabf.migrations.list()`, `.run(id)`, `.promptSelectAndRun()`; ignoran el
  filtro de pendientes.

## Tabla de migraciones (`src/module/migration/migrations/`)

| Archivo | id | version / order | Propósito |
|---|---|---|---|
| `1-fix-defaul-fumble.js` | `migration_fix-default-fumble` | 1.0.0 / 1 | Pifias 0 -> 3 y rango abierto 0 -> 90 |
| `2-fix-magic-projection.js` | `migration_fix-magic-projection` | 1.0.0 / 1 | Elimina proyección mágica principal; copia a ofensiva/defensiva si el desequilibrio es 0 |
| `3-fix-alternative-act.js` | `migration_fix-magic-projection` (id repetido) | 1.0.0 / 1 | ACT alternativo pasa a item interno |
| `4-fix-psychic-disciplines-mental-patterns.js` | `migration_fix-psychic-disciplines-mental-patterns` | 1.0.0 / 1 | Normaliza disciplinas y patrones |
| `5-update-spells-powers.js` | `migration_fix-spells-powers` | 1.0.0 / 1 | Actualiza hechizos y poderes internos según compendios |
| `6-fix-old-modifiers.js` | `migration_fix-old-modifiers` | 1.0.0 / 1 | Mueve datos antiguos de `general.modifiers.*.special.value` |
| `7-fix-weapons-ownStrength.js` | `migration_fix-weapons-own-strength` | 1.0.0 / 1 | `weaponFue` -> `hasOwnStr` |
| `8-remove-unused-weaponFue.js` | `migration_remove-unused-weapon-fue` | 1.0.0 / 1 | Elimina `weaponFue` |
| `9-fix-ki-seals.js` | `migration_fix-ki-seals` | 1.0.0 / 1 | Corrige la referencia `IsActive.value` |
| `10-update-spells-structured-data.js` | `migration_update-spells-structured-data` | 2.0.9 / 1 | Datos estructurados de hechizos (desde `animabf.magic`) |
| `11-update-psychic-powers-structured-data.js` | `migration_update-psychic-powers-structured-data` | 2.0.9 / 2 | Ídem para poderes psíquicos (`animabf.psychic`) |
| `12-migrate-characteristics-typed.js` | `migration_migrate-typed-characteristics` | 2.2.0 / 1 | Nodos `Characteristic` |
| `13-migrate-numerical-values-typed.js` | `migration_migrate-typed-numerical-values` | 2.2.0 / 2 | Nodos `NumericalValue` |
| `14-migrate-secondary-special-skills-typed.js` | `migration_migrate-secondary-special-skills-typed` | 2.2.2 / 3 | Array heredado -> mapa de `SecondaryAbility` |
| `15-migrate-defense-type-to-mass-settings.js` | `migration_defense-type-to-mass-settings` | 2.2.3 / 1 | `defenseType` -> `massOfEnemies` / `damageAccumulation` |
| `16-add-is-area-flag.js` | `migration_add-is-area-flag` | 2.2.4 / 2 | `isArea` en grados de hechizo y dificultades psíquicas |
| `17-spell-psychic-resistance-check.js` | `migration_spell-psychic-resistance-check` | 2.2.4 / 6 | Comprobación de resistencia completa (`resistanceEffect`) |
| `18-automation-modifier-multipliers.js` | `migration_automation-modifier-multipliers` | 2.2.4 / 10 | Fatiga booleana -> multiplicador; `negativeLifePointsModifier` |
| `19-all-actions-penalties.js` | `migration_all-actions-penalties` | 2.2.4 / 10 | Separa el penalizador a todas las acciones (fatiga, dolor, deficiencia física, sobrenatural) |
| `20-applied-external-effect.js` | `migration_applied-external-effect-v2` | 2.2.4 / 10 | `resistanceEffect`/`resistance` -> `appliedEffect` en hechizo, poder psíquico y poder de entidad |
| `23-applied-external-effect-fail-tiers.js` | `migration_applied-external-effect-fail-tiers` | 2.2.5 / 10 | Asegura `effects[]` (`failBy: 0`) |
| `24-sync-effect-data-from-active-effect.js` | `migration_sync-effect-data-from-active-effect` | 2.2.5 / 11 | Copia `changes` de los AE a `system.effectData` de items `effect` (actor, devuelve `false`) |
| `25-applied-external-effect-liberation.js` | `migration_applied-external-effect-liberation` | 2.2.5 / 12 | `liberation` de `appliedEffect` y `externalEffect` -> `{ mode, interval, condition, resist }` |
| `26-all-actions-others-penalty.js` | `migration_all-actions-others-penalty` | 2.2.6 / 1 | Penalizador `others` (base, especial, multiplicador, final) en el desglose a toda acción |
| `27-show-effects-tab.js` | `migration_show-effects-tab` | 2.2.7 / 1 | `ui.tabVisibility.effects.value` -> `true` en actores donde no está guardado así |

No existen los números 21 y 22. Los ficheros `*.test.js` (p. ej.
`20-applied-external-effect.test.js`) conviven con las migraciones y quedan excluidos del
descubrimiento.

## Crear una migración

Nuevo archivo `<N>-<descripción>.js` con un objeto `{ id, version, order, title, description,
updateItem?, updateActor?, filterItems?, filterActors? }` exportado; ajusta `template.json` e
`INITIAL_ACTOR_DATA` si cambia la forma de los datos; la `version` debe ser mayor que la de
mundos ya creados para que se considere pendiente.
