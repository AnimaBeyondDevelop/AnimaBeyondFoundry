import { describe, expect, it } from 'vitest';
import { buildExternalEffectMessageData } from './externalEffectMessageData.js';
import {
  createAppliedExternalEffect,
  EffectApplicationModes,
  EffectResistModes
} from '../types/common/effectApplicationCheck.js';

const localize = key => key;

const definition = overrides => ({
  application: EffectApplicationModes.AUTOMATIC,
  resist: { mode: EffectResistModes.NONE },
  effect: {
    name: 'Stun',
    icon: 'icons/svg/aura.svg',
    changes: [{ key: 'system.x', mode: 2, value: -10 }],
    disabled: false,
    duration: {},
    transfer: false,
    flags: {}
  },
  ...overrides
});

describe('buildExternalEffectMessageData', () => {
  it('has no resist button when the effect cannot be resisted', () => {
    const data = buildExternalEffectMessageData(definition(), { localize });
    expect(data.hasResist).toBe(false);
    expect(data.resistMode).toBe(EffectResistModes.NONE);
  });

  it('lists application, resist mode, duration and the effect name', () => {
    const { rows } = buildExternalEffectMessageData(definition(), { localize });
    const labels = rows.map(r => r.label);
    expect(labels).toContain('anima.ui.resistanceCheck.application.title');
    expect(labels).toContain('anima.ui.externalEffect.resist.mode.title');
    expect(labels).toContain('anima.ui.externalEffect.duration.mode.title');
    expect(rows.find(r => r.label === 'anima.ui.externalEffect.title')?.value).toBe(
      'Stun'
    );
  });

  it('shows the resistance types and the difficulty for a resistance check', () => {
    const data = buildExternalEffectMessageData(
      definition({
        resist: {
          mode: EffectResistModes.RESISTANCE,
          types: ['magic'],
          difficultyValue: 140
        }
      }),
      { localize }
    );
    expect(data.hasResist).toBe(true);
    const difficulty = data.rows.find(
      r => r.label === 'anima.ui.resistanceCheck.difficulty.title'
    );
    expect(difficulty?.value).toBe('140');
    const mode = data.rows.find(
      r => r.label === 'anima.ui.externalEffect.resist.mode.title'
    );
    expect(mode?.value).toContain('anima.ui.resistances.magic');
  });

  it('includes trimmed chat text and hides resist when the check is not configured', () => {
    const applied = createAppliedExternalEffect();
    applied.output = '  Queda ciego.\nNo ve.  ';
    const data = buildExternalEffectMessageData(applied, { localize });
    expect(data.output).toBe('Queda ciego.\nNo ve.');
    expect(data.hasResist).toBe(false);
  });
});
