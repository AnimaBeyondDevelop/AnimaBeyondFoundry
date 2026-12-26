/**
 * Pure round-counting helpers for applied external effects.
 *
 * Effects are timed by the combat round on which they were applied (stored in the item
 * flags `appliedRound` / `appliedCombatId`) instead of relying on ActiveEffect duration
 * bookkeeping, so effects applied outside combat start counting on the first combat round
 * they are seen and finite effects die with the combat.
 */

/**
 * @param {{ appliedRound?: number|null, appliedCombatId?: string|null }|undefined} flags
 * @param {string} combatId
 * @returns {boolean} true when the effect has no round baseline in this combat yet
 */
export function needsRoundBaseline(flags, combatId) {
  const appliedRound = flags?.appliedRound;
  return (
    appliedRound === null ||
    appliedRound === undefined ||
    !Number.isFinite(Number(appliedRound)) ||
    flags?.appliedCombatId !== combatId
  );
}

/**
 * @param {number} appliedRound
 * @param {number} currentRound
 * @returns {number} rounds elapsed since the effect was applied (never negative)
 */
export function getElapsedRounds(appliedRound, currentRound) {
  return Math.max(0, (Number(currentRound) || 0) - (Number(appliedRound) || 0));
}

/**
 * Finite effects (duration in rounds > 0) expire once the elapsed rounds reach the duration.
 * `null`, 0 or negative durations never expire by time.
 * @param {{ durationRounds?: number|null, appliedRound: number, currentRound: number }} params
 * @returns {boolean}
 */
export function isFiniteEffectExpired({ durationRounds, appliedRound, currentRound }) {
  const duration = Number(durationRounds);
  if (!Number.isFinite(duration) || duration <= 0) return false;
  return getElapsedRounds(appliedRound, currentRound) >= duration;
}

/**
 * Liberation attempts / reminders happen every `interval` rounds after application.
 * @param {{ interval: number, appliedRound: number, currentRound: number }} params
 * @returns {boolean}
 */
export function isLiberationDue({ interval, appliedRound, currentRound }) {
  const every = Math.floor(Number(interval));
  if (!Number.isFinite(every) || every < 1) return false;
  const elapsed = getElapsedRounds(appliedRound, currentRound);
  return elapsed > 0 && elapsed % every === 0;
}
