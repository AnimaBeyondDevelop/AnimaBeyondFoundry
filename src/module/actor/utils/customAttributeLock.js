export const CUSTOM_ATTRIBUTES_PATH_PREFIX = 'system.effects.customAttributes.';

/**
 * @param {unknown} attribute Raw / inflated custom attribute node.
 * @returns {boolean}
 */
export function isCustomAttributeLocked(attribute) {
  const locked = attribute?.locked;
  return locked === true || locked === 'true' || locked === 1;
}

/**
 * A locked custom attribute can only be edited or deleted by a GM.
 * @param {unknown} attribute
 * @param {{ isGM?: boolean } | null | undefined} user
 * @returns {boolean}
 */
export function canUserModifyCustomAttribute(attribute, user) {
  return !isCustomAttributeLocked(attribute) || !!user?.isGM;
}

/**
 * Same check, resolved from an actor and a `system.effects.customAttributes.<key>` path.
 * Paths outside the custom attributes always pass.
 * @param {object | null | undefined} actor
 * @param {string} systemPath
 * @param {{ isGM?: boolean } | null | undefined} user
 * @returns {boolean}
 */
export function canUserModifyCustomAttributeAtPath(actor, systemPath, user) {
  const path = String(systemPath ?? '');
  if (!path.startsWith(CUSTOM_ATTRIBUTES_PATH_PREFIX)) return true;

  const key = path.slice(CUSTOM_ATTRIBUTES_PATH_PREFIX.length).split('.')[0];
  const attribute = actor?.system?.effects?.customAttributes?.[key];
  return canUserModifyCustomAttribute(attribute, user);
}
