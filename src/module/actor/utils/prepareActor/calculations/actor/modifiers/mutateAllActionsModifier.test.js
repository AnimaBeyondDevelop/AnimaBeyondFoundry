import { describe, expect, it } from 'vitest';
import { mutateAllActionsModifier } from './mutateAllActionsModifier.js';

const penalty = (base = 0, special = 0, multiplier = 1) => ({
  base: { value: base },
  special: { value: special },
  multiplier: { value: multiplier },
  final: { value: 0 }
});

const actorData = (others, { mitigation = 0, fatigue = 5 } = {}) => ({
  characteristics: {
    secondaries: {
      fatigue: { value: fatigue, max: 8 },
      lifePoints: { value: 20 }
    }
  },
  general: {
    modifiers: {
      allActions: {
        base: { value: 0 },
        bonus: {
          base: { value: 0 },
          special: { value: 0 },
          final: { value: 0 }
        },
        final: { value: 0 }
      },
      allActionsPenalties: {
        fatigue: penalty(),
        pain: penalty(),
        physicalDeficiency: penalty(),
        supernatural: penalty(),
        ...(others === undefined ? {} : { others }),
        withstandPainMitigation: { value: mitigation }
      }
    }
  }
});

describe('mutateAllActionsModifier others penalty', () => {
  it('adds (base + special) * multiplier to the all-actions total', () => {
    const data = actorData(penalty(-10, -5, 2));

    mutateAllActionsModifier(data);

    expect(data.general.modifiers.allActionsPenalties.others.final.value).toBe(-30);
    expect(data.general.modifiers.allActions.base.value).toBe(-30);
    expect(data.general.modifiers.allActions.final.value).toBe(-30);
  });

  it('keeps others after withstand-pain mitigation cancels fatigue', () => {
    const data = actorData(penalty(-10, 0, 1), { mitigation: 70, fatigue: 2 });

    mutateAllActionsModifier(data);

    expect(data.general.modifiers.allActionsPenalties.fatigue.final.value).toBe(-40);
    expect(data.general.modifiers.allActionsPenalties.others.final.value).toBe(-10);
    expect(data.general.modifiers.allActions.base.value).toBe(-10);
  });
});
