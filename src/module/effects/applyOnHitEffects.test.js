import { beforeEach, describe, expect, it, vi } from 'vitest';

const requestExternalEffectApplication = vi.fn();
vi.mock('./requestExternalEffectApplication.js', () => ({
  requestExternalEffectApplication: (...args) => requestExternalEffectApplication(...args)
}));

const {
  ON_HIT_MIN_DAMAGE_PERCENTAGE,
  applyOnHitEffectsFromAttack,
  getOnHitEffectPayloads,
  isOnHitSatisfied
} = await import('./applyOnHitEffects.js');

describe('isOnHitSatisfied', () => {
  it('requires the minimum damage percentage', () => {
    expect(ON_HIT_MIN_DAMAGE_PERCENTAGE).toBe(10);
    expect(isOnHitSatisfied({ damagePercentage: 10 })).toBe(true);
    expect(isOnHitSatisfied({ damagePercentage: 80 })).toBe(true);
    expect(isOnHitSatisfied({ damagePercentage: 9 })).toBe(false);
    expect(isOnHitSatisfied({})).toBe(false);
    expect(isOnHitSatisfied(null)).toBe(false);
  });
});

describe('getOnHitEffectPayloads', () => {
  it('keeps only entries with an appliedEffect', () => {
    const good = { appliedEffect: { application: 'onHit' }, effectName: 'A' };
    expect(
      getOnHitEffectPayloads({ onHitEffects: [good, null, 'x', { effectName: 'B' }] })
    ).toEqual([good]);
    expect(getOnHitEffectPayloads({})).toEqual([]);
    expect(getOnHitEffectPayloads(undefined)).toEqual([]);
  });
});

describe('applyOnHitEffectsFromAttack', () => {
  const defender = { id: 'def' };
  const attackData = {
    attackerId: 'atk',
    onHitEffects: [
      { appliedEffect: { application: 'onHit' }, effectName: 'Stun', sourceUuid: 'Item.x' }
    ]
  };

  beforeEach(() => {
    requestExternalEffectApplication.mockReset();
    vi.stubGlobal('game', { actors: { get: id => ({ id }) } });
  });

  it('requests the effect on a landed attack, using the defender margin', async () => {
    const applied = await applyOnHitEffectsFromAttack({
      attackData,
      combatResult: { damagePercentage: 30, difference: 55 },
      defenderActor: defender
    });

    expect(applied).toBe(true);
    expect(requestExternalEffectApplication).toHaveBeenCalledTimes(1);
    const call = requestExternalEffectApplication.mock.calls[0][0];
    expect(call.targets).toEqual([defender]);
    expect(call.margin).toBe(55);
    expect(call.damagePercentage).toBe(30);
    expect(call.effectName).toBe('Stun');
    expect(call.sourceUuid).toBe('Item.x');
    expect(call.attackerActor).toEqual({ id: 'atk' });
  });

  it('does nothing when the attack did not hit', async () => {
    const applied = await applyOnHitEffectsFromAttack({
      attackData,
      combatResult: { damagePercentage: 0, difference: -20 },
      defenderActor: defender
    });

    expect(applied).toBe(false);
    expect(requestExternalEffectApplication).not.toHaveBeenCalled();
  });

  it('does nothing without payloads or defender', async () => {
    expect(
      await applyOnHitEffectsFromAttack({
        attackData: {},
        combatResult: { damagePercentage: 50 },
        defenderActor: defender
      })
    ).toBe(false);
    expect(
      await applyOnHitEffectsFromAttack({
        attackData,
        combatResult: { damagePercentage: 50 },
        defenderActor: null
      })
    ).toBe(false);
    expect(requestExternalEffectApplication).not.toHaveBeenCalled();
  });
});
