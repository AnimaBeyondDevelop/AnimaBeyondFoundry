import { describe, expect, it } from 'vitest';
import { Migration26AllActionsOthersPenalty as migration } from './26-all-actions-others-penalty.js';

const actorWithPenalties = penalties => ({
  system: { general: { modifiers: { allActionsPenalties: penalties } } }
});

describe('Migration26AllActionsOthersPenalty', () => {
  it('targets actors that are missing the others penalty', () => {
    expect(migration.filterActors(actorWithPenalties({ fatigue: {} }))).toBe(true);
    expect(migration.filterActors({ system: {} })).toBe(true);
    expect(
      migration.filterActors(
        actorWithPenalties({
          others: { base: { value: 0 }, special: { value: 0 }, multiplier: { value: 1 } }
        })
      )
    ).toBe(false);
  });

  it('creates others with a multiplier of 1 and leaves the rest untouched', async () => {
    const actor = actorWithPenalties({
      supernatural: { special: { value: -10 } }
    });

    const result = await migration.updateActor(actor);

    expect(result).toBe(actor);
    expect(actor.system.general.modifiers.allActionsPenalties.others).toEqual({
      base: { value: 0 },
      special: { value: 0 },
      multiplier: { value: 1 },
      final: { value: 0 }
    });
    expect(
      actor.system.general.modifiers.allActionsPenalties.supernatural.special.value
    ).toBe(-10);
  });

  it('is idempotent and keeps values already stored on others', async () => {
    const actor = actorWithPenalties({});

    await migration.updateActor(actor);
    actor.system.general.modifiers.allActionsPenalties.others.special.value = -15;
    actor.system.general.modifiers.allActionsPenalties.others.base.value = -5;
    const snapshot = JSON.stringify(actor.system.general.modifiers.allActionsPenalties);
    await migration.updateActor(actor);

    expect(JSON.stringify(actor.system.general.modifiers.allActionsPenalties)).toBe(
      snapshot
    );
  });
});
