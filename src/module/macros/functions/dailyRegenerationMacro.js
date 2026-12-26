import {
  computeDailyRegeneration,
  getDailyRegenerationTargets,
  normalizeRegenDays
} from './dailyRegeneration.js';

const RESOURCE_KEYS = /** @type {const} */ ([
  'life',
  'fatigue',
  'zeon',
  'ki',
  'psychicPoints'
]);

/**
 * @param {string} key
 * @param {string} fallback
 * @param {Record<string, unknown>} [data]
 */
const t = (key, fallback, data) => {
  const value = data ? game.i18n.format(key, data) : game.i18n.localize(key);
  return !value || value === key ? fallback : value;
};

/**
 * @returns {Promise<{ resting: boolean, days: number, skip: Record<string, boolean> } | null>}
 */
const openDailyRegenerationDialog = () => {
  const content = `
    <form class="abf-daily-regen flexcol" style="gap:0.5rem;">
      <p style="margin:0 0 0.25rem 0;">${t(
        'macros.dailyRegeneration.dialog.hint',
        'Aplica regeneración por días sobre los actores seleccionados.'
      )}</p>
      <label style="display:flex;gap:0.5rem;align-items:center;">
        <span>${t('macros.dailyRegeneration.dialog.days', 'Días')}</span>
        <input type="number" name="days" value="1" min="1" step="1" style="width:4rem;" />
      </label>
      <label class="checkbox" style="display:flex;gap:0.5rem;align-items:center;">
        <input type="checkbox" name="resting" checked />
        <span>${t(
          'macros.dailyRegeneration.dialog.resting',
          'Días de descanso'
        )}</span>
      </label>
      <fieldset style="margin:0;padding:0.5rem 0.75rem;border:1px solid var(--color-border-light-tertiary, #782e22);">
        <legend>${t(
          'macros.dailyRegeneration.dialog.skipLegend',
          'No regenerar'
        )}</legend>
        ${RESOURCE_KEYS.map(
          key => `
          <label class="checkbox" style="display:flex;gap:0.5rem;align-items:center;margin:0.15rem 0;">
            <input type="checkbox" name="skip-${key}" />
            <span>${t(
              `macros.dailyRegeneration.resource.${key}`,
              key
            )}</span>
          </label>`
        ).join('')}
      </fieldset>
    </form>
  `;

  return new Promise(resolve => {
    let settled = false;
    /** @param {{ resting: boolean, days: number, skip: Record<string, boolean> } | null} value */
    const finish = value => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    new Dialog({
      title: t('macros.dailyRegeneration.dialog.title', 'Regeneración diaria'),
      content,
      buttons: {
        cancel: {
          icon: '<i class="fas fa-times"></i>',
          label: t('dialogs.cancel', 'Cancelar'),
          callback: () => finish(null)
        },
        submit: {
          icon: '<i class="fas fa-check"></i>',
          label: t('dialogs.continue', 'Continuar'),
          callback: html => {
            const root = html instanceof HTMLElement ? html : html[0];
            const checked = name => !!root.querySelector(`input[name="${name}"]`)?.checked;
            const daysInput = root.querySelector('input[name="days"]');
            finish({
              resting: checked('resting'),
              days: normalizeRegenDays(daysInput?.value),
              skip: Object.fromEntries(
                RESOURCE_KEYS.map(key => [key, checked(`skip-${key}`)])
              )
            });
          }
        }
      },
      default: 'submit',
      close: () => finish(null)
    }).render(true);
  });
};

/**
 * @param {import('./dailyRegeneration.js').ActorDailyRegenResult} result
 * @param {{ resting: boolean, days: number }} options
 */
const formatActorSummary = (result, options) => {
  const lines = result.resources
    .filter(r => !r.skipped && r.gained !== 0)
    .map(r => {
      const label = t(`macros.dailyRegeneration.resource.${r.resource}`, r.resource);
      const sign = r.gained > 0 ? '+' : '';
      return `<li><strong>${label}:</strong> ${r.before} → ${r.after} (${sign}${r.gained})</li>`;
    });

  const skipped = result.resources
    .filter(r => r.skipped)
    .map(r => t(`macros.dailyRegeneration.resource.${r.resource}`, r.resource));

  if (!lines.length && !skipped.length) {
    return `<p><strong>${result.actor.name}:</strong> ${t(
      'macros.dailyRegeneration.chat.noChanges',
      'sin cambios'
    )}</p>`;
  }

  const skippedLine = skipped.length
    ? `<p><em>${t(
        'macros.dailyRegeneration.chat.skipped',
        'Omitidos'
      )}: ${skipped.join(', ')}</em></p>`
    : '';

  const restLabel = t(
    options.resting
      ? 'macros.dailyRegeneration.chat.resting'
      : 'macros.dailyRegeneration.chat.notResting',
    options.resting ? 'Con descanso' : 'Sin descanso'
  );

  return `
    <h3>${result.actor.name}</h3>
    <p>${t('macros.dailyRegeneration.chat.days', '{days} día(s)', {
      days: options.days
    })} — ${restLabel}</p>
    ${lines.length ? `<ul>${lines.join('')}</ul>` : ''}
    ${skippedLine}
  `;
};

/**
 * Macro: regenera vida, cansancio, zeon, ki y CV equivalentes a N días.
 */
export const dailyRegenerationMacro = async () => {
  const actors = getDailyRegenerationTargets();
  if (!actors.length) {
    ui.notifications.warn(
      t(
        'macros.dailyRegeneration.noTargets',
        'Selecciona uno o más tokens, o asegúrate de poseer al menos un actor.'
      )
    );
    return;
  }

  const options = await openDailyRegenerationDialog();
  if (!options) return;

  /** @type {import('./dailyRegeneration.js').ActorDailyRegenResult[]} */
  const results = [];

  for (const actor of actors) {
    if (!actor.isOwner && !game.user?.isGM) {
      ui.notifications.warn(
        t(
          'macros.dailyRegeneration.noPermission',
          `No tienes permiso para actualizar ${actor.name}.`,
          { name: actor.name }
        )
      );
      continue;
    }

    const { updates, resources } = computeDailyRegeneration(actor.system, options);
    if (Object.keys(updates).length) {
      await actor.update(updates);
    }
    results.push({ actor, resources, updates });
  }

  if (!results.length) return;

  const content = `
    <div class="abf-daily-regen-chat">
      <h2>${t('macros.dailyRegeneration.chat.title', 'Regeneración diaria')}</h2>
      ${results.map(r => formatActorSummary(r, options)).join('')}
    </div>
  `;

  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor: results[0].actor }),
    content
  });

  ui.notifications.info(
    t(
      'macros.dailyRegeneration.done',
      `Regeneración de ${options.days} día(s) aplicada a ${results.length} actor(es).`,
      { count: results.length, days: options.days }
    )
  );
};
