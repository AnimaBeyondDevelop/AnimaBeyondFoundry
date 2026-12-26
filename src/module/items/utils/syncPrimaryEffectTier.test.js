import { describe, expect, it } from 'vitest';
import { syncPrimaryEffectTier } from './syncPrimaryEffectTier.js';

const tier = (failBy, name) => ({
  failBy,
  effect: { name, changes: [] },
  effectSourceUuid: null
});

describe('syncPrimaryEffectTier', () => {
  it('overwrites the failBy 0 tier and leaves the others untouched', () => {
    const tiers = [tier(10, 'tier10'), tier(0, 'base')];
    const next = syncPrimaryEffectTier(tiers, {
      name: 'edited',
      changes: [{ key: 'k', mode: 2, value: 1 }]
    });

    expect(next[1].effect.name).toBe('edited');
    expect(next[1].effect.changes).toHaveLength(1);
    expect(next[0]).toBe(tiers[0]);
    expect(tiers[1].effect.name).toBe('base');
  });

  it('falls back to the first tier when there is no failBy 0', () => {
    const next = syncPrimaryEffectTier([tier(5, 'a'), tier(10, 'b')], { name: 'x' });
    expect(next[0].effect.name).toBe('x');
    expect(next[1].effect.name).toBe('b');
  });

  it('returns the input when there are no tiers', () => {
    expect(syncPrimaryEffectTier([], { name: 'x' })).toEqual([]);
    expect(syncPrimaryEffectTier(undefined, { name: 'x' })).toBeUndefined();
  });
});
