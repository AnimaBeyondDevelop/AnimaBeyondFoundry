import { ABFSettingsKeys } from '../../utils/settingKeys.js';
import { Templates } from '../utils/constants';
import RolePermissionsConfig from './RolePermissionsConfig.js';

export default class ModifyDicePermissionsConfig extends RolePermissionsConfig {
  static get defaultOptions() {
    return mergeObject(super.defaultOptions, {
      id: 'modify-dice-formulas-permission',
      title: 'anima.permissions.modifyDiceFormulasPermission.title',
      template: Templates.Dialog.Config.RolePermissions,
      width: 400
    });
  }

  get settingKey() {
    return ABFSettingsKeys.MODIFY_DICE_FORMULAS_PERMISSION;
  }

  get hintKey() {
    return 'anima.permissions.modifyDiceFormulasPermission.hint';
  }
}
