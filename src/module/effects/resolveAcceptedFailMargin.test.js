import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  EffectApplicationModes,
  EffectResistModes
} from '../types/common/effectApplicationCheck.js';

vi.mock('../rolls/ABFFoundryRoll.js', () => ({ default: class {} }));
vi.mock('../actor/utils/ensureLinkedEffectForItem.js', () => ({}));
vi.mock('../actor/utils/findEffectLinkedToItem.js', () => ({}));

let resolveAcceptedFailMargin;

beforeAll(async () => {
  globalThis.Dialog = class {};
  globalThis.foundry = { utils: {}, applications: {} };
  ({ resolveAcceptedFailMargin } = await import('./applyExternalEffect.js'));
});

const definition = resist => ({
  application: EffectApplicationModes.AUTOMATIC,
  resist,
  effect: {
    name: 'Paralysis',
    icon: 'icons/svg/aura.svg',
    changes: [{ key: 'system.x', mode: 2, value: -10 }],
    disabled: false,
    duration: {},
    transfer: false,
    flags: {}
  }
});

const defenderWith = resistances => ({
  system: { characteristics: { secondaries: { resistances } } }
});

describe('resolveAcceptedFailMargin', () => {
  it('is 0 for an effect without a resist check', () => {
    const margin = resolveAcceptedFailMargin({
      definition: definition({ mode: EffectResistModes.NONE }),
      defender: defenderWith({})
    });
    expect(margin).toBe(0);
  });

  it('takes difficulty minus the resistance value, as if the die rolled 0', () => {
    const margin = resolveAcceptedFailMargin({
      definition: definition({
        mode: EffectResistModes.RESISTANCE,
        types: ['magic'],
        difficultyValue: 240
      }),
      defender: defenderWith({ magic: { final: { value: 100 } } })
    });
    expect(margin).toBe(140);
  });

  it('never goes below 0 when the resistance beats the difficulty', () => {
    const margin = resolveAcceptedFailMargin({
      definition: definition({
        mode: EffectResistModes.RESISTANCE,
        types: ['magic'],
        difficultyValue: 80
      }),
      defender: defenderWith({ magic: { final: { value: 100 } } })
    });
    expect(margin).toBe(0);
  });

  it('applies the attack difference modifier to an opposed accept when onHit damage % is set', () => {
    const defender = {
      system: {
        characteristics: { primaries: { willPower: { final: { value: 8 } } } },
        general: { settings: { damageAccumulation: { value: false } } }
      }
    };
    const attacker = {
      system: {
        characteristics: { primaries: { willPower: { final: { value: 8 } } } }
      }
    };
    const base = {
      mode: EffectResistModes.CHARACTERISTIC,
      difficultySource: 'attackerRoll',
      defenderCharacteristics: ['willPower'],
      attackerCharacteristics: ['willPower'],
      applyStatDifference: false,
      applyAttackDifferenceModifier: true
    };

    expect(
      resolveAcceptedFailMargin({
        definition: definition(base),
        defender,
        attacker,
        damagePercentage: 50,
        choices: {
          defenderCharacteristic: 'willPower',
          attackerCharacteristic: 'willPower'
        }
      })
    ).toBe(0); // 8-3 vs 8 → difficulty 5, margin 0

    expect(
      resolveAcceptedFailMargin({
        definition: definition(base),
        defender,
        attacker,
        damagePercentage: 250,
        choices: {
          defenderCharacteristic: 'willPower',
          attackerCharacteristic: 'willPower'
        }
      })
    ).toBe(3); // 8+3 vs 8
  });

  it('skips the attack difference modifier for damage-accumulation defenders', () => {
    const defender = {
      system: {
        characteristics: { primaries: { willPower: { final: { value: 5 } } } },
        general: { settings: { damageAccumulation: { value: true } } }
      }
    };
    const attacker = {
      system: {
        characteristics: { primaries: { willPower: { final: { value: 10 } } } }
      }
    };
    expect(
      resolveAcceptedFailMargin({
        definition: definition({
          mode: EffectResistModes.CHARACTERISTIC,
          difficultySource: 'attackerRoll',
          defenderCharacteristics: ['willPower'],
          attackerCharacteristics: ['willPower'],
          applyStatDifference: false,
          applyAttackDifferenceModifier: true
        }),
        defender,
        attacker,
        damagePercentage: 50,
        choices: {
          defenderCharacteristic: 'willPower',
          attackerCharacteristic: 'willPower'
        }
      })
    ).toBe(5);
  });
});
