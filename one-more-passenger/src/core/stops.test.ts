import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '../engine/rng.ts';
import { EXHALE } from './breath.ts';
import { MOODS } from './data/stops.ts';
import { Game } from './game.ts';
import { lookAhead, makeReady } from './boarding.ts';
import { play } from './play/player.ts';
import { SteadyHand } from './play/steady.ts';
import { faults } from './save/faults.ts';
import type { Shove } from './state.ts';
import type { MoodEffect } from './stops.ts';
import { BEAT, bookWith, DT, FULL, GOOD, only, record, shove, stepUntil, streetBus } from './testing.ts';

type MoodId = (typeof MOODS)[number]['id'];
const effect = <T extends MoodEffect['type']>(type: T): Extract<MoodEffect, { type: T }> =>
  MOODS.flatMap((m): readonly { type: string }[] => m.effects).find((e) => e.type === type) as Extract<MoodEffect, { type: T }>;

/** The door has just opened at a stop with this mood. */
function at(id: MoodId | null, { room = 40, walkOns = 12, seed = 1 } = {}): Game {
  const game = Game.start(seed);
  game.tamper((s, w) => {
    s.met = ['regular', 'student'];
    s.best = 60;
    s.layers = { stop: {} };
    // As much room as we want, whatever is on the wall.
    s.stats.trips = 30;
    s.bus.riders = [];
    s.bus.patches = 0;
    s.parts = {};
    w.touch();
    const own = w.live(s.bus).sheet.room;
    s.parts = { weld: 1 };
    w.touch();
    s.parts = room > own ? { weld: Math.max(1, Math.round((room - own) / (w.live(s.bus).sheet.room - own))) } : {};
    s.moods.wait = 99;
    lookAhead(w, s.bus, 1);
    s.bus.trip.debut = null;
    s.bus.trip.mood = id;
    s.bus.queue = [];
    w.touch();
    for (const x of w.live(s.bus).effects) x.rule.comes?.(x.effect, x, w, s.bus);
    makeReady(w, s.bus, null, id);
    s.bus.phase = 'arrive';
    s.bus.since = 0;
    s.bus.trip.walkOns = Math.min(s.bus.trip.walkOns, walkOns);
  });
  stepUntil(game, () => game.bus.phase === 'board');
  return game;
}
const wait = (game: Game, seconds: number): void => {
  for (let t = 0; t < seconds; t += DT) game.step(DT);
};
const bars = (game: Game, n: number): void => {
  const until = game.breath.bar + game.breath.phase + n;
  stepUntil(game, () => game.breath.bar + game.breath.phase >= until);
};
const antics = (list: ReturnType<typeof record>): string[] => only(list, 'antic').map((e) => e.what);

test('none in the first four trips, then every second or third stop, never the same twice running, and new ones one at a time in their order', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const game = Game.start(seed, bookWith({}));
    const stops: (string | null)[] = [null];
    game.events.on('phase', (e) => void (e.phase === 'ride' && stops.push(game.bus.trip.mood)));
    game.tamper((s) => (s.money = 4000));
    play(game, new SteadyHand(seed), { until: () => stops.length >= 60, most: 7200 });
    assert.deepEqual(stops.slice(0, 4), [null, null, null, null]);
    const where = stops.flatMap((id, i) => (id === null ? [] : [i]));
    const ids = where.map((i) => stops[i]!);
    assert.ok(where.length >= 17, `${where.length} moods`);
    where.forEach((i, k) => k > 0 && assert.ok(i - where[k - 1]! >= 2, 'a plain stop between'));
    assert.ok(where.filter((i, k) => k > 0 && i - where[k - 1]! > 3).length <= 10, 'only a debut puts it off');
    ids.forEach((id, k) => k > 0 && assert.notEqual(id, ids[k - 1]));
    const first = [...new Set(ids)].filter((id) => id !== 'wrong-bus');
    assert.deepEqual(first, MOODS.map((m) => m.id).filter((id) => first.includes(id)));
    assert.ok(first.length >= 8);
    assert.ok(ids.filter((id) => id === 'wrong-bus').length <= 2);
    // Nobody new has to share the stop.
    game.tamper((_s, w) => assert.deepEqual(faults(w), []));
  }
});

test('whoever takes no notice of it loses nothing', () => {
  for (const { id } of MOODS) {
    const income = (mood: MoodId | null): number => {
      let sum = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const game = at(mood, { seed });
        let coins = 0;
        game.watch((e) => {
          if (e.type === 'paid') coins = e.receipt.total + (e.receipt.people * game.live().sheet.fare) / 1000;
          if (e.type === 'burst') coins = e.coins;
        });
        play(game, new SteadyHand(seed), { until: () => coins > 0, most: 200 });
        sum += coins;
      }
      return sum;
    };
    // Students pay less and are more; they make up for it by the handful.
    assert.ok(income(id) > 0.88 * income(null), `${id}: ${income(id)} instead of ${income(null)}`);
  }
});

test('the same start gives the same stops, and a save in the middle of one goes on the same', () => {
  for (const { id } of MOODS) {
    const game = at(id);
    play(game, new SteadyHand(3), { most: 9 });
    const loaded = Game.load(game.save());
    assert.ok(loaded.ok, id);
    assert.deepEqual(loaded.game.state, JSON.parse(JSON.stringify(game.state)));
    play(game, new SteadyHand(4), { most: 25 });
    play(loaded.game, new SteadyHand(4), { most: 25 });
    assert.deepEqual(loaded.game.state, JSON.parse(JSON.stringify(game.state)), id);
  }
});

test('a burst ends it: the next trip at the same stop is like any other', () => {
  const game = at('photo');
  const list = record(game);
  game.tamper((s, w) => {
    s.bus.shock = { shove: 5 };
    w.touch();
  });
  stepUntil(game, () => game.bus.phase === 'recover');
  assert.equal(game.bus.trip.mood, null);
  assert.equal(game.mood, null);
  assert.deepEqual(only(list, 'moodOver').map((e) => [e.id, e.won]), [['photo', 0]]);
});

test('traffic: the tip melts with every honk, and a honk shakes the bus a little', () => {
  const game = at('traffic');
  const list = record(game);
  shove(game);
  const { pot, stake } = game.mood!;
  assert.ok(pot > stake);
  bars(game, 5);
  const honks = only(list, 'antic').filter((e) => e.what === 'honk').length;
  assert.ok(honks >= 2 && honks <= 3);
  assert.ok(game.mood!.pot < 0.6 * pot);
  assert.ok(game.strain() < 0.7);
  const before = game.state.money;
  const { pot: won } = game.mood!;
  game.do({ type: 'pullAway' });
  assert.deepEqual(only(list, 'moodOver').map((e) => e.won), [won]);
  assert.equal(only(list, 'paid')[0]!.receipt.mood, won);
  assert.ok(game.state.money >= before + won);
});

test('rain: a tap slides in and tips, a long press opens the umbrella', () => {
  const game = at('rain');
  const list = record(game);
  const quick = shove(game, GOOD, { hold: 0.35 });
  assert.deepEqual(antics(list), ['dry']);
  const { pot } = game.mood!;
  assert.ok(pot > 0);
  const slow = shove(game, GOOD, { hold: 0.9 });
  assert.deepEqual(antics(list), ['dry', 'umbrella']);
  assert.equal(game.mood!.pot, pot);
  assert.ok(quick.shock < 0.5 * slow.shock);
  const plain = shove(at(null), GOOD, { hold: 0.9 });
  assert.ok(slow.shock < 1.3 * plain.shock, 'it costs nothing more than elsewhere');
});

test('the photographer pays for exactly that many, and with two hands a shove on the inhale adds just one', () => {
  const game = at('photo');
  const n = game.mood!.exactly!;
  const { people, sheet } = game.live();
  assert.ok(n >= people + 3 && n <= Math.round(sheet.room));
  const fill = (to: number): void => game.tamper((s, w) => {
    while (w.live(s.bus).people < to) {
      s.bus.riders.push({ id: s.nextId++, kind: 'regular', people: 1, load: 1, fare: 1, season: false });
      w.touch();
    }
  });
  fill(n - 1);
  assert.equal(game.mood!.pot, 0);
  fill(n);
  assert.ok(game.mood!.pot > game.mood!.stake);
  fill(n + 1);
  assert.equal(game.mood!.pot, 0);
  const two = at('photo');
  two.tamper((s) => (s.parts['second-hand'] = 1));
  assert.equal(shove(two, FULL).parties.length, 1);
  assert.equal(shove(two, GOOD).parties.length, 2);
});

test('pigeons take a coin a bar, but not while they are chased away', () => {
  const game = at('pigeons');
  const list = record(game);
  bars(game, 3);
  const { rest } = game.mood!;
  assert.ok(rest! < 0.8 && game.mood!.shoo);
  assert.equal(game.do({ type: 'beginShove' }), null);
  assert.equal(game.do({ type: 'use', part: 'pigeons' }), 'hand-full');
  game.do({ type: 'aim', opening: null });
  game.do({ type: 'endShove' });
  assert.equal(game.do({ type: 'use', part: 'pigeons' }), null);
  assert.equal(game.do({ type: 'use', part: 'pigeons' }), 'nothing-to-use');
  bars(game, 1.5);
  assert.equal(game.mood!.rest, rest);
  bars(game, 2);
  assert.ok(game.mood!.rest! < rest!);
  assert.ok(['steal', 'shoo', 'land'].every((x) => antics(list).includes(x)));
});

test('the rival fills up and leaves; fuller and sooner takes its fares', () => {
  const game = at('rival');
  const list = record(game);
  const { above } = game.mood!;
  assert.ok(above! >= game.live().people);
  const fill = (to: number): void => game.tamper((s, w) => {
    while (w.live(s.bus).people < to) {
      s.bus.riders.push({ id: s.nextId++, kind: 'regular', people: 1, load: 1, fare: 1, season: false });
      w.touch();
    }
  });
  fill(above! + 1);
  const early = game.mood!.pot;
  assert.ok(early > 0, 'whoever is ahead has it');
  bars(game, 5);
  assert.ok(game.mood!.above! > above! + 5);
  assert.equal(game.mood!.pot, 0, 'overtaken');
  fill(game.mood!.above! + 1);
  assert.ok(game.mood!.pot > early, 'and it is worth more by then');
  bars(game, 5);
  assert.equal(game.mood!.left, 0);
  assert.ok(antics(list).includes('gone'));
  fill(game.mood!.above! + 5);
  assert.equal(game.mood!.pot, 0, 'too late');
});

test('one shove a breath keeps ahead of the rival for a while, two of them until it leaves', () => {
  const ahead = (beats: readonly number[]): number => {
    const game = at('rival', { walkOns: 99 });
    let last = 0;
    while (game.mood!.left! > 0 && game.live().fill < 0.9) {
      for (const beat of beats) {
        shove(game, beat, { hold: 0.12 });
        if (game.mood!.pot > 0) last = game.live().people;
      }
    }
    return last;
  };
  const start = at('rival', { walkOns: 99 }).mood!.above!;
  assert.ok(ahead([GOOD]) >= start + 3, `${ahead([GOOD])} from ${start}`);
  assert.ok(ahead([BEAT, 8.1 / 9]) >= start + 12, `${ahead([BEAT, 8.1 / 9])} from ${start}`);
});

test("school's out: the longer the press, the more of them hang on, and nobody lets go", () => {
  const game = at('school');
  assert.ok(game.bus.queue.every((p) => p.kind === 'pupil'));
  const count = (s: Shove): number => s.parties.length;
  assert.equal(count(shove(game, GOOD, { hold: 0.3 })), 1);
  assert.equal(count(shove(game, GOOD, { hold: 0.9 })), 3);
  assert.equal(count(shove(game, GOOD, { hold: 1.9 })), 1 + effect('chain').most);
  assert.equal(count(shove(game, FULL, { hold: 0.9 })), 3);
});

test("school's out: where it gets tight fewer of them hang on, so that nobody bursts for not knowing", () => {
  const game = at('school', { room: 24, walkOns: 0 });
  while (game.live().fill < 0.95 && game.bus.phase === 'board' && game.bus.scream === null) {
    const before = game.live().fill;
    const s = shove(game, GOOD, { hold: 1.9 });
    if (s.parties.length > 1) assert.ok(game.live().fill < 0.8, `${s.parties.length} from ${before} to ${game.live().fill}`);
  }
});

test('double or nothing: a scream, and it is nothing', () => {
  const game = at('uncle');
  const list = record(game);
  let last = 0;
  play(game, new SteadyHand(2, { nerve: 9 }), { until: (see) => ((last = see.mood?.pot || last), see.bus.scream !== null), most: 120 });
  assert.ok(antics(list).filter((x) => x === 'double').length >= 3);
  assert.ok(last > 0);
  game.step(DT);
  assert.equal(game.mood!.pot, 0);
  assert.ok(antics(list).includes('lost'));
  game.do({ type: 'pullAway' });
  assert.equal(only(list, 'moodOver')[0]!.won, 0);
});

test('the bet says how many more it takes until it doubles', () => {
  const game = at('uncle');
  const list = record(game);
  for (let i = 0; i < 30 && antics(list).length === 0; i++) {
    const { more } = game.mood!;
    assert.ok(more! >= 1);
    shove(game, GOOD);
    // Those of a special size may make it one sooner or later.
    if (antics(list).includes('double')) assert.ok(more! <= 2, `${more} more`);
  }
  assert.equal(game.mood!.done, 1);
  assert.ok(game.mood!.pot > 0);
});

test('the officer looks at one beat of the breath or the other, or at neither, and only a shove that is seen costs something', () => {
  const game = at('officer');
  const looks: string[] = [];
  let last = 0;
  for (let i = 0; i < 40; i++) {
    let both = '';
    for (const phase of [BEAT, EXHALE + 0.22]) {
      stepUntil(game, () => Math.abs(game.breath.phase - phase) < 0.005);
      both += game.mood!.watched ? 'x' : '-';
    }
    looks.push(both);
    if (i >= 12) continue;
    const { pot } = game.mood!;
    let seen = false;
    game.events.on('antic', (e) => void (e.what === 'seen' && (seen = true)));
    shove(game, BEAT);
    if (seen) assert.ok(game.mood!.pot < pot || pot === 0);
    else assert.ok(game.mood!.pot > pot);
    last = Math.max(last, game.mood!.pot);
  }
  assert.ok(last > 0);
  assert.deepEqual([...new Set(looks)].sort(), ['--', '-x', 'x-']);
});

test('the bride waits until she is asked, and brings what the guests have pinned on her', () => {
  const game = at('wedding');
  const her = game.mood!.guest!;
  assert.ok(game.bus.queue.findIndex((p) => p.id === her) > 0);
  for (let i = 0; i < 5; i++) assert.ok(shove(game).parties.every((p) => p.id !== her));
  assert.equal(game.mood!.pot, 0);
  assert.ok(game.mood!.rest! > 0.4);
  shove(game, GOOD, { person: her });
  assert.equal(game.mood!.guest, undefined);
  const { pot } = game.mood!;
  assert.ok(pot > 0);
  shove(game);
  assert.equal(game.mood!.pot, pot, 'nobody pins anything on her in there');
});

test('"İnecek var!": who leaves the door alone for one breath lets them out', () => {
  const ask = (): Game => {
    const game = at('wrong-bus');
    play(game, new SteadyHand(5), { until: (see) => see.mood!.asks !== undefined && !see.bus.hand, most: 90 });
    return game;
  };
  const game = ask();
  const { asks } = game.mood!;
  const { people } = game.live();
  bars(game, 2);
  assert.equal(game.live().people, people - 1);
  assert.ok(game.bus.riders.every((p) => p.id !== asks));
  assert.ok(game.mood!.pot > 0);
  const deaf = ask();
  const list = record(deaf);
  play(deaf, new SteadyHand(6, { nerve: 0.8 }), { until: (see) => see.bus.phase !== 'board', most: 60 });
  assert.ok(!antics(list).includes('off') || only(list, 'moodOver')[0]!.won > 0);
});

test('on the way one can hurry it', () => {
  const time = (hurry: boolean): number => {
    const game = at(null);
    shove(game);
    game.do({ type: 'pullAway' });
    const from = game.state.time;
    if (hurry) assert.equal(game.do({ type: 'rush' }), null);
    stepUntil(game, () => game.bus.phase === 'arrive');
    assert.equal(game.bus.rush, false);
    assert.equal(game.do({ type: 'rush' }), 'not-now');
    return game.state.time - from;
  };
  assert.ok(time(true) < 0.5 * time(false));
});

test('any command at any moment of any of them leaves a state that is possible', () => {
  const r = new Rng(7);
  for (const { id } of MOODS) {
    const game = at(id, { seed: 9 });
    for (let i = 0; i < 3000; i++) {
      if (r.chance(0.25)) {
        const people = game.bus.queue.map((p) => p.id);
        game.do(r.weighted([
          [8, { type: 'beginShove' } as const], [4, { type: 'beginShove', person: r.pick([...people, 0]) } as const], [9, { type: 'endShove' } as const],
          [2, { type: 'use', part: id } as const], [1, { type: 'aim', opening: r.pick([null, 'door']) } as const], [0.2, { type: 'pullAway' } as const], [1, { type: 'rush' } as const],
        ] as const, ([n]) => n)[1]);
      }
      game.step(r.pick([1 / 60, 1 / 30, 0.05]));
      if (game.bus.trip.mood === null && game.bus.phase === 'board' && r.chance(0.02)) game.tamper((s, w) => ((s.bus.trip.mood = id), w.touch()));
      game.tamper((_s, w) => assert.deepEqual(faults(w), [], `${id}, step ${i}`));
    }
    assert.ok(streetBus(game).queue.length > 0);
  }
});
