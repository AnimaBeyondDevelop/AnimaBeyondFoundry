import { ABFItems } from '../items/ABFItems.js';
import { applyResourceEffect } from './applyResourceEffects.js';
import {
  askResistModifier,
  postExternalEffectResistMessages,
  removeExternalEffect,
  resolveAcceptedFailMargin,
  resolveAcceptResistChoice,
  resolveExternalEffectResist
} from './applyExternalEffect.js';
import { escapeHtml, whisperToOwners } from './effectChat.js';
import { getFailureAttrKey } from './failureAttribute.js';
import { pickExternalEffectExecutor } from './pickExternalEffectExecutor.js';
import { isExternalEffectPromptEnabled } from './externalEffectPromptSetting.js';
import { resolveRerollOutcome } from './resourceEffectRounds.js';
import {
  buildLiberationResistDefinition,
  ensureAppliedExternalEffect,
  ensureEffectLiberation,
  ensureResourceEffects
} from '../types/common/effectApplicationCheck.js';

const FLAG_SCOPE = 'animabf';
const SOCKET_NAME = 'system.animabf';
export const PERIODIC_SOCKET_OP = 'periodicExternalEffect';

/** @enum {string} */
export const PeriodicResistKinds = {
  RESOURCE_REROLL: 'resourceReroll',
  LIBERATION: 'liberation'
};

/**
 * @param {string|null|undefined} uuid
 * @returns {Promise<Actor|null>}
 */
async function resolveAttacker(uuid) {
  if (!uuid) return null;
  try {
    const doc = await fromUuid(uuid);
    return doc?.actor ?? doc ?? null;
  } catch (_err) {
    return null;
  }
}

/**
 * `fallo_*` attribute of the item takes the margin of the latest reroll.
 * @param {Actor} actor
 * @param {Item} item
 * @param {number} failMargin
 */
async function updateFailureAttribute(actor, item, failMargin) {
  const key = getFailureAttrKey(item);
  if (!key || !actor.system?.effects?.customAttributes?.[key]) return;
  await actor.update({
    [`system.effects.customAttributes.${key}.numberData`]: Math.max(0, failMargin)
  });
}

/**
 * @param {Actor} actor
 * @param {Item} item
 */
async function announceFreed(actor, item, i18nKey) {
  await whisperToOwners(
    actor,
    `<p>${game.i18n.format(i18nKey, {
      actor: escapeHtml(actor.name),
      effect: escapeHtml(item.name)
    })}</p>`
  );
}

/**
 * Ask the right user to roll (or accept) a periodic resist of an effect: the owner of the
 * affected actor decides and rolls, like on the first application. The GM only detects
 * that the roll is due.
 *
 * @param {object} params
 * @param {Actor} params.actor Affected actor
 * @param {Item} params.item `externalEffect` item
 * @param {string} params.kind {@link PeriodicResistKinds}
 * @param {number} [params.resIndex] Resource entry (kind=resourceReroll)
 * @returns {Promise<{ released: boolean }>} `released` is only known when the roll ran on
 *   this client (a request sent to another user reports `false`).
 */
export async function requestPeriodicResist({ actor, item, kind, resIndex = 0 }) {
  const executorId = pickExternalEffectExecutor({
    users: Array.from(game.users ?? []),
    currentUserId: game.user.id,
    isOwner: user => !!actor?.testUserPermission?.(user, CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER)
  });

  const payload = { actorUuid: actor.uuid, itemId: item.id, kind, resIndex };

  if (!executorId) {
    ui.notifications?.warn(
      game.i18n.format('anima.ui.externalEffect.request.noExecutor', { name: actor.name })
    );
    return { released: false };
  }

  if (executorId === game.user.id) return runPeriodicResist(payload);

  game.socket.emit(SOCKET_NAME, {
    op: PERIODIC_SOCKET_OP,
    userId: executorId,
    payload
  });
  return { released: false };
}

/**
 * Executor side of {@link requestPeriodicResist}.
 * @param {{ actorUuid: string, itemId: string, kind: string, resIndex?: number }} payload
 * @returns {Promise<{ released: boolean }>}
 */
export async function runPeriodicResist({ actorUuid, itemId, kind, resIndex = 0 }) {
  const doc = await fromUuid(actorUuid);
  const actor = doc?.actor ?? doc;
  const item = actor?.items?.get(itemId);
  if (!actor || !item || item.type !== ABFItems.EXTERNAL_EFFECT) return { released: false };

  const flags = item.flags?.[FLAG_SCOPE] ?? {};
  const attacker = await resolveAttacker(flags.attackerUuid);
  const margin = Number(flags.attackMargin) || 0;
  const isLiberation = kind === PeriodicResistKinds.LIBERATION;

  /** @type {object|undefined} */
  let res;
  let definition;
  let variant;
  let summaryName;
  if (isLiberation) {
    const liberation = ensureEffectLiberation(item.system?.liberation);
    definition = buildLiberationResistDefinition(liberation, item.system);
    variant = 'liberation';
    summaryName = game.i18n.format('anima.ui.externalEffect.liberation.chat.summaryName', {
      effect: item.name
    });
  } else {
    res = ensureResourceEffects(item.system?.resourceEffects)[resIndex];
    if (!res) return { released: false };
    definition = item.system;
    variant = 'resourceTick';
    summaryName = game.i18n.format(
      'anima.ui.externalEffect.resourceEffect.reroll.summaryName',
      { effect: item.name }
    );
  }

  const promptEnabled = isExternalEffectPromptEnabled();
  /** @type {{ choice: string|null, defenderCharacteristic: string|null, attackerCharacteristic: string|null }} */
  let decision = {
    choice: 'resist',
    defenderCharacteristic: null,
    attackerCharacteristic: null
  };
  if (promptEnabled) {
    decision = await resolveAcceptResistChoice({
      decision: null,
      definition: ensureAppliedExternalEffect(definition),
      target: actor,
      attackerActor: attacker ?? undefined,
      margin,
      effectName: item.name,
      variant
    });
  }
  const choices = {
    defenderCharacteristic: decision.defenderCharacteristic ?? undefined,
    attackerCharacteristic: decision.attackerCharacteristic ?? undefined
  };

  // The dialog stays open for a while: the effect may be gone by now.
  if (!actor.items.get(itemId)) return { released: false };

  if (decision.choice !== 'resist') {
    // Liberation: not trying means staying affected. Resource tick: not rolling lets the
    // tick apply, as if the die had rolled 0.
    if (isLiberation) return { released: false };
    const failMargin = resolveAcceptedFailMargin({
      definition,
      defender: actor,
      attacker: attacker ?? undefined,
      margin,
      choices
    });
    return applyResourceTickOutcome(actor, item, res, { resisted: false, failMargin });
  }

  const modifier = promptEnabled ? await askResistModifier(summaryName) : 0;
  if (!actor.items.get(itemId)) return { released: false };

  const result = await resolveExternalEffectResist({
    definition,
    defender: actor,
    attacker: attacker ?? undefined,
    margin,
    choices,
    modifier
  });
  await postExternalEffectResistMessages(result, { actor, name: summaryName });

  if (isLiberation) {
    if (!result.resisted) return { released: false };
    await removeExternalEffect(actor, item.id);
    await announceFreed(actor, item, 'anima.ui.externalEffect.liberation.chat.freed');
    return { released: true };
  }

  return applyResourceTickOutcome(actor, item, res, result);
}

/**
 * @param {Actor} actor
 * @param {Item} item
 * @param {object} res Resource entry
 * @param {{ resisted: boolean, failMargin: number }} result
 * @returns {Promise<{ released: boolean }>}
 */
async function applyResourceTickOutcome(actor, item, res, result) {
  const outcome = resolveRerollOutcome(res, result);

  if (outcome.release) {
    await removeExternalEffect(actor, item.id);
    await announceFreed(
      actor,
      item,
      'anima.ui.externalEffect.resourceEffect.reroll.freed'
    );
    return { released: true };
  }

  if (res.updateFailureAttr) {
    await updateFailureAttribute(actor, item, outcome.failMargin);
  }
  if (outcome.tick) {
    await applyResourceEffect(actor, res, outcome.failMargin, { effectName: item.name });
  }
  return { released: false };
}
