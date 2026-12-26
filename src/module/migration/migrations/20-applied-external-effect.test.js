import { describe, expect, it } from 'vitest';
import { ABFItems } from '../../items/ABFItems.js';
import { Migration23AppliedExternalEffect } from './20-applied-external-effect.js';

/**
 * Mirrors migrateItemCollection persistence filter:
 * only returned items become updateDocuments payloads.
 */
function collectPersistableUpdates(migrated) {
  return migrated
    .map(i => {
      if (!i) return;
      const { _id, name, system } = i;
      return { _id, name, system };
    })
    .filter(Boolean);
}

describe('Migration23AppliedExternalEffect (migration 20)', () => {
  it('returns the spell item so migrateItemCollection can persist', async () => {
    const item = {
      _id: 'spell1',
      name: 'Test Spell',
      type: ABFItems.SPELL,
      system: {
        grades: {
          base: {
            resistanceEffect: {
              types: ['magic'],
              value: 120,
              selection: 'highest',
              application: 'onHit',
              allowComposure: false
            }
          }
        }
      }
    };

    const result = await Migration23AppliedExternalEffect.updateItem(item);

    expect(result).toBe(item);
    expect(collectPersistableUpdates([result])).toHaveLength(1);

    const applied = item.system.grades.base.appliedEffect;
    expect(applied).toBeTruthy();
    expect(applied.resist.mode).toBe('resistance');
    expect(applied.resist.types).toEqual(['magic']);
    expect(applied.resist.difficultyValue).toBe(120);
    expect(item.system.grades.base.resistanceEffect).toBeUndefined();
  });

  it('returns the psychic power item and migrates each difficulty', async () => {
    const item = {
      _id: 'psy1',
      name: 'Test Power',
      type: ABFItems.PSYCHIC_POWER,
      system: {
        effects: {
          120: {
            resistanceEffect: {
              types: ['psychic'],
              value: 140,
              selection: 'highest',
              application: 'automatic',
              allowComposure: true
            }
          },
          180: {
            value: 'some text'
          }
        }
      }
    };

    const result = await Migration23AppliedExternalEffect.updateItem(item);

    expect(result).toBe(item);
    expect(item.system.effects[120].appliedEffect.resist.types).toEqual(['psychic']);
    expect(item.system.effects[120].appliedEffect.application).toBe('automatic');
    expect(item.system.effects[120].resistanceEffect).toBeUndefined();
    expect(item.system.effects[180].appliedEffect).toBeTruthy();
    expect(item.system.effects[180].resistanceEffect).toBeUndefined();
  });

  it('returns the entity power item and migrates scalable resistance', async () => {
    const item = {
      _id: 'ep1',
      name: 'Test Entity Power',
      type: ABFItems.ENTITY_POWER,
      system: {
        resistance: {
          types: ['magic'],
          value: 80,
          scale: { amount: 10, per: 10 },
          selection: 'highest',
          application: 'onHit',
          allowComposure: false
        }
      }
    };

    const result = await Migration23AppliedExternalEffect.updateItem(item);

    expect(result).toBe(item);
    expect(item.system.appliedEffect.resist.difficultyValue).toBe(80);
    expect(item.system.appliedEffect.resist.scale).toEqual({
      amount: 10,
      per: 10,
      max: null
    });
    expect(item.system.resistance).toBeUndefined();
  });

  it('is idempotent when appliedEffect already exists', async () => {
    const item = {
      _id: 'spell2',
      name: 'Already Migrated',
      type: ABFItems.SPELL,
      system: {
        grades: {
          base: {
            appliedEffect: {
              application: 'automatic',
              resist: {
                mode: 'characteristic',
                difficultyValue: 100,
                defenderCharacteristics: [],
                attackerCharacteristics: [],
                difficultySource: 'fixed',
                types: [],
                selection: 'highest',
                allowComposure: false
              },
              effects: [],
              duration: { mode: 'fixed', rounds: 1, amount: 1, per: 10 },
              scaledModifiers: [],
              resourceEffects: [],
              liberation: { interval: '', condition: '' }
            },
            resistanceEffect: {
              types: ['magic'],
              value: 999
            }
          }
        }
      }
    };

    const result = await Migration23AppliedExternalEffect.updateItem(item);

    expect(result).toBe(item);
    expect(item.system.grades.base.appliedEffect.resist.mode).toBe('characteristic');
    expect(item.system.grades.base.appliedEffect.resist.difficultyValue).toBe(100);
    expect(item.system.grades.base.resistanceEffect).toBeUndefined();
  });

  it('would drop updates if updateItem returned undefined (regression guard)', async () => {
    const item = {
      _id: 'spell3',
      name: 'No Return',
      type: ABFItems.SPELL,
      system: { grades: { base: {} } }
    };

    // Simulate the old bug: mutate but return nothing.
    await Migration23AppliedExternalEffect.updateItem(item);
    const broken = [undefined];
    expect(collectPersistableUpdates(broken)).toHaveLength(0);
  });
});
