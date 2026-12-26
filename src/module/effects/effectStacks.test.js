import { describe, expect, it } from 'vitest';
import {
  buildEffectStackKey,
  groupEffectStacks,
  readEffectStackConfig,
  readItemStackKey,
  resolveStackOverflow
} from './effectStacks.js';

const item = ({
  id,
  type = 'effect',
  name = 'Stun',
  stackKey,
  failMargin = 0,
  appliedAt = 0,
  aeStackKey,
  aeMaxStacks
}) => ({
  id,
  type,
  name,
  flags: { animabf: { stackKey, failMargin, appliedAt } },
  system: {
    effectData: {
      flags: { animabf: { stackKey: aeStackKey, maxStacks: aeMaxStacks } }
    }
  }
});

describe('readEffectStackConfig', () => {
  it('reads flags.animabf and defaults to unlimited / skip', () => {
    expect(readEffectStackConfig({ animabf: { maxStacks: 2, stackOverflow: 'keepHighest', stackKey: 'para' } })).toEqual({
      maxStacks: 2,
      stackOverflow: 'keepHighest',
      stackKey: 'para'
    });
    expect(readEffectStackConfig({})).toEqual({
      maxStacks: 0,
      stackOverflow: 'skip',
      stackKey: ''
    });
  });
});

describe('buildEffectStackKey', () => {
  it('uses the explicit stack key when set', () => {
    expect(buildEffectStackKey({ stackKey: 'para', effectName: 'Stun' })).toBe('para');
  });

  it('falls back to the effect name', () => {
    expect(buildEffectStackKey({ effectName: 'Stun' })).toBe('name:Stun');
    expect(buildEffectStackKey({})).toBe('name:efecto');
  });
});

describe('groupEffectStacks', () => {
  it('counts each matching effect or externalEffect item as one copy', () => {
    const groups = groupEffectStacks(
      [
        item({ id: 'a', type: 'effect', stackKey: 'para', failMargin: 10 }),
        item({ id: 'b', type: 'externalEffect', stackKey: 'para', failMargin: 40 }),
        item({ id: 'c', type: 'effect', stackKey: 'other' })
      ],
      'para'
    );
    expect(groups).toHaveLength(2);
    expect(groups.map(g => g.applicationId).sort()).toEqual(['a', 'b']);
  });

  it('reads the key from the AE flags when the item flag is missing', () => {
    const groups = groupEffectStacks(
      [item({ id: 'a', name: 'Stun', aeStackKey: 'from-ae' })],
      'from-ae'
    );
    expect(groups).toHaveLength(1);
  });
});

describe('readItemStackKey', () => {
  it('prefers the item flag, then the AE stack key, then the name', () => {
    expect(readItemStackKey(item({ id: 'a', stackKey: 'item-key' }))).toBe('item-key');
    expect(readItemStackKey(item({ id: 'b', name: 'Stun', aeStackKey: 'ae-key' }))).toBe(
      'ae-key'
    );
    expect(readItemStackKey({ id: 'c', type: 'effect', name: 'Stun', flags: {} })).toBe(
      'name:Stun'
    );
  });
});

describe('resolveStackOverflow', () => {
  const groups = [
    { applicationId: 'old', failMargin: 20, appliedAt: 1, itemIds: ['old'] },
    { applicationId: 'mid', failMargin: 50, appliedAt: 2, itemIds: ['mid'] }
  ];

  it('does not limit when maxStacks is 0', () => {
    expect(
      resolveStackOverflow({ maxStacks: 0, mode: 'skip', groups, failMargin: 10 })
    ).toEqual({ action: 'apply', replaceApplicationIds: [] });
  });

  it('skips when at the cap', () => {
    expect(
      resolveStackOverflow({ maxStacks: 2, mode: 'skip', groups, failMargin: 99 })
    ).toEqual({ action: 'skip', replaceApplicationIds: [] });
  });

  it('replaces the oldest copy', () => {
    expect(
      resolveStackOverflow({
        maxStacks: 2,
        mode: 'replaceOldest',
        groups,
        failMargin: 10
      })
    ).toEqual({ action: 'replace', replaceApplicationIds: ['old'] });
  });

  it('replaces the lowest fail margin only if the new one is higher', () => {
    expect(
      resolveStackOverflow({
        maxStacks: 2,
        mode: 'keepHighest',
        groups,
        failMargin: 30
      })
    ).toEqual({ action: 'replace', replaceApplicationIds: ['old'] });
    expect(
      resolveStackOverflow({
        maxStacks: 2,
        mode: 'keepHighest',
        groups,
        failMargin: 20
      })
    ).toEqual({ action: 'skip', replaceApplicationIds: [] });
  });
});
