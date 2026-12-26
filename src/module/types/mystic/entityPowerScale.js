/**
 * Scaling for entity power stats based on how much the summon roll beats the difficulty.
 * Pattern: base + floor(margin / per) * amount, optionally capped by `max`
 * ("200 + 10 every 20 up to 300").
 */

/** @readonly */
export const DEFAULT_ENTITY_POWER_SCALE_PER = 10;

/**
 * @typedef {object} ScaleData
 * @property {number} amount Increment per full `per` points of margin
 * @property {number} per Margin points per increment (> 0)
 * @property {number|null} max Optional limit of the final value (null = no limit)
 */

/**
 * Numeric entity-power fields that support margin scaling.
 * @readonly
 * @type {readonly string[]}
 */
export const ENTITY_POWER_SCALABLE_STATS = Object.freeze([
  'attackAbility',
  'defenseAbility',
  'damage',
  'area',
  'reducedArmor',
  'critBonus',
  'shieldPoints'
]);

/**
 * Normalize a maximum read from data or a form: a finite number, or null when it is
 * empty / not numeric (no limit).
 * @param {unknown} raw
 * @returns {number|null}
 */
export function readScaleMax(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string' && raw.trim() === '') return null;
  const value = Number(typeof raw === 'string' ? raw.replace(',', '.') : raw);
  return Number.isFinite(value) ? value : null;
}

/**
 * @param {number} [value=0]
 * @returns {{ value: number, scale: ScaleData }}
 */
export function createScalableStat(value = 0) {
  return {
    value: Number(value) || 0,
    scale: {
      amount: 0,
      per: DEFAULT_ENTITY_POWER_SCALE_PER,
      max: null
    }
  };
}

/**
 * Ensure a stat has the scalable shape without wiping existing data.
 * @param {{ value?: unknown, scale?: { amount?: unknown, per?: unknown, max?: unknown } } | undefined} stat
 * @returns {{ value: number, scale: ScaleData }}
 */
export function ensureScalableStat(stat) {
  const raw = stat?.value;
  const value =
    typeof raw === 'number'
      ? raw || 0
      : Number.parseFloat(String(raw ?? '').replace(',', '.')) || 0;
  const amount = Number(stat?.scale?.amount ?? 0) || 0;
  const perRaw = Number(stat?.scale?.per ?? DEFAULT_ENTITY_POWER_SCALE_PER);
  const per = perRaw > 0 ? perRaw : DEFAULT_ENTITY_POWER_SCALE_PER;
  const max = readScaleMax(stat?.scale?.max);

  return {
    value,
    scale: { amount, per, max }
  };
}

/**
 * Limit `result` by `max` in the direction of the increment: a positive increment makes
 * `max` a ceiling, a negative one a floor. No limit without `max` or increment.
 * @param {number} result
 * @param {{ amount: number, max: number|null }} scale
 * @returns {number}
 */
export function applyScaleMax(result, scale) {
  if (scale.max == null || !scale.amount) return result;
  return scale.amount > 0 ? Math.min(result, scale.max) : Math.max(result, scale.max);
}

/**
 * @param {{ value?: unknown, scale?: { amount?: unknown, per?: unknown, max?: unknown } } | undefined} stat
 * @param {number} margin Points by which the summon roll exceeds the difficulty (min 0)
 * @returns {number}
 */
export function evaluateScalableStat(stat, margin) {
  const { value, scale } = ensureScalableStat(stat);
  const safeMargin = Math.max(0, Number(margin) || 0);
  if (!scale.amount || !scale.per) return value;
  const steps = safeMargin > 0 ? Math.floor(safeMargin / scale.per) : 0;
  return applyScaleMax(value + steps * scale.amount, scale);
}

/**
 * @param {{ value?: unknown, scale?: { amount?: unknown, per?: unknown, max?: unknown } } | undefined} stat
 * @param {number} margin
 * @returns {{ base: number, bonus: number, final: number }}
 */
export function resolveScalableStatBreakdown(stat, margin) {
  const { value: base } = ensureScalableStat(stat);
  const final = evaluateScalableStat(stat, margin);
  return { base, bonus: final - base, final };
}

/**
 * Display string: `final (base + bonus)` when a margin bonus applies, otherwise just `final`.
 * @param {{ value?: unknown, scale?: { amount?: unknown, per?: unknown, max?: unknown } } | undefined} stat
 * @param {number} margin
 * @returns {string}
 */
export function formatScalableStatBreakdown(stat, margin) {
  const { base, bonus, final } = resolveScalableStatBreakdown(stat, margin);
  if (!bonus) return String(final);
  return `${final} (${base} + ${bonus})`;
}

/**
 * @param {object} system Entity power system data
 * @param {number} margin
 * @returns {Record<string, number>}
 */
export function resolveEntityPowerScaledStats(system, margin) {
  /** @type {Record<string, number>} */
  const out = {};
  for (const key of ENTITY_POWER_SCALABLE_STATS) {
    out[key] = evaluateScalableStat(system?.[key], margin);
  }
  return out;
}
