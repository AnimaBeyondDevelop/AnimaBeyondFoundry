/** @typedef {import('./Migration').Migration} Migration */

import { ABFItems } from '../../items/ABFItems.js';
import { buildEffectDataFromActiveEffect } from '../../items/utils/buildEffectDataFromActiveEffect.js';
import { findEffectLinkedToItem } from '../../actor/utils/findEffectLinkedToItem.js';

/**
 * @param {object[]} a
 * @param {object[]} b
 */
function changesEqual(a, b) {
  try {
    return JSON.stringify(a ?? []) === JSON.stringify(b ?? []);
  } catch {
    return false;
  }
}

/** @type Migration */
export const Migration24SyncEffectDataFromActiveEffect = {
  id: 'migration_sync-effect-data-from-active-effect',
  version: '2.2.5',
  order: 11,
  title: 'Sync effect Item changes from linked ActiveEffects',
  description:
    'Copies attribute modifiers (<code>changes</code> key/value) from each actor\'s ' +
    'linked ActiveEffect into the owned <code>effect</code> Item\'s ' +
    '<code>system.effectData</code>, so dragging effects to the Items tab keeps them.',

  filterActors(actor) {
    return actor.items?.some?.(i => i.type === ABFItems.EFFECT) === true;
  },

  async updateActor(actor) {
    const updates = [];

    for (const item of actor.items) {
      if (item.type !== ABFItems.EFFECT) continue;

      const effect = findEffectLinkedToItem(actor, item);
      if (!effect) continue;

      const aeChanges = effect.changes ?? [];
      if (!aeChanges.length) continue;

      const itemChanges = item.system?.effectData?.changes ?? [];
      if (changesEqual(aeChanges, itemChanges)) continue;

      updates.push({
        _id: item.id,
        'system.active': !effect.disabled,
        'system.effectData': buildEffectDataFromActiveEffect(effect)
      });
    }

    if (!updates.length) return false;

    await actor.updateEmbeddedDocuments('Item', updates, { render: false });
    return false;
  }
};
