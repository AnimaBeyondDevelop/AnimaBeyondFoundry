import { requestExternalEffectApplication } from '../../module/effects/requestExternalEffectApplication.js';
import { resolveExternalEffectTargets } from '../../module/effects/resolveExternalEffectTargets.js';

/**
 * Chat buttons of the effect message posted when something with an applied effect is cast.
 * They act on the controlled tokens (fallback: the user's character) and bypass the
 * "automatic popup" setting, since the click is an explicit request.
 */
async function handle(decision, message) {
  try {
    const data = message?.flags?.animabf?.externalEffect;
    if (!data?.definition) return;

    const targets = resolveExternalEffectTargets({
      controlledTokens: canvas?.tokens?.controlled ?? [],
      isGM: game.user.isGM,
      character: game.user.character
    });

    if (!targets.length) {
      return ui.notifications?.warn(
        game.i18n.localize('anima.ui.externalEffect.message.noTargets')
      );
    }

    const attacker = data.attackerUuid ? await fromUuid(data.attackerUuid) : null;

    await requestExternalEffectApplication({
      definition: data.definition,
      targets,
      attackerActor: attacker?.actor ?? attacker ?? undefined,
      margin: data.margin ?? 0,
      effectName: data.effectName || undefined,
      sourceUuid: data.sourceUuid || undefined,
      decision,
      bypassPromptSetting: true
    });
  } catch (err) {
    console.error('[animabf] external effect message action failed', err);
  }
}

export const handlers = {
  'animabf-resist-external-effect': (message, _html, _ds) => handle('resist', message),
  'animabf-accept-external-effect': (message, _html, _ds) => handle('accept', message)
};
