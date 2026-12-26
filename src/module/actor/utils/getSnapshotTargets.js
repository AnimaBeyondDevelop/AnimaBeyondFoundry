export function getSnapshotTargets(user = game.user) {
  return Array.from(user?.targets ?? [])
    .map(t => {
      const tok = t?.document ?? t;

      const actorUuid = tok?.actor?.id ?? tok?.actorId ?? '';
      // Prefer UUID; fallback to id
      const tokenUuid = tok?.uuid ?? tok?.document?.uuid ?? tok?.id ?? '';
      const label = tok?.name ?? tok?.actor?.name ?? '';

      return actorUuid && tokenUuid
        ? { actorUuid, tokenUuid, state: 'pending', label, updatedAt: Date.now() }
        : null;
    })
    .filter(Boolean);
}

/**
 * Actors of the tokens currently targeted by the user (deduplicated by uuid).
 * Unlike `getSnapshotTargets` this returns real Actor documents.
 * @param {User} [user]
 * @returns {Actor[]}
 */
export function getTargetActors(user = game.user) {
  const seen = new Set();
  /** @type {Actor[]} */
  const actors = [];
  for (const t of Array.from(user?.targets ?? [])) {
    const actor = t?.actor ?? t?.document?.actor ?? null;
    if (!actor) continue;
    const key = actor.uuid ?? actor.id;
    if (seen.has(key)) continue;
    seen.add(key);
    actors.push(actor);
  }
  return actors;
}
