/**
 * Build the `system.effectData` payload from an ActiveEffect document/plain object.
 * Keeps only the fields the effect Item persists (not AE document ids/origin).
 *
 * @param {ActiveEffect|object} activeEffect
 * @returns {{icon: string, disabled: boolean, changes: object[], duration: object, transfer: boolean, flags: object}}
 */
export function buildEffectDataFromActiveEffect(activeEffect) {
  const data = activeEffect?.toObject?.() ?? activeEffect ?? {};
  const clone = value => {
    // `globalThis.` so the helper also works outside Foundry (unit tests).
    const deepClone = globalThis.foundry?.utils?.deepClone;
    if (typeof deepClone === 'function') return deepClone(value);
    return structuredClone(value);
  };

  return {
    icon: data.icon ?? data.img ?? 'icons/svg/aura.svg',
    disabled: data.disabled ?? true,
    changes: Array.isArray(data.changes) ? clone(data.changes) : [],
    duration:
      data.duration && typeof data.duration === 'object' ? clone(data.duration) : {},
    transfer: false,
    flags: data.flags && typeof data.flags === 'object' ? clone(data.flags) : {}
  };
}
