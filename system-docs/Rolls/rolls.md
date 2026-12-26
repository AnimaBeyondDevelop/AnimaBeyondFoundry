# Tiradas (`ABFFoundryRoll` y delegados)

Cómo se construyen y evalúan las tiradas del sistema: la clase `Roll` registrada, los delegados
por tipo de fórmula y las reglas de dados abiertos, pifias y maestría. Uso en combate:
[../Combate/websocket-combat.md](../Combate/websocket-combat.md) y
[../Combate/chat-combat.md](../Combate/chat-combat.md). Octubre 2026, Foundry v13, system animabf 2.2.3.

## Clase registrada

`ABFFoundryRoll` (`src/module/rolls/ABFFoundryRoll.js`, extiende `Roll`) se inserta en
`CONFIG.Dice.rolls` durante `init` y se expone como `window.ABFFoundryRoll`. No contiene lógica
propia de reglas: el constructor elige un delegado `animabfRoll` según el texto de la fórmula
(los `if` se evalúan en este orden; si coinciden varios, gana el último):

| La fórmula contiene | Delegado |
|---|---|
| `xa` | `ABFExploderRoll` (`rolls/ABFExploderRoll/ABFExploderRoll.js`) |
| `Initiative` | `ABFInitiativeRoll` (`rolls/ABFInitiativeRoll/`) |
| `ControlRoll` | `ABFControlRoll` (`rolls/ABFControlRoll/`) |
| `PsychicRoll` | `ABFPsychicRoll` (`rolls/ABFPsychicRoll/`) |

`evaluate()` ejecuta `super.evaluate` y después `animabfRoll.evaluate`. Miembros útiles:
`fumbled` (verdadero solo con `ABFExploderRoll`), `firstResult`, `lastResult`, `getResults()`,
`recalculateTotal(mod)`, `overrideTotal(n)` y `toMessage`, que en tiradas psíquicas publica en el
chat la suma de dados sin redondear (`psychicDisplayTotal`) conservando el total redondeado.
`ABFDie.js` es una subclase vacía de `Die`.

## `ABFRoll` (base abstracta)

Lee de `foundryRoll.data.general.settings`: `openRolls` (por defecto 90; un 0 se trata como 90),
`openOnDoubles` y `fumbles` (por defecto 3). Si la fórmula contiene `mastery` y `fumbles > 1`, el
rango de pifia baja en 1.

## Delegados

| Delegado | Reglas |
|---|---|
| `ABFExploderRoll` | Agrupa dados base y sus explosiones `x`. Mientras `resultado >= umbral` tira `1d100` adicionales; el umbral empieza en `openRollRange + explosiones` y sube 1 por explosión, con tope 100. Con `openOnDoubles`, un valor doble (11, 22, ... 99) con `1d10` coincidente cuenta como 100. Admite modificadores `kh`/`kl` sobre grupos y una guarda de reentrada (`__abfExploded`). Pifia: `firstResult <= fumbleRange`; en la interfaz solo los dados base se marcan como pifia |
| `ABFInitiativeRoll` | Extiende el exploder. En pifia añade un modificador extra: dado 1 -> -126, dado 2 -> -102, otro dentro del rango -> `-75 - valor` |
| `ABFPsychicRoll` | Extiende el exploder. Transforma el total con `src/module/combat/utils/psychicPotentialEffect.js` según desequilibrio de la disciplina, inhumano y zen; suma +1 de desequilibrio por `mentalPatternImbalance` o por el patrón `courage` en poderes de ataque, solo sin efecto de fatiga (`psychicFatigueCheck`) |
| `ABFControlRoll` | Penalizador `max(0, floor(-allActions / 20))`; un último dado de 10 cuenta como éxito y da bono 2 |

## Fórmulas de dado

- `1d100xa`: `diceSettings.abilityDie` del actor (ajuste en la pestaña de ajustes de la hoja).
- `1d100xamastery`: `diceSettings.abilityMasteryDie`.
- Hay maestría con base natural >= 200 o `hasAbilityMastery`; el código la aplica con
  `formula.replace('xa', 'xamastery')`, por lo que solo actúa si la fórmula aún contiene `xa`.
  Ver `computeAbilityMasteryValue.js` (`src/module/combat/utils/`).
- `withoutRoll` sustituye el término de dado por `0` (usado por defensores masa).
- Los valores por defecto de `diceSettings` están en `src/module/actor/constants.js` y
  `src/template.json`; el permiso para editar fórmulas se controla con
  `MODIFY_DICE_FORMULAS_PERMISSION`.

## Tests y mocks

`ABFExploderRoll.test.js`, `ABFInitiativeRoll.test.js` y los mocks de
`src/module/rolls/__mocks__/` (`ABFFoundryRoll.js`, `nextValueService.js`).
