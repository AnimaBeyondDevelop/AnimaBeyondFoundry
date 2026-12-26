import { describe, expect, it } from 'vitest';
import {
  createScalableStat,
  ensureScalableStat,
  evaluateScalableStat,
  formatScalableStatBreakdown,
  readScaleMax,
  resolveScalableStatBreakdown
} from './entityPowerScale.js';
import {
  appliedEffectFromFormData,
  appliedEffectToFormFields,
  createAppliedExternalEffect
} from '../common/effectApplicationCheck.js';
import {
  resistanceCheckFromFormData,
  resistanceCheckToFormFields
} from '../common/resistanceCheck.js';

const stat = (value, amount, per, max) => ({
  value,
  scale: { amount, per, ...(max === undefined ? {} : { max }) }
});

describe('readScaleMax', () => {
  it('returns null for empty or non numeric input', () => {
    expect(readScaleMax(undefined)).toBeNull();
    expect(readScaleMax(null)).toBeNull();
    expect(readScaleMax('')).toBeNull();
    expect(readScaleMax('  ')).toBeNull();
    expect(readScaleMax('abc')).toBeNull();
    expect(readScaleMax(NaN)).toBeNull();
  });

  it('parses numbers and numeric strings, including zero and negatives', () => {
    expect(readScaleMax(300)).toBe(300);
    expect(readScaleMax('300')).toBe(300);
    expect(readScaleMax('12,5')).toBe(12.5);
    expect(readScaleMax(0)).toBe(0);
    expect(readScaleMax('-5')).toBe(-5);
  });
});

describe('scalable stat with maximum', () => {
  it('creates and normalizes max as null by default', () => {
    expect(createScalableStat(5).scale.max).toBeNull();
    expect(ensureScalableStat(stat(1, 2, 3)).scale.max).toBeNull();
    expect(ensureScalableStat(stat(1, 2, 3, '')).scale.max).toBeNull();
    expect(ensureScalableStat(stat(1, 2, 3, '40')).scale.max).toBe(40);
  });

  it('keeps the old behaviour without maximum', () => {
    expect(evaluateScalableStat(stat(200, 10, 20), 50)).toBe(220);
    expect(evaluateScalableStat(stat(200, 10, 20), 500)).toBe(450);
    expect(evaluateScalableStat(stat(200, 10, 20), 0)).toBe(200);
  });

  it('caps the final value: 200 + 10 every 20 up to 300', () => {
    const s = stat(200, 10, 20, 300);
    expect(evaluateScalableStat(s, 50)).toBe(220);
    expect(evaluateScalableStat(s, 200)).toBe(300);
    expect(evaluateScalableStat(s, 500)).toBe(300);
  });

  it('treats the maximum as a floor with a negative increment', () => {
    const s = stat(100, -10, 10, 60);
    expect(evaluateScalableStat(s, 20)).toBe(80);
    expect(evaluateScalableStat(s, 100)).toBe(60);
  });

  it('ignores the maximum without an increment', () => {
    expect(evaluateScalableStat(stat(200, 0, 10, 100), 50)).toBe(200);
  });

  it('caps a base that already exceeds the maximum', () => {
    expect(evaluateScalableStat(stat(400, 10, 20, 300), 0)).toBe(300);
    expect(evaluateScalableStat(stat(400, 10, 20, 300), 100)).toBe(300);
  });

  it('breakdown and display reflect the cap', () => {
    const s = stat(200, 10, 20, 300);
    expect(resolveScalableStatBreakdown(s, 500)).toEqual({
      base: 200,
      bonus: 100,
      final: 300
    });
    expect(formatScalableStatBreakdown(s, 500)).toBe('300 (200 + 100)');
  });
});

describe('ScaleMax in forms', () => {
  it('resistance check round trip keeps a filled and an empty maximum', () => {
    const filled = resistanceCheckFromFormData(
      {
        resistanceDifficulty: '100',
        resistanceDifficultyScaleAmount: '10',
        resistanceDifficultyScalePer: '20',
        resistanceDifficultyScaleMax: '150'
      },
      { scalable: true }
    );
    expect(filled.scale).toEqual({ amount: 10, per: 20, max: 150 });
    expect(
      resistanceCheckToFormFields(filled, { scalable: true }).resistanceDifficultyScaleMax
    ).toBe(150);

    const empty = resistanceCheckFromFormData(
      { resistanceDifficultyScaleMax: '' },
      { scalable: true }
    );
    expect(empty.scale.max).toBeNull();
  });

  it('applied effect difficulty keeps the maximum', () => {
    const base = createAppliedExternalEffect({ scalable: true });
    const next = appliedEffectFromFormData(
      {
        appliedEffectResistMode: 'resistance',
        appliedEffectDifficulty: '80',
        appliedEffectDifficultyScaleAmount: '5',
        appliedEffectDifficultyScalePer: '10',
        appliedEffectDifficultyScaleMax: '120'
      },
      { base, scalable: true }
    );
    expect(next.resist.scale).toEqual({ amount: 5, per: 10, max: 120 });
    expect(
      appliedEffectToFormFields(next, { scalable: true }).appliedEffectDifficultyScaleMax
    ).toBe(120);

    const cleared = appliedEffectFromFormData(
      { appliedEffectDifficultyScaleMax: '' },
      { base: next, scalable: true }
    );
    expect(cleared.resist.scale.max).toBeNull();
  });
});
