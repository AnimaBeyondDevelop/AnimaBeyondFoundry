import {
  ensureResistanceCheck,
  isResistanceCheckActive,
  RESISTANCE_TYPE_ABBREVIATIONS
} from '../../types/common/resistanceCheck.js';
import {
  ensureAppliedExternalEffect,
  isAppliedExternalEffectActive,
  hasExternalEffectResistCheck,
  EffectApplicationModes,
  EffectResistModes
} from '../../types/common/effectApplicationCheck.js';

/**
 * Normalize attack-side effect / resistance payload for combat dialogs.
 * Prefers structured `appliedEffect`, then legacy `resistanceEffect` /
 * `resistance`, then free-text description parsing.
 *
 * @param {object|string|undefined|null} gradeDataOrEffect
 * @returns {{
 *   value: number,
 *   type: string|undefined,
 *   types: string[],
 *   selection: string,
 *   application: string,
 *   allowComposure: boolean,
 *   check: boolean,
 *   appliedEffect: object|null
 * }}
 */
export const resistanceEffectCheck = gradeDataOrEffect => {
  if (gradeDataOrEffect && typeof gradeDataOrEffect === 'object') {
    const appliedRaw =
      gradeDataOrEffect.appliedEffect ??
      (gradeDataOrEffect.resist ? gradeDataOrEffect : null);

    if (appliedRaw) {
      const applied = ensureAppliedExternalEffect(appliedRaw, {
        scalable: !!(appliedRaw?.resist?.scale)
      });
      const active = isAppliedExternalEffectActive(applied);
      const types =
        applied.resist.mode === EffectResistModes.RESISTANCE
          ? [...applied.resist.types]
          : [];
      return {
        value: applied.resist.difficultyValue ?? 0,
        type: types[0],
        types,
        selection: applied.resist.selection,
        application: applied.application,
        allowComposure: applied.resist.allowComposure,
        check: hasExternalEffectResistCheck(applied),
        applyWithoutResist:
          applied.resist.mode === EffectResistModes.NONE && active,
        appliedEffect: applied
      };
    }

    const resistanceRaw =
      gradeDataOrEffect.resistanceEffect ?? gradeDataOrEffect.resistance ?? null;

    if (resistanceRaw && typeof resistanceRaw === 'object') {
      const ensured = ensureResistanceCheck(resistanceRaw, {
        scalable: !!resistanceRaw.scale
      });
      return {
        value: ensured.value,
        type: ensured.types[0],
        types: [...ensured.types],
        selection: ensured.selection,
        application: ensured.application,
        allowComposure: ensured.allowComposure,
        check: isResistanceCheckActive(ensured),
        applyWithoutResist: false,
        appliedEffect: null
      };
    }

    if (typeof gradeDataOrEffect.description?.value === 'string') {
      return parseFreeTextResistance(gradeDataOrEffect.description.value);
    }
  }

  if (typeof gradeDataOrEffect === 'string') {
    return parseFreeTextResistance(gradeDataOrEffect);
  }

  return inactiveResistance();
};

/**
 * @returns {ReturnType<typeof resistanceEffectCheck>}
 */
function inactiveResistance() {
  return {
    value: 0,
    type: undefined,
    types: [],
    selection: 'highest',
    application: EffectApplicationModes.ON_HIT,
    allowComposure: false,
    check: false,
    applyWithoutResist: false,
    appliedEffect: null
  };
}

/**
 * @param {string} effect
 * @returns {ReturnType<typeof resistanceEffectCheck>}
 */
function parseFreeTextResistance(effect) {
  const resistanceEffect = inactiveResistance();
  if (!effect || typeof effect !== 'string') return resistanceEffect;

  for (const [type, abbr] of Object.entries(RESISTANCE_TYPE_ABBREVIATIONS)) {
    const regExp = new RegExp(`(\\d+\\s*${abbr})|(${abbr}\\s*\\d+)`, 'i');
    if (effect.match(regExp)) {
      resistanceEffect.check = true;
      resistanceEffect.type = type;
      resistanceEffect.types = [type];
      resistanceEffect.value =
        parseInt(effect.match(regExp)[0].match(/\d+/)[0], 10) ?? 0;
      break;
    }
  }

  return resistanceEffect;
}
