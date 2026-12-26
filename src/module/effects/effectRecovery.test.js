import { describe, expect, it } from 'vitest';
import {
  applyRecoveryTick,
  ensureModifierRecovery,
  ensureRecovery,
  isRecoverableChange,
  recoverValue,
  resolveModifierRecovery
} from './effectRecovery.js';

describe('recoverValue', () => {
  it('moves towards 0 without crossing it', () => {
    expect(recoverValue(-28, 5)).toBe(-23);
    expect(recoverValue(-3, 5)).toBe(0);
    expect(recoverValue(12, 5)).toBe(7);
    expect(recoverValue(2, 5)).toBe(0);
    expect(recoverValue(0, 5)).toBe(0);
  });
});

describe('ensureRecovery / ensureModifierRecovery', () => {
  it('normalizes the effect recovery', () => {
    expect(ensureRecovery(undefined)).toEqual({ amount: 0, everyRounds: 1 });
    expect(ensureRecovery({ amount: '-5', everyRounds: 2.7 })).toEqual({
      amount: 5,
      everyRounds: 2
    });
  });

  it('keeps null for modifiers that inherit and objects (even 0) for overrides', () => {
    expect(ensureModifierRecovery(null)).toBeNull();
    expect(ensureModifierRecovery({ amount: '' })).toBeNull();
    expect(ensureModifierRecovery({ amount: 0, everyRounds: 1 })).toEqual({
      amount: 0,
      everyRounds: 1
    });
  });

  it('the modifier recovery wins over the effect one', () => {
    const effect = { amount: 5, everyRounds: 1 };
    expect(resolveModifierRecovery(null, effect)).toBe(effect);
    expect(resolveModifierRecovery({ amount: 0, everyRounds: 1 }, effect).amount).toBe(0);
  });
});

describe('isRecoverableChange', () => {
  it('only additive changes recover', () => {
    expect(isRecoverableChange({ type: 'add' })).toBe(true);
    expect(isRecoverableChange({ type: 'override' })).toBe(false);
    expect(isRecoverableChange({ mode: 2 })).toBe(true);
    expect(isRecoverableChange({ mode: 5 })).toBe(false);
  });
});

describe('applyRecoveryTick', () => {
  const recovery = { amount: 5, everyRounds: 1 };
  const base = {
    recoveryFor: () => recovery,
    resolveValue: change => Number(change.value)
  };

  it('recovers -28 by 5 each round until the effect finishes', () => {
    let changes = [{ key: 'system.combat.attack.final.value', type: 'add', value: -28 }];
    const seen = [];
    let finished = false;
    for (let round = 2; round <= 8 && !finished; round += 1) {
      const result = applyRecoveryTick(changes, {
        ...base,
        timing: { appliedRound: 1, currentRound: round }
      });
      changes = result.changes;
      finished = result.finished;
      seen.push(changes[0].value);
    }
    expect(seen).toEqual([-23, -18, -13, -8, -3, 0]);
    expect(finished).toBe(true);
  });

  it('respects everyRounds', () => {
    const changes = [{ key: 'k', type: 'add', value: -10 }];
    const slow = {
      ...base,
      recoveryFor: () => ({ amount: 5, everyRounds: 2 })
    };
    const notDue = applyRecoveryTick(changes, {
      ...slow,
      timing: { appliedRound: 1, currentRound: 2 }
    });
    expect(notDue.changes[0].value).toBe(-10);
    const due = applyRecoveryTick(changes, {
      ...slow,
      timing: { appliedRound: 1, currentRound: 3 }
    });
    expect(due.changes[0].value).toBe(-5);
    expect(due.finished).toBe(false);
  });

  it('bakes formula values and leaves non recoverable changes alone', () => {
    const changes = [
      { key: 'a', type: 'add', value: '(-10)*max(1,floor(@x/10))' },
      { key: 'b', type: 'override', value: 7 }
    ];
    const result = applyRecoveryTick(changes, {
      recoveryFor: change => (change.key === 'a' ? recovery : null),
      resolveValue: () => -20,
      timing: { appliedRound: 1, currentRound: 1 }
    });
    expect(result.changes[0].value).toBe(-20);
    expect(result.changes[1]).toBe(changes[1]);
    expect(result.finished).toBe(false);
  });

  it('is never finished when nothing recovers', () => {
    const result = applyRecoveryTick([{ key: 'a', type: 'add', value: -5 }], {
      recoveryFor: () => ({ amount: 0, everyRounds: 1 }),
      resolveValue: change => Number(change.value),
      timing: { appliedRound: 1, currentRound: 2 }
    });
    expect(result.finished).toBe(false);
    expect(result.changed).toBe(false);
  });
});
