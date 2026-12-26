// @vitest-environment jsdom
import fs from 'node:fs';
import Handlebars from 'handlebars';
import $ from 'jquery';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../actor/utils/childAppStacking.js', () => ({
  renderChildAppAboveParent: vi.fn()
}));
vi.mock('../../items/ABFItems.js', () => ({ ABFItems: { EFFECT: 'effect' } }));

import {
  appliedEffectDialogData,
  appliedEffectFromFormData,
  ensureAppliedExternalEffect
} from '../../types/common/effectApplicationCheck.js';
import { activateAppliedExternalEffectListeners } from './appliedExternalEffectUi.js';

const TEMPLATE = fs.readFileSync(
  'src/templates/dialog/parts/applied-external-effect-fields.hbs',
  'utf8'
);

function renderDialog(applied, scalable) {
  Handlebars.registerHelper('localize', key => key);
  Handlebars.registerHelper('is', (_op, a, b) => a === b);
  Handlebars.registerHelper('checked', value => (value ? 'checked' : ''));
  const data = appliedEffectDialogData(applied, undefined, { scalable });
  data.effectResistModes = { none: 'none', characteristic: 'c', resistance: 'r' };
  document.body.innerHTML = `<form>${Handlebars.compile(TEMPLATE)(data)}</form>`;
  return document.querySelector('form');
}

describe('applied effect dialog form submit', () => {
  beforeEach(() => {
    globalThis.FormDataExtended = class {
      constructor(form) {
        this.object = {};
        for (const element of form.elements) {
          const { name } = element;
          if (!name || name in this.object || element.tagName === 'BUTTON') continue;
          if (element.disabled) continue;
          const field = form.elements[name];
          const read = f => (f.type === 'checkbox' ? f.checked : f.value);
          this.object[name] =
            typeof field.length === 'number' && !field.tagName
              ? Array.from(field).map(read)
              : read(field);
        }
      }
    };
  });

  afterEach(() => {
    delete globalThis.FormDataExtended;
  });

  it.each([
    ['resistance', '.resistance-difficulty-input', true],
    ['resistance', '.resistance-difficulty-input', false],
    ['characteristic', '.characteristic-difficulty-input', true],
    ['characteristic', '.characteristic-difficulty-input', false]
  ])('submits the %s difficulty typed in %s (scalable=%s)', (mode, selector, scalable) => {
    const applied = ensureAppliedExternalEffect(
      { resist: { mode, types: ['magic'], defenderCharacteristics: ['str'] } },
      { scalable }
    );
    const form = renderDialog(applied, scalable);
    const host = { appliedEffect: applied };
    activateAppliedExternalEffectListeners($(form), host, { scalable });

    form.querySelector(selector).value = '80';
    const { object } = new globalThis.FormDataExtended(form);
    const next = appliedEffectFromFormData(object, { base: applied, scalable });

    expect(next.resist.difficultyValue).toBe(80);
  });
});

describe('applied effect dialog form state', () => {
  beforeEach(() => {
    // Mirrors Foundry v13 FormDataExtended: disabled elements are skipped, but the value
    // is read from `form.elements[name]`, which is a RadioNodeList (-> array) when
    // several elements share the name, disabled or not.
    globalThis.FormDataExtended = class {
      constructor(form) {
        this.object = {};
        for (const element of form.elements) {
          const { name } = element;
          if (!name || name in this.object || element.tagName === 'BUTTON') continue;
          if (element.disabled) continue;
          const field = form.elements[name];
          const read = f => (f.type === 'checkbox' ? f.checked : f.value);
          this.object[name] =
            typeof field.length === 'number' && !field.tagName
              ? Array.from(field).map(read)
              : read(field);
        }
      }
    };
  });

  afterEach(() => {
    delete globalThis.FormDataExtended;
  });

  it.each([true, false])(
    'keeps the typed resist difficulty when the dialog re-renders (scalable=%s)',
    scalable => {
      const applied = ensureAppliedExternalEffect(
        { resist: { mode: 'resistance', types: ['magic'] } },
        { scalable }
      );
      const form = renderDialog(applied, scalable);
      const host = { appliedEffect: applied };
      const onAppliedEffectChanged = vi.fn();
      activateAppliedExternalEffectListeners($(form), host, {
        scalable,
        onAppliedEffectChanged
      });

      form.querySelector('.resistance-difficulty-input').value = '80';
      form.querySelector('[data-action="add-resource-effect"]').click();

      expect(onAppliedEffectChanged).toHaveBeenCalledTimes(1);
      expect(host.appliedEffect.resist.difficultyValue).toBe(80);
      expect(host.appliedEffect.resourceEffects).toHaveLength(1);
    }
  );
});
