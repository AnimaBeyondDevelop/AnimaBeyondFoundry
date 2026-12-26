import { ABFDefenseData } from '../module/combat/ABFDefenseData';
import { computeCombatResult } from '../module/combat/computeCombatResult';
import { postFixedDefenseCombatResult } from './postFixedDefenseCombatResult.js';

export async function sendAccumulationZeroDefense({
  defenderToken,
  attackerToken: _attackerToken,
  attackData,
  messageId,
  storedTokenKey = ''
}) {
  const actor = defenderToken?.actor;
  if (!actor) return;

  const armorType = attackData?.armorType;
  const taFinal =
    armorType != null ? actor.system?.combat?.totalArmor?.at?.[armorType]?.value ?? 0 : 0;

  const defenseData = ABFDefenseData.builder()
    .defenseAbility(0)
    .armor(taFinal)
    .inmodifiableArmor(false)
    .defenseType('resistance')
    .defenderId(actor.id)
    .defenderTokenId(defenderToken?.id ?? '')
    .weaponId('')
    .shieldId('')
    .build();

  const combatResult = computeCombatResult(attackData, defenseData);

  await postFixedDefenseCombatResult({
    defenderToken,
    attackData,
    messageId,
    defenseData,
    combatResult,
    storedTokenKey
  });
}
