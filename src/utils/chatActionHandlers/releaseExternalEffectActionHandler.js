import { removeExternalEffect } from '../../module/effects/applyExternalEffect.js';

export const action = 'animabf-release-external-effect';

/**
 * Chat button sent by `manual` liberation reminders: removes the external effect item
 * (and its linked ActiveEffect) from the affected actor.
 */
export default async function releaseExternalEffectActionHandler(_message, _html, ds) {
  try {
    const actor = ds.actorUuid ? await fromUuid(ds.actorUuid) : null;
    const target = actor?.actor ?? actor;
    if (!target) {
      return ui.notifications?.warn(
        game.i18n.localize('anima.ui.externalEffect.liberation.chat.actorMissing')
      );
    }

    const canRelease =
      game.user.isGM ||
      target.testUserPermission?.(game.user, CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER);
    if (!canRelease) {
      return ui.notifications?.warn(
        game.i18n.localize('anima.ui.externalEffect.liberation.chat.releaseDenied')
      );
    }

    const item = target.items.get(ds.itemId);
    if (!item) {
      return ui.notifications?.info(
        game.i18n.localize('anima.ui.externalEffect.liberation.chat.alreadyReleased')
      );
    }

    const name = item.name;
    await removeExternalEffect(target, item.id);
    ui.notifications?.info(
      game.i18n.format('anima.ui.externalEffect.liberation.chat.freed', {
        actor: target.name,
        effect: name
      })
    );
  } catch (err) {
    console.error('[animabf] release external effect failed', err);
  }
}
