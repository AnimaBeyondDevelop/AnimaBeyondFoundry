import RolePermissionsConfig from './RolePermissionsConfig.js';
import { ABFSettingsKeys } from '../../utils/settingKeys.js';
import { Templates } from '../utils/constants.js';

/**
 * Role table deciding who may enable / disable `externalEffect` items (GMs always can).
 */
export default class ToggleExternalEffectPermissionsConfig extends RolePermissionsConfig {
  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      id: 'toggle-external-effect-permission',
      title: 'anima.permissions.toggleExternalEffect.title',
      template: Templates.Dialog.Config.RolePermissions,
      width: 400
    });
  }

  get settingKey() {
    return ABFSettingsKeys.TOGGLE_EXTERNAL_EFFECT_PERMISSION;
  }

  get hintKey() {
    return 'anima.permissions.toggleExternalEffect.hint';
  }
}
