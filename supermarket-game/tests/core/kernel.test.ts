import { describe, expect, it, vi } from 'vitest';
import { chance, int, random } from '../../src/shared/rng';
import { createSim, hashState, loadSim, replay } from '../../src/sim/kernel';
import { systems } from '../../src/sim/systems/index';
import { refuse, type Command, type Sim, type SimSystem } from '../../src/sim/types';

declare module '../../src/sim/types' {
  interface WorldState {
    gulls: { seen: number; fed: number; heard: string[] };
  }
  interface CommandMap {
    'gull.feed': { crumbs: number };
    'gull.shoo': { hard: boolean };
  }
  interface ResultMap {
    'gull.feed': { left: number };
  }
  interface EventMap {
    'gull.landed': { hungry: boolean };
    'gull.fed': { crumbs: number };
  }
  interface Derived {
    readonly perches: string[];
  }
}

/** A small system that uses everything the kernel offers. */
const gulls: SimSystem = {
  id: 'gulls',
  part: 'street',
  init(c) {
    c.state.gulls = { seen: int(c.rng(), 0, 9), fed: 0, heard: [] };
  },
  tick(c) {
    if (c.state.clock.phase !== 'open' || !chance(c.rng(), 0.02)) return;
    c.state.gulls.seen++;
    c.emit('gull.landed', { hungry: chance(c.rng('hunger'), 0.5) });
  },
  commands: {
    'gull.feed'(c, { crumbs }) {
      if (!(crumbs > 0)) return refuse('bad_value');
      c.state.gulls.fed += crumbs;
      c.emit('gull.fed', { crumbs });
      return { ok: true, left: Math.floor(random(c.rng()) * crumbs) };
    },
    'gull.shoo'() {
      throw new Error('There is no broom');
    },
  },
  on: {
    'gull.landed'(c, { hungry }) {
      if (hungry) c.do({ type: 'gull.feed', crumbs: 2 });
    },
    'gull.fed'(c, { tick }) {
      c.state.gulls.heard = [...c.state.gulls.heard.slice(-3), `fed at ${tick}`];
    },
  },
  derive: {
    perches: (state) => Object.values(state.shop.furniture).map(({ kind }) => kind),
  },
};
const withGulls = [...systems, gulls];

/** One day from morning to evening, with a few commands on the way. */
function playDay(sim: Sim): Sim {
  sim.do({ type: 'player.pose', x: 6, z: -1, heading: 3, pitch: 0, crouched: false });
  sim.do({ type: 'gull.feed', crumbs: -1 });
  sim.do({ type: 'shop.open' });
  while (sim.state.clock.phase !== 'evening') {
    sim.tick();
    if (sim.state.tick % 500 === 0) sim.do({ type: 'gull.feed', crumbs: sim.state.tick / 100 });
  }
  sim.do({ type: 'day.end' });
  return sim;
}

describe('the same game', () => {
  it('comes out of the same seed and commands, and another of another seed', () => {
    const day = (seed: number) => hashState(playDay(createSim({ seed }, { systems: withGulls })).state);
    expect(day(1)).toBe(day(1));
    expect(day(1)).not.toBe(day(2));
  });

  it('is played again from a recording, events included', () => {
    const original = playDay(createSim({ seed: 5 }, { systems: withGulls, record: true }));
    const recording = JSON.parse(JSON.stringify(original.recording));
    const again = replay(recording, { systems: withGulls });
    expect(hashState(again.state)).toBe(hashState(original.state));
    expect(again.drain()).toEqual(original.drain());
    expect(original.state.gulls.fed).toBeGreaterThan(100);
  });

  it('goes on after being saved in the middle of a day as if nothing had happened', () => {
    const played = createSim({ seed: 9 }, { systems: withGulls });
    played.do({ type: 'shop.open' });
    for (let i = 0; i < 1234; i++) played.tick();
    const loaded = loadSim(JSON.parse(JSON.stringify(played.state)), { systems: withGulls, record: true });
    for (const sim of [played, loaded]) playDayToEvening(sim);
    expect(hashState(loaded.state)).toBe(hashState(played.state));
    expect(hashState(replay(loaded.recording!, { systems: withGulls }).state)).toBe(hashState(played.state));
  });

  it('gives each system its own chance: a new one does not change the others', () => {
    const terns: SimSystem = { ...gulls, id: 'terns', commands: {}, on: {}, derive: {}, init: (c) => void c.rng(), tick: (c) => void random(c.rng()) };
    const [without, together] = [withGulls, [terns, ...withGulls]].map((list) => playDay(createSim({ seed: 3 }, { systems: list })));
    expect(together!.state.gulls).toEqual(without!.state.gulls);
  });
});

function playDayToEvening(sim: Sim): void {
  while (sim.state.clock.phase !== 'evening') sim.tick();
}

describe('commands', () => {
  it('act at once and answer', () => {
    const sim = createSim({ seed: 1 }, { systems: withGulls });
    const result = sim.do({ type: 'gull.feed', crumbs: 10 });
    expect(result.ok && result.left).toBeLessThan(10);
    expect(sim.state.gulls.fed).toBe(10);
    expect(sim.state.tick).toBe(0);
  });

  it('are refused with a reason, also when nobody knows them', () => {
    const sim = createSim({ seed: 1 }, { systems: withGulls });
    expect(sim.do({ type: 'gull.feed', crumbs: 0 })).toEqual({ ok: false, reason: 'bad_value' });
    expect(sim.do({ type: 'gull.fly' } as unknown as Command)).toEqual({ ok: false, reason: 'unknown_command' });
    expect(sim.drain()).toEqual([]);
  });

  it('are recorded as they were, even if the sender changes them later', () => {
    const sim = createSim({ seed: 1 }, { systems: withGulls, record: true });
    const command = { type: 'gull.feed' as const, crumbs: 1 };
    sim.do(command);
    command.crumbs = 99;
    expect(sim.recording?.commands).toEqual([[0, { type: 'gull.feed', crumbs: 1 }]]);
  });
});

describe('events', () => {
  it('are heard by systems before the command returns, and fetched once', () => {
    const sim = createSim({ seed: 1 }, { systems: withGulls });
    sim.tick();
    sim.do({ type: 'gull.feed', crumbs: 3 });
    expect(sim.state.gulls.heard).toEqual(['fed at 1']);
    expect(sim.drain()).toEqual([{ type: 'gull.fed', tick: 1, crumbs: 3 }]);
    expect(sim.drain()).toEqual([]);
  });

  it('that answer each other for ever are found', () => {
    const echo: SimSystem = { id: 'echo', part: 'story', on: { 'gull.fed': (c, { crumbs }) => c.emit('gull.fed', { crumbs }) } };
    const sim = createSim({ seed: 1 }, { systems: [...withGulls, echo] });
    expect(() => sim.do({ type: 'gull.feed', crumbs: 1 })).toThrow('gull.fed');
  });
});

describe('systems', () => {
  it('act in the order of a tick, whatever their order in the list', () => {
    const order: string[] = [];
    const named = (id: string, part: SimSystem['part']): SimSystem => ({ id, part, tick: () => void order.push(id) });
    const sim = createSim({ seed: 1 }, { systems: [named('sums', 'statistics'), named('b', 'minds'), named('a', 'minds'), named('time', 'clock')] });
    sim.tick();
    expect(order).toEqual(['time', 'b', 'a', 'sums']);
  });

  it('may not clash', () => {
    const start = (list: SimSystem[]) => () => createSim({ seed: 1 }, { systems: list });
    expect(start([gulls, gulls])).toThrow('Two systems are called "gulls"');
    expect(start([...withGulls, { ...gulls, id: 'terns', derive: {} }])).toThrow('belongs to both gulls and terns');
    expect(start([...withGulls, { ...gulls, id: 'terns', commands: {} }])).toThrow('Two systems make "perches"');
  });

  it('that are new to an old save are set up when it is loaded', () => {
    const old = createSim({ seed: 4 }, { systems });
    for (let i = 0; i < 10; i++) old.tick();
    const loaded = loadSim(JSON.parse(JSON.stringify(old.state)), { systems: withGulls });
    expect(loaded.state.gulls.fed).toBe(0);
    expect(loaded.state.systems).toEqual([...old.state.systems, 'gulls']);
  });

  it('do not take the others down with them when an error can be reported', () => {
    const broken: SimSystem = { id: 'broken', part: 'clock', tick: () => { throw new Error('no idea'); } };
    const list = [broken, ...withGulls];
    expect(() => createSim({ seed: 1 }, { systems: list }).tick()).toThrow('no idea');

    const onError = vi.fn();
    const sim = createSim({ seed: 1 }, { systems: list, onError });
    sim.do({ type: 'shop.open' });
    sim.tick();
    expect(sim.state.clock.time).toBe(8 * 3600 + 9);
    expect(sim.do({ type: 'gull.shoo', hard: true })).toEqual({ ok: false, reason: 'internal_error' });
    expect(onError.mock.calls.map(([error, system]) => [String(error), system])).toEqual([
      ['Error: no idea', 'broken'],
      ['Error: There is no broom', 'gulls'],
    ]);
  });
});

describe('derived', () => {
  it('is made when it is asked for, kept, and made again when the layout changes', () => {
    const make = vi.fn(gulls.derive!.perches!);
    const builder: SimSystem = { id: 'builder', part: 'story', on: { 'gull.fed': (c) => c.layoutChanged() } };
    const sim = createSim({ seed: 1 }, { systems: [...systems, { ...gulls, derive: { perches: make } }, builder] });
    expect(make).not.toHaveBeenCalled();
    const { perches, layout } = sim.derived;
    expect(sim.derived.perches).toBe(perches);
    expect(make).toHaveBeenCalledTimes(1);
    sim.do({ type: 'gull.feed', crumbs: 1 });
    expect(sim.derived.layout).toBe(layout + 1);
    expect(sim.derived.perches).toEqual(perches);
    expect(make).toHaveBeenCalledTimes(2);
  });

  it('is kept if it is fixed and only cartons were moved, whenever it was read last', () => {
    const make = vi.fn(gulls.derive!.perches!);
    const only: ('cartons' | undefined)[] = ['cartons', undefined, 'cartons', 'cartons'];
    const builder: SimSystem = { id: 'builder', part: 'story', on: { 'gull.fed': (c) => c.layoutChanged(only.shift()) } };
    const sim = createSim({ seed: 1 }, { systems: [...systems, { ...gulls, derive: {}, deriveFixed: { perches: make } }, builder] });
    const { perches, layout } = sim.derived;
    const feed = () => sim.do({ type: 'gull.feed', crumbs: 1 });
    feed();
    expect(sim.derived.perches).toBe(perches);
    // Furniture and then a carton, without a look in between.
    feed();
    feed();
    expect(sim.derived.perches).not.toBe(perches);
    expect(make).toHaveBeenCalledTimes(2);
    feed();
    expect(sim.derived.perches).toEqual(perches);
    expect(make).toHaveBeenCalledTimes(2);
    expect(sim.derived.layout).toBe(layout + 4);
  });
});

it('refuses a state of another version', () => {
  const { state } = createSim({ seed: 1 });
  expect(() => loadSim({ ...state, version: 0 })).toThrow('version 0');
});
