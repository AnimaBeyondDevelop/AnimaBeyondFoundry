import { openModDialog } from '../utils/dialogs/openSimpleInputDialog';

export default class ABFCombat extends Combat {
  /**
   *  @param {import('../../types/foundry-vtt-types/src/foundry/common/data/data.mjs/combatData').CombatDataConstructorData} data
   *  @param {Context<null>} [context]
   */
  constructor(data, context) {
    super(data, context);
    this.updateSource({ 'flags.world.newRound': true });
  }

  async startCombat() {
    const combatants = this.combatants.map(c => c.token);
    for (let token of combatants) {
      token?.actor?.resetDefensesCounter();
    }
    return super.startCombat();
  }

  async nextTurn() {
    if (this.getFlag('world', 'newRound')) {
      this.setFlag('world', 'newRound', false);
    }
    return super.nextTurn();
  }

  async nextRound() {
    // Reset initiative for everyone when going to the next round
    await this.resetAll();
    this.setFlag('world', 'newRound', true);

    const combatants = this.combatants.map(c => c.token);
    for (let token of combatants) {
      token?.actor?.resetDefensesCounter();
      token?.actor?.consumeMaintainedZeon();
      token?.actor?.psychicShieldsMaintenance();
    }

    return super.nextRound();
  }

  async previousRound() {
    // Reset initiative for everyone when going to the next round
    await this.resetAll();

    const combatants = this.combatants.map(c => c.token);
    for (let token of combatants) {
      token?.actor?.consumeMaintainedZeon(true);
      token?.actor?.psychicShieldsMaintenance(true);
    }

    return super.previousRound();
  }

  // Combat events (Foundry v13, run only on the active GM). External effects repeat their
  // periodic parts (resource ticks, recovery, liberation, expiry) at the phase they are
  // configured for.
  async _onStartRound(context) {
    await super._onStartRound?.(context);
    await this._runExternalEffectPhase('roundStart', context);
  }

  async _onEndRound(context) {
    await super._onEndRound?.(context);
    await this._runExternalEffectPhase('roundEnd', context);
  }

  async _onStartTurn(combatant, context) {
    await super._onStartTurn?.(combatant, context);
    await this._runExternalEffectPhase('turnStart', context, combatant);
  }

  async _onEndTurn(combatant, context) {
    await super._onEndTurn?.(combatant, context);
    await this._runExternalEffectPhase('turnEnd', context, combatant);
  }

  async _runExternalEffectPhase(phase, context, combatant) {
    try {
      const { handleCombatPhase } = await import('../effects/externalEffectLifecycle.js');
      await handleCombatPhase(this, phase, {
        round: context?.round ?? this.round,
        combatant
      });
    } catch (err) {
      console.error('[animabf] external effect combat phase failed', err);
    }
  }

  prepareDerivedData() {
    super.prepareDerivedData();

    this.combatants.forEach(combatant => {
      combatant.actor?.prepareDerivedData();
    });
  }

  /**
   * Modify rollInitiative so that it asks for modifiers
   * @param {string[] | string} ids
   * @param {{updateTurn?: boolean, messageOptions?: any}} [options]
   */
  async rollInitiative(ids, { updateTurn = false, messageOptions } = {}) {
    const mod = await openModDialog();

    if (typeof ids === 'string') {
      ids = [ids];
    }
    for (const id of ids) {
      const combatant = this.combatants.get(id);

      const baseInit =
        combatant.actor.system.characteristics.secondaries.initiative.final.value || 0;
      const formula = `${combatant._getInitiativeFormula()} + ${baseInit} + ${mod}`;
      await super.rollInitiative(id, { formula, updateTurn, messageOptions });
    }

    if (this.getFlag('world', 'newRound')) {
      await this.update({ turn: 0 }); // Updates active turn such that it is the one with higher innitiative.
    }

    return this;
  }

  /**
   * @protected @override
   * @param {Combatant} combatantA
   * @param {Combatant} combatantB
   */
  _sortCombatants(combatantA, combatantB) {
    let initiativeA = combatantA.initiative || -9999;
    let initiativeB = combatantB.initiative || -9999;
    if (
      initiativeA <
      (combatantA?.actor?.system.characteristics.secondaries.initiative.final.value || 0)
    )
      initiativeA -= 2000;
    if (
      initiativeB <
      (combatantB?.actor?.system.characteristics.secondaries.initiative.final.value || 0)
    )
      initiativeB -= 2000;
    return initiativeB - initiativeA;
  }
}
