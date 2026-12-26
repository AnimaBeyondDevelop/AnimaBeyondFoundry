/** @typedef {import('./Migration').Migration} Migration */

/**
 * Value stored on the actor, before template defaults fill a missing key.
 * Plain objects used in tests have no `_source`.
 * @param {object} actor
 * @returns {boolean}
 */
function effectsTabStoredVisible(actor) {
  const root = actor._source?.system ?? actor.system;
  return root?.ui?.tabVisibility?.effects?.value === true;
}

/** @type Migration */
export const Migration27ShowEffectsTab = {
  id: 'migration_show-effects-tab',
  version: '2.2.7',
  order: 1,
  title: 'Show the effects tab',
  description:
    'Makes the actor effects tab visible. Hiding it afterwards is a setting on the actor.',

  filterActors(actor) {
    return !effectsTabStoredVisible(actor);
  },

  async updateActor(actor) {
    const system = actor.system ?? {};
    actor.system = system;
    if (!system.ui || typeof system.ui !== 'object') system.ui = {};
    if (!system.ui.tabVisibility || typeof system.ui.tabVisibility !== 'object') {
      system.ui.tabVisibility = {};
    }
    const { tabVisibility } = system.ui;
    if (!tabVisibility.effects || typeof tabVisibility.effects !== 'object') {
      tabVisibility.effects = {};
    }
    tabVisibility.effects.value = true;
    return actor;
  }
};
