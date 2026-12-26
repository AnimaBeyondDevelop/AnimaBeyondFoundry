import { describe, expect, it } from 'vitest';
import {
  appliedEffectFromFormData,
  appliedEffectToFormFields,
  createDefaultEffectResist,
  ensureAppliedExternalEffect,
  maybeAdjustOpposedCharacteristicValues,
  resolveAttackDifferenceModifier,
  EffectDifficultySources,
  EffectResistModes
} from './effectApplicationCheck.js';

describe('opposed characteristic resist options', () => {
  it('defaults applyStatDifference to true and applyAttackDifferenceModifier to false', () => {
    const created = createDefaultEffectResist();
    expect(created.applyStatDifference).toBe(true);
    expect(created.applyAttackDifferenceModifier).toBe(false);

    const empty = ensureAppliedExternalEffect({});
    expect(empty.resist.applyStatDifference).toBe(true);
    expect(empty.resist.applyAttackDifferenceModifier).toBe(false);
  });

  it('keeps applyStatDifference true when the field is missing on saved data', () => {
    const data = ensureAppliedExternalEffect({
      resist: { mode: EffectResistModes.CHARACTERISTIC }
    });
    expect(data.resist.applyStatDifference).toBe(true);
    expect(data.resist.applyAttackDifferenceModifier).toBe(false);
  });

  it('honours explicit false for applyStatDifference', () => {
    const data = ensureAppliedExternalEffect({
      resist: {
        mode: EffectResistModes.CHARACTERISTIC,
        applyStatDifference: false,
        applyAttackDifferenceModifier: true
      }
    });
    expect(data.resist.applyStatDifference).toBe(false);
    expect(data.resist.applyAttackDifferenceModifier).toBe(true);
  });

  it('round-trips the opposed checkboxes through the form when the section is active', () => {
    const base = ensureAppliedExternalEffect({
      resist: {
        mode: EffectResistModes.CHARACTERISTIC,
        difficultySource: EffectDifficultySources.ATTACKER_ROLL,
        applyStatDifference: true,
        applyAttackDifferenceModifier: false
      }
    });
    const fields = appliedEffectToFormFields(base);
    expect(fields.appliedEffectApplyStatDifference).toBe(true);
    expect(fields.appliedEffectApplyAttackDifferenceModifier).toBe(false);

    const saved = appliedEffectFromFormData(
      {
        appliedEffectResistMode: EffectResistModes.CHARACTERISTIC,
        appliedEffectDifficultySource: EffectDifficultySources.VALUE_PLUS_DIE,
        appliedEffectApplyStatDifference: 'on',
        appliedEffectApplyAttackDifferenceModifier: 'on'
      },
      { base }
    );
    expect(saved.resist.applyStatDifference).toBe(true);
    expect(saved.resist.applyAttackDifferenceModifier).toBe(true);

    const unchecked = appliedEffectFromFormData(
      {
        appliedEffectResistMode: EffectResistModes.CHARACTERISTIC,
        appliedEffectDifficultySource: EffectDifficultySources.ATTACKER_ROLL
      },
      { base: saved }
    );
    expect(unchecked.resist.applyStatDifference).toBe(false);
    expect(unchecked.resist.applyAttackDifferenceModifier).toBe(false);
  });

  it('keeps previous opposed flags when the form section is hidden', () => {
    const base = ensureAppliedExternalEffect({
      resist: {
        mode: EffectResistModes.CHARACTERISTIC,
        difficultySource: EffectDifficultySources.ATTACKER_ROLL,
        applyStatDifference: false,
        applyAttackDifferenceModifier: true
      }
    });
    const saved = appliedEffectFromFormData(
      {
        appliedEffectResistMode: EffectResistModes.CHARACTERISTIC,
        appliedEffectDifficultySource: EffectDifficultySources.FIXED
      },
      { base }
    );
    expect(saved.resist.applyStatDifference).toBe(false);
    expect(saved.resist.applyAttackDifferenceModifier).toBe(true);
  });
});

describe('maybeAdjustOpposedCharacteristicValues', () => {
  it('applies the Anima gap rule when enabled', () => {
    expect(maybeAdjustOpposedCharacteristicValues(10, 16, true)).toMatchObject({
      valueA: 10,
      valueB: 18,
      rawDiff: 6,
      effectiveDiff: 8
    });
  });

  it('leaves raw finals alone when disabled', () => {
    expect(maybeAdjustOpposedCharacteristicValues(10, 16, false)).toMatchObject({
      valueA: 10,
      valueB: 16,
      rawDiff: 6,
      effectiveDiff: 6
    });
  });
});

describe('resolveAttackDifferenceModifier', () => {
  it('returns 0 when disabled, without damage %, or for accumulation beings', () => {
    expect(
      resolveAttackDifferenceModifier({
        enabled: false,
        damagePercentage: 50
      })
    ).toBe(0);
    expect(
      resolveAttackDifferenceModifier({
        enabled: true,
        damagePercentage: null
      })
    ).toBe(0);
    expect(
      resolveAttackDifferenceModifier({
        enabled: true,
        damagePercentage: 50,
        defenderHasDamageAccumulation: true
      })
    ).toBe(0);
  });

  it('applies -3 below 100% and +3 above 200%', () => {
    expect(
      resolveAttackDifferenceModifier({ enabled: true, damagePercentage: 99 })
    ).toBe(-3);
    expect(
      resolveAttackDifferenceModifier({ enabled: true, damagePercentage: 100 })
    ).toBe(0);
    expect(
      resolveAttackDifferenceModifier({ enabled: true, damagePercentage: 200 })
    ).toBe(0);
    expect(
      resolveAttackDifferenceModifier({ enabled: true, damagePercentage: 201 })
    ).toBe(3);
  });
});
