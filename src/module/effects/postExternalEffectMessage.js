import { Templates } from '../utils/constants.js';
import { getChatVisibilityOptions } from '../utils/chatVisibility.js';
import { inspectAppliedEffectDefinition } from './buildAttackEffectPayload.js';
import { buildExternalEffectMessageData } from './externalEffectMessageData.js';

export { buildExternalEffectMessageData };

/** `flags.animabf.kind` of the effect chat message. */
export const EXTERNAL_EFFECT_MESSAGE_KIND = 'externalEffect';

/**
 * Post a chat card describing an applied effect right when something that carries it is
 * cast. The data rows are owner/GM only (`data-requires-permission="owner"`, resolved on
 * the speaker); the title and the Resist / Accept buttons are visible to everybody so
 * anyone can resolve the effect by hand if the automatic flow failed.
 *
 * @param {object} params
 * @param {Actor} params.actor Caster (chat speaker).
 * @param {object} params.definition `appliedEffect` definition.
 * @param {string} [params.effectName]
 * @param {string} [params.sourceUuid]
 * @param {number} [params.margin] Margin used to evaluate scaled values.
 * @returns {Promise<ChatMessage|null>} null when there is nothing to announce.
 */
export async function postExternalEffectMessage({
  actor,
  definition,
  effectName,
  sourceUuid,
  margin = 0
}) {
  if (!actor) return null;

  const { applied, hasContent } = inspectAppliedEffectDefinition(definition);
  if (!hasContent) return null;

  const name =
    effectName ||
    applied.effect?.name ||
    game.i18n.localize('anima.ui.effects.externalEffectsList.unnamed');

  const data = buildExternalEffectMessageData(applied, {
    margin,
    localize: key => game.i18n.localize(key)
  });

  const render = foundry.applications?.handlebars?.renderTemplate ?? renderTemplate;
  const content = await render(Templates.Chat.ExternalEffect, {
    name,
    margin,
    hasResist: data.hasResist,
    output: data.output,
    rows: data.rows
  });

  return ChatMessage.create({
    user: game.user.id,
    content,
    speaker: ChatMessage.getSpeaker({ actor }),
    ...getChatVisibilityOptions(),
    flags: {
      animabf: {
        kind: EXTERNAL_EFFECT_MESSAGE_KIND,
        externalEffect: {
          definition: applied,
          effectName: name,
          sourceUuid: sourceUuid ?? '',
          margin: Number(margin) || 0,
          attackerUuid: actor.uuid ?? null
        }
      }
    }
  });
}

/**
 * Public message when an effect lands on an actor: the effect name, the actor and the
 * narrative `output` text. Nothing is posted when the text is empty.
 * @param {object} params
 * @param {Actor} params.actor Target the effect landed on.
 * @param {string} [params.effectName]
 * @param {string} [params.output]
 * @returns {Promise<ChatMessage|null>}
 */
export async function postExternalEffectOutputMessage({ actor, effectName, output }) {
  const text = typeof output === 'string' ? output.trim() : '';
  if (!actor || !text) return null;

  const name =
    effectName || game.i18n.localize('anima.ui.effects.externalEffectsList.unnamed');

  const render = foundry.applications?.handlebars?.renderTemplate ?? renderTemplate;
  const content = await render(Templates.Chat.ExternalEffectOutput, {
    name,
    actor: actor.name ?? '',
    output: text
  });

  return ChatMessage.create({
    user: game.user.id,
    content,
    speaker: ChatMessage.getSpeaker({ actor }),
    ...getChatVisibilityOptions()
  });
}
