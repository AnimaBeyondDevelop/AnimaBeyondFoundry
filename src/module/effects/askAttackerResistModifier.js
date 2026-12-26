import { openModDialog } from '../utils/dialogs/openSimpleInputDialog.js';
import { pickExternalEffectExecutor } from './pickExternalEffectExecutor.js';

const SOCKET_NAME = 'system.animabf';
export const ASK_ATTACKER_MOD_SOCKET_OP = 'askAttackerResistModifier';
export const ASK_ATTACKER_MOD_REPLY_OP = 'askAttackerResistModifierReply';

/** How long the defender waits for the attacker's mod dialog before falling back to 0. */
const ASK_ATTACKER_MOD_TIMEOUT_MS = 120000;

/** @type {Map<string, { resolve: (value: number) => void, timeoutId: ReturnType<typeof setTimeout> }>} */
const pendingRequests = new Map();

/**
 * @param {Actor} actor
 * @returns {(user: User) => boolean}
 */
function ownerChecker(actor) {
  return user =>
    !!actor?.testUserPermission?.(user, CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER);
}

/**
 * Resolve a numeric modifier from a dialog reply.
 * @param {unknown} raw
 * @returns {number}
 */
function toModifier(raw) {
  const value = Number(raw);
  return Number.isFinite(value) ? value : 0;
}

/**
 * @param {string} [title]
 * @returns {Promise<number>}
 */
async function askModifierLocal(title = '') {
  const raw = await openModDialog({ title, resolveOnClose: true });
  return toModifier(raw);
}

/**
 * Ask the attacker's owner for a roll modifier (each user enters their own).
 * Falls back to a local dialog when there is no attacker or the current user owns them.
 *
 * @param {object} params
 * @param {Actor} [params.attackerActor]
 * @param {string} [params.effectName]
 * @returns {Promise<number>}
 */
export async function askAttackerResistModifier({ attackerActor, effectName = '' } = {}) {
  const title = game.i18n.format('anima.ui.externalEffect.resist.askAttackerMod.title', {
    name: effectName || attackerActor?.name || ''
  });

  if (!attackerActor) {
    return askModifierLocal(title);
  }

  const users = Array.from(game.users ?? []);
  const executorId = pickExternalEffectExecutor({
    users,
    currentUserId: game.user.id,
    isOwner: ownerChecker(attackerActor)
  });

  if (!executorId || executorId === game.user.id) {
    return askModifierLocal(title);
  }

  const requestId = foundry.utils.randomID();
  const executorName = game.users.get(executorId)?.name ?? '';

  ui.notifications?.info(
    game.i18n.format('anima.ui.externalEffect.resist.askAttackerMod.waiting', {
      user: executorName
    })
  );

  return new Promise(resolve => {
    const timeoutId = setTimeout(() => {
      pendingRequests.delete(requestId);
      resolve(0);
    }, ASK_ATTACKER_MOD_TIMEOUT_MS);

    pendingRequests.set(requestId, {
      resolve: value => {
        clearTimeout(timeoutId);
        pendingRequests.delete(requestId);
        resolve(toModifier(value));
      },
      timeoutId
    });

    game.socket.emit(SOCKET_NAME, {
      op: ASK_ATTACKER_MOD_SOCKET_OP,
      userId: executorId,
      payload: {
        requestId,
        replyToUserId: game.user.id,
        title,
        attackerUuid: attackerActor.uuid ?? null
      }
    });
  });
}

/**
 * Handle ask / reply messages for the attacker resist modifier.
 * Call once on `ready` (alongside the other external-effect sockets).
 */
export function registerAskAttackerResistModifierSocket() {
  game.socket.on(SOCKET_NAME, async message => {
    if (!message) return;

    if (message.op === ASK_ATTACKER_MOD_REPLY_OP) {
      if (message.userId !== game.user.id) return;
      const { requestId, modifier } = message.payload ?? {};
      const pending = requestId ? pendingRequests.get(requestId) : null;
      if (!pending) return;
      pending.resolve(modifier);
      return;
    }

    if (message.op !== ASK_ATTACKER_MOD_SOCKET_OP) return;
    if (message.userId !== game.user.id) return;

    const { requestId, replyToUserId, title } = message.payload ?? {};
    if (!requestId || !replyToUserId) return;

    let modifier = 0;
    try {
      modifier = await askModifierLocal(title || '');
    } catch (err) {
      console.error('[animabf] askAttackerResistModifier dialog error', err);
    }

    game.socket.emit(SOCKET_NAME, {
      op: ASK_ATTACKER_MOD_REPLY_OP,
      userId: replyToUserId,
      payload: { requestId, modifier }
    });
  });
}
