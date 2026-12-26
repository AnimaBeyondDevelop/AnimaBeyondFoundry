import { describe, expect, it } from 'vitest';
import { pickExternalEffectExecutor } from './pickExternalEffectExecutor.js';

const user = (id, { active = true, isGM = false } = {}) => ({ id, active, isGM });

describe('pickExternalEffectExecutor', () => {
  it('prefers the current user when they are an active player owner', () => {
    const users = [user('gm', { isGM: true }), user('p1'), user('p2')];
    const owners = new Set(['p1', 'p2']);

    expect(
      pickExternalEffectExecutor({
        users,
        currentUserId: 'p2',
        isOwner: u => owners.has(u.id)
      })
    ).toBe('p2');
  });

  it('delegates to another active player owner before the GM', () => {
    const users = [user('gm', { isGM: true }), user('p1'), user('p2')];

    expect(
      pickExternalEffectExecutor({
        users,
        currentUserId: 'gm',
        isOwner: u => u.id === 'p1'
      })
    ).toBe('p1');
  });

  it('ignores offline owners', () => {
    const users = [user('gm', { isGM: true }), user('p1', { active: false })];

    expect(
      pickExternalEffectExecutor({
        users,
        currentUserId: 'gm',
        isOwner: u => u.id === 'p1'
      })
    ).toBe('gm');
  });

  it('falls back to the current GM when nobody owns the actor', () => {
    const users = [user('gm1', { isGM: true }), user('gm2', { isGM: true })];

    expect(
      pickExternalEffectExecutor({ users, currentUserId: 'gm2', isOwner: () => false })
    ).toBe('gm2');
  });

  it('falls back to any active GM when the current user cannot run it', () => {
    const users = [user('p1'), user('gm', { isGM: true })];

    expect(
      pickExternalEffectExecutor({ users, currentUserId: 'p1', isOwner: () => false })
    ).toBe('gm');
  });

  it('returns null when nobody can run it', () => {
    const users = [user('p1'), user('gm', { isGM: true, active: false })];

    expect(
      pickExternalEffectExecutor({ users, currentUserId: 'p1', isOwner: () => false })
    ).toBeNull();
    expect(
      pickExternalEffectExecutor({ users: [], currentUserId: 'x', isOwner: () => true })
    ).toBeNull();
  });
});
