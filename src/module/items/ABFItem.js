import { prepareItem } from './utils/prepareItem/prepareItem';
import { ABFItems } from './ABFItems';
import { buildEffectDataFromActiveEffect } from './utils/buildEffectDataFromActiveEffect.js';

import { syncPrimaryEffectTier } from './utils/syncPrimaryEffectTier.js';

export { buildEffectDataFromActiveEffect };

export default class ABFItem extends Item {
  async prepareDerivedData() {
    await super.prepareDerivedData();

    await prepareItem(this);
  }

  /**
   * Build ActiveEffect payload from an effect or externalEffect item.
   * @returns {object|null}
   */
  toActiveEffectData() {
    if (this.type === ABFItems.EFFECT) {
      const effectData = this.system.effectData ?? {};
      return {
        name: this.name,
        icon: effectData.icon ?? this.img ?? 'icons/svg/aura.svg',
        disabled: effectData.disabled ?? true,
        changes: effectData.changes ?? [],
        duration: effectData.duration ?? {},
        transfer: false,
        flags: effectData.flags ?? {}
      };
    }

    if (this.type === ABFItems.EXTERNAL_EFFECT) {
      const effectData = this.system.effect ?? {};
      const active = this.system.active !== false;
      return {
        name: effectData.name || this.name,
        icon: effectData.icon ?? this.img ?? 'icons/svg/aura.svg',
        disabled: !active,
        changes: effectData.changes ?? [],
        duration: effectData.duration ?? {},
        transfer: false,
        flags: {
          ...(effectData.flags ?? {}),
          animabf: {
            ...(effectData.flags?.animabf ?? {}),
            external: true
          }
        }
      };
    }

    return null;
  }

  /**
   * Synchronously mirror an ActiveEffect onto this item's in-memory source.
   * Used before drag/export so `toObject()` includes the latest changes
   * without waiting for an async database round-trip.
   *
   * @param {ActiveEffect} activeEffect
   */
  applyActiveEffectToSource(activeEffect) {
    if (!activeEffect) return;

    if (this.type === ABFItems.EFFECT) {
      const data = activeEffect.toObject();
      const effectData = buildEffectDataFromActiveEffect(activeEffect);
      this.updateSource({
        name: data.name || this.name,
        'system.active': !effectData.disabled,
        'system.effectData': effectData
      });
      return;
    }

    if (this.type === ABFItems.EXTERNAL_EFFECT) {
      const data = activeEffect.toObject();
      const effectData = buildEffectDataFromActiveEffect(activeEffect);
      const existing = this.system.effect ?? {};
      const nextEffect = {
        ...existing,
        name: data.name || this.name,
        ...effectData
      };
      const tiers = syncPrimaryEffectTier(this.system.effects, nextEffect);
      this.updateSource({
        name: data.name || this.name,
        'system.active': !effectData.disabled,
        'system.effect': nextEffect,
        ...(Array.isArray(tiers) ? { 'system.effects': tiers } : {})
      });
    }
  }

  /**
   * Sync item system from an ActiveEffect document.
   * @param {ActiveEffect} activeEffect
   */
  async fromActiveEffect(activeEffect) {
    if (!activeEffect) return;

    if (this.type === ABFItems.EFFECT) {
      const data = activeEffect.toObject();
      const effectData = buildEffectDataFromActiveEffect(activeEffect);

      await this.update({
        name: data.name || this.name,
        'system.active': !effectData.disabled,
        'system.effectData': effectData
      });
      return;
    }

    if (this.type === ABFItems.EXTERNAL_EFFECT) {
      const data = activeEffect.toObject();
      const effectData = buildEffectDataFromActiveEffect(activeEffect);
      const existing = this.system.effect ?? {};

      const nextEffect = {
        ...existing,
        name: data.name || this.name,
        ...effectData
      };

      const tiers = syncPrimaryEffectTier(this.system.effects, nextEffect);
      await this.update({
        name: data.name || this.name,
        'system.active': !effectData.disabled,
        'system.effect': nextEffect,
        ...(Array.isArray(tiers) ? { 'system.effects': tiers } : {})
      });
    }
  }
}
