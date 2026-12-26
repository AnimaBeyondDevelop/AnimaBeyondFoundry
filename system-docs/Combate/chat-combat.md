# Combate por chat (`ABFAttackData`)

Flujo basado en mensajes de chat: el ataque se publica con botones de defensa, cada objetivo
defiende desde su propio diálogo, y el daño se aplica con botones del mensaje de resultado. El
flujo clásico está en [websocket-combat.md](websocket-combat.md); reglas en
[defense-rules.md](defense-rules.md); tiradas en [../Rolls/rolls.md](../Rolls/rolls.md).
Octubre 2026, Foundry v13, system animabf 2.2.3.

## Piezas

| Pieza | Ruta |
|---|---|
| Datos de ataque (builder) | `src/module/combat/ABFAttackData.js` |
| Datos de defensa | `src/module/combat/ABFDefenseData.js` |
| Resultado | `src/module/combat/ABFCombatResultData.js`, `src/module/combat/computeCombatResult.js` |
| Defensa automática | `src/module/combat/autoRollDefenseAgainstAttack.js` |
| Estrategias de defensa | `src/module/combat/DefenseStrategies.js` |
| Diálogos | `src/module/dialogs/AttackConfigurationDialog.js`, `SpellAttackConfigurationDialog.js`, `DefenseConfigurationDialog.js` |
| Plantillas de chat | `Templates.Chat.*` (`AttackData`, `AttackTargetsChips`, `CombatResult`, `AutoCombatResult`, `MultiDefenseResult`) en `src/templates/chat/` |
| Acciones de chat | `src/utils/chatActionHandlers.js` y `src/utils/chatActionHandlers/*.js` |
| Estado de objetivos | `src/utils/updateAttackTargetsFlag.js` |
| Visibilidad | `src/module/utils/chatVisibility.js` (`getChatVisibilityOptions()` -> `{ rollMode, whisper?, blind? }`) |

## Flujo

1. **Ataque.** `AttackConfigurationDialog`, `SpellAttackConfigurationDialog` y los callbacks
   `castSpellGrade.js`, `castPsychicPower.js`, `invokeEntityPower.js`, `createDefaultWeaponAttack.js`
   construyen `ABFAttackData.builder()...build()` y llaman a `toChatMessage()`.
   En `castPsychicPower`, la tirada de potencial es `1d100PsychicRoll` más
   `system.psychic.psychicPotential.final.value` de la ficha, más `system.bonus.value` del poder,
   más el modificador del diálogo (`buildPsychicPotentialFormula` en
   `src/module/psychic/utils/buildPsychicPotentialFormula.js`).
2. **Mensaje.** `toChatMessage` crea un `ChatMessage` con
   `flags.animabf = { kind: 'attackData', attackData, sessionId, sessionMeta, targets[] }` y lo
   vuelve a renderizar con `messageId`. Requiere actor y arma resolubles; avisa con
   `ui.notifications.warn` si faltan. Vía pública para macros: `game.animabf.api.ABFAttackData`.
3. **Defensa.** La plantilla `chat/attack-data.hbs` ofrece `defend`, `auto-defend` y
   `auto-defend-pending`; `chat/attack-targets-chips.hbs` ofrece `defend-target` por objetivo.
   `DefenseConfigurationDialog._sendDefenseToChat(type)` tira la defensa (`dodge`, `block`,
   `shield`).
4. **Resultado.** `computeCombatResult(attackData, defenseData)` devuelve un
   `ABFCombatResultData` y el diálogo publica un mensaje `combatResult` (`Templates.Chat.CombatResult`)
   con `damageControl: { appliedOnce, apps }`; el objetivo pasa a `done` mediante
   `updateAttackTargetsFlag`.
   Si `attackData.onHitEffects` trae efectos externos `onHit` y `damagePercentage >= 10`,
   `applyOnHitEffectsFromAttack` los solicita al defensor tras publicar el resultado
   ([../Efectos/applied-external-effect.md](../Efectos/applied-external-effect.md)).
5. **Daño.** El botón `animabf-apply-damage` ejecuta `applyDamageActionHandler`; los botones
   multiobjetivo `animabf-apply-multi-entry` / `animabf-apply-multi-remaining` ejecutan
   `applyMultiDefenseActions.js`.

## `computeCombatResult`

- `difference = attackAbility - max(0, defenseAbility)`.
- Contraataque si `difference <= 0` y `attackData.canBeCounterAttacked !== false` y
  `defenseData.canCounterAttack !== false`; bono = `floor(-difference * 0.5 / 5) * 5` (sin tope).
- Daño base final: `round(max(0, damage - damageReduction) / 10) * 10`.
- Armadura final (`getFinalArmor`): con `ignoreArmor` y armadura inmodificable, `ceil(armor / 2)`;
  solo `ignoreArmor`, 0; solo inmodificable, `armor`; resto, `armor - reducedArmor`; mínimo 0.
- Porcentaje: `max(0, floor(difference / 10) * 10 - finalArmor * 10 - 20)`; `damageFinal =
  base * porcentaje / 100`.
- `isCritical` si `lifePercentRemoved >= 50` o `automaticCrit`; `baseCriticalValue = damageFinal +
  critBonus + critDamageBonus`.
- Efecto lateral: `tryApplySupernaturalShieldWear` descuenta puntos del escudo y lo elimina a 0
  cuando `defenseType` es `shield`/`supernaturalShield` y `difference <= 0`
  ([defense-rules.md](defense-rules.md)).

## Estado de los objetivos

`flags.animabf.targets[]` guarda `{ tokenUuid, actorUuid, state, label, rolledBy }` con
`state` en `pending`, `rolling`, `done`, `expired`. `updateAttackTargetsFlag` escribe el flag
directamente si el usuario es GM o autor del mensaje; si no, emite `{ op: 'updateAttackTargets',
messageId, entry }` por el socket `system.animabf` y el GM lo aplica
([../Arquitectura/startup-lifecycle.md](../Arquitectura/startup-lifecycle.md)). La clave de búsqueda
prefiere `tokenUuid`; `actorUuid` contiene el id del actor. `_handleChatMessage`
(`animabf.mjs`) pinta los chips ordenados por estado.

## Acciones de chat

`src/utils/chatActionHandlers.js` carga con glob `./chatActionHandlers/*.js` (y variantes
`**/chatActionHandlers/*.js`, `chatActions`). Un handler se registra con un export por defecto más
`export const action`/`actions`, con un export `handlers = { id: fn }` o con una función con
propiedad estática `.action`. Un id duplicado se sobrescribe con un `console.warn`.

| Acción (`data-action`) | Handler | Notas |
|---|---|---|
| `defend` | `defendActionHandler` | Exige exactamente un token seleccionado o propio. Acumulación -> `sendAccumulationZeroDefense`; masa -> `sendMassFixedDefense` (sin diálogo); resto -> `DefenseConfigurationDialog` |
| `defend-target` | `defendTargetActionHandler` | Resuelve el objetivo desde `flags.targets`. Misma bifurcación acumulación / masa / diálogo que `defend` |
| `auto-defend` | `autoDefendActionHandler` | Usa los tokens seleccionados; publica `kind: 'multiDefenseResult'` |
| `auto-defend-pending` | `autoDefendPendingActionHandler` | Solo GM; defiende todos los `pending` |
| `animabf-apply-damage` | `applyDamageActionHandler` | `data-mult` escala el daño; confirma si `damageControl.appliedOnce` |
| `animabf-apply-multi-entry`, `animabf-apply-multi-remaining` | `applyMultiDefenseActions.js` | Aplicación multiobjetivo |
| `animabf-release-external-effect` | `releaseExternalEffectActionHandler` | Libera un efecto externo (`data-actor-uuid`, `data-item-id`); solo GM o propietario del actor |
| `animabf-resist-external-effect`, `animabf-accept-external-effect` | `resistExternalEffectActionHandler` | Mensaje `kind: 'externalEffect'` publicado al lanzar un efecto; actúa sobre los tokens controlados (ver [../Efectos/applied-external-effect.md](../Efectos/applied-external-effect.md)) |

El enrutado está en `animabf.mjs` (`renderChatMessageHTML` -> clic en `.chat-action-button` ->
`chatActionHandlers[btn.dataset.action](message, html, btn.dataset)`). Elementos con `.only-if-gm`
o `data-requires-permission="gm"` se eliminan para no-GM; `.only-if-owner` para quien no sea
propietario del actor del mensaje.

## Defensa automática (`autoRollDefenseAgainstAttack.js`)

| Caso | Comportamiento |
|---|---|
| Acumulación de daño (`usesResistanceDefenseRules`) | Defensa 0 sin tirada (`src/utils/sendAccumulationZeroDefense.js`: la AT sigue aplicando y publica `combatResult` vía `postFixedDefenseCombatResult`) |
| Defensor masa (`usesMassDefenseRules`) | Sin dados; usa el `finalBase` del mejor candidato. Los botones `defend` / `defend-target` llaman a `sendMassFixedDefense` (mismo núcleo + mensaje `combatResult`); `auto-defend` usa esta función directamente |
| Resto | Tira el mejor candidato y acumula defensa si apila (`accumulateDefenses`) |

Atajos de ataque sobrenatural por chat (`invokeEntityPower`, `castSpellGrade`,
`castPsychicPower`, `SpellAttackConfigurationDialog`) suman el bono de masas a la tirada con
`getChatMassAttackBonus` además de escalar el daño x2 vía `combineMassAttackDamage`.

Los efectos externos que se aplican tras el ataque se describen en
[../Efectos/applied-external-effect.md](../Efectos/applied-external-effect.md).
