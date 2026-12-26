import { System } from '../../utils/systemMeta.js';
import { ABFSettingsKeys } from '../../utils/settingKeys.js';
import { ensureGlobalTickPhase } from './tickPhase.js';

/**
 * Whether the automatic accept/resist popup is enabled (world setting). When it is off,
 * the chat message posted on cast is the only entry point to resolve an effect.
 * @returns {boolean}
 */
export function isExternalEffectPromptEnabled() {
  try {
    return (
      game.settings.get(System.id, ABFSettingsKeys.EXTERNAL_EFFECT_PROMPT_ENABLED) !==
      false
    );
  } catch (_err) {
    return true;
  }
}

/**
 * World default for when the periodic parts of an external effect run.
 * @returns {string} One of `TickPhases`
 */
export function getGlobalExternalEffectTickPhase() {
  try {
    return ensureGlobalTickPhase(
      game.settings.get(System.id, ABFSettingsKeys.EXTERNAL_EFFECT_TICK_PHASE)
    );
  } catch (_err) {
    return ensureGlobalTickPhase(undefined);
  }
}
