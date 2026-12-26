import { beforeEach, describe, expect, it, vi } from 'vitest';

const whisper = vi.fn();
vi.mock('./effectChat.js', () => ({
  escapeHtml: value => String(value ?? ''),
  whisperToOwners: (...args) => whisper(...args)
}));

const {
  applyResourceDelta,
  applyResourceEffect,
  applyResourceEffectsOnce,
  getResourceLabel
} = await import('./applyResourceEffects.js');

const LIFE = 'system.characteristics.secondaries.lifePoints.value';

function getProperty(object, path) {
  return path.split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), object);
}

function hasProperty(object, path) {
  return getProperty(object, path) !== undefined;
}

function setProperty(object, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  const target = keys.reduce((acc, key) => (acc[key] ??= {}), object);
  target[last] = value;
}

function makeActor(life = 50, { sourceLife } = {}) {
  const actor = {
    name: 'Tester',
    system: { characteristics: { secondaries: { lifePoints: { value: life } } } },
    update: vi.fn(async data => {
      for (const [path, value] of Object.entries(data)) {
        setProperty(actor.system, path.replace(/^system\./, ''), value);
      }
    })
  };
  if (sourceLife !== undefined) {
    actor._source = {
      system: { characteristics: { secondaries: { lifePoints: { value: sourceLife } } } }
    };
  }
  return actor;
}

beforeEach(() => {
  whisper.mockClear();
  globalThis.foundry = { utils: { getProperty, hasProperty } };
  globalThis.ui = { notifications: { warn: vi.fn(), info: vi.fn() } };
  globalThis.game = {
    i18n: {
      localize: key => key,
      format: (key, data) => `${key}:${JSON.stringify(data)}`
    }
  };
});

describe('applyResourceDelta', () => {
  it('subtracts from the current value and reports the change', async () => {
    const actor = makeActor(50);
    const change = await applyResourceDelta(actor, { resource: 'lifePoints' }, -10);

    expect(actor.update).toHaveBeenCalledWith({ [LIFE]: 40 });
    expect(change).toEqual({ path: LIFE, before: 50, after: 40 });
  });

  it('prefers the stored value over the prepared one', async () => {
    const actor = makeActor(47, { sourceLife: 50 });
    await applyResourceDelta(actor, { resource: 'lifePoints' }, -10);

    expect(actor.update).toHaveBeenCalledWith({ [LIFE]: 40 });
  });

  it('warns and skips an unknown custom path', async () => {
    const actor = makeActor(50);
    const change = await applyResourceDelta(
      actor,
      { resource: 'custom', customKey: 'system.nope.value' },
      -5
    );

    expect(change).toBeNull();
    expect(actor.update).not.toHaveBeenCalled();
    expect(globalThis.ui.notifications.warn).toHaveBeenCalled();
  });

  it('warns when a custom entry has no key', async () => {
    const actor = makeActor(50);
    const change = await applyResourceDelta(actor, { resource: 'custom' }, -5);

    expect(change).toBeNull();
    expect(globalThis.ui.notifications.warn).toHaveBeenCalled();
  });

  it('ignores a zero delta', async () => {
    const actor = makeActor(50);
    expect(await applyResourceDelta(actor, { resource: 'lifePoints' }, 0)).toBeNull();
    expect(actor.update).not.toHaveBeenCalled();
  });
});

describe('applyResourceEffect', () => {
  it('scales a by-failure entry with the fail margin and announces it', async () => {
    const actor = makeActor(100);
    await applyResourceEffect(
      actor,
      { resource: 'lifePoints', scaleMode: 'byFailure', amount: -5, per: 10 },
      35,
      { effectName: 'Veneno' }
    );

    expect(actor.update).toHaveBeenCalledWith({ [LIFE]: 85 });
    expect(whisper).toHaveBeenCalledTimes(1);
    expect(whisper.mock.calls[0][1]).toContain('-15');
  });

  it('applies a fixed amount whatever the margin', async () => {
    const actor = makeActor(100);
    await applyResourceEffect(
      actor,
      { resource: 'lifePoints', scaleMode: 'fixed', amount: -7 },
      99
    );

    expect(actor.update).toHaveBeenCalledWith({ [LIFE]: 93 });
  });
});

describe('applyResourceEffectsOnce', () => {
  it('applies only the "once" entries', async () => {
    const actor = makeActor(100);
    await applyResourceEffectsOnce(
      actor,
      {
        resourceEffects: [
          { resource: 'lifePoints', scaleMode: 'fixed', amount: -10, timing: 'once' },
          { resource: 'lifePoints', scaleMode: 'fixed', amount: -99, timing: 'eachRound' }
        ]
      },
      0
    );

    expect(actor.update).toHaveBeenCalledTimes(1);
    expect(getProperty(actor.system, LIFE.replace(/^system\./, ''))).toBe(90);
  });

  it('accumulates several once entries on the same resource', async () => {
    const actor = makeActor(100);
    await applyResourceEffectsOnce(
      actor,
      {
        resourceEffects: [
          { resource: 'lifePoints', scaleMode: 'fixed', amount: -10 },
          { resource: 'lifePoints', scaleMode: 'fixed', amount: -5 }
        ]
      },
      0
    );

    expect(getProperty(actor.system, LIFE.replace(/^system\./, ''))).toBe(85);
  });
});

describe('getResourceLabel', () => {
  it('uses the path for custom entries', () => {
    expect(getResourceLabel({ resource: 'custom', customKey: 'a.b' }, 'a.b')).toBe('a.b');
  });

  it('localizes known resources', () => {
    globalThis.game.i18n.localize = () => 'Puntos de vida';
    expect(getResourceLabel({ resource: 'lifePoints' }, LIFE)).toBe('Puntos de vida');
  });

  it('falls back to the path when there is no translation', () => {
    expect(getResourceLabel({ resource: 'lifePoints' }, LIFE)).toBe(LIFE);
  });
});
