/** @typedef {import('./Migration').Migration} Migration */

import { ABFItems } from '../../items/ABFItems.js';
import { ensureAppliedExternalEffect } from '../../types/common/effectApplicationCheck.js';

/**
 * Normalize only the liberation block, leaving the rest of the definition untouched.
 * @param {object} container Object that owns an `appliedEffect` (or the effect itself).
 * @param {string} [key] Property holding the definition; omit when `container` is the definition.
 */
function migrateLiberation(container, key) {
  const target = key ? container?.[key] : container;
  if (!target || typeof target !== 'object') return;

  const { liberation, resist } = ensureAppliedExternalEffect(target, {
    scalable: !!target?.resist?.scale
  });
  target.liberation = liberation;

  // The standalone "presence" resist mode is now the `presence` resistance type.
  if (target.resist?.mode === 'presence') {
    target.resist.mode = resist.mode;
    target.resist.types = resist.types;
  }
}

/** @type Migration */
export const Migration25AppliedExternalEffectLiberation = {
  id: 'migration_applied-external-effect-liberation',
  version: '2.2.5',
  order: 12,
  title: 'Applied external effect liberation',
  description:
    'Converts the work-in-progress <code>liberation</code> block (<code>interval</code> / ' +
    '<code>condition</code> strings) of <code>appliedEffect</code> and <code>externalEffect</code> ' +
    'items into <code>{ mode, interval, condition, resist }</code>.',

  filterItems(item) {
    return (
      item.type === ABFItems.EXTERNAL_EFFECT ||
      item.type === ABFItems.SPELL ||
      item.type === ABFItems.PSYCHIC_POWER ||
      item.type === ABFItems.ENTITY_POWER
    );
  },

  async updateItem(item) {
    if (item.type === ABFItems.EXTERNAL_EFFECT) {
      migrateLiberation(item.system);
      return item;
    }

    if (item.type === ABFItems.SPELL) {
      for (const grade of Object.values(item.system?.grades ?? {})) {
        migrateLiberation(grade, 'appliedEffect');
      }
      return item;
    }

    if (item.type === ABFItems.PSYCHIC_POWER) {
      for (const effect of Object.values(item.system?.effects ?? {})) {
        migrateLiberation(effect, 'appliedEffect');
      }
      return item;
    }

    if (item.type === ABFItems.ENTITY_POWER) {
      migrateLiberation(item.system, 'appliedEffect');
      return item;
    }
  }
};
