import { describe, expect, it } from 'vitest';
import {
  buildPsychicPotentialFormula,
  getPsychicPotentialModifiers
} from './buildPsychicPotentialFormula.js';

function actorWithPotential(value) {
  return {
    system: {
      psychic: {
        psychicPotential: {
          final: { value }
        }
      }
    }
  };
}

describe('getPsychicPotentialModifiers', () => {
  it('adds the power bonus to the sheet potential and the dialog modifier', () => {
    expect(
      getPsychicPotentialModifiers({
        actor: actorWithPotential(140),
        power: { system: { bonus: { value: 30 } } },
        mod: 5
      })
    ).toEqual({ sheetPotential: 140, powerBonus: 30, mod: 5 });
  });

  it('treats a missing or non-numeric bonus as 0', () => {
    expect(
      getPsychicPotentialModifiers({
        actor: actorWithPotential('80'),
        power: { system: {} },
        mod: undefined
      })
    ).toEqual({ sheetPotential: 80, powerBonus: 0, mod: 0 });
  });

  it('keeps a negative power bonus', () => {
    expect(
      getPsychicPotentialModifiers({
        actor: actorWithPotential(100),
        power: { system: { bonus: { value: -15 } } },
        mod: -10
      })
    ).toEqual({ sheetPotential: 100, powerBonus: -15, mod: -10 });
  });
});

describe('buildPsychicPotentialFormula', () => {
  it('includes the sheet potential, the power bonus and the modifier', () => {
    expect(
      buildPsychicPotentialFormula({
        actor: actorWithPotential(140),
        power: { system: { bonus: { value: 20 } } },
        mod: 5
      })
    ).toBe('1d100PsychicRoll + 140 + 20 + 5');
  });
});
