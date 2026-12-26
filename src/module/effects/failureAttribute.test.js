import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  buildFailureAttributeKey,
  buildFailureAttributeNode,
  buildFailureFormula,
  buildScaledModifierChanges,
  findItemsOwningFailureAttribute,
  removeFailureAttributeForItem,
  resolveNonStackingConflict,
  sanitizeAttributeToken
} from './failureAttribute.js';
import { FormulaEvaluator } from '../../utils/formulaEvaluator.js';

describe('sanitizeAttributeToken', () => {
  it('strips accents and replaces unsafe characters', () => {
    expect(sanitizeAttributeToken('Acechar en los Sueños')).toBe('Acechar_en_los_Suenos');
    expect(sanitizeAttributeToken('  Ira (mayor)!  ')).toBe('Ira_mayor');
    expect(sanitizeAttributeToken('a.b-c')).toBe('a_b_c');
  });

  it('falls back to a generic token', () => {
    expect(sanitizeAttributeToken('¿?')).toBe('efecto');
  });
});

describe('buildFailureAttributeKey', () => {
  it('uses fallo_<origin> when the effect does not stack', () => {
    expect(
      buildFailureAttributeKey({ originName: 'Ceguera', stacking: 'replace', id: 'abc' })
    ).toBe('fallo_Ceguera');
    expect(
      buildFailureAttributeKey({ originName: 'Ceguera', stacking: 'keepHighest', id: 'abc' })
    ).toBe('fallo_Ceguera');
  });

  it('appends the item id when the effect stacks', () => {
    expect(
      buildFailureAttributeKey({ originName: 'Ceguera', stacking: 'stack', id: 'AbC123' })
    ).toBe('fallo_Ceguera_AbC123');
  });
});

describe('buildScaledModifierChanges', () => {
  it('builds formula changes and skips zero amounts', () => {
    const changes = buildScaledModifierChanges(
      [
        { key: 'system.combat.attack.final.value', mode: 'add', amount: -5, per: 10 },
        { key: 'system.combat.block.final.value', mode: 'add', amount: 0, per: 10 },
        { key: 'system.combat.dodge.final.value', mode: 'override', amount: 3, per: 5 }
      ],
      'fallo_Ceguera'
    );

    expect(changes).toHaveLength(2);
    expect(changes[0]).toMatchObject({
      key: 'system.combat.attack.final.value',
      mode: 2,
      type: 'add',
      value: buildFailureFormula('fallo_Ceguera', -5, 10)
    });
    expect(changes[1]).toMatchObject({ mode: 5, type: 'override' });
    expect(changes[0].value).toContain('@effects.customAttributes.fallo_Ceguera.numberData');
  });
});

describe('buildFailureAttributeNode', () => {
  it('stores the fail margin as a locked number attribute', () => {
    const node = buildFailureAttributeNode('fallo_X', 25);
    expect(node).toMatchObject({
      dataType: 'number',
      numberData: 25,
      locked: true,
      key: 'fallo_X'
    });
    expect(JSON.parse(node.__type)).toEqual({ type: 'CustomAttribute' });
  });
});

describe('resolveNonStackingConflict', () => {
  it('always applies when stacking or when there is nothing previous', () => {
    expect(
      resolveNonStackingConflict({ stacking: 'stack', previousFailMargin: 30, failMargin: 5 })
    ).toBe('apply');
    expect(
      resolveNonStackingConflict({ stacking: 'replace', previousFailMargin: null, failMargin: 5 })
    ).toBe('apply');
  });

  it('replace always replaces', () => {
    expect(
      resolveNonStackingConflict({ stacking: 'replace', previousFailMargin: 30, failMargin: 5 })
    ).toBe('replace');
  });

  it('keepHighest only replaces with a strictly higher fail margin', () => {
    expect(
      resolveNonStackingConflict({ stacking: 'keepHighest', previousFailMargin: 30, failMargin: 31 })
    ).toBe('replace');
    expect(
      resolveNonStackingConflict({ stacking: 'keepHighest', previousFailMargin: 30, failMargin: 30 })
    ).toBe('skip');
    expect(
      resolveNonStackingConflict({ stacking: 'keepHighest', previousFailMargin: 30, failMargin: 10 })
    ).toBe('skip');
  });
});

const makeItem = (id, key) => ({
  id,
  type: 'externalEffect',
  flags: { animabf: key ? { failureAttrKey: key } : {} }
});

describe('failure attribute ownership and cleanup', () => {
  it('finds the items that reference an attribute', () => {
    const actor = {
      items: [makeItem('a', 'fallo_X'), makeItem('b', 'fallo_Y'), makeItem('c')]
    };
    expect(findItemsOwningFailureAttribute(actor, 'fallo_X').map(i => i.id)).toEqual(['a']);
    expect(
      findItemsOwningFailureAttribute(actor, 'fallo_X', { excludeItemId: 'a' })
    ).toEqual([]);
  });

  it('deletes the attribute when nobody else references it', async () => {
    const update = vi.fn().mockResolvedValue(undefined);
    const gone = makeItem('a', 'fallo_X');
    const actor = {
      items: [],
      system: { effects: { customAttributes: { fallo_X: { numberData: 20 } } } },
      update
    };

    expect(await removeFailureAttributeForItem(actor, gone)).toBe(true);
    expect(update).toHaveBeenCalledWith({
      'system.effects.customAttributes.-=fallo_X': null
    });
  });

  it('keeps the attribute while another effect still uses it', async () => {
    const update = vi.fn();
    const gone = makeItem('a', 'fallo_X');
    const actor = {
      items: [makeItem('b', 'fallo_X')],
      system: { effects: { customAttributes: { fallo_X: { numberData: 20 } } } },
      update
    };

    expect(await removeFailureAttributeForItem(actor, gone)).toBe(false);
    expect(update).not.toHaveBeenCalled();
  });

  it('ignores items that own no failure attribute', async () => {
    const update = vi.fn();
    expect(
      await removeFailureAttributeForItem({ items: [], update }, makeItem('a'))
    ).toBe(false);
    expect(update).not.toHaveBeenCalled();
  });
});

describe('fail formula evaluation', () => {
  const originalFoundry = globalThis.foundry;
  const originalRoll = globalThis.Roll;

  beforeAll(() => {
    globalThis.foundry = {
      utils: {
        duplicate: obj => JSON.parse(JSON.stringify(obj)),
        getProperty: (obj, path) =>
          path.split('.').reduce((acc, part) => (acc == null ? undefined : acc[part]), obj)
      }
    };
    // eslint-disable-next-line no-new-func
    globalThis.Roll = { safeEval: expr => new Function(`return (${expr});`)() };
  });

  afterAll(() => {
    globalThis.foundry = originalFoundry;
    globalThis.Roll = originalRoll;
  });

  const evaluate = (key, margin, amount, per) =>
    FormulaEvaluator.evaluate(buildFailureFormula(key, amount, per), {
      system: { effects: { customAttributes: { [key]: { numberData: margin } } } }
    });

  it('applies at least one interval, then one more per full `per` points of fail', () => {
    expect(evaluate('fallo_X', 0, -5, 10)).toBe(-5);
    expect(evaluate('fallo_X', 9, -5, 10)).toBe(-5);
    expect(evaluate('fallo_X', 10, -5, 10)).toBe(-5);
    expect(evaluate('fallo_X', 20, -5, 10)).toBe(-10);
    expect(evaluate('fallo_X', 25, -5, 10)).toBe(-10);
    expect(evaluate('fallo_X', 30, 3, 10)).toBe(9);
  });

  it('is not confused by dice-like fragments inside the attribute key', () => {
    // randomID-style suffixes may contain things like "d5".
    expect(evaluate('fallo_Ceguera_ad5Zk9d10Q', 20, -5, 10)).toBe(-10);
  });
});
