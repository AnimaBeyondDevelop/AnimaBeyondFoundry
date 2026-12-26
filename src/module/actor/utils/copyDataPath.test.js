import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';
import {
  boundPathFromClick,
  copyPathForBoundPath,
  internalItemPrefix,
  locateBoundDocument,
  resolveCopyPath
} from './copyDataPath.js';

const agility = {
  base: { value: 5 },
  special: { value: 1 },
  final: { value: 6 },
  mod: { value: 0 }
};

const actor = {
  name: 'Ada',
  system: {
    characteristics: { primaries: { agi: agility } },
    general: { experience: { current: { value: 10 } } },
    domine: {
      kiSkills: [
        { _id: 'aaa', name: 'Salt' },
        {
          _id: 'bbb',
          name: 'Run',
          system: { bonus: { final: { value: 4 }, base: { value: 1 } } }
        }
      ]
    }
  }
};

const internalConfigs = [{ isInternal: true, fieldPath: ['domine', 'kiSkills'] }];

function dom(html) {
  return new JSDOM(`<!DOCTYPE html><body>${html}</body>`).window.document;
}

describe('copyPathForBoundPath', () => {
  it('copies final.value when the bound object has final', () => {
    expect(copyPathForBoundPath('system.characteristics.primaries.agi', actor)).toBe(
      'system.characteristics.primaries.agi.final.value'
    );
  });

  it('keeps a leaf path, including a final input and an editable base', () => {
    expect(
      copyPathForBoundPath('system.characteristics.primaries.agi.final.value', actor)
    ).toBe('system.characteristics.primaries.agi.final.value');
    expect(
      copyPathForBoundPath('system.characteristics.primaries.agi.base.value', actor)
    ).toBe('system.characteristics.primaries.agi.base.value');
    expect(
      copyPathForBoundPath('system.characteristics.primaries.agi.mod.value', actor)
    ).toBe('system.characteristics.primaries.agi.mod.value');
  });

  it('copies .final when final is a bare number', () => {
    const root = { system: { pace: { final: 3, base: { value: 1 } } } };
    expect(copyPathForBoundPath('system.pace', root)).toBe('system.pace.final');
  });

  it('returns null when the path is missing', () => {
    expect(copyPathForBoundPath('system.missing', actor)).toBeNull();
    expect(copyPathForBoundPath('', actor)).toBeNull();
  });
});

describe('locateBoundDocument', () => {
  const sword = {
    name: 'Sword',
    system: { integrity: { final: { value: 8 }, base: { value: 6 } } }
  };

  it('rewrites an embedded item onto the item document', () => {
    const located = locateBoundDocument(
      'system.dynamic.weapons.w1.system.integrity.final.value',
      { root: actor, getEmbedded: id => (id === 'w1' ? sword : null) }
    );
    expect(located).toEqual({
      root: sword,
      path: 'system.integrity.final.value'
    });
    expect(copyPathForBoundPath(located.path, located.root)).toBe(
      'system.integrity.final.value'
    );
  });

  it('rewrites an internal item to its array index on the actor', () => {
    const located = locateBoundDocument(
      'system.dynamic.kiSkills.bbb.system.bonus.final.value',
      { root: actor, getEmbedded: () => null, internalConfigs }
    );
    expect(located.path).toBe('system.domine.kiSkills.1.system.bonus.final.value');
    expect(copyPathForBoundPath('system.domine.kiSkills.1.system.bonus', actor)).toBe(
      'system.domine.kiSkills.1.system.bonus.final.value'
    );
  });

  it('drops a dynamic path that does not match a document', () => {
    expect(
      locateBoundDocument('system.dynamic.weapons.missing.system.integrity.final.value', {
        root: actor,
        getEmbedded: () => null,
        internalConfigs
      })
    ).toBeNull();
  });
});

describe('internalItemPrefix', () => {
  it('finds the array index of an internal item', () => {
    expect(internalItemPrefix(actor, 'aaa', internalConfigs)).toBe(
      'system.domine.kiSkills.0'
    );
    expect(internalItemPrefix(actor, 'nope', internalConfigs)).toBeNull();
  });
});

describe('boundPathFromClick', () => {
  const html = `
    <div class="base-type-row" data-path="system.characteristics.primaries.agi">
      <div class="common-titled-input characteristic">
        <p class="label">Agility</p>
        <input class="input" name="system.characteristics.primaries.agi.base.value" value="5" />
        <input class="input" name="system.characteristics.primaries.agi.special.value" value="1" />
        <input class="input disabled" name="system.characteristics.primaries.agi.final.value" value="6" disabled />
      </div>
      <div class="common-titled-input characteristic-mod">
        <p class="label">Mod</p>
        <input class="input disabled" name="system.characteristics.primaries.agi.mod.value" value="0" disabled />
      </div>
    </div>
    <div class="sphere">
      <p class="label">Essence</p>
      <input name="system.mystic.magicLevel.spheres.essence.value" value="1" />
    </div>
    <div class="custom-attribute-row" data-path="system.effects.customAttributes.fallo">
      <input name="system.effects.customAttributes.fallo.numberData" value="2" disabled />
    </div>
    <div class="form-group">
      <label>Final</label>
      <input name="final.value" value="6" disabled />
    </div>
    <div class="form-group">
      <label>Base</label>
      <input name="base.value" value="5" />
    </div>
  `;

  it('hides hand-edited controls and does not climb to the parent final', () => {
    const document = dom(html);
    const base = document.querySelector(
      '[name="system.characteristics.primaries.agi.base.value"]'
    );
    expect(boundPathFromClick(base, { signal: 'class' })).toBeNull();
    expect(boundPathFromClick(document.querySelector('.sphere .label'))).toBeNull();
  });

  it('uses a calculated control and the row final for the label', () => {
    const document = dom(html);
    expect(
      boundPathFromClick(
        document.querySelector(
          '[name="system.characteristics.primaries.agi.final.value"]'
        )
      )
    ).toBe('system.characteristics.primaries.agi.final.value');
    expect(boundPathFromClick(document.querySelector('.characteristic-mod .label'))).toBe(
      'system.characteristics.primaries.agi.mod.value'
    );
    expect(boundPathFromClick(document.querySelector('.characteristic .label'))).toBe(
      'system.characteristics.primaries.agi.final.value'
    );
  });

  it('ignores a permission-disabled control that the template did not mark calculated', () => {
    const document = dom(html);
    const locked = document.querySelector(
      '[name="system.effects.customAttributes.fallo.numberData"]'
    );
    expect(boundPathFromClick(locked, { signal: 'class' })).toBeNull();
    expect(boundPathFromClick(locked, { signal: 'attribute' })).toBe(
      'system.effects.customAttributes.fallo.numberData'
    );
  });

  it('treats disabled editor fields as calculated and leaves editable ones out', () => {
    const document = dom(html);
    expect(
      boundPathFromClick(document.querySelector('[name="final.value"]'), {
        signal: 'attribute'
      })
    ).toBe('final.value');
    expect(
      boundPathFromClick(document.querySelector('label'), { signal: 'attribute' })
    ).toBe('final.value');
    expect(
      boundPathFromClick(document.querySelector('[name="base.value"]'), {
        signal: 'attribute'
      })
    ).toBeNull();
  });
});

describe('resolveCopyPath', () => {
  it('copies agility final.value from the label and the mod from its box', () => {
    const document = dom(`
      <div class="base-type-row" data-path="system.characteristics.primaries.agi">
        <div class="common-titled-input">
          <p class="label">Agility</p>
          <input name="system.characteristics.primaries.agi.base.value" />
          <input class="disabled" name="system.characteristics.primaries.agi.final.value" />
        </div>
        <input class="disabled" name="system.characteristics.primaries.agi.mod.value" />
      </div>
    `);
    const context = { root: actor, signal: 'class' };
    expect(resolveCopyPath(document.querySelector('.label'), context)).toBe(
      'system.characteristics.primaries.agi.final.value'
    );
    expect(
      resolveCopyPath(
        document.querySelector(
          '[name="system.characteristics.primaries.agi.base.value"]'
        ),
        context
      )
    ).toBeNull();
    expect(
      resolveCopyPath(
        document.querySelector('[name="system.characteristics.primaries.agi.mod.value"]'),
        context
      )
    ).toBe('system.characteristics.primaries.agi.mod.value');
  });

  it('prefixes editor fields and resolves an embedded weapon final', () => {
    const sword = {
      system: {
        damage: { base: { value: 20 }, final: { value: 24 } },
        integrity: { final: { value: 8 } }
      }
    };
    const document = dom(`
      <input name="final.value" disabled />
      <input name="base.value" />
      <input class="disabled" name="system.dynamic.weapons.w1.system.integrity.final.value" />
      <input name="system.dynamic.weapons.w1.system.damage.base.value" />
    `);
    expect(
      resolveCopyPath(document.querySelector('[name="final.value"]'), {
        root: actor,
        signal: 'attribute',
        pathPrefix: 'system.characteristics.primaries.agi'
      })
    ).toBe('system.characteristics.primaries.agi.final.value');
    expect(
      resolveCopyPath(document.querySelector('[name="base.value"]'), {
        root: actor,
        signal: 'attribute',
        pathPrefix: 'system.characteristics.primaries.agi'
      })
    ).toBeNull();

    const sheet = {
      root: actor,
      signal: 'class',
      getEmbedded: id => (id === 'w1' ? sword : null)
    };
    expect(
      resolveCopyPath(
        document.querySelector(
          '[name="system.dynamic.weapons.w1.system.integrity.final.value"]'
        ),
        sheet
      )
    ).toBe('system.integrity.final.value');
    expect(
      resolveCopyPath(
        document.querySelector(
          '[name="system.dynamic.weapons.w1.system.damage.base.value"]'
        ),
        sheet
      )
    ).toBeNull();
  });

  it('copies data-path from a disabled input and skips an editable sibling', () => {
    const document = dom(`
      <div class="penalty-formula">
        <input class="penalty-final" data-path="system.general.modifiers.allActionsPenalties.fatigue.final.value" disabled />
        <input class="penalty-special" name="fatigueSpecial" value="1" />
      </div>
    `);
    const root = {
      system: {
        general: {
          modifiers: {
            allActionsPenalties: { fatigue: { final: { value: -10 } } }
          }
        }
      }
    };
    const context = { root, signal: 'attribute' };
    expect(resolveCopyPath(document.querySelector('.penalty-final'), context)).toBe(
      'system.general.modifiers.allActionsPenalties.fatigue.final.value'
    );
    expect(
      resolveCopyPath(document.querySelector('.penalty-special'), context)
    ).toBeNull();
  });

  it('copies the group final when the label of a non-typed stat is clicked', () => {
    const document = dom(`
      <div class="common-titled-input initiative">
        <p class="label">Turno</p>
        <input name="system.characteristics.secondaries.initiative.base.value" />
        <input name="system.characteristics.secondaries.initiative.special.value" />
        <input class="disabled" name="system.characteristics.secondaries.initiative.final.value" />
      </div>
      <div class="common-titled-input presence">
        <p class="label">Presencia</p>
        <input class="disabled" name="system.general.presence.base.value" />
        <input name="system.general.presence.special.value" />
        <input class="disabled" name="system.general.presence.final.value" />
      </div>
    `);
    const root = {
      system: {
        characteristics: { secondaries: { initiative: { final: { value: 40 } } } },
        general: { presence: { base: { value: 10 }, final: { value: 12 } } }
      }
    };
    const context = { root, signal: 'class' };
    expect(resolveCopyPath(document.querySelector('.initiative .label'), context)).toBe(
      'system.characteristics.secondaries.initiative.final.value'
    );
    expect(
      resolveCopyPath(
        document.querySelector(
          '[name="system.characteristics.secondaries.initiative.base.value"]'
        ),
        context
      )
    ).toBeNull();
    expect(resolveCopyPath(document.querySelector('.presence .label'), context)).toBe(
      'system.general.presence.final.value'
    );
    expect(
      resolveCopyPath(
        document.querySelector('[name="system.general.presence.base.value"]'),
        context
      )
    ).toBe('system.general.presence.base.value');
  });
});
