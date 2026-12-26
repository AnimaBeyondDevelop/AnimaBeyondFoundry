import { describe, expect, it } from 'vitest';
import { Migration27ShowEffectsTab as migration } from './27-show-effects-tab.js';

const actorWithEffects = value => ({
  system: { ui: { tabVisibility: { mystic: { value: false }, effects: { value } } } }
});

describe('Migration27ShowEffectsTab', () => {
  it('targets actors whose stored effects tab is not visible', () => {
    expect(migration.filterActors(actorWithEffects(false))).toBe(true);
    expect(migration.filterActors({ system: {} })).toBe(true);
    expect(migration.filterActors(actorWithEffects(true))).toBe(false);
    expect(
      migration.filterActors({
        _source: { system: { ui: { tabVisibility: { effects: { value: false } } } } },
        system: { ui: { tabVisibility: { effects: { value: true } } } }
      })
    ).toBe(true);
    expect(
      migration.filterActors({
        _source: { system: { ui: { tabVisibility: {} } } },
        system: { ui: { tabVisibility: { effects: { value: true } } } }
      })
    ).toBe(true);
  });

  it('sets the effects tab visible and leaves the other tabs untouched', async () => {
    const actor = actorWithEffects(false);

    const result = await migration.updateActor(actor);

    expect(result).toBe(actor);
    expect(actor.system.ui.tabVisibility.effects.value).toBe(true);
    expect(actor.system.ui.tabVisibility.mystic.value).toBe(false);
  });

  it('creates the effects flag when the tab block is missing', async () => {
    const actor = { system: { ui: { tabVisibility: { psychic: { value: true } } } } };

    await migration.updateActor(actor);

    expect(actor.system.ui.tabVisibility.effects).toEqual({ value: true });
    expect(actor.system.ui.tabVisibility.psychic.value).toBe(true);
  });

  it('is idempotent once the tab is visible', async () => {
    const actor = actorWithEffects(false);

    await migration.updateActor(actor);
    const snapshot = JSON.stringify(actor.system.ui.tabVisibility);
    await migration.updateActor(actor);

    expect(JSON.stringify(actor.system.ui.tabVisibility)).toBe(snapshot);
    expect(migration.filterActors(actor)).toBe(false);
  });
});
