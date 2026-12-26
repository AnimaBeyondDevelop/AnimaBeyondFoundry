import { ABFItems } from '../items/ABFItems.js';

/**
 * One-off tool (not part of `module/migration`): converts existing applied-effect
 * definitions from the old creation defaults to the new ones. A field changes only when it
 * still holds the old untouched default, so explicit choices are never overwritten.
 */

export const EffectDefaultsFields = {
  FAIL_TIER_MODE: 'failTierMode',
  DURATION: 'duration',
  SCALED_STACKING: 'scaledStacking',
  RESOURCE_FAILURE_MODE: 'resourceFailureMode',
  LIBERATION_RESIST: 'liberationResist',
  RESIST_MODE: 'resistMode'
};

/** Everything on except the resist mode (none -> resistance can leave an effect inert). */
export const DEFAULT_FIELDS = Object.freeze({
  [EffectDefaultsFields.FAIL_TIER_MODE]: true,
  [EffectDefaultsFields.DURATION]: true,
  [EffectDefaultsFields.SCALED_STACKING]: true,
  [EffectDefaultsFields.RESOURCE_FAILURE_MODE]: true,
  [EffectDefaultsFields.LIBERATION_RESIST]: true,
  [EffectDefaultsFields.RESIST_MODE]: false
});

/**
 * Mutates `definition` and returns what it changed.
 * @param {object} definition An `appliedEffect` definition
 * @param {Record<string, boolean>} [fields]
 * @returns {string[]} Changed field ids ({@link EffectDefaultsFields}; the resource one
 *   repeats once per changed row)
 */
export function migrateDefinitionDefaults(definition, fields = DEFAULT_FIELDS) {
  const changed = [];
  if (!definition || typeof definition !== 'object') return changed;

  if (
    fields[EffectDefaultsFields.FAIL_TIER_MODE] &&
    (definition.failTierMode === undefined || definition.failTierMode === 'all')
  ) {
    definition.failTierMode = 'highest';
    changed.push(EffectDefaultsFields.FAIL_TIER_MODE);
  }

  const duration = definition.duration;
  if (
    fields[EffectDefaultsFields.DURATION] &&
    duration &&
    duration.mode === 'fixed' &&
    !(Number(duration.rounds) > 0)
  ) {
    duration.mode = 'indefinite';
    changed.push(EffectDefaultsFields.DURATION);
  }

  if (
    fields[EffectDefaultsFields.SCALED_STACKING] &&
    (definition.scaledStacking === undefined || definition.scaledStacking === 'stack')
  ) {
    definition.scaledStacking = 'keepHighest';
    changed.push(EffectDefaultsFields.SCALED_STACKING);
  }

  if (fields[EffectDefaultsFields.RESOURCE_FAILURE_MODE]) {
    for (const res of Array.isArray(definition.resourceEffects)
      ? definition.resourceEffects
      : []) {
      if (
        res?.timing === 'eachRound' &&
        (res.failureMode === undefined || res.failureMode === 'keep')
      ) {
        res.failureMode = 'reroll';
        changed.push(EffectDefaultsFields.RESOURCE_FAILURE_MODE);
      }
    }
  }

  const libResist = definition.liberation?.resist;
  if (
    fields[EffectDefaultsFields.LIBERATION_RESIST] &&
    libResist &&
    libResist.mode === 'resistance' &&
    !libResist.characteristic &&
    (libResist.resistanceType ?? 'physical') === 'physical' &&
    !Number(libResist.difficultyValue) &&
    !libResist.allowComposure
  ) {
    libResist.mode = 'same';
    changed.push(EffectDefaultsFields.LIBERATION_RESIST);
  }

  if (fields[EffectDefaultsFields.RESIST_MODE] && definition.resist?.mode === 'none') {
    definition.resist.mode = 'resistance';
    changed.push(EffectDefaultsFields.RESIST_MODE);
  }

  return changed;
}

/**
 * Where an item keeps its applied-effect definitions (not the effects already applied).
 * @param {{ type: string, system?: object }} item
 * @returns {{ path: string, definition: object }[]}
 */
export function collectDefinitions(item) {
  const system = item?.system ?? {};
  if (item?.type === ABFItems.SPELL) {
    return Object.entries(system.grades ?? {})
      .filter(([, grade]) => grade?.appliedEffect)
      .map(([key, grade]) => ({
        path: `system.grades.${key}.appliedEffect`,
        definition: grade.appliedEffect
      }));
  }
  if (item?.type === ABFItems.PSYCHIC_POWER) {
    return Object.entries(system.effects ?? {})
      .filter(([, effect]) => effect?.appliedEffect)
      .map(([key, effect]) => ({
        path: `system.effects.${key}.appliedEffect`,
        definition: effect.appliedEffect
      }));
  }
  if (item?.type === ABFItems.ENTITY_POWER && system.appliedEffect) {
    return [{ path: 'system.appliedEffect', definition: system.appliedEffect }];
  }
  return [];
}

/**
 * World items, actor items and items of unlinked token actors.
 * @returns {Item[]}
 */
function collectItems() {
  const seen = new Map();
  const add = item => {
    if (item?.uuid && !seen.has(item.uuid)) seen.set(item.uuid, item);
  };

  for (const item of game.items ?? []) add(item);
  const actors = [...(game.actors ?? [])];
  for (const scene of game.scenes ?? []) {
    for (const token of scene.tokens ?? []) {
      if (!token.actorLink && token.actor) actors.push(token.actor);
    }
  }
  for (const actor of actors) {
    for (const item of actor.items ?? []) add(item);
  }
  return [...seen.values()];
}

/**
 * @param {{ dryRun?: boolean, fields?: Record<string, boolean> }} [options]
 * @returns {Promise<{ item: string, name: string, changes: string[] }[] | null>}
 */
export async function runEffectDefaultsMigration({
  dryRun = true,
  fields = DEFAULT_FIELDS
} = {}) {
  if (!game.user?.isGM) {
    ui.notifications?.error(game.i18n.localize('dialogs.migrations.gmOnly'));
    return null;
  }

  const report = [];
  for (const item of collectItems()) {
    /** @type {Record<string, object>} */
    const updates = {};
    const changes = [];
    for (const { path, definition } of collectDefinitions(item)) {
      const copy = foundry.utils.deepClone(definition);
      const changed = migrateDefinitionDefaults(copy, fields);
      if (!changed.length) continue;
      updates[path] = copy;
      changes.push(...changed.map(field => `${path}: ${field}`));
    }
    if (!changes.length) continue;

    report.push({ item: item.uuid, name: item.name, changes });
    // eslint-disable-next-line no-await-in-loop
    if (!dryRun) await item.update(updates);
  }

  console.warn(
    `[animabf] effect defaults migration (${dryRun ? 'dry run' : 'applied'})`,
    report
  );
  const names = report.map(
    entry => `<li>${foundry.utils.escapeHTML(entry.name)} (${entry.changes.length})</li>`
  );
  await ChatMessage.create({
    whisper: [game.user.id],
    content: `<p>${game.i18n.format('anima.ui.externalEffect.defaultsMigration.result', {
      count: report.length,
      mode: game.i18n.localize(
        dryRun
          ? 'anima.ui.externalEffect.defaultsMigration.modeDryRun'
          : 'anima.ui.externalEffect.defaultsMigration.modeApplied'
      )
    })}</p><ul>${names.join('')}</ul>`
  });
  return report;
}

/**
 * Dialog: pick what to convert and whether to only simulate.
 * @returns {Promise<object[]|null>}
 */
export function promptEffectDefaultsMigration() {
  if (!game.user?.isGM) {
    ui.notifications?.error(game.i18n.localize('dialogs.migrations.gmOnly'));
    return Promise.resolve(null);
  }

  const rows = Object.values(EffectDefaultsFields)
    .map(
      field => `
      <label class="effect-defaults-row">
        <input type="checkbox" name="${field}" ${DEFAULT_FIELDS[field] ? 'checked' : ''} />
        ${game.i18n.localize(`anima.ui.externalEffect.defaultsMigration.fields.${field}`)}
      </label>`
    )
    .join('');

  const content = `
    <p>${game.i18n.localize('anima.ui.externalEffect.defaultsMigration.hint')}</p>
    <form class="effect-defaults-form">
      ${rows}
      <hr />
      <label>
        <input type="checkbox" name="dryRun" checked />
        ${game.i18n.localize('anima.ui.externalEffect.defaultsMigration.dryRun')}
      </label>
    </form>`;

  return new Promise(resolve => {
    new Dialog({
      title: game.i18n.localize('anima.ui.externalEffect.defaultsMigration.title'),
      content,
      buttons: {
        run: {
          icon: '<i class="fas fa-play"></i>',
          label: game.i18n.localize('anima.ui.externalEffect.defaultsMigration.run'),
          callback: async html => {
            const root = html instanceof HTMLElement ? html : html[0];
            const checked = name => !!root.querySelector(`input[name="${name}"]`)?.checked;
            const fields = Object.fromEntries(
              Object.values(EffectDefaultsFields).map(field => [field, checked(field)])
            );
            resolve(await runEffectDefaultsMigration({ dryRun: checked('dryRun'), fields }));
          }
        },
        cancel: {
          icon: '<i class="fas fa-times"></i>',
          label: game.i18n.localize('Cancel'),
          callback: () => resolve(null)
        }
      },
      default: 'run',
      close: () => resolve(null)
    }).render(true);
  });
}
