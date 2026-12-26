import { Templates } from '../utils/constants.js';
import { ABFConfig } from '../ABFConfig.js';
import {
  appliedEffectDialogData,
  ensureAppliedExternalEffect
} from '../types/common/effectApplicationCheck.js';
import {
  activateAppliedExternalEffectListeners,
  readAppliedEffectFromForm
} from './utils/appliedExternalEffectUi.js';
import { attachCopyPathMenu, resolveCopyPath } from '../actor/utils/copyDataPath.js';

/**
 * Secondary editor for a single spell grade.
 * Combat-specific fields depend on the spell combatType.
 */
export class SpellGradeConfigDialog extends FormApplication {
  /**
   * @param {Item} item
   * @param {{ gradeKey: string }} options
   */
  constructor(item, { gradeKey }) {
    super({}, {});
    this.item = item;
    this.gradeKey = gradeKey;
    const grade = item?.system?.grades?.[gradeKey] ?? {};
    this.appliedEffect = ensureAppliedExternalEffect(grade.appliedEffect);
  }

  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      id: 'abf-spell-grade-config',
      classes: ['animabf-dialog', 'spell-grade-config-dialog'],
      template: Templates.Dialog.SpellGradeConfigDialog,
      width: 700,
      closeOnSubmit: true,
      submitOnChange: false,
      resizable: true
    });
  }

  get title() {
    const gradeLabel = game.i18n.localize(
      `anima.ui.mystic.spell.grade.${this.gradeKey}.title`
    );
    return `${this.item?.name ?? ''} — ${gradeLabel}`;
  }

  getData() {
    const grade = this.item?.system?.grades?.[this.gradeKey] ?? {};
    const combatType = this.item?.system?.combatType?.value ?? '';
    return {
      gradeKey: this.gradeKey,
      combatType,
      isAttack: combatType === 'attack',
      isDefense: combatType === 'defense',
      intRequired: Number(grade.intRequired?.value ?? 0) || 0,
      zeon: Number(grade.zeon?.value ?? 0) || 0,
      maintenanceCost: grade.maintenanceCost?.value ?? 0,
      description: grade.description?.value ?? '',
      area: grade.area?.value ?? 0,
      isArea: !!grade.isArea?.value,
      damage: Number(grade.damage?.value ?? 0) || 0,
      shieldPoints: Number(grade.shieldPoints?.value ?? 0) || 0,
      reducedArmor: Number(grade.reducedArmor?.value ?? 0) || 0,
      critBonus: Number(grade.critBonus?.value ?? 0) || 0,
      automaticCrit: !!grade.automaticCrit?.value,
      ...appliedEffectDialogData(this.appliedEffect, ABFConfig)
    };
  }

  activateListeners(html) {
    super.activateListeners(html);
    attachCopyPathMenu(html, {
      resolve: target => resolveCopyPath(target, { root: this.item, signal: 'class' })
    });
    html.find('input[name="isArea"]').on('change', event => {
      html.find('.area-field').toggle(!!event.currentTarget.checked);
    });

    activateAppliedExternalEffectListeners(html, this, {
      onAppliedEffectChanged: () => this.render(false)
    });
  }

  async _updateObject(_event, formData) {
    const prefix = `system.grades.${this.gradeKey}`;
    const combatType = this.item?.system?.combatType?.value ?? '';
    const isArea = formData.isArea === 'on' || formData.isArea === true;
    const appliedEffect = readAppliedEffectFromForm(formData, this, {
      scalable: false
    });
    this.appliedEffect = appliedEffect;

    const update = {
      [`${prefix}.intRequired.value`]: Number(formData.intRequired ?? 0) || 0,
      [`${prefix}.zeon.value`]: Number(formData.zeon ?? 0) || 0,
      [`${prefix}.maintenanceCost.value`]: formData.maintenanceCost ?? 0,
      [`${prefix}.description.value`]: String(formData.description ?? ''),
      [`${prefix}.isArea.value`]: isArea,
      [`${prefix}.area.value`]: formData.area ?? 0,
      [`${prefix}.appliedEffect`]: appliedEffect
    };

    if (combatType === 'attack') {
      update[`${prefix}.damage.value`] = Number(formData.damage ?? 0) || 0;
      update[`${prefix}.reducedArmor.value`] = Number(formData.reducedArmor ?? 0) || 0;
      update[`${prefix}.critBonus.value`] = Number(formData.critBonus ?? 0) || 0;
      update[`${prefix}.automaticCrit.value`] =
        formData.automaticCrit === 'on' || formData.automaticCrit === true;
    } else if (combatType === 'defense') {
      update[`${prefix}.shieldPoints.value`] = Number(formData.shieldPoints ?? 0) || 0;
    }

    await this.item.update(update);
  }
}
