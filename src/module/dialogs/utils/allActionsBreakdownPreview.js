import { applyWithstandPainMitigation } from '../../actor/utils/prepareActor/calculations/actor/modifiers/calculations/withstandPainMitigation.js';

export const ALL_ACTIONS_PENALTY_KEYS = [
  'fatigue',
  'pain',
  'physicalDeficiency',
  'supernatural',
  'others'
];

/**
 * Numeric field as the breakdown form will save it. Empty or invalid input is 0.
 * @param {unknown} value
 * @returns {number}
 */
export function readBreakdownNumber(value) {
  if (value === undefined || value === null || value === '') return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/**
 * (base + special) × multiplier, matching the stored penalty final.
 * @param {unknown} base
 * @param {unknown} special
 * @param {unknown} multiplier
 * @returns {number}
 */
export function penaltyFormulaFinal(base, special, multiplier) {
  const product =
    (readBreakdownNumber(base) + readBreakdownNumber(special)) *
    readBreakdownNumber(multiplier);
  return product === 0 ? 0 : product;
}

/**
 * Live preview of the breakdown. Does not write actor data.
 * @param {{
 *   penalties: Record<string, { base?: unknown, special?: unknown, multiplier?: unknown }>,
 *   mitigation?: unknown,
 *   bonus?: { base?: unknown, special?: unknown }
 * }} input
 */
export function previewAllActionsBreakdown({ penalties, mitigation, bonus }) {
  /** @type {Record<string, number>} */
  const finals = {};
  for (const key of ALL_ACTIONS_PENALTY_KEYS) {
    const row = penalties?.[key] ?? {};
    finals[key] = penaltyFormulaFinal(row.base, row.special, row.multiplier);
  }

  const penaltiesTotal =
    applyWithstandPainMitigation(
      finals.fatigue,
      finals.pain,
      readBreakdownNumber(mitigation)
    ) +
    finals.physicalDeficiency +
    finals.supernatural +
    finals.others;
  const bonusFinal =
    readBreakdownNumber(bonus?.base) + readBreakdownNumber(bonus?.special);

  return {
    finals,
    bonusFinal,
    penaltiesTotal,
    actions: penaltiesTotal + bonusFinal
  };
}
