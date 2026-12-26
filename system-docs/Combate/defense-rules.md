# Defensas, contraataque, escudos sobrenaturales y masas

Reglas que comparten los dos flujos de combate: tipos de defensa, penalizador de defensas
múltiples, contraataque, escudos sobrenaturales y actores "masa". Flujos:
[websocket-combat.md](websocket-combat.md), [chat-combat.md](chat-combat.md). Octubre 2026, Foundry v13,
system animabf 2.2.3.

## Tipos de defensa

| Flujo | Tipos | Clase |
|---|---|---|
| Websocket (`CombatDefenseDialog`) | `combat` (parada o esquiva), `mystic`, `psychic`, `resistance` | `src/module/dialogs/combat/CombatDefenseDialog.js` |
| Chat (`DefenseConfigurationDialog`) | `dodge`, `block`, `shield` (escudo sobrenatural, evaluado por `abilityFormula` con `FormulaEvaluator`) | `src/module/dialogs/DefenseConfigurationDialog.js` |

Modificadores fijos del diálogo websocket para defensa de combate: fatiga x15, penalizador de
defensas múltiples, ceguera -80, esquiva proyectil -30, parada proyectil -80, parada con escudo
proyectil -30, parada proyectil con maestría -20, parada de arrojadiza -50.

## `DefenseStrategies.js` (`src/module/combat/`)

- `RULES`: `block` y `dodge` apilan defensa y aplican penalizador múltiple;
  `supernaturalShield` no apila ni penaliza.
- Candidatos: `BlockStrategy` (mejor arma por `block.final.value`, o `combat.block`),
  `DodgeStrategy`, `SupernaturalShieldStrategy` (mejor valor de `abilityFormula` entre los items
  `supernaturalShield`). `hasMastery` es `naturalBase >= 200`.
- `pickBestDefenseCandidate(actor, { attackData, defensesCounter })`: puntuación = `finalBase -
  projectilePenalty - multipleDefensePenalty`; empate: block, luego dodge, luego escudo.
- `computeProjectileDefensePenalty`: escudo o ataque no proyectil, 0; esquiva a disparo 30 (0 con
  maestría), a arrojadiza 0; parada a arrojadiza 50 (0 con maestría o arma escudo); parada a
  disparo 80 (20 con maestría), con arma escudo 30 (0 con maestría).
  `resolveProjectileType` usa `attackData.projectile.type` / `projectileType`, o el `shotType` del
  arma a distancia.

## Defensas múltiples

`src/module/combat/utils/defensesCounterCheck.js`:

| Defensas acumuladas | Penalizador |
|---|---|
| 0 | 0 |
| 1 | 30 |
| 2 | 50 |
| 3 | 70 |
| 4 o más | 90 |

`multipleDefensePenaltyFromAccumulated` devuelve el valor positivo (flujo chat);
`defensesCounterCheck` devuelve el valor negativo para fórmulas (diálogo websocket). Estado en el
flag de actor `animabf.defensesCounter { accumulated, keepAccumulating }` (editable desde el HUD del
token); `getAccumulatedDefenses` devuelve 0 si `keepAccumulating` es false.
`ABFActor.accumulateDefenses` omite masas y defensores de resistencia; `resetDefensesCounter` se
llama en `ABFCombat.startCombat` y `nextRound`.

## Contraataque

| Flujo | Regla |
|---|---|
| Websocket | `canCounterAttack` = defensa > ataque; `calculateCounterAttackBonus` = `min(floor((def - att) / 2 / 5) * 5, 150)`. `GMCombatDialog` solo ofrece contraataque si procede y (no es proyectil, o `distance.check`, o a quemarropa de 1 o menos) |
| Chat | `difference <= 0` con `canBeCounterAttacked` / `canCounterAttack` distintos de `false`; bono `floor(-difference * 0.5 / 5) * 5`, sin tope |

## Daño (flujo websocket)

`src/module/combat/utils/calculateDamage.js`: con `USE_DAMAGE_TABLE` usa la tabla de daño; si no,
`percent = floor((diff - (AT * 10 + 20)) / 10) * 10`. La AT se divide a la mitad si el defensor
estaba `surprised`. `roundTo5Multiples` se aplica con el ajuste `ROUND_DAMAGE_IN_MULTIPLES_OF_5`.
Utilidades de texto del compendio: `damageCheck.js`, `shieldValueCheck.js`,
`shieldBaseValueCheck.js` (parsean "Daño base N" y "N puntos de resistencia" / "N PV").

## Escudos sobrenaturales

- Datos: item `supernaturalShield` con `system.shieldPoints` y `system.abilityFormula`; builder
  `ABFSupernaturalShieldData`; flag `animabf.supernaturalShield.type = 'mystic' | 'psychic'`.
- Creación (websocket): `GMCombatDialog.newSupernaturalShieldIfBeAble` obtiene los puntos con
  `shieldValueCheck` (o `shieldPoints.value`). La fórmula del escudo místico es
  `@mystic.magicProjection.imbalance.defensive.final.value`; la del psíquico,
  `@psychic.psychicProjection.imbalance.defensive.final.value`. Llama a
  `ABFActor.newSupernaturalShield`, que ejecuta una macro con el nombre del item.
- Desgaste (websocket): `ABFActor.applyDamageSupernaturalShield(id, damage, dobleDamage,
  newCombatResult)`; si el escudo se rompe, el sobrante pasa por `calculateDamage` contra la AT.
- Desgaste (chat): `tryApplySupernaturalShieldWear` en `computeCombatResult.js` (resta
  `damage + reducedArmor * 10`, o 200 con `ignoreArmor`).
- Un escudo con `shieldPoints <= 0` se elimina automáticamente (hook `updateItem`);
  `ABFActor.deleteSupernaturalShield` ejecuta la macro con `newShield: false`.
- Los escudos psíquicos se mantienen con `ABFActor.psychicShieldsMaintenance` en cada ronda
  (`src/module/psychic/utils/psychicDefenseShield.js`, `src/module/mystic/utils/mysticDefenseShield.js`).

## Combate de masas

Ajustes del actor `system.general.settings.massOfEnemies.value` y `damageAccumulation.value`
(`src/module/actor/utils/massSettings.js`):

| Función | Significado |
|---|---|
| `isMassOfEnemies`, `hasDamageAccumulation` | Lectura de los ajustes |
| `usesMassDefenseRules` | `massOfEnemies` o `defenseType === 'mass'` heredado |
| `usesResistanceDefenseRules` | `damageAccumulation` o `defenseType === 'resistance'` heredado |

Lado ataque: `applyMassAttackDamage.js` (daño físico x1.5; conjuro o poder x2,
`combineMassAttackDamage`), `enrichMassAttackCombatUi.js` (`getChatMassAttackBonus` en atajos
por chat) y `calculateMassAttackBonus.js` (bono por número de unidades/objetivos),
`syncMassMemberCount.js`, `syncMassAttackBonus.js`, `calculateMassLifePoints.js` (diálogo
`openCalculateMassLifeDialog`) y la insignia de miembros
(`src/module/token/drawMassMemberBadge.js`). Lado defensa: `CombatDefenseDialog` marca
`withoutRoll` para masas; en el flujo por chat, `defend` / `defend-target` usan
`sendMassFixedDefense` (defensa = `finalBase`, sin dados). Los defensores de resistencia usan
la pestaña `damageResistance`, el botón `.send-defense-damage-resistance` y
`sendAccumulationZeroDefense`.
