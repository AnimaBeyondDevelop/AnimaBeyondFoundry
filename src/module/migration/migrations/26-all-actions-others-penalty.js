/** @typedef {import('./Migration').Migration} Migration */

/**
 * @param {object} penalties
 * @param {string} key
 * @param {number} [multiplierDefault]
 */
function ensurePenalty(penalties, key, multiplierDefault = 1) {
  if (!penalties[key] || typeof penalties[key] !== 'object') {
    penalties[key] = {};
  }
  const p = penalties[key];
  if (!p.base || typeof p.base !== 'object') p.base = { value: 0 };
  if (!p.special || typeof p.special !== 'object') p.special = { value: 0 };
  if (!p.multiplier || typeof p.multiplier !== 'object') {
    p.multiplier = { value: multiplierDefault };
  }
  if (!p.final || typeof p.final !== 'object') p.final = { value: 0 };
  return p;
}

/** @type Migration */
export const Migration26AllActionsOthersPenalty = {
  id: 'migration_all-actions-others-penalty',
  version: '2.2.6',
  order: 1,
  title: 'All-actions other penalties',
  description:
    'Adds the others penalty row (base, special, multiplier and final) under all-actions penalties.',

  filterActors(actor) {
    const penalties = actor.system?.general?.modifiers?.allActionsPenalties;
    return !penalties?.others || typeof penalties.others !== 'object';
  },

  async updateActor(actor) {
    const system = actor.system ?? {};
    actor.system = system;
    if (!system.general || typeof system.general !== 'object') system.general = {};
    if (!system.general.modifiers || typeof system.general.modifiers !== 'object') {
      system.general.modifiers = {};
    }
    const modifiers = system.general.modifiers;
    if (
      !modifiers.allActionsPenalties ||
      typeof modifiers.allActionsPenalties !== 'object'
    ) {
      modifiers.allActionsPenalties = {};
    }

    ensurePenalty(modifiers.allActionsPenalties, 'others', 1);
    return actor;
  }
};
