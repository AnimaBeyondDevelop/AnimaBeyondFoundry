/**
 * How many copies of the same effect an actor may have, stored on the ActiveEffect
 * (`flags.animabf.maxStacks` / `stackOverflow` / `stackKey`).
 */

/**
 * What to do when the actor already has `maxStacks` copies of this effect.
 * @readonly
 * @enum {string}
 */
export const StackOverflowModes = {
  SKIP: 'skip',
  REPLACE_OLDEST: 'replaceOldest',
  KEEP_HIGHEST: 'keepHighest'
};

/**
 * @param {unknown} raw
 * @returns {number} Integer >= 0; 0 means unlimited.
 */
export function ensureMaxStacks(raw) {
  const n = Math.floor(Number(raw) || 0);
  return n > 0 ? n : 0;
}

/**
 * @param {unknown} raw
 * @returns {string} One of {@link StackOverflowModes}
 */
export function ensureStackOverflow(raw) {
  return Object.values(StackOverflowModes).includes(raw)
    ? /** @type {string} */ (raw)
    : StackOverflowModes.SKIP;
}

/**
 * @param {object|null|undefined} flags `flags` of an AE or `flags.animabf` itself
 * @returns {{ maxStacks: number, stackOverflow: string, stackKey: string }}
 */
export function readEffectStackConfig(flags) {
  const animabf = flags?.animabf && typeof flags.animabf === 'object' ? flags.animabf : flags;
  const source = animabf && typeof animabf === 'object' ? animabf : {};
  return {
    maxStacks: ensureMaxStacks(source.maxStacks),
    stackOverflow: ensureStackOverflow(source.stackOverflow),
    stackKey: String(source.stackKey ?? '').trim()
  };
}

/**
 * Identity used to count copies: explicit `stackKey` on the AE, otherwise the effect name.
 *
 * @param {{ stackKey?: string, effectName?: string }} params
 * @returns {string}
 */
export function buildEffectStackKey({ stackKey, effectName } = {}) {
  const explicit = String(stackKey ?? '').trim();
  if (explicit) return explicit;
  const name = String(effectName ?? '').trim();
  return `name:${name || 'efecto'}`;
}

/**
 * One copy of an effect already on the actor.
 * @typedef {object} EffectStackGroup
 * @property {string} applicationId Item id (one item = one copy)
 * @property {number} failMargin
 * @property {number} appliedAt
 * @property {string[]} itemIds
 */

/**
 * @param {object} item
 * @returns {string}
 */
export function readItemStackKey(item) {
  const itemFlags = item?.flags?.animabf ?? {};
  if (itemFlags.stackKey) return String(itemFlags.stackKey);
  const aeFlags =
    item?.system?.effect?.flags ?? item?.system?.effectData?.flags ?? {};
  const config = readEffectStackConfig(aeFlags);
  const effectName = item?.system?.effect?.name || item?.name;
  return buildEffectStackKey({ stackKey: config.stackKey, effectName });
}

/**
 * Items `effect` and `externalEffect` of the actor that share `stackKey`.
 * Each item is one copy.
 *
 * @param {{ items?: Iterable<object> } | Iterable<object> | null | undefined} actorOrItems
 * @param {string} stackKey
 * @returns {EffectStackGroup[]}
 */
export function groupEffectStacks(actorOrItems, stackKey) {
  if (!stackKey) return [];
  const items = actorOrItems?.items
    ? [...actorOrItems.items]
    : Array.isArray(actorOrItems)
      ? actorOrItems
      : actorOrItems
        ? [...actorOrItems]
        : [];

  /** @type {EffectStackGroup[]} */
  const groups = [];
  for (const item of items) {
    if (item?.type !== 'externalEffect' && item?.type !== 'effect') continue;
    if (readItemStackKey(item) !== stackKey) continue;
    const flags = item.flags?.animabf ?? {};
    const id = String(item.id || '');
    if (!id) continue;
    groups.push({
      applicationId: id,
      failMargin: Number(flags.failMargin) || 0,
      appliedAt: Number(flags.appliedAt) || Number(item._stats?.createdTime) || 0,
      itemIds: [id]
    });
  }
  return groups;
}

/**
 * @param {object} params
 * @param {number} params.maxStacks
 * @param {string} params.mode {@link StackOverflowModes}
 * @param {EffectStackGroup[]} params.groups
 * @param {number} params.failMargin
 * @returns {{ action: 'apply'|'skip'|'replace', replaceApplicationIds: string[] }}
 */
export function resolveStackOverflow({ maxStacks, mode, groups, failMargin }) {
  const cap = ensureMaxStacks(maxStacks);
  if (cap <= 0) return { action: 'apply', replaceApplicationIds: [] };

  const list = Array.isArray(groups) ? [...groups] : [];
  const overflow = list.length - cap + 1;
  if (overflow <= 0) return { action: 'apply', replaceApplicationIds: [] };

  const overflowMode = ensureStackOverflow(mode);

  if (overflowMode === StackOverflowModes.SKIP) {
    return { action: 'skip', replaceApplicationIds: [] };
  }

  if (overflowMode === StackOverflowModes.KEEP_HIGHEST) {
    const newMargin = Number(failMargin) || 0;
    const weaker = list
      .filter(group => (Number(group.failMargin) || 0) < newMargin)
      .sort((a, b) => {
        const marginDiff = (Number(a.failMargin) || 0) - (Number(b.failMargin) || 0);
        if (marginDiff !== 0) return marginDiff;
        return (Number(a.appliedAt) || 0) - (Number(b.appliedAt) || 0);
      });
    if (weaker.length < overflow) {
      return { action: 'skip', replaceApplicationIds: [] };
    }
    return {
      action: 'replace',
      replaceApplicationIds: weaker.slice(0, overflow).map(group => group.applicationId)
    };
  }

  const oldest = [...list].sort(
    (a, b) => (Number(a.appliedAt) || 0) - (Number(b.appliedAt) || 0)
  );
  return {
    action: 'replace',
    replaceApplicationIds: oldest.slice(0, overflow).map(group => group.applicationId)
  };
}
