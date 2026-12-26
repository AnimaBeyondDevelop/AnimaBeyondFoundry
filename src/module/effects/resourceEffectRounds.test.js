import { describe, expect, it } from 'vitest';
import {
  EffectResistModes,
  ResourceEffectFailureModes,
  ResourceEffectKeys,
  ResourceEffectTimings,
  appliedEffectFromFormData,
  appliedEffectToFormFields,
  createAppliedExternalEffect,
  createResourceEffect,
  ensureResourceEffect,
  resolveResourceEffectPath
} from '../types/common/effectApplicationCheck.js';
import {
  isResourceTickDue,
  resolveRerollOutcome,
  shouldRerollResourceEffect
} from './resourceEffectRounds.js';

describe('resource effect model', () => {
  it('maps Ki and CV to actor paths', () => {
    expect(resolveResourceEffectPath({ resource: ResourceEffectKeys.KI })).toBe(
      'system.domine.kiAccumulation.generic.value'
    );
    expect(
      resolveResourceEffectPath({ resource: ResourceEffectKeys.PSYCHIC_POINTS })
    ).toBe('system.psychic.psychicPoints.value');
  });

  it('uses the trimmed custom key, or nothing when empty', () => {
    expect(
      resolveResourceEffectPath({
        resource: ResourceEffectKeys.CUSTOM,
        customKey: '  system.foo.value '
      })
    ).toBe('system.foo.value');
    expect(resolveResourceEffectPath({ resource: ResourceEffectKeys.CUSTOM })).toBeNull();
  });

  it('normalizes legacy and invalid values', () => {
    const res = ensureResourceEffect({
      resource: 'nope',
      everyRounds: 0,
      failureMode: 'weird'
    });
    expect(res.resource).toBe(ResourceEffectKeys.LIFE_POINTS);
    expect(res.everyRounds).toBe(1);
    expect(res.failureMode).toBe(ResourceEffectFailureModes.KEEP);
    expect(res.releaseOnResist).toBe(false);
    expect(res.updateFailureAttr).toBe(false);
    expect(res.customKey).toBe('');
  });

  it('keeps reroll settings', () => {
    const res = ensureResourceEffect({
      failureMode: 'reroll',
      everyRounds: '3',
      releaseOnResist: true,
      updateFailureAttr: true
    });
    expect(res).toMatchObject({
      failureMode: 'reroll',
      everyRounds: 3,
      releaseOnResist: true,
      updateFailureAttr: true
    });
  });
});

describe('resource effect form round trip', () => {
  const base = () => {
    const applied = createAppliedExternalEffect();
    applied.resourceEffects = [
      {
        ...createResourceEffect(),
        timing: ResourceEffectTimings.EACH_ROUND,
        failureMode: ResourceEffectFailureModes.REROLL,
        releaseOnResist: true,
        updateFailureAttr: true
      }
    ];
    return applied;
  };

  it('exposes the new fields to the template', () => {
    const fields = appliedEffectToFormFields(base());
    expect(fields.appliedEffectResourceEffects[0]).toMatchObject({
      everyRounds: 1,
      failureMode: 'reroll',
      releaseOnResist: true,
      updateFailureAttr: true,
      customKey: ''
    });
  });

  it('unchecked checkboxes of a submitted row turn the flags off', () => {
    const next = appliedEffectFromFormData(
      {
        appliedEffectResourceEffectResource_0: 'custom',
        appliedEffectResourceEffectCustomKey_0: 'system.x.value',
        appliedEffectResourceEffectFailureMode_0: 'reroll',
        appliedEffectResourceEffectEveryRounds_0: '2'
      },
      { base: base() }
    );
    expect(next.resourceEffects[0]).toMatchObject({
      resource: 'custom',
      customKey: 'system.x.value',
      everyRounds: 2,
      failureMode: 'reroll',
      releaseOnResist: false,
      updateFailureAttr: false
    });
  });

  it('checked checkboxes turn the flags on, and absent rows keep the previous values', () => {
    const checked = appliedEffectFromFormData(
      {
        appliedEffectResourceEffectFailureMode_0: 'reroll',
        appliedEffectResourceEffectReleaseOnResist_0: 'on'
      },
      { base: base() }
    );
    expect(checked.resourceEffects[0].releaseOnResist).toBe(true);
    expect(checked.resourceEffects[0].updateFailureAttr).toBe(false);

    const untouched = appliedEffectFromFormData({}, { base: base() });
    expect(untouched.resourceEffects[0].releaseOnResist).toBe(true);
    expect(untouched.resourceEffects[0].updateFailureAttr).toBe(true);
  });
});

describe('resource tick rounds', () => {
  const each = overrides => ({
    ...createResourceEffect(),
    timing: ResourceEffectTimings.EACH_ROUND,
    ...overrides
  });

  it('ticks every X rounds counted from the applied round', () => {
    const res = each({ everyRounds: 3 });
    const due = round => isResourceTickDue(res, { appliedRound: 2, currentRound: round });
    expect(due(2)).toBe(false);
    expect(due(3)).toBe(false);
    expect(due(4)).toBe(false);
    expect(due(5)).toBe(true);
    expect(due(8)).toBe(true);
  });

  it('every round by default and never for once entries', () => {
    expect(isResourceTickDue(each({}), { appliedRound: 1, currentRound: 2 })).toBe(true);
    expect(
      isResourceTickDue(createResourceEffect(), { appliedRound: 1, currentRound: 2 })
    ).toBe(false);
  });

  it('rerolls only with reroll mode and a resist to roll', () => {
    const reroll = each({ failureMode: 'reroll' });
    expect(shouldRerollResourceEffect(reroll, EffectResistModes.RESISTANCE)).toBe(true);
    expect(shouldRerollResourceEffect(reroll, EffectResistModes.NONE)).toBe(false);
    expect(
      shouldRerollResourceEffect(each({ failureMode: 'keep' }), EffectResistModes.RESISTANCE)
    ).toBe(false);
  });

  it('new resource entries reroll by default', () => {
    expect(createResourceEffect().failureMode).toBe('reroll');
    // Saved entries without the field keep the legacy "keep the initial fail".
    expect(ensureResourceEffect({ timing: 'eachRound' }).failureMode).toBe('keep');
  });

  it('failing the reroll ticks with the new margin', () => {
    expect(
      resolveRerollOutcome(each({ releaseOnResist: true }), {
        resisted: false,
        failMargin: 25
      })
    ).toEqual({ tick: true, failMargin: 25, release: false });
  });

  it('passing the reroll skips the tick and releases only when configured', () => {
    const result = { resisted: true, failMargin: 0 };
    expect(resolveRerollOutcome(each({ releaseOnResist: true }), result)).toEqual({
      tick: false,
      failMargin: 0,
      release: true
    });
    expect(resolveRerollOutcome(each({ releaseOnResist: false }), result)).toEqual({
      tick: false,
      failMargin: 0,
      release: false
    });
  });
});
