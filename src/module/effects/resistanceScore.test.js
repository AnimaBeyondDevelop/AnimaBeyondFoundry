import { describe, expect, it, vi } from 'vitest';
import {
  formatRollModifier,
  getCharacteristicFinal,
  getResistanceScore
} from './resistanceScore.js';

const actorWith = ({ resistances = {}, primaries = {}, presence } = {}) => ({
  system: {
    general: { presence },
    characteristics: { primaries, secondaries: { resistances } }
  }
});

describe('getResistanceScore', () => {
  it('uses the final value, never the base value', () => {
    const defender = actorWith({
      resistances: { magic: { base: { value: 60 }, final: { value: 100 } } }
    });
    expect(getResistanceScore(defender, { types: ['magic'] }).score).toBe(100);
  });

  it('does not fall back to base when final is missing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const defender = actorWith({ resistances: { magic: { base: { value: 60 } } } });
    expect(getResistanceScore(defender, { types: ['magic'] }).score).toBe(0);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('picks the highest or lowest of several types, presence included', () => {
    const defender = actorWith({
      resistances: {
        magic: { final: { value: 100 } },
        psychic: { final: { value: 40 } }
      },
      presence: { final: { value: 70 } }
    });
    const types = ['magic', 'psychic', 'presence'];
    expect(getResistanceScore(defender, { types, selection: 'highest' })).toEqual({
      score: 100,
      chosenType: 'magic'
    });
    expect(getResistanceScore(defender, { types, selection: 'lowest' })).toEqual({
      score: 40,
      chosenType: 'psychic'
    });
  });
});

describe('getCharacteristicFinal', () => {
  it('reads the final value of a primary characteristic', () => {
    const defender = actorWith({
      primaries: { power: { value: 5, final: { value: 9 } } }
    });
    expect(getCharacteristicFinal(defender, 'power')).toBe(9);
  });
});

describe('formatRollModifier', () => {
  it('formats positive, negative and zero modifiers', () => {
    expect(formatRollModifier(10)).toBe(' + 10');
    expect(formatRollModifier(-5)).toBe(' - 5');
    expect(formatRollModifier(0)).toBe('');
    expect(formatRollModifier('abc')).toBe('');
  });
});
