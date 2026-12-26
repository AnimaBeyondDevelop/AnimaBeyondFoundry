import { describe, expect, it } from 'vitest';
import {
  TICK_PHASE_DEFAULT,
  TickPhases,
  ensureEffectTickPhase,
  ensureGlobalTickPhase,
  isTurnPhase,
  resolveTickPhase
} from './tickPhase.js';

describe('tick phases', () => {
  it('an effect follows the global phase unless it overrides it', () => {
    expect(resolveTickPhase(TICK_PHASE_DEFAULT, TickPhases.ROUND_END)).toBe(
      TickPhases.ROUND_END
    );
    expect(resolveTickPhase(undefined, TickPhases.TURN_START)).toBe(TickPhases.TURN_START);
    expect(resolveTickPhase(TickPhases.TURN_END, TickPhases.ROUND_END)).toBe(
      TickPhases.TURN_END
    );
  });

  it('falls back to round start for invalid values', () => {
    expect(ensureGlobalTickPhase('nope')).toBe(TickPhases.ROUND_START);
    expect(ensureEffectTickPhase('nope')).toBe(TICK_PHASE_DEFAULT);
  });

  it('knows which phases belong to a single combatant', () => {
    expect(isTurnPhase(TickPhases.TURN_START)).toBe(true);
    expect(isTurnPhase(TickPhases.TURN_END)).toBe(true);
    expect(isTurnPhase(TickPhases.ROUND_START)).toBe(false);
    expect(isTurnPhase(TickPhases.ROUND_END)).toBe(false);
  });
});
