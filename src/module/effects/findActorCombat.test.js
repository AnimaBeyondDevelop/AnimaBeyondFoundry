import { describe, expect, it } from 'vitest';
import { pickActorCombat } from './findActorCombat.js';

const combat = (id, started, uuids) => ({
  id,
  started,
  combatants: uuids.map(uuid => ({ actor: { uuid } }))
});

describe('pickActorCombat', () => {
  const target = { uuid: 'Actor.a' };

  it('finds the started combat the actor takes part in', () => {
    const combats = [combat('c1', true, ['Actor.b']), combat('c2', true, ['Actor.a'])];
    expect(pickActorCombat(combats, target, 'c1')?.id).toBe('c2');
  });

  it('ignores combats that have not started', () => {
    expect(pickActorCombat([combat('c1', false, ['Actor.a'])], target)).toBeNull();
  });

  it('prefers the combat of the viewed scene when several match', () => {
    const combats = [combat('c1', true, ['Actor.a']), combat('c2', true, ['Actor.a'])];
    expect(pickActorCombat(combats, target, 'c2')?.id).toBe('c2');
  });

  it('returns null without actor', () => {
    expect(pickActorCombat([combat('c1', true, ['Actor.a'])], null)).toBeNull();
  });
});
