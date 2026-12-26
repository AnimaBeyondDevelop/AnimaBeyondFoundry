# Efecto externo aplicado (`appliedEffect`)

Modelo de datos y flujo completo de los efectos que un hechizo, poder psíquico, invocación o
poder de entidad aplica a otros actores: autoría, disparo, ejecución en el cliente del propietario,
resolución (aceptar o resistir), creación del item `externalEffect` con su ActiveEffect, ticks de
recursos, expiración y liberación. Enlace item-AE: [active-effects.md](active-effects.md); combate:
[../Combate/chat-combat.md](../Combate/chat-combat.md) y [../Combate/websocket-combat.md](../Combate/websocket-combat.md).
QA: [../../qa/applied-external-effect/manual-foundry.md](../../qa/applied-external-effect/manual-foundry.md) y
[../../qa/applied-external-effect/automated-checks.md](../../qa/applied-external-effect/automated-checks.md).
Noviembre 2026, Foundry v13, system animabf 2.2.3.

## Dónde vive `appliedEffect`

| Origen | Ubicación | Constructor |
|---|---|---|
| Hechizo | `system.grades.<grado>.appliedEffect` | `SpellItemConfig` |
| Poder psíquico | `system.effects.<dificultad>.appliedEffect` (claves 20, 40, 80, 120, 140, 180...) | `PsychicPowerItemConfig` (`createAppliedExternalEffect({ scalable: false })`) |
| Poder de entidad | `system.appliedEffect` | `EntityPowerItemConfig` (`scalable: true`) |
| Invocación | `InvocationItemConfig` (`prepareItem`) | Normaliza `power.system.appliedEffect` de sus poderes y fija `power.system.hasAppliedEffect` |
| Efecto aplicado en un actor | item `externalEffect` (`system.*` con los mismos campos) | `ExternalEffectItemConfig` |

Los compendios de `src/packs/magic/` ya guardan `appliedEffect`; `scripts/convert-packs-applied-effect.mjs`
(`node --import ./scripts/utils/extensionless-resolver.mjs scripts/convert-packs-applied-effect.mjs [--dry]`)
convierte `resistanceEffect` / `resistance` de los JSON fuente reutilizando la migración 20.

## Modelo (`src/module/types/common/effectApplicationCheck.js`)

| Campo | Contenido |
|---|---|
| `effect`, `effectSourceUuid` | Espejo de `effects[0]` |
| `effects[]` | Tramos `{ failBy, effect (snapshot de efecto), effectSourceUuid }`; `failBy: 0` es la base; los demás se aplican si el margen de fallo es mayor que `failBy` |
| `failTierMode` | `all` (defecto): se aplican todos los tramos superados (base + cada "falla por más de N"); `highest`: solo el tramo que corresponde al margen (el superado con `failBy` más alto, o la base si no se supera ninguno). Selector "Efectos por margen" en el partial, visible con resistencia por característica o resistencia; lo lee `selectEffectsForFailure` |
| `application` | `EffectApplicationModes`: `onHit`, `automatic` |
| `resist` | `{ mode, defenderCharacteristics, attackerCharacteristics, difficultySource, difficultyValue, scale?, types, selection, allowComposure, applyStatDifference, applyAttackDifferenceModifier }` |
| `duration` | `{ mode, rounds, amount, per }` |
| `scaledModifiers[]` | Modificadores por fallo `{ key, mode, amount, per }`; `key` es texto libre (ruta que modifica el AE). Ver [Modificadores por fallo](#modificadores-por-fallo) |
| `scaledStacking` | `ScaledStackingModes`: `stack` (por defecto), `replace`, `keepHighest` |
| `resourceEffects[]` | Cambios permanentes de recursos `{ resource, customKey, amount, per, scaleMode, timing, everyRounds, failureMode, releaseOnResist, updateFailureAttr }`. Ver [Recursos por fallo](#recursos-por-fallo) |
| `liberation` | `{ mode, interval, condition, resist: { mode, characteristic, resistanceType, difficultyValue, allowComposure } }` |
| `tickPhase` | `default` (usa el ajuste global) o una fase de `TickPhases` (`roundStart`, `turnStart`, `turnEnd`, `roundEnd`). Cuándo se procesan repeticiones de recursos, recuperación y liberación. Ver [Fases de repetición](#fases-de-repetición-y-recuperación) |
| `recovery` | `{ amount, everyRounds }`: recuperación por defecto de los modificadores por fallo (0 = no recupera). Cada `scaledModifiers[]` puede traer `recovery` propio (`null` = hereda) |
| `output` | Texto narrativo. Vacío o solo espacios no cuenta (`hasOutputText`). Ver [Texto en el chat](#texto-en-el-chat) |

Enumeraciones: `EffectResistModes` (`none`, `characteristic`, `resistance`; la presencia es un tipo de `resistance`),
`EffectDifficultySources` (`fixed`, `valuePlusDie`, `attackerRoll`), `EffectDurationModes`
(`fixed`, `byFailure`, `indefinite`), `EffectLiberationModes` (`none`, `resist`, `manual`),
`ResourceEffectKeys` (`lifePoints`, `zeon`, `fatigue`, `ki`, `psychicPoints`, `custom`),
`ResourceEffectTimings` (`once`, `eachRound`), `ResourceEffectScaleModes` (`fixed`, `byFailure`),
`ResourceEffectFailureModes` (`keep`, `reroll`). Listas de opciones expuestas en `ABFConfig.iterables`
(`effectLiberationModes`, `effectLiberationResistModes`...).

Funciones principales: `createAppliedExternalEffect`, `ensureAppliedExternalEffect` (normaliza y
convierte), `appliedEffectFromResistanceCheck` (convierte `resistanceEffect` heredado),
`selectEffectsForFailure`, `resolveFailScaledValue` (al menos un intervalo, +1 por cada `per`
puntos de fallo), `ensureScaledStacking`, `resolveEffectDurationRounds` (null en
`indefinite`), `buildActiveEffectDuration` (`{ rounds, turns: 0 }`), `resolveResistDifficultyValue`,
`adjustOpposedCharacteristicValues` / `maybeAdjustOpposedCharacteristicValues` (cada punto de
diferencia por encima de 4 se duplica; lo gobierna `resist.applyStatDifference`, default `true`),
`resolveAttackDifferenceModifier` (±3 al lado atacante según `%` de daño onHit; lo gobierna
`resist.applyAttackDifferenceModifier`, default `false`; nunca en seres de acumulación),
`isAppliedExternalEffectActive`, `hasExternalEffectResistCheck`, `snapshotEffectFromItem`,
`ensureEffectLiberation` (un `interval` numérico sin `mode` pasa a `manual`, si no a `none`),
`buildLiberationResistDefinition`, `appliedEffectToFormFields`, `appliedEffectFromFormData`,
`appliedEffectDialogData`.

Capa compartida: `src/module/types/common/resistanceCheck.js` (`ResistanceTypes`: physical,
disease, poison, magic, psychic, presence; modos de selección `highest`/`lowest`;
`COMPOSURE_BONUS_TABLE` de Frialdad: 40->5, 80->10, 120->15, 140->20, 180->25, 240->30, 280->35,
320->40). `src/module/combat/utils/resistanceEffectCheck.js` resuelve el efecto de un ataque con esta
precedencia: `appliedEffect` estructurado, luego `resistanceEffect`/`resistance` heredado, luego
texto libre (abreviaturas en español).

## Valores por defecto

Los defaults de **creación** (`createAppliedExternalEffect` y compañía; `src/template.json` para los
bloques `appliedEffect` y el item `externalEffect`) son:

| Campo | Valor |
|---|---|
| `failTierMode` | `highest` (solo el tramo que corresponde) |
| `resist.mode` | `resistance` (sin tipos ni dificultad la definición sigue inactiva) |
| `resist.applyStatDifference` | `true` (también si falta en datos viejos) |
| `resist.applyAttackDifferenceModifier` | `false` |
| `duration.mode` | `indefinite` |
| `scaledStacking` | `keepHighest` |
| `resourceEffects[].failureMode` (fila nueva) | `reroll` |
| `liberation.resist.mode` | `same` |

`ensureAppliedExternalEffect` solo usa esos defaults con una definición ausente o vacía (`{}`); una
definición parcial ya guardada conserva el relleno antiguo de sus campos ausentes (`all`, `none`,
`fixed`, `stack`, `keep`), para que los efectos existentes no cambien de comportamiento. Para
convertir datos existentes hay una **macro de GM** (no es una migración): "Migrar valores por defecto
de efectos" (`src/packs/macros/`, lógica en `src/module/effects/migrateEffectDefaults.js`, API
`game.animabf.debug.externalEffects.migrateDefaults()`). Solo cambia un campo si conserva el valor
antiguo sin tocar, recorre las definiciones de hechizos, poderes psíquicos y poderes de entidad
(mundo, actores y tokens no enlazados) y tiene modo "solo simular" activo por defecto. La
conversión de `resist.mode` `none` -> `resistance` viene desmarcada porque puede dejar el efecto sin
configurar.

## Regla de `application`

| Modo | Cuándo se aplica |
|---|---|
| `automatic` | Al lanzar (hoja, diálogo de ataque, defensa o invocación), con `maybePromptAutomaticExternalEffect`, sin esperar a ninguna tirada de ataque |
| `onHit` | Solo si el ataque impacta. El payload viaja con el ataque; los lanzamientos sin tirada de impacto (defensas, poderes que no son de ataque) lo aplican al lanzar con `ignoreMode: true` |

Un impacto es `difference - (TA * 10 + 20) >= 10` en el flujo websocket y
`combatResult.damagePercentage >= 10` en el flujo de chat (`isOnHitSatisfied`). Una definición solo
con resistencia (sin cambios, modificadores, recursos ni `output`) no tiene payload
(`hasAppliedEffectContent` es falso) y no se envía como efecto. Un `output` no vacío sí cuenta.
`hasMechanicalEffectPayload` (`buildAttackEffectPayload.js`) es verdadero solo con cambios de
ActiveEffect, `scaledModifiers` o `resourceEffects`.

## Flujo

1. **Autoría.** `SpellGradeConfigDialog`, `PsychicEffectConfigDialog` y `EntityPowerConfigDialog`
   incluyen el partial `dialog/parts/applied-external-effect-fields` y usan
   `src/module/dialogs/utils/appliedExternalEffectUi.js` (`activateAppliedExternalEffectListeners`,
   `readAppliedEffectFromForm`, `configureEffectEntry`, que abre un `ActiveEffectConfig` en
   memoria por encima del diálogo anfitrión con `renderChildAppAboveParent` y devuelve el
   resultado a `host.appliedEffect`). Se puede soltar un item `effect` o `externalEffect` para
   tomar un snapshot.
2. **Disparo.**

   | Camino | Comportamiento |
   |---|---|
   | Hoja: `castSpellGrade.js` (ataque rápido, defensa), `SpellAttackConfigurationDialog`, `castPsychicPower.js` | `buildOnHitEffects` adjunta el payload `onHit` al `ABFAttackData` (`onHitEffects`); `maybePromptAutomaticExternalEffect` aplica `automatic` y, con `ignoreMode`, los lanzamientos sin impacto |
   | Poder psíquico | Elige la dificultad con `getBestPsychicEffectKey` (clave numérica más alta <= potencial tirado; `src/module/psychic/utils/getBestPsychicEffectKey.js`); `CombatAttackDialog` usa el mismo helper para efecto, TA reducida y crítico |
   | Poder de entidad: `invokeEntityPower.js` | `sendEntityPowerAttack` adjunta `onHitEffects` en poderes de ataque; el resto pasa por `maybePromptAutomaticExternalEffect` |
   | Combate websocket: `CombatAttackDialog` + `GMCombatDialog` | `CombatAttackDialog._applyAutomaticEffect` aplica `automatic`; `GMCombatDialog._applyOnHitExternalEffect` aplica `onHit` con `.roll-resistance` o `applyValuesIfBeAble` (ignora `automatic`) |
   | Combate por chat | `applyOnHitEffectsFromAttack` (`src/module/effects/applyOnHitEffects.js`) se llama tras resolver la defensa en `DefenseConfigurationDialog`, `sendAccumulationZeroDefense.js`, `autoDefendActionHandler.js` y `autoDefendPendingActionHandler.js` |

   Sin objetivos seleccionados, `maybePromptAutomaticExternalEffect` avisa con
   `anima.ui.externalEffect.noTargets`. Los objetivos salen de `getTargetActors()`
   (`src/module/actor/utils/getSnapshotTargets.js`).
3. **Ejecución en el propietario.** `requestExternalEffectApplication` (`src/module/effects/`) elige
   por objetivo el ejecutor con `pickExternalEffectExecutor` (usuario actual si es propietario
   activo no GM; otro propietario activo no GM; usuario actual si es GM; cualquier GM activo).
   Si es el usuario actual llama a `promptExternalEffectApplication`; si no, emite por el socket
   `system.animabf` `{ op: 'applyExternalEffect', userId, payload }`, que
   `registerExternalEffectSocket` atiende solo en el cliente destinatario. Sin ejecutor avisa con
   `anima.ui.externalEffect.request.noExecutor`.
4. **Resolución** (`src/module/effects/applyExternalEffect.js`).
   - `promptExternalEffectApplication` itera objetivos: modo `none` aplica directo; si no, muestra
     el diálogo aceptar/resistir (`external-effect-accept-resist-dialog.hbs`; es un `Dialog` cuyo
     cuerpo se renderiza en `_render` con `_getTemplateData()`: no sobrescribir `getData`, que
     debe devolver `{ content, buttons }` o la ventana sale vacía). Aceptar aplica con
     `resolveAcceptedFailMargin` (dados a 0); resistir pide primero el mod del **dueño del
     atacante** cuando la dificultad es enfrentada (`askAttackerResistModifier`, socket
     `askAttackerResistModifier` / reply), luego el mod local del defensor, y llama a
     `resolveExternalEffectResist`.
   - `resolveExternalEffectResist`: característica = `1d10 ControlRoll + característica`
     (`system.characteristics.primaries.<key>.final.value`) contra dificultad fija, valor + dado
     o tirada del atacante. En enfrentadas (`valuePlusDie` / `attackerRoll`) la tirada de
     dificultad lleva en la fórmula la base/característica ajustada, el ±3 de
     `applyAttackDifferenceModifier` (solo si se pasó `damagePercentage` de un onHit y el
     defensor no tiene `damageAccumulation`) y el mod del atacante, de modo que el chat muestra
     el **total**. `applyStatDifference` decide si se aplica
     `adjustOpposedCharacteristicValues`. Resistencia = tirada normal
     `resistanceDie (1d100xa) + max/min(resistencias, incluida la presencia si es un tipo marcado)`
     (+ Frialdad si se permite), sin restar la dificultad. `resisted = total >= difficulty`; con fallo,
     `failMargin = difficulty - total`. El resultado trae `defenderRoll`, `attackerRoll`,
     `defenderTotal` y `rollLabel`.
   - `postExternalEffectResistMessages(result, { actor, name, speaker })` publica las tiradas
     como mensajes normales (atacante con flavor de tirada del atacante; defensor con
     "Resistencia: …") y un **segundo mensaje resumen**
     (`.animabf-external-effect-resist-summary`: tirada vs dificultad y resiste / falla por N).
     Lo usan el diálogo aceptar/resistir, la liberación `resist`, el reroll de recursos y
     `GMCombatDialog` (`.roll-resistance`).
   - `applyExternalEffectsForFailure` aplica todos los tramos que cumplen el margen (si ninguno
     cumple pero hay `scaledModifiers` o `resourceEffects`, usa `effects[0]`); solo el primer
     tramo incorpora los modificadores por fallo y ejecuta `applyResourceEffectsOnce`.
   - `applyExternalEffectToActor` crea el item `externalEffect` (nombre con sufijo `(>failBy)` en
     tramos no base; flags `animabf.externalEffectSourceUuid`, `failBy`, `failMargin`,
     `durationRounds`, `appliedRound`, `appliedCombatId`, `failureAttrKey`) y llama a
     `ensureLinkedEffectForItem`.
   - `removeExternalEffect(actor, itemId)` borra el item, su AE vinculado y el atributo `fallo_*`
     que poseía (si ningún otro efecto lo usa).
5. **Ciclo de vida** (`src/module/effects/externalEffectLifecycle.js`, registrado en `ready` con
   `registerExternalEffectLifecycle`; helpers puros en `externalEffectRounds.js`). Solo actúa el GM
   activo.
   - Eventos de combate: `ABFCombat` sobrescribe `_onStartRound`, `_onEndRound`, `_onStartTurn` y
     `_onEndTurn` (se ejecutan en el GM activo) y llama a `handleCombatPhase(combat, fase,
     { round, combatant })`. Solo se procesan los items cuya fase (`resolveTickPhase`: la propia
     o el ajuste global) coincide con el evento; en las fases de turno, solo los del actor del
     combatiente. Por cada item (`processItemForRound`): si no tiene base de ronda en este combate
     (`needsRoundBaseline`) se fija `appliedRound` / `appliedCombatId` a la ronda actual; si la
     tiene, en este orden: ticks de recursos `eachRound` (`processResourceEffects`; ver
     [Recursos por fallo](#recursos-por-fallo)), recuperación (`processRecovery`), liberación si
     toca (`isLiberationDue`: `interval` rondas desde `appliedRound`) y expiración
     (`isFiniteEffectExpired`: rondas transcurridas >= `durationRounds`; `null` o <= 0 nunca
     expira). Expirar llama a `removeExternalEffect` y deja un mensaje en el chat. El combate
     se busca con `findActorCombat(actor)` (no `game.combat`, que es el de la escena vista): si
     no, la base de ronda se fijaría una ronda tarde.
   - Hook `deleteCombat`: se eliminan los efectos del combate con `durationRounds > 0`.
   - Hook `deleteActiveEffect`: si el AE borrado era de un `externalEffect` (`flags.animabf.external`),
     se borra el item huérfano.
   - Hook `deleteItem` (solo el cliente que borra, `userId === game.user.id`): un `externalEffect`
     borrado por cualquier vía suelta su atributo personalizado `fallo_*`
     (`removeFailureAttributeForItem`).
   - `applyResourceDelta` / `applyResourceEffect` (`src/module/effects/applyResourceEffects.js`)
     modifican el recurso.
6. **Liberación** (`liberation.mode`).
   - `none`: sin liberación.
   - `resist`: cada `interval` rondas se pide al propietario del afectado (no tira el sistema por
     él) el intento de liberación con `requestPeriodicResist` (ver
     [Tiradas periódicas](#tiradas-periódicas-en-el-propietario)): `resolveExternalEffectResist`
     con `buildLiberationResistDefinition` y modificadores; si supera, se llama a
     `removeExternalEffect` y se avisa por chat. Por defecto (`liberation.resist.mode = same`,
     `LIBERATION_RESIST_SAME`) usa **la misma resistencia del efecto** (`item.system.resist`:
     característica o resistencia, dificultad, fuente de dificultad y composure); solo con
     `characteristic` / `resistance` explícitos usa una distinta (dificultad fija, solo defensor).
     Si el efecto no tiene resistencia propia, `same` cae a los valores explícitos guardados.
   - `manual`: cada `interval` rondas se susurra a los propietarios el recordatorio con la
     `condition` y un botón `chat-action-button` `animabf-release-external-effect`
     (`src/utils/chatActionHandlers/releaseExternalEffectActionHandler.js`), que solo funciona
     para GM o propietario del actor y llama a `removeExternalEffect`.

## Modificadores por fallo

Los `scaledModifiers` no se hornean como número: el nivel de fallo vive en un atributo
personalizado del afectado y el AE lo lee con una fórmula. Código en
`src/module/effects/failureAttribute.js`, usado por `applyExternalEffectToActor` (solo el primer
tramo, y solo si algún modificador tiene `amount` distinto de 0).

1. Clave del atributo (`buildFailureAttributeKey`): `fallo_<origen>` si `scaledStacking` es
   `replace` o `keepHighest`; `fallo_<origen>_<id>` si es `stack`, con `<id>` = id del item
   `externalEffect` (se fija con `_id` + `keepId: true` al crearlo). `<origen>` es el nombre del
   conjuro / poder pasado como `sourceName`, saneado por `sanitizeAttributeToken` (solo
   `[A-Za-z0-9_]`, porque `FormulaEvaluator` solo admite eso en las rutas `@`).
2. Con `replace` / `keepHighest` se buscan los items del actor con el mismo
   `flags.animabf.failureAttrKey` (`findItemsOwningFailureAttribute`) y
   `resolveNonStackingConflict` decide: `replace` sustituye siempre; `keepHighest` sustituye solo
   si el nuevo `failMargin` es estrictamente mayor que el guardado en el flag `failMargin`
   (si no, avisa con `anima.ui.externalEffect.scaledModifier.keptHigher` y no aplica nada). Los
   items previos se borran después de crear el nuevo, para que el hook `deleteItem` no borre el
   atributo compartido entre medias.
3. Se escribe `system.effects.customAttributes.<clave>` con `buildFailureAttributeNode`
   (`dataType: 'number'`, `numberData: failMargin`, `locked: true`) y el item guarda el flag
   `animabf.failureAttrKey`.
4. Cada modificador se convierte en un cambio del AE (`buildScaledModifierChanges`) con
   `value = (amount)*max(1,floor(@effects.customAttributes.<clave>.numberData/per))` (al menos un
   intervalo, igual que `resolveFailScaledValue`), `mode: 2`/`type: 'add'` o `mode: 5`/
   `type: 'override'`. `key` es texto libre: el diálogo lo muestra en una fila propia con la
   etiqueta "Atributo modificado" y, debajo, modo, cantidad y "cada".
5. Limpieza: `removeFailureAttributeForItem` (desde `removeExternalEffect` y el hook `deleteItem`)
   borra el atributo si ningún otro `externalEffect` del actor lo referencia.

Los atributos con `locked: true` solo los edita o borra el GM desde la hoja
(`src/module/actor/utils/customAttributeLock.js`; ver [../Actor/typed-nodes.md](../Actor/typed-nodes.md));
no hay guarda en `preUpdateActor`, porque el propietario es quien ejecuta la aplicación por código.
El desglose de tiradas evalúa estas fórmulas con `actor._applyDynamicEffectValue`
([active-effects.md](active-effects.md)).

## Recursos por fallo

`resourceEffects[]` cambia de forma permanente un recurso actual del afectado. Cada entrada:

- `resource`: `lifePoints`, `zeon`, `fatigue`, `ki` (`system.domine.kiAccumulation.generic.value`),
  `psychicPoints` (CV, `system.psychic.psychicPoints.value`) o `custom`. Con `custom`, `customKey` es
  una ruta libre del actor, como la clave de un AE (`resolveResourceEffectPath`). Debe ser
  escribible (`...value`, no `...final.value`); si no existe en el actor,
  `applyResourceDelta` avisa con una notificación y no hace nada.
- `scaleMode` (`fixed` / `byFailure`: `amount` por cada `per` de fallo) y `timing`.
- `timing: once`: se aplica al crear el efecto (`applyResourceEffectsOnce`).
- `timing: eachRound`: se repite cada `everyRounds` asaltos (`isResourceTickDue`, contados desde
  `appliedRound`) en `processResourceEffects` (`externalEffectLifecycle.js`; helpers puros en
  `resourceEffectRounds.js`). `failureMode`:
  - `keep`: usa `flags.animabf.failMargin` (el fallo inicial).
  - `reroll`: pide al propietario del afectado que vuelva a tirar la resistencia del propio efecto
    (`item.system.resist`, `resolveExternalEffectResist`; ver
    [Tiradas periódicas](#tiradas-periódicas-en-el-propietario)). `attackerUuid` y `attackMargin` se guardan en los
    flags del item al aplicar para reconstruir dificultades opuestas o escaladas. Fallar aplica el
    cambio con el nuevo margen; superar lo omite y, con `releaseOnResist`, elimina el efecto
    entero (`removeExternalEffect`, con aviso en el chat). Con `updateFailureAttr`, el nuevo margen
    (0 si se supera) se guarda en el atributo `fallo_*` del item, recalculando sus modificadores.
    Sin resistencia configurada (`resist.mode = none`) el reroll se ignora y se comporta como `keep`.
- Cada cambio de recurso aplicado (`applyResourceEffect`) susurra a los propietarios un mensaje
  `anima.ui.externalEffect.resourceEffect.chat.changed` con el recurso, el cambio y los valores
  antes/después. `applyResourceDelta` parte del valor guardado (`actor._source`) y no del
  preparado, y avisa si la clave no existe.
- UI: cada recurso son varias filas (recurso + clave, cambio, repetición, checkboxes de reroll) en
  `.resource-effect-block`; la visibilidad la gestiona `syncResourceBlock` en
  `appliedExternalEffectUi.js`. Los checkboxes desmarcados no llegan al formulario: se interpretan
  como "off" si la fila se envió (`readResourceFlag` en `appliedEffectFromFormData`).

## Fases de repetición y recuperación

**Fase** (`src/module/effects/tickPhase.js`): `roundStart`, `turnStart`, `turnEnd`, `roundEnd`. El
ajuste de mundo `EXTERNAL_EFFECT_TICK_PHASE` (`settingKeys.js`, por defecto `roundStart`) fija la
global y cada efecto puede sobrescribirla (`tickPhase`; `default` = usar la global). El conteo de
rondas es idéntico en todas las fases: aplicado en la ronda 1 con repetición cada 5, ocurre en la
ronda 6 (`isResourceTickDue`, `isLiberationDue`, `isRecoveryDue`). UI: bloque "Cuándo se repite"
del partial (`${prefix}TickPhase`).

**Recuperación** (`src/module/effects/effectRecovery.js`): los cambios `add` de un AE que bajan un
valor (p. ej. -28 al ataque) se acercan a 0 `amount` cada `everyRounds` rondas (-28 -> -23 -> -18
...); al llegar a 0 el efecto se elimina (`recovery.chat.finished`). Dos niveles: el del efecto
(`recovery`) y el de cada modificador por fallo (`scaledModifiers[].recovery`; si existe, anula al
del efecto; `amount` 0 = ese modificador no se recupera). `buildChangeRecoveryFlag` guarda en el
flag `animabf.changeRecovery` (clave = índice del cambio) la recuperación de cada cambio al crear
el item. `processRecovery` "hornea" (`applyRecoveryTick`): sustituye la fórmula `fallo_*` por el
número actual y actualiza `system.effect.changes` del item y los AE vinculados; a partir de ahí el
valor ya no depende del margen de fallo, así que `updateFailureAttr` no lo afecta. Los cambios con
modo distinto de `add` o sin recuperación no se tocan.

## Tiradas periódicas en el propietario

`src/module/effects/periodicExternalEffect.js`. Las repeticiones de resistencia (reroll de recursos
y liberación `resist`) no las tira el GM: `requestPeriodicResist` elige el ejecutor con
`pickExternalEffectExecutor` y, si no es el usuario actual, emite por el socket `system.animabf`
`{ op: 'periodicExternalEffect' }` (`PERIODIC_SOCKET_OP`), atendida por
`registerExternalEffectSocket` -> `runPeriodicResist`. El ejecutor, con el ajuste "preguntar al
aplicar" activo, abre el diálogo aceptar/resistir con la variante `resourceTick` o `liberation`
(`ExternalEffectAcceptResistDialog`, `variant`; cerrar el diálogo equivale a aceptar en recursos y a
no intentarlo en liberación) y después pide modificadores (`askResistModifier`, `openModDialog`).
Lo mismo ocurre en la tirada inicial (`promptExternalEffectApplication`). La puntuación usa siempre
`.final` (`src/module/effects/resistanceScore.js`: `getCharacteristicFinal`, `getResistanceFinal`,
`getResistanceScore`; sin caer a `.base`). Con el ajuste desactivado se tira sin popup ni
modificador.

## Quitar de mantenimiento un conjuro

Las filas de `selectedSpell` guardan `system.spellUuid.value` (las antiguas se resuelven por nombre
con `resolveSelectedSpellUuid`). `SelectedSpellItemConfig.onDelete` confirma el borrado y llama a
`offerRemoveSpellEffects` (`src/module/effects/removeSpellEffects.js`): busca en todos los actores
(mundo y tokens no enlazados) los `externalEffect` con `flags.animabf.externalEffectSourceUuid` =
conjuro y `attackerUuid` = lanzador (`collectSpellEffects`) y ofrece eliminarlos (diálogo con
casillas). Sin distinguir grados. La eliminación la ejecuta un propietario o GM; si no es el usuario
actual se envía por socket (`REMOVE_EFFECTS_SOCKET_OP` -> `removeExternalEffectsByRequest`).

## Valores escalables ("base + X cada Y hasta Z")

`resist.scale`, y los stats del poder de entidad (`attackAbility`, `defenseAbility`, `damage`,
`area`, `reducedArmor`, `critBonus`, `shieldPoints`), usan `{ value, scale: { amount, per, max } }`
(`src/module/types/mystic/entityPowerScale.js`). Resultado:
`value + floor(margen / per) * amount`, limitado por `max` en la dirección del incremento
(`applyScaleMax`: techo con `amount > 0`, suelo con `amount < 0`; sin efecto con `amount = 0`).
`max: null` (campo vacío en la UI, `readScaleMax`) significa sin límite; un `max` ausente en datos
antiguos se normaliza a `null`, así que no hace falta migración. Los formularios leen y escriben
`<campo>ScaleMax` (`EntityPowerConfigDialog`, `resistanceCheck.js`, `effectApplicationCheck.js`).
En la UI la fila se muestra como `base + X cada Y hasta Z`.

## Separadores visuales del partial

Dos estilos en `generic-dialog.scss`:

- **Sección** (línea sólida de 2px arriba y abajo): bloques `.applied-effect-block` (efectos por
  margen, modificadores por fallo, recursos, liberación). Bloques consecutivos comparten la línea
  del anterior.
- **Lista** (línea discontinua de 1px): entre tramos `failBy` (`.applied-effect-entry:not(.is-base)`)
  y entre cada modificador o recurso (`.applied-effect-list-item + .applied-effect-list-item`).

## Sección plegable

Todo el partial `applied-external-effect-fields.hbs` va dentro de un
`<details class="applied-effect-collapsible">` cuyo `<summary>` es el título "Efecto aplicado".
Los campos de un `<details>` cerrado se siguen enviando con el formulario. El estado
plegado/desplegado se guarda en `localStorage` (`animabf.appliedEffectCollapsed`) desde
`activateAppliedExternalEffectListeners`, para que sobreviva a los re-renders del diálogo.

## AE vinculado: creación única y borrado ordenado

- `ensureLinkedEffectForItem` comparte una única creación por item (mapa de promesas en
  vuelo). Al crear un `externalEffect`, el hook `createItem` y `applyExternalEffectToActor`
  la llaman a la vez; sin esa guarda salían **dos ActiveEffects** y el efecto se aplicaba doble.
- Borrar item y AE en paralelo provoca `Item "<id>" does not exist!`: al borrar el AE el hook
  `deleteActiveEffect` limpia el item huérfano y compite con el borrado explícito. Por eso
  `removeExternalEffect` (y el `delete` de `ABFActorSheet`) borran **primero el item** y luego
  los AE que queden (`findEffectsLinkedToItem` devuelve todos, también duplicados).
- Los AE duplicados que ya existan en un mundo no se limpian solos: bórralos a mano (pestaña de
  efectos del actor, origen apuntando a un item inexistente).

## Nombres de input únicos (FormDataExtended)

`FormDataExtended` de Foundry omite los inputs `disabled`, pero lee el valor con
`form.elements[name]`, que devuelve un `RadioNodeList` (-> array) si **varios** elementos
comparten nombre, aunque uno esté deshabilitado. `Number([..])` es `NaN` -> 0, así que la
dificultad se guardaba siempre como 0. Por eso las variantes de dificultad tienen nombres
distintos: modo característica `<prefix>CharacteristicDifficulty[ScaleAmount|ScalePer|ScaleMax]`,
modo resistencia `<prefix>Difficulty[...]`. `appliedEffectFromFormData` lee la del modo activo
y, si falta (input deshabilitado: modo ninguno o dificultad del atacante), conserva el valor
guardado. Regla: **nunca repetir `name` en el partial** salvo ramas `{{#if}}/{{else}}`
excluyentes. Test: `appliedExternalEffectUi.test.js` (simula esa lectura).

## Re-renders del diálogo y campos sin guardar

Las acciones estructurales (añadir/quitar tramo, recurso o modificador, soltar o limpiar un
efecto) mutan `host.appliedEffect` y re-renderizan el diálogo desde ese snapshot. Antes de
mutar, `activateAppliedExternalEffectListeners` llama a `captureFormState()`, que lee el
formulario con `FormDataExtended` y lo vuelca en `host.appliedEffect`
(`readAppliedEffectFromForm`, con `options.scalable` / `options.prefix`). Sin esto se perdían
los campos aún no guardados (p. ej. la dificultad de la resistencia). `EntityPowerConfigDialog`
pasa `scalable: true`. Cualquier nueva acción que re-renderice debe llamar a `captureFormState()`
primero. Test: `appliedExternalEffectUi.test.js` (jsdom).

## Mensaje de efecto con botón "Resistir"

Al lanzar algo que lleve un `appliedEffect` con contenido, `postExternalEffectMessage`
(`src/module/effects/postExternalEffectMessage.js`) publica un mensaje de chat
`flags.animabf.kind = 'externalEffect'` (plantilla `chat/external-effect.hbs`,
`Templates.Chat.ExternalEffect`), con `flags.animabf.externalEffect = { definition, effectName,
sourceUuid, margin, attackerUuid }`. Se llama una vez por lanzamiento en `castSpellGrade.js`
(defensa y ataque rápido), `SpellAttackConfigurationDialog`, `castPsychicPower.js` (3 ramas),
`invokeEntityPower.js` (antes del `return` de `onHitEffects`) y `CombatAttackDialog._applyAutomaticEffect`.

- Las filas de datos (`buildExternalEffectMessageData`, puro, en `externalEffectMessageData.js`) llevan
  `data-requires-permission="owner"`: solo las ven el propietario del lanzador y el GM. El `output`,
  si lo hay, va delante en `.external-effect-output-text` (`white-space: pre-wrap`) y lo ve toda la mesa.
- Los botones "Intentar resistir" (solo si `hasExternalEffectResistCheck`: modo distinto de `none` y
  la resistencia está configurada) y "Aplicar efecto" van en la misma fila
  (el grupo reutiliza la clase `attack-data-message` y su rejilla) y los ve todo el mundo. Los atiende
  `src/utils/chatActionHandlers/resistExternalEffectActionHandler.js`
  (`animabf-resist-external-effect` / `animabf-accept-external-effect`) sobre los **tokens
  controlados** (`resolveExternalEffectTargets`; un jugador sin selección usa su personaje, el GM
  debe seleccionar). Llaman a `requestExternalEffectApplication` con `decision` (`'resist'` o
  `'accept'`) y `bypassPromptSetting: true`; `decision` viaja en el payload del socket y
  `promptExternalEffectApplication` la respeta: `accept` aplica directo, `resist` tira sin popup salvo que
  haya que elegir característica.
- **Aceptar sin tirar** (botón "Aplicar efecto" y "Aceptar" del popup): el margen de fallo no es 0 sino
  `resolveAcceptedFailMargin` (`applyExternalEffect.js`): se asume un 0 en el dado, es decir, dificultad menos
  valor de resistencia / característica del defensor (con un dado del atacante también tomado como 0), mínimo 0.
  Así los tramos, duraciones y valores que dependen del fallo se escalan. Sin resistencia el margen es 0.
- El margen del mensaje es el de lanzamiento (0 salvo poderes de entidad); en `onHit` por combate el
  margen real del impacto no está disponible en este mensaje.
- Ajuste `EXTERNAL_EFFECT_PROMPT_ENABLED` (world, Boolean, true): si se desactiva,
  `requestExternalEffectApplication` no abre el popup en los flujos automático, `onHit` y combate
  websocket; el mensaje queda como única entrada.

## Texto en el chat

`output` es un `<textarea>` (`${prefix}Output`) al inicio del partial. Al llegar el efecto a un
actor, `postExternalEffectOutputMessage` (`Templates.Chat.ExternalEffectOutput`,
`chat/external-effect-output.hbs`) publica el nombre del efecto, el del actor
(`anima.ui.externalEffect.output.applied`) y el texto, con `getChatVisibilityOptions`. Lo llama
`applyExternalEffectsForFailure` después de crear el item cuando también hay payload mecánico.

Si hay `output` y `hasMechanicalEffectPayload` es falso, esa función publica el mensaje y devuelve
`[]`: no llama a `applyExternalEffectToActor`, así que no hay item `externalEffect` ni ActiveEffect.
La resistencia configurada sigue decidiendo si el efecto llega: superar la tirada no publica el
segundo mensaje. Con la resistencia por defecto sin configurar (`hasExternalEffectResistCheck`
falso) y solo texto, `promptExternalEffectApplication` aplica directo, sin el diálogo aceptar/resistir.

## Permiso para activar/desactivar efectos externos

Ajuste `TOGGLE_EXTERNAL_EFFECT_PERMISSION` (world, Object rol -> bool; por defecto solo ASSISTANT y
GAMEMASTER) con menú `ToggleExternalEffectPermissionsConfig` (base `RolePermissionsConfig`, compartida
con `ModifyDicePermissionsConfig`). El GM siempre puede. Regla pura: `canToggleExternalEffect(user,
permissions)` en `src/module/effects/externalEffectPermissions.js` (`canUserToggleExternalEffect` lee el
ajuste). Se aplica en: hooks `preUpdateActiveEffect` (cambio de `disabled` en un AE con flag `external`)
y `preUpdateItem` (cambio de `system.active` en un `externalEffect`) de `animabf.mjs`, que cancelan
y avisan; `ABFActorSheet._onExternalEffectControl` y el caso `toggle` de `_onEffectControl`;
casillas deshabilitadas en `external-effects-list.hbs` y `items/externalEffect/externalEffect.hbs`
(`canToggleExternalEffect` en `getData`); y `ABFItemSheet._updateObject`, que conserva el `active`
guardado si la casilla no se envía.

## Lista de efectos externos en la hoja

`templates/actor/parts/effects/parts/external-effects-list.hbs` replica `effects-list.hbs`: botón
`add-external-effect`, asa de arrastre, nombre y casilla de activación. El menú contextual lo
construye `ABFActorSheet.buildCommonContextualMenu` con `ExternalEffectItemConfig` (editar abre la
hoja del item; borrar elimina AE e item); `ABFActorSheet._onExternalEffectControl` alterna el
estado. `ExternalEffectItemConfig.prepareItem` vuelve a ejecutar `ensureAppliedExternalEffect`.
`ABFItem.applyActiveEffectToSource` / `fromActiveEffect` escriben `system.effect` y sincronizan el
tramo base de `system.effects` con `syncPrimaryEffectTier`
(`src/module/items/utils/syncPrimaryEffectTier.js`). El hook `dropCanvasData` de `animabf.mjs`
crea en el actor del token tanto items `effect` como `externalEffect`.

## Migraciones relacionadas

`20-applied-external-effect.js`, `23-applied-external-effect-fail-tiers.js`,
`24-sync-effect-data-from-active-effect.js`, `25-applied-external-effect-liberation.js`,
`17-spell-psychic-resistance-check.js` (ver [../Migraciones/migrations.md](../Migraciones/migrations.md)).

## QA y tests

`game.animabf.debug.externalEffects` ([../Herramientas/debug-helpers.md](../Herramientas/debug-helpers.md)).
Tests y comprobaciones:
[../../qa/applied-external-effect/automated-checks.md](../../qa/applied-external-effect/automated-checks.md).
