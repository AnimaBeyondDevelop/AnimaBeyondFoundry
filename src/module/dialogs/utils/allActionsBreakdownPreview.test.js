import { describe, expect, it } from 'vitest';
import {
  penaltyFormulaFinal,
  previewAllActionsBreakdown
} from './allActionsBreakdownPreview.js';

const row = (base, special, multiplier) => ({ base, special, multiplier });

describe('penaltyFormulaFinal', () => {
  it('shows (base + special) * multiplier before the dialog is saved', () => {
    expect(penaltyFormulaFinal(0, 20, 1)).toBe(20);
    expect(penaltyFormulaFinal(-40, 0, 0)).toBe(0);
    expect(penaltyFormulaFinal(-40, 0, 1)).toBe(-40);
  });

  it('treats an empty field as 0', () => {
    expect(penaltyFormulaFinal(0, '', 1)).toBe(0);
    expect(penaltyFormulaFinal(10, 5, '')).toBe(0);
  });
});

describe('previewAllActionsBreakdown', () => {
  it('keeps the others row result when withstand-pain mitigation cancels fatigue', () => {
    const preview = previewAllActionsBreakdown({
      penalties: {
        fatigue: row(-40, 0, 1),
        pain: row(0, 0, 1),
        physicalDeficiency: row(0, 0, 1),
        supernatural: row(0, 0, 1),
        others: row(0, 20, 1)
      },
      mitigation: 70,
      bonus: { base: 0, special: 0 }
    });

    expect(preview.finals.fatigue).toBe(-40);
    expect(preview.finals.others).toBe(20);
    expect(preview.penaltiesTotal).toBe(20);
    expect(preview.actions).toBe(20);
  });
});
