import {
  ResistanceTypes,
  ResistanceSelectionModes,
  ResistanceApplicationModes,
  RESISTANCE_TYPE_KEYS,
  ensureResistanceCheck
} from './resistanceCheck.js';
import {
  createScalableStat,
  ensureScalableStat,
  evaluateScalableStat,
  readScaleMax,
  DEFAULT_ENTITY_POWER_SCALE_PER
} from '../mystic/entityPowerScale.js';
import { INITIAL_EFFECT_DATA } from '../effects/EffectItemConfig.js';
import { TICK_PHASE_DEFAULT, ensureEffectTickPhase } from '../../effects/tickPhase.js';
import {
  createDefaultRecovery,
  ensureModifierRecovery,
  ensureRecovery
} from '../../effects/effectRecovery.js';

/**
 * How / when the external effect is forced onto targets.
 * @readonly
 * @enum {string}
 */
export const EffectApplicationModes = {
  ON_HIT: ResistanceApplicationModes.ON_HIT,
  AUTOMATIC: ResistanceApplicationModes.AUTOMATIC
};

/**
 * Defender check used when resisting an external effect.
 * @readonly
 * @enum {string}
 */
export const EffectResistModes = {
  NONE: 'none',
  CHARACTERISTIC: 'characteristic',
  RESISTANCE: 'resistance'
};

/**
 * Former standalone resist mode; now a `presence` entry of the resistance types.
 * Only read to normalize legacy data.
 */
const LEGACY_PRESENCE_MODE = 'presence';

/**
 * How the difficulty number for a characteristic resist is obtained.
 * Defender always rolls against that number.
 * @readonly
 * @enum {string}
 */
export const EffectDifficultySources = {
  FIXED: 'fixed',
  VALUE_PLUS_DIE: 'valuePlusDie',
  ATTACKER_ROLL: 'attackerRoll'
};

/**
 * How long an applied external effect lasts (in combat rounds / asaltos).
 * @readonly
 * @enum {string}
 */
export const EffectDurationModes = {
  FIXED: 'fixed',
  BY_FAILURE: 'byFailure',
  INDEFINITE: 'indefinite'
};

/** Primary characteristic keys usable in characteristic resists. */
export const PRIMARY_CHARACTERISTIC_KEYS = Object.freeze([
  'agility',
  'constitution',
  'dexterity',
  'strength',
  'intelligence',
  'perception',
  'power',
  'willPower'
]);

/**
 * @typedef {object} EmbeddedEffectSnapshot
 * @property {string} [name]
 * @property {string} icon
 * @property {boolean} disabled
 * @property {object[]} changes
 * @property {object} duration
 * @property {boolean} transfer
 * @property {object} flags
 */

/**
 * @typedef {object} EffectResistData
 * @property {string} mode {@link EffectResistModes}
 * @property {string[]} defenderCharacteristics
 * @property {string[]} attackerCharacteristics
 * @property {string} difficultySource {@link EffectDifficultySources}
 * @property {number} difficultyValue
 * @property {{ amount: number, per: number }} [scale]
 * @property {string[]} types Resistance type keys when mode=resistance
 * @property {string} selection {@link ResistanceSelectionModes}
 * @property {boolean} allowComposure
 * @property {boolean} applyStatDifference When true, gaps above 4 between opposed
 *   characteristic finals count double (Anima rule). Default true.
 * @property {boolean} applyAttackDifferenceModifier When true and the effect is applied
 *   onHit with a damage %, the attacker side gets -3 (<100%) or +3 (>200%). Default false.
 */

/**
 * How an applied effect can be released before / without its duration running out.
 * - `none`: no liberation (an `indefinite` effect must be removed by hand).
 * - `resist`: every `interval` rounds the affected actor rolls a resistance; passing frees them.
 * - `manual`: every `interval` rounds the table is reminded of `condition`, with a release button.
 * @readonly
 * @enum {string}
 */
export const EffectLiberationModes = {
  NONE: 'none',
  RESIST: 'resist',
  MANUAL: 'manual'
};

/**
 * Liberation resist mode that reuses the effect's own resist check (same characteristic /
 * resistance, difficulty and options). The other modes are an explicit, different check.
 */
export const LIBERATION_RESIST_SAME = 'same';

/**
 * @typedef {object} EffectLiberationResistData
 * @property {string} mode `same` (the effect's own check) or one of EffectResistModes
 *   (characteristic, resistance)
 * @property {string} characteristic Primary characteristic key (mode=characteristic)
 * @property {string} resistanceType Resistance key (mode=resistance)
 * @property {number} difficultyValue
 * @property {boolean} allowComposure
 */

/**
 * @typedef {object} EffectLiberationData
 * @property {string} mode {@link EffectLiberationModes}
 * @property {number} interval Rounds between liberation attempts / reminders (>= 1)
 * @property {string} condition Free text shown in the reminder (mode=manual)
 * @property {EffectLiberationResistData} resist Roll used when mode=resist
 */

/**
 * @typedef {object} EffectDurationData
 * @property {string} mode {@link EffectDurationModes}
 * @property {number} rounds Fixed duration in rounds (mode=fixed)
 * @property {number} amount Rounds granted per failure interval (mode=byFailure)
 * @property {number} per Failure margin points per interval (mode=byFailure)
 */

/**
 * Fail-scaled lasting AE modifier. At apply time it becomes an ActiveEffect change whose
 * value is a formula reading the target's `fallo_*` custom attribute (the fail margin).
 * @typedef {object} ScaledModifierData
 * @property {string} key Attribute key written by the change (e.g. system.combat.attack.final.value)
 * @property {string} mode 'add' | 'override'
 * @property {number} amount Value per fail interval (may be negative)
 * @property {number} per Fail margin points per interval
 * @property {{ amount: number, everyRounds: number }|null} recovery Own gradual recovery
 *   (`null` inherits the effect's `recovery`)
 */

/**
 * Permanent resource change scaled by fail margin or fixed.
 * @typedef {object} ResourceEffectData
 * @property {string} resource {@link ResourceEffectKeys}
 * @property {number} amount Delta (negative drains). If scaleMode=byFailure, per interval.
 * @property {number} per Fail margin points per interval (scaleMode=byFailure)
 * @property {string} scaleMode {@link ResourceEffectScaleModes}
 * @property {string} timing {@link ResourceEffectTimings}
 * @property {string} customKey Actor path when resource=custom
 * @property {number} everyRounds Rounds between ticks (timing=eachRound, >= 1)
 * @property {string} failureMode {@link ResourceEffectFailureModes} (timing=eachRound)
 * @property {boolean} releaseOnResist Reroll passed frees the whole effect
 * @property {boolean} updateFailureAttr Reroll also rewrites the `fallo_*` attribute
 */

/**
 * @typedef {object} AppliedEffectEntry
 * @property {number} failBy Apply when failure margin is greater than this (0 = on any fail)
 * @property {EmbeddedEffectSnapshot} effect
 * @property {string|null} effectSourceUuid
 */

/**
 * Embedded / item system shape for an external effect definition.
 * @typedef {object} AppliedExternalEffectData
 * @property {EmbeddedEffectSnapshot} effect Base/on-fail effect (mirrors effects[0])
 * @property {string|null} effectSourceUuid
 * @property {AppliedEffectEntry[]} effects Graduated effects by fail margin
 * @property {string} application {@link EffectApplicationModes}
 * @property {EffectResistData} resist
 * @property {EffectDurationData} duration
 * @property {ScaledModifierData[]} scaledModifiers
 * @property {string} scaledStacking {@link ScaledStackingModes}
 * @property {string} failTierMode {@link FailTierModes}
 * @property {ResourceEffectData[]} resourceEffects
 * @property {EffectLiberationData} liberation
 * @property {string} tickPhase `default` (world setting) or a `TickPhases` value
 * @property {{ amount: number, everyRounds: number }} recovery Gradual recovery of the
 *   numeric changes (amount 0 = none)
 * @property {string} output Narrative text posted to chat. Whitespace-only does nothing.
 */

/**
 * Resource keys for permanent fail-scaled resource effects.
 * @readonly
 * @enum {string}
 */
export const ResourceEffectKeys = {
  LIFE_POINTS: 'lifePoints',
  ZEON: 'zeon',
  FATIGUE: 'fatigue',
  KI: 'ki',
  PSYCHIC_POINTS: 'psychicPoints',
  /** Free actor path typed by the user (`customKey`), like an ActiveEffect key. */
  CUSTOM: 'custom'
};

/** @readonly */
export const RESOURCE_EFFECT_KEY_LIST = Object.freeze(Object.values(ResourceEffectKeys));

/**
 * What an `eachRound` resource entry does when its turn comes.
 * - `keep`: always uses the fail margin of the original application.
 * - `reroll`: rolls the effect's resist again; failing ticks with the new margin,
 *   passing skips the tick (and may release the effect).
 * @readonly
 * @enum {string}
 */
export const ResourceEffectFailureModes = {
  KEEP: 'keep',
  REROLL: 'reroll'
};

/**
 * @readonly
 * @enum {string}
 */
export const ResourceEffectTimings = {
  ONCE: 'once',
  EACH_ROUND: 'eachRound'
};

/**
 * How resource delta is computed.
 * @readonly
 * @enum {string}
 */
export const ResourceEffectScaleModes = {
  FIXED: 'fixed',
  BY_FAILURE: 'byFailure'
};

/**
 * What happens when the same effect (same origin) is applied again to a target and its
 * fail-scaled modifiers are stored in a `fallo_<origin>` custom attribute.
 * - `stack`: every application gets its own attribute (`fallo_<origin>_<itemId>`).
 * - `replace`: single attribute; the new application replaces the previous one.
 * - `keepHighest`: single attribute; the application with the higher fail margin wins.
 * @readonly
 * @enum {string}
 */
export const ScaledStackingModes = {
  STACK: 'stack',
  REPLACE: 'replace',
  KEEP_HIGHEST: 'keepHighest'
};

/**
 * Which fail-margin tiers (`effects[]`) apply when the target fails.
 * - `all`: every tier whose threshold is exceeded (base + each "fails by more than N").
 * - `highest`: only the tier of the segment the margin falls in (the highest threshold
 *   exceeded; the base one when none is).
 * @readonly
 * @enum {string}
 */
export const FailTierModes = {
  ALL: 'all',
  HIGHEST: 'highest'
};

/** Common actor paths for fail-scaled lasting modifiers. */
export const SCALED_MODIFIER_KEY_OPTIONS = Object.freeze([
  'system.combat.attack.final.value',
  'system.combat.block.final.value',
  'system.combat.dodge.final.value',
  'system.general.modifiers.allActions.final.value',
  'system.general.presence.final.value'
]);

/** Actor system paths for resource current values. */
export const RESOURCE_EFFECT_PATHS = Object.freeze({
  [ResourceEffectKeys.LIFE_POINTS]: 'system.characteristics.secondaries.lifePoints.value',
  [ResourceEffectKeys.ZEON]: 'system.mystic.zeon.value',
  [ResourceEffectKeys.FATIGUE]: 'system.characteristics.secondaries.fatigue.value',
  [ResourceEffectKeys.KI]: 'system.domine.kiAccumulation.generic.value',
  [ResourceEffectKeys.PSYCHIC_POINTS]: 'system.psychic.psychicPoints.value'
});

/**
 * @returns {EmbeddedEffectSnapshot}
 */
export function createEmptyEffectSnapshot() {
  const base = INITIAL_EFFECT_DATA.effectData;
  return {
    icon: base.icon,
    disabled: !!base.disabled,
    changes: [],
    duration: {},
    transfer: false,
    flags: {}
  };
}

/**
 * @param {number} [failBy=0]
 * @returns {AppliedEffectEntry}
 */
export function createAppliedEffectEntry(failBy = 0) {
  return {
    failBy: Math.max(0, Number(failBy) || 0),
    effect: createEmptyEffectSnapshot(),
    effectSourceUuid: null
  };
}

/**
 * Normalize a single effects[] entry.
 * @param {object | undefined | null} raw
 * @returns {AppliedEffectEntry}
 */
export function ensureAppliedEffectEntry(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const effectRaw =
    source.effect && typeof source.effect === 'object' ? source.effect : {};
  return {
    failBy: Math.max(0, Number(source.failBy) || 0),
    effect: {
      ...createEmptyEffectSnapshot(),
      ...effectRaw,
      changes: Array.isArray(effectRaw.changes) ? effectRaw.changes : [],
      duration:
        effectRaw.duration && typeof effectRaw.duration === 'object'
          ? effectRaw.duration
          : {},
      flags:
        effectRaw.flags && typeof effectRaw.flags === 'object' ? effectRaw.flags : {},
      transfer: false,
      disabled: !!effectRaw.disabled
    },
    effectSourceUuid:
      typeof source.effectSourceUuid === 'string' && source.effectSourceUuid
        ? source.effectSourceUuid
        : null
  };
}

/**
 * Build effects[] from legacy single effect or an array.
 * @param {object} source
 * @returns {AppliedEffectEntry[]}
 */
export function ensureAppliedEffectEntries(source) {
  if (Array.isArray(source?.effects) && source.effects.length) {
    const entries = source.effects.map(ensureAppliedEffectEntry);
    entries.sort((a, b) => a.failBy - b.failBy);
    if (!entries.some(e => e.failBy === 0)) {
      entries.unshift(createAppliedEffectEntry(0));
    }
    return entries;
  }

  const base = createAppliedEffectEntry(0);
  if (source?.effect && typeof source.effect === 'object') {
    base.effect = ensureAppliedEffectEntry({ effect: source.effect }).effect;
  }
  if (typeof source?.effectSourceUuid === 'string' && source.effectSourceUuid) {
    base.effectSourceUuid = source.effectSourceUuid;
  }
  return [base];
}

/**
 * Effects that should apply for a given failure margin.
 * Base (failBy 0) always applies on failure; others when failMargin > failBy.
 * With `failTierMode: 'highest'` only the tier of the segment the margin falls in applies
 * (the exceeded tier with the highest threshold, or the base one when none is exceeded).
 * @param {AppliedExternalEffectData | object} definition
 * @param {number} failMargin
 * @returns {AppliedEffectEntry[]}
 */
export function selectEffectsForFailure(definition, failMargin) {
  const data = ensureAppliedExternalEffect(definition);
  const margin = Math.max(0, Number(failMargin) || 0);
  const exceeded = data.effects.filter(
    entry => entry.failBy <= 0 || margin > entry.failBy
  );

  if (data.failTierMode !== FailTierModes.HIGHEST) return exceeded;

  const tiers = exceeded.filter(entry => entry.failBy > 0);
  if (!tiers.length) return exceeded;
  const top = Math.max(...tiers.map(entry => entry.failBy));
  return tiers.filter(entry => entry.failBy === top);
}

/**
 * @returns {EffectDurationData}
 */
export function createDefaultEffectDuration() {
  return {
    mode: EffectDurationModes.INDEFINITE,
    rounds: 0,
    amount: 1,
    per: 10
  };
}

/**
 * Normalize duration config.
 * @param {object | undefined | null} raw
 * @returns {EffectDurationData}
 */
export function ensureEffectDuration(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  let mode = source.mode;
  if (!Object.values(EffectDurationModes).includes(mode)) {
    mode = EffectDurationModes.FIXED;
  }
  const perRaw = Number(source.per ?? 10);
  return {
    mode,
    rounds: Math.max(0, Number(source.rounds) || 0),
    amount: Math.max(0, Number(source.amount) || 0),
    per: perRaw > 0 ? perRaw : 10
  };
}

/**
 * Fail-margin intervals: at least one, then +1 per full `per` points of fail.
 * @param {number} amount Value per interval (may be negative)
 * @param {number} per Fail margin points per interval
 * @param {number} [failMargin=0]
 * @returns {number}
 */
export function resolveFailScaledValue(amount, per, failMargin = 0) {
  const a = Number(amount) || 0;
  const perRaw = Number(per);
  const p = perRaw > 0 ? perRaw : 10;
  const margin = Math.max(0, Number(failMargin) || 0);
  const intervals = Math.max(1, Math.floor(margin / p));
  return a * intervals;
}

/**
 * @returns {ScaledModifierData}
 */
export function createScaledModifier() {
  return {
    key: SCALED_MODIFIER_KEY_OPTIONS[0],
    mode: 'add',
    amount: 0,
    per: 10,
    recovery: null
  };
}

/**
 * @param {object | undefined | null} raw
 * @returns {ScaledModifierData}
 */
export function ensureScaledModifier(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const mode = source.mode === 'override' ? 'override' : 'add';
  const key = String(source.key ?? '').trim() || SCALED_MODIFIER_KEY_OPTIONS[0];
  const perRaw = Number(source.per ?? 10);
  return {
    key,
    mode,
    amount: Number(source.amount) || 0,
    per: perRaw > 0 ? perRaw : 10,
    recovery: ensureModifierRecovery(source.recovery)
  };
}

/**
 * @param {unknown} list
 * @returns {ScaledModifierData[]}
 */
export function ensureScaledModifiers(list) {
  if (!Array.isArray(list)) return [];
  return list.map(ensureScaledModifier).filter(m => !!m.key);
}

/**
 * @param {unknown} raw
 * @returns {string} One of {@link FailTierModes}
 */
export function ensureFailTierMode(raw) {
  return Object.values(FailTierModes).includes(raw)
    ? /** @type {string} */ (raw)
    : FailTierModes.ALL;
}

/**
 * @param {unknown} raw
 * @returns {string} One of {@link ScaledStackingModes}
 */
export function ensureScaledStacking(raw) {
  return Object.values(ScaledStackingModes).includes(raw)
    ? /** @type {string} */ (raw)
    : ScaledStackingModes.STACK;
}

/**
 * @returns {ResourceEffectData}
 */
export function createResourceEffect() {
  return {
    resource: ResourceEffectKeys.LIFE_POINTS,
    amount: 0,
    per: 10,
    scaleMode: ResourceEffectScaleModes.FIXED,
    timing: ResourceEffectTimings.ONCE,
    customKey: '',
    everyRounds: 1,
    failureMode: ResourceEffectFailureModes.REROLL,
    releaseOnResist: false,
    updateFailureAttr: false
  };
}

/**
 * @param {object | undefined | null} raw
 * @returns {ResourceEffectData}
 */
export function ensureResourceEffect(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  let resource = String(source.resource ?? ResourceEffectKeys.LIFE_POINTS);
  if (!RESOURCE_EFFECT_KEY_LIST.includes(resource)) {
    resource = ResourceEffectKeys.LIFE_POINTS;
  }
  const timing =
    source.timing === ResourceEffectTimings.EACH_ROUND
      ? ResourceEffectTimings.EACH_ROUND
      : ResourceEffectTimings.ONCE;

  // Explicit fixed/byFailure; legacy entries without scaleMode stay byFailure.
  const scaleMode =
    source.scaleMode === ResourceEffectScaleModes.FIXED
      ? ResourceEffectScaleModes.FIXED
      : ResourceEffectScaleModes.BY_FAILURE;

  const perRaw = Number(source.per ?? 10);
  const everyRaw = Math.floor(Number(source.everyRounds));
  const failureMode =
    source.failureMode === ResourceEffectFailureModes.REROLL
      ? ResourceEffectFailureModes.REROLL
      : ResourceEffectFailureModes.KEEP;
  return {
    resource,
    amount: Number(source.amount) || 0,
    per: perRaw > 0 ? perRaw : 10,
    scaleMode,
    timing,
    customKey: String(source.customKey ?? '').trim(),
    everyRounds: Number.isFinite(everyRaw) && everyRaw >= 1 ? everyRaw : 1,
    failureMode,
    releaseOnResist: !!source.releaseOnResist,
    updateFailureAttr: !!source.updateFailureAttr
  };
}

/**
 * Actor path written by a resource entry (null if it has none, e.g. empty custom key).
 * @param {ResourceEffectData | object} resourceEffect
 * @returns {string|null}
 */
export function resolveResourceEffectPath(resourceEffect) {
  const res = ensureResourceEffect(resourceEffect);
  if (res.resource === ResourceEffectKeys.CUSTOM) return res.customKey || null;
  return RESOURCE_EFFECT_PATHS[res.resource] ?? null;
}

/**
 * Resolve the permanent resource delta for one resourceEffect entry.
 * @param {ResourceEffectData | object} resourceEffect
 * @param {number} [failMargin=0]
 * @returns {number}
 */
export function resolveResourceEffectDelta(resourceEffect, failMargin = 0) {
  const res = ensureResourceEffect(resourceEffect);
  if (res.scaleMode === ResourceEffectScaleModes.FIXED) {
    return Number(res.amount) || 0;
  }
  return resolveFailScaledValue(res.amount, res.per, failMargin);
}

/**
 * @param {unknown} list
 * @returns {ResourceEffectData[]}
 */
export function ensureResourceEffects(list) {
  if (!Array.isArray(list)) return [];
  return list.map(ensureResourceEffect);
}

/**
 * Resolve combat rounds from duration config and failure margin.
 * Indefinite → null (no timed AE duration).
 * By failure: at least one interval (amount rounds), then +amount per full `per` points of fail.
 *
 * @param {EffectDurationData | object | undefined} duration
 * @param {number} [failMargin=0]
 * @returns {number|null}
 */
export function resolveEffectDurationRounds(duration, failMargin = 0) {
  const data = ensureEffectDuration(duration);
  if (data.mode === EffectDurationModes.INDEFINITE) return null;
  if (data.mode === EffectDurationModes.FIXED) {
    return Math.max(0, data.rounds);
  }

  return Math.max(0, resolveFailScaledValue(data.amount, data.per, failMargin));
}

/**
 * Foundry ActiveEffect.duration payload for a resolved round count.
 * @param {number|null} rounds
 * @returns {object}
 */
export function buildActiveEffectDuration(rounds) {
  if (rounds == null || rounds <= 0) return {};
  return {
    rounds: Number(rounds) || 0,
    turns: 0
  };
}

/**
 * @param {{ scalable?: boolean }} [options]
 * @returns {EffectResistData}
 */
export function createDefaultEffectResist({ scalable = false } = {}) {
  const difficulty = scalable ? createScalableStat(0) : { difficultyValue: 0 };

  return {
    mode: EffectResistModes.RESISTANCE,
    defenderCharacteristics: [],
    attackerCharacteristics: [],
    difficultySource: EffectDifficultySources.FIXED,
    ...(scalable
      ? { difficultyValue: difficulty.value, scale: difficulty.scale }
      : { difficultyValue: 0 }),
    types: [],
    selection: ResistanceSelectionModes.HIGHEST,
    allowComposure: false,
    applyStatDifference: true,
    applyAttackDifferenceModifier: false
  };
}

/**
 * @param {{ scalable?: boolean }} [options]
 * @returns {AppliedExternalEffectData}
 */
export function createAppliedExternalEffect({ scalable = false } = {}) {
  const baseEntry = createAppliedEffectEntry(0);
  return {
    effect: baseEntry.effect,
    effectSourceUuid: baseEntry.effectSourceUuid,
    effects: [baseEntry],
    application: EffectApplicationModes.ON_HIT,
    resist: createDefaultEffectResist({ scalable }),
    duration: createDefaultEffectDuration(),
    scaledModifiers: [],
    scaledStacking: ScaledStackingModes.KEEP_HIGHEST,
    failTierMode: FailTierModes.HIGHEST,
    resourceEffects: [],
    liberation: createDefaultEffectLiberation(),
    tickPhase: TICK_PHASE_DEFAULT,
    recovery: createDefaultRecovery(),
    output: ''
  };
}

/**
 * @returns {EffectLiberationData}
 */
export function createDefaultEffectLiberation() {
  return {
    mode: EffectLiberationModes.NONE,
    interval: 1,
    condition: '',
    resist: {
      mode: LIBERATION_RESIST_SAME,
      characteristic: '',
      resistanceType: RESISTANCE_TYPE_KEYS[0] ?? 'physical',
      difficultyValue: 0,
      allowComposure: false
    }
  };
}

/**
 * Normalize liberation config. Legacy WIP data (`interval` / `condition` strings and no
 * `mode`) becomes `manual` when it carried a numeric interval, otherwise `none`.
 * @param {object | undefined | null} raw
 * @returns {EffectLiberationData}
 */
export function ensureEffectLiberation(raw) {
  const defaults = createDefaultEffectLiberation();
  const source = raw && typeof raw === 'object' ? raw : {};

  const intervalRaw = Number.parseInt(String(source.interval ?? ''), 10);
  const hasInterval = Number.isFinite(intervalRaw) && intervalRaw > 0;

  let mode = source.mode;
  if (!Object.values(EffectLiberationModes).includes(mode)) {
    mode = hasInterval ? EffectLiberationModes.MANUAL : EffectLiberationModes.NONE;
  }

  const resistRaw =
    source.resist && typeof source.resist === 'object' ? source.resist : {};
  const isLegacyPresence = resistRaw.mode === LEGACY_PRESENCE_MODE;
  const allowedResistModes = [
    LIBERATION_RESIST_SAME,
    EffectResistModes.CHARACTERISTIC,
    EffectResistModes.RESISTANCE
  ];
  const resistMode = isLegacyPresence
    ? EffectResistModes.RESISTANCE
    : allowedResistModes.includes(resistRaw.mode)
    ? resistRaw.mode
    : defaults.resist.mode;
  const characteristic = PRIMARY_CHARACTERISTIC_KEYS.includes(resistRaw.characteristic)
    ? resistRaw.characteristic
    : '';
  const resistanceType = isLegacyPresence
    ? ResistanceTypes.PRESENCE
    : RESISTANCE_TYPE_KEYS.includes(resistRaw.resistanceType)
    ? resistRaw.resistanceType
    : defaults.resist.resistanceType;

  return {
    mode,
    interval: hasInterval ? intervalRaw : 1,
    condition: String(source.condition ?? ''),
    resist: {
      mode: resistMode,
      characteristic,
      resistanceType,
      difficultyValue: Number(resistRaw.difficultyValue) || 0,
      allowComposure: !!resistRaw.allowComposure
    }
  };
}

/**
 * Applied-effect definition that makes `resolveExternalEffectResist` roll the liberation
 * check. With the `same` mode it is the effect's own resist check (as long as it has one);
 * otherwise an explicit one (defender only, fixed difficulty).
 * @param {EffectLiberationData | object | undefined} liberation
 * @param {object} [effectDefinition] The effect's own definition (`item.system`)
 * @returns {AppliedExternalEffectData}
 */
export function buildLiberationResistDefinition(liberation, effectDefinition) {
  const { resist } = ensureEffectLiberation(liberation);

  if (resist.mode === LIBERATION_RESIST_SAME && effectDefinition) {
    const own = ensureAppliedExternalEffect(effectDefinition, {
      scalable: !!effectDefinition?.resist?.scale
    });
    if (own.resist.mode !== EffectResistModes.NONE) {
      return ensureAppliedExternalEffect(
        { resist: own.resist },
        {
          scalable: !!own.resist.scale
        }
      );
    }
  }

  // `same` without an own check to reuse falls back to the stored explicit values.
  const explicitMode =
    resist.mode === LIBERATION_RESIST_SAME ? EffectResistModes.RESISTANCE : resist.mode;
  return ensureAppliedExternalEffect({
    resist: {
      mode: explicitMode,
      defenderCharacteristics: resist.characteristic ? [resist.characteristic] : [],
      attackerCharacteristics: [],
      difficultySource: EffectDifficultySources.FIXED,
      difficultyValue: resist.difficultyValue,
      types: explicitMode === EffectResistModes.RESISTANCE ? [resist.resistanceType] : [],
      selection: ResistanceSelectionModes.HIGHEST,
      allowComposure: resist.allowComposure
    }
  });
}

/**
 * Whether an effect can ever be released automatically or by reminder.
 * @param {EffectLiberationData | object | undefined} liberation
 * @returns {boolean}
 */
export function isLiberationActive(liberation) {
  return ensureEffectLiberation(liberation).mode !== EffectLiberationModes.NONE;
}

/**
 * @param {string[]} list
 * @returns {string[]}
 */
function sanitizeCharacteristicKeys(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map(k => String(k ?? '').trim())
    .filter(k => PRIMARY_CHARACTERISTIC_KEYS.includes(k));
}

/**
 * Normalize partial / legacy applied-effect payloads.
 * @param {object | undefined | null} raw
 * @param {{ scalable?: boolean }} [options]
 * @returns {AppliedExternalEffectData}
 */
export function ensureAppliedExternalEffect(raw, { scalable = false } = {}) {
  // A missing / empty definition is a new one: it gets the creation defaults. A partial
  // one keeps the legacy fill-in of its absent fields so saved effects do not change.
  const isEmpty = !raw || typeof raw !== 'object' || Object.keys(raw).length === 0;
  const source = isEmpty ? createAppliedExternalEffect({ scalable }) : raw;
  const effects = ensureAppliedEffectEntries(source);
  const base = effects.find(e => e.failBy === 0) ?? effects[0];

  const application =
    source.application === EffectApplicationModes.AUTOMATIC
      ? EffectApplicationModes.AUTOMATIC
      : EffectApplicationModes.ON_HIT;

  const resistRaw =
    source.resist && typeof source.resist === 'object' ? source.resist : {};
  let mode = resistRaw.mode;
  const isLegacyPresence = mode === LEGACY_PRESENCE_MODE;
  if (isLegacyPresence) {
    mode = EffectResistModes.RESISTANCE;
  } else if (!Object.values(EffectResistModes).includes(mode)) {
    mode = EffectResistModes.NONE;
  }

  let difficultySource = resistRaw.difficultySource;
  if (!Object.values(EffectDifficultySources).includes(difficultySource)) {
    difficultySource = EffectDifficultySources.FIXED;
  }

  const types = Array.isArray(resistRaw.types)
    ? resistRaw.types
        .map(t => String(t ?? '').trim())
        .filter(t => RESISTANCE_TYPE_KEYS.includes(t))
    : [];
  if (isLegacyPresence && !types.includes(ResistanceTypes.PRESENCE)) {
    types.push(ResistanceTypes.PRESENCE);
  }

  const selection =
    resistRaw.selection === ResistanceSelectionModes.LOWEST
      ? ResistanceSelectionModes.LOWEST
      : ResistanceSelectionModes.HIGHEST;

  /** @type {EffectResistData} */
  const resist = {
    mode,
    defenderCharacteristics: sanitizeCharacteristicKeys(
      resistRaw.defenderCharacteristics
    ),
    attackerCharacteristics: sanitizeCharacteristicKeys(
      resistRaw.attackerCharacteristics
    ),
    difficultySource,
    types,
    selection,
    allowComposure: !!resistRaw.allowComposure,
    // Missing on old data → true so existing opposed checks keep the Anima gap rule.
    applyStatDifference: resistRaw.applyStatDifference !== false,
    applyAttackDifferenceModifier: !!resistRaw.applyAttackDifferenceModifier,
    difficultyValue: 0
  };

  if (scalable || resistRaw.scale) {
    const { value, scale } = ensureScalableStat({
      value: resistRaw.difficultyValue ?? resistRaw.value ?? 0,
      scale: resistRaw.scale
    });
    resist.difficultyValue = value;
    resist.scale = scale;
  } else {
    resist.difficultyValue =
      typeof resistRaw.difficultyValue === 'number'
        ? resistRaw.difficultyValue || 0
        : Number.parseFloat(String(resistRaw.difficultyValue ?? resistRaw.value ?? 0)) ||
          0;
  }

  return {
    effect: base.effect,
    effectSourceUuid: base.effectSourceUuid,
    effects,
    application,
    resist,
    duration: ensureEffectDuration(source.duration),
    scaledModifiers: ensureScaledModifiers(source.scaledModifiers),
    scaledStacking: ensureScaledStacking(source.scaledStacking),
    failTierMode: ensureFailTierMode(source.failTierMode),
    resourceEffects: ensureResourceEffects(source.resourceEffects),
    liberation: ensureEffectLiberation(source.liberation),
    tickPhase: ensureEffectTickPhase(source.tickPhase),
    recovery: ensureRecovery(source.recovery),
    output: typeof source.output === 'string' ? source.output : ''
  };
}

/**
 * Build an applied external effect from a legacy resistance check.
 * @param {object | undefined | null} resistanceCheck
 * @param {{ scalable?: boolean }} [options]
 * @returns {AppliedExternalEffectData}
 */
export function appliedEffectFromResistanceCheck(
  resistanceCheck,
  { scalable = false } = {}
) {
  const ensured = ensureResistanceCheck(resistanceCheck, { scalable });
  const applied = createAppliedExternalEffect({ scalable });
  applied.application = ensured.application;
  applied.resist.mode = EffectResistModes.RESISTANCE;
  applied.resist.types = [...ensured.types];
  applied.resist.selection = ensured.selection;
  applied.resist.allowComposure = ensured.allowComposure;
  applied.resist.difficultyValue = ensured.value;
  if (ensured.scale) {
    applied.resist.scale = { ...ensured.scale };
  }
  return applied;
}

/**
 * Whether the definition has a meaningful resist / effect to apply.
 * @param {AppliedExternalEffectData | object | undefined} raw
 * @returns {boolean}
 */
export function isAppliedExternalEffectActive(raw) {
  const data = ensureAppliedExternalEffect(raw);
  const hasAnyEffectContent =
    data.effects.some(
      entry =>
        (entry.effect?.changes?.length ?? 0) > 0 ||
        !!entry.effect?.name ||
        !!entry.effectSourceUuid
    ) ||
    data.scaledModifiers.length > 0 ||
    data.resourceEffects.length > 0;

  if (data.resist.mode === EffectResistModes.NONE) {
    return hasAnyEffectContent;
  }
  if (data.resist.mode === EffectResistModes.RESISTANCE) {
    return data.resist.types.length > 0 || (data.resist.difficultyValue ?? 0) > 0;
  }
  if (data.resist.mode === EffectResistModes.CHARACTERISTIC) {
    return (
      data.resist.defenderCharacteristics.length > 0 ||
      (data.resist.difficultyValue ?? 0) > 0 ||
      data.resist.difficultySource !== EffectDifficultySources.FIXED
    );
  }
  return false;
}

/**
 * Whether the applied effect requires a resist attempt (vs apply-only).
 * @param {AppliedExternalEffectData | object | undefined} raw
 * @returns {boolean}
 */
export function hasExternalEffectResistCheck(raw) {
  const data = ensureAppliedExternalEffect(raw);
  return (
    data.resist.mode !== EffectResistModes.NONE && isAppliedExternalEffectActive(data)
  );
}

/**
 * Resolve difficulty value for resistance mode (with optional scale).
 * @param {EffectResistData} resist
 * @param {number} [margin=0]
 * @returns {number}
 */
export function resolveResistDifficultyValue(resist, margin = 0) {
  if (resist?.scale != null) {
    return evaluateScalableStat(
      { value: resist.difficultyValue, scale: resist.scale },
      margin
    );
  }
  return Number(resist?.difficultyValue) || 0;
}

/**
 * Anima opposed-characteristic inequality rule:
 * if |a - b| > 4, each point above 4 counts as two for the check.
 * Inputs must be characteristic values only (final actor values / predetermined
 * base) — never roll bonuses or die results.
 *
 * @param {number} valueA Side A characteristic (or predetermined base)
 * @param {number} valueB Side B characteristic
 * @returns {{ valueA: number, valueB: number, rawDiff: number, effectiveDiff: number }}
 */
export function adjustOpposedCharacteristicValues(valueA, valueB) {
  const a = Number(valueA) || 0;
  const b = Number(valueB) || 0;
  const rawDiff = Math.abs(a - b);
  if (rawDiff <= 4) {
    return { valueA: a, valueB: b, rawDiff, effectiveDiff: rawDiff };
  }
  const effectiveDiff = 4 + 2 * (rawDiff - 4);
  const boost = effectiveDiff - rawDiff;
  if (a >= b) {
    return { valueA: a + boost, valueB: b, rawDiff, effectiveDiff };
  }
  return { valueA: a, valueB: b + boost, rawDiff, effectiveDiff };
}

/**
 * Optionally apply {@link adjustOpposedCharacteristicValues} when the effect asks for it.
 * @param {number} valueA
 * @param {number} valueB
 * @param {boolean} [enabled=true]
 * @returns {{ valueA: number, valueB: number, rawDiff: number, effectiveDiff: number }}
 */
export function maybeAdjustOpposedCharacteristicValues(valueA, valueB, enabled = true) {
  if (!enabled) {
    const a = Number(valueA) || 0;
    const b = Number(valueB) || 0;
    const rawDiff = Math.abs(a - b);
    return { valueA: a, valueB: b, rawDiff, effectiveDiff: rawDiff };
  }
  return adjustOpposedCharacteristicValues(valueA, valueB);
}

/**
 * Attacker-side ±3 from combat damage % (Anima opposed-control rule).
 * Only meaningful when the effect was applied on hit with a known damage percentage.
 * Always 0 for damage-accumulation beings and when `damagePercentage` is null/undefined.
 *
 * @param {object} params
 * @param {boolean} [params.enabled]
 * @param {number|null|undefined} [params.damagePercentage]
 * @param {boolean} [params.defenderHasDamageAccumulation]
 * @returns {number} -3, 0 or +3
 */
export function resolveAttackDifferenceModifier({
  enabled = false,
  damagePercentage = null,
  defenderHasDamageAccumulation = false
} = {}) {
  if (!enabled || defenderHasDamageAccumulation) return 0;
  if (damagePercentage === null || damagePercentage === undefined) return 0;
  const pct = Number(damagePercentage);
  if (!Number.isFinite(pct)) return 0;
  if (pct < 100) return -3;
  if (pct > 200) return 3;
  return 0;
}

/**
 * Snapshot effectData from an effect / externalEffect item.
 * @param {Item} item
 * @returns {{ effect: EmbeddedEffectSnapshot, effectSourceUuid: string|null, name: string }}
 */
export function snapshotEffectFromItem(item) {
  if (!item) {
    return {
      effect: createEmptyEffectSnapshot(),
      effectSourceUuid: null,
      name: ''
    };
  }

  if (item.type === 'externalEffect') {
    const ensured = ensureAppliedExternalEffect(item.system);
    return {
      effect: ensured.effect,
      effectSourceUuid: item.uuid,
      name: item.name
    };
  }

  if (item.type === 'effect') {
    const effectData = item.system?.effectData ?? {};
    return {
      effect: {
        ...createEmptyEffectSnapshot(),
        icon: effectData.icon ?? item.img ?? 'icons/svg/aura.svg',
        disabled: !!effectData.disabled,
        changes: Array.isArray(effectData.changes) ? [...effectData.changes] : [],
        duration: effectData.duration ? { ...effectData.duration } : {},
        transfer: false,
        flags: effectData.flags ? { ...effectData.flags } : {},
        name: item.name
      },
      effectSourceUuid: item.uuid,
      name: item.name
    };
  }

  return {
    effect: createEmptyEffectSnapshot(),
    effectSourceUuid: null,
    name: item.name ?? ''
  };
}

/**
 * Flatten applied effect for FormApplication templates.
 * @param {AppliedExternalEffectData | object | undefined} applied
 * @param {{ prefix?: string, scalable?: boolean }} [options]
 */
export function appliedEffectToFormFields(
  applied,
  { prefix = 'appliedEffect', scalable = false } = {}
) {
  const data = ensureAppliedExternalEffect(applied, { scalable });
  /** @type {Record<string, boolean>} */
  const typeChecks = {};
  for (const key of RESISTANCE_TYPE_KEYS) {
    typeChecks[key] = data.resist.types.includes(key);
  }
  /** @type {Record<string, boolean>} */
  const defenderChecks = {};
  /** @type {Record<string, boolean>} */
  const attackerChecks = {};
  for (const key of PRIMARY_CHARACTERISTIC_KEYS) {
    defenderChecks[key] = data.resist.defenderCharacteristics.includes(key);
    attackerChecks[key] = data.resist.attackerCharacteristics.includes(key);
  }

  /** @type {Record<string, unknown>} */
  const fields = {
    [`${prefix}Application`]: data.application,
    [`${prefix}ResistMode`]: data.resist.mode,
    [`${prefix}DifficultySource`]: data.resist.difficultySource,
    [`${prefix}Types`]: typeChecks,
    [`${prefix}Selection`]: data.resist.selection,
    [`${prefix}AllowComposure`]: data.resist.allowComposure,
    [`${prefix}ApplyStatDifference`]: data.resist.applyStatDifference,
    [`${prefix}ApplyAttackDifferenceModifier`]: data.resist.applyAttackDifferenceModifier,
    [`${prefix}ShowOpposedOptions`]:
      data.resist.mode === EffectResistModes.CHARACTERISTIC &&
      (data.resist.difficultySource === EffectDifficultySources.VALUE_PLUS_DIE ||
        data.resist.difficultySource === EffectDifficultySources.ATTACKER_ROLL),
    [`${prefix}HasMultipleTypes`]: data.resist.types.length > 1,
    [`${prefix}DefenderCharacteristics`]: defenderChecks,
    [`${prefix}AttackerCharacteristics`]: attackerChecks,
    [`${prefix}EffectSourceUuid`]: data.effectSourceUuid ?? '',
    [`${prefix}EffectName`]: data.effect?.name ?? '',
    [`${prefix}EffectIcon`]: data.effect?.icon ?? 'icons/svg/aura.svg',
    [`${prefix}EffectChangesCount`]: Array.isArray(data.effect?.changes)
      ? data.effect.changes.length
      : 0,
    [`${prefix}LiberationMode`]: data.liberation.mode,
    [`${prefix}LiberationInterval`]: data.liberation.interval,
    [`${prefix}LiberationCondition`]: data.liberation.condition,
    [`${prefix}LiberationResistMode`]: data.liberation.resist.mode,
    [`${prefix}LiberationCharacteristic`]: data.liberation.resist.characteristic,
    [`${prefix}LiberationResistType`]: data.liberation.resist.resistanceType,
    [`${prefix}LiberationDifficulty`]: data.liberation.resist.difficultyValue,
    [`${prefix}LiberationAllowComposure`]: data.liberation.resist.allowComposure,
    [`${prefix}DurationMode`]: data.duration.mode,
    [`${prefix}DurationRounds`]: data.duration.rounds,
    [`${prefix}DurationAmount`]: data.duration.amount,
    [`${prefix}DurationPer`]: data.duration.per,
    [`${prefix}ScaledModifiers`]: data.scaledModifiers.map((mod, index) => ({
      index,
      key: mod.key,
      mode: mod.mode,
      amount: mod.amount,
      per: mod.per,
      recoveryAmount: mod.recovery ? mod.recovery.amount : '',
      recoveryEvery: mod.recovery ? mod.recovery.everyRounds : ''
    })),
    [`${prefix}TickPhase`]: data.tickPhase,
    [`${prefix}RecoveryAmount`]: data.recovery.amount,
    [`${prefix}RecoveryEvery`]: data.recovery.everyRounds,
    [`${prefix}Output`]: data.output,
    [`${prefix}ScaledStacking`]: data.scaledStacking,
    [`${prefix}FailTierMode`]: data.failTierMode,
    [`${prefix}ResourceEffects`]: data.resourceEffects.map((res, index) => ({
      index,
      resource: res.resource,
      amount: res.amount,
      per: res.per,
      scaleMode: res.scaleMode,
      timing: res.timing,
      customKey: res.customKey,
      everyRounds: res.everyRounds,
      failureMode: res.failureMode,
      releaseOnResist: res.releaseOnResist,
      updateFailureAttr: res.updateFailureAttr,
      isFixed: res.scaleMode === ResourceEffectScaleModes.FIXED
    })),
    [`${prefix}SupportsFailTiers`]:
      data.resist.mode === EffectResistModes.CHARACTERISTIC ||
      data.resist.mode === EffectResistModes.RESISTANCE,
    [`${prefix}SupportsFailDuration`]:
      data.resist.mode === EffectResistModes.CHARACTERISTIC ||
      data.resist.mode === EffectResistModes.RESISTANCE,
    [`${prefix}EffectEntries`]: data.effects.map((entry, index) => ({
      index,
      failBy: entry.failBy,
      isBase: entry.failBy <= 0,
      effectName: entry.effect?.name ?? '',
      effectIcon: entry.effect?.icon ?? 'icons/svg/aura.svg',
      effectChangesCount: Array.isArray(entry.effect?.changes)
        ? entry.effect.changes.length
        : 0,
      effectSourceUuid: entry.effectSourceUuid ?? '',
      hasContent:
        !!entry.effect?.name ||
        !!entry.effectSourceUuid ||
        (Array.isArray(entry.effect?.changes) && entry.effect.changes.length > 0)
    }))
  };

  if (scalable && data.resist.scale) {
    const { value, scale } = ensureScalableStat({
      value: data.resist.difficultyValue,
      scale: data.resist.scale
    });
    fields[`${prefix}Difficulty`] = value;
    fields[`${prefix}DifficultyScaleAmount`] = scale.amount;
    fields[`${prefix}DifficultyScalePer`] = scale.per;
    fields[`${prefix}DifficultyScaleMax`] = scale.max;
  } else {
    fields[`${prefix}Difficulty`] = data.resist.difficultyValue;
  }

  return fields;
}

/**
 * @param {object} formData
 * @param {string} prefix
 * @param {string} fieldSuffix
 * @param {readonly string[]} keys
 * @returns {string[]}
 */
function readCheckboxKeys(formData, prefix, fieldSuffix, keys) {
  /** @type {string[]} */
  const out = [];
  for (const key of keys) {
    const flag = formData[`${prefix}${fieldSuffix}_${key}`];
    if (flag === 'on' || flag === true || flag === key) out.push(key);
  }
  return out;
}

/**
 * Recovery of one scaled modifier row: an empty amount inherits the effect's recovery.
 * @param {object} formData
 * @param {string} prefix
 * @param {number} index
 * @param {{ amount: number, everyRounds: number }|null|undefined} previous
 * @returns {{ amount: number, everyRounds: number }|null}
 */
function readModifierRecovery(formData, prefix, index, previous) {
  const amountKey = `${prefix}ScaledModifierRecoveryAmount_${index}`;
  const everyKey = `${prefix}ScaledModifierRecoveryEvery_${index}`;
  if (formData[amountKey] === undefined) return previous ?? null;
  return ensureModifierRecovery({
    amount: formData[amountKey],
    everyRounds: formData[everyKey] ?? previous?.everyRounds ?? 1
  });
}

/**
 * Read applied external effect from FormApplication form data.
 * Merges into `base` so embedded effect snapshot is preserved when not in the form.
 * @param {object} formData
 * @param {{ prefix?: string, scalable?: boolean, base?: object }} [options]
 * @returns {AppliedExternalEffectData}
 */
export function appliedEffectFromFormData(
  formData,
  { prefix = 'appliedEffect', scalable = false, base } = {}
) {
  const previous = ensureAppliedExternalEffect(base, { scalable });

  const application =
    formData[`${prefix}Application`] === EffectApplicationModes.AUTOMATIC
      ? EffectApplicationModes.AUTOMATIC
      : EffectApplicationModes.ON_HIT;

  let mode = formData[`${prefix}ResistMode`];
  if (!Object.values(EffectResistModes).includes(mode)) {
    mode = EffectResistModes.NONE;
  }

  let difficultySource = formData[`${prefix}DifficultySource`];
  if (!Object.values(EffectDifficultySources).includes(difficultySource)) {
    difficultySource = EffectDifficultySources.FIXED;
  }

  const types = readCheckboxKeys(formData, prefix, 'Type', RESISTANCE_TYPE_KEYS);
  const defenderCharacteristics = readCheckboxKeys(
    formData,
    prefix,
    'DefenderCharacteristic',
    PRIMARY_CHARACTERISTIC_KEYS
  );
  const attackerCharacteristics = readCheckboxKeys(
    formData,
    prefix,
    'AttackerCharacteristic',
    PRIMARY_CHARACTERISTIC_KEYS
  );

  const selection =
    formData[`${prefix}Selection`] === ResistanceSelectionModes.LOWEST
      ? ResistanceSelectionModes.LOWEST
      : ResistanceSelectionModes.HIGHEST;

  const allowComposure =
    formData[`${prefix}AllowComposure`] === 'on' ||
    formData[`${prefix}AllowComposure`] === true;

  const isOpposedCharacteristic =
    mode === EffectResistModes.CHARACTERISTIC &&
    (difficultySource === EffectDifficultySources.VALUE_PLUS_DIE ||
      difficultySource === EffectDifficultySources.ATTACKER_ROLL);

  // Opposed checkboxes are only in the form when that section is shown. Unchecked boxes
  // are omitted by FormDataExtended, so a missing key means false while the section is
  // active; when the section is hidden we keep the previously stored value.
  const readOpposedCheckbox = (field, previousValue) => {
    if (!isOpposedCharacteristic) return previousValue;
    const raw = formData[`${prefix}${field}`];
    return raw === 'on' || raw === true;
  };

  // The characteristic and resistance modes each have their own difficulty inputs
  // (`...CharacteristicDifficulty*` / `...Difficulty*`). Names must be unique: Foundry's
  // FormDataExtended turns same-named inputs into an array (even if one is disabled),
  // which used to make the difficulty read as NaN -> 0. The input of the inactive mode
  // is disabled by the UI, so it is missing here; then we keep the stored value.
  const difficultyField = suffix => {
    const generic = formData[`${prefix}Difficulty${suffix}`];
    if (mode !== EffectResistModes.CHARACTERISTIC) return generic;
    return formData[`${prefix}CharacteristicDifficulty${suffix}`] ?? generic;
  };

  const rawDifficulty = difficultyField('');
  /** @type {EffectResistData} */
  const resist = {
    mode,
    defenderCharacteristics,
    attackerCharacteristics,
    difficultySource,
    types,
    selection,
    allowComposure,
    applyStatDifference: readOpposedCheckbox(
      'ApplyStatDifference',
      previous.resist.applyStatDifference
    ),
    applyAttackDifferenceModifier: readOpposedCheckbox(
      'ApplyAttackDifferenceModifier',
      previous.resist.applyAttackDifferenceModifier
    ),
    difficultyValue:
      rawDifficulty === undefined
        ? previous.resist.difficultyValue
        : Number(rawDifficulty ?? 0) || 0
  };

  if (scalable) {
    const rawPer = difficultyField('ScalePer');
    const rawAmount = difficultyField('ScaleAmount');
    const rawMax = difficultyField('ScaleMax');
    const prevScale = previous.resist.scale ?? {};
    const perValue = Number(
      rawPer === undefined ? prevScale.per ?? DEFAULT_ENTITY_POWER_SCALE_PER : rawPer
    );
    resist.scale = {
      amount:
        rawAmount === undefined ? prevScale.amount ?? 0 : Number(rawAmount ?? 0) || 0,
      per: perValue > 0 ? perValue : DEFAULT_ENTITY_POWER_SCALE_PER,
      max: rawMax === undefined ? prevScale.max ?? null : readScaleMax(rawMax)
    };
  }

  const effectSourceUuid = String(formData[`${prefix}EffectSourceUuid`] ?? '').trim();

  /** @type {ReturnType<typeof ensureAppliedEffectEntry>[]} */
  const effects = previous.effects.map((entry, index) => {
    if (entry.failBy <= 0) {
      return {
        ...entry,
        failBy: 0,
        effectSourceUuid: effectSourceUuid || entry.effectSourceUuid
      };
    }
    const failByRaw = formData[`${prefix}FailBy_${index}`];
    return {
      ...entry,
      failBy: Math.max(1, Number(failByRaw ?? entry.failBy) || 1)
    };
  });

  const baseEntry = effects.find(e => e.failBy === 0) ?? effects[0];

  let durationMode = formData[`${prefix}DurationMode`];
  if (!Object.values(EffectDurationModes).includes(durationMode)) {
    durationMode = previous.duration.mode;
  }
  const durationPerRaw = Number(
    formData[`${prefix}DurationPer`] ?? previous.duration.per
  );
  const duration = ensureEffectDuration({
    mode: durationMode,
    rounds: formData[`${prefix}DurationRounds`] ?? previous.duration.rounds,
    amount: formData[`${prefix}DurationAmount`] ?? previous.duration.amount,
    per: durationPerRaw
  });

  const scaledModifiers = previous.scaledModifiers.map((mod, index) => {
    const key = String(
      formData[`${prefix}ScaledModifierKey_${index}`] ?? mod.key ?? ''
    ).trim();
    return ensureScaledModifier({
      key,
      mode: formData[`${prefix}ScaledModifierMode_${index}`] ?? mod.mode,
      amount: formData[`${prefix}ScaledModifierAmount_${index}`] ?? mod.amount,
      per: formData[`${prefix}ScaledModifierPer_${index}`] ?? mod.per,
      recovery: readModifierRecovery(formData, prefix, index, mod.recovery)
    });
  });

  const readResourceFlag = (index, name, fallback) => {
    const value = formData[`${prefix}ResourceEffect${name}_${index}`];
    if (value === undefined) {
      // An unchecked checkbox is absent from the form: when the row was submitted
      // (its failure-mode select is always rendered) that means "off".
      return formData[`${prefix}ResourceEffectFailureMode_${index}`] !== undefined
        ? false
        : fallback;
    }
    return value === 'on' || value === true;
  };

  const resourceEffects = previous.resourceEffects.map((res, index) =>
    ensureResourceEffect({
      resource: formData[`${prefix}ResourceEffectResource_${index}`] ?? res.resource,
      amount: formData[`${prefix}ResourceEffectAmount_${index}`] ?? res.amount,
      per: formData[`${prefix}ResourceEffectPer_${index}`] ?? res.per,
      scaleMode: formData[`${prefix}ResourceEffectScaleMode_${index}`] ?? res.scaleMode,
      timing: formData[`${prefix}ResourceEffectTiming_${index}`] ?? res.timing,
      customKey: formData[`${prefix}ResourceEffectCustomKey_${index}`] ?? res.customKey,
      everyRounds:
        formData[`${prefix}ResourceEffectEveryRounds_${index}`] ?? res.everyRounds,
      failureMode:
        formData[`${prefix}ResourceEffectFailureMode_${index}`] ?? res.failureMode,
      releaseOnResist: readResourceFlag(index, 'ReleaseOnResist', res.releaseOnResist),
      updateFailureAttr: readResourceFlag(
        index,
        'UpdateFailureAttr',
        res.updateFailureAttr
      )
    })
  );

  return {
    effect: baseEntry.effect,
    effectSourceUuid: baseEntry.effectSourceUuid,
    effects,
    application,
    resist,
    duration,
    scaledModifiers,
    scaledStacking: ensureScaledStacking(
      formData[`${prefix}ScaledStacking`] ?? previous.scaledStacking
    ),
    failTierMode: ensureFailTierMode(
      formData[`${prefix}FailTierMode`] ?? previous.failTierMode
    ),
    resourceEffects,
    tickPhase: ensureEffectTickPhase(
      formData[`${prefix}TickPhase`] ?? previous.tickPhase
    ),
    recovery: ensureRecovery({
      amount: formData[`${prefix}RecoveryAmount`] ?? previous.recovery.amount,
      everyRounds: formData[`${prefix}RecoveryEvery`] ?? previous.recovery.everyRounds
    }),
    output:
      formData[`${prefix}Output`] === undefined
        ? previous.output
        : String(formData[`${prefix}Output`] ?? ''),
    liberation: ensureEffectLiberation({
      mode: formData[`${prefix}LiberationMode`] ?? previous.liberation.mode,
      interval: formData[`${prefix}LiberationInterval`] ?? previous.liberation.interval,
      condition:
        formData[`${prefix}LiberationCondition`] ?? previous.liberation.condition,
      resist: {
        mode:
          formData[`${prefix}LiberationResistMode`] ?? previous.liberation.resist.mode,
        characteristic:
          formData[`${prefix}LiberationCharacteristic`] ??
          previous.liberation.resist.characteristic,
        resistanceType:
          formData[`${prefix}LiberationResistType`] ??
          previous.liberation.resist.resistanceType,
        difficultyValue:
          formData[`${prefix}LiberationDifficulty`] ??
          previous.liberation.resist.difficultyValue,
        allowComposure:
          formData[`${prefix}LiberationAllowComposure`] === undefined
            ? previous.liberation.resist.allowComposure
            : formData[`${prefix}LiberationAllowComposure`] === 'on' ||
              formData[`${prefix}LiberationAllowComposure`] === true
      }
    })
  };
}

/**
 * Shared getData payload for dialogs that embed the applied-effect partial.
 * @param {object | undefined} appliedEffect
 * @param {typeof import('../../ABFConfig.js').ABFConfig} [config]
 * @param {{ scalable?: boolean, prefix?: string }} [options]
 */
export function appliedEffectDialogData(appliedEffect, config, options = {}) {
  const scalable = !!options.scalable;
  const prefix = options.prefix ?? 'appliedEffect';
  return {
    appliedEffectFieldPrefix: prefix,
    appliedEffectScalable: scalable,
    resistanceTypeOptions: config?.iterables?.resistances ?? {},
    resistanceSelectionModes: config?.iterables?.resistanceSelectionModes ?? {},
    resistanceApplicationModes: config?.iterables?.resistanceApplicationModes ?? {},
    effectResistModes: config?.iterables?.effectResistModes ?? {},
    effectDifficultySources: config?.iterables?.effectDifficultySources ?? {},
    effectDurationModes: config?.iterables?.effectDurationModes ?? {},
    effectLiberationModes: config?.iterables?.effectLiberationModes ?? {},
    effectLiberationResistModes: config?.iterables?.effectLiberationResistModes ?? {},
    scaledModifierModes: config?.iterables?.scaledModifierModes ?? {},
    scaledStackingModes: config?.iterables?.scaledStackingModes ?? {},
    failTierModes: config?.iterables?.failTierModes ?? {},
    resourceEffectKeys: config?.iterables?.resourceEffectKeys ?? {},
    resourceEffectScaleModes: config?.iterables?.resourceEffectScaleModes ?? {},
    resourceEffectFailureModes: config?.iterables?.resourceEffectFailureModes ?? {},
    resourceEffectTimings: config?.iterables?.resourceEffectTimings ?? {},
    effectTickPhases: config?.iterables?.effectTickPhases ?? {},
    primaryCharacteristicOptions: config?.iterables?.primaryCharacteristics ?? {},
    ...appliedEffectToFormFields(appliedEffect, { prefix, scalable })
  };
}

export { ResistanceTypes, ResistanceSelectionModes, RESISTANCE_TYPE_KEYS };
