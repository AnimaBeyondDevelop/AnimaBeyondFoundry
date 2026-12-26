/**
 * When, within a combat round, the periodic parts of an external effect run: resource
 * ticks, liberation, recovery and expiry. The world setting gives the default; each effect
 * may override it with its own `tickPhase`.
 *
 * Round counting is the same in every phase: an effect applied on round A repeating every
 * N rounds is due on round A + N, at the start of that round, during the affected
 * combatant's turn (start or end of it) or when that round ends.
 */

/**
 * @readonly
 * @enum {string}
 */
export const TickPhases = {
  ROUND_START: 'roundStart',
  TURN_START: 'turnStart',
  TURN_END: 'turnEnd',
  ROUND_END: 'roundEnd'
};

/** Value of an effect that follows the world setting. */
export const TICK_PHASE_DEFAULT = 'default';

/** Phases an effect can force (the setting never takes `default`). */
export const TICK_PHASE_LIST = Object.freeze(Object.values(TickPhases));

/** Phase used when the setting is missing or invalid. */
export const FALLBACK_TICK_PHASE = TickPhases.ROUND_START;

/**
 * @param {unknown} raw
 * @returns {string} A phase or {@link TICK_PHASE_DEFAULT}
 */
export function ensureEffectTickPhase(raw) {
  return TICK_PHASE_LIST.includes(/** @type {string} */ (raw))
    ? /** @type {string} */ (raw)
    : TICK_PHASE_DEFAULT;
}

/**
 * @param {unknown} raw
 * @returns {string} A phase (never `default`)
 */
export function ensureGlobalTickPhase(raw) {
  return TICK_PHASE_LIST.includes(/** @type {string} */ (raw))
    ? /** @type {string} */ (raw)
    : FALLBACK_TICK_PHASE;
}

/**
 * Phase an effect actually uses.
 * @param {unknown} effectPhase `tickPhase` of the effect
 * @param {unknown} globalPhase World setting value
 * @returns {string}
 */
export function resolveTickPhase(effectPhase, globalPhase) {
  const own = ensureEffectTickPhase(effectPhase);
  return own === TICK_PHASE_DEFAULT ? ensureGlobalTickPhase(globalPhase) : own;
}

/**
 * Whether a phase concerns a single combatant (its own turn) or the whole round.
 * @param {string} phase
 * @returns {boolean}
 */
export function isTurnPhase(phase) {
  return phase === TickPhases.TURN_START || phase === TickPhases.TURN_END;
}
