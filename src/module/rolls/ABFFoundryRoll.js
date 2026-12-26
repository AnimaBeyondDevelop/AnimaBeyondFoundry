import ABFExploderRoll from './ABFExploderRoll/ABFExploderRoll';
import { ABFRoll } from './ABFRoll';
import ABFInitiativeRoll from './ABFInitiativeRoll/ABFInitiativeRoll';
import ABFControlRoll from './ABFControlRoll/ABFControlRoll';
import ABFPsychicRoll from './ABFPsychicRoll/ABFPsychicRoll';

/**
 * This class represents the entrypoint of Foundry
 * We must never add our logic here, all of it must be placed in its own class like ABFExploredRoll
 * @extends {Roll<import('../types/Actor').ABFActorDataSourceData>}
 */
export default class ABFFoundryRoll extends Roll {
  /**
   * @private
   * @readonly
   * @type {ABFRoll | undefined}
   */
  animabfRoll;

  /**
   * @param {string} rawFormula
   * @param {import('@module/types/Actor').ABFActorDataSourceData} [data]
   * @param {Partial<RollTerm.EvaluationOptions>} [options]
   */
  constructor(rawFormula, data, options) {
    // Roll.fromData does `new ABFFoundryRoll()` and assigns formula/terms after.
    let formula = rawFormula;
    if (typeof formula === 'string') {
      formula = formula.trim();

      // In FoundryVTT 0.8.8 I don't know why but the system inserts at the end a "+ "
      // so here, if we found that the end of the formula is "+ " we remove it
      if (formula.endsWith('+')) {
        formula = formula.substr(0, formula.length - 1);
      }
    }

    super(formula, data, options);

    if (data) {
      this.data = data;
    }

    const parsedFormula = this.formula ?? '';

    if (parsedFormula.includes('xa')) {
      this.animabfRoll = new ABFExploderRoll(this);
    }

    if (parsedFormula.includes('Initiative')) {
      this.animabfRoll = new ABFInitiativeRoll(this);
    }

    if (parsedFormula.includes('ControlRoll')) {
      this.animabfRoll = new ABFControlRoll(this);
    }

    if (parsedFormula.includes('PsychicRoll')) {
      this.animabfRoll = new ABFPsychicRoll(this);
    }
  }

  get firstResult() {
    return this.getResults()[0];
  }

  get lastResult() {
    return this.getResults()[this.getResults().length - 1];
  }

  get fumbled() {
    if (this.animabfRoll instanceof ABFExploderRoll)
      return this.animabfRoll?.fumbled || false;
    return false;
  }

  recalculateTotal(mod = 0) {
    this._total = this._evaluateTotal() + mod;
  }

  overrideTotal(newtotal = 0) {
    if (newtotal) {
      this._total = newtotal;
    }
  }

  /**
   * Posts the roll to chat. Psychic potential rolls keep the rounded total for
   * game logic but show the raw dice sum in the chat message.
   *
   * @param {object} [messageData]
   * @param {object} [options]
   * @returns {Promise<ChatMessage|undefined>}
   */
  async toMessage(messageData = {}, options = {}) {
    const { psychicDisplayTotal } = this;
    if (psychicDisplayTotal != null && psychicDisplayTotal !== this._total) {
      const effectiveTotal = this._total;
      this._total = psychicDisplayTotal;
      try {
        return await super.toMessage(messageData, options);
      } finally {
        this._total = effectiveTotal;
      }
    }
    return super.toMessage(messageData, options);
  }

  getResults() {
    return this.dice
      .map(d =>
        d.results.map(res => {
          const val = typeof res.result === 'number' ? res.result : 0;
          const cnt = res?.count ?? 1;
          const contributes = !(res?.discarded || res?.active === false || cnt === 0);
          return contributes ? val * cnt : 0;
        })
      )
      .flat();
  }

  // TODO Evaluate not finished this | Promise<this>
  /** @returns {Promise<Roll>} */
  async evaluate(options) {
    const { async: _async, ...safeOptions } = options ?? {};
    await super.evaluate(safeOptions);

    await this.animabfRoll?.evaluate(safeOptions);

    return this;
  }
}
