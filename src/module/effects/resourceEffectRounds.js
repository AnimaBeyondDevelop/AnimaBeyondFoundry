import {
  EffectResistModes,
  ResourceEffectFailureModes,
  ResourceEffectTimings,
  ensureResourceEffect
} from '../types/common/effectApplicationCheck.js';
import { isLiberationDue } from './externalEffectRounds.js';

/**
 * Whether an `eachRound` resource entry ticks on this combat round
 * (every `everyRounds` rounds counted from the application round).
 * @param {object} resourceEffect
 * @param {{ appliedRound: number, currentRound: number }} params
 * @returns {boolean}
 */
export function isResourceTickDue(resourceEffect, { appliedRound, currentRound }) {
  const res = ensureResourceEffect(resourceEffect);
  if (res.timing !== ResourceEffectTimings.EACH_ROUND) return false;
  return isLiberationDue({ interval: res.everyRounds, appliedRound, currentRound });
}

/**
 * Whether the entry must roll the effect's resist again. Needs a resist to roll.
 * @param {object} resourceEffect
 * @param {string} resistMode {@link EffectResistModes}
 * @returns {boolean}
 */
export function shouldRerollResourceEffect(resourceEffect, resistMode) {
  const res = ensureResourceEffect(resourceEffect);
  return (
    res.failureMode === ResourceEffectFailureModes.REROLL &&
    resistMode !== EffectResistModes.NONE
  );
}

/**
 * Outcome of a reroll: failing ticks with the new margin; passing skips the tick and may
 * free the actor.
 * @param {object} resourceEffect
 * @param {{ resisted: boolean, failMargin: number }} result
 * @returns {{ tick: boolean, failMargin: number, release: boolean }}
 */
export function resolveRerollOutcome(resourceEffect, result) {
  const res = ensureResourceEffect(resourceEffect);
  if (result.resisted) {
    return { tick: false, failMargin: 0, release: res.releaseOnResist };
  }
  return {
    tick: true,
    failMargin: Math.max(0, Number(result.failMargin) || 0),
    release: false
  };
}
