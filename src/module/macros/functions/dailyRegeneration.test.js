import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  computeDailyRegeneration,
  getDailyRegenerationTargets,
  normalizeRegenDays,
  regenerationAmountForOneDay
} from './dailyRegeneration.js';

describe('normalizeRegenDays', () => {
  it('defaults invalid values to 1 and floors positives', () => {
    expect(normalizeRegenDays(undefined)).toBe(1);
    expect(normalizeRegenDays(0)).toBe(1);
    expect(normalizeRegenDays(-2)).toBe(1);
    expect(normalizeRegenDays(3.9)).toBe(3);
  });
});

describe('regenerationAmountForOneDay', () => {
  it('converts day/hour/minute/assault periods', () => {
    expect(regenerationAmountForOneDay({ value: 20, period: 'd' })).toBe(20);
    expect(regenerationAmountForOneDay({ value: 2, period: 'h' })).toBe(48);
    expect(regenerationAmountForOneDay({ value: 1, period: 'm' })).toBe(1440);
    expect(regenerationAmountForOneDay({ value: 1, period: 'a' })).toBe(28800);
  });
});

describe('computeDailyRegeneration', () => {
  const baseSystem = {
    characteristics: {
      secondaries: {
        lifePoints: { value: 40, max: 100 },
        fatigue: { value: 2, max: 8 },
        regeneration: {
          resting: { value: 20, period: 'd' },
          normal: { value: 10, period: 'd' }
        }
      }
    },
    mystic: {
      zeon: { value: 100, max: 400 },
      zeonRegeneration: { final: { value: 50 } }
    },
    domine: {
      kiAccumulation: { generic: { value: 10, max: 80 } }
    },
    psychic: {
      psychicPoints: { value: 2, max: 20 }
    }
  };

  it('applies resting life and fatigue recovery', () => {
    const { updates, resources } = computeDailyRegeneration(baseSystem, {
      resting: true
    });

    expect(updates['system.characteristics.secondaries.lifePoints.value']).toBe(60);
    expect(updates['system.characteristics.secondaries.fatigue.value']).toBe(8);
    expect(updates['system.mystic.zeon.value']).toBe(150);
    expect(updates['system.domine.kiAccumulation.generic.value']).toBe(80);
    expect(updates['system.psychic.psychicPoints.value']).toBe(20);
    expect(resources.find(r => r.resource === 'ki')?.gained).toBe(70);
  });

  it('uses normal life regen and no fatigue when not resting', () => {
    const system = structuredClone(baseSystem);
    system.domine.kiAccumulation.generic = { value: 10, max: 1000 };

    const { updates, resources } = computeDailyRegeneration(system, {
      resting: false
    });

    expect(updates['system.characteristics.secondaries.lifePoints.value']).toBe(50);
    expect(updates['system.characteristics.secondaries.fatigue.value']).toBeUndefined();
    expect(resources.find(r => r.resource === 'fatigue')?.gained).toBe(0);
    // 6 characteristics × 24h
    expect(resources.find(r => r.resource === 'ki')?.gained).toBe(144);
    expect(updates['system.domine.kiAccumulation.generic.value']).toBe(154);
  });

  it('honors skip flags', () => {
    const { updates, resources } = computeDailyRegeneration(baseSystem, {
      resting: true,
      skip: { life: true, zeon: true }
    });

    expect(updates['system.characteristics.secondaries.lifePoints.value']).toBeUndefined();
    expect(updates['system.mystic.zeon.value']).toBeUndefined();
    expect(resources.find(r => r.resource === 'life')?.skipped).toBe(true);
    expect(resources.find(r => r.resource === 'zeon')?.skipped).toBe(true);
    expect(updates['system.characteristics.secondaries.fatigue.value']).toBe(8);
  });

  it('multiplies gains by days', () => {
    const system = structuredClone(baseSystem);
    system.characteristics.secondaries.lifePoints = { value: 10, max: 200 };
    system.mystic.zeon = { value: 100, max: 400 };

    const { updates } = computeDailyRegeneration(system, {
      resting: true,
      days: 3,
      skip: { fatigue: true, ki: true, psychicPoints: true }
    });

    expect(updates['system.characteristics.secondaries.lifePoints.value']).toBe(70);
    expect(updates['system.mystic.zeon.value']).toBe(250);
  });
});

describe('getDailyRegenerationTargets', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('falls back to owned actors for non-GM without selection', () => {
    const owned = { id: 'a1', isOwner: true };
    const other = { id: 'a2', isOwner: false };
    vi.stubGlobal('canvas', { tokens: { controlled: [] } });
    vi.stubGlobal('game', {
      user: { isGM: false },
      actors: { filter: pred => [owned, other].filter(pred) }
    });
    vi.stubGlobal('ui', { windows: {} });

    expect(getDailyRegenerationTargets()).toEqual([owned]);
  });
});
