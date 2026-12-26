import { System } from '../../utils/systemMeta.js';

/**
 * Base for the settings menus that store a `{ [userRole]: boolean }` world setting and
 * edit it as one checkbox per role. Subclasses define the setting key and the texts.
 */
export default class RolePermissionsConfig extends FormApplication {
  /** @returns {string} Key of the world setting holding the role table. */
  get settingKey() {
    throw new Error('RolePermissionsConfig: settingKey not implemented');
  }

  /** @returns {string} i18n key of the hint shown above the table. */
  get hintKey() {
    return '';
  }

  getData() {
    const roleLabel = key => {
      // key: "PLAYER", "TRUSTED", "ASSISTANT", "GAMEMASTER"
      const cap = key.charAt(0) + key.slice(1).toLowerCase();
      const i18nKey = `USER.Role${cap}`;
      const localized = game.i18n.localize(i18nKey);
      return localized !== i18nKey ? localized : cap.replace(/Gm/i, 'GM');
    };

    const current = this.settings;
    return {
      title: this.options.title,
      hint: this.hintKey,
      roles: Object.entries(CONST.USER_ROLES)
        .filter(([, val]) => typeof val === 'number')
        .map(([key, val]) => ({
          key,
          val,
          label: roleLabel(key),
          checked: current[val]
        }))
    };
  }

  get settings() {
    return game.settings.get(game.animabf?.id ?? System.id, this.settingKey) || {};
  }

  async _updateObject(_event, formData) {
    const newSettings = {};
    for (const [k, v] of Object.entries(formData)) {
      newSettings[k] = v === 'true' || v === true;
    }
    await game.settings.set(game.animabf?.id ?? System.id, this.settingKey, newSettings);
  }
}
