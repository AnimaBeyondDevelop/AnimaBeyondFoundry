import { Templates } from '../utils/constants';
import { ABFAttackData } from '../combat/ABFAttackData';
import { ABFDefenseData } from '../combat/ABFDefenseData';
import { AbilityData } from '../types/AbilityData';
import { computeCombatResult } from '../combat/computeCombatResult';
import { updateAttackTargetsFlag } from '../../utils/updateAttackTargetsFlag.js';
import { getChatVisibilityOptions } from '../utils/chatVisibility.js';
import ABFFoundryRoll from '../rolls/ABFFoundryRoll.js';
import { FormulaEvaluator } from '../../utils/formulaEvaluator.js';
import { defensesCounterCheck } from '../combat/utils/defensesCounterCheck.js';
import { computeProjectileDefensePenalty } from '../combat/DefenseStrategies.js';
import { hasAbilityMastery } from '../combat/utils/computeAbilityMasteryValue.js';
import { applyOnHitEffectsFromAttack } from '../effects/applyOnHitEffects.js';

const DEFENSE_ABILITY_PATHS = {
  block: 'system.combat.block',
  dodge: 'system.combat.dodge'
};

export class DefenseConfigurationDialog extends FormApplication {
  static _VALID_TABS = new Set(['dodge', 'block', 'shield']);
  static _LAST_TAB_FLAG = 'lastDefenseConfigTab';

  constructor(object = {}, options = {}) {
    const base = DefenseConfigurationDialog._buildInitialData(object);

    base.ui.activeTab = DefenseConfigurationDialog._resolveInitialTab(base);

    super(base, options);

    this.modalData = base;

    this._claimed = false;
    this._resolved = false;
    this._initialState = null;

    if (this._tabs?.[0]) {
      this._tabs[0].callback = (_event, _tabs, tabName) => {
        this._captureFormCombatState();
        this.modalData.ui.activeTab = tabName;
        DefenseConfigurationDialog._persistTab(this.defenderActor, tabName);
        this.render(true);
      };
    }

    this.render(true);
  }

  static _getDocId(docLike) {
    return docLike?._id ?? docLike?.id ?? '';
  }

  static _buildInitialData({
    defender,
    attacker,
    attackData,
    weaponId,
    options = {},
    messageId
  }) {
    if (!defender || !defender.actor) {
      ui.notifications?.error('DefenseConfigurationDialog: defender is required');
      return { allowed: false };
    }

    const defenderActor = defender.actor;

    // Read defenses counter flag from defender actor. Same source-of-truth used by
    // CombatDefenseDialog so both flows stay consistent when the actor accumulates
    // defenses during a round (reset is handled by ABFCombat hooks on turn change).
    const defensesCounter = defenderActor.getFlag?.(game.animabf.id, 'defensesCounter') || {
      accumulated: 0,
      keepAccumulating: true
    };

    const weapons = defenderActor.system?.combat?.weapons ?? [];
    const firstWeapon = weapons[0];

    // Ensure weaponUsed starts with a valid id
    const initialWeaponUsed = weaponId ?? firstWeapon?._id ?? firstWeapon?.id ?? '';

    // Ensure the initial weapon object is set from the start
    const initialWeapon =
      weapons.find(w => (w?._id ?? w?.id) === initialWeaponUsed) ??
      firstWeapon ??
      undefined;

    const supernaturalShields = defenderActor.system?.combat?.supernaturalShields ?? [];
    const firstShield = supernaturalShields[0];
    const firstShieldId = DefenseConfigurationDialog._getDocId(firstShield);

    return {
      ui: {
        isGM: !!game.user?.isGM,
        hasFatiguePoints:
          (defenderActor.system?.characteristics?.secondaries?.fatigue?.value ?? 0) > 0,
        activeTab: 'block',

        // Computed each getData()
        dodgeValue: 0,
        blockValue: 0,
        shieldValue: 0,
        supernaturalShields: []
      },
      attacker: attacker ? { token: attacker, actor: attacker?.actor } : undefined,
      attackData: attackData ? ABFAttackData.fromJSON(attackData) : new ABFAttackData(),
      defender: {
        token: defender,
        actor: defenderActor,
        withoutRoll: false,
        showRoll: !game.user?.isGM,
        combat: {
          modifier: 0,
          fatigueUsed: 0,
          accumulatedDefenses: Math.max(0, Number(defensesCounter.accumulated) || 0),
          multipleDefensesPenalty: defensesCounterCheck(defensesCounter.accumulated),
          accumulateDefenses: defensesCounter.keepAccumulating,

          weaponUsed: initialWeaponUsed,
          weapon: initialWeapon,
          unarmed: weapons.length === 0,

          supernaturalShieldUsed: firstShieldId
        }
      },
      defenseSent: false,
      allowed: game.user?.isGM || (options?.allowed ?? true),
      messageId: messageId ?? options?.messageId ?? ''
    };
  }

  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ['animabf-dialog', 'defense-config-dialog'],
      submitOnChange: true,
      closeOnSubmit: false,
      width: 600,
      height: 'auto',
      resizable: true,
      template: Templates.Dialog.Combat.DefenseConfigDialog.main,
      title: game.i18n.localize('macros.combat.dialog.defending.defend.title'),
      tabs: [
        {
          navSelector: '.sheet-tabs',
          contentSelector: '.sheet-body',
          initial: 'block'
        }
      ]
    });
  }

  get defenderActor() {
    return this.modalData?.defender?.actor;
  }

  _resolveDefenderWeapons() {
    const fromSystem = this.defenderActor?.system?.combat?.weapons ?? [];
    if (fromSystem.length > 0) return fromSystem;

    return (
      this.defenderActor?.items?.filter(
        item => item.type === 'weapon' && item.system?.equipped?.value !== false
      ) ?? []
    );
  }

  _captureFormCombatState() {
    const form = this.form;
    const combat = this.modalData?.defender?.combat;
    if (!form || !combat) return;

    try {
      const { object } = new FormDataExtended(form);
      const formCombat = object?.defender?.combat;
      if (!formCombat) return;

      if (formCombat.weaponUsed !== undefined && formCombat.weaponUsed !== '') {
        combat.weaponUsed = formCombat.weaponUsed;
      }
      if (formCombat.modifier !== undefined) {
        combat.modifier = Number(formCombat.modifier) || 0;
      }
      if (formCombat.fatigueUsed !== undefined) {
        combat.fatigueUsed = Number(formCombat.fatigueUsed) || 0;
      }
      if (formCombat.accumulateDefenses !== undefined) {
        combat.accumulateDefenses = !!formCombat.accumulateDefenses;
      }
    } catch (_) {}
  }

  getData() {
    const { defender, ui } = this.modalData;
    if (!defender?.actor) return this.modalData;

    ui.hasFatiguePoints =
      (this.defenderActor.system?.characteristics?.secondaries?.fatigue?.value ?? 0) > 0;

    // Weapons refresh (fallback to equipped items if system data is mid-prepare)
    const weapons = this._resolveDefenderWeapons().map(weapon => ({
      ...weapon,
      _id: DefenseConfigurationDialog._getDocId(weapon)
    }));
    ui.combatWeapons = weapons;
    defender.combat.unarmed = weapons.length === 0;

    // Ensure weaponUsed is valid before computing blockValue
    if (!defender.combat.unarmed) {
      const exists = weapons.some(w => (w?._id ?? w?.id) === defender.combat.weaponUsed);
      if (!exists) defender.combat.weaponUsed = weapons[0]?._id ?? weapons[0]?.id ?? '';
      defender.combat.weapon =
        weapons.find(w => (w?._id ?? w?.id) === defender.combat.weaponUsed) ?? weapons[0];
    } else {
      defender.combat.weapon = undefined;
      defender.combat.weaponUsed = '';
    }

    // Base values
    ui.dodgeValue =
      Number(this.defenderActor.system?.combat?.dodge?.final?.value ?? 0) || 0;

    ui.blockValue = defender.combat.unarmed
      ? Number(this.defenderActor.system?.combat?.block?.final?.value ?? 0) || 0
      : Number(defender.combat.weapon?.system?.block?.final?.value ?? 0) || 0;

    const accumulated = Math.max(0, Number(defender.combat.accumulatedDefenses ?? 0) || 0);
    defender.combat.accumulatedDefenses = accumulated;
    defender.combat.multipleDefensesPenalty = defensesCounterCheck(accumulated);

    // Shields list + evaluated value from abilityFormula using FormulaEvaluator
    const shields = this.defenderActor.system?.combat?.supernaturalShields ?? [];

    ui.supernaturalShields = shields.map(sh => {
      const _id = DefenseConfigurationDialog._getDocId(sh);
      const formula = String(sh?.system?.abilityFormula ?? '').trim();
      const value = DefenseConfigurationDialog._evaluateShieldFormula(
        formula,
        this.defenderActor
      );

      // Normalize shape so HBS can always use sh._id
      return {
        ...sh,
        _id,
        value
      };
    });

    // Ensure selected shield exists and compute current shieldValue
    if (ui.supernaturalShields.length > 0) {
      const selectedId = String(defender.combat.supernaturalShieldUsed ?? '');
      const selected =
        ui.supernaturalShields.find(s => String(s._id ?? '') === selectedId) ??
        ui.supernaturalShields[0];

      defender.combat.supernaturalShieldUsed = selected?._id ?? '';
      ui.shieldValue = Number(selected?.value ?? 0) || 0;
    } else {
      defender.combat.supernaturalShieldUsed = '';
      ui.shieldValue = 0;
    }

    return this.modalData;
  }

  activateListeners(html) {
    super.activateListeners(html);

    if (this._tabs?.[0]) {
      this._tabs[0].activate(this.modalData.ui.activeTab);
    }

    html.find('.send-defense').on('click', async ev => {
      ev.preventDefault();
      const raw = ev.currentTarget.dataset.type;
      const type = raw === 'block' ? 'block' : raw === 'shield' ? 'shield' : 'dodge';
      await this._sendDefenseToChat(type);
    });

    html.find('.segmented-picker-segment').on('click', async ev => {
      ev.preventDefault();
      ev.stopPropagation();
      if (this.modalData.defenseSent || ev.currentTarget.disabled) return;
      const accumulated = Math.max(0, Number(ev.currentTarget.dataset.value) || 0);
      await this._setAccumulatedDefenses(accumulated);
    });
  }

  async _setAccumulatedDefenses(accumulated) {
    this._captureFormCombatState();

    const combat = this.modalData?.defender?.combat;
    if (!combat) return;

    combat.accumulatedDefenses = accumulated;
    combat.multipleDefensesPenalty = defensesCounterCheck(accumulated);

    this.render(true);
    await this._persistDefensesCounter();
  }

  static _resolveInitialTab(modalData) {
    const actor = modalData?.defender?.actor;
    if (!actor) return 'block';

    const saved = actor.getFlag?.(game.animabf.id, DefenseConfigurationDialog._LAST_TAB_FLAG);
    if (saved && DefenseConfigurationDialog._VALID_TABS.has(saved)) {
      if (saved === 'shield') {
        const shields = actor.system?.combat?.supernaturalShields ?? [];
        if (shields.length === 0) return 'block';
      }
      return saved;
    }

    return 'block';
  }

  static _persistTab(actor, tabName) {
    if (!actor || !DefenseConfigurationDialog._VALID_TABS.has(tabName)) return;
    actor.setFlag(game.animabf.id, DefenseConfigurationDialog._LAST_TAB_FLAG, tabName);
  }

  static _evaluateShieldFormula(formula, actor) {
    const v = FormulaEvaluator.evaluate(formula, actor);
    return Number(v ?? 0) || 0;
  }

  _getTargetKeys() {
    const actorUuid = this.defenderActor?.uuid ?? '';
    const tokenDocOrToken = this.modalData?.defender?.token ?? null;
    const tokenUuid = tokenDocOrToken?.document?.uuid ?? tokenDocOrToken?.uuid ?? '';
    return { actorUuid, tokenUuid };
  }

  async _sendDefenseToChat(type) {
    this._captureFormCombatState();

    const actor = this.defenderActor;
    if (!actor) return ui.notifications?.warn('Defender no encontrado.');

    const { defender, attackData } = this.modalData;
    const combat = defender?.combat ?? {};
    const weapon = combat.weapon;

    try {
      await this._persistDefensesCounter();

      // NOW we claim rolling: user is actually sending a defense
      if (!this._claimed && this.modalData?.messageId) {
        const { actorUuid, tokenUuid } = this._getTargetKeys();

        await updateAttackTargetsFlag(this.modalData.messageId, {
          actorUuid,
          tokenUuid,
          state: 'rolling',
          rolledBy: game.user.id,
          updatedAt: Date.now()
        });

        this._claimed = true;
      }

      this.modalData.defenseSent = true;
      setTimeout(() => this.render(), 0);

      const vis = getChatVisibilityOptions();

      // Shield value is ALWAYS evaluated from FormulaEvaluator using selected shield
      let shieldValue = 0;
      let shieldItemId = '';
      if (type === 'shield') {
        const shields = this.defenderActor.system?.combat?.supernaturalShields ?? [];
        const wantedId = String(combat.supernaturalShieldUsed ?? '');

        const selected =
          shields.find(
            s => String(DefenseConfigurationDialog._getDocId(s)) === wantedId
          ) ?? shields[0];

        if (selected) {
          const formula = String(selected.system?.abilityFormula ?? '').trim();
          shieldValue = DefenseConfigurationDialog._evaluateShieldFormula(
            formula,
            this.defenderActor
          );
          shieldItemId = DefenseConfigurationDialog._getDocId(selected);
        }
      }

      // Defense ability (for shield, base and final are the evaluated formula)
      const defenseAbility = AbilityData.builder()
        .naturalBase(
          type === 'block'
            ? combat.unarmed
              ? actor.system?.combat?.block?.base?.value ?? 0
              : weapon?.system?.block?.base?.value ?? 0
            : type === 'shield'
            ? shieldValue
            : actor.system?.combat?.dodge?.base?.value ?? 0
        )
        .finalBase(
          type === 'block'
            ? combat.unarmed
              ? actor.system?.combat?.block?.final?.value ?? 0
              : weapon?.system?.block?.final?.value ?? 0
            : type === 'shield'
            ? shieldValue
            : actor.system?.combat?.dodge?.final?.value ?? 0
        )
        .build();

      const hasMastery =
        type === 'shield'
          ? (defenseAbility.naturalBase ?? 0) >= 200
          : hasAbilityMastery(actor, DEFENSE_ABILITY_PATHS[type]);

      const die = hasMastery
        ? actor.system?.general?.diceSettings?.abilityMasteryDie?.value ?? '1d100'
        : actor.system?.general?.diceSettings?.abilityDie?.value ?? '1d100';

      const mod = Number(combat?.modifier ?? 0);
      const fatigueUsed = type === 'shield' ? 0 : Number(combat?.fatigueUsed ?? 0);
      const fatigueMod = fatigueUsed * 15;
      const multiPenalty = Number(combat?.multipleDefensesPenalty ?? 0);
      const baseValue = Number(defenseAbility.finalBase ?? 0);

      // Defense-type specific rules (mirrors RULES in DefenseStrategies.js):
      // supernatural shields neither apply the multiple-defenses penalty nor
      // stack into the defenses counter. Block and dodge do both.
      const isShieldDefense = type === 'shield';
      const effectiveMultiPenalty = isShieldDefense ? 0 : multiPenalty;

      const projectilePenalty = computeProjectileDefensePenalty({
        attackData,
        defenseType: type,
        hasMastery,
        isShieldWeapon: type === 'block' && !!weapon?.system?.isShield?.value
      });

      // Split each contribution into its own term so the Foundry roll tooltip
      // shows the breakdown: defense ability, situational modifier, the
      // multiple-defenses penalty, and projectile penalty as traceable parts.
      const projectileTerm = projectilePenalty ? ` - ${projectilePenalty}` : '';
      const formula = `${die} + ${baseValue} + ${mod} + (${effectiveMultiPenalty})${projectileTerm} + ${fatigueMod}`;
      const roll = new ABFFoundryRoll(formula, actor.system);
      await roll.evaluate({ async: true });

      // Speaker
      const tokenDocOrToken = defender?.token ?? null;
      const tokenForSpeaker = tokenDocOrToken?.object ?? tokenDocOrToken ?? null;
      const tokenName =
        tokenForSpeaker?.name ?? tokenForSpeaker?.document?.name ?? actor.name;
      const speaker = tokenForSpeaker
        ? { ...ChatMessage.getSpeaker({ token: tokenForSpeaker }), alias: tokenName }
        : ChatMessage.getSpeaker({ actor });

      const defenseLabel = game.i18n.localize(
        'macros.combat.dialog.defending.defend.title'
      );

      await roll.toMessage({
        speaker,
        flavor: defenseLabel,
        rollMode: vis.rollMode
      });

      // Armor
      const armorType = attackData?.armorType;
      const taFinal =
        armorType != null
          ? actor.system?.combat?.totalArmor?.at?.[armorType]?.value ?? 0
          : 0;

      const effectiveDefenseTotal = Math.max(0, Number(roll.total) || 0);

      const defenseData = ABFDefenseData.builder()
        .defenseAbility(effectiveDefenseTotal)
        .armor(taFinal)
        .inmodifiableArmor(false)
        .defenseType(type)
        .defenderId(actor.id)
        .defenderTokenId(defender?.token?.id ?? '')
        .weaponId(weapon?._id ?? weapon?.id ?? '')
        .shieldId(shieldItemId)
        .projectilePenalty(projectilePenalty)
        .build();

      const combatResult = computeCombatResult(attackData, defenseData);

      const damageFinal = Number(
        combatResult?.damageFinal ??
          combatResult?.damage?.final ??
          combatResult?.finalDamage ??
          combatResult?.damage ??
          0
      );

      const content = await (foundry.applications?.handlebars?.renderTemplate ?? renderTemplate)(Templates.Chat.CombatResult, {
        combatResult: { ...combatResult, damageFinal },
        defenderId: actor.id,
        defenderTokenId: defender?.token?.id ?? ''
      });

      await ChatMessage.create({
        content,
        speaker,
        ...vis,
        flags: {
          animabf: {
            kind: 'combatResult',
            result: { ...combatResult, damageFinal },
            defender: {
              actorId: actor.id,
              tokenId: defender?.token?.id ?? ''
            },
            damageControl: { appliedOnce: false, apps: [] }
          }
        }
      });

      await applyOnHitEffectsFromAttack({
        attackData,
        combatResult,
        defenderActor: actor
      });

      // Update same entry (uuid keys) so rolling becomes done
      this._resolved = true;
      const { actorUuid, tokenUuid } = this._getTargetKeys();

      await updateAttackTargetsFlag(this.modalData.messageId, {
        actorUuid,
        tokenUuid,
        state: 'done',
        rolledBy: game.user.id,
        defenseResult: defenseData.toJSON?.() ?? defenseData,
        updatedAt: Date.now()
      });

      // Increment the defender's defenses counter so the next defense in this
      // round gets the right multi-defense penalty. The actor method respects
      // the `keepAccumulating` flag; ABFCombat hooks reset the counter when
      // the round changes. Supernatural-shield defenses do NOT stack (mirrors
      // RULES.supernaturalShield.stackDefense in DefenseStrategies.js).
      if (!isShieldDefense && typeof actor?.accumulateDefenses === 'function') {
        actor.accumulateDefenses(!!combat?.accumulateDefenses);
      }

      if (!isShieldDefense && fatigueUsed > 0) {
        actor.applyFatigue(fatigueUsed);
      }

      DefenseConfigurationDialog._persistTab(actor, type);

      await this.close();
    } catch (err) {
      console.error(err);
      ui.notifications?.error('No se pudo enviar la defensa al chat.');
    } finally {
      this.modalData.defenseSent = false;
      if (this.rendered) setTimeout(() => this.render(), 0);
    }
  }

  async _persistDefensesCounter() {
    const actor = this.defenderActor;
    const combat = this.modalData?.defender?.combat;
    if (!actor || !combat) return;

    const accumulated = Math.max(0, Number(combat.accumulatedDefenses) || 0);
    await actor.setFlag(game.animabf.id, 'defensesCounter', {
      accumulated,
      keepAccumulating: !!combat.accumulateDefenses
    });
  }

  async _updateObject(event, formData) {
    if (event?.target?.name === 'defender.combat.accumulateDefenses') {
      formData['defender.combat.accumulateDefenses'] = event.target.checked;
    } else if (formData['defender.combat.accumulateDefenses'] !== undefined) {
      formData['defender.combat.accumulateDefenses'] =
        formData['defender.combat.accumulateDefenses'] === 'on' ||
        formData['defender.combat.accumulateDefenses'] === true;
    }

    if (formData['defender.combat.accumulatedDefenses'] !== undefined) {
      const accumulated = Math.max(
        0,
        Number(formData['defender.combat.accumulatedDefenses']) || 0
      );
      formData['defender.combat.accumulatedDefenses'] = accumulated;
      formData['defender.combat.multipleDefensesPenalty'] =
        defensesCounterCheck(accumulated);
    }

    this.modalData = foundry.utils.mergeObject(this.modalData, formData);

    await this._persistDefensesCounter();

    setTimeout(() => this.render(), 0);
  }

  async render(force, options) {
    const firstRealRender = !this.rendered;

    if (firstRealRender && this.modalData?.messageId && this.defenderActor) {
      try {
        const msg = game.messages.get(this.modalData.messageId);
        const targets = msg?.getFlag(game.animabf.id, 'targets') ?? [];

        const { actorUuid, tokenUuid } = this._getTargetKeys();

        const entry =
          targets.find(t => t.tokenUuid === tokenUuid) ??
          targets.find(t => t.actorUuid === actorUuid);

        // Store previous state for rollback ONLY if we later claim rolling
        this._initialState = entry?.state ?? null;

        // IMPORTANT:
        // Do NOT claim rolling here. Opening the dialog must not add the state chip.
        this._claimed = false;
      } catch (e) {
        console.warn('[ABF] render init failed:', e);
      }
    }

    return super.render(force, options);
  }

  async close(options) {
    if (options?.force) return super.close(options);

    if (
      this._claimed &&
      !this._resolved &&
      this.modalData?.messageId &&
      this.defenderActor
    ) {
      try {
        const msg = game.messages.get(this.modalData.messageId);
        const targets = msg?.getFlag(game.animabf.id, 'targets') ?? [];

        const { actorUuid, tokenUuid } = this._getTargetKeys();

        const entry =
          targets.find(t => t.tokenUuid === tokenUuid) ??
          targets.find(t => t.actorUuid === actorUuid);

        const current = entry?.state ?? null;

        if (current !== 'done') {
          await updateAttackTargetsFlag(this.modalData.messageId, {
            actorUuid,
            tokenUuid,
            state: this._initialState,
            updatedAt: Date.now()
          });
        }
      } catch (e) {
        console.warn('[ABF] rollback failed:', e);
      }
    }

    return super.close(options);
  }
}
