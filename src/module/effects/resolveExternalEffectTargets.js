/**
 * Actors that a chat message button (Resist / Accept) acts on: the actors of the
 * controlled tokens (deduplicated). Non-GM users without a controlled token fall back to
 * their assigned character; the GM gets an empty list (they must select a token).
 *
 * @param {object} params
 * @param {Array<{ actor?: Actor|null }>} params.controlledTokens
 * @param {boolean} params.isGM
 * @param {Actor|null} [params.character] `game.user.character`
 * @returns {Actor[]}
 */
export function resolveExternalEffectTargets({
  controlledTokens,
  isGM,
  character = null
}) {
  const seen = new Set();
  /** @type {Actor[]} */
  const actors = [];
  for (const token of controlledTokens ?? []) {
    const actor = token?.actor;
    if (!actor) continue;
    const key = actor.uuid ?? actor.id ?? actor;
    if (seen.has(key)) continue;
    seen.add(key);
    actors.push(actor);
  }
  if (actors.length) return actors;
  if (!isGM && character) return [character];
  return [];
}
