import { describe, expect, it } from 'vitest';
import {
  appliedEffectFromFormData,
  appliedEffectFromResistanceCheck,
  appliedEffectToFormFields,
  ensureAppliedExternalEffect,
  isAppliedExternalEffectActive,
  resolveEffectDurationRounds,
  resolveFailScaledValue,
  selectEffectsForFailure,
  EffectApplicationModes,
  EffectDurationModes,
  EffectResistModes
} from './effectApplicationCheck.js';

describe('effectApplicationCheck helpers', () => {
  describe('ensureAppliedExternalEffect', () => {
    it('builds effects[] with a base failBy 0 entry from legacy single effect', () => {
      const data = ensureAppliedExternalEffect({
        effect: {
          name: 'Burn',
          icon: 'icons/svg/fire.svg',
          changes: [{ key: 'system.x', mode: 2, value: 1 }],
          disabled: false,
          duration: {},
          transfer: false,
          flags: {}
        },
        application: EffectApplicationModes.AUTOMATIC,
        resist: { mode: EffectResistModes.NONE }
      });

      expect(data.effects).toHaveLength(1);
      expect(data.effects[0].failBy).toBe(0);
      expect(data.effects[0].effect.name).toBe('Burn');
      expect(data.effect.name).toBe('Burn');
      expect(data.application).toBe(EffectApplicationModes.AUTOMATIC);
    });

    it('keeps fail tiers sorted and ensures a base tier', () => {
      const data = ensureAppliedExternalEffect({
        effects: [
          {
            failBy: 40,
            effect: {
              name: 'Severe',
              changes: [],
              disabled: false,
              duration: {},
              transfer: false,
              flags: {},
              icon: 'icons/svg/aura.svg'
            }
          },
          {
            failBy: 20,
            effect: {
              name: 'Mild',
              changes: [],
              disabled: false,
              duration: {},
              transfer: false,
              flags: {},
              icon: 'icons/svg/aura.svg'
            }
          }
        ]
      });

      expect(data.effects[0].failBy).toBe(0);
      expect(data.effects.map(e => e.failBy)).toEqual([0, 20, 40]);
    });
  });

  describe('selectEffectsForFailure', () => {
    it('always includes base and tiers whose failBy is exceeded', () => {
      const definition = {
        effects: [
          {
            failBy: 0,
            effect: {
              name: 'Base',
              changes: [],
              icon: 'icons/svg/aura.svg',
              disabled: false,
              duration: {},
              transfer: false,
              flags: {}
            }
          },
          {
            failBy: 20,
            effect: {
              name: 'Mid',
              changes: [],
              icon: 'icons/svg/aura.svg',
              disabled: false,
              duration: {},
              transfer: false,
              flags: {}
            }
          },
          {
            failBy: 40,
            effect: {
              name: 'High',
              changes: [],
              icon: 'icons/svg/aura.svg',
              disabled: false,
              duration: {},
              transfer: false,
              flags: {}
            }
          }
        ]
      };

      expect(selectEffectsForFailure(definition, 0).map(e => e.effect.name)).toEqual([
        'Base'
      ]);
      expect(selectEffectsForFailure(definition, 20).map(e => e.effect.name)).toEqual([
        'Base'
      ]);
      expect(selectEffectsForFailure(definition, 21).map(e => e.effect.name)).toEqual([
        'Base',
        'Mid'
      ]);
      expect(selectEffectsForFailure(definition, 41).map(e => e.effect.name)).toEqual([
        'Base',
        'Mid',
        'High'
      ]);
    });

    it('with failTierMode "highest" only applies the tier of the matching segment', () => {
      const snap = name => ({
        name,
        changes: [],
        icon: 'icons/svg/aura.svg',
        disabled: false,
        duration: {},
        transfer: false,
        flags: {}
      });
      const definition = {
        failTierMode: 'highest',
        effects: [
          { failBy: 0, effect: snap('Base') },
          { failBy: 20, effect: snap('Mid') },
          { failBy: 80, effect: snap('High') }
        ]
      };
      const names = margin =>
        selectEffectsForFailure(definition, margin).map(e => e.effect.name);

      expect(names(10)).toEqual(['Base']);
      expect(names(40)).toEqual(['Mid']);
      expect(names(81)).toEqual(['High']);
    });

    it('defaults a new definition to the matching tier; saved partial data stays cumulative', () => {
      expect(ensureAppliedExternalEffect({}).failTierMode).toBe('highest');
      expect(ensureAppliedExternalEffect(undefined).failTierMode).toBe('highest');
      expect(ensureAppliedExternalEffect({ application: 'onHit' }).failTierMode).toBe(
        'all'
      );
      expect(ensureAppliedExternalEffect({ failTierMode: 'nope' }).failTierMode).toBe(
        'all'
      );
      expect(ensureAppliedExternalEffect({ failTierMode: 'highest' }).failTierMode).toBe(
        'highest'
      );
    });
  });

  describe('resolveFailScaledValue', () => {
    it('always applies at least one interval', () => {
      expect(resolveFailScaledValue(2, 10, 0)).toBe(2);
      expect(resolveFailScaledValue(2, 10, 9)).toBe(2);
      expect(resolveFailScaledValue(2, 10, 10)).toBe(2);
      expect(resolveFailScaledValue(2, 10, 20)).toBe(4);
    });
  });

  describe('resolveEffectDurationRounds', () => {
    it('returns null for indefinite', () => {
      expect(
        resolveEffectDurationRounds({ mode: EffectDurationModes.INDEFINITE }, 50)
      ).toBeNull();
    });

    it('uses fixed rounds', () => {
      expect(
        resolveEffectDurationRounds(
          { mode: EffectDurationModes.FIXED, rounds: 3, amount: 1, per: 10 },
          99
        )
      ).toBe(3);
    });

    it('scales by failure with at least one interval', () => {
      expect(
        resolveEffectDurationRounds(
          { mode: EffectDurationModes.BY_FAILURE, rounds: 0, amount: 1, per: 10 },
          5
        )
      ).toBe(1);
      expect(
        resolveEffectDurationRounds(
          { mode: EffectDurationModes.BY_FAILURE, rounds: 0, amount: 1, per: 10 },
          25
        )
      ).toBe(2);
    });
  });

  describe('scaledStacking', () => {
    it('defaults a new definition to keepHighest; saved partial data stays stack', () => {
      expect(ensureAppliedExternalEffect({}).scaledStacking).toBe('keepHighest');
      expect(ensureAppliedExternalEffect({ application: 'onHit' }).scaledStacking).toBe(
        'stack'
      );
      expect(ensureAppliedExternalEffect({ scaledStacking: 'nope' }).scaledStacking).toBe(
        'stack'
      );
      expect(
        ensureAppliedExternalEffect({ scaledStacking: 'replace' }).scaledStacking
      ).toBe('replace');
    });

    it('round-trips the stacking mode and a free-text modifier key through the form', () => {
      const base = ensureAppliedExternalEffect({
        scaledStacking: 'keepHighest',
        scaledModifiers: [
          { key: 'system.combat.attack.final.value', mode: 'add', amount: -5, per: 10 }
        ]
      });
      const fields = appliedEffectToFormFields(base);
      expect(fields.appliedEffectScaledStacking).toBe('keepHighest');

      const rebuilt = appliedEffectFromFormData(
        {
          ...fields,
          appliedEffectScaledStacking: 'replace',
          appliedEffectScaledModifierKey_0: ' system.custom.value '
        },
        { base }
      );
      expect(rebuilt.scaledStacking).toBe('replace');
      expect(rebuilt.scaledModifiers[0].key).toBe('system.custom.value');
      expect(rebuilt.scaledModifiers[0].amount).toBe(-5);
    });
  });

  describe('output', () => {
    it('keeps the text and round-trips it through the form', () => {
      const base = ensureAppliedExternalEffect({ output: 'Ceguera\nNo ve.' });
      expect(base.output).toBe('Ceguera\nNo ve.');

      const fields = appliedEffectToFormFields(base);
      expect(fields.appliedEffectOutput).toBe('Ceguera\nNo ve.');

      const rebuilt = appliedEffectFromFormData(
        { ...fields, appliedEffectOutput: 'Aturdido' },
        { base }
      );
      expect(rebuilt.output).toBe('Aturdido');
    });

    it('keeps the stored text when the form does not send the field', () => {
      const base = ensureAppliedExternalEffect({ output: 'Ceguera' });
      const fields = appliedEffectToFormFields(base);
      delete fields.appliedEffectOutput;
      expect(appliedEffectFromFormData(fields, { base }).output).toBe('Ceguera');
    });
  });

  describe('appliedEffectFromResistanceCheck', () => {
    it('maps legacy resistance check into appliedEffect shape', () => {
      const applied = appliedEffectFromResistanceCheck({
        types: ['magic'],
        value: 140,
        selection: 'lowest',
        application: 'automatic',
        allowComposure: true
      });

      expect(applied.application).toBe(EffectApplicationModes.AUTOMATIC);
      expect(applied.resist.mode).toBe(EffectResistModes.RESISTANCE);
      expect(applied.resist.types).toEqual(['magic']);
      expect(applied.resist.selection).toBe('lowest');
      expect(applied.resist.difficultyValue).toBe(140);
      expect(applied.resist.allowComposure).toBe(true);
      expect(isAppliedExternalEffectActive(applied)).toBe(true);
    });
  });
});
