import { describe, expect, it } from 'vitest';
import { resolveExternalEffectTargets } from './resolveExternalEffectTargets.js';

const token = (uuid, hasActor = true) => ({ actor: hasActor ? { uuid } : null });

describe('resolveExternalEffectTargets', () => {
  it('uses the actors of the controlled tokens, deduplicated', () => {
    const targets = resolveExternalEffectTargets({
      controlledTokens: [token('A'), token('B'), token('A')],
      isGM: false,
      character: { uuid: 'C' }
    });
    expect(targets.map(a => a.uuid)).toEqual(['A', 'B']);
  });

  it('skips tokens without actor', () => {
    const targets = resolveExternalEffectTargets({
      controlledTokens: [token('A', false)],
      isGM: true
    });
    expect(targets).toEqual([]);
  });

  it('falls back to the assigned character for players', () => {
    const character = { uuid: 'C' };
    expect(
      resolveExternalEffectTargets({ controlledTokens: [], isGM: false, character })
    ).toEqual([character]);
  });

  it('returns nothing for the GM without controlled tokens', () => {
    expect(
      resolveExternalEffectTargets({
        controlledTokens: [],
        isGM: true,
        character: { uuid: 'C' }
      })
    ).toEqual([]);
  });
});
