/**
 * Acts II to IV as toys, to prove that they fit through the interface in `act.ts`: air and kneading, buses in buses, a city that must
 * add up. The real ones go into dough.ts (there already: this one is called 'batter' so that nobody mixes them up), inside.ts (there, too: here it is 'nest') and city.ts (here 'town'),
 * and their commands, events and effects into the unions of `index.ts`.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newBus } from '../boarding.ts';
import { air } from '../breath.ts';
import type { Command } from '../commands.ts';
import { heads, room } from '../crowd.ts';
import type { Effect } from '../effects.ts';
import { Game } from '../game.ts';
import { play } from '../play/player.ts';
import { SteadyHand } from '../play/steady.ts';
import { makeRulebook, type Rulebook } from '../rulebook.ts';
import { faults } from '../save/faults.ts';
import { int, list, num, object } from '../save/shape.ts';
import { busShape } from '../save/state-shape.ts';
import type { Bus, Party } from '../state.ts';
import { bump } from '../strain.ts';
import type { World } from '../world.ts';
import type { Act } from './act.ts';
import { stop } from './stop.ts';

type Toy = { type: 'knead'; at: number; way: number } | { type: 'dive'; to: number };
const toy = (c: Toy): Command => c as unknown as Command;
const asToy = (c: Command): Toy => c as unknown as Toy;
const goal = (at: number) => [{ id: `goal-${at}`, at, name: '' }];

// II. Every shove drags air in. It takes room until it is pushed along to a vent.

interface Dough {
  pockets: { at: number; air: number }[];
}
const dough: Act<Dough> = {
  id: 'batter',
  content: {
    base: { room: 50, bundle: 2 }, openings: ['trunk'], kinds: [{ id: 'family', name: '', about: '', weight: 4, people: 5, room: 4, fare: 5 }],
    parts: [
      { id: 'vent', name: '', about: '', price: [50], slot: 'belly.mid', effects: [{ type: 'vent', at: 0.5 } as unknown as Effect] },
      { id: 'conductor', name: '', about: '', price: [60], slot: 'door.top', effects: [{ type: 'conductor', bars: 1, quality: 0.8, upTo: 0.6 }] },
    ],
    milestones: goal(60),
  },
  begin: () => ({ pockets: [] }),
  shape: () => object<Dough>({ pockets: list(object({ at: num(0, 1), air: num(0, 1e9) }), 500) }),
  rules: { vent: {} },
  aboard: (_w, s, bus) => (bus.level > 0 ? null : { people: 0, load: s.pockets.reduce((sum, p) => sum + p.air, 0) }),
  shoved(w, s, bus, shove) {
    if (bus.level > 0) return;
    s.pockets.push({ at: 1, air: room(shove.parties) * 0.2 * (1.2 - shove.quality) });
    w.touch(bus);
  },
  command(w, s, command) {
    const c = asToy(command);
    if (c.type !== 'knead') return undefined;
    if (air(w.state.breath.phase) < 0) return 'not-now';
    const vents = w.live(w.state.bus).effects.map((x) => x.effect as unknown as { type: string; at: number }).filter((e) => e.type === 'vent');
    for (const p of s.pockets) if (Math.abs(p.at - c.at) < 0.3) p.at = Math.min(1, Math.max(0, p.at + c.way));
    s.pockets = s.pockets.filter((p) => !vents.some((v) => Math.abs(v.at - p.at) < 0.1));
    w.touch(w.state.bus);
    return null;
  },
  gone(w, s, bus, _parties, why) {
    if (bus.level > 0 || why === 'missed' || why === 'spilled') return;
    s.pockets = [];
    w.touch(bus);
  },
};

// III. A bus inside the bus. Who rides in it is aboard both; once it has driven off with them they take a fifth of the room.

interface Inside {
  depth: number;
  levels: Bus[];
}
const FOLD = 0.2;
const everybody = (bus: Bus): Party[] => [...bus.riders, ...bus.queue, ...(bus.hand ? [bus.hand.party] : [])];
const around = (w: World, s: Inside, bus: Bus): Bus => (bus.level === 1 ? w.state.bus : s.levels[bus.level - 2]!);
const inside: Act<Inside> = {
  id: 'nest',
  content: { base: { room: 90, bundle: 1 }, openings: [], kinds: [], parts: [], milestones: goal(150) },
  begin: () => ({ depth: 0, levels: [] }),
  shape: (book) => object<Inside>({ depth: int(0, 2), levels: list(busShape(book), 2) }),
  buses: (s) => s.levels,
  focus: (s) => s.levels[s.depth - 1] ?? null,
  step(w, s) {
    const n = s.levels.length;
    const last = s.levels[n - 1] ?? w.state.bus;
    if (n < 2 && last.phase === 'board' && last.riders.length > 12) s.levels.push(newBus(w, n + 1));
  },
  command(w, s, command) {
    const c = asToy(command);
    if (c.type !== 'dive') return undefined;
    if (w.focus.hand) return 'hand-full';
    if (!(c.to >= 0 && c.to <= s.levels.length)) return 'not-now';
    s.depth = c.to;
    return null;
  },
  numbers(_w, _s, bus, t) {
    if (bus.level > 0) t.fix('room', 14 - 6 * (bus.level - 1));
  },
  aboard(_w, s, bus) {
    const within = s.levels.slice(bus.level).flatMap(everybody);
    return { people: heads(within), load: room(within) };
  },
  fetch(w, s, bus, _heads) {
    if (bus.level === 0) return undefined;
    const outer = around(w, s, bus);
    const loose = outer.riders.findIndex((p) => p.load >= 0.7 * p.people);
    if (loose < 0) return null;
    const [party] = outer.riders.splice(loose, 1);
    w.touch(outer);
    return party;
  },
  settle: (_w, _s, bus) => bus.level > 0,
  gone(w, s, bus, parties, why) {
    if (bus.level === 0) {
      if (why === 'arrived' || why === 'burst') [s.depth, s.levels] = [0, []];
      return;
    }
    const outer = around(w, s, bus);
    outer.riders.push(...parties.map((p) => (why === 'arrived' ? { ...p, load: p.load * FOLD } : p)));
    w.touch(outer);
    if (why === 'burst') {
      outer.riders.push(...s.levels.slice(bus.level).flatMap(everybody));
      s.levels = s.levels.slice(0, bus.level);
      s.depth = Math.min(s.depth, bus.level);
      bump(w, outer, 'inner', 0.2);
    }
  },
};

// IV. A city of exactly a million. Nobody gets off any more, and nobody may get lost.

interface City {
  district: number;
  left: number;
  kept: number;
}
const START = 50_000;
const DISTRICTS = [95_000, 95_000, 95_000, 95_000, 95_000, 95_000, 95_000, 95_000, 95_000, 94_999, 1];
const city: Act<City> = {
  id: 'town',
  content: { base: { bundle: 5000 }, openings: [], kinds: [], parts: [], milestones: goal(1_000_000) },
  begin: () => ({ district: 0, left: DISTRICTS[0]!, kept: START }),
  shape: () => object<City>({ district: int(0, DISTRICTS.length - 1), left: int(0, 1e6), kept: int(0, 1e6) }),
  aboard: (_w, s, bus) => (bus.level > 0 ? null : { people: s.kept, load: s.kept / 2 }),
  numbers(_w, s, bus, t) {
    if (bus.level === 0) t.fix('room', s.kept / 2 + 75_000);
  },
  effects: (w, s) => (s.district === 2 ? [w.book.tie('stadium', { type: 'mod', stat: 'tempo', times: 1.5 })] : []),
  allow: (w, s, _bus, party) => (s.district === 7 && party.id % 2 === 0 && w.state.breath.bar % 2 === 1 ? 'not-now' : null),
  fetch(w, s, bus, n): Party | null | undefined {
    if (bus.level > 0) return null;
    const people = Math.min(n, s.left);
    if (people === 0) return null;
    s.left -= people;
    return { id: w.state.nextId++, kind: 'regular', people, load: people, fare: 1, season: false };
  },
  gone(w, s, bus, parties, why) {
    if (bus.level > 0) return;
    if (why === 'arrived') s.kept += heads(parties);
    else s.left += heads(parties);
    if (why === 'arrived' && s.left === 0 && bus.queue.length === 0 && s.district < DISTRICTS.length - 1) s.left = DISTRICTS[++s.district]!;
    w.touch(bus);
  },
};
/** 0 = nobody got lost and nobody was counted twice. */
const missing = (g: Game): number => {
  const s = g.state.layers['town'] as City;
  const begun = DISTRICTS.slice(0, s.district + 1).reduce((a, b) => a + b, START);
  return begun - (s.kept + s.left + heads(everybody(g.state.bus as Bus)));
};

const BOOK: Rulebook = makeRulebook([{ ...stop, content: { ...stop.content, milestones: goal(20) } }, dough, inside, city]);
const at = (act: string): Game => {
  const game = Game.start(5, BOOK);
  play(game, new SteadyHand(2), { until: (g) => g.state.act === act && g.bus.phase === 'board', most: 3600 });
  assert.equal(game.state.act, act);
  return game;
};

test('four acts in a row, from the first shove to exactly a million', () => {
  const game = Game.start(5, BOOK);
  const acts: string[] = [];
  game.events.on('act', (e) => acts.push(e.act));
  game.events.on('news', (e) => assert.ok(e.id !== 'family' || acts.length > 0, 'nobody comes before their act'));
  let done = false;
  game.events.on('actDone', (e) => void (done ||= e.act === 'town'));
  let steps = 0;
  play(game, new SteadyHand(2), {
    most: 4 * 3600,
    until: (g) => {
      if (g.state.act === 'town') {
        assert.equal(missing(game), 0);
        const { district } = g.state.layers['town'] as City;
        assert.equal(g.live().effects.some((x) => x.from === 'stadium'), district === 2);
      }
      if (++steps % 500 === 0) game.tamper((_s, w) => assert.deepEqual(faults(w), []));
      return done;
    },
  });
  assert.deepEqual(acts, ['batter', 'nest', 'town']);
  assert.equal(game.state.best, 1_000_000);
  assert.equal(game.goal, null);
  assert.ok(game.state.met.includes('family'));
});

test('from act to act: an empty bus without patches, new people waiting, all parts still on', () => {
  const game = Game.start(5, BOOK);
  game.tamper((s) => ([s.best, s.money, s.bus.patches] = [25, 90, 3]));
  assert.equal(game.do({ type: 'buy', part: 'benches' }), null);
  const waiting: number[] = [];
  game.events.on('act', () => waiting.push(...game.bus.queue.map((p) => p.id)));
  play(game, new SteadyHand(1), { until: (g) => g.bus.phase === 'change', most: 120 });
  assert.equal(game.state.act, 'batter');
  assert.deepEqual([game.live().people, game.bus.patches, game.state.parts['benches']], [0, 0, 1]);
  assert.deepEqual(game.bus.queue.map((p) => p.id), waiting);
  assert.ok(game.live().openings.includes('trunk') && game.live().openings[0] === 'door');
  const copy = Game.load(game.save(), BOOK);
  assert.ok(copy.ok);
  play(copy.game, new SteadyHand(1, { nerve: 0.5 }), { until: (g) => g.bus.phase === 'board', most: 30 });
  assert.ok(copy.game.live().people > 0);
});

test('II: air takes room until it is kneaded to a vent, on the inhale', () => {
  const game = at('batter');
  game.tamper((s) => (s.parts['vent'] = 1));
  play(game, new SteadyHand(3, { nerve: 9 }), { until: (g) => g.bus.trip.shoves >= 4 && !g.bus.hand, most: 60 });
  const { load, people } = game.live();
  const { pockets } = game.state.layers['batter'] as Dough;
  assert.ok(pockets.length >= 4);
  assert.ok(load > room(game.bus.riders as Party[]) + 0.3);
  const knead = (): string | null => game.do(toy({ type: 'knead', at: 1, way: -0.5 }));
  while (game.breath.air < 0.5) game.step(1 / 60);
  assert.equal(knead(), null);
  assert.ok(game.live().load < load);
  assert.equal(game.live().people, people);
  while (game.breath.air > -0.5) game.step(1 / 60);
  assert.equal(knead(), 'not-now');
});

test('II: a conductor fills the bus unasked, up to a level', () => {
  const game = at('batter');
  game.tamper((s) => (s.parts['conductor'] = 2));
  const by: string[] = [];
  game.events.on('shoved', (e) => by.push(e.shove.by));
  for (let i = 0; i < 60 * 60; i++) game.step(1 / 60);
  assert.ok(by.length > 3 && by.every((x) => x === 'conductor'));
  assert.ok(game.live().fill >= 0.6 && game.live().fill < 0.8 && game.state.stats.bursts === 0);
});

test('III: the hand dives, both buses run on, a trip inside folds its load, a burst inside shakes the bus around it', () => {
  class Frugal extends SteadyHand {
    protected override choose(): null {
      return null;
    }
  }
  const game = at('nest');
  // Without the conductor nobody but the hand fills the outer bus.
  game.tamper((s) => delete s.parts['conductor']);
  const { layers } = game.state;
  play(game, new Frugal(4), { until: (g) => (layers['nest'] as Inside).levels.length > 0 && !g.bus.hand, most: 60 });
  assert.equal(game.do(toy({ type: 'dive', to: 1 })), null);
  assert.equal(game.bus.level, 1);
  const outer = game.state.bus;
  const { people, load } = game.live(outer);
  const trips = game.state.stats.trips;

  play(game, new Frugal(4), { until: (g) => g.bus.level === 1 && g.bus.place === 1, most: 120 });
  assert.equal(game.live(outer).people, people);
  assert.ok(game.live(outer).load < load - 3, 'folded');
  assert.equal(game.state.stats.trips, trips);

  let shock = 0;
  game.events.on('burst', (e) => (shock = e.level === 1 ? (outer.shock['inner'] ?? 0) : -1));
  play(game, new Frugal(4, { nerve: 9, easy: 9, startled: 9 }), { until: () => shock !== 0, most: 120 });
  assert.equal(shock, 0.2);
  assert.equal(game.live(outer).people, people);

  const copy = Game.load(game.save(), BOOK);
  assert.ok(copy.ok);
  assert.equal(copy.game.bus.level, 1);
});

test('III: a bus that another one takes with it is not run any more', () => {
  const pair: Act<{ list: Bus[] }> = { ...stop, id: 'pair', begin: (w) => ({ list: [newBus(w, 1), newBus(w, 2)] }), buses: (s) => s.list } as Act<{ list: Bus[] }>;
  Game.start(1, makeRulebook([pair])).tamper((_s, w) => {
    const run: number[] = [];
    w.eachBus((bus) => {
      run.push(bus.level);
      if (bus.level === 1) w.layer(pair).list = [bus];
    });
    assert.deepEqual(run, [0, 1]);
  });
});
