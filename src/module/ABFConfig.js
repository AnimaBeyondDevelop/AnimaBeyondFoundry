import {
  WeaponManageabilityType,
  NoneWeaponCritic,
  WeaponShotType,
  WeaponCritic,
  WeaponSizeProportion,
  WeaponSize
} from './types/combat/WeaponItemConfig';
import {
  PsychicPowerActionTypes,
  PsychicPowerDisciplines,
  PsychicPowerCombatTypes
} from './types/psychic/PsychicPowerItemConfig.js';
import { SpellGrades } from './types/mystic/SpellItemConfig';
import { EntityPowerActionTypes } from './types/mystic/EntityPowerItemConfig.js';
import {
  ResistanceTypes,
  ResistanceSelectionModes,
  ResistanceApplicationModes
} from './types/common/resistanceCheck.js';
import {
  EffectResistModes,
  EffectDifficultySources,
  EffectDurationModes,
  EffectLiberationModes,
  LIBERATION_RESIST_SAME,
  ResourceEffectKeys,
  ResourceEffectFailureModes,
  ResourceEffectTimings,
  ResourceEffectScaleModes,
  ScaledStackingModes,
  FailTierModes,
  PRIMARY_CHARACTERISTIC_KEYS
} from './types/common/effectApplicationCheck.js';
import { TICK_PHASE_DEFAULT, TickPhases } from './effects/tickPhase.js';
/** @type {Record<string, object>} */
export const ABFConfig = {};

const criticTypes = {
  [WeaponCritic.CUT]: 'anima.ui.combat.armors.at.cut.title',
  [WeaponCritic.IMPACT]: 'anima.ui.combat.armors.at.impact.title',
  [WeaponCritic.THRUST]: 'anima.ui.combat.armors.at.thrust.title',
  [WeaponCritic.HEAT]: 'anima.ui.combat.armors.at.heat.title',
  [WeaponCritic.ELECTRICITY]: 'anima.ui.combat.armors.at.electricity.title',
  [WeaponCritic.COLD]: 'anima.ui.combat.armors.at.cold.title',
  [WeaponCritic.ENERGY]: 'anima.ui.combat.armors.at.energy.title'
};

ABFConfig.ui = {};

ABFConfig.iterables = {
  resistances: {
    [ResistanceTypes.PHYSICAL]: 'anima.ui.resistances.physical',
    [ResistanceTypes.DISEASE]: 'anima.ui.resistances.disease',
    [ResistanceTypes.POISON]: 'anima.ui.resistances.poison',
    [ResistanceTypes.MAGIC]: 'anima.ui.resistances.magic',
    [ResistanceTypes.PSYCHIC]: 'anima.ui.resistances.psychic',
    [ResistanceTypes.PRESENCE]: 'anima.ui.resistances.presence'
  },
  resistanceSelectionModes: {
    [ResistanceSelectionModes.HIGHEST]:
      'anima.ui.resistanceCheck.selection.highest.title',
    [ResistanceSelectionModes.LOWEST]:
      'anima.ui.resistanceCheck.selection.lowest.title'
  },
  resistanceApplicationModes: {
    [ResistanceApplicationModes.ON_HIT]:
      'anima.ui.resistanceCheck.application.onHit.title',
    [ResistanceApplicationModes.AUTOMATIC]:
      'anima.ui.resistanceCheck.application.automatic.title'
  },
  effectResistModes: {
    [EffectResistModes.NONE]:
      'anima.ui.externalEffect.resist.mode.none.title',
    [EffectResistModes.CHARACTERISTIC]:
      'anima.ui.externalEffect.resist.mode.characteristic.title',
    [EffectResistModes.RESISTANCE]:
      'anima.ui.externalEffect.resist.mode.resistance.title'
  },
  effectDifficultySources: {
    [EffectDifficultySources.FIXED]:
      'anima.ui.externalEffect.resist.difficultySource.fixed.title',
    [EffectDifficultySources.VALUE_PLUS_DIE]:
      'anima.ui.externalEffect.resist.difficultySource.valuePlusDie.title',
    [EffectDifficultySources.ATTACKER_ROLL]:
      'anima.ui.externalEffect.resist.difficultySource.attackerRoll.title'
  },
  effectDurationModes: {
    [EffectDurationModes.FIXED]:
      'anima.ui.externalEffect.duration.mode.fixed.title',
    [EffectDurationModes.BY_FAILURE]:
      'anima.ui.externalEffect.duration.mode.byFailure.title',
    [EffectDurationModes.INDEFINITE]:
      'anima.ui.externalEffect.duration.mode.indefinite.title'
  },
  effectLiberationModes: {
    [EffectLiberationModes.NONE]: 'anima.ui.externalEffect.liberation.mode.none.title',
    [EffectLiberationModes.RESIST]: 'anima.ui.externalEffect.liberation.mode.resist.title',
    [EffectLiberationModes.MANUAL]: 'anima.ui.externalEffect.liberation.mode.manual.title'
  },
  effectLiberationResistModes: {
    [LIBERATION_RESIST_SAME]: 'anima.ui.externalEffect.resist.mode.same.title',
    [EffectResistModes.CHARACTERISTIC]:
      'anima.ui.externalEffect.resist.mode.characteristic.title',
    [EffectResistModes.RESISTANCE]:
      'anima.ui.externalEffect.resist.mode.resistance.title'
  },
  scaledModifierModes: {
    add: 'anima.ui.externalEffect.scaledModifier.mode.add',
    override: 'anima.ui.externalEffect.scaledModifier.mode.override'
  },
  scaledStackingModes: {
    [ScaledStackingModes.STACK]: 'anima.ui.externalEffect.scaledModifier.stacking.stack',
    [ScaledStackingModes.REPLACE]:
      'anima.ui.externalEffect.scaledModifier.stacking.replace',
    [ScaledStackingModes.KEEP_HIGHEST]:
      'anima.ui.externalEffect.scaledModifier.stacking.keepHighest'
  },
  failTierModes: {
    [FailTierModes.ALL]: 'anima.ui.externalEffect.embeddedEffect.failTierMode.all',
    [FailTierModes.HIGHEST]: 'anima.ui.externalEffect.embeddedEffect.failTierMode.highest'
  },
  resourceEffectKeys: {
    [ResourceEffectKeys.LIFE_POINTS]:
      'anima.ui.externalEffect.resourceEffect.resource.lifePoints',
    [ResourceEffectKeys.ZEON]:
      'anima.ui.externalEffect.resourceEffect.resource.zeon',
    [ResourceEffectKeys.FATIGUE]:
      'anima.ui.externalEffect.resourceEffect.resource.fatigue',
    [ResourceEffectKeys.KI]: 'anima.ui.externalEffect.resourceEffect.resource.ki',
    [ResourceEffectKeys.PSYCHIC_POINTS]:
      'anima.ui.externalEffect.resourceEffect.resource.psychicPoints',
    [ResourceEffectKeys.CUSTOM]:
      'anima.ui.externalEffect.resourceEffect.resource.custom'
  },
  resourceEffectFailureModes: {
    [ResourceEffectFailureModes.KEEP]:
      'anima.ui.externalEffect.resourceEffect.failureMode.keep',
    [ResourceEffectFailureModes.REROLL]:
      'anima.ui.externalEffect.resourceEffect.failureMode.reroll'
  },
  resourceEffectScaleModes: {
    [ResourceEffectScaleModes.FIXED]:
      'anima.ui.externalEffect.resourceEffect.scaleMode.fixed',
    [ResourceEffectScaleModes.BY_FAILURE]:
      'anima.ui.externalEffect.resourceEffect.scaleMode.byFailure'
  },
  effectTickPhases: {
    [TICK_PHASE_DEFAULT]: 'anima.ui.externalEffect.tickPhase.default',
    [TickPhases.ROUND_START]: 'anima.ui.externalEffect.tickPhase.roundStart',
    [TickPhases.TURN_START]: 'anima.ui.externalEffect.tickPhase.turnStart',
    [TickPhases.TURN_END]: 'anima.ui.externalEffect.tickPhase.turnEnd',
    [TickPhases.ROUND_END]: 'anima.ui.externalEffect.tickPhase.roundEnd'
  },
  worldTickPhases: {
    [TickPhases.ROUND_START]: 'anima.ui.externalEffect.tickPhase.roundStart',
    [TickPhases.TURN_START]: 'anima.ui.externalEffect.tickPhase.turnStart',
    [TickPhases.TURN_END]: 'anima.ui.externalEffect.tickPhase.turnEnd',
    [TickPhases.ROUND_END]: 'anima.ui.externalEffect.tickPhase.roundEnd'
  },
  resourceEffectTimings: {
    [ResourceEffectTimings.ONCE]:
      'anima.ui.externalEffect.resourceEffect.timing.once',
    [ResourceEffectTimings.EACH_ROUND]:
      'anima.ui.externalEffect.resourceEffect.timing.eachRound'
  },
  primaryCharacteristics: Object.fromEntries(
    PRIMARY_CHARACTERISTIC_KEYS.map(key => [
      key,
      `anima.ui.characteristics.${key}`
    ])
  ),
  combat: {
    weapon: {
      sizes: {
        [WeaponSize.SMALL]: 'anima.ui.combat.weapon.size.small.title',
        [WeaponSize.MEDIUM]: 'anima.ui.combat.weapon.size.medium.title',
        [WeaponSize.BIG]: 'anima.ui.combat.weapon.size.big.title'
      },
      sizeProportions: {
        [WeaponSizeProportion.NORMAL]:
          'anima.ui.combat.weapon.sizeProportion.normal.title',
        [WeaponSizeProportion.ENORMOUS]:
          'anima.ui.combat.weapon.sizeProportion.enormous.title',
        [WeaponSizeProportion.GIANT]: 'anima.ui.combat.weapon.sizeProportion.giant.title'
      },
      criticTypes,
      criticTypesWithNone: {
        [NoneWeaponCritic.NONE]: 'anima.ui.combat.armors.at.none.title',
        ...criticTypes
      },
      manageabilityTypes: {
        [WeaponManageabilityType.ONE_HAND]:
          'anima.ui.combat.weapon.manageabilityType.oneHand.title',
        [WeaponManageabilityType.TWO_HAND]:
          'anima.ui.combat.weapon.manageabilityType.twoHand.title',
        [WeaponManageabilityType.ONE_OR_TWO_HAND]:
          'anima.ui.combat.weapon.manageabilityType.oneOrTwoHand.title'
      },
      shotTypes: {
        [WeaponShotType.SHOT]: 'anima.ui.combat.weapon.shotType.shot.title',
        [WeaponShotType.THROW]: 'anima.ui.combat.weapon.shotType.throw.title'
      }
    }
  },
  mystic: {
    vias: {
      air: 'anima.ui.mystic.spell.via.air.title',
      blood: 'anima.ui.mystic.spell.via.blood.title',
      chaos: 'anima.ui.mystic.spell.via.chaos.title',
      creation: 'anima.ui.mystic.spell.via.creation.title',
      darkness: 'anima.ui.mystic.spell.via.darkness.title',
      death: 'anima.ui.mystic.spell.via.death.title',
      destruction: 'anima.ui.mystic.spell.via.destruction.title',
      dreams: 'anima.ui.mystic.spell.via.dreams.title',
      earth: 'anima.ui.mystic.spell.via.earth.title',
      emptiness: 'anima.ui.mystic.spell.via.emptiness.title',
      essence: 'anima.ui.mystic.spell.via.essence.title',
      fire: 'anima.ui.mystic.spell.via.fire.title',
      freeAccess: 'anima.ui.mystic.spell.via.freeAccess.title',
      illusion: 'anima.ui.mystic.spell.via.illusion.title',
      knowledge: 'anima.ui.mystic.spell.via.knowledge.title',
      light: 'anima.ui.mystic.spell.via.light.title',
      literae: 'anima.ui.mystic.spell.via.literae.title',
      musical: 'anima.ui.mystic.spell.via.musical.title',
      necromancy: 'anima.ui.mystic.spell.via.necromancy.title',
      nobility: 'anima.ui.mystic.spell.via.nobility.title',
      peace: 'anima.ui.mystic.spell.via.peace.title',
      sin: 'anima.ui.mystic.spell.via.sin.title',
      threshold: 'anima.ui.mystic.spell.via.threshold.title',
      time: 'anima.ui.mystic.spell.via.time.title',
      war: 'anima.ui.mystic.spell.via.war.title',
      water: 'anima.ui.mystic.spell.via.water.title'
    },
    actionTypes: {
      active: 'anima.ui.mystic.spell.actionType.active.title',
      passive: 'anima.ui.mystic.spell.actionType.passive.title'
    },
    combatTypes: {
      attack: 'anima.ui.mystic.spell.combatType.attack.title',
      defense: 'anima.ui.mystic.spell.combatType.defense.title',
      none: 'anima.ui.mystic.spell.combatType.none.title'
    },
    spellTypes: {
      attack: 'anima.ui.mystic.spell.spellType.attack.title',
      defense: 'anima.ui.mystic.spell.spellType.defense.title',
      animatic: 'anima.ui.mystic.spell.spellType.animatic.title',
      effect: 'anima.ui.mystic.spell.spellType.effect.title',
      automatic: 'anima.ui.mystic.spell.spellType.automatic.title',
      detection: 'anima.ui.mystic.spell.spellType.detection.title'
    },
    spellGrades: {
      [SpellGrades.BASE]: 'anima.ui.mystic.spell.grade.base.title',
      [SpellGrades.INTERMEDIATE]: 'anima.ui.mystic.spell.grade.intermediate.title',
      [SpellGrades.ADVANCED]: 'anima.ui.mystic.spell.grade.advanced.title',
      [SpellGrades.ARCANE]: 'anima.ui.mystic.spell.grade.arcane.title'
    },
    entityPowerTypes: {
      attack: 'anima.ui.mystic.entityPower.powerType.attack.title',
      defense: 'anima.ui.mystic.entityPower.powerType.defense.title',
      effect: 'anima.ui.mystic.entityPower.powerType.effect.title'
    },
    entityPowerActionTypes: {
      [EntityPowerActionTypes.ACTIVE]:
        'anima.ui.mystic.entityPower.actionType.active.title',
      [EntityPowerActionTypes.PASSIVE]:
        'anima.ui.mystic.entityPower.actionType.passive.title'
    }
  },
  psychic: {
    actionTypes: {
      [PsychicPowerActionTypes.ACTIVE]:
        'anima.ui.psychic.psychicPowers.actionType.active.title',
      [PsychicPowerActionTypes.PASSIVE]:
        'anima.ui.psychic.psychicPowers.actionType.passive.title'
    },
    combatTypes: {
      [PsychicPowerCombatTypes.ATTACK]:
        'anima.ui.psychic.psychicPowers.combatType.attack.title',
      [PsychicPowerCombatTypes.DEFENSE]:
        'anima.ui.psychic.psychicPowers.combatType.defense.title',
      [PsychicPowerCombatTypes.NONE]:
        'anima.ui.psychic.psychicPowers.combatType.none.title'
    },
    disciplines: {
      [PsychicPowerDisciplines.MATRIX_POWERS]:
        'anima.ui.psychic.psychicPowers.discipline.matrixPowers.title',
      [PsychicPowerDisciplines.TELEPATHY]:
        'anima.ui.psychic.psychicPowers.discipline.telepathy.title',
      [PsychicPowerDisciplines.TELEKINESIS]:
        'anima.ui.psychic.psychicPowers.discipline.telekenisis.title',
      [PsychicPowerDisciplines.PYROKINESIS]:
        'anima.ui.psychic.psychicPowers.discipline.pyrokinesis.title',
      [PsychicPowerDisciplines.CRYOKINESIS]:
        'anima.ui.psychic.psychicPowers.discipline.cryokinesis.title',
      [PsychicPowerDisciplines.PHYSICAL_INCREASE]:
        'anima.ui.psychic.psychicPowers.discipline.physicalIncrease.title',
      [PsychicPowerDisciplines.ENERGY]:
        'anima.ui.psychic.psychicPowers.discipline.energy.title',
      [PsychicPowerDisciplines.TELEMETRY]:
        'anima.ui.psychic.psychicPowers.discipline.telemetry.title',
      [PsychicPowerDisciplines.SENTIENT]:
        'anima.ui.psychic.psychicPowers.discipline.sentient.title',
      [PsychicPowerDisciplines.CAUSALITY]:
        'anima.ui.psychic.psychicPowers.discipline.causality.title',
      [PsychicPowerDisciplines.ELECTROMAGNETISM]:
        'anima.ui.psychic.psychicPowers.discipline.electromagnetism.title',
      [PsychicPowerDisciplines.TELEPORTATION]:
        'anima.ui.psychic.psychicPowers.discipline.teleportation.title',
      [PsychicPowerDisciplines.LIGHT]:
        'anima.ui.psychic.psychicPowers.discipline.light.title',
      [PsychicPowerDisciplines.HYPERSENSITIVITY]:
        'anima.ui.psychic.psychicPowers.discipline.hypersensitivity.title'
    }
  }
};
