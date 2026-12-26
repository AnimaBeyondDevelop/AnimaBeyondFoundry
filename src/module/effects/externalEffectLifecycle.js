import { ABFItems } from '../items/ABFItems.js';
import { applyResourceEffect } from './applyResourceEffects.js';
import { removeExternalEffect } from './applyExternalEffect.js';
import { removeFailureAttributeForItem } from './failureAttribute.js';
import {
  isResourceTickDue,
  shouldRerollResourceEffect
} from './resourceEffectRounds.js';
import { PeriodicResistKinds, requestPeriodicResist } from './periodicExternalEffect.js';
import { escapeHtml, whisperToOwners } from './effectChat.js';
import {
  EffectLiberationModes,
  ensureAppliedExternalEffect,
  ensureEffectLiberation,
  ensureResourceEffects
} from '../types/common/effectApplicationCheck.js';
import {
  needsRoundBaseline,
  isFiniteEffectExpired,
  isLiberationDue
} from './externalEffectRounds.js';
import { findEffectsLinkedToItem } from '../actor/utils/findEffectLinkedToItem.js';
import { isTurnPhase, resolveTickPhase } from './tickPhase.js';
import { getGlobalExternalEffectTickPhase } from './externalEffectPromptSetting.js';
import {
  applyRecoveryTick,
  ensureModifierRecovery,
  ensureRecovery
} from './effectRecovery.js';
const FLAG_SCOPE = 'animabf';
export const RELEASE_EXTERNAL_EFFECT_ACTION = 'animabf-release-external-effect';

/** Only one client (the active GM) mutates effects, to avoid duplicated updates. */
function isActiveGM() {
  if (game.users.activeGM) return game.users.activeGM.id === game.user.id;
  return game.user.isGM;
}

/**
 * @param {Actor} actor
 * @returns {Item[]}
 */
function getExternalEffectItems(actor) {
  return actor.items.filter(item => item.type === ABFItems.EXTERNAL_EFFECT);
}

/**
 * Mode `manual`: remind the table of the liberation condition with a release button.
 * @param {Actor} actor
 * @param {Item} item
 * @param {{ condition: string }} liberation
 */
async function sendLiberationReminder(actor, item, liberation) {
  const text = game.i18n.format('anima.ui.externalEffect.liberation.chat.reminder', {
    actor: escapeHtml(actor.name),
    effect: escapeHtml(item.name),
    condition: escapeHtml(liberation.condition || '-')
  });
  const button = game.i18n.localize('anima.ui.externalEffect.liberation.chat.release');

  await whisperToOwners(
    actor,
    `<div class="animabf-external-effect-reminder">
      <p>${text}</p>
      <button
        type="button"
        class="chat-action-button"
        data-action="${RELEASE_EXTERNAL_EFFECT_ACTION}"
        data-actor-uuid="${actor.uuid}"
        data-item-id="${item.id}"
      >${escapeHtml(button)}</button>
    </div>`
  );
}

/**
 * Tick the `eachRound` resource entries that are due on this round. Entries set to
 * `keep` tick with the original margin right here; entries set to `reroll` ask the owner
 * of the affected actor to roll the resist again (failing ticks with the new margin,
 * passing skips the tick and may release the actor).
 * @param {Actor} actor
 * @param {Item} item
 * @param {number} round Round of the event
 * @param {object} flags
 * @returns {Promise<boolean>} whether the effect was released (item removed)
 */
async function processResourceEffects(actor, item, round, flags) {
  const list = ensureResourceEffects(item.system?.resourceEffects);
  if (!list.length) return false;

  const resistMode = ensureAppliedExternalEffect(item.system).resist.mode;
  const initialFailMargin = Number(flags.failMargin ?? 0) || 0;
  const timing = { appliedRound: Number(flags.appliedRound), currentRound: round };

  for (let index = 0; index < list.length; index += 1) {
    const res = list[index];
    if (!isResourceTickDue(res, timing)) continue;

    if (!shouldRerollResourceEffect(res, resistMode)) {
      await applyResourceEffect(actor, res, initialFailMargin, { effectName: item.name });
      continue;
    }

    const { released } = await requestPeriodicResist({
      actor,
      item,
      kind: PeriodicResistKinds.RESOURCE_REROLL,
      resIndex: index
    });
    if (released) return true;
  }
  return false;
}

/**
 * One gradual-recovery tick of the numeric changes of an effect (see `effectRecovery.js`).
 * Formula values are baked into numbers the first time, so the ActiveEffect shows the real
 * value (-23, -18...). Updates the item and its linked ActiveEffect.
 * @param {Actor} actor
 * @param {Item} item
 * @param {number} round Round of the event
 * @param {object} flags
 * @returns {Promise<boolean>} whether the effect finished recovering and was removed
 */
async function processRecovery(actor, item, round, flags) {
  const effectRecovery = ensureRecovery(item.system?.recovery);
  const byIndex = flags.changeRecovery ?? {};
  const changes = Array.isArray(item.system?.effect?.changes)
    ? item.system.effect.changes
    : [];
  if (!changes.length) return false;

  const recoveryByChange = new Map(
    changes.map((change, index) => [
      change,
      ensureModifierRecovery(byIndex[index]) ?? effectRecovery
    ])
  );
  if (![...recoveryByChange.values()].some(recovery => recovery.amount > 0)) return false;

  const result = applyRecoveryTick(changes, {
    recoveryFor: change => recoveryByChange.get(change) ?? null,
    resolveValue: change => {
      const value = actor._applyDynamicEffectValue
        ? actor._applyDynamicEffectValue(change.value)
        : change.value;
      const numeric = Number(value);
      return Number.isNaN(numeric) ? null : numeric;
    },
    timing: { appliedRound: Number(flags.appliedRound), currentRound: round }
  });

  if (result.changed) {
    await item.update({ 'system.effect.changes': result.changes });
    for (const effect of findEffectsLinkedToItem(actor, item)) {
      // eslint-disable-next-line no-await-in-loop
      await effect.update({
        changes: result.changes.map(change => ({ ...change, value: String(change.value) }))
      });
    }
  }

  if (result.finished) {
    await removeExternalEffect(actor, item.id);
    await whisperToOwners(
      actor,
      `<p>${game.i18n.format('anima.ui.externalEffect.recovery.chat.finished', {
        actor: escapeHtml(actor.name),
        effect: escapeHtml(item.name)
      })}</p>`
    );
    return true;
  }
  return false;
}

/**
 * Process one effect item for a combat event of its phase.
 * Order: resource tick -> recovery -> liberation -> expiry.
 * @param {Actor} actor
 * @param {Item} item
 * @param {Combat} combat
 * @param {number} round Round the event belongs to
 */
async function processItemForRound(actor, item, combat, round) {
  const flags = item.flags?.[FLAG_SCOPE] ?? {};

  if (needsRoundBaseline(flags, combat.id)) {
    // Applied outside combat (or in another one): start counting from this round.
    await item.update({
      [`flags.${FLAG_SCOPE}.appliedRound`]: round,
      [`flags.${FLAG_SCOPE}.appliedCombatId`]: combat.id
    });
    return;
  }

  const active = item.system?.active !== false;

  if (active && (await processResourceEffects(actor, item, round, flags))) return;
  if (active && (await processRecovery(actor, item, round, flags))) return;

  const liberation = ensureEffectLiberation(item.system?.liberation);
  if (
    active &&
    liberation.mode !== EffectLiberationModes.NONE &&
    isLiberationDue({
      interval: liberation.interval,
      appliedRound: Number(flags.appliedRound),
      currentRound: round
    })
  ) {
    if (liberation.mode === EffectLiberationModes.RESIST) {
      const { released } = await requestPeriodicResist({
        actor,
        item,
        kind: PeriodicResistKinds.LIBERATION
      });
      if (released) return;
    } else {
      await sendLiberationReminder(actor, item, liberation);
    }
  }

  if (
    isFiniteEffectExpired({
      durationRounds: flags.durationRounds,
      appliedRound: Number(flags.appliedRound),
      currentRound: round
    })
  ) {
    await removeExternalEffect(actor, item.id);
    await whisperToOwners(
      actor,
      `<p>${game.i18n.format('anima.ui.externalEffect.expired.chat', {
        actor: escapeHtml(actor.name),
        effect: escapeHtml(item.name)
      })}</p>`
    );
  }
}

/**
 * @param {Combat} combat
 * @returns {Actor[]} unique combatant actors
 */
function getCombatActors(combat) {
  const seen = new Set();
  const actors = [];
  for (const combatant of combat?.combatants ?? []) {
    const actor = combatant?.actor;
    if (!actor || seen.has(actor.uuid)) continue;
    seen.add(actor.uuid);
    actors.push(actor);
  }
  return actors;
}

/**
 * Run what is due for a combat event (called by `ABFCombat` on the active GM): every
 * effect whose phase (its own or the world default) is `phase`. Turn phases only look at
 * the combatant whose turn starts / ends; round phases at everybody.
 *
 * @param {Combat} combat
 * @param {string} phase One of {@link TickPhases}
 * @param {{ round?: number, combatant?: Combatant }} [event]
 */
export async function handleCombatPhase(combat, phase, { round, combatant } = {}) {
  if (!combat || !isActiveGM()) return;

  const eventRound = Number(round ?? combat.round);
  // Round 0 is "combat not started yet".
  if (!Number.isFinite(eventRound) || eventRound < 1) return;

  const actors = isTurnPhase(phase)
    ? [combatant?.actor].filter(Boolean)
    : getCombatActors(combat);
  const globalPhase = getGlobalExternalEffectTickPhase();

  for (const actor of actors) {
    for (const item of getExternalEffectItems(actor)) {
      if (resolveTickPhase(item.system?.tickPhase, globalPhase) !== phase) continue;
      try {
        // eslint-disable-next-line no-await-in-loop
        await processItemForRound(actor, item, combat, eventRound);
      } catch (err) {
        console.error('[animabf] external effect round processing failed', err);
      }
    }
  }
}

/**
 * Drives the life of applied external effects (GM only):
 *  - combat events (`handleCombatPhase`, fired by `ABFCombat`): `eachRound` resource ticks,
 *    recovery, liberation attempts and expiry, at the phase of each effect;
 *  - combat deleted: effects with a finite duration end with it;
 *  - linked ActiveEffect deleted by hand: the orphan `externalEffect` item is removed;
 *  - `externalEffect` item deleted (any client): its `fallo_*` custom attribute is removed.
 */
export function registerExternalEffectLifecycle() {
  Hooks.on('deleteCombat', async combat => {
    if (!isActiveGM()) return;

    for (const actor of getCombatActors(combat)) {
      for (const item of getExternalEffectItems(actor)) {
        const flags = item.flags?.[FLAG_SCOPE] ?? {};
        if (flags.appliedCombatId !== combat.id) continue;
        if (!(Number(flags.durationRounds) > 0)) continue;
        try {
          await removeExternalEffect(actor, item.id);
        } catch (err) {
          console.error('[animabf] external effect cleanup on combat end failed', err);
        }
      }
    }
  });

  Hooks.on('deleteActiveEffect', async effect => {
    if (!isActiveGM()) return;
    if (!effect?.getFlag?.(FLAG_SCOPE, 'external')) return;

    const actor = effect.parent;
    if (!actor?.items || !effect.origin) return;

    const itemId = String(effect.origin).split('.Item.').pop();
    const item = actor.items.get(itemId);
    if (!item || item.type !== ABFItems.EXTERNAL_EFFECT) return;

    try {
      await actor.deleteEmbeddedDocuments('Item', [item.id]);
    } catch (err) {
      // Already being deleted together with the effect (removeExternalEffect).
      console.debug('[animabf] orphan externalEffect cleanup skipped', err);
    }
  });

  // Whatever removed the item (expiry, liberation, sheet, combat end, orphan cleanup),
  // drop the `fallo_*` custom attribute it owned. Only the client that deleted it acts.
  Hooks.on('deleteItem', async (item, _options, userId) => {
    if (userId !== game.user.id) return;
    if (item?.type !== ABFItems.EXTERNAL_EFFECT) return;

    const actor = item.parent;
    if (!actor?.items) return;

    try {
      await removeFailureAttributeForItem(actor, item);
    } catch (err) {
      console.error('[animabf] failure attribute cleanup failed', err);
    }
  });
}