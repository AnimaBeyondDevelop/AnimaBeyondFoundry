import { describe, expect, it } from 'vitest';
import {
  buildOnHitEffectPayload,
  buildOnHitEffects,
  hasAppliedEffectContent,
  hasMechanicalEffectPayload,
  hasOutputText,
  inspectAppliedEffectDefinition
} from './buildAttackEffectPayload.js';
import {
  EffectApplicationModes,
  EffectResistModes,
  ensureAppliedExternalEffect
} from '../types/common/effectApplicationCheck.js';

const withChanges = overrides => ({
  application: EffectApplicationModes.ON_HIT,
  resist: { mode: EffectResistModes.NONE },
  effect: {
    name: 'Stun',
    icon: 'icons/svg/aura.svg',
    changes: [{ key: 'system.x', mode: 2, value: -10 }],
    disabled: false,
    duration: {},
    transfer: false,
    flags: {}
  },
  ...overrides
});

describe('hasAppliedEffectContent', () => {
  it('is false for an empty definition', () => {
    expect(hasAppliedEffectContent(ensureAppliedExternalEffect(undefined))).toBe(false);
    expect(hasAppliedEffectContent(null)).toBe(false);
  });

  it('is false for a resist-only (legacy "RM 140") definition', () => {
    const applied = ensureAppliedExternalEffect({
      resist: {
        mode: EffectResistModes.RESISTANCE,
        types: ['magic'],
        difficultyValue: 140
      }
    });
    expect(hasAppliedEffectContent(applied)).toBe(false);
  });

  it('is true with chat text and false when that text is only whitespace', () => {
    expect(hasOutputText({ output: '  Queda ciego.  ' })).toBe(true);
    expect(hasOutputText({ output: '   ' })).toBe(false);
    expect(
      hasAppliedEffectContent(ensureAppliedExternalEffect({ output: 'Queda ciego.' }))
    ).toBe(true);
    expect(hasAppliedEffectContent(ensureAppliedExternalEffect({ output: '   ' }))).toBe(
      false
    );
    expect(
      hasMechanicalEffectPayload(ensureAppliedExternalEffect({ output: 'Queda ciego.' }))
    ).toBe(false);
  });

  it('is true with ActiveEffect changes, scaled modifiers or resource effects', () => {
    expect(hasAppliedEffectContent(ensureAppliedExternalEffect(withChanges()))).toBe(
      true
    );
    expect(
      hasAppliedEffectContent(
        ensureAppliedExternalEffect({
          scaledModifiers: [{ key: 'system.x', amount: 5, per: 10, mode: 'add' }]
        })
      )
    ).toBe(true);
    expect(
      hasAppliedEffectContent(
        ensureAppliedExternalEffect({
          resourceEffects: [{ resource: 'lifePoints', amount: -5 }]
        })
      )
    ).toBe(true);
    expect(
      hasMechanicalEffectPayload(
        ensureAppliedExternalEffect({
          resourceEffects: [{ resource: 'lifePoints', amount: -5 }]
        })
      )
    ).toBe(true);
  });
});

describe('inspectAppliedEffectDefinition', () => {
  it('reports mode and content', () => {
    const info = inspectAppliedEffectDefinition(withChanges());
    expect(info.mode).toBe(EffectApplicationModes.ON_HIT);
    expect(info.hasContent).toBe(true);
  });
});

describe('buildOnHitEffectPayload / buildOnHitEffects', () => {
  it('builds a payload for onHit definitions with content', () => {
    const payload = buildOnHitEffectPayload(withChanges(), {
      effectName: 'Fireball',
      sourceUuid: 'Item.abc'
    });
    expect(payload.effectName).toBe('Fireball');
    expect(payload.sourceUuid).toBe('Item.abc');
    expect(payload.appliedEffect.application).toBe(EffectApplicationModes.ON_HIT);
    expect(buildOnHitEffects(withChanges())).toHaveLength(1);
  });

  it('skips automatic definitions (applied at cast time instead)', () => {
    const def = withChanges({ application: EffectApplicationModes.AUTOMATIC });
    expect(buildOnHitEffectPayload(def)).toBeNull();
    expect(buildOnHitEffects(def)).toEqual([]);
  });

  it('skips onHit definitions without content', () => {
    expect(
      buildOnHitEffectPayload({ application: EffectApplicationModes.ON_HIT })
    ).toBeNull();
    expect(buildOnHitEffects(undefined)).toEqual([]);
  });
});
