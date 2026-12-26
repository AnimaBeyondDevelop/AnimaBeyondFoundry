import { Logger } from '../../utils';
import { ABFSettingsKeys } from '../../utils/registerSettings';
import { ABFActor } from '../actor/ABFActor';
import { ABFDialogs } from '../dialogs/ABFDialogs';
import ABFItem from '../items/ABFItem';
import isVersionGreater from '@module/utils/functions/isVersionGreater';

/** @typedef {import('./migrations/Migration').Migration} Migration */

/* ------------------------- Auto-discovery of migrations -------------------- */
// Eagerly import every JS module under ./migrations and nested folders.
// Tests live next to migrations but must not load in Foundry: vitest reads a
// worker config that does not exist here, and a throw aborts system init.
const migrationModules = import.meta.glob(
  [
    './migrations/*.js',
    './migrations/**/*.js',
    './**/migrations/*.js',
    './**/migrations/**/*.js',
    '!**/*.test.js'
  ],
  { eager: true }
);

/** @type {Record<string, Migration>} */
const MigrationList = (() => {
  const registry = {};

  /** @param {any} mig @param {string} src */
  const register = (mig, src) => {
    // Basic shape check
    if (!mig || typeof mig !== 'object') return;
    const { id, version, title } = mig;
    if (!id || !version || !title) return;

    if (registry[id]) {
      console.warn(
        `[ABF] migrations: override '${id}' from ${registry[id].__src} with ${src}`
      );
    }
    try {
      Object.defineProperty(mig, '__src', { value: src });
    } catch {}
    registry[id] = mig;
  };

  for (const p in migrationModules) {
    const mod = migrationModules[p];

    // 1) default export (single migration or array of migrations)
    if (mod?.default) {
      if (Array.isArray(mod.default))
        mod.default.forEach(m => register(m, `default@${p}`));
      else register(mod.default, `default@${p}`);
    }

    // 2) named export: "migrations" array
    if (Array.isArray(mod?.migrations)) {
      mod.migrations.forEach(m => register(m, `migrations@${p}`));
    }

    // 3) any other named exports that look like a Migration
    for (const [key, value] of Object.entries(mod)) {
      if (key === 'default' || key === 'migrations') continue;
      if (value && typeof value === 'object') register(value, `${key}@${p}`);
    }
  }

  console.debug(
    `[ABF] migrations loaded (${Object.keys(registry).length})`,
    Object.keys(registry)
  );
  return registry;
})();
/* -------------------------------------------------------------------------- */

/**
 * @param {Migration} migration
 * @returns {boolean} Wether the migration applies or not.
 */
function migrationApplies(migration) {
  /** @type {number} */
  const createdWith =
    game.settings.get(game.animabf.id, ABFSettingsKeys.WORLD_CREATION_SYSTEM_VERSION) ??
    '0.0.0';
  const applied = game.settings.get(game.animabf.id, ABFSettingsKeys.APPLIED_MIGRATIONS);

  const alreadyApplied = applied[migration.id];
  const wasCreatedAfter = !isVersionGreater(migration.version, createdWith);

  if (alreadyApplied || wasCreatedAfter) return false;

  return true;
}

/**
 * Clone actor/item system data into a plain object safe for persistence.
 * @param {object} system
 */
function serializeSystemForUpdate(system) {
  return foundry.utils.deepClone(system?.toObject?.() ?? system);
}

/**
 * Migrates a collection of items. If the collection are items belonging to an actor or pack,
 * a context needs to be provided for the `updateDocuments(...)` function.
 * @param {ABFItem[]} items
 * @param {Migration} migration
 * @param {{parent: ABFActor} | {pack: string} | {}} context - context for the Item.updateDocuments call
 */
async function migrateItemCollection(items, migration, context = {}) {
  if (migration.filterItems) items = items.filter(migration.filterItems);
  const length = items.length ?? items.size; // takes care of the case of a DocumentCollection

  if (length === 0 || !migration.updateItem) return;
  Logger.log(`Migrating ${length} Items.`);

  const migrated = await Promise.all(items.map(i => migration.updateItem(i)));

  const updates = migrated
    .map(i => {
      if (!i) return;
      const { _id, name, system } = i;
      return { _id, name, system };
    })
    .filter(u => u);

  await ABFItem.updateDocuments(updates, context);
}

/**
 * Migrates a collection of actors, applying the migration to their owned items also.
 * @param {ABFActor[]} actors
 * @param {Migration} migration
 * @param {{parent: ABFActor} | {pack: string} | {}} context - context for the updateDocuments calls
 */
async function migrateActorCollection(actors, migration, context = {}, options = {}) {
  if (migration.filterActors) actors = actors.filter(migration.filterActors);
  const length = actors.length ?? actors.size; // takes care of the case of a DocumentCollection
  if (length === 0 || (!migration.updateItem && !migration.updateActor)) return;
  if (!options.skipCountLog) Logger.log(`Migrating ${length} Actors.`);

  if (migration.updateItem) {
    await Promise.all(
      actors.map(async a => migrateItemCollection(a.items, migration, { parent: a }))
    );
  }
  if (migration.updateActor) {
    const total = options.totalCount ?? length;
    let index = options.startIndex ?? 0;
    const progressLabel = options.progressLabel ?? 'Migrating actor';

    for (const actor of actors) {
      index++;
      try {
        Logger.log(`${progressLabel} ${index}/${total}: ${actor.name}`);
        const result = await migration.updateActor(actor, context);
        // false = migration persisted inline (partial updateActor patches)
        if (result === false) continue;
        if (!result) continue;

        await result.update(
          { system: serializeSystemForUpdate(result.system) },
          { render: false, ...context }
        );
      } catch (err) {
        console.warn(
          `[ABF] Failed to migrate actor "${actor.name}" (${actor.id}): ${err?.message ?? err}`
        );
      }
    }
  }
}

/**
 * Migrates the actors from unlinked tokens presents on a collection of scenes
 * @param {Scene[]} scenes
 * @param {Migration} migration
 * @param {{parent: ABFActor} | {pack: string} | {}} context - context for the updateDocuments calls
 */
async function migrateUnlinkedActors(scenes, migration) {
  const length = scenes?.length ?? scenes?.size ?? 0;
  if (length === 0 || (!migration.updateItem && !migration.updateActor)) return;

  /** @type {{ scene: Scene, token: TokenDocument }[]} */
  const entries = [];
  for (const scene of scenes) {
    for (const token of scene.tokens.filter(t => !t.actorLink && t.actor)) {
      if (migration.filterActors && !migration.filterActors(token.actor)) continue;
      entries.push({ scene, token });
    }
  }
  if (!entries.length) return;

  Logger.log(`Migrating ${entries.length} unlinked token actors.`);

  let index = 0;
  for (const { scene, token } of entries) {
    index++;
    await migrateActorCollection([token.actor], migration, {}, {
      skipCountLog: true,
      startIndex: index,
      totalCount: entries.length,
      progressLabel: `Unlinked token actor (${scene.name})`
    });
  }
}

/**
 * Migrates world items
 * @param {Migration} migration
 */
async function migrateWorldItems(migration) {
  if (!migration.updateItem) return;
  await migrateItemCollection(game.items, migration);
}

/**
 * Migrates world actors (including unlinked tokens on world's scenes), and their owned items.
 * @param {Migration} migration
 */
async function migrateWorldActors(migration) {
  if (!migration.updateActor && !migration.updateItem) return;

  // Ensure we wait for both migrations to finish
  await migrateActorCollection(game.actors, migration);
  await migrateUnlinkedActors(game.scenes, migration);
}

/**
 * @param {Migration} migration
 */
async function migratePacks(migration) {
  const packTypes = migration.updateItem
    ? ['Actor', 'Item', 'Scene']
    : ['Actor', 'Scene'];

  const candidatePacks = game.packs.filter(p => packTypes.includes(p.metadata.type));

  const packs = [];
  for (const pack of candidatePacks) {
    // Skip packs that are not writable (common for module compendiums)
    const isWorldPack = pack.metadata.packageType === 'world';
    if (!isWorldPack) continue;

    const packObj = {
      pack,
      wasLocked: pack.locked,
      id: pack.metadata.id,
      type: pack.metadata.type,
      documents: []
    };

    try {
      if (pack.locked) await pack.configure({ locked: false });
      packObj.documents = await pack.getDocuments();
      packs.push(packObj);
    } catch (e) {
      // Do not abort the whole migration because of a single pack
      console.warn(`[ABF] Skipping pack ${pack.metadata.id}: ${e}`);
      // Best effort: if configure half-worked, re-lock it
      try {
        if (packObj.wasLocked) await pack.configure({ locked: true });
      } catch {}
    }
  }

  const migrate = {
    Actor: migrateActorCollection,
    Item: migrateItemCollection,
    Scene: migrateUnlinkedActors
  };

  for (const p of packs) {
    try {
      await migrate[p.type](p.documents, migration, { pack: p.id });
    } catch (e) {
      console.warn(`[ABF] Failed migrating pack ${p.id}: ${e}`);
    } finally {
      if (p.wasLocked) {
        try {
          await p.pack.configure({ locked: true });
        } catch {}
      }
    }
  }
}

/**
 * @param {Migration} migration
 * @todo Implement this function
 */
function migrateTokens(migration) {
  if (migration.updateToken) {
    throw new Error(
      'AnimaBF | Trying to update tokens with a migration, but `migrateTokens()` function in `migrate.js` not defined yet'
    );
  }
}

/**
 * @param {Migration} migration - The migration version to be applied
 * @returns {Promise<boolean>} - Whether the migration has been succesfully applied or not.
 */
async function applyMigration(migration) {
  try {
    Logger.log(`Applying migration ${migration.id}.`);
    game.animabf._migrationActive = true;

    await migrateWorldItems(migration);
    await migrateWorldActors(migration);
    await migratePacks(migration);
    migrateTokens(migration);
    migration.migrate?.();

    Logger.log(`Migration ${migration.id} completed.`);

    const currentVersion = game.system.version;
    const applied = foundry.utils.deepClone(
      game.settings.get(game.animabf.id, ABFSettingsKeys.APPLIED_MIGRATIONS) ?? {}
    );
    applied[migration.id] = currentVersion;
    await game.settings.set(
      game.animabf.id,
      ABFSettingsKeys.APPLIED_MIGRATIONS,
      applied
    );

    // TODO: add french translation for the warning dialog also.
    await ABFDialogs.prompt(
      game.i18n.format('dialogs.migrations.success', {
        version: migration.version,
        title: migration.title
      })
    );
    return true;
  } catch (err) {
    Logger.error(`Error when trying to apply migration ${migration.version}:\n${err}`);
    await ABFDialogs.prompt(
      game.i18n.format('dialogs.migrations.error', {
        version: migration.version,
        error: err
      })
    );
  } finally {
    game.animabf._migrationActive = false;
  }
  return false;
}

/**
 * @param {Migration} a
 * @param {Migration} b
 */
function compareMigrations(a, b) {
  if (a.version !== b.version) return isVersionGreater(a.version, b.version) ? 1 : -1;
  return (a.order ?? 0) - (b.order ?? 0);
}

/**
 * All registered migrations (for macros / debugging).
 * @returns {Array<{
 *   id: string,
 *   version: string,
 *   order: number,
 *   title: string,
 *   description: string,
 *   applied: boolean,
 *   appliedAtSystemVersion: string|null
 * }>}
 */
export function listMigrations() {
  const applied =
    game.settings.get(game.animabf.id, ABFSettingsKeys.APPLIED_MIGRATIONS) ?? {};

  return Object.values(MigrationList)
    .slice()
    .sort(compareMigrations)
    .map(m => ({
      id: m.id,
      version: m.version,
      order: m.order ?? 0,
      title: m.title,
      description: m.description ?? '',
      applied: !!applied[m.id],
      appliedAtSystemVersion: applied[m.id] ?? null
    }));
}

/**
 * Force-run one migration by id (ignores pending filter). GM only.
 * @param {string} migrationId
 * @returns {Promise<boolean>}
 */
export async function runMigrationById(migrationId) {
  if (!game.user?.isGM) {
    ui.notifications?.error(game.i18n.localize('dialogs.migrations.gmOnly'));
    return false;
  }

  const migration = MigrationList[migrationId];
  if (!migration) {
    ui.notifications?.error(`Unknown migration id: ${migrationId}`);
    return false;
  }

  return applyMigration(migration);
}

/**
 * Dialog: pick any registered migration and run it. GM only.
 * @returns {Promise<boolean>}
 */
export async function promptSelectAndRunMigration() {
  if (!game.user?.isGM) {
    ui.notifications?.error(game.i18n.localize('dialogs.migrations.gmOnly'));
    return false;
  }

  const entries = listMigrations();
  if (!entries.length) {
    ui.notifications?.warn('No migrations registered.');
    return false;
  }

  const escape = s =>
    String(s ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');

  const options = entries
    .map(m => {
      const mark = m.applied ? '✓' : '·';
      const label = `${mark} [${m.version}] ${m.title} (${m.id})`;
      return `<option value="${escape(m.id)}">${escape(label)}</option>`;
    })
    .join('');

  const selectedId = await new Promise(resolve => {
    let settled = false;
    const finish = value => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    new Dialog({
      title: game.i18n.localize('dialogs.migrations.selectTitle'),
      content: `
        <p>${game.i18n.localize('dialogs.migrations.selectHint')}</p>
        <div class="form-group">
          <label>${game.i18n.localize('dialogs.migrations.selectLabel')}</label>
          <select name="migrationId" style="width:100%">${options}</select>
        </div>
      `,
      buttons: {
        cancel: {
          icon: '<i class="fas fa-times"></i>',
          label: game.i18n.localize('Cancel') || 'Cancel',
          callback: () => finish(null)
        },
        run: {
          icon: '<i class="fas fa-play"></i>',
          label: game.i18n.localize('dialogs.migrations.run'),
          callback: html => {
            const value = html.find('[name="migrationId"]').val();
            finish(value || null);
          }
        }
      },
      default: 'run',
      close: () => finish(null)
    }).render(true);
  });

  if (!selectedId) return false;

  const migration = MigrationList[selectedId];
  if (!migration) {
    ui.notifications?.error(`Unknown migration id: ${selectedId}`);
    return false;
  }

  const confirm = await ABFDialogs.confirm(
    game.i18n.localize('dialogs.migrations.title'),
    `${game.i18n.localize('dialogs.migrations.content')}<br><hr><br>` +
      '<h4>Details of the migration (only English available):</h4>' +
      `<strong>Id:</strong> ${migration.id}<br>` +
      `<strong>Title:</strong> ${migration.title}<br>` +
      `<strong>Version:</strong> ${migration.version}<br>` +
      `<strong>Description:</strong> ${migration.description}`
  );

  if (confirm !== 'confirm') return false;

  return applyMigration(migration);
}

/** Pending migrations only — called automatically on world ready. */
export async function applyMigrations() {
  if (!game.user.isGM) {
    return;
  }

  const migrations = Object.values(MigrationList)
    .filter(migration => migrationApplies(migration))
    .sort(compareMigrations);

  for (const migration of migrations) {
    const result = await ABFDialogs.confirm(
      game.i18n.localize('dialogs.migrations.title'),
      `${game.i18n.localize('dialogs.migrations.content')}<br><hr><br>` +
        '<h4>Details of the migration (only English available):</h4>' +
        `<strong>Title:</strong> ${migration.title}<br>` +
        `<strong>Description:</strong> ${migration.description}`
    );
    if (result === 'confirm') {
      await applyMigration(migration);
    } else {
      break;
    }
  }
}
