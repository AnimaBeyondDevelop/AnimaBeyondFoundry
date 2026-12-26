function finiteNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Fixed part of a psychic potential roll: the sheet potential, the power's
 * bonus and an optional situational modifier.
 *
 * @param {object} [params]
 * @param {object} [params.actor]
 * @param {object} [params.power]
 * @param {number} [params.mod]
 * @returns {{ sheetPotential: number, powerBonus: number, mod: number }}
 */
export function getPsychicPotentialModifiers({ actor, power, mod = 0 } = {}) {
  return {
    sheetPotential: finiteNumber(actor?.system?.psychic?.psychicPotential?.final?.value),
    powerBonus: finiteNumber(power?.system?.bonus?.value),
    mod: finiteNumber(mod)
  };
}

/**
 * Formula used when casting a psychic power from the sheet (chat combat).
 * Matches the sum applied in the classic combat dialogs before `1d100PsychicRoll`.
 *
 * @param {object} [params]
 * @param {object} [params.actor]
 * @param {object} [params.power]
 * @param {number} [params.mod]
 * @returns {string}
 */
export function buildPsychicPotentialFormula(params = {}) {
  const { sheetPotential, powerBonus, mod } = getPsychicPotentialModifiers(params);
  return `1d100PsychicRoll + ${sheetPotential} + ${powerBonus} + ${mod}`;
}
