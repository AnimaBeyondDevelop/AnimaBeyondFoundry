import { describe, expect, it } from 'vitest';
import { canToggleExternalEffect } from './externalEffectPermissions.js';

const table = { 1: false, 2: false, 3: true, 4: true };

describe('canToggleExternalEffect', () => {
  it('denies players when their role is off', () => {
    expect(canToggleExternalEffect({ role: 1, isGM: false }, table)).toBe(false);
    expect(canToggleExternalEffect({ role: 2, isGM: false }, table)).toBe(false);
  });

  it('allows roles that are on in the table', () => {
    expect(canToggleExternalEffect({ role: 3, isGM: false }, table)).toBe(true);
  });

  it('lets the GM through whatever the table says', () => {
    expect(canToggleExternalEffect({ role: 4, isGM: true }, { 4: false })).toBe(true);
    expect(canToggleExternalEffect({ role: 4, isGM: true }, null)).toBe(true);
  });

  it('denies when there is no table or no user', () => {
    expect(canToggleExternalEffect({ role: 1, isGM: false }, null)).toBe(false);
    expect(canToggleExternalEffect(null, table)).toBe(false);
  });
});
