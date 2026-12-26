import { describe, expect, it } from 'vitest';
import { CustomAttribute } from '../types/concreteTypes/CustomAttribute.js';
import {
  canUserModifyCustomAttribute,
  canUserModifyCustomAttributeAtPath,
  isCustomAttributeLocked
} from './customAttributeLock.js';

describe('CustomAttribute locked flag', () => {
  it('defaults to unlocked', () => {
    expect(CustomAttribute.defaults().locked).toBe(false);
    expect(CustomAttribute.normalizeInflateInput({ dataType: 'number' }).locked).toBe(false);
  });

  it('normalizes truthy representations and keeps the flag when inflating', () => {
    expect(CustomAttribute.normalizeInflateInput({ locked: true }).locked).toBe(true);
    expect(CustomAttribute.normalizeInflateInput({ locked: 'true' }).locked).toBe(true);
    expect(CustomAttribute.normalizeInflateInput({ locked: { value: true } }).locked).toBe(
      true
    );
    expect(CustomAttribute.normalizeInflateInput({ locked: 'no' }).locked).toBe(false);
    expect(CustomAttribute.pruneToDefaults({ locked: true, junk: 1 })).toEqual({
      locked: true
    });
  });
});

describe('custom attribute lock permissions', () => {
  const gm = { isGM: true };
  const player = { isGM: false };

  it('detects locked attributes', () => {
    expect(isCustomAttributeLocked({ locked: true })).toBe(true);
    expect(isCustomAttributeLocked({ locked: false })).toBe(false);
    expect(isCustomAttributeLocked(undefined)).toBe(false);
  });

  it('lets only the GM modify a locked attribute', () => {
    expect(canUserModifyCustomAttribute({ locked: true }, player)).toBe(false);
    expect(canUserModifyCustomAttribute({ locked: true }, gm)).toBe(true);
    expect(canUserModifyCustomAttribute({ locked: false }, player)).toBe(true);
  });

  it('resolves the attribute from a system path', () => {
    const actor = {
      system: {
        effects: {
          customAttributes: { fallo_X: { locked: true }, free: { locked: false } }
        }
      }
    };

    expect(
      canUserModifyCustomAttributeAtPath(
        actor,
        'system.effects.customAttributes.fallo_X',
        player
      )
    ).toBe(false);
    expect(
      canUserModifyCustomAttributeAtPath(
        actor,
        'system.effects.customAttributes.fallo_X.numberData',
        player
      )
    ).toBe(false);
    expect(
      canUserModifyCustomAttributeAtPath(
        actor,
        'system.effects.customAttributes.free',
        player
      )
    ).toBe(true);
    expect(
      canUserModifyCustomAttributeAtPath(actor, 'system.general.presence', player)
    ).toBe(true);
  });
});
