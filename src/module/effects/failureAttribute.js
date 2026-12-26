import {
  ensureScaledModifiers,
  ensureScaledStacking,
  ScaledStackingModes
} from '../types/common/effectApplicationCheck.js';

/** Prefix of the custom attribute that stores the fail margin of an applied effect. */
export const FAILURE_ATTRIBUTE_PREFIX = 'fallo';

/** Flag (`flags.animabf.<name>`) of the external effect item that owns the attribute. */
export const FAILURE_ATTR_KEY_FLAG = 'failureAttrKey';

export const CUSTOM_ATTRIBUTE_TYPE_MARKER = '{"type":"CustomAttribute"}';

/**
 * Make a free-form name safe to be part of a custom attribute key that is referenced
 * from an `@path` formula (only `[A-Za-z0-9_]` survives; accents are stripped).
 * @param {unknown} name
 * @returns {string}
 */
export function sanitizeAttributeToken(name) {
  const cleaned = String(name ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9_]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'efecto';
}

/**
 * `fallo_<origin>` when the effect does not stack, `fallo_<origin>_<id>` when it does.
 * @param {{ originName: string, stacking: string, id?: string }} params
 * @returns {string}
 */
export function buildFailureAttributeKey({ originName, stacking, id }) {
  const base = `${FAILURE_ATTRIBUTE_PREFIX}_${sanitizeAttributeToken(originName)}`;
  if (ensureScaledStacking(stacking) !== ScaledStackingModes.STACK) return base;
  const suffix = sanitizeAttributeToken(id ?? '');
  return id ? `${base}_${suffix}` : base;
}

/**
 * Formula (evaluated by `FormulaEvaluator`) giving `amount` per fail interval: at least
 * one interval, then +1 per full `per` points of fail margin stored in the attribute.
 * @param {string} attrKey
 * @param {number} amount
 * @param {number} per
 * @returns {string}
 */
export function buildFailureFormula(attrKey, amount, per) {
  const perValue = Number(per) > 0 ? Number(per) : 10;
  return (
    `(${Number(amount) || 0})*max(1,floor(` +
    `@effects.customAttributes.${attrKey}.numberData/${perValue}))`
  );
}

/**
 * ActiveEffect changes for the fail-scaled modifiers, reading the fail margin from the
 * custom attribute `attrKey`.
 * @param {object[] | unknown} modifiers
 * @param {string} attrKey
 * @returns {object[]}
 */
export function buildScaledModifierChanges(modifiers, attrKey) {
  return ensureScaledModifiers(modifiers)
    .filter(mod => (Number(mod.amount) || 0) !== 0)
    .map(mod => ({
      key: mod.key,
      mode: mod.mode === 'override' ? 5 : 2,
      type: mod.mode,
      value: buildFailureFormula(attrKey, mod.amount, mod.per),
      priority: null
    }));
}

/**
 * Custom attribute node holding a fail margin (not editable by non-GM users).
 * @param {string} key
 * @param {number} failMargin
 * @returns {object}
 */
export function buildFailureAttributeNode(key, failMargin) {
  return {
    __type: CUSTOM_ATTRIBUTE_TYPE_MARKER,
    key,
    dataType: 'number',
    stringData: '',
    boolData: false,
    numberData: Math.max(0, Number(failMargin) || 0),
    locked: true
  };
}

/**
 * @param {object | null | undefined} item
 * @returns {string}
 */
export function getFailureAttrKey(item) {
  return String(item?.flags?.animabf?.[FAILURE_ATTR_KEY_FLAG] ?? '');
}

/**
 * External effect items of an actor that own the given failure attribute.
 * @param {{ items?: Iterable<object> } | null | undefined} actor
 * @param {string} attrKey
 * @param {{ excludeItemId?: string }} [options]
 * @returns {object[]}
 */
export function findItemsOwningFailureAttribute(actor, attrKey, { excludeItemId } = {}) {
  if (!actor?.items || !attrKey) return [];
  return [...actor.items].filter(
    item =>
      item.type === 'externalEffect' &&
      item.id !== excludeItemId &&
      getFailureAttrKey(item) === attrKey
  );
}

/**
 * Outcome of applying a non-stacking effect over an existing one.
 * @param {{ stacking: string, previousFailMargin: number | null, failMargin: number }} params
 * @returns {'apply' | 'replace' | 'skip'}
 *   `apply`: nothing to replace; `replace`: remove the previous then apply; `skip`: keep the previous.
 */
export function resolveNonStackingConflict({ stacking, previousFailMargin, failMargin }) {
  const mode = ensureScaledStacking(stacking);
  if (mode === ScaledStackingModes.STACK || previousFailMargin == null) return 'apply';
  if (mode === ScaledStackingModes.KEEP_HIGHEST) {
    return (Number(failMargin) || 0) > (Number(previousFailMargin) || 0)
      ? 'replace'
      : 'skip';
  }
  return 'replace';
}

/**
 * Remove the failure attribute owned by `item` from `actor`, unless another external
 * effect still references the same key.
 * @param {object | null | undefined} actor
 * @param {object | null | undefined} item
 * @returns {Promise<boolean>} true if the attribute was deleted
 */
export async function removeFailureAttributeForItem(actor, item) {
  const key = getFailureAttrKey(item);
  if (!actor || !key) return false;
  if (findItemsOwningFailureAttribute(actor, key, { excludeItemId: item.id }).length) {
    return false;
  }
  if (!actor.system?.effects?.customAttributes?.[key]) return false;

  await actor.update({ [`system.effects.customAttributes.-=${key}`]: null });
  return true;
}
