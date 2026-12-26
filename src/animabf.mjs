import { registerSettings, ABFSettingsKeys } from './utils/registerSettings';
import { Logger, TEMPLATE_PATHS } from './utils';
import ABFActorSheet from './module/actor/ABFActorSheet';
import ABFFoundryRoll from './module/rolls/ABFFoundryRoll';
import ABFCombat from './module/combat/ABFCombat';
import { ABFActor } from './module/actor/ABFActor';
import { registerHelpers } from './utils/handlebars-helpers/registerHelpers';
import ABFItemSheet from './module/items/ABFItemSheet';
import { ABFConfig } from './module/ABFConfig';
import ABFItem from './module/items/ABFItem';
import ABFActorDirectory from './module/SidebarDirectories/ABFActorDirectory';
import { registerCombatWebsocketRoutes } from './module/combat/websocket/registerCombatWebsocketRoutes';
import { attachCustomMacroBar } from './utils/attachCustomMacroBar';
import { registerKeyBindings } from './utils/registerKeyBindings';
import {
  applyMigrations,
  listMigrations,
  runMigrationById,
  promptSelectAndRunMigration
} from './module/migration/migrate';
import { registerGlobalTypes } from './utils/registerGlobalTypes';
import ABFCombatant from './module/combat/ABFCombatant';

import { chatActionHandlers } from './utils/chatActionHandlers.js';
import { preloadClickHandlers } from './module/actor/utils/createClickHandlers.js';

import { ABFAttackData } from './module/combat/ABFAttackData.js';
import { getChatContextMenuFactories } from './utils/buildChatContextMenu.js';
import { Templates, HandlebarsPartials } from './module/utils/constants';

import './scss/animabf.scss';

import { System, registerSystemOnGame } from './utils/systemMeta';

import { resolveTokenName } from './utils/tokenName.js';
import { FormulaEvaluator } from './utils/formulaEvaluator.js';

import { registerHandlebarsPartials } from './utils/handlebarsPartials.js';

import { macroCreators, macroExecutors } from './utils/macroCreatorRegistry.js';
import { resolveHotbarMacroCreatorId } from './utils/resolveHotbarMacroCreatorId.js';
import { ensureLinkedEffectForItem } from './module/actor/utils/ensureLinkedEffectForItem.js';
import { ABFItems } from './module/items/ABFItems.js';
import { injectActiveEffectStackFields } from './module/effects/injectActiveEffectStackFields.js';
import { enforceEffectStackLimit } from './module/effects/applyExternalEffect.js';
import {
  buildEffectStackKey,
  readEffectStackConfig
} from './module/effects/effectStacks.js';
import {
  canUserToggleExternalEffect,
  isExternalEffectDisableChange,
  warnExternalEffectToggleDenied
} from './module/effects/externalEffectPermissions.js';
import { inferAttributeFromFlavor } from './module/actor/utils/attributeDerivationMap.js';
import { getActiveEffectsBreakdownForAttribute } from './module/actor/utils/activeEffectsBreakdown.js';
import { formatAeBreakdownForFlavor } from './module/actor/utils/aeBreakdownFormat.js';
import {
  drawMassMemberBadge,
  refreshMassMemberBadgesForActor,
  shouldRefreshMassMemberBadge
} from './module/token/drawMassMemberBadge.js';
import { resolveActorFromSpeaker } from './module/actor/utils/resolveActorForRoll.js';
import { isMassOfEnemies } from './module/actor/utils/massSettings.js';
import { buildMassMemberCountUpdate } from './module/actor/utils/syncMassMemberCount.js';
import { buildMassAttackBonusUpdate } from './module/actor/utils/syncMassAttackBonus.js';

/* ------------------------------------ */
/* Initialize system */
/* ------------------------------------ */
Hooks.once('init', async () => {
  Logger.log('Initializing system');
  registerSystemOnGame();
  Logger.log(`Game Id:${System.id}`);

  window.ABFFoundryRoll = ABFFoundryRoll;
  CONFIG.Dice.rolls = [ABFFoundryRoll, ...CONFIG.Dice.rolls];

  // Load Handlebars templates
  await (foundry.applications.handlebars.loadTemplates ?? loadTemplates)(TEMPLATE_PATHS);
  await registerHandlebarsPartials(HandlebarsPartials);

  // Assign custom classes and constants here
  CONFIG.Actor.documentClass = ABFActor;

  CONFIG.config = ABFConfig;

  CONFIG.Combat.documentClass = ABFCombat;
  CONFIG.Combatant.documentClass = ABFCombatant;

  CONFIG.Item.documentClass = ABFItem;
  CONFIG.ui.actors = ABFActorDirectory;

  const ActorsCollection = foundry.documents?.collections?.Actors ?? Actors;
  const ItemsCollection = foundry.documents?.collections?.Items ?? Items;
  const ActorSheetV1 = foundry.appv1?.sheets?.ActorSheet ?? ActorSheet;
  const ItemSheetV1 = foundry.appv1?.sheets?.ItemSheet ?? ItemSheet;

  // Register custom sheets (if any)
  ActorsCollection.unregisterSheet('core', ActorSheetV1);
  ActorsCollection.registerSheet(System.id, ABFActorSheet, { makeDefault: true });

  ItemsCollection.unregisterSheet('core', ItemSheetV1);
  ItemsCollection.registerSheet(System.id, ABFItemSheet, {
    makeDefault: true
  });

  // Register custom system settings
  registerSettings(System.id);

  registerHelpers();

  registerKeyBindings();

  // Warm-up click handlers so they stay cached for later use from sheets
  preloadClickHandlers();
});

/* ------------------------------------ */
/* Setup system */
/* ------------------------------------ */
Hooks.once('setup', () => {
  // Do anything after initialization but before
  // ready
});

/* ------------------------------------ */
/* When ready */
/* ------------------------------------ */
Hooks.once('ready', async () => {
  if (game.user.isGM) {
    const creationVersion = game.settings.get(
      System.id,
      ABFSettingsKeys.WORLD_CREATION_SYSTEM_VERSION
    );
    if (!creationVersion) {
      await game.settings.set(
        System.id,
        ABFSettingsKeys.WORLD_CREATION_SYSTEM_VERSION,
        game.system.version
      );
      console.log(`Registrada versión de creación del mundo: ${game.system.version}`);
    }
  }

  registerCombatWebsocketRoutes();
  // attachCustomMacroBar();
  applyMigrations();
  registerGlobalTypes();

  const { registerExternalEffectLifecycle } = await import(
    './module/effects/externalEffectLifecycle.js'
  );
  registerExternalEffectLifecycle();

  const { registerExternalEffectSocket } = await import(
    './module/effects/requestExternalEffectApplication.js'
  );
  registerExternalEffectSocket();

  const { registerAskAttackerResistModifierSocket } = await import(
    './module/effects/askAttackerResistModifier.js'
  );
  registerAskAttackerResistModifierSocket();

  const { registerExternalEffectQaApi } = await import(
    './module/debug/externalEffectQa.js'
  );
  registerExternalEffectQaApi();

  // --- Expose public API for user macros (ABFAttackData) ---
  game.animabf ??= {};
  game.animabf.api ??= {};
  Object.assign(game.animabf.api, { ABFAttackData });

  game.animabf.migrations = {
    list: listMigrations,
    run: runMigrationById,
    promptSelectAndRun: promptSelectAndRunMigration
  };

  game.animabf.macros ??= {};

  const { ABFMacros } = await import('./module/macros/ABFMacros.js');
  Object.assign(game.animabf.macros, ABFMacros);

  game.animabf.macros.execute = async payload => {
    const { id, actorUuid, itemUuid, ...extra } = payload;
    const exec = macroExecutors[id];
    if (typeof exec !== 'function') return;

    const actor = await fromUuid(actorUuid);
    const item = await fromUuid(itemUuid);
    if (!actor || !item) return;

    return exec({ actor, item, ...extra });
  };

  // GM-side socket to update attack targets flag
  game.socket.on('system.animabf', async p => {
    if (!game.user.isGM) return;
    if (!p || p.op !== 'updateAttackTargets') return;

    const msg = game.messages.get(p.messageId);
    if (!msg) return;
    const kind = msg.getFlag(System.id, 'kind');
    if (kind !== 'attackData') return;

    const entry = p.entry ?? {};
    const targets = foundry.utils.duplicate(msg.getFlag(System.id, 'targets') ?? []);

    const findIndexByKey = (arr, e) => {
      if (e.tokenUuid) {
        const iTok = arr.findIndex(t => t.tokenUuid === e.tokenUuid);
        if (iTok >= 0) return iTok;
      }
      if (e.actorUuid && !e.tokenUuid) {
        return arr.findIndex(t => t.actorUuid === e.actorUuid && !t.tokenUuid);
      }
      return -1;
    };

    const i = findIndexByKey(targets, entry);
    if (i >= 0) targets[i] = { ...targets[i], ...entry };
    else targets.push(entry);

    await msg.setFlag(System.id, 'targets', targets);
    ui.chat?.updateMessage?.(msg);
  });
});

async function _handleChatMessage(message, html) {
  html.addEventListener('click', e => {
    const btn = e.target.closest('.contractible-button');
    if (btn) btn.closest('.contractible-group')?.classList.toggle('contracted');
  });

  if (!game.user.isGM) {
    html.querySelectorAll('.only-if-gm, [data-requires-permission="gm"]').forEach(el => el.remove());
  }
  const speakerActorId = message.speaker?.actor;
  const speakerActor = speakerActorId ? game.actors.get(speakerActorId) : null;
  if (
    speakerActor &&
    !speakerActor.testUserPermission(game.user, CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER)
  ) {
    html.querySelectorAll('.only-if-owner, [data-requires-permission="owner"]').forEach(el => el.remove());
  }

  html.addEventListener('click', e => {
    const btn = e.target.closest('.chat-action-button');
    if (!btn) return;
    const { action } = btn.dataset;
    const handler = chatActionHandlers[action];
    if (handler) handler(message, html, btn.dataset);
    else console.warn(`No handler found for action: ${action}`);
  });

  if (message.getFlag(System.id, 'kind') !== 'attackData') return;

  const flags = message.flags?.animabf ?? {};
  const targets = Array.isArray(flags.targets) ? [...flags.targets] : [];

  const rowId = `animabf-defense-row-${message.id}`;
  const row = html.querySelector(`#${rowId}`);
  if (!row) return;

  if (!targets.length) {
    row.innerHTML = '';
    if (game.user.isGM) {
      row.innerHTML = `<span class="hint" style="opacity:.7;">${game.i18n.localize('chat.attackData.noTargets')}</span>`;
    }
    return;
  }

  const order = { pending: 0, rolling: 1, done: 2, expired: 3 };
  targets.sort((a, b) => (order[a.state] ?? 99) - (order[b.state] ?? 99));

  const me = game.user;
  const enriched = targets.map(t => {
    const actor = t.actorUuid ? game.actors.get(t.actorUuid) : null;
    const canDefend =
      me.isGM || actor?.testUserPermission?.(me, CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER);
    const state = t.state ?? 'pending';
    const dot =
      state === 'done'
        ? '🟢'
        : state === 'rolling'
        ? '🟠'
        : state === 'expired'
        ? '⚪'
        : '🟡';

    const rollerName =
      state !== 'pending' && t.rolledBy
        ? game.users.get(t.rolledBy)?.name ?? t.rolledBy
        : null;

    const rollerTitle = rollerName
      ? game.i18n.format('chat.attackData.rollingBy', { name: rollerName })
      : '';

    // Token name resolver: UUID -> canvas -> same scene -> any scene
    const tokenName = (() => {
      const id = t.tokenUuid;
      if (!id) return null;
      try {
        if (typeof id === 'string' && id.includes('.')) {
          const doc = fromUuidSync(id);
          return doc?.name ?? doc?.document?.name ?? doc?.object?.name ?? null;
        }
        const onCanvas = canvas?.tokens?.get?.(id);
        if (onCanvas) return onCanvas.name ?? onCanvas.document?.name ?? null;

        const sceneId = message.speaker?.scene;
        if (sceneId) {
          const tok = game.scenes?.get(sceneId)?.tokens?.get?.(id);
          if (tok) return tok.name;
        }

        for (const s of game.scenes) {
          const tok = s.tokens?.get?.(id);
          if (tok) return tok.name;
        }
      } catch {}
      return null;
    })();

    const tokenLabel = resolveTokenName(
      { tokenUuid: t.tokenUuid, actorUuid: t.actorUuid },
      { message }
    );

    const label =
      t.label ?? tokenLabel ?? actor?.name ?? game.i18n.localize('chat.common.target');

    return {
      messageId: message.id,
      actorUuid: t.actorUuid ?? '',
      tokenUuid: t.tokenUuid ?? '',
      state,
      stateDot: dot,
      stateLabel: game.i18n.localize(`chat.attackData.state.${state}`),
      rollerName,
      rollerTitle,
      label,
      showDefendButton: !!(canDefend && state === 'pending')
    };
  });

  const fn = foundry.applications?.handlebars?.renderTemplate ?? renderTemplate;
  const chipsHTML = await fn(Templates.Chat.AttackTargetsChips, { targets: enriched });
  row.innerHTML = chipsHTML;
}

// renderChatMessageHTML available since v13 (renderChatMessage deprecated in v13, removed in v15)
Hooks.on('renderChatMessageHTML', (message, html) => _handleChatMessage(message, html));
Hooks.on('getChatMessageContextOptions', (_app, menu) => {
  const menuItemFactories = getChatContextMenuFactories();

  for (const makeItem of menuItemFactories) {
    const item = makeItem();
    if (Array.isArray(item)) menu.push(...item);
    else menu.push(item);
  }
});

Hooks.on('chatMessage', (chatLog, message, chatData) => {
  if (!message || !message.includes('@formula{')) return;
  if (chatData._animabfFormulaDone) return;

  const speaker = chatData.speaker || {};
  let actor = null;

  if (speaker.actor) {
    actor = game.actors.get(speaker.actor) ?? actor;
  }

  if (!actor && speaker.token) {
    try {
      const tokenDoc = fromUuidSync(speaker.token);
      actor = tokenDoc?.actor ?? actor;
    } catch (e) {
      console.error('Formula @ speaker.token resolve error', e);
    }
  }

  if (!actor && canvas?.tokens?.controlled?.length) {
    actor = canvas.tokens.controlled[0]?.actor ?? actor;
  }

  const replaced = message.replace(/@formula\{([^}]+)\}/g, (match, inner) => {
    const value = FormulaEvaluator.evaluate(inner, actor);
    return value ?? match;
  });

  if (replaced === message) return;

  chatData._animabfFormulaDone = true;
  chatLog.processMessage(replaced, chatData);
  return false;
});

Hooks.on('renderActiveEffectConfig', (app, html) => {
  injectActiveEffectStackFields(app, html);
});

// Cap copies of an `effect` item when it is created on an actor (drop, sheet, macro).
Hooks.on('preCreateItem', (item, _data, _options, userId) => {
  if (userId !== game.user.id) return;
  if (item?.type !== 'effect') return;
  const actor = item.parent;
  if (!actor || actor.documentName !== 'Actor') return;

  const stack = readEffectStackConfig(item.system?.effectData?.flags);
  const stackKey = buildEffectStackKey({
    stackKey: stack.stackKey,
    effectName: item.name
  });
  item.updateSource({
    'flags.animabf.stackKey': stackKey,
    'flags.animabf.appliedAt': Date.now()
  });

  if (stack.maxStacks <= 0) return;

  return (async () => {
    const allowed = await enforceEffectStackLimit(actor, {
      maxStacks: stack.maxStacks,
      stackOverflow: stack.stackOverflow,
      stackKey,
      failMargin: 0,
      name: item.name
    });
    return allowed ? true : false;
  })();
});

// When a system "effect" Item is created on an actor (drop to a token,
// macro, programmatic), make sure the matching ActiveEffect document also
// exists on the actor. Previously this only happened from the sheet's
// _onDropItem, so dropping an effect onto a token never created the AE and
// the modifiers were never applied until the user re-dragged through the
// sheet.
Hooks.on('createItem', async (item, _options, userId) => {
  if (userId !== game.user.id) return;
  if (item?.type !== 'effect' && item?.type !== 'externalEffect') return;
  const actor = item.parent;
  if (!actor) return;
  await ensureLinkedEffectForItem(actor, item);
});

// Enabling / disabling an external effect needs GM permission (or a role allowed in the
// TOGGLE_EXTERNAL_EFFECT_PERMISSION table). Enforced on both the item and its linked AE so
// no sheet, AE editor or macro path bypasses it.
Hooks.on('preUpdateActiveEffect', (effect, changes, _options, userId) => {
  if (userId !== game.user.id) return;
  if (!isExternalEffectDisableChange(effect, changes)) return;
  if (canUserToggleExternalEffect()) return;
  warnExternalEffectToggleDenied();
  return false;
});

Hooks.on('preUpdateItem', (item, changes, _options, userId) => {
  if (userId !== game.user.id) return;
  if (item?.type !== ABFItems.EXTERNAL_EFFECT) return;
  const next =
    foundry.utils.getProperty(changes, 'system.active') ?? changes['system.active'];
  if (next === undefined || next === null) return;
  if ((next !== false) === (item.system.active !== false)) return;
  if (canUserToggleExternalEffect()) return;
  warnExternalEffectToggleDenied();
  return false;
});

// Auto-release supernatural shields when their points reach 0 (manual edits included).
Hooks.on('updateItem', async (item, changes, _options, userId) => {
  if (userId !== game.user.id) return;
  if (item?.type !== ABFItems.SUPERNATURAL_SHIELD) return;
  if (changes.system?.shieldPoints === undefined) return;

  const points = Number(changes.system.shieldPoints);
  if (!Number.isFinite(points) || points > 0) return;

  const actor = item.parent;
  if (typeof actor?.deleteSupernaturalShield === 'function') {
    await actor.deleteSupernaturalShield(item.id);
  } else if (item.id) {
    await item.delete();
  }
});

// Allow dropping system "effect" / "externalEffect" items directly onto a token on the canvas.
// Foundry V13 does not route this drop into the token's actor by default for
// our effect type, so the item never reaches the sheet's _onDropItem flow.
// We intercept the canvas drop, resolve the token under the cursor and
// create the item ourselves; the createItem hook above then materializes the
// linked ActiveEffect.
Hooks.on('dropCanvasData', async (canvas, data) => {
  if (data?.type !== 'Item' || !data.uuid) return;

  const droppedItem = await fromUuid(data.uuid);
  if (!droppedItem || !['effect', 'externalEffect'].includes(droppedItem.type)) return;

  const gridSize = canvas.grid?.size ?? 100;
  const hit = canvas.tokens?.placeables?.find(t => {
    const w = (t.document?.width ?? 1) * gridSize;
    const h = (t.document?.height ?? 1) * gridSize;
    return data.x >= t.x && data.x <= t.x + w &&
           data.y >= t.y && data.y <= t.y + h;
  });
  if (!hit?.actor) return;

  await hit.actor.createEmbeddedDocuments('Item', [droppedItem.toObject()]);
  return false; // Prevent the default drop handling
});

// Universal trace: any roll-bearing chat message that comes from an actor
// of this system gets a breakdown of the Active Effects that contributed to
// the rolled attribute (Sangre de Orochi (+20), Ceguera parcial (-30), ...).
// Identifies the attribute from the roll's flavor text. Single touchpoint,
// covers all dialogs and macro-driven rolls without needing per-site wiring.
Hooks.on('preCreateChatMessage', (message, data, _options, _userId) => {
  try {
    if (!Array.isArray(data?.rolls) && !data?.roll) return;

    const speaker = data.speaker ?? message.speaker;
    if (!speaker) return;

    // Use the single resolver to make sure dialog and hook see the same
    // actor (the TokenActor with ActorDelta for unlinked tokens).
    const actor = resolveActorFromSpeaker(speaker);
    if (!actor) return;

    const flavor = data.flavor ?? message.flavor ?? '';
    const attribute = inferAttributeFromFlavor(flavor);
    if (!attribute) return;

    const breakdown = getActiveEffectsBreakdownForAttribute(actor, attribute);
    if (!breakdown.items.length) return;

    const suffix = formatAeBreakdownForFlavor(breakdown);
    if (!suffix) return;
    if (typeof flavor === 'string' && flavor.includes('<small><em>Mod')) return;

    message.updateSource({ flavor: `${flavor}${suffix}` });
  } catch (err) {
    console.warn('animabf: failed to enrich roll flavor with AE breakdown', err);
  }
});

Hooks.on('renderTokenHUD', async (hud, html) => {
  const root = hud.element ?? html?.[0];
  if (!root) return;

  const token = hud.object;
  const actor = token?.actor;
  if (!actor) return;

  const flagSystem = game.animabf.id;
  const flagKey = 'defensesCounter';

  const defensesCounter = (await actor.getFlag(flagSystem, flagKey)) ?? {
    accumulated: 0,
    keepAccumulating: true
  };
  const currentValue = Number(defensesCounter.accumulated) || 0;

  const middleCol = root.querySelector('.col.middle');
  if (!middleCol) return;

  let control = middleCol.querySelector('.attribute.abf-flag-value');
  if (!control) {
    control = document.createElement('div');
    control.classList.add('attribute', 'abf-flag-value');
    control.dataset.tooltip = 'Defensas adicionales';
    control.innerHTML = `
      <label style="margin-right: 4px;">DEF</label>
      <input type="number" name="abfFlagValue" min="0" step="1" value="0">
    `;
    middleCol.prepend(control);
  }

  const input = control.querySelector("input[name='abfFlagValue']");
  if (!input) return;

  input.value = currentValue;

  input.onchange = async ev => {
    ev.stopPropagation();
    const newValue = Number(ev.target.value) || 0;

    await actor.setFlag(flagSystem, flagKey, {
      ...defensesCounter,
      accumulated: newValue
    });
  };
});

Hooks.on('drawToken', (token, _layer) => {
  drawMassMemberBadge(token);
});

Hooks.on('refreshToken', token => {
  drawMassMemberBadge(token);
});

Hooks.on('preUpdateActor', (actor, changes) => {
  const newLife =
    foundry.utils.getProperty(changes, 'system.characteristics.secondaries.lifePoints.value') ??
    changes['system.characteristics.secondaries.lifePoints.value'];

  if (newLife !== undefined && isMassOfEnemies(actor)) {
    const update = buildMassMemberCountUpdate(actor, Number(newLife) || 0);
    if (update) {
      for (const [path, value] of Object.entries(update)) {
        foundry.utils.setProperty(changes, path, value);
      }
    }
  }

  const bonusUpdate = buildMassAttackBonusUpdate(actor, changes);
  if (!bonusUpdate) return;

  for (const [path, value] of Object.entries(bonusUpdate)) {
    foundry.utils.setProperty(changes, path, value);
  }
});

Hooks.on('updateActor', (actor, changes) => {
  if (!shouldRefreshMassMemberBadge(changes)) return;
  refreshMassMemberBadgesForActor(actor);
});

Hooks.on('hotbarDrop', (_bar, data, slot) => {
  if (data?.type !== 'Item' || !data.uuid) return;

  let item;
  try {
    item = fromUuidSync(data.uuid);
  } catch {
    return;
  }

  const actor = item?.parent;
  if (!actor) return;

  const creatorId = resolveHotbarMacroCreatorId(item);
  const creator = creatorId ? macroCreators[creatorId] : null;
  if (typeof creator !== 'function') return;

  // Return false synchronously so Foundry does not create its default "Display item" macro.
  void creator({ actor, item, slot });
  return false;
});

// // Auto-number unlinked tokens as "{name} (n)" when dropped
// Hooks.on('createToken', async doc => {
//   // Ignore linked tokens
//   if (doc.actorLink) return;

//   // Helper to escape regex
//   const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

//   const baseName = doc.name ?? doc.actor?.name ?? 'Token';
//   const rx = new RegExp(`^${esc(baseName)}(?: \\((\\d+)\\))?$`);

//   // Find siblings with same baseName
//   const siblings = doc.parent.tokens.filter(
//     t => t.id !== doc.id && rx.test(t.name ?? '')
//   );
//   let max = 0;
//   for (const t of siblings) {
//     const m = (t.name ?? '').match(rx);
//     if (m) max = Math.max(max, m[1] ? Number(m[1]) : 1);
//   }

//   const next = max ? max + 1 : 1;
//   await doc.update({ name: `${baseName} (${next})` });
// });

// Add any additional hooks if necessary

// This function allow us to use xRoot in templates to extract the root object in Handlebars template
// So, instead to do ../../../ etc... to obtain rootFolder, use xRoot instead
// https://handlebarsjs.com/guide/expressions.html#path-expressions

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
// eslint-disable-next-line func-names
Handlebars.JavaScriptCompiler.prototype.nameLookup = function (parent, name) {
  if (name.indexOf('xRoot') === 0) {
    return 'data.root';
  }

  if (/^[0-9]+$/.test(name)) {
    return `${parent}[${name}]`;
  }

  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-ignore
  if (Handlebars.JavaScriptCompiler.isValidJavaScriptVariableName(name)) {
    return `${parent}.${name}`;
  }

  return `${parent}['${name}']`;
};
