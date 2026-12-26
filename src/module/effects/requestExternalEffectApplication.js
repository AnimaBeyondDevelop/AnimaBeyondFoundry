import { promptExternalEffectApplication } from './applyExternalEffect.js';
import { pickExternalEffectExecutor } from './pickExternalEffectExecutor.js';
import { isExternalEffectPromptEnabled } from './externalEffectPromptSetting.js';
import { PERIODIC_SOCKET_OP, runPeriodicResist } from './periodicExternalEffect.js';
import {
  REMOVE_EFFECTS_SOCKET_OP,
  removeExternalEffectsByRequest
} from './removeSpellEffects.js';

const SOCKET_NAME = 'system.animabf';
const SOCKET_OP = 'applyExternalEffect';

/**
 * @param {Actor} actor
 * @returns {(user: User) => boolean}
 */
function ownerChecker(actor) {
  return user =>
    !!actor?.testUserPermission?.(user, CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER);
}

/**
 * Ask the right user to run the accept/resist flow for each target.
 *
 * A player cannot create items on actors they do not own, and the accept/resist decision
 * belongs to the owner of the target, so the request is sent through the system socket
 * to the target's active owner (fallback: the GM). The local client runs it directly when
 * it is the chosen executor.
 *
 * @param {object} params
 * @param {object} params.definition `appliedEffect` definition.
 * @param {Actor[]} params.targets
 * @param {Actor} [params.attackerActor]
 * @param {number} [params.margin]
 * @param {number|null|undefined} [params.damagePercentage] Combat damage % when applied onHit.
 * @param {string} [params.effectName]
 * @param {string} [params.sourceUuid]
 * @param {'accept'|'resist'|null} [params.decision] Pre-made choice (chat message buttons):
 *   skips the accept/resist popup. Null shows the popup.
 * @param {boolean} [params.bypassPromptSetting] Run even if the world setting turned the
 *   automatic accept/resist popup off (explicit requests from the chat message).
 * @returns {Promise<void>}
 */
export async function requestExternalEffectApplication({
  definition,
  targets,
  attackerActor,
  margin = 0,
  damagePercentage = null,
  effectName,
  sourceUuid,
  decision = null,
  bypassPromptSetting = false
}) {
  if (!bypassPromptSetting && !isExternalEffectPromptEnabled()) return;

  const list = (targets ?? []).filter(Boolean);
  const users = Array.from(game.users ?? []);

  for (const target of list) {
    const executorId = pickExternalEffectExecutor({
      users,
      currentUserId: game.user.id,
      isOwner: ownerChecker(target)
    });

    if (!executorId) {
      ui.notifications?.warn(
        game.i18n.format('anima.ui.externalEffect.request.noExecutor', {
          name: target.name
        })
      );
      continue;
    }

    if (executorId === game.user.id) {
      await promptExternalEffectApplication({
        definition,
        targets: [target],
        attackerActor,
        margin,
        damagePercentage,
        effectName,
        sourceUuid,
        decision
      });
      continue;
    }

    game.socket.emit(SOCKET_NAME, {
      op: SOCKET_OP,
      userId: executorId,
      payload: {
        definition,
        targetUuid: target.uuid,
        attackerUuid: attackerActor?.uuid ?? null,
        margin,
        damagePercentage:
          damagePercentage === null || damagePercentage === undefined
            ? null
            : Number(damagePercentage) || 0,
        effectName: effectName ?? '',
        sourceUuid: sourceUuid ?? '',
        decision
      }
    });

    ui.notifications?.info(
      game.i18n.format('anima.ui.externalEffect.request.sent', {
        name: target.name,
        user: game.users.get(executorId)?.name ?? ''
      })
    );
  }
}

/**
 * Listen for requests addressed to this user and run the flow locally.
 * Call once on `ready`.
 */
export function registerExternalEffectSocket() {
  game.socket.on(SOCKET_NAME, async message => {
    if (!message || message.userId !== game.user.id) return;

    if (message.op === PERIODIC_SOCKET_OP) {
      try {
        await runPeriodicResist(message.payload ?? {});
      } catch (err) {
        console.error('[animabf] periodic external effect socket error', err);
      }
      return;
    }

    if (message.op === REMOVE_EFFECTS_SOCKET_OP) {
      try {
        await removeExternalEffectsByRequest(message.payload ?? {});
      } catch (err) {
        console.error('[animabf] remove external effects socket error', err);
      }
      return;
    }

    if (message.op !== SOCKET_OP) return;

    const { payload } = message;
    if (!payload?.targetUuid) return;

    try {
      const target = await fromUuid(payload.targetUuid);
      const actor = target?.actor ?? target;
      if (!actor) return;

      const attacker = payload.attackerUuid ? await fromUuid(payload.attackerUuid) : null;

      await promptExternalEffectApplication({
        definition: payload.definition,
        targets: [actor],
        attackerActor: attacker?.actor ?? attacker ?? undefined,
        margin: payload.margin ?? 0,
        damagePercentage:
          payload.damagePercentage === undefined ? null : payload.damagePercentage,
        effectName: payload.effectName || undefined,
        sourceUuid: payload.sourceUuid || undefined,
        decision: payload.decision ?? null
      });
    } catch (err) {
      console.error('[animabf] applyExternalEffect socket error', err);
    }
  });
}
