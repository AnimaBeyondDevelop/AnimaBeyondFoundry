/**
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  const div = document.createElement('div');
  div.textContent = String(value ?? '');
  return div.innerHTML;
}

/**
 * Users who may see / act on messages about an actor: its owners (GMs included).
 * @param {Actor} actor
 * @returns {string[]}
 */
export function getRecipientIds(actor) {
  return game.users
    .filter(u => actor.testUserPermission(u, CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER))
    .map(u => u.id);
}

/**
 * Whisper a message to the owners of an actor.
 * @param {Actor} actor
 * @param {string} content
 */
export async function whisperToOwners(actor, content) {
  await ChatMessage.create({
    content,
    speaker: ChatMessage.getSpeaker({ actor }),
    whisper: getRecipientIds(actor)
  });
}
