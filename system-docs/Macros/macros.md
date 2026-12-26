# Macros

Las tres familias de macros del sistema: macros de código (`ABFMacros`), creadores y ejecutores
de macros de hotbar, y macros de combate invocadas por nombre. Los macros distribuidos en el
compendio están en [../Compendios/packs.md](../Compendios/packs.md). Ajustes de nombres por defecto:
[../Arquitectura/startup-lifecycle.md](../Arquitectura/startup-lifecycle.md). Octubre 2026, Foundry v13,
system animabf 2.2.3.

## `ABFMacros` (`src/module/macros/`)

`ABFMacros.js` exporta `{ damageCalculator, dailyRegeneration }` y en `ready` se asignan a
`game.animabf.macros` (`src/animabf.mjs`).

| Macro | Archivo | Uso |
|---|---|---|
| `damageCalculator` | `functions/damageCalculatorMacro.js` | Abre `dialog/damage-calculator.hbs`. Atajo Ctrl+1 (`src/utils/registerKeyBindings.js`) |
| `dailyRegeneration` | `functions/dailyRegenerationMacro.js` | Diálogo de regeneración por N días (vida, cansancio, zeon, ki, CV) sobre tokens seleccionados; si un no-GM no tiene selección, usa todos los actores de los que es owner. Opción de descanso y checks para omitir recursos. Cálculo puro en `functions/dailyRegeneration.js` |

Compendio: macro script "Regeneración diaria" (`_id` `mDayRegen01AbfXX`, flag
`animabf.systemMacro: dailyRegeneration`) llama a `game.animabf.macros.dailyRegeneration()`.
Verificación: [../../qa/daily-regeneration/manual-foundry.md](../../qa/daily-regeneration/manual-foundry.md).

Reglas aplicadas en un día:

| Recurso | Con descanso | Sin descanso |
|---|---|---|
| Vida | `regeneration.resting` (convertido a 1 día) | `regeneration.normal` |
| Cansancio | +16 (8 h × 1/30 min), tope en máximo | 0 |
| Zeon | `zeonRegeneration.final` | igual |
| Ki | 12/h × 24 (meditación) | 6/h × 24 |
| CV | +24 (1/h) | igual |

## Creadores y ejecutores de hotbar

Soltar un item de un actor en la hotbar dispara el hook `hotbarDrop` (`src/animabf.mjs`):

1. `resolveHotbarMacroCreatorId(item)` (`src/utils/resolveHotbarMacroCreatorId.js`) toma
   `item.system.hotbarMacroCreatorId` o el valor por tipo: `weapon` -> `weapon.attack`,
   `spell` -> `spell.cast`, `psychicPower` -> `psychicPower.cast`, `entityPower` ->
   `entityPower.invoke`.
2. `macroCreators[id]({ actor, item, slot })` crea la macro; el hook devuelve `false` para evitar la
   macro por defecto de Foundry.
3. Al ejecutarse, la macro llama a `game.animabf.macros.execute({ id, actorUuid, itemUuid, ... })`,
   que resuelve actor e item con `fromUuid` y llama a `macroExecutors[id]({ actor, item, ...extra })`.

`src/utils/macroCreatorRegistry.js` descubre con glob los módulos de
`src/utils/macroCreators/*.js` (y `**/macroCreators/*.js`):

| Registro | Formas aceptadas en un módulo |
|---|---|
| `macroCreators` | `default` + `export const id` / `ids`; export `creators = { id: fn }`; función exportada con propiedad estática `.id` |
| `macroExecutors` | export `executor` + `id` / `ids`; export `executors = { id: fn }`; función exportada con propiedad estática `.execId` |

Un id repetido sobrescribe con `console.warn`. Módulos actuales: `castPsychicPower.js`,
`castSpell.js`, `invokeEntityPower.js`, `weaponAttack.js`, `createItemMacro.js`.

## Macros de combate por nombre

`executeMacro(name, args)` (`src/module/utils/functions/executeMacro.js`) espera 250 ms y ejecuta
`game.macros.getName(name).execute(args)`. Si la macro no existe usa el ajuste por defecto:

| Condición | Ajuste |
|---|---|
| `args.shieldId` | `MACRO_SHIELD_DEFAULT` |
| `args.projectile?.name` | `MACRO_PROJECTILE_DEFAULT` |
| resto | `MACRO_ATTACK_DEFAULT` |

Nombre buscado: para armas `MACRO_PREFIX_ATTACK + nombre del arma`; para hechizos `spellName`; para
poderes `powerName`; `values.macro` lo sustituye. Lo invocan `GMCombatDialog.executeCombatMacro` y
`ABFActor.newSupernaturalShield` / `deleteSupernaturalShield` (con `newShield` true o false).

## Macros del compendio

`src/packs/macros/` contiene macros de tipo `script` (ver packs). La macro
"Ejecutar migración seleccionada" (`_id` `mIgRunSel01AbfXX`, flag
`animabf.systemMacro: runSelectedMigration`, solo GM) llama a
`game.animabf.migrations.promptSelectAndRun()`. "Regeneración diaria"
(`mDayRegen01AbfXX`) llama a `game.animabf.macros.dailyRegeneration()`.
