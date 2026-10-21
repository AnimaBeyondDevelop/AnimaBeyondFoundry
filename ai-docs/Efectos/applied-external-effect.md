# Efecto externo aplicado (`appliedEffect`)

Modelo de datos y flujo completo de los efectos que un hechizo, poder psíquico, invocación o
poder de entidad aplica a otros actores: autoría, disparo, resolución (aceptar o resistir),
creación del item `externalEffect` con su ActiveEffect, y ticks de recursos. Enlace item-AE:
[active-effects.md](active-effects.md); combate: [../Combate/chat-combat.md](../Combate/chat-combat.md).
QA: [../../qa/applied-external-effect/manual-foundry.md](../../qa/applied-external-effect/manual-foundry.md) y
[../../qa/applied-external-effect/automated-checks.md](../../qa/applied-external-effect/automated-checks.md).
Octubre 2026, Foundry v13, system animabf 2.2.3.

## Dónde vive `appliedEffect`

| Origen | Ubicación | Constructor |
|---|---|---|
| Hechizo | `system.grades.<grado>.appliedEffect` | `SpellItemConfig` |
| Poder psíquico | `system.effects.<dificultad>.appliedEffect` (claves 20, 40, 80, 120, 140, 180...) | `PsychicPowerItemConfig` (`createAppliedExternalEffect({ scalable: false })`) |
| Poder de entidad | `system.appliedEffect` | `EntityPowerItemConfig` (`scalable: true`) |
| Invocación | `InvocationItemConfig` (`prepareItem`) | Normaliza `power.system.appliedEffect` de sus poderes y fija `power.system.hasAppliedEffect` |
| Efecto aplicado en un actor | item `externalEffect` (`system.*` con los mismos campos) | `ExternalEffectItemConfig` |

## Modelo (`src/module/types/common/effectApplicationCheck.js`)

| Campo | Contenido |
|---|---|
| `effect`, `effectSourceUuid` | Espejo de `effects[0]` |
| `effects[]` | Tramos `{ failBy, effect (snapshot de efecto), effectSourceUuid }`; `failBy: 0` es la base; los demás se aplican si el margen de fallo es mayor que `failBy` |
| `application` | `EffectApplicationModes`: `onHit`, `automatic` |
| `resist` | `{ mode, defenderCharacteristics, attackerCharacteristics, difficultySource, difficultyValue, scale?, types, selection, allowComposure }` |
| `duration` | `{ mode, rounds, amount, per }` |
| `scaledModifiers[]` | Modificadores que escalan con el margen de fallo |
| `resourceEffects[]` | Efectos sobre `lifePoints`, `zeon`, `fatigue` |
| `liberation` | `{ interval, condition }` (la interfaz lo muestra deshabilitado) |

Enumeraciones: `EffectResistModes` (`none`, `characteristic`, `resistance`, `presence`),
`EffectDifficultySources` (`fixed`, `valuePlusDie`, `attackerRoll`), `EffectDurationModes`
(`fixed`, `byFailure`, `indefinite`), `ResourceEffectKeys`, `ResourceEffectTimings` (`once`,
`eachRound`), `ResourceEffectScaleModes` (`fixed`, `byFailure`). Listas de opciones expuestas en
`ABFConfig.iterables`.

Funciones principales: `createAppliedExternalEffect`, `ensureAppliedExternalEffect` (normaliza y
convierte), `appliedEffectFromResistanceCheck` (convierte `resistanceEffect` heredado),
`selectEffectsForFailure`, `resolveFailScaledValue` (al menos un intervalo, +1 por cada `per`
puntos de fallo), `bakeScaledModifiersToChanges`, `resolveEffectDurationRounds` (null en
`indefinite`), `buildActiveEffectDuration` (`{ rounds, turns: 0 }`), `resolveResistDifficultyValue`,
`adjustOpposedCharacteristicValues` (cada punto de diferencia por encima de 4 se duplica),
`isAppliedExternalEffectActive`, `hasExternalEffectResistCheck`, `snapshotEffectFromItem`,
`appliedEffectToFormFields`, `appliedEffectFromFormData`, `appliedEffectDialogData`.

Capa compartida y heredada: `src/module/types/common/resistanceCheck.js` (`ResistanceTypes`:
physical, disease, poison, magic, psychic, presence; modos de selección `highest`/`lowest`;
`ensureResistanceCheck`, `resolveResistanceCheck`; `COMPOSURE_BONUS_TABLE` de Frialdad: 40->5,
80->10, 120->15, 140->20, 180->25, 240->30, 280->35, 320->40).
`src/module/combat/utils/resistanceEffectCheck.js` resuelve el efecto de un ataque con esta
precedencia: `appliedEffect` estructurado, luego `resistanceEffect`/`resistance` heredado, luego
texto libre (abreviaturas en español).

## Flujo

1. **Autoría.** `SpellGradeConfigDialog`, `PsychicEffectConfigDialog` y `EntityPowerConfigDialog`
   incluyen el partial `dialog/parts/applied-external-effect-fields` y usan
   `src/module/dialogs/utils/appliedExternalEffectUi.js` (`activateAppliedExternalEffectListeners`,
   `readAppliedEffectFromForm`, `configureEffectEntry`, que abre un `ActiveEffectConfig` en
   memoria y devuelve el resultado a `host.appliedEffect`). Se puede soltar un item `effect` o
   `externalEffect` para tomar un snapshot.
2. **Disparo.**

   | Camino | Comportamiento |
   |---|---|
   | Hoja: `castSpellGrade.js` (ataque rápido), `castPsychicPower.js` | `maybePromptAutomaticExternalEffect` actúa solo con `application === automatic`. El poder psíquico elige la dificultad con `getBestPsychicEffectKey` (clave numérica más alta <= potencial tirado; `src/module/psychic/utils/getBestPsychicEffectKey.js`) |
   | Poder de entidad: `invokeEntityPower.js` | Llama a `promptExternalEffectApplication` al éxito de la invocación |
   | Combate: `GMCombatDialog.js` | Llama a `promptExternalEffectApplication` tras impacto o con `.roll-resistance`; `CombatAttackDialog` construye los datos con `resistanceEffectCheck` |

3. **Resolución** (`src/module/effects/applyExternalEffect.js`).
   - `promptExternalEffectApplication` itera objetivos: modo `none` aplica directo; si no, muestra
     el diálogo aceptar/resistir (`external-effect-accept-resist-dialog.hbs`). Aceptar aplica con
     margen 0; resistir llama a `resolveExternalEffectResist`.
   - `resolveExternalEffectResist`: característica = `1d10 ControlRoll + característica`
     (`system.characteristics.primaries.<key>.final.value`) contra dificultad fija, valor + dado
     o tirada del atacante; presencia = `1d100 + presencia` (+ Frialdad si se permite);
     resistencia = `1d100 + max/min(resistencias) - dificultad`. Con fallo,
     `failMargin = difficulty - total`.
   - `applyExternalEffectsForFailure` aplica todos los tramos que cumplen el margen (si ninguno
     cumple pero hay `scaledModifiers` o `resourceEffects`, usa `effects[0]`); solo el primer
     tramo incorpora los modificadores escalados y ejecuta `applyResourceEffectsOnce`.
   - `applyExternalEffectToActor` crea el item `externalEffect` (nombre con sufijo `(>failBy)` en
     tramos no base; flags `animabf.externalEffectSourceUuid`, `failBy`, `failMargin`,
     `durationRounds`) y llama a `ensureLinkedEffectForItem`.
   - `removeExternalEffect(actor, itemId)` borra el item y su AE vinculado.
4. **Ticks** (`src/module/effects/tickExternalEffectResources.js`): el GM activo, en el hook
   `combatRound`, aplica `applyResourceEffectsEachRound` a cada item `externalEffect` activo con
   `resourceEffects` de tipo `eachRound`, usando `flags.animabf.failMargin`.
   `applyResourceDelta` (`src/module/effects/applyResourceEffects.js`) modifica el recurso.
5. **Duración.** `indefinite` produce un AE sin duración; `fixed` y `byFailure` fijan rondas.

## Lista de efectos externos en la hoja

`templates/actor/parts/effects/parts/external-effects-list.hbs` lista nombre y casilla de
activación; `ABFActorSheet._onExternalEffectControl` alterna el estado.
`ExternalEffectItemConfig.onDelete` elimina el AE vinculado y el item; `prepareItem` vuelve a
ejecutar `ensureAppliedExternalEffect`.

## Migraciones relacionadas

`20-applied-external-effect.js`, `23-applied-external-effect-fail-tiers.js`,
`24-sync-effect-data-from-active-effect.js`, `17-spell-psychic-resistance-check.js` (ver
[../Migraciones/migrations.md](../Migraciones/migrations.md)).

## QA y tests

`game.animabf.debug.externalEffects` ([../Herramientas/debug-helpers.md](../Herramientas/debug-helpers.md)).
Tests y comprobaciones:
[../../qa/applied-external-effect/automated-checks.md](../../qa/applied-external-effect/automated-checks.md).
