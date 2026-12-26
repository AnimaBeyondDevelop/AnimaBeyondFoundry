import {
  EffectDifficultySources,
  EffectDurationModes,
  EffectResistModes,
  hasExternalEffectResistCheck,
  resolveResistDifficultyValue
} from '../types/common/effectApplicationCheck.js';
import {
  hasOutputText,
  inspectAppliedEffectDefinition
} from './buildAttackEffectPayload.js';
import { formatScalableStatBreakdown } from '../types/mystic/entityPowerScale.js';
import {
  RESISTANCE_TYPE_ABBREVIATIONS,
  ResistanceSelectionModes
} from '../types/common/resistanceCheck.js';

/**
 * @typedef {object} ExternalEffectMessageRow
 * @property {string} label
 * @property {string} value
 */

/**
 * Pure builder of the rows shown in the effect chat message (owner and GM only).
 * `localize` is injected so it can run without Foundry.
 *
 * @param {object} definition `appliedEffect` definition
 * @param {{ margin?: number, localize: (key: string) => string }} params
 * @returns {{ hasResist: boolean, resistMode: string, output: string, rows: ExternalEffectMessageRow[] }}
 */
export function buildExternalEffectMessageData(definition, { margin = 0, localize }) {
  const { applied } = inspectAppliedEffectDefinition(definition);
  const { resist } = applied;

  /** @type {ExternalEffectMessageRow[]} */
  const rows = [];

  rows.push({
    label: localize('anima.ui.resistanceCheck.application.title'),
    value: localize(`anima.ui.resistanceCheck.application.${applied.application}.title`)
  });

  if (resist.mode === EffectResistModes.RESISTANCE) {
    const typeLabels = resist.types
      .map(key => {
        const abbr = RESISTANCE_TYPE_ABBREVIATIONS[key];
        const name = localize(`anima.ui.resistances.${key}`);
        return abbr ? `${name} (${abbr})` : name;
      })
      .join(' / ');
    const selection =
      resist.types.length > 1
        ? ` (${localize(
            resist.selection === ResistanceSelectionModes.LOWEST
              ? 'anima.ui.resistanceCheck.selection.lowest.title'
              : 'anima.ui.resistanceCheck.selection.highest.title'
          )})`
        : '';
    rows.push({
      label: localize('anima.ui.externalEffect.resist.mode.title'),
      value: `${localize(
        'anima.ui.externalEffect.resist.mode.resistance.title'
      )}: ${typeLabels}${selection}`
    });
    rows.push({
      label: localize('anima.ui.resistanceCheck.difficulty.title'),
      value: formatDifficulty(resist, margin)
    });
  } else if (resist.mode === EffectResistModes.CHARACTERISTIC) {
    const chars = resist.defenderCharacteristics
      .map(key => localize(`anima.ui.characteristics.${key}`))
      .join(' / ');
    rows.push({
      label: localize('anima.ui.externalEffect.resist.mode.title'),
      value: `${localize('anima.ui.externalEffect.resist.mode.characteristic.title')}${
        chars ? `: ${chars}` : ''
      }`
    });
    if (resist.difficultySource === EffectDifficultySources.FIXED) {
      rows.push({
        label: localize('anima.ui.resistanceCheck.difficulty.title'),
        value: formatDifficulty(resist, margin)
      });
    }
  } else {
    rows.push({
      label: localize('anima.ui.externalEffect.resist.mode.title'),
      value: localize('anima.ui.externalEffect.resist.mode.none.title')
    });
  }

  const durationKey = `anima.ui.externalEffect.duration.mode.${applied.duration.mode}.title`;
  rows.push({
    label: localize('anima.ui.externalEffect.duration.mode.title'),
    value:
      applied.duration.mode === EffectDurationModes.FIXED
        ? `${applied.duration.rounds} ${localize(
            'anima.ui.externalEffect.duration.rounds.title'
          )}`
        : localize(durationKey)
  });

  const effectNames = applied.effects
    .map(entry => entry?.effect?.name)
    .filter(Boolean)
    .join(', ');
  if (effectNames) {
    rows.push({ label: localize('anima.ui.externalEffect.title'), value: effectNames });
  }

  return {
    hasResist: hasExternalEffectResistCheck(applied),
    resistMode: resist.mode,
    output: hasOutputText(applied) ? applied.output.trim() : '',
    rows
  };
}

/**
 * @param {{ difficultyValue: number, scale?: object }} resist
 * @param {number} margin
 * @returns {string}
 */
function formatDifficulty(resist, margin) {
  if (resist.scale) {
    return formatScalableStatBreakdown(
      { value: resist.difficultyValue, scale: resist.scale },
      margin
    );
  }
  return String(resolveResistDifficultyValue(resist, margin));
}
