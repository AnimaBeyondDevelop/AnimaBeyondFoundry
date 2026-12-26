import { beforeEach, describe, expect, it } from 'vitest';
import { ensureLinkedEffectForItem } from './ensureLinkedEffectForItem.js';
import { findEffectsLinkedToItem } from './findEffectLinkedToItem.js';

function createActor() {
  const effects = [];
  return {
    uuid: 'Actor.a1',
    id: 'a1',
    effects,
    createEmbeddedDocuments: async (_type, docs) => {
      await Promise.resolve();
      const created = docs.map((d, i) => ({ ...d, id: `e${effects.length + i}` }));
      effects.push(...created);
      return created;
    }
  };
}

const item = {
  id: 'i1',
  uuid: 'Actor.a1.Item.i1',
  name: 'Efecto',
  type: 'externalEffect',
  img: '',
  system: { active: true, effect: { name: 'Efecto', changes: [] } }
};

describe('ensureLinkedEffectForItem', () => {
  beforeEach(() => {
    globalThis.foundry = {
      utils: { mergeObject: (a, b) => ({ ...a, ...b }) }
    };
  });

  it('creates a single ActiveEffect when called concurrently (createItem hook + creator)', async () => {
    const actor = createActor();

    const [a, b] = await Promise.all([
      ensureLinkedEffectForItem(actor, item),
      ensureLinkedEffectForItem(actor, item)
    ]);

    expect(actor.effects).toHaveLength(1);
    expect(a).toBe(b);
  });

  it('returns the existing effect on later calls', async () => {
    const actor = createActor();
    await ensureLinkedEffectForItem(actor, item);
    await ensureLinkedEffectForItem(actor, item);
    expect(actor.effects).toHaveLength(1);
  });

  it('findEffectsLinkedToItem returns every duplicate', () => {
    const actor = {
      effects: [
        { id: 'x', origin: 'Actor.a1.Item.i1' },
        { id: 'y', origin: 'Scene.s.Token.t.Actor.a1.Item.i1' },
        { id: 'z', origin: 'Actor.a1.Item.other' }
      ]
    };
    expect(findEffectsLinkedToItem(actor, item).map(e => e.id)).toEqual(['x', 'y']);
  });
});
