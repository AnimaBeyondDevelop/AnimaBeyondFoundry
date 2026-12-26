import { ABFItems } from '../items/ABFItems.js';
import {
  promptEffectDefaultsMigration,
  runEffectDefaultsMigration
} from '../effects/migrateEffectDefaults.js';
import {
  createAppliedExternalEffect,
  EffectApplicationModes,
  EffectResistModes,
  EffectDurationModes
} from '../types/common/effectApplicationCheck.js';
import { INITIAL_MYSTIC_SPELL_DATA } from '../types/mystic/SpellItemConfig.js';
import { INITIAL_PSYCHIC_POWER_DATA } from '../types/psychic/PsychicPowerItemConfig.js';
import { ABFSettingsKeys } from '../../utils/settingKeys.js';

const QA_FLAG = 'externalEffectQa';

/**
 * Build a visible appliedEffect for manual QA (attack penalty + optional resist).
 * @param {{
 *   name: string,
 *   application?: string,
 *   resistMode?: string,
 *   difficulty?: number,
 *   resistTypes?: string[],
 *   rounds?: number,
 *   attackPenalty?: number
 * }} opts
 */
function buildQaAppliedEffect({
  name,
  application = EffectApplicationModes.AUTOMATIC,
  resistMode = EffectResistModes.NONE,
  difficulty = 0,
  resistTypes = [],
  rounds = 2,
  attackPenalty = -20
}) {
  const applied = createAppliedExternalEffect({ scalable: false });
  applied.application = application;
  applied.resist.mode = resistMode;
  applied.resist.difficultyValue = difficulty;
  applied.resist.types = [...resistTypes];
  applied.duration.mode = EffectDurationModes.FIXED;
  applied.duration.rounds = rounds;

  const snap = {
    name,
    icon: 'icons/svg/aura.svg',
    disabled: false,
    changes: [
      {
        key: 'system.combat.attack.final.value',
        mode: 2,
        type: 'add',
        value: attackPenalty,
        priority: null
      }
    ],
    duration: { rounds, turns: 0 },
    transfer: false,
    flags: {}
  };

  applied.effect = foundry.utils.deepClone(snap);
  applied.effects = [{ failBy: 0, effect: foundry.utils.deepClone(snap), effectSourceUuid: null }];
  return applied;
}

/**
 * @param {string} name
 * @param {object} systemPatch
 */
async function createOrReplaceWorldItem(name, type, system) {
  const existing = game.items.find(
    i => i.getFlag('animabf', QA_FLAG) && i.name === name && i.type === type
  );
  if (existing) await existing.delete();

  return Item.create({
    name,
    type,
    system,
    flags: { animabf: { [QA_FLAG]: true } }
  });
}

/**
 * @param {string} name
 */
async function createOrReplaceActor(name) {
  const existing = game.actors.find(
    a => a.getFlag('animabf', QA_FLAG) && a.name === name
  );
  if (existing) await existing.delete();

  return Actor.create({
    name,
    type: 'character',
    flags: { animabf: { [QA_FLAG]: true } }
  });
}

/**
 * Seed a minimal Foundry setup to click-test applied external effects.
 * GM only. Creates/replaces QA actors + items tagged with flag animabf.externalEffectQa.
 *
 * @returns {Promise<object>} handles for console follow-up
 */
export async function seedExternalEffectQa() {
  if (!game.user?.isGM) {
    ui.notifications?.error('Solo el GM puede sembrar el escenario QA de efectos externos.');
    return null;
  }

  const attacker = await createOrReplaceActor('QA Attacker (External Effect)');
  const defender = await createOrReplaceActor('QA Defender (External Effect)');

  // Give defender some resistances so resist rolls are meaningful.
  await defender.update({
    'system.characteristics.secondaries.resistances.magic.base.value': 40,
    'system.characteristics.secondaries.resistances.psychic.base.value': 40
  });

  await attacker.update({
    'system.mystic.zeon.value': 500,
    'system.mystic.zeon.max': 500,
    'system.mystic.magicProjection.imbalance.offensive.base.value': 100,
    'system.psychic.psychicPoints.value': 20,
    'system.psychic.psychicPoints.max': 20,
    'system.psychic.psychicPotential.base.value': 140,
    'system.psychic.psychicProjection.base.value': 100
  });

  const spellAutoSystem = foundry.utils.deepClone(INITIAL_MYSTIC_SPELL_DATA);
  spellAutoSystem.combatType.value = 'attack';
  spellAutoSystem.grades.base.zeon.value = 10;
  spellAutoSystem.grades.base.damage.value = 40;
  spellAutoSystem.grades.base.appliedEffect = buildQaAppliedEffect({
    name: 'QA Auto Debuff',
    application: EffectApplicationModes.AUTOMATIC,
    resistMode: EffectResistModes.RESISTANCE,
    difficulty: 80,
    resistTypes: ['magic'],
    attackPenalty: -25
  });

  const spellOnHitSystem = foundry.utils.deepClone(INITIAL_MYSTIC_SPELL_DATA);
  spellOnHitSystem.combatType.value = 'attack';
  spellOnHitSystem.grades.base.zeon.value = 10;
  spellOnHitSystem.grades.base.damage.value = 40;
  spellOnHitSystem.grades.base.appliedEffect = buildQaAppliedEffect({
    name: 'QA OnHit Debuff',
    application: EffectApplicationModes.ON_HIT,
    resistMode: EffectResistModes.RESISTANCE,
    difficulty: 80,
    resistTypes: ['magic'],
    attackPenalty: -15
  });

  const spellNoneSystem = foundry.utils.deepClone(INITIAL_MYSTIC_SPELL_DATA);
  spellNoneSystem.combatType.value = 'attack';
  spellNoneSystem.grades.base.zeon.value = 5;
  spellNoneSystem.grades.base.damage.value = 20;
  spellNoneSystem.grades.base.appliedEffect = buildQaAppliedEffect({
    name: 'QA No-Resist Debuff',
    application: EffectApplicationModes.AUTOMATIC,
    resistMode: EffectResistModes.NONE,
    attackPenalty: -10
  });

  const psychicSystem = foundry.utils.deepClone(INITIAL_PSYCHIC_POWER_DATA);
  psychicSystem.combatType.value = 'attack';
  for (const key of Object.keys(psychicSystem.effects)) {
    psychicSystem.effects[key].damage.value = 30;
    psychicSystem.effects[key].appliedEffect = buildQaAppliedEffect({
      name: `QA Psychic @${key}`,
      application: EffectApplicationModes.AUTOMATIC,
      resistMode: EffectResistModes.RESISTANCE,
      difficulty: Number(key),
      resistTypes: ['psychic'],
      attackPenalty: -Number(key) / 10
    });
  }
  // Make mid-tier obvious for the 135 → 120 check.
  psychicSystem.effects[120].appliedEffect = buildQaAppliedEffect({
    name: 'QA Psychic MID-120',
    application: EffectApplicationModes.AUTOMATIC,
    resistMode: EffectResistModes.NONE,
    attackPenalty: -50
  });
  psychicSystem.effects[140].appliedEffect = buildQaAppliedEffect({
    name: 'QA Psychic HIGH-140',
    application: EffectApplicationModes.AUTOMATIC,
    resistMode: EffectResistModes.NONE,
    attackPenalty: -5
  });

  const [spellAuto, spellOnHit, spellNone, psychic] = await Promise.all([
    createOrReplaceWorldItem('QA Spell Automatic', ABFItems.SPELL, spellAutoSystem),
    createOrReplaceWorldItem('QA Spell OnHit', ABFItems.SPELL, spellOnHitSystem),
    createOrReplaceWorldItem('QA Spell NoResist', ABFItems.SPELL, spellNoneSystem),
    createOrReplaceWorldItem('QA Psychic Power', ABFItems.PSYCHIC_POWER, psychicSystem)
  ]);

  const toActorItem = doc => {
    const data = doc.toObject();
    delete data._id;
    return data;
  };

  await attacker.createEmbeddedDocuments('Item', [
    toActorItem(spellAuto),
    toActorItem(spellOnHit),
    toActorItem(spellNone),
    toActorItem(psychic)
  ]);

  const scene = canvas?.scene;
  if (scene && canvas.ready) {
    const old = canvas.tokens.placeables.filter(t =>
      t.actor?.getFlag('animabf', QA_FLAG)
    );
    if (old.length) {
      await canvas.scene.deleteEmbeddedDocuments(
        'Token',
        old.map(t => t.id)
      );
    }

    const [atkToken, defToken] = await canvas.scene.createEmbeddedDocuments('Token', [
      {
        name: attacker.name,
        actorId: attacker.id,
        actorLink: true,
        x: canvas.grid.size * 4,
        y: canvas.grid.size * 4,
        disposition: 1
      },
      {
        name: defender.name,
        actorId: defender.id,
        actorLink: true,
        x: canvas.grid.size * 8,
        y: canvas.grid.size * 4,
        disposition: -1
      }
    ]);

    ui.notifications?.info(
      'QA External Effect listo: tokens en escena. Selecciona el defensor y castea desde el attacker.'
    );

    return {
      attacker,
      defender,
      spellAuto,
      spellOnHit,
      spellNone,
      psychic,
      atkToken,
      defToken
    };
  }

  ui.notifications?.info(
    'QA External Effect: actores e items creados. Abre una escena y coloca tokens, o vuelve a ejecutar seed.'
  );

  return { attacker, defender, spellAuto, spellOnHit, spellNone, psychic };
}

/**
 * List external effects on the controlled token / actor.
 */
export function inspectExternalEffectsOnControlled() {
  const actor =
    canvas.tokens.controlled[0]?.actor ??
    game.user?.character ??
    null;
  if (!actor) {
    ui.notifications?.warn('Selecciona un token o asigna un personaje.');
    return null;
  }

  const items = actor.items.filter(i => i.type === ABFItems.EXTERNAL_EFFECT);
  const report = {
    actor: actor.name,
    uuid: actor.uuid,
    externalEffects: items.map(i => ({
      id: i.id,
      name: i.name,
      active: i.system?.active,
      application: i.system?.application,
      resistMode: i.system?.resist?.mode,
      duration: i.system?.duration,
      sourceUuid: i.flags?.animabf?.externalEffectSourceUuid,
      failMargin: i.flags?.animabf?.failMargin,
      changes: i.system?.effect?.changes ?? []
    })),
    linkedActiveEffects: actor.effects.contents
      .filter(e => e.origin?.includes('Item.'))
      .map(e => ({
        id: e.id,
        name: e.name,
        disabled: e.disabled,
        origin: e.origin,
        duration: e.duration
      }))
  };

  console.table(report.externalEffects);
  console.log('[animabf QA] inspectExternalEffectsOnControlled', report);
  ui.notifications?.info(
    `${actor.name}: ${items.length} externalEffect(s). Detalle en consola (F12).`
  );
  return report;
}

/**
 * Clear migration marks so applied-external-effect migrations can re-run on reload.
 */
export async function resetExternalEffectMigrationMarks() {
  if (!game.user?.isGM) {
    ui.notifications?.error('Solo el GM puede resetear marcas de migración.');
    return;
  }

  const applied = {
    ...(game.settings.get(game.animabf.id, ABFSettingsKeys.APPLIED_MIGRATIONS) ?? {})
  };
  delete applied['migration_applied-external-effect-v1'];
  delete applied['migration_applied-external-effect-v2'];
  delete applied['migration_applied-external-effect-fail-tiers'];
  await game.settings.set(game.animabf.id, ABFSettingsKeys.APPLIED_MIGRATIONS, applied);
  ui.notifications?.warn(
    'Marcas de migración de external effect borradas. Recarga el world (F5) para reaplicarlas.'
  );
  return applied;
}

/**
 * Delete all actors/items created by seedExternalEffectQa.
 */
export async function cleanupExternalEffectQa() {
  if (!game.user?.isGM) return;

  const items = game.items.filter(i => i.getFlag('animabf', QA_FLAG));
  const actors = game.actors.filter(a => a.getFlag('animabf', QA_FLAG));

  if (canvas?.scene) {
    const tokens = canvas.tokens.placeables.filter(t =>
      t.actor?.getFlag('animabf', QA_FLAG)
    );
    if (tokens.length) {
      await canvas.scene.deleteEmbeddedDocuments(
        'Token',
        tokens.map(t => t.id)
      );
    }
  }

  if (items.length) await Item.deleteDocuments(items.map(i => i.id));
  if (actors.length) await Actor.deleteDocuments(actors.map(a => a.id));

  ui.notifications?.info(
    `QA limpiado: ${actors.length} actor(es), ${items.length} item(s) de world.`
  );
}

/**
 * Register console helpers under game.animabf.debug.externalEffects
 */
export function registerExternalEffectQaApi() {
  game.animabf ??= {};
  game.animabf.debug ??= {};
  game.animabf.debug.externalEffects = {
    seed: seedExternalEffectQa,
    inspect: inspectExternalEffectsOnControlled,
    resetMigrations: resetExternalEffectMigrationMarks,
    cleanup: cleanupExternalEffectQa,
    // One-off tool (not a migration): moves old default values to the new defaults.
    migrateDefaults: promptEffectDefaultsMigration,
    runMigrateDefaults: runEffectDefaultsMigration
  };

  if (game.user?.isGM) {
    console.log(
      '%c[animabf] QA External Effects listo',
      'color:#6af',
      '\n  await game.animabf.debug.externalEffects.seed()',
      '\n  game.animabf.debug.externalEffects.inspect()',
      '\n  await game.animabf.debug.externalEffects.resetMigrations()',
      '\n  await game.animabf.debug.externalEffects.cleanup()',
      '\n  await game.animabf.debug.externalEffects.migrateDefaults()'
    );
  }
}
