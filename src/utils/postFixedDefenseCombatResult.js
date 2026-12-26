import { Templates } from '../module/utils/constants';
import { updateAttackTargetsFlag } from './updateAttackTargetsFlag.js';
import { applyOnHitEffectsFromAttack } from '../module/effects/applyOnHitEffects.js';
import { getChatVisibilityOptions } from '../module/utils/chatVisibility.js';

/**
 * Publish a fixed (no-dice) defense CombatResult and mark the attack target done.
 * Shared by accumulation (defense 0) and mass (defense = skill final) chat paths.
 *
 * @param {object} params
 * @param {Token | null | undefined} params.defenderToken
 * @param {object} params.attackData
 * @param {string | null | undefined} params.messageId
 * @param {object} params.defenseData
 * @param {object} params.combatResult
 * @param {string} [params.storedTokenKey]
 */
export async function postFixedDefenseCombatResult({
  defenderToken,
  attackData,
  messageId,
  defenseData,
  combatResult,
  storedTokenKey = ''
}) {
  const actor = defenderToken?.actor;
  if (!actor) return;

  const actorUuid = actor.uuid ?? '';
  const tokenUuid =
    storedTokenKey ||
    defenderToken.document?.uuid ||
    defenderToken.uuid ||
    defenderToken.id ||
    '';

  if (messageId) {
    await updateAttackTargetsFlag(messageId, {
      actorUuid,
      tokenUuid,
      state: 'rolling',
      rolledBy: game.user.id,
      updatedAt: Date.now()
    });
  }

  const vis = getChatVisibilityOptions();

  const damageFinal = Number(
    combatResult?.damageFinal ??
      combatResult?.damage?.final ??
      combatResult?.finalDamage ??
      combatResult?.damage ??
      0
  );

  const tokenName = defenderToken?.name ?? defenderToken?.document?.name ?? actor.name;
  const speaker = {
    ...ChatMessage.getSpeaker({ token: defenderToken }),
    alias: tokenName
  };

  const content = await (
    foundry.applications?.handlebars?.renderTemplate ?? renderTemplate
  )(Templates.Chat.CombatResult, {
    combatResult: { ...combatResult, damageFinal },
    defenderId: actor.id,
    defenderTokenId: defenderToken?.id ?? ''
  });

  await ChatMessage.create({
    content,
    speaker,
    ...vis,
    flags: {
      animabf: {
        kind: 'combatResult',
        result: { ...combatResult, damageFinal },
        defender: { actorId: actor.id, tokenId: defenderToken?.id ?? '' },
        damageControl: { appliedOnce: false, apps: [] }
      }
    }
  });

  await applyOnHitEffectsFromAttack({ attackData, combatResult, defenderActor: actor });

  if (messageId) {
    await updateAttackTargetsFlag(messageId, {
      actorUuid,
      tokenUuid,
      state: 'done',
      rolledBy: game.user.id,
      defenseResult: defenseData.toJSON?.() ?? defenseData,
      updatedAt: Date.now()
    });
  }
}
