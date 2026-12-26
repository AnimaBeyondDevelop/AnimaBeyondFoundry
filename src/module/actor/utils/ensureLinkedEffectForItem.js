// /module/actor/utils/ensureLinkedEffectForItem.js
import { findEffectLinkedToItem } from './findEffectLinkedToItem.js';

/**
 * Ensure the actor has an ActiveEffect document linked to the given system
 * "effect" or "externalEffect" Item. If one already exists (matched via
 * findEffectLinkedToItem) it is returned unchanged; otherwise a fresh AE is
 * created from the item's effect payload.
 *
 * @param {object} actor  Foundry Actor (or token actor).
 * @param {object} item   Foundry Item of type 'effect' or 'externalEffect'.
 * @returns {Promise<object|null>} The linked AE, or null on failure.
 */
export async function ensureLinkedEffectForItem(actor, item) {
  if (!actor || !item) return null;

  // Creating an item fires the `createItem` hook (which calls this) while the creator
  // calls it too. Concurrent calls for the same item must share one creation, or the
  // item ends up with two ActiveEffects and its changes apply twice.
  const key = `${actor.uuid ?? actor.id}|${item.uuid ?? item.id}`;
  const running = IN_FLIGHT.get(key);
  if (running) return running;

  const promise = createLinkedEffectIfMissing(actor, item).finally(() =>
    IN_FLIGHT.delete(key)
  );
  IN_FLIGHT.set(key, promise);
  return promise;
}

/** @type {Map<string, Promise<object|null>>} */
const IN_FLIGHT = new Map();

async function createLinkedEffectIfMissing(actor, item) {
  const existing = findEffectLinkedToItem(actor, item);
  if (existing) return existing;

  const isExternal = item.type === 'externalEffect';
  const rawBaseData = isExternal
    ? item.system?.effect ?? {}
    : item.system?.effectData ?? {};
  // Drop any stale origin baked into stored data; the new AE must point at
  // the current item's uuid.
  const { origin, ...baseData } = rawBaseData;

  const active = isExternal ? item.system?.active !== false : !!item.system?.active;

  const data = foundry.utils.mergeObject(
    {
      name: baseData.name || item.name,
      icon: item.img || baseData.icon || 'icons/svg/aura.svg',
      disabled: !active,
      origin: item.uuid,
      transfer: false,
      flags: {
        ...(baseData.flags ?? {}),
        animabf: {
          ...(baseData.flags?.animabf ?? {}),
          ...(isExternal ? { external: true } : {})
        }
      }
    },
    { ...baseData, transfer: false },
    { inplace: false }
  );

  const [created] = await actor.createEmbeddedDocuments('ActiveEffect', [data]);
  return created ?? null;
}
