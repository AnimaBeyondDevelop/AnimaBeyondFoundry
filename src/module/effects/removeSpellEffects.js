import { ABFItems } from '../items/ABFItems.js';
import { removeStackedEffectItem } from './applyExternalEffect.js';
import { escapeHtml } from './effectChat.js';
import { pickExternalEffectExecutor } from './pickExternalEffectExecutor.js';

export const REMOVE_EFFECTS_SOCKET_OP = 'removeExternalEffects';
const SOCKET_NAME = 'system.animabf';
const FLAG_SCOPE = 'animabf';

/**
 * Whether an `externalEffect` item was created by `casterUuid` casting `spellUuid`.
 * @param {{ type?: string, flags?: object }} item
 * @param {{ spellUuid: string, casterUuid: string }} match
 * @returns {boolean}
 */
export function isEffectFromSpell(item, { spellUuid, casterUuid }) {
  if (!item || item.type !== ABFItems.EXTERNAL_EFFECT) return false;
  if (!spellUuid || !casterUuid) return false;
  const flags = item.flags?.[FLAG_SCOPE] ?? {};
  return flags.externalEffectSourceUuid === spellUuid && flags.attackerUuid === casterUuid;
}

/**
 * Effects a caster left on the given actors through one spell.
 * @param {Iterable<{ uuid: string, items?: Iterable<object> }>} actors
 * @param {{ spellUuid: string, casterUuid: string }} match
 * @returns {{ actor: object, item: object }[]}
 */
export function collectSpellEffects(actors, match) {
  const entries = [];
  const seen = new Set();
  for (const actor of actors) {
    if (!actor || seen.has(actor.uuid)) continue;
    seen.add(actor.uuid);
    for (const item of actor.items ?? []) {
      if (isEffectFromSpell(item, match)) entries.push({ actor, item });
    }
  }
  return entries;
}

/**
 * UUID of the spell a maintained-spell row refers to. New rows store it; old rows only
 * have the name, so fall back to the known spell with the same name.
 * @param {Actor} actor
 * @param {{ name?: string, system?: { spellUuid?: { value?: string } } }} selectedSpell
 * @returns {string}
 */
export function resolveSelectedSpellUuid(actor, selectedSpell) {
  const stored = selectedSpell?.system?.spellUuid?.value;
  if (stored) return stored;
  const spell = actor?.items?.find(
    item => item.type === ABFItems.SPELL && item.name === selectedSpell?.name
  );
  return spell?.uuid ?? '';
}

/**
 * Every actor that may carry effects: world actors and unlinked token actors.
 * @returns {Actor[]}
 */
function getAllActors() {
  const actors = [...(game.actors ?? [])];
  for (const scene of game.scenes ?? []) {
    for (const token of scene.tokens ?? []) {
      if (!token.actorLink && token.actor) actors.push(token.actor);
    }
  }
  return actors;
}

/**
 * @param {{ spellUuid: string, casterUuid: string }} match
 * @returns {{ actor: Actor, item: Item }[]}
 */
export function findSpellEffects(match) {
  return collectSpellEffects(getAllActors(), match);
}

/**
 * Ask which of the effects must be removed. Resolves the chosen entries (empty = keep all).
 * @param {{ actor: Actor, item: Item }[]} entries
 * @param {string} spellName
 * @returns {Promise<{ actor: Actor, item: Item }[]>}
 */
export function promptRemoveSpellEffects(entries, spellName) {
  const rows = entries
    .map(
      ({ actor, item }, index) => `
      <label class="spell-effect-row">
        <input type="checkbox" name="entry" value="${index}" checked />
        ${escapeHtml(actor.name)} — ${escapeHtml(item.name)}
      </label>`
    )
    .join('');

  const content = `
    <p>${game.i18n.format('anima.ui.mystic.selectedSpell.removeEffects.prompt', {
      spell: escapeHtml(spellName)
    })}</p>
    <form class="spell-effects-list">${rows}</form>`;

  return new Promise(resolve => {
    let settled = false;
    const finish = value => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    new Dialog({
      title: game.i18n.localize('anima.ui.mystic.selectedSpell.removeEffects.title'),
      content,
      buttons: {
        remove: {
          icon: '<i class="fas fa-trash"></i>',
          label: game.i18n.localize('anima.ui.mystic.selectedSpell.removeEffects.remove'),
          callback: html => {
            const root = html instanceof HTMLElement ? html : html[0];
            const checked = Array.from(
              root.querySelectorAll('input[name="entry"]:checked')
            ).map(input => entries[Number(input.value)]);
            finish(checked.filter(Boolean));
          }
        },
        keep: {
          icon: '<i class="fas fa-check"></i>',
          label: game.i18n.localize('anima.ui.mystic.selectedSpell.removeEffects.keep'),
          callback: () => finish([])
        }
      },
      default: 'keep',
      close: () => finish([])
    }).render(true);
  });
}

/**
 * @param {Actor} actor
 * @returns {(user: User) => boolean}
 */
function ownerChecker(actor) {
  return user =>
    !!actor?.testUserPermission?.(user, CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER);
}

/**
 * Remove the given effects, each one by a user allowed to touch its actor (socket when
 * the current user is not).
 * @param {{ actor: Actor, item: Item }[]} entries
 */
export async function removeSpellEffects(entries) {
  const users = Array.from(game.users ?? []);
  /** @type {Map<string, { actor: Actor, itemIds: string[] }[]>} */
  const remote = new Map();

  for (const { actor, item } of entries) {
    const executorId = pickExternalEffectExecutor({
      users,
      currentUserId: game.user.id,
      isOwner: ownerChecker(actor)
    });

    if (!executorId) {
      ui.notifications?.warn(
        game.i18n.format('anima.ui.externalEffect.request.noExecutor', { name: actor.name })
      );
      continue;
    }

    if (executorId === game.user.id) {
      // eslint-disable-next-line no-await-in-loop
      await removeStackedEffectItem(actor, item.id);
      continue;
    }

    const list = remote.get(executorId) ?? [];
    list.push({ actor, itemIds: [item.id] });
    remote.set(executorId, list);
  }

  for (const [userId, list] of remote) {
    game.socket.emit(SOCKET_NAME, {
      op: REMOVE_EFFECTS_SOCKET_OP,
      userId,
      payload: {
        entries: list.flatMap(({ actor, itemIds }) =>
          itemIds.map(itemId => ({ actorUuid: actor.uuid, itemId }))
        )
      }
    });
  }
}

/**
 * Socket side: remove the requested effects on actors this client may edit.
 * @param {{ entries?: { actorUuid: string, itemId: string }[] }} payload
 */
export async function removeExternalEffectsByRequest(payload) {
  for (const { actorUuid, itemId } of payload?.entries ?? []) {
    // eslint-disable-next-line no-await-in-loop
    const target = await fromUuid(actorUuid);
    const actor = target?.actor ?? target;
    if (!actor) continue;
    // eslint-disable-next-line no-await-in-loop
    await removeStackedEffectItem(actor, itemId);
  }
}

/**
 * Entry point when a maintained spell stops being maintained: offers to remove the
 * effects the caster left through it. Does nothing when there are none.
 * @param {Actor} caster
 * @param {{ name?: string, system?: object }} selectedSpell
 */
export async function offerRemoveSpellEffects(caster, selectedSpell) {
  const spellUuid = resolveSelectedSpellUuid(caster, selectedSpell);
  if (!spellUuid || !caster?.uuid) return;

  const entries = findSpellEffects({ spellUuid, casterUuid: caster.uuid });
  if (!entries.length) return;

  const chosen = await promptRemoveSpellEffects(entries, selectedSpell.name ?? '');
  if (chosen.length) await removeSpellEffects(chosen);
}
