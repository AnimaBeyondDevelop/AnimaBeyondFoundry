import { describe, expect, it } from 'vitest';
import {
  getElapsedRounds,
  isFiniteEffectExpired,
  isLiberationDue,
  needsRoundBaseline
} from './externalEffectRounds.js';

describe('needsRoundBaseline', () => {
  it('needs a baseline when the effect has no applied round', () => {
    expect(needsRoundBaseline(undefined, 'c1')).toBe(true);
    expect(needsRoundBaseline({ appliedRound: null, appliedCombatId: null }, 'c1')).toBe(
      true
    );
  });

  it('needs a baseline when it was applied in another combat', () => {
    expect(needsRoundBaseline({ appliedRound: 2, appliedCombatId: 'old' }, 'c1')).toBe(
      true
    );
  });

  it('does not need a baseline in the same combat', () => {
    expect(needsRoundBaseline({ appliedRound: 0, appliedCombatId: 'c1' }, 'c1')).toBe(
      false
    );
    expect(needsRoundBaseline({ appliedRound: 3, appliedCombatId: 'c1' }, 'c1')).toBe(
      false
    );
  });
});

describe('getElapsedRounds', () => {
  it('never goes negative', () => {
    expect(getElapsedRounds(2, 5)).toBe(3);
    expect(getElapsedRounds(5, 2)).toBe(0);
  });
});

describe('isFiniteEffectExpired', () => {
  it('expires once the elapsed rounds reach the duration', () => {
    const base = { durationRounds: 3, appliedRound: 1 };
    expect(isFiniteEffectExpired({ ...base, currentRound: 3 })).toBe(false);
    expect(isFiniteEffectExpired({ ...base, currentRound: 4 })).toBe(true);
    expect(isFiniteEffectExpired({ ...base, currentRound: 9 })).toBe(true);
  });

  it('never expires with null, zero or invalid durations', () => {
    for (const durationRounds of [null, undefined, 0, -2, Number.NaN]) {
      expect(
        isFiniteEffectExpired({ durationRounds, appliedRound: 1, currentRound: 50 })
      ).toBe(false);
    }
  });
});

describe('isLiberationDue', () => {
  it('fires every interval rounds after application', () => {
    const base = { interval: 2, appliedRound: 1 };
    expect(isLiberationDue({ ...base, currentRound: 1 })).toBe(false);
    expect(isLiberationDue({ ...base, currentRound: 2 })).toBe(false);
    expect(isLiberationDue({ ...base, currentRound: 3 })).toBe(true);
    expect(isLiberationDue({ ...base, currentRound: 4 })).toBe(false);
    expect(isLiberationDue({ ...base, currentRound: 5 })).toBe(true);
  });

  it('fires each round with interval 1 but not on the application round', () => {
    expect(isLiberationDue({ interval: 1, appliedRound: 4, currentRound: 4 })).toBe(false);
    expect(isLiberationDue({ interval: 1, appliedRound: 4, currentRound: 5 })).toBe(true);
  });

  it('ignores invalid intervals', () => {
    for (const interval of [0, -1, Number.NaN, null]) {
      expect(isLiberationDue({ interval, appliedRound: 0, currentRound: 4 })).toBe(false);
    }
  });
});
