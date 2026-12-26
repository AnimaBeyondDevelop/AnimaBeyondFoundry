/**
 * Pick the psychic difficulty key whose numeric threshold is the highest
 * value still ≤ the rolled psychic potential.
 *
 * Shared by sheet cast and combat attack so both paths resolve the same effect.
 *
 * @param {Record<string, unknown> | null | undefined} effects
 * @param {number} rolledValue
 * @returns {string|null}
 */
export function getBestPsychicEffectKey(effects, rolledValue) {
  if (!effects) return null;

  const keys = Object.keys(effects)
    .map(k => Number(k))
    .filter(n => Number.isFinite(n))
    .sort((a, b) => a - b);

  if (keys.length === 0) return null;

  let best = keys[0];
  for (const k of keys) {
    if (k <= rolledValue) best = k;
    else break;
  }
  return String(best);
}
