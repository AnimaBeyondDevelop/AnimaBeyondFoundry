import { describe, expect, it } from 'vitest';
import {
  getAppliedMassAttackBonus,
  getChatMassAttackBonus
} from './enrichMassAttackCombatUi.js';

function makeMassActor({ memberCount = 10, organized = true } = {}) {
  return {
    system: {
      general: {
        settings: {
          massOfEnemies: { value: true },
          massMemberCount: { value: memberCount },
          organizedMass: { value: organized }
        }
      }
    }
  };
}

describe('getAppliedMassAttackBonus', () => {
  it('returns 0 when the actor is not a mass', () => {
    expect(
      getAppliedMassAttackBonus(
        { system: { general: { settings: { massOfEnemies: { value: false } } } } },
        { massAttackBonusEnabled: true, massTargetCount: 1 }
      )
    ).toBe(0);
  });

  it('returns 0 when the bonus is disabled', () => {
    expect(
      getAppliedMassAttackBonus(makeMassActor(), {
        massAttackBonusEnabled: false,
        massTargetCount: 1
      })
    ).toBe(0);
  });

  it('returns the resolved bonus when enabled', () => {
    expect(
      getAppliedMassAttackBonus(makeMassActor({ memberCount: 10 }), {
        massAttackBonusEnabled: true,
        massTargetCount: 1
      })
    ).toBe(70);
  });
});

describe('getChatMassAttackBonus', () => {
  it('returns 0 for non-mass actors', () => {
    expect(getChatMassAttackBonus({ system: {} }, [{}, {}])).toBe(0);
  });

  it('uses target count from the snapshot', () => {
    const actor = makeMassActor({ memberCount: 100, organized: true });
    // 100 / 4 targets => 25 effective members => Table 1 bonus 110
    expect(getChatMassAttackBonus(actor, [{}, {}, {}, {}])).toBe(110);
  });

  it('defaults to a single target when targets are missing', () => {
    const actor = makeMassActor({ memberCount: 10, organized: true });
    expect(getChatMassAttackBonus(actor)).toBe(70);
    expect(getChatMassAttackBonus(actor, [])).toBe(70);
  });
});
