/**
 * An externalEffect item stores its effect twice: the base snapshot (`system.effect`,
 * mirrored by the linked ActiveEffect) and the tier list (`system.effects`, picked by
 * fail margin when applying). The primary tier (`failBy === 0`, or the first one) must
 * follow the ActiveEffect, otherwise editing the AE would leave the tier stale and the
 * next application would use the old changes.
 *
 * @param {object[]|undefined} effects `system.effects` of the item.
 * @param {object} effect Effect snapshot built from the ActiveEffect.
 * @returns {object[]|undefined} New array, or the input when there are no tiers.
 */
export function syncPrimaryEffectTier(effects, effect) {
  if (!Array.isArray(effects) || effects.length === 0) return effects;

  const primary = Math.max(
    0,
    effects.findIndex(entry => Number(entry?.failBy) === 0)
  );

  return effects.map((entry, index) =>
    index === primary
      ? { ...entry, effect: { ...(entry?.effect ?? {}), ...effect } }
      : entry
  );
}
