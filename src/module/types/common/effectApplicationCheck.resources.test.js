import { describe, expect, it } from 'vitest';
import {
  appliedEffectFromFormData,
  appliedEffectToFormFields,
  ensureAppliedExternalEffect
} from './effectApplicationCheck.js';

/**
 * Simulates what the dialog posts for the fields rendered from `appliedEffectToFormFields`.
 * Unchecked checkboxes are omitted, like in a real form submission.
 */
function submitForm(applied) {
  const prefix = 'appliedEffect';
  const fields = appliedEffectToFormFields(applied, { prefix });
  const form = {
    [`${prefix}TickPhase`]: fields[`${prefix}TickPhase`],
    [`${prefix}RecoveryAmount`]: String(fields[`${prefix}RecoveryAmount`]),
    [`${prefix}RecoveryEvery`]: String(fields[`${prefix}RecoveryEvery`])
  };

  for (const res of fields[`${prefix}ResourceEffects`]) {
    form[`${prefix}ResourceEffectResource_${res.index}`] = res.resource;
    form[`${prefix}ResourceEffectCustomKey_${res.index}`] = res.customKey;
    form[`${prefix}ResourceEffectScaleMode_${res.index}`] = res.scaleMode;
    form[`${prefix}ResourceEffectAmount_${res.index}`] = String(res.amount);
    form[`${prefix}ResourceEffectPer_${res.index}`] = String(res.per);
    form[`${prefix}ResourceEffectTiming_${res.index}`] = res.timing;
    form[`${prefix}ResourceEffectEveryRounds_${res.index}`] = String(res.everyRounds);
    form[`${prefix}ResourceEffectFailureMode_${res.index}`] = res.failureMode;
    if (res.releaseOnResist) {
      form[`${prefix}ResourceEffectReleaseOnResist_${res.index}`] = 'on';
    }
    if (res.updateFailureAttr) {
      form[`${prefix}ResourceEffectUpdateFailureAttr_${res.index}`] = 'on';
    }
  }

  for (const mod of fields[`${prefix}ScaledModifiers`]) {
    form[`${prefix}ScaledModifierKey_${mod.index}`] = mod.key;
    form[`${prefix}ScaledModifierMode_${mod.index}`] = mod.mode;
    form[`${prefix}ScaledModifierAmount_${mod.index}`] = String(mod.amount);
    form[`${prefix}ScaledModifierPer_${mod.index}`] = String(mod.per);
    form[`${prefix}ScaledModifierRecoveryAmount_${mod.index}`] = String(mod.recoveryAmount);
    form[`${prefix}ScaledModifierRecoveryEvery_${mod.index}`] = String(mod.recoveryEvery);
  }
  return form;
}

describe('applied effect form round trip', () => {
  const applied = ensureAppliedExternalEffect({
    tickPhase: 'turnEnd',
    recovery: { amount: 5, everyRounds: 2 },
    scaledModifiers: [
      {
        key: 'system.combat.attack.base.value',
        mode: 'add',
        amount: -10,
        per: 10,
        recovery: { amount: 3, everyRounds: 1 }
      },
      { key: 'system.combat.block.base.value', mode: 'add', amount: -5, per: 10 }
    ],
    resourceEffects: [
      {
        resource: 'lifePoints',
        scaleMode: 'fixed',
        amount: -4,
        timing: 'eachRound',
        everyRounds: 3,
        failureMode: 'reroll',
        releaseOnResist: true,
        updateFailureAttr: true
      },
      {
        resource: 'custom',
        customKey: 'system.mystic.zeon.value',
        scaleMode: 'byFailure',
        amount: -2,
        per: 20,
        timing: 'once'
      }
    ]
  });

  it('keeps resource effects, checkboxes and custom keys', () => {
    const result = appliedEffectFromFormData(submitForm(applied), { base: applied });

    expect(result.resourceEffects).toEqual(applied.resourceEffects);
  });

  it('keeps unchecked checkboxes off', () => {
    const form = submitForm(applied);
    delete form.appliedEffectResourceEffectReleaseOnResist_0;
    const result = appliedEffectFromFormData(form, { base: applied });

    expect(result.resourceEffects[0].releaseOnResist).toBe(false);
    expect(result.resourceEffects[0].updateFailureAttr).toBe(true);
  });

  it('keeps tick phase and recovery (effect and per modifier)', () => {
    const result = appliedEffectFromFormData(submitForm(applied), { base: applied });

    expect(result.tickPhase).toBe('turnEnd');
    expect(result.recovery).toEqual({ amount: 5, everyRounds: 2 });
    expect(result.scaledModifiers[0].recovery).toEqual({ amount: 3, everyRounds: 1 });
    expect(result.scaledModifiers[1].recovery).toBeNull();
  });

  it('survives a second round trip unchanged', () => {
    const once = appliedEffectFromFormData(submitForm(applied), { base: applied });
    const twice = appliedEffectFromFormData(submitForm(once), { base: once });

    expect(twice).toEqual(once);
  });
});
