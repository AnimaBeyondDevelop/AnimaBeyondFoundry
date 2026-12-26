import ModifyDicePermissionsConfig from '../module/dialogs/ModifyDicePermissionsConfig';
import ToggleExternalEffectPermissionsConfig from '../module/dialogs/ToggleExternalEffectPermissionsConfig';
import { TickPhases } from '../module/effects/tickPhase.js';
export { ABFSettingsKeys } from './settingKeys.js';
import { ABFSettingsKeys } from './settingKeys.js';

export const registerSettings = systemId => {
  game.settings.register(systemId, ABFSettingsKeys.AUTO_ACCEPT_COMBAT_REQUESTS, {
    name: 'anima.ui.systemSettings.autoAcceptCombatRequests.title',
    hint: 'anima.ui.systemSettings.autoAcceptCombatRequests.hint.title',
    scope: 'world',
    config: true,
    default: true,
    type: Boolean
  });

  game.settings.register(systemId, ABFSettingsKeys.ROUND_DAMAGE_IN_MULTIPLES_OF_5, {
    name: 'anima.ui.systemSettings.roundDamageInMultiplesOf5.title',
    hint: 'anima.ui.systemSettings.roundDamageInMultiplesOf5.hint.title',
    scope: 'world',
    config: true,
    default: false,
    type: Boolean
  });

  game.settings.register(
    systemId,
    ABFSettingsKeys.SEND_ROLL_MESSAGES_ON_COMBAT_BY_DEFAULT,
    {
      name: 'anima.ui.systemSettings.sendRollMessagesOnCombatByDefault.title',
      hint: 'anima.ui.systemSettings.sendRollMessagesOnCombatByDefault.hint.title',
      scope: 'world',
      config: true,
      default: true,
      type: Boolean
    }
  );

  game.settings.register(systemId, ABFSettingsKeys.USE_DAMAGE_TABLE, {
    name: 'anima.ui.systemSettings.useCombatTable.title',
    hint: 'anima.ui.systemSettings.useCombatTable.hint.title',
    scope: 'world',
    config: true,
    default: false,
    type: Boolean
  });

  game.settings.register(systemId, ABFSettingsKeys.AUTOMATE_COMBAT_DISTANCE, {
    name: 'anima.ui.systemSettings.useDistanceAutomation.title',
    hint: 'anima.ui.systemSettings.useDistanceAutomation.hint.title',
    scope: 'world',
    config: true,
    default: false,
    type: Boolean
  });

  game.settings.register(systemId, ABFSettingsKeys.MACRO_PREFIX_ATTACK, {
    name: 'anima.ui.systemSettings.prefixAttackMacro.title',
    hint: 'anima.ui.systemSettings.prefixAttackMacro.hint.title',
    scope: 'world',
    config: true,
    default: '',
    type: String
  });

  game.settings.register(systemId, ABFSettingsKeys.MACRO_ATTACK_DEFAULT, {
    name: 'anima.ui.systemSettings.defaultAttackMacro.title',
    hint: 'anima.ui.systemSettings.defaultAttackMacro.hint.title',
    scope: 'world',
    config: true,
    default: 'Default Attack Macro',
    type: String
  });

  game.settings.register(systemId, ABFSettingsKeys.MACRO_PROJECTILE_DEFAULT, {
    name: 'anima.ui.systemSettings.defaultProjectileMacro.title',
    hint: 'anima.ui.systemSettings.defaultProjectileMacro.hint.title',
    scope: 'world',
    config: true,
    default: 'Atk Projectil Flecha',
    type: String
  });

  game.settings.register(systemId, ABFSettingsKeys.MACRO_SHIELD_DEFAULT, {
    name: 'anima.ui.systemSettings.defaultShieldMacro.title',
    hint: 'anima.ui.systemSettings.defaultShieldMacro.hint.title',
    scope: 'world',
    config: true,
    default: 'Default Shield Macro',
    type: String
  });

  game.settings.register(systemId, ABFSettingsKeys.MACRO_MISS_ATTACK_VALUE, {
    name: 'anima.ui.systemSettings.missValueAttackMacro.title',
    hint: 'anima.ui.systemSettings.missValueAttackMacro.hint.title',
    scope: 'world',
    config: true,
    default: 80,
    type: Number
  });

  game.settings.register(systemId, ABFSettingsKeys.DEVELOP_MODE, {
    name: 'Develop mode',
    hint: 'Activate certain access to information. Only for developers',
    scope: 'world',
    config: true,
    default: false,
    type: Boolean
  });

  game.settings.register(systemId, ABFSettingsKeys.NOTIFY_ON_MISSING_EXCEL_MATCH, {
    name: 'anima.ui.systemSettings.notifyOnMissingExcelMatch.title',
    hint: 'anima.ui.systemSettings.notifyOnMissingExcelMatch.hint.title',
    scope: 'world',
    config: true,
    default: true,
    type: Boolean
  });

  game.settings.register(
    systemId,
    ABFSettingsKeys.WITHSTAND_PAIN_IGNORES_FATIGUE_AND_PAIN,
    {
      name: 'anima.ui.systemSettings.withstandPainIgnoresFatigueAndPain.title',
      hint: 'anima.ui.systemSettings.withstandPainIgnoresFatigueAndPain.hint.title',
      scope: 'world',
      config: true,
      default: true,
      type: Boolean
    }
  );

  // This is for migration purposes, it stores the last migration version runned for the world.
  game.settings.register(systemId, ABFSettingsKeys.APPLIED_MIGRATIONS, {
    name: 'Applied Migration Versions',
    scope: 'world',
    config: false,
    type: Object,
    default: {}
  });

  game.settings.register(systemId, ABFSettingsKeys.WORLD_CREATION_SYSTEM_VERSION, {
    name: 'World Creation System Version',
    scope: 'world',
    config: false,
    type: String,
    default: null
  });

  game.settings.register(systemId, ABFSettingsKeys.MODIFY_DICE_FORMULAS_PERMISSION, {
    name: 'modifyDiceFormulasPermission',
    scope: 'world',
    config: false,
    type: Object,
    default: {
      [CONST.USER_ROLES.PLAYER]: false,
      [CONST.USER_ROLES.TRUSTED]: true,
      [CONST.USER_ROLES.ASSISTANT]: true,
      [CONST.USER_ROLES.GAMEMASTER]: true
    }
  });

  game.settings.registerMenu(systemId, 'modifyDiceFormulasPermissionMenu', {
    name: 'anima.permissions.modifyDiceFormulasPermission.title',
    label: 'anima.permissions.modifyDiceFormulasPermission.title',
    hint: 'anima.permissions.modifyDiceFormulasPermission.hint',
    icon: 'fas fa-dice',
    type: ModifyDicePermissionsConfig,
    restricted: true
  });

  game.settings.register(systemId, ABFSettingsKeys.TOGGLE_EXTERNAL_EFFECT_PERMISSION, {
    name: 'toggleExternalEffectPermission',
    scope: 'world',
    config: false,
    type: Object,
    default: {
      [CONST.USER_ROLES.PLAYER]: false,
      [CONST.USER_ROLES.TRUSTED]: false,
      [CONST.USER_ROLES.ASSISTANT]: true,
      [CONST.USER_ROLES.GAMEMASTER]: true
    }
  });

  game.settings.registerMenu(systemId, 'toggleExternalEffectPermissionMenu', {
    name: 'anima.permissions.toggleExternalEffect.title',
    label: 'anima.permissions.toggleExternalEffect.title',
    hint: 'anima.permissions.toggleExternalEffect.hint',
    icon: 'fas fa-toggle-on',
    type: ToggleExternalEffectPermissionsConfig,
    restricted: true
  });

  game.settings.register(systemId, ABFSettingsKeys.EXTERNAL_EFFECT_PROMPT_ENABLED, {
    name: 'anima.ui.systemSettings.externalEffectPrompt.title',
    hint: 'anima.ui.systemSettings.externalEffectPrompt.hint.title',
    scope: 'world',
    config: true,
    default: true,
    type: Boolean
  });

  game.settings.register(systemId, ABFSettingsKeys.EXTERNAL_EFFECT_TICK_PHASE, {
    name: 'anima.ui.systemSettings.externalEffectTickPhase.title',
    hint: 'anima.ui.systemSettings.externalEffectTickPhase.hint.title',
    scope: 'world',
    config: true,
    default: TickPhases.ROUND_START,
    type: String,
    choices: {
      [TickPhases.ROUND_START]: 'anima.ui.externalEffect.tickPhase.roundStart',
      [TickPhases.TURN_START]: 'anima.ui.externalEffect.tickPhase.turnStart',
      [TickPhases.TURN_END]: 'anima.ui.externalEffect.tickPhase.turnEnd',
      [TickPhases.ROUND_END]: 'anima.ui.externalEffect.tickPhase.roundEnd'
    }
  });
};
