import { ABFItems } from '../items/ABFItems.js';
import { ensureLinkedEffectForItem } from '../actor/utils/ensureLinkedEffectForItem.js';
import { findEffectsLinkedToItem } from '../actor/utils/findEffectLinkedToItem.js';
import {
  ensureAppliedExternalEffect,
  EffectResistModes,
  EffectDifficultySources,
  resolveResistDifficultyValue,
  maybeAdjustOpposedCharacteristicValues,
  resolveAttackDifferenceModifier,
  isAppliedExternalEffectActive,
  hasExternalEffectResistCheck,
  selectEffectsForFailure,
  resolveEffectDurationRounds,
  buildActiveEffectDuration,
  ScaledStackingModes,
  PRIMARY_CHARACTERISTIC_KEYS
} from '../types/common/effectApplicationCheck.js';
import {
  FAILURE_ATTR_KEY_FLAG,
  buildFailureAttributeKey,
  buildFailureAttributeNode,
  buildScaledModifierChanges,
  findItemsOwningFailureAttribute,
  removeFailureAttributeForItem,
  resolveNonStackingConflict
} from './failureAttribute.js';
import {
  formatRollModifier,
  getCharacteristicFinal,
  getResistanceScore
} from './resistanceScore.js';
import { openModDialog } from '../utils/dialogs/openSimpleInputDialog.js';
import { findActorCombat } from './findActorCombat.js';
import { buildChangeRecoveryFlag } from './effectRecovery.js';
import ABFFoundryRoll from '../rolls/ABFFoundryRoll.js';
import { Templates } from '../utils/constants.js';
import { applyResourceEffectsOnce } from './applyResourceEffects.js';
import {
  buildEffectStackKey,
  ensureMaxStacks,
  groupEffectStacks,
  readEffectStackConfig,
  resolveStackOverflow
} from './effectStacks.js';
import { hasDamageAccumulation } from '../actor/utils/massSettings.js';
import { askAttackerResistModifier } from './askAttackerResistModifier.js';
import { hasMechanicalEffectPayload, hasOutputText } from './buildAttackEffectPayload.js';
import { postExternalEffectOutputMessage } from './postExternalEffectMessage.js';

/**
 * Apply an external effect definition onto a target actor.
 * @param {Actor} actor
 * @param {object} definition
 * @param {{
 *   sourceName?: string,
 *   sourceUuid?: string,
 *   attackerUuid?: string|null,
 *   attackMargin?: number,
 *   effectEntry?: object,
 *   failBy?: number,
 *   failMargin?: number,
 *   bakeScaledModifiers?: boolean
 * }} [options]
 * @returns {Promise<Item|null>}
 */
export async function applyExternalEffectToActor(actor, definition, options = {}) {
  if (!actor) return null;

  const data = ensureAppliedExternalEffect(definition, {
    scalable: !!definition?.resist?.scale
  });
  const entry =
    options.effectEntry ?? data.effects.find(e => e.failBy === 0) ?? data.effects[0];

  const failMargin = Math.max(0, Number(options.failMargin) || 0);
  const resolvedRounds = resolveEffectDurationRounds(data.duration, failMargin);
  const aeDuration = buildActiveEffectDuration(resolvedRounds);

  const effectSnap = entry?.effect ?? data.effect;
  const baseChanges = Array.isArray(effectSnap?.changes) ? [...effectSnap.changes] : [];

  const name =
    options.sourceName ||
    effectSnap?.name ||
    game.i18n.localize('anima.ui.effects.externalEffectsList.unnamed');

  const stack = readEffectStackConfig(effectSnap?.flags);
  const stackKey = buildEffectStackKey({
    stackKey: stack.stackKey,
    effectName: effectSnap?.name || name
  });
  const appliedAt = Date.now();
  if (
    !(await enforceEffectStackLimit(actor, {
      maxStacks: stack.maxStacks,
      stackOverflow: stack.stackOverflow,
      stackKey,
      failMargin,
      name: effectSnap?.name || name
    }))
  ) {
    return null;
  }

  // Fail-scaled modifiers read the fail margin from a locked custom attribute on the target.
  const hasScaledModifiers =
    !!options.bakeScaledModifiers &&
    data.scaledModifiers.some(mod => (Number(mod.amount) || 0) !== 0);
  const itemId = hasScaledModifiers ? foundry.utils.randomID() : null;
  let failureAttrKey = '';
  /** @type {string[]} */
  let replacedItemIds = [];
  /** @type {object[]} */
  let scaledChanges = [];

  if (hasScaledModifiers) {
    failureAttrKey = buildFailureAttributeKey({
      originName: name,
      stacking: data.scaledStacking,
      id: itemId
    });

    if (data.scaledStacking !== ScaledStackingModes.STACK) {
      const previous = findItemsOwningFailureAttribute(actor, failureAttrKey);
      const previousFailMargin = previous.length
        ? Math.max(...previous.map(item => Number(item.flags?.animabf?.failMargin) || 0))
        : null;
      const outcome = resolveNonStackingConflict({
        stacking: data.scaledStacking,
        previousFailMargin,
        failMargin
      });
      if (outcome === 'skip') {
        ui.notifications?.info(
          game.i18n.format('anima.ui.externalEffect.scaledModifier.keptHigher', { name })
        );
        return null;
      }
      // The previous items are removed only after the new one exists, so the shared
      // attribute is never deleted by the `deleteItem` cleanup in between.
      if (outcome === 'replace') replacedItemIds = previous.map(item => item.id);
    }

    await actor.update({
      [`system.effects.customAttributes.${failureAttrKey}`]: buildFailureAttributeNode(
        failureAttrKey,
        failMargin
      )
    });
    scaledChanges = buildScaledModifierChanges(data.scaledModifiers, failureAttrKey);
  }

  const changes = [...baseChanges, ...scaledChanges];

  const suffix = entry && entry.failBy > 0 ? ` (>${entry.failBy})` : '';

  const itemSystem = {
    active: true,
    ...data,
    effect: {
      ...effectSnap,
      disabled: false,
      duration: aeDuration,
      changes
    },
    effectSourceUuid: entry?.effectSourceUuid ?? data.effectSourceUuid,
    effects: [
      {
        failBy: 0,
        effect: {
          ...effectSnap,
          disabled: false,
          duration: aeDuration,
          changes
        },
        effectSourceUuid: entry?.effectSourceUuid ?? null
      }
    ],
    duration: data.duration,
    scaledModifiers: options.bakeScaledModifiers ? data.scaledModifiers : [],
    // Only the primary applied item ticks each-round resources (avoid multi-tier stacking).
    resourceEffects: options.bakeScaledModifiers ? data.resourceEffects : []
  };

  // The combat the target fights in, not just the one of the viewed scene: otherwise the
  // round baseline is missing and the first periodic event only fixes it (one round late).
  const combat = findActorCombat(actor);
  const changeRecovery = buildChangeRecoveryFlag(
    baseChanges.length,
    hasScaledModifiers ? data.scaledModifiers : []
  );

  const [item] = await actor.createEmbeddedDocuments(
    'Item',
    [
      {
        ...(itemId ? { _id: itemId } : {}),
        name: `${name}${suffix}`,
        type: ABFItems.EXTERNAL_EFFECT,
        img: effectSnap?.icon || 'icons/svg/aura.svg',
        system: itemSystem,
        flags: {
          animabf: {
            externalEffectSourceUuid: options.sourceUuid ?? null,
            failBy: entry?.failBy ?? 0,
            failMargin,
            attackerUuid: options.attackerUuid ?? null,
            attackMargin: Number(options.attackMargin) || 0,
            durationRounds: resolvedRounds,
            // Round baseline for expiry / liberation (null outside combat; the lifecycle
            // sets it on the first combat round that sees the effect).
            appliedRound: combat ? combat.round : null,
            appliedCombatId: combat ? combat.id : null,
            changeRecovery,
            stackKey,
            appliedAt,
            ...(failureAttrKey ? { [FAILURE_ATTR_KEY_FLAG]: failureAttrKey } : {})
          }
        }
      }
    ],
    itemId ? { keepId: true } : {}
  );

  if (!item && failureAttrKey && !replacedItemIds.length) {
    await actor.update({ [`system.effects.customAttributes.-=${failureAttrKey}`]: null });
  }

  if (item) {
    await ensureLinkedEffectForItem(actor, item);
    for (const previousId of replacedItemIds) {
      // eslint-disable-next-line no-await-in-loop
      await removeExternalEffect(actor, previousId);
    }
  }

  return item ?? null;
}

/**
 * Apply every effect entry matching a failure margin.
 * Scaled modifiers and once-resources are applied a single time per resolution.
 * @param {Actor} actor
 * @param {object} definition
 * @param {number} failMargin
 * @param {{ sourceName?: string, sourceUuid?: string }} [options]
 * @returns {Promise<Item[]>}
 */
export async function applyExternalEffectsForFailure(
  actor,
  definition,
  failMargin,
  options = {}
) {
  const data = ensureAppliedExternalEffect(definition, {
    scalable: !!definition?.resist?.scale
  });

  // Narrative text alone is announced in chat and does not create an item or ActiveEffect.
  if (hasOutputText(data) && !hasMechanicalEffectPayload(data)) {
    await postExternalEffectOutputMessage({
      actor,
      effectName: options.sourceName || data.effect?.name,
      output: data.output
    });
    return [];
  }

  let entries = selectEffectsForFailure(definition, failMargin);
  if (!entries.length && (data.scaledModifiers.length || data.resourceEffects.length)) {
    entries = [data.effects[0]];
  }

  /** @type {Item[]} */
  const created = [];
  for (let i = 0; i < entries.length; i += 1) {
    const item = await applyExternalEffectToActor(actor, definition, {
      ...options,
      effectEntry: entries[i],
      failMargin,
      bakeScaledModifiers: i === 0
    });
    if (item) created.push(item);
  }

  if (created.length) {
    await applyResourceEffectsOnce(actor, data, failMargin, {
      effectName: options.sourceName || created[0]?.name
    });
    if (hasOutputText(data)) {
      await postExternalEffectOutputMessage({
        actor,
        effectName: options.sourceName || created[0]?.name || data.effect?.name,
        output: data.output
      });
    }
  }

  return created;
}

/**
 * Remove an external effect item and its linked ActiveEffect.
 * @param {Actor} actor
 * @param {string} itemId
 */
export async function removeExternalEffect(actor, itemId) {
  if (!actor || !itemId) return;
  const item = actor.items.get(itemId);
  if (!item || item.type !== ABFItems.EXTERNAL_EFFECT) return;

  const effectIds = findEffectsLinkedToItem(actor, item).map(e => e.id);

  // Item first: deleting the ActiveEffect first fires `deleteActiveEffect`, whose orphan
  // cleanup deletes the item too and races with ours ("Item ... does not exist").
  await actor.deleteEmbeddedDocuments('Item', [itemId]);
  const remaining = effectIds.filter(id => actor.effects.has(id));
  if (remaining.length) {
    await actor.deleteEmbeddedDocuments('ActiveEffect', remaining);
  }
  // The fail-margin custom attribute is also cleaned by the `deleteItem` lifecycle hook;
  // this is a no-op if that already ran.
  await removeFailureAttributeForItem(actor, item);
}

/**
 * Remove an `effect` or `externalEffect` item and its linked ActiveEffect.
 * @param {Actor} actor
 * @param {string} itemId
 */
export async function removeStackedEffectItem(actor, itemId) {
  if (!actor || !itemId) return;
  const item = actor.items.get(itemId);
  if (!item) return;
  if (item.type === ABFItems.EXTERNAL_EFFECT) {
    await removeExternalEffect(actor, itemId);
    return;
  }
  if (item.type !== ABFItems.EFFECT) return;

  const effectIds = findEffectsLinkedToItem(actor, item).map(e => e.id);
  await actor.deleteEmbeddedDocuments('Item', [itemId]);
  const remaining = effectIds.filter(id => actor.effects.has(id));
  if (remaining.length) {
    await actor.deleteEmbeddedDocuments('ActiveEffect', remaining);
  }
}

/**
 * Honour `maxStacks` of an effect about to be created on `actor`.
 * @returns {Promise<boolean>} false when the new copy must not be created
 */
export async function enforceEffectStackLimit(
  actor,
  { maxStacks, stackOverflow, stackKey, failMargin = 0, name }
) {
  if (!actor || ensureMaxStacks(maxStacks) <= 0) return true;

  const groups = groupEffectStacks(actor, stackKey);
  const decision = resolveStackOverflow({
    maxStacks,
    mode: stackOverflow,
    groups,
    failMargin
  });
  if (decision.action === 'skip') {
    ui.notifications?.info(
      game.i18n.format('anima.ui.effects.stack.skipped', { name: name || '' })
    );
    return false;
  }
  if (decision.action === 'replace') {
    for (const itemId of decision.replaceApplicationIds) {
      // eslint-disable-next-line no-await-in-loop
      await removeStackedEffectItem(actor, itemId);
    }
    ui.notifications?.info(
      game.i18n.format('anima.ui.effects.stack.replaced', { name: name || '' })
    );
  }
  return true;
}

/**
 * @param {Actor} actor
 * @param {string[]} allowed
 * @param {string} [chosen]
 * @returns {string|null}
 */
function pickCharacteristic(allowed, chosen) {
  const list = Array.isArray(allowed) ? allowed : [];
  if (chosen && list.includes(chosen)) return chosen;
  if (list.length === 1) return list[0];
  if (list.length === 0 && chosen && PRIMARY_CHARACTERISTIC_KEYS.includes(chosen)) {
    return chosen;
  }
  return list[0] ?? null;
}

/**
 * Whether this resist definition rolls a difficulty die on the attacker side.
 * @param {object} resist
 * @returns {boolean}
 */
export function isOpposedCharacteristicRoll(resist) {
  return (
    resist?.mode === EffectResistModes.CHARACTERISTIC &&
    (resist.difficultySource === EffectDifficultySources.VALUE_PLUS_DIE ||
      resist.difficultySource === EffectDifficultySources.ATTACKER_ROLL)
  );
}

/**
 * Fail margin of an effect the target accepts without rolling: the defender is assumed to
 * roll 0 on the die (so only the resistance / characteristic value counts) and any attacker
 * die is also taken as 0. Effects without a resist check have margin 0.
 *
 * @param {object} params
 * @param {object} params.definition
 * @param {Actor} params.defender
 * @param {Actor} [params.attacker]
 * @param {number} [params.margin]
 * @param {number|null|undefined} [params.damagePercentage] Combat damage % when applied onHit.
 * @param {{ defenderCharacteristic?: string, attackerCharacteristic?: string }} [params.choices]
 * @returns {number}
 */
export function resolveAcceptedFailMargin({
  definition,
  defender,
  attacker,
  margin = 0,
  damagePercentage = null,
  choices = {}
}) {
  const data = ensureAppliedExternalEffect(definition, {
    scalable: !!definition?.resist?.scale
  });
  const { resist } = data;
  if (!defender || resist.mode === EffectResistModes.NONE) return 0;

  let difficulty = resolveResistDifficultyValue(resist, margin);
  let defenderValue = 0;
  const attackDiffMod = resolveAttackDifferenceModifier({
    enabled: !!resist.applyAttackDifferenceModifier,
    damagePercentage,
    defenderHasDamageAccumulation: hasDamageAccumulation(defender)
  });

  if (resist.mode === EffectResistModes.RESISTANCE) {
    defenderValue = getResistanceScore(defender, resist).score;
  } else if (resist.mode === EffectResistModes.CHARACTERISTIC) {
    const defChar = pickCharacteristic(
      resist.defenderCharacteristics,
      choices.defenderCharacteristic
    );
    defenderValue = defChar ? getCharacteristicFinal(defender, defChar) : 0;

    if (resist.difficultySource === EffectDifficultySources.VALUE_PLUS_DIE) {
      const adjusted = maybeAdjustOpposedCharacteristicValues(
        difficulty,
        defenderValue,
        resist.applyStatDifference
      );
      difficulty = adjusted.valueA + attackDiffMod;
      defenderValue = adjusted.valueB;
    } else if (resist.difficultySource === EffectDifficultySources.ATTACKER_ROLL) {
      const atkChar = pickCharacteristic(
        resist.attackerCharacteristics,
        choices.attackerCharacteristic
      );
      if (attacker && atkChar) {
        const adjusted = maybeAdjustOpposedCharacteristicValues(
          getCharacteristicFinal(attacker, atkChar),
          defenderValue,
          resist.applyStatDifference
        );
        difficulty = adjusted.valueA + attackDiffMod;
        defenderValue = adjusted.valueB;
      }
    }
  }

  return Math.max(0, difficulty - defenderValue);
}

/**
 * Resolve difficulty number then defender roll for an external effect resist.
 * @param {object} params
 * @param {object} params.definition
 * @param {Actor} params.defender
 * @param {Actor} [params.attacker]
 * @param {number} [params.margin]
 * @param {number|null|undefined} [params.damagePercentage] Combat damage % when applied onHit.
 * @param {{ defenderCharacteristic?: string, attackerCharacteristic?: string }} [params.choices]
 * @param {number} [params.modifier] Extra bonus / penalty added to the defender roll.
 * @param {number} [params.attackerModifier] Extra bonus / penalty added to the attacker / difficulty roll.
 * @returns {Promise<{
 *   resisted: boolean,
 *   difficulty: number,
 *   defenderTotal: number,
 *   failMargin: number,
 *   mode: string,
 *   rolls: ABFFoundryRoll[],
 *   defenderRoll?: ABFFoundryRoll,
 *   attackerRoll?: ABFFoundryRoll,
 *   rollLabel: string,
 *   attackerRollLabel?: string
 * }>}
 */
export async function resolveExternalEffectResist({
  definition,
  defender,
  attacker,
  margin = 0,
  damagePercentage = null,
  choices = {},
  modifier = 0,
  attackerModifier = 0
}) {
  const data = ensureAppliedExternalEffect(definition, {
    scalable: !!definition?.resist?.scale
  });
  const { resist } = data;
  /** @type {ABFFoundryRoll[]} */
  const rolls = [];

  let difficulty = resolveResistDifficultyValue(resist, margin);
  /** @type {ABFFoundryRoll|undefined} */
  let attackerRoll;
  /** @type {string|undefined} */
  let attackerRollLabel;

  if (resist.mode === EffectResistModes.CHARACTERISTIC) {
    const defChar = pickCharacteristic(
      resist.defenderCharacteristics,
      choices.defenderCharacteristic
    );
    const defCharacteristic = defChar ? getCharacteristicFinal(defender, defChar) : 0;
    /** Characteristic value added to the defender die (after opposed inequality, if any). */
    let defModifier = defCharacteristic;
    const attackDiffMod = resolveAttackDifferenceModifier({
      enabled: !!resist.applyAttackDifferenceModifier,
      damagePercentage,
      defenderHasDamageAccumulation: hasDamageAccumulation(defender)
    });
    const attackerSideExtras = `${formatRollModifier(attackDiffMod)}${formatRollModifier(
      attackerModifier
    )}`;

    if (resist.difficultySource === EffectDifficultySources.VALUE_PLUS_DIE) {
      // Opposed: predetermined base vs defender characteristic (die bonuses excluded).
      const base = resolveResistDifficultyValue(resist, margin);
      const adjusted = maybeAdjustOpposedCharacteristicValues(
        base,
        defCharacteristic,
        resist.applyStatDifference
      );
      defModifier = adjusted.valueB;
      const die = new ABFFoundryRoll(
        `1d10ControlRoll + ${adjusted.valueA}${attackerSideExtras}`,
        attacker?.system ?? defender.system
      );
      await die.roll();
      rolls.push(die);
      attackerRoll = die;
      attackerRollLabel = String(adjusted.valueA);
      difficulty = die.total;
    } else if (resist.difficultySource === EffectDifficultySources.ATTACKER_ROLL) {
      const atkChar = pickCharacteristic(
        resist.attackerCharacteristics,
        choices.attackerCharacteristic
      );
      if (!attacker || !atkChar) {
        difficulty = resolveResistDifficultyValue(resist, margin);
      } else {
        const atkCharacteristic = getCharacteristicFinal(attacker, atkChar);
        const adjusted = maybeAdjustOpposedCharacteristicValues(
          atkCharacteristic,
          defCharacteristic,
          resist.applyStatDifference
        );
        defModifier = adjusted.valueB;
        const die = new ABFFoundryRoll(
          `1d10ControlRoll + ${adjusted.valueA}${attackerSideExtras}`,
          attacker.system
        );
        await die.roll();
        rolls.push(die);
        attackerRoll = die;
        attackerRollLabel = game.i18n.localize(`anima.ui.characteristics.${atkChar}`);
        difficulty = die.total;
      }
    }

    const defRoll = new ABFFoundryRoll(
      `1d10ControlRoll + ${defModifier}${formatRollModifier(modifier)}`,
      defender.system
    );
    await defRoll.roll();
    rolls.push(defRoll);

    const resisted = defRoll.total >= difficulty;
    return {
      resisted,
      difficulty,
      defenderTotal: defRoll.total,
      failMargin: resisted ? 0 : Math.max(0, difficulty - defRoll.total),
      mode: resist.mode,
      rolls,
      defenderRoll: defRoll,
      attackerRoll,
      rollLabel: defChar
        ? game.i18n.localize(`anima.ui.characteristics.${defChar}`)
        : game.i18n.localize('anima.ui.externalEffect.resist.summary.characteristic'),
      attackerRollLabel
    };
  }

  // Resistance mode: a normal resistance roll (resistance die + resistance value); the
  // difficulty is only compared afterwards, in the summary message.
  const { score: resistanceScore, chosenType } = getResistanceScore(defender, resist);

  const resistanceDie =
    defender.system?.general?.diceSettings?.resistanceDie?.value || '1d100xa';
  const defRoll = new ABFFoundryRoll(
    `${resistanceDie} + ${resistanceScore}${formatRollModifier(modifier)}`,
    defender.system
  );
  await defRoll.roll();
  rolls.push(defRoll);

  const resisted = defRoll.total >= difficulty;
  return {
    resisted,
    difficulty,
    defenderTotal: defRoll.total,
    failMargin: resisted ? 0 : Math.max(0, difficulty - defRoll.total),
    mode: resist.mode,
    rolls,
    defenderRoll: defRoll,
    rollLabel: chosenType
      ? game.i18n.localize(`anima.ui.resistances.${chosenType}`)
      : game.i18n.localize('anima.ui.resistances.title')
  };
}

/**
 * Post the rolls of a resist as regular chat rolls (the defender's one flavoured with the
 * resistance / characteristic rolled) followed by a second message that summarises the
 * result against the difficulty.
 * @param {Awaited<ReturnType<typeof resolveExternalEffectResist>>} result
 * @param {{ actor: Actor, name: string, speaker?: object }} params
 *   `name` is the effect (or source) the actor resists; `speaker` defaults to the actor.
 */
export async function postExternalEffectResistMessages(result, { actor, name, speaker }) {
  const chatSpeaker = speaker ?? ChatMessage.getSpeaker({ actor });
  const { i18n } = game;

  for (const roll of result.rolls) {
    const isDefenderRoll = roll === result.defenderRoll;
    const isAttackerRoll = roll === result.attackerRoll;
    let flavor;
    if (isDefenderRoll) {
      flavor = i18n.format('anima.ui.externalEffect.resist.summary.rollFlavor', {
        label: result.rollLabel
      });
    } else if (isAttackerRoll) {
      flavor = i18n.format('anima.ui.externalEffect.resist.summary.attackerRollFlavor', {
        label: result.attackerRollLabel || name
      });
    } else {
      flavor = i18n.format(
        'anima.ui.externalEffect.resist.summary.difficultyRollFlavor',
        {
          name
        }
      );
    }
    await roll.toMessage({
      speaker: chatSpeaker,
      flavor
    });
  }

  const outcome = result.resisted
    ? i18n.format('anima.ui.externalEffect.resist.summary.resisted', {
        actor: escapeHtml(actor?.name)
      })
    : i18n.format('anima.ui.externalEffect.resist.summary.failed', {
        actor: escapeHtml(actor?.name),
        margin: result.failMargin
      });

  await ChatMessage.create({
    speaker: chatSpeaker,
    content: `<div class="animabf-external-effect-resist-summary">
      <p><strong>${i18n.format('anima.ui.externalEffect.resist.summary.title', {
        name: escapeHtml(name)
      })}</strong></p>
      <p>${i18n.format('anima.ui.externalEffect.resist.summary.result', {
        label: escapeHtml(result.rollLabel),
        total: result.defenderTotal,
        difficulty: result.difficulty
      })}</p>
      <p>${outcome}</p>
    </div>`
  });
}

/** @param {unknown} value */
function escapeHtml(value) {
  const div = document.createElement('div');
  div.textContent = String(value ?? '');
  return div.innerHTML;
}

const ACCEPT_RESIST_TEXT_KEYS = {
  initial: {
    title: 'anima.ui.externalEffect.acceptResist.title',
    prompt: 'anima.ui.externalEffect.acceptResist.prompt',
    accept: 'anima.ui.externalEffect.acceptResist.accept',
    resist: 'anima.ui.externalEffect.acceptResist.resist'
  },
  resourceTick: {
    title: 'anima.ui.externalEffect.acceptResist.resourceTick.title',
    prompt: 'anima.ui.externalEffect.acceptResist.resourceTick.prompt',
    accept: 'anima.ui.externalEffect.acceptResist.resourceTick.accept',
    resist: 'anima.ui.externalEffect.acceptResist.resourceTick.resist'
  },
  liberation: {
    title: 'anima.ui.externalEffect.acceptResist.liberation.title',
    prompt: 'anima.ui.externalEffect.acceptResist.liberation.prompt',
    accept: 'anima.ui.externalEffect.acceptResist.liberation.accept',
    resist: 'anima.ui.externalEffect.acceptResist.liberation.resist'
  }
};

/**
 * Dialog: accept the effect or attempt to resist.
 */
class ExternalEffectAcceptResistDialog extends Dialog {
  /**
   * @param {object} opts
   * @param {Actor} opts.target
   * @param {object} opts.definition
   * @param {Actor} [opts.attacker]
   * @param {number} [opts.margin]
   * @param {string} [opts.effectName]
   * @param {'initial'|'resourceTick'|'liberation'} [opts.variant] Selects the texts.
   */
  constructor(opts) {
    const data = ensureAppliedExternalEffect(opts.definition, {
      scalable: !!opts.definition?.resist?.scale
    });
    const textKeys =
      ACCEPT_RESIST_TEXT_KEYS[opts.variant] ?? ACCEPT_RESIST_TEXT_KEYS.initial;

    super({
      title: game.i18n.localize(textKeys.title),
      content: '',
      buttons: {},
      default: 'resist'
    });

    this.textKeys = textKeys;

    this.target = opts.target;
    this.definition = data;
    this.attacker = opts.attacker;
    this.margin = opts.margin ?? 0;
    this.effectName =
      opts.effectName ||
      data.effect?.name ||
      game.i18n.localize('anima.ui.effects.externalEffectsList.unnamed');
    /** @type {'accept'|'resist'|null} */
    this.choice = null;
    /** @type {string|null} */
    this.defenderCharacteristic = data.resist.defenderCharacteristics[0] ?? null;
    /** @type {string|null} */
    this.attackerCharacteristic = data.resist.attackerCharacteristics[0] ?? null;
  }

  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ['animabf-dialog', 'external-effect-accept-resist-dialog'],
      width: 420,
      jQuery: true
    });
  }

  /**
   * Data for the body template. Not named `getData`: Foundry's `Dialog.getData` must keep
   * returning `{ content, buttons }` or the window renders with an empty body.
   */
  _getTemplateData() {
    const resist = this.definition.resist;
    const { i18n } = game;
    const keys = this.textKeys;
    return {
      effectName: this.effectName,
      targetName: this.target?.name ?? '',
      promptText: i18n.format(keys.prompt, {
        effect: this.effectName,
        target: this.target?.name ?? ''
      }),
      acceptLabel: i18n.localize(keys.accept),
      resistLabel: i18n.localize(keys.resist),
      resistMode: resist.mode,
      defenderCharacteristics: resist.defenderCharacteristics,
      attackerCharacteristics: resist.attackerCharacteristics,
      needsDefenderChoice: resist.defenderCharacteristics.length > 1,
      needsAttackerChoice:
        resist.mode === EffectResistModes.CHARACTERISTIC &&
        resist.difficultySource === EffectDifficultySources.ATTACKER_ROLL &&
        resist.attackerCharacteristics.length > 1,
      characteristicLabels: Object.fromEntries(
        PRIMARY_CHARACTERISTIC_KEYS.map(k => [
          k,
          game.i18n.localize(`anima.ui.characteristics.${k}`)
        ])
      ),
      selectedDefenderCharacteristic: this.defenderCharacteristic,
      selectedAttackerCharacteristic: this.attackerCharacteristic
    };
  }

  activateListeners(html) {
    super.activateListeners(html);
    html.find('[name="defenderCharacteristic"]').on('change', ev => {
      this.defenderCharacteristic = ev.currentTarget.value;
    });
    html.find('[name="attackerCharacteristic"]').on('change', ev => {
      this.attackerCharacteristic = ev.currentTarget.value;
    });
    html.find('[data-action="accept"]').on('click', () => {
      this.choice = 'accept';
      this.close();
    });
    html.find('[data-action="resist"]').on('click', () => {
      this.choice = 'resist';
      this.close();
    });
  }

  async _render(force, options) {
    const data = this._getTemplateData();
    const render = foundry.applications?.handlebars?.renderTemplate ?? renderTemplate;
    const content = await render(Templates.Dialog.ExternalEffectAcceptResistDialog, data);
    this.data.content = content;
    return super._render(force, options);
  }

  /**
   * @returns {Promise<{ choice: 'accept'|'resist'|null, defenderCharacteristic: string|null, attackerCharacteristic: string|null }>}
   */
  async prompt() {
    return new Promise(resolve => {
      const originalClose = this.close.bind(this);
      this.close = async opts => {
        const result = await originalClose(opts);
        resolve({
          choice: this.choice,
          defenderCharacteristic: this.defenderCharacteristic,
          attackerCharacteristic: this.attackerCharacteristic
        });
        return result;
      };
      this.render(true);
    });
  }
}

/**
 * Decide accept / resist for one target: honours a pre-made decision (chat buttons) and
 * only opens the popup when there is none or when a characteristic must be picked.
 * @returns {Promise<{ choice: 'accept'|'resist'|null, defenderCharacteristic: string|null, attackerCharacteristic: string|null }>}
 */
export async function resolveAcceptResistChoice({
  decision,
  definition,
  target,
  attackerActor,
  margin,
  effectName,
  variant = 'initial'
}) {
  const { resist } = definition;
  if (decision === 'accept') {
    return {
      choice: 'accept',
      defenderCharacteristic: null,
      attackerCharacteristic: null
    };
  }
  if (decision === 'resist') {
    const needsDefenderChoice = resist.defenderCharacteristics.length > 1;
    const needsAttackerChoice =
      resist.mode === EffectResistModes.CHARACTERISTIC &&
      resist.difficultySource === EffectDifficultySources.ATTACKER_ROLL &&
      resist.attackerCharacteristics.length > 1;
    if (!needsDefenderChoice && !needsAttackerChoice) {
      return {
        choice: 'resist',
        defenderCharacteristic: resist.defenderCharacteristics[0] ?? null,
        attackerCharacteristic: resist.attackerCharacteristics[0] ?? null
      };
    }
  }
  const dialog = new ExternalEffectAcceptResistDialog({
    target,
    definition,
    attacker: attackerActor,
    margin,
    effectName,
    variant
  });
  return dialog.prompt();
}

/**
 * Ask the user for a roll modifier (the usual mod dialog) before a resistance roll.
 * @param {string} [title]
 * @returns {Promise<number>} 0 when the dialog is closed or the input is not a number
 */
export async function askResistModifier(title = '') {
  const raw = await openModDialog({ title, resolveOnClose: true });
  const value = Number(raw);
  return Number.isFinite(value) ? value : 0;
}

/**
 * Prompt each target to accept or resist, then apply on failure / accept.
 * @param {object} params
 * @param {object} params.definition
 * @param {Actor[]} params.targets
 * @param {Actor} [params.attackerActor]
 * @param {number} [params.margin]
 * @param {number|null|undefined} [params.damagePercentage] Combat damage % when applied onHit.
 * @param {string} [params.effectName]
 * @param {string} [params.sourceUuid]
 * @param {'accept'|'resist'|null} [params.decision] Pre-made choice (chat message buttons).
 *   'accept' applies directly; 'resist' rolls without the popup unless the actor has to
 *   pick a characteristic. Null always shows the popup.
 * @returns {Promise<{ applied: Item[], resisted: Actor[], accepted: Actor[] }>}
 */
export async function promptExternalEffectApplication({
  definition,
  targets,
  attackerActor,
  margin = 0,
  damagePercentage = null,
  effectName,
  sourceUuid,
  decision = null
}) {
  const ensured = ensureAppliedExternalEffect(definition, {
    scalable: !!definition?.resist?.scale
  });

  if (!isAppliedExternalEffectActive(ensured)) {
    if (
      !ensured.effect?.changes?.length &&
      !ensured.scaledModifiers.length &&
      !ensured.resourceEffects.length &&
      !effectName &&
      !ensured.effect?.name &&
      !hasOutputText(ensured)
    ) {
      return { applied: [], resisted: [], accepted: [] };
    }
  }

  /** @type {Item[]} */
  const applied = [];
  /** @type {Actor[]} */
  const resisted = [];
  /** @type {Actor[]} */
  const accepted = [];

  // Kept on the item so later rerolls can rebuild the same difficulty.
  const applyOptions = {
    sourceName: effectName,
    sourceUuid,
    attackerUuid: attackerActor?.uuid ?? null,
    attackMargin: margin
  };

  const outputOnly = hasOutputText(ensured) && !hasMechanicalEffectPayload(ensured);
  const list = (targets ?? []).filter(Boolean);
  for (const target of list) {
    // An unconfigured default resist (no types, difficulty 0) must not open a roll
    // when the only payload is narrative text.
    if (
      ensured.resist.mode === EffectResistModes.NONE ||
      (outputOnly && !hasExternalEffectResistCheck(ensured))
    ) {
      const items = await applyExternalEffectsForFailure(
        target,
        ensured,
        0,
        applyOptions
      );
      applied.push(...items);
      accepted.push(target);
      continue;
    }

    const { choice, defenderCharacteristic, attackerCharacteristic } =
      await resolveAcceptResistChoice({
        decision,
        definition: ensured,
        target,
        attackerActor,
        margin,
        effectName
      });

    if (choice === 'accept') {
      accepted.push(target);
      // Accepting skips the roll: assume a 0 on the die, so the fail margin comes from the
      // resistance value alone and failure-dependent tiers / values still scale.
      const acceptedFailMargin = resolveAcceptedFailMargin({
        definition: ensured,
        defender: target,
        attacker: attackerActor,
        margin,
        damagePercentage,
        choices: { defenderCharacteristic, attackerCharacteristic }
      });
      const items = await applyExternalEffectsForFailure(
        target,
        ensured,
        acceptedFailMargin,
        applyOptions
      );
      applied.push(...items);
      continue;
    }

    if (choice !== 'resist') continue;

    const summaryName = effectName || ensured.effect?.name || target.name;
    let attackerModifier = 0;
    if (isOpposedCharacteristicRoll(ensured.resist)) {
      attackerModifier = await askAttackerResistModifier({
        attackerActor,
        effectName: summaryName
      });
    }
    const modifier = await askResistModifier(summaryName);
    const result = await resolveExternalEffectResist({
      definition: ensured,
      defender: target,
      attacker: attackerActor,
      margin,
      damagePercentage,
      choices: { defenderCharacteristic, attackerCharacteristic },
      modifier,
      attackerModifier
    });

    await postExternalEffectResistMessages(result, {
      actor: target,
      name: effectName || ensured.effect?.name || target.name
    });

    if (result.resisted) {
      resisted.push(target);
    } else {
      const items = await applyExternalEffectsForFailure(
        target,
        ensured,
        result.failMargin,
        applyOptions
      );
      applied.push(...items);
    }
  }

  return { applied, resisted, accepted };
}

export { ExternalEffectAcceptResistDialog };
