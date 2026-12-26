import { EffectApplicationModes } from '../types/common/effectApplicationCheck.js';
import { requestExternalEffectApplication } from './requestExternalEffectApplication.js';
import { getTargetActors } from '../actor/utils/getSnapshotTargets.js';
import { inspectAppliedEffectDefinition } from './buildAttackEffectPayload.js';

/**
 * Single entry point for `automatic` effects: applied when the spell/power is cast,
 * independent of any later attack roll. `onHit` effects are never applied here; they
 * travel with the attack (see `buildAttackEffectPayload.js` / `applyOnHitEffects.js`).
 *
 * @param {object} params
 * @param {object} params.definition
 * @param {Actor} params.attackerActor
 * @param {string} [params.effectName]
 * @param {string} [params.sourceUuid]
 * @param {number} [params.margin]
 * @param {Actor[]} [params.targets]
 * @param {boolean} [params.ignoreMode] Apply even when the definition is `onHit`. Use it for
 *   casts that have no hit roll (defenses, utility powers), where `onHit` cannot happen.
 * @returns {Promise<boolean>} whether a request was dispatched
 */
export async function maybePromptAutomaticExternalEffect({
  definition,
  attackerActor,
  effectName,
  sourceUuid,
  margin = 0,
  targets,
  ignoreMode = false
}) {
  const { applied, hasContent, mode } = inspectAppliedEffectDefinition(definition);

  if (!hasContent) return false;
  if (!ignoreMode && mode !== EffectApplicationModes.AUTOMATIC) return false;

  const resolvedTargets = targets ?? getTargetActors();

  if (!resolvedTargets.length) {
    ui.notifications?.warn(
      game.i18n.format('anima.ui.externalEffect.noTargets', {
        name: effectName || applied.effect?.name || ''
      })
    );
    return false;
  }

  await requestExternalEffectApplication({
    definition: applied,
    targets: resolvedTargets,
    attackerActor,
    margin,
    effectName,
    sourceUuid
  });
  return true;
}
