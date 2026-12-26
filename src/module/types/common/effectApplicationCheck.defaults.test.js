import { describe, expect, it } from 'vitest';
import {
  createAppliedExternalEffect,
  createDefaultEffectDuration,
  createDefaultEffectResist,
  createResourceEffect,
  ensureAppliedExternalEffect,
  isAppliedExternalEffectActive
} from './effectApplicationCheck.js';

describe('creation defaults', () => {
  const created = createAppliedExternalEffect();

  it('uses the new defaults for a new definition', () => {
    expect(created.failTierMode).toBe('highest');
    expect(created.resist.mode).toBe('resistance');
    expect(created.resist.applyStatDifference).toBe(true);
    expect(created.resist.applyAttackDifferenceModifier).toBe(false);
    expect(created.duration.mode).toBe('indefinite');
    expect(created.scaledStacking).toBe('keepHighest');
    expect(created.liberation.resist.mode).toBe('same');
    expect(created.output).toBe('');
    expect(createResourceEffect().failureMode).toBe('reroll');
  });

  it('keeps the scalable resist default aligned', () => {
    expect(createDefaultEffectResist({ scalable: true }).mode).toBe('resistance');
    expect(createDefaultEffectDuration().mode).toBe('indefinite');
  });

  it('an untouched new definition stays inactive', () => {
    expect(isAppliedExternalEffectActive(created)).toBe(false);
  });
});

describe('ensureAppliedExternalEffect: new vs saved definitions', () => {
  it('gives an absent or empty definition the creation defaults', () => {
    for (const raw of [undefined, null, {}]) {
      const data = ensureAppliedExternalEffect(raw);
      expect(data.failTierMode).toBe('highest');
      expect(data.resist.mode).toBe('resistance');
      expect(data.duration.mode).toBe('indefinite');
      expect(data.scaledStacking).toBe('keepHighest');
    }
  });

  it('does not change a saved definition that lacks those fields', () => {
    const data = ensureAppliedExternalEffect({ application: 'onHit' });
    expect(data.failTierMode).toBe('all');
    expect(data.resist.mode).toBe('none');
    expect(data.duration.mode).toBe('fixed');
    expect(data.scaledStacking).toBe('stack');
    expect(data.output).toBe('');
  });

  it('keeps explicit values', () => {
    const data = ensureAppliedExternalEffect({
      resist: { mode: 'none' },
      duration: { mode: 'fixed', rounds: 3 },
      failTierMode: 'all',
      scaledStacking: 'stack'
    });
    expect(data.resist.mode).toBe('none');
    expect(data.duration).toMatchObject({ mode: 'fixed', rounds: 3 });
    expect(data.failTierMode).toBe('all');
    expect(data.scaledStacking).toBe('stack');
  });
});
