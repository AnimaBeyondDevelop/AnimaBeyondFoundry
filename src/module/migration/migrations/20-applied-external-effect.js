/** @typedef {import('./Migration').Migration} Migration */

import { ABFItems } from '../../items/ABFItems.js';
import {
  appliedEffectFromResistanceCheck,
  ensureAppliedExternalEffect
} from '../../types/common/effectApplicationCheck.js';

/**
 * @param {object} container
 * @param {string} legacyKey
 * @param {{ scalable?: boolean }} [options]
 */
function migrateResistanceToAppliedEffect(container, legacyKey, { scalable = false } = {}) {
  if (!container || typeof container !== 'object') return;

  if (container.appliedEffect && typeof container.appliedEffect === 'object') {
    container.appliedEffect = ensureAppliedExternalEffect(container.appliedEffect, {
      scalable
    });
    if (container[legacyKey] !== undefined) {
      delete container[legacyKey];
    }
    return;
  }

  if (container[legacyKey] !== undefined) {
    container.appliedEffect = appliedEffectFromResistanceCheck(container[legacyKey], {
      scalable
    });
    delete container[legacyKey];
    return;
  }

  container.appliedEffect = ensureAppliedExternalEffect(undefined, { scalable });
}

/** @type Migration */
export const Migration23AppliedExternalEffect = {
  // v2: previous id ran without `return item`, so updates were never persisted.
  id: 'migration_applied-external-effect-v2',
  version: '2.2.4',
  order: 10,
  title: 'Replace resistance checks with applied external effects',
  description:
    'Migrates spell grade / psychic / entity-power <code>resistanceEffect</code> ' +
    'and <code>resistance</code> into <code>appliedEffect</code> (external effect ' +
    'definition with resist modes and embedded effect snapshot).',

  filterItems(item) {
    return (
      item.type === ABFItems.SPELL ||
      item.type === ABFItems.PSYCHIC_POWER ||
      item.type === ABFItems.ENTITY_POWER
    );
  },

  async updateItem(item) {
    if (item.type === ABFItems.SPELL) {
      const grades = item.system?.grades ?? {};
      for (const grade of Object.values(grades)) {
        migrateResistanceToAppliedEffect(grade, 'resistanceEffect', { scalable: false });
      }
      return item;
    }

    if (item.type === ABFItems.PSYCHIC_POWER) {
      const effects = item.system?.effects ?? {};
      for (const effect of Object.values(effects)) {
        migrateResistanceToAppliedEffect(effect, 'resistanceEffect', { scalable: false });
      }
      return item;
    }

    if (item.type === ABFItems.ENTITY_POWER) {
      migrateResistanceToAppliedEffect(item.system, 'resistance', { scalable: true });
      return item;
    }
  }
};
