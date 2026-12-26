# Combate clásico por websocket

Flujo atacante -> GM -> defensor con diálogos propios y mensajes por `game.socket`. El flujo
por chat está en [chat-combat.md](chat-combat.md); reglas de defensa y escudos en
[defense-rules.md](defense-rules.md). Octubre 2026, Foundry v13, system animabf 2.2.3.

## Registro

- Atajo: `src/utils/registerKeyBindings.js`. Ctrl+2 llama a `window.Websocket.sendAttack()` (GM) o
  `sendAttackRequest()` (jugador); Ctrl+1 abre la calculadora de daño.
- `src/module/combat/websocket/registerCombatWebsocketRoutes.js` (hook `ready`) crea
  `WSGMCombatManager` (GM) o `WSUserCombatManager` (jugador) y asigna `window.Websocket`.
- Canal: `game.socket` `system.animabf` (`WSCombatManager` en
  `src/module/combat/websocket/ws-combat/`). El mismo canal transporta `{ op: 'updateAttackTargets' }`
  del flujo por chat; `receive()` de los managers registra "Unknown message" para esas
  operaciones.

## Tipos de mensaje

| Dirección | Archivo | Tipos |
|---|---|---|
| Usuario -> GM | `ws-combat/user/WSUserCombatMessageTypes.js` | `UserRequestToAttackRequest`, `UserAttack`, `UserDefend` |
| GM -> usuarios | `ws-combat/gm/WSGMCombatMessageTypes.js` | `GMAttack`, `GMCounterAttack`, `GMRequestToAttackResponse`, `GMCancelCombat` |

Utilidades: `ws-combat/util/{assertGMActive, assertCurrentScene, getSelectedToken, getTargetToken,
canOwnerReceiveMessage}.js`; diálogo de petición: `websocket/dialogs/CombatDialogs.js`
(`openCombatRequestDialog`).

## Ataque de un jugador

1. `WSUserCombatManager.sendAttackRequest`: valida GM activo, escena y tokens; tras
   `ABFDialogs.confirm` emite `UserRequestToAttackRequest { attackerTokenId, defenderTokenId }` y
   abre `CombatAttackDialog` bloqueado hasta la respuesta.
2. `WSGMCombatManager.manageUserAttackRequest`: si ya hay combate responde `alreadyInACombat`; si no
   pregunta al GM (omitido con `AUTO_ACCEPT_COMBAT_REQUESTS`), llama a `createNewCombat` (crea un
   `GMCombatDialog`) y emite `GMRequestToAttackResponse { toUserId, allowed }`.
3. El usuario recibe la respuesta en `manageAttackRequestResponse` -> `attackDialog.updatePermissions`.
4. `CombatAttackDialog` tiene `.send-attack` (físico), `.send-mystic-attack` y
   `.send-psychic-attack`; cada uno tira con `ABFFoundryRoll` y llama a
   `hooks.onAttack({ type: 'combat' | 'mystic' | 'psychic', values })`; el manager emite `UserAttack`.
5. `WSGMCombatManager.manageUserAttack` llama a `combat.updateAttackerData(payload)`. Si el dueño
   del defensor puede recibir mensajes (`canOwnerReceiveMessage`) emite `GMAttack`; si no, abre
   `CombatDefenseDialog` en el GM (`manageDefense`).
6. `WSUserCombatManager.manageDefend` comprueba `isMyToken` y abre `CombatDefenseDialog`; su
   `onDefense` emite `UserDefend`.
7. `manageUserDefense` del GM llama a `combat.updateDefenderData`.

Un ataque del GM salta los pasos 1-3: `sendAttack` -> confirmar -> `createNewCombat` +
`manageAttack` (`CombatAttackDialog` local).

El GM mantiene un único `this.combat`; una segunda petición recibe `alreadyInACombat`.

## `GMCombatDialog` (`src/module/dialogs/combat/GMCombatDialog.js`)

- `updateAttackerData` / `updateDefenderData` guardan resultados y adjuntan el arma, hechizo o
  poder.
- `getData` se recalcula en cada render cuando hay resultado de ambos: suma las entradas
  `attackerCombatMod` / `defenderCombatMod` con `apply: true`, añade `customModifier` y fija
  `winner = attackerTotal > defenderTotal`.
- Si `isDamagingCombat`, usa `combat/utils/calculateCombatResult.js`: `canCounterAttack`
  (defensa > ataque), si no `calculateCounterAttackBonus`, si no `calculateDamage` (más
  `roundTo5Multiples` con el ajuste). `modalData.calculations` = `{ difference, atResistance,
  canCounter, winner, damage, finalArmor, isCritical, baseCriticalValue, counterAttackBonus }`.
- Botones: `.apply-values` (`applyValuesIfBeAble()` y cierra), `.make-counter`
  (`hooks.onCounterAttack`), `.roll-resistance` (con efecto: `_applyOnHitExternalEffect`; solo
  resistencia, o `resistanceEffect` heredado convertido con `appliedEffectFromResistanceCheck`:
  `resolveExternalEffectResist` y daño si falla; ver
  [../Efectos/applied-external-effect.md](../Efectos/applied-external-effect.md)),
  `.show-results` (mensaje `Templates.Chat.AutoCombatResult`).

### `applyValuesIfBeAble`

1. `applyFatigue` en ambos actores.
2. `mysticCastEvaluateIfAble`.
3. `accumulateDefensesIfAble`.
4. `newSupernaturalShieldIfBeAble`.
5. `defenderActor.applyDamage(calculations.damage)` si `canApplyDamage`; si no,
   `applyDamageSupernaturalShieldIfBeAble`.
6. `executeCombatMacro` ([../Macros/macros.md](../Macros/macros.md)).
7. Aplica el efecto externo si `applyWithoutResist`.

## Contraataque

`WSGMCombatManager.createNewCombat` aporta `onCounterAttack(bonus)`: `combat.prepareForCounterAttack(bonus)`
intercambia atacante y defensor, reinicia resultados y fija `ui.isCounter`; el GM emite
`GMCounterAttack` (`WSUserCombatManager.manageCounterAttack`) o ejecuta `manageAttack` localmente.
`counterAttackBonus` se suma a la fórmula de ataque.

## Cancelar

`endCombat` emite `GMCancelCombat`, cierra los diálogos con `force` y limpia `this.combat`.
`close()` de `CombatAttackDialog` y `CombatDefenseDialog` solo actúa con `{ force: true }`.

## Clases de combate de Foundry

`ABFCombat` (`src/module/combat/ABFCombat.js`, el `Combat` de Foundry) llama a
`actor.resetDefensesCounter()` en `startCombat` y `nextRound`, y a
`actor.psychicShieldsMaintenance()` en `nextRound` (con argumento `true` en `previousRound`);
`ABFCombatant` (`ABFCombatant.js`) es el `Combatant` registrado. No confundir con el objeto
`combat` de los managers websocket, que es el `GMCombatDialog` activo.
