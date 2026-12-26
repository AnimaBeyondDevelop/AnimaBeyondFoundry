import { describe, expect, it } from 'vitest';
import { getBestPsychicEffectKey } from './getBestPsychicEffectKey.js';

describe('getBestPsychicEffectKey', () => {
  const effects = {
    80: { value: 'weak' },
    120: { value: 'mid' },
    140: { value: 'strong' }
  };

  it('returns null for missing/empty effects', () => {
    expect(getBestPsychicEffectKey(null, 100)).toBeNull();
    expect(getBestPsychicEffectKey({}, 100)).toBeNull();
  });

  it('picks the highest threshold ≤ rolled potential', () => {
    expect(getBestPsychicEffectKey(effects, 79)).toBe('80');
    expect(getBestPsychicEffectKey(effects, 80)).toBe('80');
    expect(getBestPsychicEffectKey(effects, 119)).toBe('80');
    expect(getBestPsychicEffectKey(effects, 120)).toBe('120');
    expect(getBestPsychicEffectKey(effects, 135)).toBe('120');
    expect(getBestPsychicEffectKey(effects, 140)).toBe('140');
    expect(getBestPsychicEffectKey(effects, 200)).toBe('140');
  });

  it('does not use exact-key lookup (combat regression)', () => {
    // Exact lookup would miss 135; best-key must still resolve 120.
    expect(effects[135]).toBeUndefined();
    expect(getBestPsychicEffectKey(effects, 135)).toBe('120');
  });
});
