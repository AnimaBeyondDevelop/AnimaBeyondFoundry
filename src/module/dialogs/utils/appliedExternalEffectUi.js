import {
  appliedEffectFromFormData,
  ensureAppliedExternalEffect,
  createAppliedEffectEntry,
  createScaledModifier,
  createResourceEffect,
  snapshotEffectFromItem
} from '../../types/common/effectApplicationCheck.js';
import { ABFItems } from '../../items/ABFItems.js';
import { injectActiveEffectStackFields } from '../../effects/injectActiveEffectStackFields.js';
import { renderChildAppAboveParent } from '../../actor/utils/childAppStacking.js';

/**
 * Sync host.effects[0] mirrors into top-level effect fields.
 * @param {object} data
 */
function syncBaseEffectMirror(data) {
  const ensured = ensureAppliedExternalEffect(data);
  const base = ensured.effects.find(e => e.failBy === 0) ?? ensured.effects[0];
  ensured.effect = base.effect;
  ensured.effectSourceUuid = base.effectSourceUuid;
  return ensured;
}

/**
 * @returns {typeof foundry.applications.sheets.ActiveEffectConfig}
 */
function getActiveEffectConfigClass() {
  return (
    foundry.applications?.sheets?.ActiveEffectConfig ??
    globalThis.ActiveEffectConfig
  );
}

/**
 * Open an in-memory ActiveEffectConfig and write changes back into host.appliedEffect.
 * Avoids createEmbeddedDocuments on an unowned temp Item (which hits the DB and fails).
 * @param {object} host
 * @param {number} index
 * @param {{ onAppliedEffectChanged?: () => void }} options
 */
async function configureEffectEntry(host, index, options = {}) {
  const current = ensureAppliedExternalEffect(host.appliedEffect);
  const entry = current.effects[index];
  if (!entry) return;

  const aeData = {
    name: entry.effect.name || host.effectName || 'Effect',
    img: entry.effect.icon || 'icons/svg/aura.svg',
    icon: entry.effect.icon || 'icons/svg/aura.svg',
    disabled: false,
    changes: foundry.utils.deepClone(entry.effect.changes ?? []),
    duration: foundry.utils.deepClone(entry.effect.duration ?? {}),
    transfer: false,
    flags: foundry.utils.deepClone(entry.effect.flags ?? {})
  };

  const parentItem = new Item.implementation({
    name: aeData.name,
    type: ABFItems.EFFECT,
    system: {
      active: true,
      effectData: aeData
    }
  });

  const ActiveEffectCls = getDocumentClass('ActiveEffect');
  const effect = new ActiveEffectCls(aeData, { parent: parentItem });

  const syncFromEffect = () => {
    const data = effect.toObject();
    const next = ensureAppliedExternalEffect(host.appliedEffect);
    if (!next.effects[index]) return;
    next.effects[index] = {
      ...next.effects[index],
      effect: {
        name: data.name,
        icon: data.img || data.icon || 'icons/svg/aura.svg',
        disabled: !!data.disabled,
        changes: data.changes ?? [],
        duration: data.duration ?? {},
        transfer: false,
        flags: data.flags ?? {}
      }
    };
    host.appliedEffect = syncBaseEffectMirror(next);
  };

  // Keep updates local — ephemeral parent is not in a world collection.
  effect.update = async (changed = {}) => {
    const update = foundry.utils.expandObject(changed);
    if (update.transfer === true) update.transfer = false;
    effect.updateSource(update);
    syncFromEffect();
    if (effect.sheet?.rendered) await effect.sheet.render(false);
    return effect;
  };

  const ConfigClass = getActiveEffectConfigClass();
  class EphemeralActiveEffectConfig extends ConfigClass {
    /** @override ApplicationV2 render */
    async _onRender(context, options) {
      if (typeof super._onRender === 'function') {
        await super._onRender(context, options);
      }
      await injectActiveEffectStackFields(this, this.element);
    }

    /** @override ApplicationV1 render */
    async _render(force, options) {
      const result = await super._render(force, options);
      const html = this.element?.[0] ?? this._element?.[0] ?? this.form;
      if (html) await injectActiveEffectStackFields(this, html);
      return result;
    }

    /** @override ApplicationV2 submit path (Foundry v13+) */
    async _processSubmitData(event, form, submitData, _options) {
      if (submitData?.transfer === true) submitData.transfer = false;
      this.document.updateSource(submitData);
      syncFromEffect();
    }

    /** @override ApplicationV1 submit path (fallback) */
    async _updateObject(_event, formData) {
      const submitData = foundry.utils.expandObject(formData);
      if (submitData.transfer === true) submitData.transfer = false;
      this.document.updateSource(submitData);
      syncFromEffect();
    }
  }

  const isAppV2 = !!ConfigClass?.DEFAULT_OPTIONS || !!ConfigClass?.PARTS;
  const app = isAppV2
    ? new EphemeralActiveEffectConfig({ document: effect })
    : new EphemeralActiveEffectConfig(effect, {});

  const originalClose = app.close.bind(app);
  let finished = false;
  app.close = async (...args) => {
    const result = await originalClose(...args);
    if (!finished) {
      finished = true;
      syncFromEffect();
      if (typeof options.onAppliedEffectChanged === 'function') {
        options.onAppliedEffectChanged();
      }
    }
    return result;
  };

  // `host` is the authoring dialog / item sheet: keep the effect editor above it.
  if (host && typeof host.bringToTop === 'function') {
    await renderChildAppAboveParent(host, app, isAppV2 ? { force: true } : true);
  } else if (isAppV2) {
    await app.render({ force: true });
  } else {
    await app.render(true);
  }
}


const COLLAPSED_STORAGE_KEY = 'animabf.appliedEffectCollapsed';

/** @returns {boolean} */
function readCollapsedPreference() {
  try {
    return globalThis.localStorage?.getItem(COLLAPSED_STORAGE_KEY) === '1';
  } catch (_err) {
    return false;
  }
}

/** @param {boolean} collapsed */
function writeCollapsedPreference(collapsed) {
  try {
    globalThis.localStorage?.setItem(COLLAPSED_STORAGE_KEY, collapsed ? '1' : '0');
  } catch (_err) {
    // Storage unavailable: the preference is just not remembered.
  }
}

/**
 * Wire resist-mode visibility, characteristic difficulty source, resistance
 * type selection, and effect-item drop / configure handlers for authoring UIs.
 *
 * @param {JQuery} html
 * @param {object} host Object holding `appliedEffect` snapshot (mutated on drop/configure)
 * @param {{ onAppliedEffectChanged?: () => void }} [options]
 */
export function activateAppliedExternalEffectListeners(html, host, options = {}) {
  host.appliedEffect = ensureAppliedExternalEffect(host.appliedEffect);

  /**
   * Copy what the user has typed so far into `host.appliedEffect`. Every structural
   * action (add/remove tier, drop effect, ...) re-renders the dialog from that snapshot,
   * so without this the unsaved fields (difficulty, types, ...) would be reset.
   */
  const captureFormState = () => {
    const root = html[0];
    const form =
      root?.tagName === 'FORM'
        ? root
        : (root?.closest?.('form') ?? html.find('form')[0]);
    if (!form || typeof FormDataExtended === 'undefined') return;
    const { object } = new FormDataExtended(form);
    host.appliedEffect = readAppliedEffectFromForm(object, host, {
      scalable: !!options.scalable,
      prefix: options.prefix
    });
  };

  // Collapsed state is remembered per client so it survives dialog re-renders.
  const collapsible = html.find('.applied-effect-collapsible');
  collapsible.each((_i, el) => {
    el.open = readCollapsedPreference() !== true;
  });
  collapsible.on('toggle', event => {
    writeCollapsedPreference(!event.currentTarget.open);
  });

  const syncDifficultyInputsEnabled = () => {
    const mode = html.find('.resist-mode-select').val();
    const source = html.find('.difficulty-source-select').val();
    const showResistanceDifficulty = mode === 'resistance';
    const showCharacteristicDifficulty =
      mode === 'characteristic' && source !== 'attackerRoll';
    const showFailTiers = mode === 'characteristic' || mode === 'resistance';
    const showComposure = mode === 'resistance';

    html.find('.resistance-difficulty-field').toggle(showResistanceDifficulty);
    html.find('.characteristic-difficulty-field').toggle(showCharacteristicDifficulty);
    html.find('.add-fail-tier-row').toggle(showFailTiers);
    html.find('.applied-effect-entry:not(.is-base)').toggle(showFailTiers);
    html.find('.allow-composure-field').toggle(showComposure);

    html
      .find('.resistance-difficulty-field input')
      .prop('disabled', !showResistanceDifficulty);
    html
      .find('.characteristic-difficulty-field input')
      .prop('disabled', !showCharacteristicDifficulty);
  };

  const syncResistMode = () => {
    const mode = html.find('.resist-mode-select').val();
    html.find('.resist-mode-fields').hide();
    html.find(`.resist-mode-fields[data-resist-mode="${mode}"]`).show();
    syncDifficultyInputsEnabled();
  };

  const syncDifficultySource = () => {
    const mode = html.find('.resist-mode-select').val();
    const source = html.find('.difficulty-source-select').val();
    html.find('.attacker-characteristics-field').toggle(source === 'attackerRoll');
    html
      .find('.opposed-characteristic-options-field')
      .toggle(
        mode === 'characteristic' &&
          (source === 'valuePlusDie' || source === 'attackerRoll')
      );
    syncDifficultyInputsEnabled();
  };

  const syncDurationMode = () => {
    const mode = html.find('.duration-mode-select').val();
    html.find('.duration-mode-fields').hide();
    html.find(`.duration-mode-fields[data-duration-mode="${mode}"]`).show();
  };

  const syncResistanceSelectionVisibility = () => {
    const checked = html.find('.resistance-type-checkbox:checked').length;
    html.find('.resistance-selection-field').toggle(checked > 1);
  };

  const syncLiberation = () => {
    const mode = html.find('.liberation-mode-select').val();
    html.find('.liberation-interval-field').toggle(mode !== 'none');
    html.find('.liberation-manual-fields').toggle(mode === 'manual');
    html.find('.liberation-resist-fields').toggle(mode === 'resist');
    const resistMode = html.find('.liberation-resist-mode-select').val();
    html.find('.liberation-resist-mode-fields').each((_i, el) => {
      const modes = String(el.dataset.liberationResistMode ?? '').split(' ');
      el.style.display = modes.includes(resistMode) ? '' : 'none';
    });
  };

  html.find('.liberation-mode-select').on('change', syncLiberation);
  html.find('.liberation-resist-mode-select').on('change', syncLiberation);
  syncLiberation();

  html.find('.resist-mode-select').on('change', syncResistMode);
  html.find('.difficulty-source-select').on('change', syncDifficultySource);
  html.find('.duration-mode-select').on('change', syncDurationMode);
  html.find('.resistance-type-checkbox').on('change', syncResistanceSelectionVisibility);
  syncResistMode();
  syncDifficultySource();
  syncDurationMode();
  syncResistanceSelectionVisibility();

  html.find('[data-drop-zone="effect"]').on('dragover', event => {
    event.preventDefault();
    event.originalEvent.dataTransfer.dropEffect = 'copy';
  });

  html.find('[data-drop-zone="effect"]').on('drop', async event => {
    event.preventDefault();
    const entryEl = event.currentTarget.closest('[data-effect-index]');
    const index = Number(entryEl?.dataset?.effectIndex ?? 0);
    let payload;
    try {
      payload = JSON.parse(event.originalEvent.dataTransfer.getData('text/plain'));
    } catch {
      return;
    }

    const uuid = payload?.uuid;
    if (!uuid) return;
    const doc = await fromUuid(uuid);
    if (!doc || (doc.type !== ABFItems.EFFECT && doc.type !== ABFItems.EXTERNAL_EFFECT)) {
      return;
    }

    const snap = snapshotEffectFromItem(doc);
    captureFormState();
    const current = ensureAppliedExternalEffect(host.appliedEffect);
    if (!current.effects[index]) return;
    current.effects[index] = {
      ...current.effects[index],
      effect: snap.effect,
      effectSourceUuid: snap.effectSourceUuid
    };
    host.appliedEffect = syncBaseEffectMirror(current);
    if (typeof options.onAppliedEffectChanged === 'function') {
      options.onAppliedEffectChanged();
    }
  });

  html.find('[data-action="configure-embedded-effect"]').on('click', async event => {
    const index = Number(event.currentTarget.dataset.effectIndex ?? 0);
    captureFormState();
    await configureEffectEntry(host, index, options);
  });

  html.find('[data-action="clear-embedded-effect"]').on('click', event => {
    const index = Number(event.currentTarget.dataset.effectIndex ?? -1);
    captureFormState();
    const current = ensureAppliedExternalEffect(host.appliedEffect);
    if (!current.effects[index]) return;
    const failBy = current.effects[index].failBy;
    current.effects[index] = createAppliedEffectEntry(failBy);
    host.appliedEffect = syncBaseEffectMirror(current);
    if (typeof options.onAppliedEffectChanged === 'function') {
      options.onAppliedEffectChanged();
    }
  });

  html.find('[data-action="add-fail-tier-effect"]').on('click', () => {
    captureFormState();
    const current = ensureAppliedExternalEffect(host.appliedEffect);
    const maxFailBy = current.effects.reduce((max, e) => Math.max(max, e.failBy), 0);
    current.effects.push(createAppliedEffectEntry(Math.max(10, maxFailBy + 10)));
    host.appliedEffect = syncBaseEffectMirror(current);
    if (typeof options.onAppliedEffectChanged === 'function') {
      options.onAppliedEffectChanged();
    }
  });

  html.find('[data-action="remove-fail-tier-effect"]').on('click', event => {
    const index = Number(event.currentTarget.dataset.effectIndex ?? -1);
    captureFormState();
    const current = ensureAppliedExternalEffect(host.appliedEffect);
    if (index <= 0 || !current.effects[index] || current.effects[index].failBy <= 0) {
      return;
    }
    current.effects.splice(index, 1);
    host.appliedEffect = syncBaseEffectMirror(current);
    if (typeof options.onAppliedEffectChanged === 'function') {
      options.onAppliedEffectChanged();
    }
  });

  html.find('.fail-by-input').on('change', event => {
    const index = Number(event.currentTarget.dataset.effectIndex ?? -1);
    const current = ensureAppliedExternalEffect(host.appliedEffect);
    if (!current.effects[index] || current.effects[index].failBy <= 0) return;
    current.effects[index].failBy = Math.max(1, Number(event.currentTarget.value) || 1);
    host.appliedEffect = syncBaseEffectMirror(current);
  });

  html.find('[data-action="add-scaled-modifier"]').on('click', () => {
    captureFormState();
    const current = ensureAppliedExternalEffect(host.appliedEffect);
    current.scaledModifiers.push(createScaledModifier());
    host.appliedEffect = syncBaseEffectMirror(current);
    if (typeof options.onAppliedEffectChanged === 'function') {
      options.onAppliedEffectChanged();
    }
  });

  html.find('[data-action="remove-scaled-modifier"]').on('click', event => {
    const index = Number(event.currentTarget.dataset.index ?? -1);
    captureFormState();
    const current = ensureAppliedExternalEffect(host.appliedEffect);
    if (index < 0 || !current.scaledModifiers[index]) return;
    current.scaledModifiers.splice(index, 1);
    host.appliedEffect = syncBaseEffectMirror(current);
    if (typeof options.onAppliedEffectChanged === 'function') {
      options.onAppliedEffectChanged();
    }
  });

  const syncResourceBlock = block => {
    const resource = block.querySelector('.resource-effect-resource')?.value;
    const scaleMode = block.querySelector('.resource-effect-scale-mode')?.value;
    const timing = block.querySelector('.resource-effect-timing')?.value;
    const failureMode = block.querySelector('.resource-effect-failure-mode')?.value;
    const canReroll = html.find('.resist-mode-select').val() !== 'none';
    const isEachRound = timing === 'eachRound';
    const isReroll = isEachRound && canReroll && failureMode === 'reroll';

    const show = (selector, visible) => {
      block.querySelectorAll(selector).forEach(el => {
        el.style.display = visible ? '' : 'none';
      });
    };
    show('.resource-effect-custom-key', resource === 'custom');
    show(
      '.resource-effect-per-label, .resource-effect-per-input',
      scaleMode !== 'fixed'
    );
    show('.resource-effect-round-fields', isEachRound);
    show('.resource-effect-failure-mode', canReroll);
    show('.resource-effect-reroll-hint', isEachRound && !canReroll);
    show('.resource-effect-reroll-fields', isReroll);
  };

  const syncResourceBlocks = () => {
    html.find('.resource-effect-block').each((_i, block) => syncResourceBlock(block));
  };

  html
    .find(
      '.resource-effect-resource, .resource-effect-scale-mode, .resource-effect-timing, .resource-effect-failure-mode'
    )
    .on('change', event => {
      const block = event.currentTarget.closest('.resource-effect-block');
      if (block) syncResourceBlock(block);
    });
  html.find('.resist-mode-select').on('change', syncResourceBlocks);
  syncResourceBlocks();

  html.find('[data-action="add-resource-effect"]').on('click', () => {
    captureFormState();
    const current = ensureAppliedExternalEffect(host.appliedEffect);
    current.resourceEffects.push(createResourceEffect());
    host.appliedEffect = syncBaseEffectMirror(current);
    if (typeof options.onAppliedEffectChanged === 'function') {
      options.onAppliedEffectChanged();
    }
  });

  html.find('[data-action="remove-resource-effect"]').on('click', event => {
    const index = Number(event.currentTarget.dataset.index ?? -1);
    captureFormState();
    const current = ensureAppliedExternalEffect(host.appliedEffect);
    if (index < 0 || !current.resourceEffects[index]) return;
    current.resourceEffects.splice(index, 1);
    host.appliedEffect = syncBaseEffectMirror(current);
    if (typeof options.onAppliedEffectChanged === 'function') {
      options.onAppliedEffectChanged();
    }
  });
}

/**
 * Read applied effect from form, preserving embedded effect from host.
 * @param {object} formData
 * @param {object} host
 * @param {{ scalable?: boolean, prefix?: string }} [options]
 */
export function readAppliedEffectFromForm(formData, host, options = {}) {
  return appliedEffectFromFormData(formData, {
    prefix: options.prefix ?? 'appliedEffect',
    scalable: !!options.scalable,
    base: host.appliedEffect
  });
}
