import { requestExternalEffectApplication } from './requestExternalEffectApplication.js';

/** Minimum damage percentage for an attack to count as a hit that carries its effects. */
export const ON_HIT_MIN_DAMAGE_PERCENTAGE = 10;

/**
 * Same hit rule as the websocket GM dialog (`difference - (AT * 10 + 20) >= 10`),
 * expressed through the chat flow's `damagePercentage`.
 * @param {{ damagePercentage?: number }|null|undefined} combatResult
 * @returns {boolean}
 */
export function isOnHitSatisfied(combatResult) {
  return Number(combatResult?.damagePercentage ?? 0) >= ON_HIT_MIN_DAMAGE_PERCENTAGE;
}

/**
 * Valid `onHitEffects` payloads of an attack (see `buildAttackEffectPayload.js`).
 * @param {{ onHitEffects?: unknown[] }|null|undefined} attackData
 * @returns {{ appliedEffect: object, effectName?: string, sourceUuid?: string }[]}
 */
export function getOnHitEffectPayloads(attackData) {
  const list = Array.isArray(attackData?.onHitEffects) ? attackData.onHitEffects : [];
  return list.filter(e => e && typeof e === 'object' && e.appliedEffect);
}

/**
 * Chat flow: after a defense is resolved, apply the attack's `onHit` effects to the
 * defender when the attack landed. The accept / resist step runs on the defender's owner.
 *
 * @param {object} params
 * @param {object} params.attackData
 * @param {object} params.combatResult
 * @param {Actor} params.defenderActor
 * @returns {Promise<boolean>} whether effects were requested
 */
export async function applyOnHitEffectsFromAttack({
  attackData,
  combatResult,
  defenderActor
}) {
  const payloads = getOnHitEffectPayloads(attackData);
  if (!payloads.length || !defenderActor || !isOnHitSatisfied(combatResult)) return false;

  const attackerActor = attackData?.attackerId
    ? game.actors?.get?.(attackData.attackerId) ?? undefined
    : undefined;

  for (const payload of payloads) {
    await requestExternalEffectApplication({
      definition: payload.appliedEffect,
      targets: [defenderActor],
      attackerActor,
      margin: Number(combatResult?.difference ?? 0) || 0,
      damagePercentage: Number(combatResult?.damagePercentage ?? 0) || 0,
      effectName: payload.effectName || undefined,
      sourceUuid: payload.sourceUuid || undefined
    });
  }
  return true;
}
