/**
 * Pick, among `combats`, the started combat the actor takes part in. `preferredId` (the
 * combat of the viewed scene) wins when several match.
 *
 * Pure: takes plain data so it can be tested without Foundry.
 *
 * @param {Iterable<{ id: string, started?: boolean, combatants?: Iterable<{ actor?: { uuid?: string, id?: string } }> }>} combats
 * @param {{ uuid?: string, id?: string }|null|undefined} actor
 * @param {string|null} [preferredId]
 * @returns {object|null}
 */
export function pickActorCombat(combats, actor, preferredId = null) {
  if (!actor) return null;
  const matches = [];
  for (const combat of combats ?? []) {
    if (!combat?.started) continue;
    const takesPart = [...(combat.combatants ?? [])].some(combatant => {
      const other = combatant?.actor;
      if (!other) return false;
      if (actor.uuid && other.uuid) return other.uuid === actor.uuid;
      return !!actor.id && other.id === actor.id;
    });
    if (takesPart) matches.push(combat);
  }
  return matches.find(c => c.id === preferredId) ?? matches[0] ?? null;
}

/**
 * Started combat the actor fights in (not necessarily the one of the viewed scene).
 * @param {Actor} actor
 * @returns {Combat|null}
 */
export function findActorCombat(actor) {
  return pickActorCombat(game.combats?.contents ?? [], actor, game.combat?.id ?? null);
}
