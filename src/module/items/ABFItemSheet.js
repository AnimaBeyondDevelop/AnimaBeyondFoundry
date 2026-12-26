import { ABFItems } from './ABFItems';
import { ITEM_CONFIGURATIONS } from '../actor/utils/prepareItems/constants';
import { SpellGradeConfigDialog } from '../dialogs/SpellGradeConfigDialog.js';
import { PsychicEffectConfigDialog } from '../dialogs/PsychicEffectConfigDialog.js';
import { canUserToggleExternalEffect } from '../effects/externalEffectPermissions.js';

const ItemSheetV1 = foundry.appv1?.sheets?.ItemSheet ?? ItemSheet;
export default class ABFItemSheet extends ItemSheetV1 {
  constructor(object, options) {
    super(object, options);

    this.position.width = this.getWidthFromType();
    this.position.height = this.getHeightFromType();
  }

  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ['sheet', 'item'],
      resizable: true
    });
  }

  get template() {
    const configuration = ITEM_CONFIGURATIONS[this.item?.type];
    if (configuration && configuration.hasSheet) {
      return `systems/animabf/templates/items/${this.item.type}/${this.item.type}.hbs`;
    }

    return super.template;
  }

  getWidthFromType() {
    switch (this.item?.type) {
      case ABFItems.SPELL:
        return 700;
      case ABFItems.INVOCATION:
        return 650;
      case ABFItems.ARMOR:
        return 1000;
      case ABFItems.WEAPON:
        return 815;
      case ABFItems.SUPERNATURAL_SHIELD:
        return 720;
      case ABFItems.EXTERNAL_EFFECT:
        return 700;
      default:
        return 900;
    }
  }

  getHeightFromType() {
    switch (this.item?.type) {
      case ABFItems.SPELL:
        return 450;
      case ABFItems.INVOCATION:
        return 520;
      case ABFItems.WEAPON:
        return 300;
      case ABFItems.ARMOR:
        return 235;
      case ABFItems.AMMO:
        return 144;
      case ABFItems.PSYCHIC_POWER:
        return 540;
      case ABFItems.SUPERNATURAL_SHIELD:
        return 180;
      case ABFItems.EXTERNAL_EFFECT:
        return 640;
      default:
        return 450;
    }
  }

  async getData(options) {
    const sheet = await super.getData(options);

    await sheet.item.prepareDerivedData();

    sheet.system = sheet.item.system;
    sheet.config = CONFIG.config;

    if (this.item?.type === ABFItems.EXTERNAL_EFFECT) {
      const { ABFConfig } = await import('../ABFConfig.js');
      const { appliedEffectDialogData, ensureAppliedExternalEffect } = await import(
        '../types/common/effectApplicationCheck.js'
      );
      sheet.canToggleExternalEffect = canUserToggleExternalEffect();
      this.appliedEffect = ensureAppliedExternalEffect(this.item.system);
      Object.assign(sheet, appliedEffectDialogData(this.appliedEffect, ABFConfig));
    }

    return sheet;
  }

  activateListeners(html) {
    super.activateListeners(html);

    if (this.item?.type === ABFItems.SPELL) {
      this._activateSpellGradeContextMenu(html);
    }
    if (this.item?.type === ABFItems.PSYCHIC_POWER) {
      this._activatePsychicEffectContextMenu(html);
    }
    if (this.item?.type === ABFItems.EXTERNAL_EFFECT) {
      this._activateExternalEffectSheet(html);
    }
  }

  _activateExternalEffectSheet(html) {
    import('../dialogs/utils/appliedExternalEffectUi.js').then(
      ({ activateAppliedExternalEffectListeners, readAppliedEffectFromForm }) => {
        this.appliedEffect = this.appliedEffect ?? this.item.system;
        activateAppliedExternalEffectListeners(html, this, {
          onAppliedEffectChanged: async () => {
            await this.item.update({
              system: {
                ...this.item.system,
                ...this.appliedEffect
              }
            });
            this.render(false);
          }
        });
        this._readAppliedEffectFromForm = readAppliedEffectFromForm;
      }
    );
  }

  async _updateObject(event, formData) {
    if (this.item?.type === ABFItems.EXTERNAL_EFFECT && this._readAppliedEffectFromForm) {
      const expanded = foundry.utils.expandObject(formData);
      const applied = this._readAppliedEffectFromForm(formData, this, {
        scalable: false
      });
      // A user who may not toggle sends no checkbox (it is rendered disabled): keep the
      // stored value. Otherwise the checkbox decides (unchecked arrives as `false`).
      const storedActive = this.item.system.active !== false;
      const rawActive = formData['system.active'];
      const active =
        rawActive === undefined || !canUserToggleExternalEffect()
          ? storedActive
          : rawActive === 'on' || rawActive === true;
      expanded.system = {
        ...(expanded.system ?? {}),
        ...applied,
        active
      };
      return this.item.update(expanded);
    }
    return super._updateObject(event, formData);
  }

  _activateSpellGradeContextMenu(html) {
    const ContextMenuImpl =
      foundry.applications?.ux?.ContextMenu?.implementation ?? ContextMenu;
    const isV14 = !!foundry.applications?.ux?.ContextMenu?.implementation;
    const sheet = this;

    new ContextMenuImpl(
      html instanceof HTMLElement ? html : html[0],
      '.grade-row',
      [
        {
          name: game.i18n.localize('contextualMenu.common.options.edit'),
          icon: '<i class="fas fa-edit"></i>',
          callback: target => {
            const el = target instanceof HTMLElement ? target : target[0];
            const gradeKey = el?.dataset?.grade;
            if (!gradeKey) return;
            new SpellGradeConfigDialog(sheet.item, { gradeKey }).render(true);
          }
        }
      ],
      ...(isV14 ? [{ jQuery: false }] : [])
    );
  }

  _activatePsychicEffectContextMenu(html) {
    const ContextMenuImpl =
      foundry.applications?.ux?.ContextMenu?.implementation ?? ContextMenu;
    const isV14 = !!foundry.applications?.ux?.ContextMenu?.implementation;
    const sheet = this;

    new ContextMenuImpl(
      html instanceof HTMLElement ? html : html[0],
      '.effect-row',
      [
        {
          name: game.i18n.localize('contextualMenu.common.options.edit'),
          icon: '<i class="fas fa-edit"></i>',
          callback: target => {
            const el = target instanceof HTMLElement ? target : target[0];
            const difficultyKey = el?.dataset?.difficulty;
            if (difficultyKey == null || difficultyKey === '') return;
            new PsychicEffectConfigDialog(sheet.item, { difficultyKey }).render(true);
          }
        }
      ],
      ...(isV14 ? [{ jQuery: false }] : [])
    );
  }

  // ABFItemSheet.js

  async _render(force, options = {}) {
    if (!this.item || !this.item.type) {
      return super._render(force, options);
    }

    if (this.item.type === ABFItems.ENTITY_POWER) {
      const { EntityPowerConfigDialog } = await import(
        '../dialogs/EntityPowerConfigDialog.js'
      );
      new EntityPowerConfigDialog(this.item.actor, {
        entityPowerId: this.item.id,
        item: this.item
      }).render(true);
      return;
    }

    if (this.item.type !== ABFItems.EFFECT) {
      return super._render(force, options);
    }

    if (
      typeof this.item.toActiveEffectData !== 'function' ||
      typeof this.item.fromActiveEffect !== 'function'
    ) {
      return super._render(force, options);
    }

    const aeData = this.item.toActiveEffectData();
    if (!aeData) return super._render(force, options);

    const { parent } = this.item;
    const isOwned = parent instanceof Actor;

    // ============================
    // World Item (Items tab)
    // ============================
    if (!isOwned) {
      const [effect] = await this.item.createEmbeddedDocuments('ActiveEffect', [aeData]);
      if (!effect) return super._render(force, options);

      const syncHandler = async (doc, diff, hookOptions, userId) => {
        if (doc.id !== effect.id) return;
        if (userId !== game.user.id) return;

        // If user toggles "apply to actor", force it off
        if (doc.transfer === true) {
          await doc.update({ transfer: false });
          return; // avoid syncing the "true" state
        }

        await this.item.fromActiveEffect(doc);
        // IMPORTANT: do NOT delete the AE here (it would close the editor on "Add Change")
      };

      Hooks.on('updateActiveEffect', syncHandler);

      Hooks.once('closeActiveEffectConfig', async app => {
        if (app?.document?.id !== effect.id) return;

        Hooks.off('updateActiveEffect', syncHandler);
        await this.item.deleteEmbeddedDocuments('ActiveEffect', [effect.id]);
      });

      effect.sheet?.render(true);
      return;
    }

    // ============================
    // Owned Item (inside an Actor)
    // ============================
    const actor = parent;

    // Find the linked AE by origin
    let effect = actor.effects.find(e => e.origin === this.item.uuid) ?? null;

    // If missing, create it once
    if (!effect) {
      const [created] = await actor.createEmbeddedDocuments('ActiveEffect', [
        { ...aeData, origin: this.item.uuid }
      ]);
      effect = created ?? null;
    }

    if (!effect) return super._render(force, options);

    // Keep syncing until the AE config closes (same pattern as world items).
    // A one-shot hook missed later change key/value edits.
    const syncHandler = async (doc, _diff, _hookOptions, userId) => {
      if (doc.id !== effect.id) return;
      if (userId !== game.user.id) return;

      // If user toggles "apply to actor", force it off
      if (doc.transfer === true) {
        await doc.update({ transfer: false });
        return;
      }

      await this.item.fromActiveEffect(doc);
    };

    Hooks.on('updateActiveEffect', syncHandler);

    Hooks.once('closeActiveEffectConfig', async app => {
      if (app?.document?.id !== effect.id) return;
      Hooks.off('updateActiveEffect', syncHandler);
      const current =
        actor.effects.find(e => e.id === effect.id) ??
        actor.effects.find(e => e.origin === this.item.uuid) ??
        effect;
      if (current) await this.item.fromActiveEffect(current);
    });

    effect.sheet?.render(true);
  }
}
