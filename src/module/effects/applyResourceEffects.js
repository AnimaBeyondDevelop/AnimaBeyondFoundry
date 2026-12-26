import {
  ResourceEffectKeys,
  ResourceEffectTimings,
  ensureResourceEffect,
  ensureResourceEffects,
  resolveResourceEffectDelta,
  resolveResourceEffectPath
} from '../types/common/effectApplicationCheck.js';
import { escapeHtml, whisperToOwners } from './effectChat.js';

/**
 * Stored (non-derived) value of a path when available: derived preparation may alter the
 * prepared `actor.system` value, and writing `prepared + delta` would persist that drift.
 * @param {Actor} actor
 * @param {string} path
 * @returns {number}
 */
function readCurrentValue(actor, path) {
  const stored = actor._source ? foundry.utils.getProperty(actor._source, path) : undefined;
  const raw = stored !== undefined ? stored : foundry.utils.getProperty(actor, path);
  return Number(raw) || 0;
}

/**
 * Human readable label for the resource a resourceEffect touches.
 * @param {object} resourceEffect
 * @param {string} path
 * @returns {string}
 */
export function getResourceLabel(resourceEffect, path) {
  const res = ensureResourceEffect(resourceEffect);
  if (res.resource === ResourceEffectKeys.CUSTOM) return path;
  const key = `anima.ui.externalEffect.resourceEffect.resource.${res.resource}`;
  const label = game.i18n.localize(key);
  return label === key ? path : label;
}

/**
 * Permanently adjust a current resource on an actor.
 * @param {Actor} actor
 * @param {object} resourceEffect Resource entry (resource key / custom key)
 * @param {number} delta
 * @returns {Promise<{ path: string, before: number, after: number } | null>} null when nothing changed
 */
export async function applyResourceDelta(actor, resourceEffect, delta) {
  if (!actor || !delta) return null;
  const path = resolveResourceEffectPath(resourceEffect);
  if (!path) {
    ui.notifications?.warn(
      game.i18n.format('anima.ui.externalEffect.resourceEffect.invalidKey', { key: '' })
    );
    return null;
  }

  if (!foundry.utils.hasProperty(actor, path)) {
    ui.notifications?.warn(
      game.i18n.format('anima.ui.externalEffect.resourceEffect.invalidKey', { key: path })
    );
    return null;
  }

  const before = readCurrentValue(actor, path);
  const after = before + delta;
  await actor.update({ [path]: after });
  return { path, before, after };
}

/**
 * Tell the owners which resource changed (otherwise the change is easy to miss).
 * @param {Actor} actor
 * @param {object} resourceEffect
 * @param {{ path: string, before: number, after: number }} change
 * @param {string} [effectName]
 */
async function announceResourceChange(actor, resourceEffect, change, effectName) {
  const delta = change.after - change.before;
  await whisperToOwners(
    actor,
    `<p>${game.i18n.format('anima.ui.externalEffect.resourceEffect.chat.changed', {
      actor: escapeHtml(actor.name),
      effect: escapeHtml(effectName || '-'),
      resource: escapeHtml(getResourceLabel(resourceEffect, change.path)),
      delta: `${delta > 0 ? '+' : ''}${delta}`,
      before: change.before,
      after: change.after
    })}</p>`
  );
}

/**
 * Apply one resource entry for a given fail margin.
 * @param {Actor} actor
 * @param {object} resourceEffect
 * @param {number} [failMargin=0]
 * @param {{ effectName?: string }} [options]
 */
export async function applyResourceEffect(actor, resourceEffect, failMargin = 0, options = {}) {
  const res = ensureResourceEffect(resourceEffect);
  const delta = resolveResourceEffectDelta(res, failMargin);
  if (!delta) return;
  const change = await applyResourceDelta(actor, res, delta);
  if (change) await announceResourceChange(actor, res, change, options.effectName);
}

/**
 * Apply resourceEffects with timing "once" for a given fail margin.
 * @param {Actor} actor
 * @param {object} definition Ensured applied-effect data (or item.system)
 * @param {number} [failMargin=0]
 * @param {{ effectName?: string }} [options]
 */
export async function applyResourceEffectsOnce(
  actor,
  definition,
  failMargin = 0,
  options = {}
) {
  const list = ensureResourceEffects(definition?.resourceEffects);
  for (const res of list) {
    if (res.timing !== ResourceEffectTimings.ONCE) continue;
    await applyResourceEffect(actor, res, failMargin, options);
  }
}
