import { describe, expect, it, vi } from 'vitest';

vi.mock('./applyExternalEffect.js', () => ({ removeStackedEffectItem: vi.fn() }));

const { collectSpellEffects, isEffectFromSpell, resolveSelectedSpellUuid } = await import(
  './removeSpellEffects.js'
);

const SPELL = 'Actor.caster.Item.spell';
const CASTER = 'Actor.caster';

function effect(overrides = {}) {
  return {
    id: 'e1',
    name: 'Veneno',
    type: 'externalEffect',
    flags: {
      animabf: { externalEffectSourceUuid: SPELL, attackerUuid: CASTER, ...overrides }
    }
  };
}

describe('isEffectFromSpell', () => {
  it('matches the spell and its caster', () => {
    expect(isEffectFromSpell(effect(), { spellUuid: SPELL, casterUuid: CASTER })).toBe(true);
  });

  it('rejects another caster or another spell', () => {
    const match = { spellUuid: SPELL, casterUuid: CASTER };
    expect(isEffectFromSpell(effect({ attackerUuid: 'Actor.other' }), match)).toBe(false);
    expect(isEffectFromSpell(effect({ externalEffectSourceUuid: 'x' }), match)).toBe(false);
  });

  it('rejects other item types and empty identifiers', () => {
    expect(
      isEffectFromSpell({ ...effect(), type: 'effect' }, { spellUuid: SPELL, casterUuid: CASTER })
    ).toBe(false);
    expect(isEffectFromSpell(effect(), { spellUuid: '', casterUuid: CASTER })).toBe(false);
    expect(isEffectFromSpell(effect(), { spellUuid: SPELL, casterUuid: '' })).toBe(false);
  });
});

describe('collectSpellEffects', () => {
  it('collects matching effects across actors and ignores duplicates', () => {
    const target = { uuid: 'Actor.t1', items: [effect(), effect({ attackerUuid: 'Actor.o' })] };
    const other = { uuid: 'Actor.t2', items: [effect()] };

    const result = collectSpellEffects([target, other, target], {
      spellUuid: SPELL,
      casterUuid: CASTER
    });

    expect(result.map(entry => entry.actor.uuid)).toEqual(['Actor.t1', 'Actor.t2']);
  });
});

describe('resolveSelectedSpellUuid', () => {
  it('prefers the stored uuid', () => {
    const actor = { items: [] };
    expect(
      resolveSelectedSpellUuid(actor, { name: 'A', system: { spellUuid: { value: SPELL } } })
    ).toBe(SPELL);
  });

  it('falls back to the known spell with the same name', () => {
    const actor = { items: [{ type: 'spell', name: 'Bola de fuego', uuid: SPELL }] };
    expect(resolveSelectedSpellUuid(actor, { name: 'Bola de fuego', system: {} })).toBe(SPELL);
  });

  it('returns an empty string when nothing matches', () => {
    expect(resolveSelectedSpellUuid({ items: [] }, { name: 'X' })).toBe('');
  });
});
