import { openModDialog } from '../utils/dialogs/openSimpleInputDialog';
import ABFFoundryRoll from '../rolls/ABFFoundryRoll';
import { splitAsActorAndItemChanges } from './utils/splitAsActorAndItemChanges';
import { unflat } from './utils/unflat';
import { ALL_ITEM_CONFIGURATIONS } from './utils/prepareItems/constants';
import { INITIAL_EFFECT_DATA } from '../types/effects/EffectItemConfig';
import { getFieldValueFromPath } from './utils/prepareItems/util/getFieldValueFromPath';
import { getUpdateObjectFromPath } from './utils/prepareItems/util/getUpdateObjectFromPath';
import { ABFItems } from '../items/ABFItems';
import { ABFDialogs } from '../dialogs/ABFDialogs';
import { Logger } from '../../utils';
import { ABFSettingsKeys } from '../../utils/registerSettings';
import { createClickHandlers } from './utils/createClickHandlers';
import { openAllActionsBreakdown } from './utils/buttonCallbacks/openAllActionsBreakdown.js';
import { getWithstandPainMitigation } from './utils/prepareActor/calculations/actor/modifiers/calculations/withstandPainMitigation.js';
import { TypeEditorRegistry } from './types/TypeEditorRegistry.js';
import {
  isTypedNodeDeletable,
  resolveTypedNodeDeletableConfig
} from './types/typedNodeSheetMenuConfig.js';
import { canUserModifyCustomAttributeAtPath } from './utils/customAttributeLock.js';
import {
  canUserToggleExternalEffect,
  warnExternalEffectToggleDenied
} from '../effects/externalEffectPermissions.js';
import { findEffectLinkedToItem } from './utils/findEffectLinkedToItem.js';
import { ensureLinkedEffectForItem } from './utils/ensureLinkedEffectForItem.js';
import { activateItemReorder } from './utils/activateItemReorder.js';
import { ITEM_REORDER_MIME } from './utils/reorderEmbeddedItems.js';
import { ensureGeneralSettingsDefaults } from './utils/ensureGeneralSettingsDefaults.js';
import { augmentActorChangesWithMassMemberCount } from './utils/syncMassMemberCount.js';
import { augmentActorChangesWithMassAttackBonus } from './utils/syncMassAttackBonus.js';
import {
  bringChildAppsToTop,
  closeTrackedChildApps,
  renderChildAppAboveParent
} from './utils/childAppStacking.js';
import {
  attachCopyPathMenu,
  copyPathMenuItem,
  resolveCopyPath
} from './utils/copyDataPath.js';

/** @typedef {import('./constants').TActorData} TData */
/** @typedef {typeof FormApplication<FormApplicationOptions, TData, TData>} TFormApplication */
const ActorSheetV1 = foundry.appv1?.sheets?.ActorSheet ?? ActorSheet;
export default class ABFActorSheet extends ActorSheetV1 {
  i18n;

  constructor(actor, options) {
    super(actor, options);

    this.i18n = game.i18n;

    this.position.width = this.getWidthDependingFromContent();
  }

  static get defaultOptions() {
    return {
      ...super.defaultOptions,
      ...{
        classes: [game.animabf.id, 'sheet', 'actor'],
        template: 'systems/animabf/templates/actor/actor-sheet.hbs',
        width: 1100,
        height: 850,
        submitOnChange: false,
        viewPermission: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER,
        tabs: [
          {
            navSelector: '.sheet-tabs',
            contentSelector: '.sheet-body',
            initial: 'main'
          },
          {
            navSelector: '.mystic-tabs',
            contentSelector: '.mystic-body',
            initial: 'mystic-main'
          },
          {
            navSelector: '.general-tabs',
            contentSelector: '.general-body',
            initial: 'general-first'
          },
          {
            navSelector: '.psychic-tabs',
            contentSelector: '.psychic-body',
            initial: 'psychic-main'
          }
        ]
      }
    };
  }

  get template() {
    return 'systems/animabf/templates/actor/actor-sheet.hbs';
  }

  async close(options = {}) {
    this._isClosing = true;

    try {
      await this._flushPendingSheetUpdatesImmediately();
      await closeTrackedChildApps(this);

      // Capture image before close; persist it after close to avoid re-render race.
      const nextImg = this._getEditedActorImage();

      await super.close({
        ...options,
        // Avoid submitting the whole form on close: it can persist derived/AE-applied values.
        submit: options.submit ?? false
      });

      await this._persistActorImageIfChanged(nextImg);

      this.position.width = this.getWidthDependingFromContent();
    } finally {
      this._isClosing = false;
    }
  }

  /**
   * Keep tracked child windows (breakdown, type editors, item sheets) above this sheet.
   * @override
   */
  bringToTop() {
    const result = super.bringToTop();
    bringChildAppsToTop(this);
    return result;
  }

  _getEditedActorImage() {
    const imgEl = this.element?.find?.("[data-edit='img']")?.[0];
    return imgEl?.getAttribute?.('src')?.trim?.() ?? '';
  }

  async _persistActorImageIfChanged(nextImg = '') {
    if (!this.options.editable) return false;

    if (!nextImg || nextImg === this.actor.img) return false;

    await this.actor.update({ img: nextImg });
    await this._refreshActorDirectoryImage(nextImg);
    return true;
  }

  async _refreshActorDirectoryImage(nextImg) {
    const actorDirectory = ui.actors ?? ui.sidebar?.tabs?.actors ?? null;

    actorDirectory?.render?.(true);

    const selectors = [
      `[data-entry-id="${this.actor.id}"] img`,
      `[data-document-id="${this.actor.id}"] img`
    ];

    for (const selector of selectors) {
      actorDirectory?.element?.find?.(selector)?.attr?.('src', nextImg);
    }
  }

  getWidthDependingFromContent() {
    if (this.actor.items.filter(i => i.type === ABFItems.SPELL).length > 0) {
      return 1300;
    }

    return 1100;
  }

  async _render(force, options = {}) {
    if (this._isClosing) return;

    // If user permission is exactly LIMITED, then display image popout and quit; else do normal render
    if (force && this.actor.testUserPermission(game.user, 'LIMITED', { exact: true })) {
      this.displayActorImagePopout();
      return;
    }
    return super._render(force, options);
  }

  displayActorImagePopout() {
    const imagePopout = new ImagePopout(this.actor.img, {
      title: this.actor.name,
      uuid: this.actor.uuid
    });
    imagePopout.render(true);
  }

  async getData(options) {
    const sheet = await super.getData(options);

    const { actor } = this; // use the real Document, not sheet.actor

    if (actor?.type === 'character') {
      await actor.prepareDerivedData();
      ensureGeneralSettingsDefaults(actor.system);
      sheet.system = foundry.utils.deepClone(actor.system);
    }

    sheet.config = CONFIG.config;
    sheet.isGM = !!game.user?.isGM;

    const permissions = game.settings.get(
      game.animabf.id,
      ABFSettingsKeys.MODIFY_DICE_FORMULAS_PERMISSION
    );
    sheet.canModifyDice = permissions?.[game.user.role] === true;
    sheet.canToggleExternalEffect = canUserToggleExternalEffect();

    // Use embedded item collection directly
    sheet.effects = actor.items
      .filter(i => i && i.type === ABFItems.EFFECT)
      .sort((a, b) => a.sort - b.sort);

    sheet.externalEffects = actor.items
      .filter(i => i && i.type === ABFItems.EXTERNAL_EFFECT)
      .sort((a, b) => a.sort - b.sort);

    return sheet;
  }

  activateListeners(html) {
    super.activateListeners(html);

    this._activateCopyPathMenu(html);

    if (!this.options.editable) return;

    this._preventEnterFromActivatingButtons(html);
    this._activateTypedNodeContextMenu(html);
    this._activateAllActionsBreakdownContextMenu(html);

    this._setupDebouncedSheetUpdates(html);

    this._activateRollables(html);
    this._activateContractibleButtons(html);
    this._activateItemsDragAndContextMenus(html);
    activateItemReorder(this, html);
    this._activateDataOnClickHandlers(html);
    this._activateEffectControls(html);
  }

  /**
   * Inside a form, Enter in an input activates the first submit button.
   * Buttons without type="button" default to submit, so Enter can fire
   * attack/cast handlers. Prevent that while still committing the input value.
   */
  _preventEnterFromActivatingButtons(html) {
    html.on('keydown', 'input', ev => {
      if (ev.key !== 'Enter') return;
      // Leave checkboxes/radios alone; Enter is not their primary commit path.
      if (ev.currentTarget.type === 'checkbox' || ev.currentTarget.type === 'radio')
        return;

      ev.preventDefault();
      ev.currentTarget.blur();
    });
  }

  _copyPathContext() {
    return {
      root: this.actor,
      signal: 'class',
      getEmbedded: id => this.actor.items?.get?.(id) ?? null,
      internalConfigs: Object.values(ALL_ITEM_CONFIGURATIONS)
    };
  }

  _copyPathMenuItem() {
    return copyPathMenuItem(target => resolveCopyPath(target, this._copyPathContext()));
  }

  /**
   * Copy path stays available when the sheet is not editable. Row menus that
   * already exist own their right-click; everything else gets a one-entry menu.
   * @param {JQuery|HTMLElement} html
   */
  _activateCopyPathMenu(html) {
    const itemRows = Object.values(ALL_ITEM_CONFIGURATIONS)
      .map(item => item.selectors?.rowSelector)
      .filter(Boolean);
    const ownedSelectors = this.options.editable
      ? ['.base-type-row', '.modifiers .all-actions', ...itemRows]
      : itemRows;

    attachCopyPathMenu(html, {
      ownedSelectors,
      resolve: target => resolveCopyPath(target, this._copyPathContext())
    });
  }

  _activateTypedNodeContextMenu(html) {
    const ContextMenuImpl =
      foundry.applications?.ux?.ContextMenu?.implementation ?? ContextMenu;
    const isV14 = !!foundry.applications?.ux?.ContextMenu?.implementation;
    const sheet = this;

    new ContextMenuImpl(
      html instanceof HTMLElement ? html : html[0],
      '.base-type-row',
      [
        {
          name: game.i18n.localize('contextualMenu.common.options.edit') ?? 'Edit…',
          icon: '<i class="fas fa-edit"></i>',
          callback: target =>
            sheet._openBaseTypeEditor(target instanceof HTMLElement ? target : target[0])
        },
        sheet._copyPathMenuItem(),
        {
          name: game.i18n.localize('contextualMenu.common.options.delete') ?? 'Delete',
          icon: '<i class="fas fa-trash"></i>',
          condition: target => {
            const el = target instanceof HTMLElement ? target : target[0];
            const path = el?.dataset?.path;
            if (!path) return false;
            return isTypedNodeDeletable(sheet.actor, path);
          },
          callback: target => {
            const el = target instanceof HTMLElement ? target : target[0];
            const path = el?.dataset?.path;
            if (!path) return;

            const typedNode = sheet.actor.typedNodes?.get(path) ?? null;
            const cfg = resolveTypedNodeDeletableConfig(path, typedNode);
            cfg?.onDelete(sheet, el);
          }
        }
      ],
      ...(isV14 ? [{ jQuery: false }] : [])
    );
  }

  /**
   * Context menu to open the all-actions breakdown.
   * @param {JQuery|HTMLElement} html
   */
  _activateAllActionsBreakdownContextMenu(html) {
    const ContextMenuImpl =
      foundry.applications?.ux?.ContextMenu?.implementation ?? ContextMenu;
    const isV14 = !!foundry.applications?.ux?.ContextMenu?.implementation;
    const sheet = this;

    new ContextMenuImpl(
      html instanceof HTMLElement ? html : html[0],
      '.modifiers .all-actions',
      [
        {
          name:
            game.i18n.localize(
              'anima.ui.general.modifiers.allActions.breakdown.open.title'
            ) ?? 'Open breakdown',
          icon: '<i class="fas fa-list"></i>',
          callback: () => openAllActionsBreakdown(sheet)
        },
        sheet._copyPathMenuItem()
      ],
      ...(isV14 ? [{ jQuery: false }] : [])
    );
  }

  async _flushPendingSheetUpdatesImmediately() {
    const flat = this._pendingUpdate;

    this._flushPendingUpdate?.cancel?.();
    this._pendingUpdate = {};

    await this._applyFlatChanges(flat);
  }

  async _applyFlatChanges(flat) {
    if (!flat || Object.keys(flat).length === 0) return;

    const [actorChanges, itemChanges] = splitAsActorAndItemChanges(flat);

    await this.updateItems(itemChanges);

    if (actorChanges && Object.keys(actorChanges).length > 0) {
      await this.actor.update(
        augmentActorChangesWithMassAttackBonus(
          augmentActorChangesWithMassMemberCount(actorChanges, this.actor),
          this.actor
        )
      );
    }
  }

  _setupDebouncedSheetUpdates(html) {
    this._pendingUpdate = {};

    // Build debounce once
    this._flushPendingUpdate =
      this._flushPendingUpdate ??
      foundry.utils.debounce(async () => {
        const flat = this._pendingUpdate;
        this._pendingUpdate = {};

        await this._applyFlatChanges(flat);
      }, 150);

    // IMPORTANT: remove previous handlers for this sheet instance
    html.off('change.animabf');

    html.on('change.animabf', 'input, select, textarea', ev => {
      const el = ev.currentTarget;
      if (!el?.name) return;

      let value = el.type === 'checkbox' ? el.checked : el.value;

      const dtype = el.dataset?.dtype;
      if (dtype === 'Number' || el.type === 'number') {
        const n = Number(value);
        value = Number.isFinite(n) ? n : 0;
      } else if (dtype === 'Boolean') {
        value = value === 'true' || value === true;
      }

      this._pendingUpdate[el.name] = value;
      this._flushPendingUpdate();
    });
  }

  _activateRollables(html) {
    html.find('.rollable').click(e => this._onRoll(e));
  }

  _activateContractibleButtons(html) {
    html.find('.contractible-button').click(e => {
      e.preventDefault();
      e.stopPropagation();

      const { contractibleItemId, contractedByDefault } = e.currentTarget.dataset;
      if (!contractibleItemId) return;

      const { ui } = this.actor.system;
      const stored = ui.contractibleItems?.[contractibleItemId];
      const currentlyContracted =
        stored === undefined ? contractedByDefault === 'true' : !!stored;

      ui.contractibleItems = {
        ...ui.contractibleItems,
        [contractibleItemId]: !currentlyContracted
      };

      this.actor.update({ system: { ui } });
    });
  }

  _activateItemsDragAndContextMenus(html) {
    const handler = ev => {
      if (ev.target?.closest?.('.item-drag-handle')) return;
      // Must stay synchronous: HTML5 dragstart requires setData in the same tick.
      this._onDragStart(ev);
    };

    // Fresh registry each activate — used to close sibling menus on open
    // when stopPropagation would otherwise leave another menu visible.
    this._commonContextMenus = [];

    for (const item of Object.values(ALL_ITEM_CONFIGURATIONS)) {
      this.buildCommonContextualMenu(item);

      html.find(item.selectors.rowSelector).each((_, row) => {
        row.setAttribute('draggable', 'true');
        row.addEventListener('dragstart', handler, false);
      });

      html.find(`[data-on-click="${item.selectors.addItemButtonSelector}"]`).click(ev => {
        item.onCreate(this.actor, ev.currentTarget.dataset.parentId);
      });
    }
  }

  _activateDataOnClickHandlers(html) {
    const clickHandlers = createClickHandlers(this);

    html.find('[data-on-click]').click(e => {
      const key = e.currentTarget.dataset.onClick;
      const handler = clickHandlers[key];
      if (handler) handler(e);
      else console.warn(`No handler for data-on-click="${key}"`);
    });
  }

  _activateEffectControls(html) {
    html.find('.effect-control').click(this._onEffectControl.bind(this));
    html.find('.external-effect-control').click(this._onExternalEffectControl.bind(this));
  }

  async _onExternalEffectControl(event) {
    event.preventDefault();
    const a = event.currentTarget;
    const { action } = a.dataset;
    const li = a.closest('.external-effect');
    const itemId = li?.dataset.itemId;
    const item = itemId ? this.actor.items.get(itemId) : null;
    if (!item || item.type !== ABFItems.EXTERNAL_EFFECT) return;

    if (action === 'toggle') {
      if (!canUserToggleExternalEffect()) {
        warnExternalEffectToggleDenied();
        // Restore the checkbox the user just flipped.
        return this.render(false);
      }
      const active = !!a.checked;
      await item.update({ 'system.active': active });
      const effect = this._getLinkedEffect(item);
      if (effect) {
        await effect.update({ disabled: !active });
      }
    }
  }

  _openBaseTypeEditor(el) {
    const path = el?.dataset?.path;
    if (!path) return;

    const node = this.actor.typedNodes?.get(path) ?? null;
    if (!node) return;

    if (!canUserModifyCustomAttributeAtPath(this.actor, path, game.user)) {
      ui.notifications?.warn(
        game.i18n.localize('anima.ui.effects.customAttributes.locked.warn')
      );
      return;
    }

    const { type } = node.constructor;

    const app = TypeEditorRegistry.create(type, this.actor, { path });
    if (app) renderChildAppAboveParent(this, app);
  }

  async _onEffectControl(event) {
    event.preventDefault();
    const a = event.currentTarget;
    const { action } = a.dataset;
    const li = a.closest('.effect');
    const itemId = li?.dataset.itemId;
    const item = itemId ? this.actor.items.get(itemId) : null;

    switch (action) {
      case 'create': {
        const name = game.i18n.localize('anima.effects.newEffect') ?? 'New Effect';
        const [created] = await this.actor.createEmbeddedDocuments('Item', [
          {
            type: ABFItems.EFFECT,
            name,
            system: INITIAL_EFFECT_DATA
          }
        ]);
        if (created?.sheet) {
          renderChildAppAboveParent(this, created.sheet);
        }
        return;
      }

      case 'edit': {
        if (!item) return;

        // Asegura que exista un AE vinculado a este item
        const effect = await this._ensureEffectForItem(item);
        if (!effect) return;

        // Configura la sincronización item <-> AE
        this._setupEffectSync(item, effect);

        if (effect.sheet) {
          return renderChildAppAboveParent(this, effect.sheet);
        }
        return;
      }

      case 'delete': {
        if (!itemId) return;

        const item = this.actor.items.get(itemId);
        if (!item) return;

        // get linked AE
        const effect = this._getLinkedEffect(item);

        // Item first, then its AE: deleting both at once makes the orphan cleanup of
        // `deleteActiveEffect` race with the item deletion ("Item ... does not exist").
        await this.actor.deleteEmbeddedDocuments('Item', [itemId]);

        if (effect && this.actor.effects.has(effect.id)) {
          await this.actor.deleteEmbeddedDocuments('ActiveEffect', [effect.id]);
        }
        return;
      }

      case 'toggle': {
        if (!item) return;

        if (item.type === ABFItems.EXTERNAL_EFFECT && !canUserToggleExternalEffect()) {
          return warnExternalEffectToggleDenied();
        }

        const newActive = !item.system.active;
        await item.update({ 'system.active': newActive });

        const effect = this._getLinkedEffect(item);
        if (effect) {
          await effect.update({ disabled: !newActive });
        }
      }

      default:
    }
  }

  async _onRoll(event) {
    event.preventDefault();
    const element = event.currentTarget;
    const { dataset } = element;

    if (dataset.roll) {
      const label = dataset.label ? `Rolling ${dataset.label}` : '';
      const mod = await openModDialog();
      const rollValue = this._getRollValueFromDataset(element, dataset);
      let formula = dataset.rollPath
        ? `${this._getRollDieFormula(dataset.roll)} + ${rollValue} + ${mod ?? 0}`
        : `${dataset.roll}+ ${mod ?? 0}`;
      const masteryValue = this._getMasteryValueFromDataset(element, dataset, rollValue);
      if (masteryValue >= 200) {
        formula = formula.replace(
          this.actor.system.general.diceSettings.abilityDie.value,
          this.actor.system.general.diceSettings.abilityMasteryDie.value
        );
        // let splittedFormula = formula.split(
        //   this.actor.system.general.diceSettings.abilityDie.value
        // );
        // formula = splittedFormula.join(
        //   this.actor.system.general.diceSettings.abilityMasteryDie.value
        // );
      }
      const roll = new ABFFoundryRoll(formula, this.actor.system);

      await roll.toMessage({
        speaker: ChatMessage.getSpeaker({ actor: this.actor }),
        flavor: label
      });

      if (String(dataset.rollPath ?? '').includes('withstandPain') && event.shiftKey) {
        await this.actor.update({
          'system.general.modifiers.allActionsPenalties.withstandPainMitigation.value':
            getWithstandPainMitigation(roll.total)
        });
      }
    }
  }

  _getRollDieFormula(rollFormula) {
    return String(rollFormula).split('+')[0].trim();
  }

  _getRollValueFromDataset(element, dataset) {
    if (!dataset.rollPath) {
      return Number(dataset.roll?.split('+')?.[1] ?? 0);
    }

    return Number(this._resolveRollPathValue(element, dataset.rollPath) ?? 0);
  }

  _getMasteryValueFromDataset(element, dataset, fallbackValue = 0) {
    if (!dataset.extraPath) {
      return Number(dataset.extra ?? fallbackValue ?? 0);
    }

    return Number(
      this._resolveRollPathValue(element, dataset.extraPath) ?? fallbackValue
    );
  }

  _resolveRollPathValue(element, path) {
    const actorValue = foundry.utils.getProperty(this.actor, path);
    if (actorValue !== undefined) return actorValue;

    const dynamicItemMatch = String(path).match(
      /^system\.dynamic\.[^.]+\.(?<itemId>[^.]+)\.(?<itemPath>.+)$/
    );

    if (dynamicItemMatch?.groups) {
      const { itemId, itemPath } = dynamicItemMatch.groups;
      const itemValue = foundry.utils.getProperty(this.actor.items.get(itemId), itemPath);
      if (itemValue !== undefined) return itemValue;
    }

    const itemId = element?.closest?.('[data-item-id]')?.dataset?.itemId;
    if (!itemId) return undefined;

    return foundry.utils.getProperty(this.actor.items.get(itemId), path);
  }

  protected;

  async _updateObject(event, formData) {
    const [actorChanges, itemChanges] = splitAsActorAndItemChanges(formData);

    await this.updateItems(itemChanges);

    return super._updateObject(event, actorChanges);
  }

  async updateItems(_changes) {
    if (!_changes || Object.keys(_changes).length === 0) return;

    const changes = unflat(_changes);

    for (const item of Object.values(ALL_ITEM_CONFIGURATIONS)) {
      const fromDynamicChanges = item.getFromDynamicChanges(changes);

      if (fromDynamicChanges) {
        await item.onUpdate(this.actor, fromDynamicChanges);
      }
    }
  }

  buildCommonContextualMenu = itemConfig => {
    const {
      selectors: { containerSelector, rowSelector },
      fieldPath,
      hideDeleteRow
    } = itemConfig;

    const deleteRowMessage =
      itemConfig.contextMenuConfig?.customDeleteRowMessage ??
      this.i18n.localize('contextualMenu.common.options.delete');

    const customCallbackFn = itemConfig.onDelete;

    const otherItems = [];

    if (!itemConfig.isInternal && itemConfig.hasSheet) {
      otherItems.push({
        name: this.i18n.localize('contextualMenu.common.options.edit'),
        icon: '<i class="fas fa-edit"></i>',
        callback: target => {
          const { itemId } = (target instanceof HTMLElement ? target : target[0]).dataset;

          if (itemId) {
            const item = this.actor.items.get(itemId);

            if (item?.sheet) {
              renderChildAppAboveParent(this, item.sheet);
            } else {
              Logger.warn('Item sheet was not found for item:', item);
            }
          } else {
            Logger.warn('Item ID was not found for target:', target);
          }
        }
      });
    }

    otherItems.push(
      ...(itemConfig.contextMenuConfig?.buildExtraOptionsInContextMenu?.(this.actor) ??
        [])
    );

    if (!hideDeleteRow) {
      otherItems.push({
        name: deleteRowMessage,
        icon: '<i class="fas fa-trash"></i>',
        callback: target => {
          if (!customCallbackFn && !fieldPath) {
            Logger.warn(
              `buildCommonContextualMenu: no custom callback and configuration set, could not delete the item: ${itemConfig.type}`
            );
          }

          if (customCallbackFn) {
            customCallbackFn(this.actor, target);
          } else {
            const id = (target instanceof HTMLElement ? target : target[0]).dataset
              .itemId;

            if (!id) {
              throw new Error(
                'Data id missing. Are you sure to set data-item-id to rows?'
              );
            }

            ABFDialogs.confirm(
              this.i18n.localize('dialogs.items.delete.title'),
              this.i18n.localize('dialogs.items.delete.body'),
              {
                onConfirm: () => {
                  if (fieldPath) {
                    if (this.actor.getEmbeddedDocument('Item', id)) {
                      this.actor.deleteEmbeddedDocuments('Item', [id]);
                    } else {
                      let items = getFieldValueFromPath(this.actor.system, fieldPath);

                      items = items.filter(item => item._id !== id);

                      const dataToUpdate = {
                        system: getUpdateObjectFromPath(items, fieldPath)
                      };

                      this.actor.update(dataToUpdate);
                    }
                  }
                }
              }
            );
          }
        }
      });
    }

    const ContextMenuImpl =
      foundry.applications?.ux?.ContextMenu?.implementation ?? ContextMenu;
    const isV14 = !!foundry.applications?.ux?.ContextMenu?.implementation;
    const parent =
      this.element instanceof HTMLElement
        ? this.element.querySelector(containerSelector)
        : this.element.find(containerSelector)[0];

    const menu = new ContextMenuImpl(parent, rowSelector, [...otherItems], {
      fixed: true,
      // v14+: place at cursor; ignored on earlier cores (patched below).
      relative: 'cursor',
      ...(isV14 ? { jQuery: false } : {})
    });

    (this._commonContextMenus ??= []).push(menu);

    const closeSiblingMenus = () => {
      for (const other of this._commonContextMenus ?? []) {
        if (other === menu || !other.element) continue;
        void other.close?.({ animate: false });
      }
    };

    const previousOnOpen = menu.onOpen?.bind(menu);
    menu.onOpen = (...args) => {
      closeSiblingMenus();
      return previousOnOpen?.(...args);
    };

    // v13 (and any core without relative:"cursor") still anchors to the target.
    // Prefer the click coordinates whenever the opening event has them.
    const setFixedPosition = menu._setFixedPosition?.bind(menu);
    if (setFixedPosition) {
      menu._setFixedPosition = (menuEl, target, options = {}) => {
        setFixedPosition(menuEl, target, options);
        const ev = options.event;
        if (
          !menuEl ||
          !ev ||
          !Number.isFinite(ev.clientX) ||
          !Number.isFinite(ev.clientY)
        ) {
          return;
        }
        const pad = 2;
        const left = Math.max(
          pad,
          Math.min(ev.clientX, window.innerWidth - menuEl.offsetWidth - pad)
        );
        const top = Math.max(
          pad,
          Math.min(ev.clientY, window.innerHeight - menuEl.offsetHeight - pad)
        );
        menuEl.style.left = `${left}px`;
        menuEl.style.top = `${top}px`;
      };
    }

    return menu;
  };

  _getLinkedEffect(item) {
    if (!item) return null;
    return findEffectLinkedToItem(this.actor, item);
  }

  async _linkItemToEffect(item, effect) {
    if (!item || !effect) return;
    await item.setFlag('animabf', 'linkedEffectId', effect.id);
  }

  async _ensureEffectForItem(item) {
    return ensureLinkedEffectForItem(this.actor, item);
  }

  _isItemReorderDrop(event) {
    return (
      this._isReorderingItems === true ||
      event?.dataTransfer?.types?.includes?.(ITEM_REORDER_MIME) === true
    );
  }

  async _onDrop(event) {
    if (this._isItemReorderDrop(event)) return false;
    return super._onDrop(event);
  }

  async _onDropItem(event, data) {
    if (this._isItemReorderDrop(event)) return false;

    const existingItemIds = new Set(this.actor.items.map(i => i.id));
    const created = await super._onDropItem(event, data);

    const items = Array.isArray(created) ? created : created ? [created] : [];

    for (const item of items) {
      if (item.type !== ABFItems.EFFECT) continue;
      // Reorders and other internal moves return items that already belonged to
      // this actor. Only freshly imported effects should start inactive.
      if (existingItemIds.has(item.id)) continue;

      await item.update({
        'system.active': false,
        'system.effectData.disabled': true
      });

      await this._ensureEffectForItem(item);
    }

    return created;
  }

  /**
   * Before Foundry serializes drag data, mirror the linked ActiveEffect into
   * the Item source so `system.effectData.changes` (attribute key + value)
   * survive export to the world Items tab / compendia.
   * @override
   */
  _onDragStart(event) {
    const row = event.currentTarget;
    const itemId = row?.dataset?.itemId;
    const item = itemId ? this.actor.items.get(itemId) : null;

    if (item?.type === ABFItems.EFFECT) {
      const effect = this._getLinkedEffect(item);
      if (effect && typeof item.applyActiveEffectToSource === 'function') {
        item.applyActiveEffectToSource(effect);
        // Persist in the background; drag payload already has the flushed source.
        item.fromActiveEffect(effect).catch(() => {});
      }
    }

    return super._onDragStart(event);
  }

  /**
   * Keep Item.system.effectData in sync with the linked ActiveEffect for the
   * whole lifetime of the AE config sheet. A previous one-shot hook dropped
   * after the first update (often the forced `transfer: false`), so later
   * edits to change key/value never reached the Item and were lost on drag.
   */
  _setupEffectSync(item, effect) {
    const syncHandler = async (doc, _diff, _options, userId) => {
      if (doc.id !== effect.id) return;
      if (userId !== game.user.id) return;

      if (doc.transfer === true) {
        await doc.update({ transfer: false });
        return;
      }

      await item.fromActiveEffect(doc);
    };

    Hooks.on('updateActiveEffect', syncHandler);

    Hooks.once('closeActiveEffectConfig', async app => {
      if (app?.document?.id !== effect.id) return;
      Hooks.off('updateActiveEffect', syncHandler);

      const current = this._getLinkedEffect(item) ?? effect;
      if (current) await item.fromActiveEffect(current);
    });
  }
}
