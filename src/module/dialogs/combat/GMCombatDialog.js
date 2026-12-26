import { Templates } from '../../utils/constants';
import { calculateCombatResult } from '../../combat/utils/calculateCombatResult';
import { ABFSettingsKeys } from '../../../utils/registerSettings';
import { executeMacro } from '../../utils/functions/executeMacro';
import ABFFoundryRoll from '../../rolls/ABFFoundryRoll.js';
import { ABFSupernaturalShieldData } from '../../combat/ABFSupernaturalShieldData';
import { shieldValueCheck } from '../../combat/utils/shieldValueCheck.js';
import {
  EffectApplicationModes,
  appliedEffectFromResistanceCheck
} from '../../types/common/effectApplicationCheck.js';
import { requestExternalEffectApplication } from '../../effects/requestExternalEffectApplication.js';
import {
  isOpposedCharacteristicRoll,
  postExternalEffectResistMessages,
  resolveExternalEffectResist,
  askResistModifier
} from '../../effects/applyExternalEffect.js';
import { askAttackerResistModifier } from '../../effects/askAttackerResistModifier.js';
import { hasAppliedEffectContent } from '../../effects/buildAttackEffectPayload.js';

const DEFAULT_SUPERNATURAL_SHIELD_STATE = {
  dobleDamage: false,
  immuneToDamage: false
};

const normalizeDefenderState = defender => ({
  ...defender,
  supernaturalShield: {
    ...DEFAULT_SUPERNATURAL_SHIELD_STATE,
    ...(defender?.supernaturalShield ?? {})
  }
});

const getInitialData = (attacker, defender, options = {}) => {
  const attackerActor = attacker.actor;
  const defenderActor = defender.actor;

  return {
    ui: {
      isCounter: options.isCounter ?? false,
      resistanceRoll: false
    },
    attacker: {
      token: attacker,
      actor: attackerActor,
      customModifier: 0,
      counterAttackBonus: options.counterAttackBonus,
      isReady: false
    },
    defender: normalizeDefenderState({
      token: defender,
      actor: defenderActor,
      customModifier: 0,
      isReady: false
    })
  };
};

export class GMCombatDialog extends FormApplication {
  constructor(attacker, defender, hooks, options = {}) {
    super(getInitialData(attacker, defender, options));

    this.modalData = getInitialData(attacker, defender, options);

    this.hooks = hooks;

    this.render(true);
  }

  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ['animabf-dialog gm-combat-dialog'],
      submitOnChange: true,
      closeOnSubmit: false,
      height: 600,
      width: 700,
      template: 'systems/animabf/templates/dialog/combat/gm-combat-dialog.hbs',
      title: 'GM Combat'
    });
  }

  get attackerActor() {
    return this.modalData.attacker.token.actor;
  }

  get defenderActor() {
    return this.modalData.defender.token.actor;
  }

  get attackerToken() {
    return this.modalData.attacker.token;
  }

  get defenderToken() {
    return this.modalData.defender.token;
  }

  get isDamagingCombat() {
    const { attacker } = this.modalData;

    const isPhysicalDamagingCombat =
      attacker.result?.type === 'combat' && attacker.result.values.damage !== 0;

    const isMysticDamagingCombat =
      attacker.result?.type === 'mystic' && attacker.result.values.damage !== 0;

    const isPsychicDamagingCombat =
      attacker.result?.type === 'psychic' && attacker.result.values.damage !== 0;

    return isPhysicalDamagingCombat || isMysticDamagingCombat || isPsychicDamagingCombat;
  }

  get canApplyDamage() {
    const { calculations } = this.modalData;

    if (!calculations) return false;
    if (calculations.canCounter) return false;

    const attackOverpassDefense = calculations.difference > 0;

    const hasDamage = calculations.damage !== undefined && calculations?.damage > 0;

    return this.isDamagingCombat && attackOverpassDefense && hasDamage;
  }

  async close(options = { executeHook: true }) {
    if (options?.executeHook) {
      await this.hooks.onClose();
    }

    return super.close();
  }

  activateListeners(html) {
    super.activateListeners(html);

    html.find('.cancel-button').click(async () => {
      this.close();
    });

    html.find('.make-counter').click(async () => {
      this.applyValuesIfBeAble();
      if (this.modalData.calculations?.canCounter) {
        this.hooks.onCounterAttack(this.modalData.calculations.counterAttackBonus);
      }
    });

    html.find('.apply-values').click(async () => {
      this.applyValuesIfBeAble();
      this.close();
    });

    html.find('.roll-resistance').click(async () => {
      const resistanceEffect =
        this.modalData.attacker.result.values?.resistanceEffect ?? {};
      const appliedEffect = resistanceEffect.appliedEffect;

      if (appliedEffect && hasAppliedEffectContent(appliedEffect)) {
        await this._applyOnHitExternalEffect(appliedEffect);
        this.applyValuesIfBeAble(0);
        this.close();
        return;
      }

      // Resist-only definition (no effect payload): roll the resist and, when it fails,
      // apply the attack's damage. Legacy `resistanceEffect` data is converted on the fly.
      const definition =
        appliedEffect ??
        appliedEffectFromResistanceCheck({
          value: resistanceEffect.value,
          type: resistanceEffect.type,
          types: resistanceEffect.types,
          selection: resistanceEffect.selection,
          application: resistanceEffect.application,
          allowComposure: resistanceEffect.allowComposure
        });

      const resistName = game.i18n.format(
        'macros.combat.dialog.physicalDefense.resist.name',
        { target: this.modalData.attacker.token.name }
      );
      const damagePercentage = this._combatDamagePercentage();
      let attackerModifier = 0;
      if (isOpposedCharacteristicRoll(definition?.resist)) {
        attackerModifier = await askAttackerResistModifier({
          attackerActor: this.attackerActor,
          effectName: resistName
        });
      }
      const modifier = await askResistModifier(resistName);
      const result = await resolveExternalEffectResist({
        definition,
        defender: this.defenderActor,
        attacker: this.attackerActor,
        margin: this.modalData.calculations?.difference ?? 0,
        damagePercentage,
        modifier,
        attackerModifier
      });
      await postExternalEffectResistMessages(result, {
        actor: this.defenderActor,
        name: resistName,
        speaker: ChatMessage.getSpeaker({ token: this.modalData.defender.token })
      });
      const resistanceTotal = result.defenderTotal - result.difficulty;
      if (!result.resisted && this.modalData.attacker.result.values.damage > 0) {
        this.defenderActor.applyDamage(this.modalData.attacker.result.values.damage);
      }
      this.applyValuesIfBeAble(resistanceTotal);
      this.close();
    });
    html.find('.show-results').click(async () => {
      const data = {
        attacker: {
          name: this.attackerToken.name,
          img: this.attackerToken.texture.src
        },
        defender: {
          name: this.defenderToken.name,
          img: this.defenderToken.texture.src
        },
        result: this.modalData.calculations?.difference,
        canCounter: this.modalData.calculations?.canCounter
      };

      if (this.modalData.calculations?.canCounter) {
        data.bonus = this.modalData.calculations.counterAttackBonus;
      } else {
        data.damage = this.modalData.calculations?.damage;
      }

      await (foundry.applications?.handlebars?.renderTemplate ?? renderTemplate)(Templates.Chat.AutoCombatResult, data).then(content => {
        ChatMessage.create({
          content
        });
      });
    });
  }

  updateAttackerData(result) {
    const { attacker } = this.modalData;
    result.values.initialTotal ||= result.values.total;
    result.values.total = Math.max(0, result.values.total);
    attacker.result = result;

    if (result.type === 'combat') {
      const { weapons } = this.attackerActor.system.combat;
      attacker.result.weapon = weapons.find(wep => wep._id === result.values.weaponUsed);
    }

    if (result.type === 'mystic') {
      const { spells } = this.attackerActor.system.mystic;
      attacker.result.spell = spells.find(w => w._id === result.values.spellUsed);
    }

    if (result.type === 'psychic') {
      const { psychicPowers } = this.attackerActor.system.psychic;
      attacker.result.power = psychicPowers.find(w => w._id === result.values.powerUsed);
    }

    setTimeout(() => this.render(), 0);
  }

  updateDefenderData(result) {
    const { defender } = this.modalData;
    result.values.initialTotal ||= result.values.total;
    result.values.total = Math.max(0, result.values.total);
    defender.result = result;

    if (result.type === 'mystic') {
      const { spells } = this.defenderActor.system.mystic;

      defender.result.spell = spells.find(w => w._id === result.values.spellUsed);
    }

    if (result.type === 'psychic') {
      const { psychicPowers } = this.defenderActor.system.psychic;

      defender.result.power = psychicPowers.find(w => w._id === result.values.powerUsed);
    }

    setTimeout(() => this.render(), 0);
  }

  /**
   * Prepara el diálogo para un contraataque: intercambia atacante y defensor,
   * resetea los datos de resultado y mantiene el diálogo abierto.
   * @param {number} counterAttackBonus - Bonificación del contraataque
   */
  prepareForCounterAttack(counterAttackBonus) {
    // Intercambia los roles: el defensor se convierte en atacante
    const previousAttacker = this.modalData.attacker;
    const previousDefender = this.modalData.defender;

    this.modalData.attacker = {
      ...previousDefender,
      customModifier: 0,
      counterAttackBonus,
      isReady: false,
      result: undefined
    };
    this.modalData.defender = normalizeDefenderState({
      ...previousAttacker,
      customModifier: 0,
      isReady: false,
      result: undefined,
      supernaturalShield: DEFAULT_SUPERNATURAL_SHIELD_STATE
    });

    // Resetea estado transitorio del ciclo previo
    this.modalData.calculations = undefined;
    this.modalData.ui.resistanceRoll = false;

    // Actualiza el flag de isCounter si es necesario
    // (después del primer contraataque, todos son "contadores")
    if (!this.modalData.ui.isCounter) {
      this.modalData.ui.isCounter = true;
    }

    // Renderiza el diálogo actualizado
    setTimeout(() => this.render(), 0);
  }

  getData() {
    const { attacker, defender } = this.modalData;

    attacker.isReady = !!attacker.result;

    defender.isReady = !!defender.result;

    if (attacker.result && defender.result) {
      const { attackerCombatMod } = attacker.result.values;
      const { defenderCombatMod } = defender.result.values;

      let attackerModifier = 0;
      for (const key in attackerCombatMod) {
        if (attackerCombatMod[key]?.apply) {
          attackerModifier += attackerCombatMod[key]?.value ?? 0;
        }
      }
      attacker.result.values.total =
        attacker.result.values.initialTotal -
        attacker.result.values.modifier +
        attackerModifier;
      attacker.result.values.total = Math.max(0, attacker.result.values.total);

      let defenderModifier = 0;
      for (const key in defenderCombatMod) {
        if (defenderCombatMod[key]?.apply) {
          defenderModifier += defenderCombatMod[key]?.value ?? 0;
        }
      }
      defender.result.values.total =
        defender.result.values.initialTotal -
        defender.result.values.modifier +
        defenderModifier;
      defender.result.values.total = Math.max(0, defender.result.values.total);

      const attackerTotal = Math.max(
        0,
        attacker.result.values.total + attacker.customModifier
      );
      const defenderTotal = Math.max(
        0,
        defender.result.values.total + defender.customModifier
      );

      const winner = attackerTotal > defenderTotal ? attacker.token : defender.token;

      const atResistance = defender.result.values?.at * 10 + 20;

      if (this.isDamagingCombat) {
        const reducedArmor = attacker.result.values?.reducedArmorFinal ?? 0;
        const finalAt = Math.max(defender.result.values.at - reducedArmor, 0);
        const finalBaseDamage =
          (attacker.result.values.damage ?? 0) -
          (this.defenderActor.system.combat.damageReduction.final.value ?? 0);

        const combatResult = calculateCombatResult(
          attackerTotal,
          defenderTotal,
          finalAt,
          finalBaseDamage,
          defender.result.type === 'resistance' ? defender.result.values.surprised : false
        );
        const { distance, projectile } = attacker.result.values;
        if (
          combatResult.canCounterAttack &&
          (!projectile.value ||
            distance.check ||
            (distance.enable && distance.value <= 1))
        ) {
          this.modalData.calculations = {
            difference: attackerTotal - defenderTotal,
            atResistance,
            canCounter: true,
            winner,
            counterAttackBonus: combatResult.counterAttackBonus
          };
        } else {
          const damage = combatResult.damage;
          const lifePoints =
            this.defenderActor.system.characteristics.secondaries.lifePoints.value;
          const automaticCrit = !!attacker.result.values?.automaticCrit;
          const isCritical =
            automaticCrit || (lifePoints > 0 && (damage / lifePoints) * 100 >= 50);
          const critDamageBonus = Number(attacker.result.values?.critDamageBonus ?? 0);
          const critBonus = Number(attacker.result.values?.critBonus ?? 0);
          const baseCriticalValue = isCritical ? damage + critBonus + critDamageBonus : 0;

          this.modalData.calculations = {
            difference: attackerTotal - defenderTotal,
            atResistance,
            canCounter: false,
            winner,
            damage,
            finalArmor: finalAt,
            reducedArmor,
            isCritical,
            baseCriticalValue
          };
        }
      } else {
        this.modalData.calculations = {
          difference: attackerTotal - defenderTotal,
          atResistance,
          canCounter: false,
          winner
        };
      }

      const minimumDamage10 = this.modalData.calculations.difference - atResistance >= 10;
      if (winner === attacker.token) {
        if (minimumDamage10) {
          const resistanceEffect = attacker.result.values?.resistanceEffect;
          const alreadyApplied =
            resistanceEffect?.appliedEffect &&
            resistanceEffect.application === EffectApplicationModes.AUTOMATIC;
          if (resistanceEffect?.check && !alreadyApplied) {
            this.modalData.ui.resistanceRoll = true;
          }
        }
      }
      if (winner === defender.token || !minimumDamage10) {
        this.modalData.ui.resistanceRoll = false;
      }
    }

    return this.modalData;
  }

  async _updateObject(event, formData) {
    this.modalData = foundry.utils.mergeObject(this.modalData, formData);

    setTimeout(() => this.render(), 0);
  }
  async applyValuesIfBeAble(resistanceRoll) {
    // Si no hay cálculos (ej: en un contraataque que acaba de resetear), no aplicar valores
    if (!this.modalData.calculations) {
      return;
    }

    if (this.modalData.attacker.result?.type === 'combat') {
      this.attackerActor.applyFatigue(this.modalData.attacker.result.values.fatigueUsed);
    }

    if (this.modalData.defender.result?.type === 'combat') {
      this.defenderActor.applyFatigue(this.modalData.defender.result.values.fatigueUsed);
    }

    this.mysticCastEvaluateIfAble();
    this.accumulateDefensesIfAble();
    const supShieldId = await this.newSupernaturalShieldIfBeAble();

    if (this.canApplyDamage) {
      this.defenderActor.applyDamage(this.modalData.calculations.damage);
    } else {
      this.applyDamageSupernaturalShieldIfBeAble(supShieldId);
    }

    this.executeCombatMacro(resistanceRoll);

    const resistanceEffect = this.modalData.attacker.result?.values?.resistanceEffect;
    const calc = this.modalData.calculations;
    const atResistance = calc?.atResistance ?? 0;
    const minimumDamage10 = (calc?.difference ?? 0) - atResistance >= 10;
    if (
      resistanceEffect?.applyWithoutResist &&
      calc?.winner === this.modalData.attacker.token &&
      minimumDamage10 &&
      resistanceEffect.appliedEffect
    ) {
      await this._applyOnHitExternalEffect(resistanceEffect.appliedEffect);
    }
  }

  /**
   * Damage % equivalent used by the chat combat result (`difference - AT resistance`).
   * @returns {number}
   */
  _combatDamagePercentage() {
    const calc = this.modalData.calculations;
    if (!calc) return 0;
    const difference = Number(calc.difference) || 0;
    const atResistance = Number(calc.atResistance) || 0;
    return Math.max(0, difference - atResistance);
  }

  /**
   * Apply an `onHit` external effect to the defender (accept / resist flow runs on the
   * defender's owner). `automatic` effects were already applied when the attack was cast,
   * so they are skipped here to avoid applying twice.
   * @param {object} appliedEffect
   */
  async _applyOnHitExternalEffect(appliedEffect) {
    if (appliedEffect?.application === EffectApplicationModes.AUTOMATIC) return;

    const values = this.modalData.attacker.result?.values ?? {};
    const attackerResult = this.modalData.attacker.result ?? {};
    await requestExternalEffectApplication({
      definition: appliedEffect,
      targets: [this.defenderActor],
      attackerActor: this.attackerActor,
      margin: this.modalData.calculations?.difference ?? 0,
      damagePercentage: this._combatDamagePercentage(),
      effectName:
        values.spellName ||
        values.powerName ||
        attackerResult.weaponName ||
        values.weaponName ||
        this.modalData.attacker.token?.name,
      sourceUuid: values.effectSourceUuid || undefined
    });
  }

  mysticCastEvaluateIfAble() {
    if (this.modalData.attacker.result?.type === 'mystic') {
      const { spellCasting, spellName, spellGrade } =
        this.modalData.attacker.result.values;
      this.attackerActor.mysticCast(spellCasting, spellName, spellGrade);
    }

    if (this.modalData.defender.result?.type === 'mystic') {
      const { spellCasting, spellName, spellGrade, supShield } =
        this.modalData.defender.result.values;
      if (supShield.create) {
        this.defenderActor.mysticCast(spellCasting, spellName, spellGrade);
      }
    }
  }

  accumulateDefensesIfAble() {
    if (this.modalData.defender.result?.type === 'combat') {
      this.defenderActor.accumulateDefenses(
        this.modalData.defender.result.values?.accumulateDefenses
      );
    }
  }

  async newSupernaturalShieldIfBeAble() {
    const result = this.modalData.defender.result;
    const supShield = result?.values?.supShield ?? { create: false };

    if ((result?.type === 'mystic' || result?.type === 'psychic') && supShield.create) {
      let shieldPoints = 0;

      if (result.type === 'mystic') {
        const grade = result.values?.spellGrade;
        const desc = result.spell?.system?.grades?.[grade]?.description?.value ?? '';
        // shieldValueCheck expects a string
        shieldPoints = shieldValueCheck(desc);
      } else {
        const potential = result.values?.psychicPotential ?? 0;
        const eff = result.power?.system?.effects?.[potential]?.value ?? '';
        shieldPoints = shieldValueCheck(eff);
      }

      const abilityFormula =
        result.type === 'psychic'
          ? '@psychic.psychicProjection.imbalance.defensive.final.value'
          : '@mystic.magicProjection.imbalance.defensive.final.value';

      const shieldData = ABFSupernaturalShieldData.builder()
        .name(result.type === 'psychic' ? result?.power?.name : result?.spell?.name)
        .shieldPoints(shieldPoints)
        .abilityFormula(abilityFormula)
        .flags({
          animabf: {
            supernaturalShield: { type: result.type } // 'mystic' | 'psychic'
          }
        })
        .build();

      return await this.defenderActor.newSupernaturalShield(shieldData);
    }

    return undefined;
  }

  applyDamageSupernaturalShieldIfBeAble(supShieldId) {
    // Protección: si no hay cálculos o datos necesarios, no continuar
    if (!this.modalData.calculations || !this.modalData.defender.result) {
      return;
    }

    const { dobleDamage, immuneToDamage } =
      this.modalData.defender.supernaturalShield ?? DEFAULT_SUPERNATURAL_SHIELD_STATE;
    const defenderIsWinner =
      this.modalData.calculations.winner === this.modalData.defender.token;
    const damage = this.modalData.attacker.result?.values.damage;
    if (
      defenderIsWinner &&
      (this.modalData.defender.result?.type === 'mystic' ||
        this.modalData.defender.result?.type === 'psychic') &&
      !immuneToDamage
    ) {
      const { supShield } = this.modalData.defender.result?.values;
      const newCombatResult = {
        attack: 0,
        at: 0,
        halvedAbsorption: false
      };

      if (this.isDamagingCombat) {
        const { attacker, defender } = this.modalData;
        const reducedArmor = attacker.result.values?.reducedArmorFinal ?? 0;

        newCombatResult.attack = Math.max(
          attacker.result.values.total + this.modalData.attacker.customModifier,
          0
        );
        newCombatResult.at = Math.max(defender.result.values.at - reducedArmor, 0);
        newCombatResult.halvedAbsorption =
          defender.result.type === 'resistance'
            ? defender.result.values.surprised
            : false;
      }

      if (supShieldId) {
        supShield.id = supShieldId;
      }
      const shieldId = supShieldId ?? supShield?.id;
      if (!shieldId) return;

      this.defenderActor.applyDamageSupernaturalShield(
        shieldId,
        damage,
        dobleDamage,
        newCombatResult
      );
    }
  }

  executeCombatMacro(resistanceRoll) {
    // Protección: no ejecutar macro si no hay cálculos (contraataque recién iniciado)
    if (!this.modalData.calculations) {
      return;
    }

    const missedAttackValue = game.settings.get(
      game.animabf.id,
      ABFSettingsKeys.MACRO_MISS_ATTACK_VALUE
    );
    const macroPrefixAttack = game.settings.get(
      game.animabf.id,
      ABFSettingsKeys.MACRO_PREFIX_ATTACK
    );
    const { attacker, defender, calculations } = this.modalData;
    const winner = calculations.winner === this.defenderToken ? 'defender' : 'attacker';
    let macroName;
    let args = {
      attacker: this.attackerToken,
      spellGrade: attacker.result.values.spellGrade,
      psychicPotential: attacker.result.values?.psychicPotential,
      projectile: attacker.result.values?.projectile,
      defenders: [
        {
          defender: this.defenderToken,
          winner,
          defenseType:
            defender.result.type === 'combat'
              ? defender.result.values.type
              : defender.result.type,
          totalAttack: attacker.result.values.total,
          appliedDamage: calculations.damage,
          damageType: attacker.result.values?.critic,
          bloodColor: 'red',
          missedAttack: false,
          resistanceRoll,
          defenderPsychicFatigue: defender.result.values?.psychicFatigue,
          criticImpact: 0
        }
      ]
    };
    if (args.defenders[0].totalAttack < missedAttackValue && winner === 'defener') {
      args.defenders[0].missedAttack = true;
    }

    if (attacker.result?.type === 'combat') {
      const weaponName =
        attacker.result.values?.weaponName || attacker.result.weapon?.name || 'Unarmed';
      const { name } = { name: weaponName };
      macroName = macroPrefixAttack + name;
    } else if (attacker.result?.type === 'mystic') {
      macroName = attacker.result.values.spellName;
    } else if (attacker.result?.type === 'psychic') {
      macroName = attacker.result.values.powerName;
    }

    if (attacker.result?.values.macro) {
      macroName = attacker.result?.values.macro;
    }

    executeMacro(macroName, args);
  }
}
