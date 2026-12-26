/** @typedef {'life' | 'fatigue' | 'zeon' | 'ki' | 'psychicPoints'} DailyRegenResource */

/** @typedef {{ value?: number, period?: string }} RegenRate */

/**
 * @typedef {object} DailyRegenOptions
 * @property {boolean} [resting]
 * @property {number} [days]
 * @property {Partial<Record<DailyRegenResource, boolean>>} [skip]
 */

/**
 * @param {unknown} value
 * @returns {number}
 */
export const normalizeRegenDays = value => {
  const days = Math.floor(Number(value));
  return Number.isFinite(days) && days > 0 ? days : 1;
};

/**
 * @typedef {object} ResourceRegenResult
 * @property {DailyRegenResource} resource
 * @property {number} before
 * @property {number} after
 * @property {number} gained
 * @property {boolean} skipped
 */

/**
 * @typedef {object} ActorDailyRegenResult
 * @property {Actor} actor
 * @property {ResourceRegenResult[]} resources
 * @property {Record<string, number>} updates
 */

const KI_CHARACTERISTICS = 6;
const HOURS_PER_DAY = 24;
const FATIGUE_PER_HOUR_OF_REST = 2; // 1 point / 30 min
const REST_HOURS = 8;
const ASSAULTS_PER_MINUTE = 20;

/**
 * Converts a regeneration { value, period } into an amount for one full day.
 * @param {RegenRate | null | undefined} rate
 * @returns {number}
 */
export const regenerationAmountForOneDay = rate => {
  if (!rate) return 0;
  const value = Number(rate.value) || 0;
  if (!value) return 0;

  switch (rate.period) {
    case 'd':
      return value;
    case 'h':
      return value * HOURS_PER_DAY;
    case 'm':
      return value * HOURS_PER_DAY * 60;
    case 'a':
      return value * HOURS_PER_DAY * 60 * ASSAULTS_PER_MINUTE;
    default:
      return value;
  }
};

/**
 * @param {number} current
 * @param {number} max
 * @param {number} gain
 * @returns {{ before: number, after: number, gained: number }}
 */
const applyGain = (current, max, gain) => {
  const before = Number(current) || 0;
  const cap = Number(max);
  const hasCap = Number.isFinite(cap);
  const raw = before + (Number(gain) || 0);
  const after = hasCap ? Math.min(raw, cap) : raw;
  return { before, after, gained: after - before };
};

/**
 * Life: resting vs normal regeneration table for one day.
 * Fatigue: full night of rest (~8h at 1/30min) or nothing if not resting.
 * Zeon: mystic.zeonRegeneration.final for the day.
 * Ki: 1 per characteristic per hour (×2 if resting/meditating).
 * CV: 1 per hour.
 *
 * @param {object} actorSystem
 * @param {DailyRegenOptions} [options]
 * @returns {{ updates: Record<string, number>, resources: ResourceRegenResult[] }}
 */
export const computeDailyRegeneration = (actorSystem, options = {}) => {
  const resting = Boolean(options.resting);
  const days = normalizeRegenDays(options.days);
  const skip = options.skip ?? {};
  /** @type {Record<string, number>} */
  const updates = {};
  /** @type {ResourceRegenResult[]} */
  const resources = [];

  const push = (resource, path, before, max, gain, skipped) => {
    if (skipped) {
      resources.push({ resource, before, after: before, gained: 0, skipped: true });
      return;
    }
    const result = applyGain(before, max, gain);
    resources.push({ resource, ...result, skipped: false });
    if (result.gained !== 0) updates[path] = result.after;
  };

  const life = actorSystem?.characteristics?.secondaries?.lifePoints ?? {};
  const lifeRegen = resting
    ? actorSystem?.characteristics?.secondaries?.regeneration?.resting
    : actorSystem?.characteristics?.secondaries?.regeneration?.normal;
  push(
    'life',
    'system.characteristics.secondaries.lifePoints.value',
    life.value,
    life.max,
    regenerationAmountForOneDay(lifeRegen) * days,
    Boolean(skip.life)
  );

  const fatigue = actorSystem?.characteristics?.secondaries?.fatigue ?? {};
  const fatigueGain = resting ? FATIGUE_PER_HOUR_OF_REST * REST_HOURS * days : 0;
  push(
    'fatigue',
    'system.characteristics.secondaries.fatigue.value',
    fatigue.value,
    fatigue.max,
    fatigueGain,
    Boolean(skip.fatigue)
  );

  const zeon = actorSystem?.mystic?.zeon ?? {};
  const zeonGain =
    (Number(actorSystem?.mystic?.zeonRegeneration?.final?.value) || 0) * days;
  push(
    'zeon',
    'system.mystic.zeon.value',
    zeon.value,
    zeon.max,
    zeonGain,
    Boolean(skip.zeon)
  );

  const ki = actorSystem?.domine?.kiAccumulation?.generic ?? {};
  const kiPerHour = resting ? KI_CHARACTERISTICS * 2 : KI_CHARACTERISTICS;
  push(
    'ki',
    'system.domine.kiAccumulation.generic.value',
    ki.value,
    ki.max,
    kiPerHour * HOURS_PER_DAY * days,
    Boolean(skip.ki)
  );

  const cv = actorSystem?.psychic?.psychicPoints ?? {};
  push(
    'psychicPoints',
    'system.psychic.psychicPoints.value',
    cv.value,
    cv.max,
    HOURS_PER_DAY * days,
    Boolean(skip.psychicPoints)
  );

  return { updates, resources };
};

/**
 * Targets: selected tokens; if none, non-GM players get all actors they own;
 * GM falls back to an open actor sheet.
 * @returns {Actor[]}
 */
export const getDailyRegenerationTargets = () => {
  const controlled = canvas?.tokens?.controlled ?? [];
  const fromTokens = controlled.map(t => t.actor).filter(Boolean);
  if (fromTokens.length) {
    return [...new Map(fromTokens.map(a => [a.id, a])).values()];
  }

  if (!game.user?.isGM) {
    return game.actors.filter(actor => actor.isOwner);
  }

  const sheetActor = Object.values(ui?.windows ?? {})
    .map(app => app?.actor)
    .find(a => a?.documentName === 'Actor');
  if (sheetActor) return [sheetActor];

  return [];
};
