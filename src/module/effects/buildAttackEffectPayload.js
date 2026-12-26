import {
  ensureAppliedExternalEffect,
  EffectApplicationModes
} from '../types/common/effectApplicationCheck.js';

/**
 * Narrative chat text. Whitespace-only does not count.
 * @param {object|null|undefined} applied Normalized applied effect.
 * @returns {boolean}
 */
export function hasOutputText(applied) {
  return typeof applied?.output === 'string' && applied.output.trim().length > 0;
}

/**
 * Whether the definition changes the target: ActiveEffect changes, fail-scaled
 * modifiers or resource effects. A name or a source uuid alone is not mechanical.
 * @param {object|null|undefined} applied Normalized applied effect.
 * @returns {boolean}
 */
export function hasMechanicalEffectPayload(applied) {
  if (!applied) return false;
  const hasChanges = (applied.effects ?? []).some(
    entry => (entry?.effect?.changes?.length ?? 0) > 0
  );
  return (
    hasChanges ||
    (applied.effect?.changes?.length ?? 0) > 0 ||
    (applied.scaledModifiers?.length ?? 0) > 0 ||
    (applied.resourceEffects?.length ?? 0) > 0
  );
}

/**
 * Whether a definition has an effect payload worth applying (changes, name, linked
 * source, scaled modifiers, resource changes or chat text). A definition that only
 * has a resist check (legacy "RM 140 / Daño 100" data) has no payload: there is
 * nothing to apply.
 * @param {object} applied Normalized applied effect.
 * @returns {boolean}
 */
export function hasAppliedEffectContent(applied) {
  if (!applied) return false;
  const hasEntry = (applied.effects ?? []).some(
    entry =>
      (entry?.effect?.changes?.length ?? 0) > 0 ||
      !!entry?.effect?.name ||
      !!entry?.effectSourceUuid
  );
  return (
    hasEntry ||
    (applied.effect?.changes?.length ?? 0) > 0 ||
    !!applied.effect?.name ||
    !!applied.effectSourceUuid ||
    (applied.scaledModifiers?.length ?? 0) > 0 ||
    (applied.resourceEffects?.length ?? 0) > 0 ||
    hasOutputText(applied)
  );
}

/**
 * Normalize a definition and report whether it has content and its mode.
 * @param {object|null|undefined} definition
 * @returns {{ applied: object, hasContent: boolean, mode: string }}
 */
export function inspectAppliedEffectDefinition(definition) {
  const applied = ensureAppliedExternalEffect(definition, {
    scalable: !!definition?.resist?.scale
  });
  return {
    applied,
    hasContent: hasAppliedEffectContent(applied),
    mode: applied.application
  };
}

/**
 * Payload carried by an attack (`ABFAttackData.onHitEffects`) so the effect is applied
 * when the attack hits. Returns null unless the definition is `onHit` and has content.
 *
 * @param {object|null|undefined} definition `appliedEffect` definition.
 * @param {{ effectName?: string, sourceUuid?: string }} [meta]
 * @returns {{ appliedEffect: object, effectName: string, sourceUuid: string }|null}
 */
export function buildOnHitEffectPayload(definition, meta = {}) {
  const { applied, hasContent, mode } = inspectAppliedEffectDefinition(definition);
  if (mode !== EffectApplicationModes.ON_HIT || !hasContent) return null;
  return {
    appliedEffect: applied,
    effectName: meta.effectName ?? '',
    sourceUuid: meta.sourceUuid ?? ''
  };
}

/**
 * Convenience: array to feed `ABFAttackData.builder().onHitEffects(...)`.
 * @param {object|null|undefined} definition
 * @param {{ effectName?: string, sourceUuid?: string }} [meta]
 * @returns {object[]}
 */
export function buildOnHitEffects(definition, meta = {}) {
  const payload = buildOnHitEffectPayload(definition, meta);
  return payload ? [payload] : [];
}
