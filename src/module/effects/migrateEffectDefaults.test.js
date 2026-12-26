import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FIELDS,
  EffectDefaultsFields,
  collectDefinitions,
  migrateDefinitionDefaults
} from './migrateEffectDefaults.js';

function oldDefinition(overrides = {}) {
  return {
    resist: { mode: 'resistance', types: ['magic'], difficultyValue: 120 },
    duration: { mode: 'fixed', rounds: 0, amount: 1, per: 10 },
    scaledStacking: 'stack',
    failTierMode: 'all',
    resourceEffects: [
      { timing: 'eachRound', failureMode: 'keep' },
      { timing: 'once', failureMode: 'keep' }
    ],
    liberation: {
      mode: 'resist',
      resist: {
        mode: 'resistance',
        characteristic: '',
        resistanceType: 'physical',
        difficultyValue: 0,
        allowComposure: false
      }
    },
    ...overrides
  };
}

describe('migrateDefinitionDefaults', () => {
  it('moves untouched old defaults to the new ones', () => {
    const def = oldDefinition();
    const changed = migrateDefinitionDefaults(def);

    expect(def.failTierMode).toBe('highest');
    expect(def.duration.mode).toBe('indefinite');
    expect(def.scaledStacking).toBe('keepHighest');
    expect(def.resourceEffects[0].failureMode).toBe('reroll');
    expect(def.resourceEffects[1].failureMode).toBe('keep');
    expect(def.liberation.resist.mode).toBe('same');
    expect(changed).toEqual([
      EffectDefaultsFields.FAIL_TIER_MODE,
      EffectDefaultsFields.DURATION,
      EffectDefaultsFields.SCALED_STACKING,
      EffectDefaultsFields.RESOURCE_FAILURE_MODE,
      EffectDefaultsFields.LIBERATION_RESIST
    ]);
  });

  it('does not touch explicit choices', () => {
    const def = oldDefinition({
      duration: { mode: 'fixed', rounds: 3, amount: 1, per: 10 },
      scaledStacking: 'replace',
      failTierMode: 'highest',
      resourceEffects: [{ timing: 'eachRound', failureMode: 'reroll' }],
      liberation: {
        mode: 'resist',
        resist: { mode: 'resistance', resistanceType: 'magic', difficultyValue: 60 }
      }
    });
    const before = JSON.stringify(def);

    expect(migrateDefinitionDefaults(def)).toEqual([]);
    expect(JSON.stringify(def)).toBe(before);
  });

  it('is idempotent', () => {
    const def = oldDefinition();
    migrateDefinitionDefaults(def);
    expect(migrateDefinitionDefaults(def)).toEqual([]);
  });

  it('leaves the resist mode alone unless asked', () => {
    const def = oldDefinition({ resist: { mode: 'none' } });
    migrateDefinitionDefaults(def);
    expect(def.resist.mode).toBe('none');

    migrateDefinitionDefaults(def, {
      ...DEFAULT_FIELDS,
      [EffectDefaultsFields.RESIST_MODE]: true
    });
    expect(def.resist.mode).toBe('resistance');
  });

  it('honours disabled fields', () => {
    const def = oldDefinition();
    migrateDefinitionDefaults(def, {
      ...DEFAULT_FIELDS,
      [EffectDefaultsFields.DURATION]: false
    });
    expect(def.duration.mode).toBe('fixed');
  });
});

describe('collectDefinitions', () => {
  it('finds the definitions of each item type', () => {
    expect(
      collectDefinitions({
        type: 'spell',
        system: { grades: { basic: { appliedEffect: {} }, arcane: {} } }
      }).map(d => d.path)
    ).toEqual(['system.grades.basic.appliedEffect']);

    expect(
      collectDefinitions({
        type: 'psychicPower',
        system: { effects: { 20: { appliedEffect: {} } } }
      }).map(d => d.path)
    ).toEqual(['system.effects.20.appliedEffect']);

    expect(
      collectDefinitions({ type: 'entityPower', system: { appliedEffect: {} } }).map(
        d => d.path
      )
    ).toEqual(['system.appliedEffect']);
  });

  it('ignores applied effects and other items', () => {
    expect(collectDefinitions({ type: 'externalEffect', system: {} })).toEqual([]);
    expect(collectDefinitions({ type: 'weapon', system: {} })).toEqual([]);
  });
});
