# Preparación de datos del actor

Orden exacto de `ABFActor.prepareDerivedData` y `prepareActor`, cómo se resetea el estado
derivado y cómo se leen y escriben items internos y externos. Nodos tipados:
[typed-nodes.md](typed-nodes.md); cálculo ordenado: [effect-flow.md](effect-flow.md); registro de
items: [../Items/item-configs.md](../Items/item-configs.md). Octubre 2026, Foundry v13, system
animabf 2.2.3.

## Modelo de datos

- Un único tipo de actor, `character`, declarado en `src/template.json` (sin clases
  `DataModel`). Claves de primer nivel de `system`: `ui`, `automationOptions`, `general`,
  `characteristics`, `secondaries`, `combat`, `mystic`, `domine`, `psychic`, `effects`.
- `INITIAL_ACTOR_DATA` (`src/module/actor/constants.js`) es el espejo en JS de esa forma; se
  mezcla en `_preCreate` con `overwrite: false` y fija `system.version`.
- El constructor de `ABFActor` llama a `ensureGeneralSettingsDefaults` y, si
  `system.version` difiere de `INITIAL_ACTOR_DATA.version`, ejecuta `updateSource`.

## `ABFActor.prepareDerivedData()` (async, `src/module/actor/ABFActor.js`)

En este orden:

1. `ensureGeneralSettingsDefaults(this.system)`.
2. `syncMassMemberCountOnActor` y `syncMassAttackBonusOnActor`, ambos con `persist: true`.
3. `inflateSystemFromTypeMarkers(this.system)`.
4. `_removeNullCustomAttributes()` y `_removeNullSecondarySpecialSkills()` (usan
   `updateSource` con claves `-=`).
5. `buildTypedNodes(this, TYPED_PATHS)` (`actor/types/runtimeTypedNodes.js`).
6. `_applyDefaultKeysToTypedNodes()`: escribe `key` (último segmento de la ruta) en los nodos
   que lo tengan vacío.
7. `await prepareActor(this)`.

Foundry no espera a esta promesa. `prepareActor` serializa ejecuciones concurrentes con
`actor.__abfPreparePromise`; `ABFActorSheet.getData` vuelve a ejecutar `prepareDerivedData`.

## `prepareActor(actor)` (`src/module/actor/utils/prepareActor/prepareActor.js`)

| Paso | Qué hace |
|---|---|
| 1. Reset | Duplica `actor._source.system`, lo mezcla sobre `actor.system` (`overwrite`, `insertKeys`, `insertValues`) y vuelve a inflar |
| 2. Items | `prepareItems(actor)` (`prepareItems/prepareItems.js`) |
| 3. Flujo | `runEffectFlow(actor, { derivedFns: DERIVED_DATA_FUNCTIONS })` |
| 4. Solo UI | `general.description.enriched` con `enrichHTML` (sin enriquecer si `game.animabf._migrationActive`); convierte `ui.contractibleItems.*` de string a boolean |

`applyActiveEffects()` está sobrescrito y no hace nada: los ActiveEffects se aplican dentro del
flujo (paso 3). `_applyDynamicEffectValue(value)` evalúa valores de cambios con
`FormulaEvaluator` (`src/utils/formulaEvaluator.js`).

### `prepareItems`

Para cada entrada de `ALL_ITEM_CONFIGURATIONS` llama a `config.resetFieldPath(actor)`. Los items
internos se leen de `system`; los externos se re-adjuntan desde `actor.items` mediante
`onAttach`, `addToFieldPath` y `prepareItem`. El orden de `ITEM_CONFIGURATIONS` importa
(`entityPower` antes de `invocation`).

### `DERIVED_DATA_FUNCTIONS`

Calculadoras `mutate*` heredadas que reciben `actor.system`, en
`src/module/actor/utils/prepareActor/calculations/{actor,items}/**`:

| Grupo | Funciones |
|---|---|
| General | `mutateTotalLevel`, `mutatePresence`, `mutateRegenerationType` |
| Modificadores y armadura | `mutateAllActionsModifier`, `mutateArmorsData`, `mutateTotalArmor`, `mutateNaturalPenaltyUnreduced/Reduction/Final`, `mutatePhysicalModifier`, `mutatePerceptionPenalty` |
| Movimiento y combate | `mutateMovementType`, `mutateMovementDistances`, `mutateAmmoData`, `mutateWeaponsData`, `mutateInitiative` |
| Místico | `mutateActMain`, `mutateActVias`, `mutateInnateMagicMain/Vias`, `mutateMagicProjection*`, `mutateZeonMaintenance`, `mutateSummoning*`, `mutatePreparedSpells` |
| Psíquico | `mutatePsychicProjection*`, `mutatePsychicPotential` |
| Domine | `mutateKiAccumulation{Strength,Agility,Dexterity,Constitution,WillPower,Power}` |

El orden real lo decide `effectFlow` por las declaraciones `abfFlow`, no la posición en el
array. Las resistencias las calcula el tipo `Resistance`; `mutatePrimaryModifiers`,
`mutateCombatData` y `mutateSecondariesData` están comentadas en el array.

## API de items del actor

| Método | Uso |
|---|---|
| `createItem({ type, name, system, flags })` | Item externo: `createEmbeddedDocuments('Item', ...)` |
| `createInnerItem({ type, name, system })` | Item interno: añade `{ _id: nanoid(), type, name, system }` al array de `configuration.fieldPath` con `actor.update` |
| `updateInnerItem({ type, id, name, system }, forceSave)` | Actualiza un item interno |
| `deleteItem(id)` | Borra un item externo |
| `getItemsOf(type)` | Interno -> `getInnerItems(type)`; externo -> `this.items` filtrado y ordenado por `sort`. Sin configuración registra error y devuelve `[]` |
| `getInnerItems(type)` | Lee el array del `fieldPath` y aplica `migrateItem` a cada entrada |
| `getItem(id)` | Item embebido por id |
| `getWeapons()`, `getSpells()`, ... | Atajos sobre `getItemsOf(ABFItems.X)` |

Otros métodos de jugabilidad del actor: `rollAbility`, `applyDamage`, `applyFatigue`, métodos de
escudo sobrenatural (ver [../Combate/defense-rules.md](../Combate/defense-rules.md)),
lanzamiento de conjuros (`mysticCanCastEvaluate`, `evaluateCast`, `mysticCast`,
`consumeAccumulatedZeon`) y mantenimiento de escudos psíquicos.

## Reglas de escritura

- Muta `actor.system` solo para valores derivados; los cambios reales van por `actor.update` o
  `updateSource`.
- Los ActiveEffects se leen de `effect.changes` (nivel superior), no de `effect.system.changes`.
- Los tokens no enlazados se resuelven con `resolveActorFromSpeaker`
  (`src/module/actor/utils/resolveActorForRoll.js`), que devuelve el actor del token con su
  `ActorDelta`.
