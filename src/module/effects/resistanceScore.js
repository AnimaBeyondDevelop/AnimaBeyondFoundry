import {
  ResistanceSelectionModes,
  getComposureResistanceBonus
} from '../types/common/resistanceCheck.js';

/**
 * Final value (`final.value`) of a node. Never falls back to `base`: a missing final value
 * is reported and counts as 0, so a base value is never used by mistake.
 * @param {object|undefined} node
 * @param {string} label Used in the warning.
 * @returns {number}
 */
export function readFinalValue(node, label = '') {
  const raw = node?.final?.value;
  if (raw === undefined || raw === null) {
    console.warn(`[animabf] missing final value for "${label}", using 0`);
    return 0;
  }
  return Number(raw) || 0;
}

/**
 * Final value of a primary characteristic of an actor.
 * @param {object} actor
 * @param {string} characteristicKey
 * @returns {number}
 */
export function getCharacteristicFinal(actor, characteristicKey) {
  return readFinalValue(
    actor?.system?.characteristics?.primaries?.[characteristicKey],
    `characteristics.primaries.${characteristicKey}`
  );
}

/**
 * Final value of one resistance type (`presence` is a resistance type too).
 * @param {object} actor
 * @param {string} type
 * @returns {number}
 */
export function getResistanceFinal(actor, type) {
  if (type === 'presence') {
    return readFinalValue(actor?.system?.general?.presence, 'general.presence');
  }
  return readFinalValue(
    actor?.system?.characteristics?.secondaries?.resistances?.[type],
    `characteristics.secondaries.resistances.${type}`
  );
}

/**
 * @param {object} actor
 * @returns {number} Frialdad (Table 13) bonus for emotional resists
 */
export function getActorComposureBonus(actor) {
  const composure =
    Number(
      actor?.system?.characteristics?.secondaries?.secondaryAbilities?.composure?.final
        ?.value ??
        actor?.system?.secondaries?.secondaryAbilities?.composure?.final?.value ??
        0
    ) || 0;
  return getComposureResistanceBonus(composure);
}

/**
 * Resistance value (no die) of a defender against a `resistance`-mode check, always
 * built from the `final` values.
 * @param {object} defender
 * @param {{ types?: string[], selection?: string, allowComposure?: boolean }} resist
 * @returns {{ score: number, chosenType: string|null }}
 */
export function getResistanceScore(defender, resist) {
  const types = resist.types?.length ? resist.types : [];
  let score = 0;
  let chosenType = null;
  if (types.length) {
    const scores = types.map(type => getResistanceFinal(defender, type));
    score =
      resist.selection === ResistanceSelectionModes.LOWEST
        ? Math.min(...scores)
        : Math.max(...scores);
    chosenType = types[scores.indexOf(score)] ?? types[0];
  }

  if (resist.allowComposure) {
    score += getActorComposureBonus(defender);
  }
  return { score, chosenType };
}

/**
 * Format a roll modifier as a formula suffix (`+ 10`, `- 5`, empty for 0).
 * @param {unknown} modifier
 * @returns {string}
 */
export function formatRollModifier(modifier) {
  const value = Number(modifier) || 0;
  if (!value) return '';
  return value > 0 ? ` + ${value}` : ` - ${Math.abs(value)}`;
}
