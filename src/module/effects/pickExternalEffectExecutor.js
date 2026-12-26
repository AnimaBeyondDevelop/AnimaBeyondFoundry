/**
 * Decide which connected user must run the accept/resist flow and create the
 * `externalEffect` item for a target actor.
 *
 * Priority:
 *  1. The current user, when they are an active non-GM owner of the actor.
 *  2. Any other active non-GM owner (the player decides over their own character).
 *  3. The current user, when they are a GM.
 *  4. Any active GM.
 *  5. null (nobody can run it).
 *
 * Pure function: ownership is injected so it can be unit tested without Foundry.
 *
 * @param {object} params
 * @param {{ id: string, active?: boolean, isGM?: boolean }[]} params.users
 * @param {string} params.currentUserId
 * @param {(user: { id: string }) => boolean} params.isOwner
 * @returns {string|null} user id, or null
 */
export function pickExternalEffectExecutor({ users, currentUserId, isOwner }) {
  const list = Array.isArray(users) ? users : [];
  const current = list.find(u => u.id === currentUserId);

  const playerOwners = list.filter(u => u.active && !u.isGM && isOwner(u));
  if (current && playerOwners.some(u => u.id === current.id)) return current.id;
  if (playerOwners.length) return playerOwners[0].id;

  if (current?.isGM) return current.id;

  const gm = list.find(u => u.active && u.isGM);
  return gm?.id ?? null;
}
