/** @typedef {import('./Migration').Migration} Migration */

import { ABFItems } from '../../items/ABFItems.js';
import { ensureAppliedExternalEffect } from '../../types/common/effectApplicationCheck.js';

/**
 * @param {object} applied
 * @param {{ scalable?: boolean }} [options]
 */
function migrateAppliedEffect(applied, options = {}) {
  if (!applied || typeof applied !== 'object') return;
  return ensureAppliedExternalEffect(applied, options);
}

/** @type Migration */
export const Migration23AppliedExternalEffectFailTiers = {
  id: 'migration_applied-external-effect-fail-tiers',
  version: '2.2.5',
  order: 10,
  title: 'Applied external effect fail-margin tiers',
  description:
    'Ensures <code>appliedEffect</code> and <code>externalEffect</code> items include an ' +
    '<code>effects[]</code> array (base tier at <code>failBy: 0</code>) derived from the legacy ' +
    'single embedded <code>effect</code> snapshot.',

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
      item.system = migrateAppliedEffect(item.system, {
        scalable: !!(item.system?.resist?.scale)
      });
      return item;
    }

    if (item.type === ABFItems.SPELL) {
      const grades = item.system?.grades ?? {};
      for (const grade of Object.values(grades)) {
        if (grade?.appliedEffect) {
          grade.appliedEffect = migrateAppliedEffect(grade.appliedEffect, { scalable: false });
        }
      }
      return item;
    }

    if (item.type === ABFItems.PSYCHIC_POWER) {
      const effects = item.system?.effects ?? {};
      for (const effect of Object.values(effects)) {
        if (effect?.appliedEffect) {
          effect.appliedEffect = migrateAppliedEffect(effect.appliedEffect, { scalable: false });
        }
      }
      return item;
    }

    if (item.type === ABFItems.ENTITY_POWER) {
      if (item.system?.appliedEffect) {
        item.system.appliedEffect = migrateAppliedEffect(item.system.appliedEffect, {
          scalable: true
        });
      }
      return item;
    }
  }
};
