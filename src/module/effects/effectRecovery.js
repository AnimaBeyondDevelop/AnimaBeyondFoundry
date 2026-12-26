/**
 * Gradual recovery of the numeric modifiers of an applied effect: every tick each `add`
 * change moves `amount` points towards 0 (-28 -> -23 -> -18 ... -> 0), and the effect ends
 * once every recoverable change reached 0.
 *
 * Pure helpers; Foundry-dependent work (resolving `@` formulas, updating the item and the
 * linked ActiveEffect) lives in `externalEffectLifecycle.js`.
 */
import { isLiberationDue } from './externalEffectRounds.js';

/**
 * @typedef {object} RecoveryConfig
 * @property {number} amount Points recovered per tick (0 = none)
 * @property {number} everyRounds Rounds between ticks (>= 1)
 */

/**
 * @returns {RecoveryConfig}
 */
export function createDefaultRecovery() {
  return { amount: 0, everyRounds: 1 };
}

/**
 * @param {unknown} raw
 * @returns {RecoveryConfig}
 */
export function ensureRecovery(raw) {
  const source = raw && typeof raw === 'object' ? /** @type {any} */ (raw) : {};
  const amount = Math.abs(Number(source.amount)) || 0;
  const every = Math.floor(Number(source.everyRounds));
  return { amount, everyRounds: Number.isFinite(every) && every >= 1 ? every : 1 };
}

/**
 * Per-modifier recovery: `null` inherits the effect's one, an object (even with amount 0)
 * overrides it.
 * @param {unknown} raw
 * @returns {RecoveryConfig|null}
 */
export function ensureModifierRecovery(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw !== 'object') return null;
  const source = /** @type {any} */ (raw);
  if (source.amount === null || source.amount === undefined || source.amount === '') {
    return null;
  }
  return ensureRecovery(source);
}

/**
 * Recovery that applies to one modifier: its own override or the effect's.
 * @param {RecoveryConfig|null|undefined} modifierRecovery
 * @param {RecoveryConfig} effectRecovery
 * @returns {RecoveryConfig}
 */
export function resolveModifierRecovery(modifierRecovery, effectRecovery) {
  return modifierRecovery ?? effectRecovery;
}

/**
 * Own recovery of the changes built from scaled modifiers, keyed by the index of the
 * change in the effect (`baseCount` changes of the snapshot come first). Modifiers that
 * inherit the effect's recovery are left out. Mirrors `buildScaledModifierChanges`, which
 * skips modifiers with amount 0.
 * @param {number} baseCount
 * @param {{ amount?: number, recovery?: RecoveryConfig|null }[]} modifiers
 * @returns {Record<string, RecoveryConfig>}
 */
export function buildChangeRecoveryFlag(baseCount, modifiers) {
  /** @type {Record<string, RecoveryConfig>} */
  const out = {};
  const active = (modifiers ?? []).filter(mod => (Number(mod?.amount) || 0) !== 0);
  active.forEach((mod, i) => {
    if (mod.recovery) out[String(baseCount + i)] = mod.recovery;
  });
  return out;
}

/**
 * Move `value` `amount` points towards 0 without crossing it.
 * @param {number} value
 * @param {number} amount
 * @returns {number}
 */
export function recoverValue(value, amount) {
  const current = Number(value) || 0;
  const step = Math.abs(Number(amount)) || 0;
  if (current > 0) return Math.max(0, current - step);
  if (current < 0) return Math.min(0, current + step);
  return 0;
}

/**
 * Whether a recovery entry ticks on this round.
 * @param {RecoveryConfig} recovery
 * @param {{ appliedRound: number, currentRound: number }} timing
 * @returns {boolean}
 */
export function isRecoveryDue(recovery, { appliedRound, currentRound }) {
  if (!recovery || !(recovery.amount > 0)) return false;
  return isLiberationDue({ interval: recovery.everyRounds, appliedRound, currentRound });
}

/**
 * @param {object} change AE change
 * @returns {boolean} whether it is an additive change (the only kind that recovers)
 */
export function isRecoverableChange(change) {
  const type = typeof change?.type === 'string' ? change.type : null;
  if (type) return type === 'add';
  return change?.mode === 2 || change?.mode === undefined;
}

/**
 * Apply one recovery tick to a list of AE changes.
 *
 * @param {object[]} changes AE changes of the effect
 * @param {object} params
 * @param {(change: object) => RecoveryConfig|null} params.recoveryFor Recovery of a change
 *   (`null`/amount 0 = the change does not recover)
 * @param {(change: object) => number|null} params.resolveValue Numeric value of a change
 *   (resolves formulas); `null` when it cannot be resolved
 * @param {{ appliedRound: number, currentRound: number }} params.timing
 * @returns {{ changes: object[], changed: boolean, finished: boolean }}
 *   `finished`: there is at least one recoverable change and all of them reached 0
 */
export function applyRecoveryTick(changes, { recoveryFor, resolveValue, timing }) {
  const list = Array.isArray(changes) ? changes : [];
  let changed = false;
  let recoverable = 0;
  let pending = 0;

  const next = list.map(change => {
    const recovery = isRecoverableChange(change) ? recoveryFor(change) : null;
    if (!recovery || !(recovery.amount > 0)) return change;

    const current = resolveValue(change);
    if (current === null || current === undefined || Number.isNaN(Number(current))) {
      return change;
    }
    recoverable += 1;

    if (!isRecoveryDue(recovery, timing)) {
      if (Number(current) !== 0) pending += 1;
      // Bake the resolved number so the effect shows its real value.
      if (String(change.value) !== String(Number(current))) {
        changed = true;
        return { ...change, value: Number(current) };
      }
      return change;
    }

    const recovered = recoverValue(Number(current), recovery.amount);
    if (recovered !== 0) pending += 1;
    changed = true;
    return { ...change, value: recovered };
  });

  return { changes: next, changed, finished: recoverable > 0 && pending === 0 };
}
