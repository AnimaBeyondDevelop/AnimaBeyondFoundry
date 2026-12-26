import { System } from '../../utils/systemMeta.js';
import { ABFSettingsKeys } from '../../utils/settingKeys.js';

/**
 * Pure rule: may `user` enable / disable external effects given the role table?
 * GMs always can, whatever the table says.
 *
 * @param {{ role?: number, isGM?: boolean }|null|undefined} user
 * @param {Record<string, boolean>|null|undefined} permissions `{ [role]: boolean }`
 * @returns {boolean}
 */
export function canToggleExternalEffect(user, permissions) {
  if (!user) return false;
  if (user.isGM) return true;
  return permissions?.[user.role] === true;
}

/**
 * Same rule reading the world setting for a user (default: the current one).
 * @param {User} [user]
 * @returns {boolean}
 */
export function canUserToggleExternalEffect(user = game.user) {
  let permissions = null;
  try {
    permissions = game.settings.get(
      System.id,
      ABFSettingsKeys.TOGGLE_EXTERNAL_EFFECT_PERMISSION
    );
  } catch (_err) {
    permissions = null;
  }
  return canToggleExternalEffect(user, permissions);
}

/** Warn the user that they may not enable / disable external effects. */
export function warnExternalEffectToggleDenied() {
  ui.notifications?.warn(
    game.i18n.localize('anima.permissions.toggleExternalEffect.denied')
  );
}

/** Flag set on the ActiveEffect linked to an external effect item. */
export const EXTERNAL_EFFECT_AE_FLAG = 'external';

/**
 * Whether an ActiveEffect update tries to change `disabled` on an external effect AE.
 * @param {ActiveEffect} effect
 * @param {object} changes
 * @returns {boolean}
 */
export function isExternalEffectDisableChange(effect, changes) {
  if (!effect?.getFlag?.(System.id, EXTERNAL_EFFECT_AE_FLAG)) return false;
  if (!changes || !('disabled' in changes)) return false;
  return changes.disabled !== effect.disabled;
}
