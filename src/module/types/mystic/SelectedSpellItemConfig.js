import { ABFItems } from '../../items/ABFItems';
import { SpellGrades } from './SpellItemConfig';
import { openComplexInputDialog } from '../../utils/dialogs/openComplexInputDialog';
import { ABFItemConfigFactory } from '../ABFItemConfig';
import { ABFDialogs } from '../../dialogs/ABFDialogs';
import { getUpdateObjectFromPath } from '../../actor/utils/prepareItems/util/getUpdateObjectFromPath';
import { getFieldValueFromPath } from '../../actor/utils/prepareItems/util/getFieldValueFromPath';

const FIELD_PATH = ['mystic', 'selectedSpells'];

/** @type {import("../Items").SelectedSpellItemConfig} */
export const SelectedSpellItemConfig = ABFItemConfigFactory({
  type: ABFItems.SELECTED_SPELL,
  isInternal: true,
  fieldPath: FIELD_PATH,
  selectors: {
    addItemButtonSelector: 'add-selected-spell',
    containerSelector: '#selected-spells-context-menu-container',
    rowSelector: '.selected-spell-row'
  },
  onCreate: async actor => {
    const results = await openComplexInputDialog(actor, 'newSelectedSpell');
    const spellID = results['new.selectedSpell.id'];
    const spellGrade = results['new.selectedSpell.grade'];

    const spell = actor.system.mystic.spells.find(i => i._id == spellID);
    if (!spell) {
      return;
    }
    const name = spell.name;
    const maintenanceCost = spell.system.grades[spellGrade].maintenanceCost.value;
    // Kept so that, when the spell stops being maintained, the effects it created can be found.
    const spellUuid = spell.uuid ?? actor.items.get(spellID)?.uuid ?? '';

    await actor.createInnerItem({
      name,
      type: ABFItems.SELECTED_SPELL,
      system: {
        grade: { value: spellGrade },
        cost: { value: maintenanceCost },
        spellUuid: { value: spellUuid }
      }
    });
  },
  onDelete: async (actor, target) => {
    const el = target instanceof HTMLElement ? target : target?.[0];
    const id = el?.closest?.('[data-item-id]')?.dataset?.itemId ?? el?.dataset?.itemId;

    if (!id) {
      throw new Error('Data id missing. Are you sure to set data-item-id to rows?');
    }

    const items = getFieldValueFromPath(actor.system, FIELD_PATH) ?? [];
    const selected = items.find(item => item._id === id);
    if (!selected) return;

    const choice = await ABFDialogs.confirm(
      game.i18n.localize('dialogs.items.delete.title'),
      game.i18n.localize('dialogs.items.delete.body')
    );
    if (choice !== 'confirm') return;

    await actor.update({
      system: getUpdateObjectFromPath(
        items.filter(item => item._id !== id),
        FIELD_PATH
      )
    });

    const { offerRemoveSpellEffects } = await import('../../effects/removeSpellEffects.js');
    await offerRemoveSpellEffects(actor, selected);
  }
});
