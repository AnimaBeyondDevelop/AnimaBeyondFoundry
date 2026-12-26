import { describe, expect, it } from 'vitest';
import { buildEffectDataFromActiveEffect } from './buildEffectDataFromActiveEffect.js';

describe('buildEffectDataFromActiveEffect', () => {
  it('copies change key and value from an ActiveEffect-like object', () => {
    const effectData = buildEffectDataFromActiveEffect({
      icon: 'icons/svg/aura.svg',
      disabled: true,
      changes: [
        {
          key: 'system.combat.attack.final.value',
          mode: 2,
          value: '20',
          priority: null
        }
      ],
      duration: { rounds: 1 },
      flags: { animabf: { test: true } },
      origin: 'Actor.A.Item.I',
      _id: 'AE1'
    });

    expect(effectData.changes).toEqual([
      {
        key: 'system.combat.attack.final.value',
        mode: 2,
        value: '20',
        priority: null
      }
    ]);
    expect(effectData.disabled).toBe(true);
    expect(effectData.transfer).toBe(false);
    expect(effectData.origin).toBeUndefined();
    expect(effectData._id).toBeUndefined();
  });

  it('prefers icon over img and deep-clones changes', () => {
    const changes = [{ key: 'system.x', mode: 2, value: '1' }];
    const effectData = buildEffectDataFromActiveEffect({
      img: 'icons/svg/hazard.svg',
      changes
    });

    expect(effectData.icon).toBe('icons/svg/hazard.svg');
    expect(effectData.changes).toEqual(changes);
    expect(effectData.changes).not.toBe(changes);
  });

  it('reads from toObject() when available', () => {
    const effectData = buildEffectDataFromActiveEffect({
      toObject: () => ({
        icon: 'icons/svg/aura.svg',
        disabled: false,
        changes: [{ key: 'system.y', mode: 5, value: '0' }],
        duration: {},
        flags: {}
      })
    });

    expect(effectData.changes[0].key).toBe('system.y');
    expect(effectData.changes[0].value).toBe('0');
  });
});
