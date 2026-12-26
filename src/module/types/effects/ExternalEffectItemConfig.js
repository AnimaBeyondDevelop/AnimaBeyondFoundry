import { ABFItems } from '../../items/ABFItems';
import { openSimpleInputDialog } from '../../utils/dialogs/openSimpleInputDialog';
import { ABFItemConfigFactory } from '../ABFItemConfig';
import { findEffectLinkedToItem } from '../../actor/utils/findEffectLinkedToItem.js';
import {
  createAppliedExternalEffect,
  ensureAppliedExternalEffect
} from '../common/effectApplicationCheck.js';

/**
 * Initial system data for world / actor externalEffect items.
 * Actor-owned instances also use `active` for the linked AE disabled flag.
 */
export const INITIAL_EXTERNAL_EFFECT_DATA = {
  active: true,
  ...createAppliedExternalEffect({ scalable: false })
};

/** @type {import('../Items').ExternalEffectItemConfig} */
export const ExternalEffectItemConfig = ABFItemConfigFactory({
  type: ABFItems.EXTERNAL_EFFECT,
  isInternal: false,
  hasSheet: true,
  defaultValue: INITIAL_EXTERNAL_EFFECT_DATA,

  // Actor-owned external effects are listed from items, not a system field path.
  fieldPath: ['_externalEffectsDummy'],

  selectors: {
    containerSelector: '#external-effects-list-context-menu-container',
    rowSelector: '.item.external-effect',
    addItemButtonSelector: 'add-external-effect'
  },

  onCreate: async actor => {
    const { i18n } = game;

    const name = await openSimpleInputDialog({
      content: i18n.localize(
        'anima.ui.effects.externalEffectsList.newExternalEffectDialog.content'
      )
    });

    if (!name) return;

    const itemData = {
      name,
      type: ABFItems.EXTERNAL_EFFECT,
      system: {
        ...foundry.utils.deepClone(INITIAL_EXTERNAL_EFFECT_DATA),
        active: true
      }
    };

    await actor.createItem(itemData);
  },

  onDelete: async (actor, target) => {
    const el = target instanceof HTMLElement ? target : target?.[0];
    const id = el?.dataset?.itemId;
    if (!id) return;

    const item = actor.items.get(id);
    if (!item) return;

    const effect = findEffectLinkedToItem(actor, item);

    const ops = [];
    if (effect) {
      ops.push(actor.deleteEmbeddedDocuments('ActiveEffect', [effect.id]));
    }
    ops.push(actor.deleteEmbeddedDocuments('Item', [id]));

    await Promise.all(ops);
  },

  prepareItem: item => {
    const active = item.system?.active !== false;
    const ensured = ensureAppliedExternalEffect(item.system);
    item.system = { ...item.system, ...ensured, active };
  },

  onAttach: async () => {}
});

ExternalEffectItemConfig.cleanFieldPath = () => {};
ExternalEffectItemConfig.addToFieldPath = () => {};
ExternalEffectItemConfig.resetFieldPath = async () => {};
ExternalEffectItemConfig.getFromDynamicChanges = () => undefined;
