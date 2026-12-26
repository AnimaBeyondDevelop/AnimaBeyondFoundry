import { describe, expect, it } from 'vitest';
import {
  EffectLiberationModes,
  EffectResistModes,
  EffectDifficultySources,
  adjustOpposedCharacteristicValues,
  maybeAdjustOpposedCharacteristicValues,
  appliedEffectFromFormData,
  appliedEffectToFormFields,
  buildLiberationResistDefinition,
  createAppliedExternalEffect,
  createDefaultEffectLiberation,
  ensureAppliedExternalEffect,
  ensureEffectLiberation,
  hasExternalEffectResistCheck,
  isLiberationActive,
  LIBERATION_RESIST_SAME,
  resolveResistDifficultyValue,
  resolveResourceEffectDelta
} from './effectApplicationCheck.js';

describe('liberation model', () => {
  it('defaults to mode none', () => {
    const lib = createDefaultEffectLiberation();
    expect(lib.mode).toBe(EffectLiberationModes.NONE);
    expect(lib.interval).toBe(1);
    expect(isLiberationActive(lib)).toBe(false);
    expect(createAppliedExternalEffect().liberation).toEqual(lib);
  });

  it('converts legacy WIP strings: numeric interval -> manual, otherwise none', () => {
    expect(ensureEffectLiberation({ interval: '3', condition: 'x' }).mode).toBe(
      EffectLiberationModes.MANUAL
    );
    expect(ensureEffectLiberation({ interval: '3' }).interval).toBe(3);
    expect(ensureEffectLiberation({ interval: '', condition: 'x' }).mode).toBe(
      EffectLiberationModes.NONE
    );
    expect(ensureEffectLiberation(undefined).mode).toBe(EffectLiberationModes.NONE);
  });

  it('keeps an explicit mode and clamps the interval to at least 1', () => {
    const lib = ensureEffectLiberation({ mode: 'resist', interval: 0 });
    expect(lib.mode).toBe(EffectLiberationModes.RESIST);
    expect(lib.interval).toBe(1);
    expect(isLiberationActive(lib)).toBe(true);
  });

  it('sanitizes the resist block', () => {
    const lib = ensureEffectLiberation({
      mode: 'resist',
      resist: {
        mode: 'nonsense',
        characteristic: 'bogus',
        resistanceType: 'bogus',
        difficultyValue: '12',
        allowComposure: 1
      }
    });
    expect(lib.resist.mode).toBe(LIBERATION_RESIST_SAME);
    expect(lib.resist.characteristic).toBe('');
    expect(lib.resist.resistanceType).toBe('physical');
    expect(lib.resist.difficultyValue).toBe(12);
    expect(lib.resist.allowComposure).toBe(true);
  });

  it('is idempotent', () => {
    const once = ensureEffectLiberation({ interval: '4', condition: 'c' });
    expect(ensureEffectLiberation(once)).toEqual(once);
  });

  it('builds a defender-only fixed-difficulty resist definition', () => {
    const def = buildLiberationResistDefinition({
      mode: 'resist',
      resist: { mode: 'resistance', resistanceType: 'magic', difficultyValue: 120 }
    });
    expect(def.resist.mode).toBe(EffectResistModes.RESISTANCE);
    expect(def.resist.types).toEqual(['magic']);
    expect(def.resist.difficultyValue).toBe(120);
    expect(def.resist.difficultySource).toBe(EffectDifficultySources.FIXED);
    expect(def.resist.attackerCharacteristics).toEqual([]);
  });

  it('uses the same resist as the effect unless another one is specified', () => {
    const effect = {
      resist: {
        mode: 'resistance',
        types: ['magic'],
        difficultyValue: 140,
        difficultySource: 'fixed',
        allowComposure: true
      }
    };

    const same = buildLiberationResistDefinition({ mode: 'resist' }, effect);
    expect(same.resist.mode).toBe(EffectResistModes.RESISTANCE);
    expect(same.resist.types).toEqual(['magic']);
    expect(same.resist.difficultyValue).toBe(140);
    expect(same.resist.allowComposure).toBe(true);

    const explicit = buildLiberationResistDefinition(
      {
        mode: 'resist',
        resist: { mode: 'resistance', resistanceType: 'physical', difficultyValue: 60 }
      },
      effect
    );
    expect(explicit.resist.types).toEqual(['physical']);
    expect(explicit.resist.difficultyValue).toBe(60);
  });

  it('falls back to the explicit values when the effect has no resist check', () => {
    const def = buildLiberationResistDefinition(
      { mode: 'resist', resist: { difficultyValue: 30 } },
      { resist: { mode: 'none' } }
    );
    expect(def.resist.mode).toBe(EffectResistModes.RESISTANCE);
    expect(def.resist.difficultyValue).toBe(30);
  });

  it('survives a form round-trip', () => {
    const base = ensureAppliedExternalEffect({
      liberation: {
        mode: 'resist',
        interval: 2,
        condition: 'c',
        resist: { mode: 'resistance', resistanceType: 'presence', difficultyValue: 50 }
      }
    });
    const fields = appliedEffectToFormFields(base, { prefix: 'appliedEffect' });
    const rebuilt = appliedEffectFromFormData(
      { ...fields },
      { prefix: 'appliedEffect', base }
    );
    expect(rebuilt.liberation.mode).toBe('resist');
    expect(rebuilt.liberation.interval).toBe(2);
    expect(rebuilt.liberation.resist.mode).toBe('resistance');
    expect(rebuilt.liberation.resist.resistanceType).toBe('presence');
    expect(rebuilt.liberation.resist.difficultyValue).toBe(50);
  });

  it('normalizes the legacy "presence" mode into a resistance of type presence', () => {
    const applied = ensureAppliedExternalEffect({
      resist: { mode: 'presence', difficultyValue: 80 },
      liberation: { mode: 'resist', resist: { mode: 'presence', difficultyValue: 50 } }
    });
    expect(applied.resist.mode).toBe('resistance');
    expect(applied.resist.types).toEqual(['presence']);
    expect(applied.liberation.resist.mode).toBe('resistance');
    expect(applied.liberation.resist.resistanceType).toBe('presence');
  });
});

describe('resist helpers', () => {
  it('hasExternalEffectResistCheck requires a resist mode and an active definition', () => {
    expect(hasExternalEffectResistCheck(undefined)).toBe(false);
    expect(
      hasExternalEffectResistCheck({
        resist: { mode: 'resistance', types: ['magic'], difficultyValue: 100 }
      })
    ).toBe(true);
    expect(
      hasExternalEffectResistCheck({
        resist: { mode: 'none' },
        scaledModifiers: [{ key: 'system.x', amount: 5, per: 10, mode: 'add' }]
      })
    ).toBe(false);
  });

  it('resolveResistDifficultyValue uses the fixed value or the scale', () => {
    expect(resolveResistDifficultyValue({ difficultyValue: 80 }, 50)).toBe(80);
    expect(resolveResistDifficultyValue(undefined, 50)).toBe(0);
    expect(
      resolveResistDifficultyValue(
        { difficultyValue: 100, scale: { amount: 10, per: 10 } },
        30
      )
    ).toBeGreaterThan(100);
  });

  it('adjustOpposedCharacteristicValues doubles the gap above 4', () => {
    expect(adjustOpposedCharacteristicValues(7, 5)).toMatchObject({
      valueA: 7,
      valueB: 5,
      rawDiff: 2,
      effectiveDiff: 2
    });
    // gap 6 -> effective 4 + 2*2 = 8: the higher side gains +2
    expect(adjustOpposedCharacteristicValues(10, 4)).toMatchObject({
      valueA: 12,
      valueB: 4,
      rawDiff: 6,
      effectiveDiff: 8
    });
    expect(adjustOpposedCharacteristicValues(4, 10)).toMatchObject({
      valueA: 4,
      valueB: 12
    });
    expect(maybeAdjustOpposedCharacteristicValues(10, 4, false)).toMatchObject({
      valueA: 10,
      valueB: 4
    });
  });

  it('resolveResourceEffectDelta handles fixed and fail-scaled amounts', () => {
    expect(
      resolveResourceEffectDelta({ resource: 'zeon', amount: -7, scaleMode: 'fixed' }, 99)
    ).toBe(-7);
    expect(
      resolveResourceEffectDelta(
        { resource: 'lifePoints', amount: -5, per: 10, scaleMode: 'byFailure' },
        25
      )
    ).toBe(-10);
    // at least one interval
    expect(
      resolveResourceEffectDelta(
        { resource: 'lifePoints', amount: -5, per: 10, scaleMode: 'byFailure' },
        2
      )
    ).toBe(-5);
  });
});
