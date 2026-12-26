import { autoRollDefenseAgainstAttack } from '../module/combat/autoRollDefenseAgainstAttack.js';
import { postFixedDefenseCombatResult } from './postFixedDefenseCombatResult.js';

/**
 * Mass-of-enemies defense from chat: no dice, use skill finalBase, publish CombatResult.
 *
 * @param {object} params
 * @param {Token | null | undefined} params.defenderToken
 * @param {Token | null | undefined} [params.attackerToken]
 * @param {object} params.attackData
 * @param {string | null | undefined} params.messageId
 * @param {string} [params.storedTokenKey]
 */
export async function sendMassFixedDefense({
  defenderToken,
  attackerToken: _attackerToken,
  attackData,
  messageId,
  storedTokenKey = ''
}) {
  const actor = defenderToken?.actor;
  if (!actor) return;

  const result = await autoRollDefenseAgainstAttack({
    defenderToken,
    defenderActor: actor,
    attackData
  });

  await postFixedDefenseCombatResult({
    defenderToken,
    attackData,
    messageId,
    defenseData: result.defenseData,
    combatResult: result.combatResult,
    storedTokenKey
  });
}
