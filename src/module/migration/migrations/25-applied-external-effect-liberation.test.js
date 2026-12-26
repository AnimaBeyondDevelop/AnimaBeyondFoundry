import { describe, expect, it } from 'vitest';
import { ABFItems } from '../../items/ABFItems.js';
import { Migration25AppliedExternalEffectLiberation as migration } from './25-applied-external-effect-liberation.js';

describe('Migration25AppliedExternalEffectLiberation', () => {
  it('only targets items that carry an applied effect', () => {
    expect(migration.filterItems({ type: ABFItems.EXTERNAL_EFFECT })).toBe(true);
    expect(migration.filterItems({ type: ABFItems.SPELL })).toBe(true);
    expect(migration.filterItems({ type: ABFItems.PSYCHIC_POWER })).toBe(true);
    expect(migration.filterItems({ type: ABFItems.ENTITY_POWER })).toBe(true);
    expect(migration.filterItems({ type: ABFItems.WEAPON })).toBe(false);
  });

  it('converts the WIP externalEffect liberation and returns the item', async () => {
    const item = {
      type: ABFItems.EXTERNAL_EFFECT,
      system: { liberation: { interval: '3', condition: 'kill the caster' } }
    };

    const result = await migration.updateItem(item);

    expect(result).toBe(item);
    expect(item.system.liberation.mode).toBe('manual');
    expect(item.system.liberation.interval).toBe(3);
    expect(item.system.liberation.condition).toBe('kill the caster');
    expect(item.system.liberation.resist.mode).toBe('same');
  });

  it('turns an empty WIP liberation into mode none', async () => {
    const item = {
      type: ABFItems.EXTERNAL_EFFECT,
      system: { liberation: { interval: '', condition: '' } }
    };

    await migration.updateItem(item);

    expect(item.system.liberation.mode).toBe('none');
    expect(item.system.liberation.interval).toBe(1);
  });

  it('normalizes spell grades and psychic effects with an appliedEffect', async () => {
    const spell = {
      type: ABFItems.SPELL,
      system: {
        grades: {
          base: { appliedEffect: { liberation: { interval: '2', condition: 'x' } } },
          advanced: {}
        }
      }
    };
    const psychic = {
      type: ABFItems.PSYCHIC_POWER,
      system: { effects: { 20: { appliedEffect: { liberation: {} } } } }
    };

    await migration.updateItem(spell);
    await migration.updateItem(psychic);

    expect(spell.system.grades.base.appliedEffect.liberation.mode).toBe('manual');
    expect(spell.system.grades.advanced.appliedEffect).toBeUndefined();
    expect(psychic.system.effects[20].appliedEffect.liberation.mode).toBe('none');
  });

  it('is idempotent', async () => {
    const item = {
      type: ABFItems.EXTERNAL_EFFECT,
      system: { liberation: { interval: '4', condition: 'c' } }
    };

    await migration.updateItem(item);
    const first = JSON.stringify(item.system.liberation);
    await migration.updateItem(item);

    expect(JSON.stringify(item.system.liberation)).toBe(first);
  });
});
