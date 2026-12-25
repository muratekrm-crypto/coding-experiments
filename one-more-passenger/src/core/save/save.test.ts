import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Rng } from '../../engine/rng.ts';
import { ACT1 } from '../data/act1.ts';
import { BOOK, Game, WHOLE } from '../game.ts';
import { play } from '../play/player.ts';
import { SteadyHand } from '../play/steady.ts';
import { bookWith, cityScene, DT, record, scene, stepUntil } from '../testing.ts';
import { decode, encode } from './base64.ts';
import { faults } from './faults.ts';
import { pack, unpack, VERSION, type Migrations } from './save.ts';

type Loose = Record<string, any>;
const again = (game: Game): Game => {
  const loaded = Game.load(game.save(), game.book);
  assert.ok(loaded.ok, loaded.ok ? '' : `${loaded.why}: ${loaded.detail}`);
  return loaded.game;
};
const whyNot = (text: string): string => {
  const loaded = Game.load(text);
  return loaded.ok ? 'loaded' : loaded.why;
};
/** The save of a state that somebody has edited, with a checksum that fits. */
const edited = (change: (state: Loose) => void, game = later()): string => {
  const state = structuredClone(game.state) as Loose;
  change(state);
  return pack(state as never);
};
const later = (): Game => {
  const game = Game.start(11);
  play(game, new SteadyHand(5), { most: 150 });
  return game;
};

/** Written by the versions of the game that players have had: at the start, in the middle of things, near the end of Acts I to III and past them. */
const OLD = readdirSync('src/core/save/old').map((name) => ({ name, text: readFileSync(`src/core/save/old/${name}`, 'utf8') }));
/** In the middle of the city. */
const crossing = (): Game => {
  const game = cityScene({ at: 'factory', aboard: 30_000, parts: { crane: 1, windmill: 1 } });
  play(game, new SteadyHand(4), { most: 40, until: (g) => g.state.time > 20 && g.city!.rule.stack! > 0 && g.bus.hand !== null });
  return game;
};
/** In the middle of Act II, from one of them. */
const kneading = (seed: number, most: number): Game => {
  const read = Game.load(OLD.find((o) => o.name === 'v2-at-150.txt')!.text, WHOLE);
  assert.ok(read.ok);
  read.game.tamper((s) => ([s.parts['vent'], s.parts['crew'], s.money] = [1, 2, seed * 40_000]));
  play(read.game, new SteadyHand(seed, { nerve: 0.95 }), { until: (g) => g.state.act === 'dough', most: 600 });
  play(read.game, new SteadyHand(seed + 1, { nerve: 0.95 }), { most });
  return read.game;
};

test('the saves that players have are read, lack nothing, and go on: in the game as it is shown, and into the next acts', () => {
  assert.ok(OLD.length >= 37);
  for (const { name, text } of OLD) {
    const was = JSON.parse(decode(text.trim().split('.')[2]!)) as { v: number; state: Loose };
    assert.equal(`v${was.v}`, name.slice(0, 2));
    // An act that the game does not show yet has no saves that players could have.
    for (const book of [BOOK, WHOLE].filter((b) => b.acts.some((a) => a.id === was.state['act']))) {
      const read = Game.load(text, book);
      assert.ok(read.ok, read.ok ? '' : `${name}: ${read.why}, ${read.detail}`);
      const { state } = read.game;
      for (const key of ['money', 'parts', 'best', 'met', 'time', 'rng', 'news', 'hooks', 'act', 'breath'] as const) assert.deepEqual(state[key], was.state[key], `${name}: ${key}`);
      assert.deepEqual(state.bus.riders, was.state['bus'].riders, name);
      if (was.v < 3) assert.deepEqual([state.stats.strokes, state.stats.pffts, state.bus.trip.strokes], [0, 0, 0], name);
      if (was.v < 8) assert.equal(state.stats.bestPfft, 0, name);
      if (was.v < 4) assert.deepEqual([state.stats.dives, state.stats.folds, state.layers['inside']], [0, 0, undefined], name);
      else {
        // Since version 9 there are tricks in there.
        const { inside } = was.state['layers'];
        assert.deepEqual(state.layers['inside'], inside && was.v < 9 ? { ...inside, decks: inside.decks.map((d: Loose) => ({ ...d, twice: false })), roof: [], clock: null, tricks: {} } : inside, name);
      }
      if (was.v < 5) assert.deepEqual([state.stats.giants, state.layers['city']], [0, undefined], name);
      const before = was.state['layers'].dough;
      if (before) {
        const now = state.layers['dough'] as unknown as Loose;
        // Since version 6 air can fly, and somebody counts how long nobody has touched anything. Nobody has a hand in the dough after that.
        const pockets = before.pockets.map((p: Loose) => ({ ...p, fly: 0 }));
        assert.deepEqual(now, was.v < 6 ? { ...before, pockets, palm: null, idle: 0 } : before, name);
      }
      play(read.game, new SteadyHand(1), { most: 90 });
      read.game.tamper((_s, w) => assert.deepEqual(faults(w), [], name));
      // Whoever has had a hundred aboard already gets into the belly with the next trip, as soon as there is one; and whoever has had two thousand, to the stop in it; and with fifty thousand, to the city.
      const next = was.state['act'] === 'inside' ? (was.state['best'] >= 50_000 ? 3 : 2) : was.state['act'] === 'dough' && was.state['best'] >= 2000 ? 2 : was.state['best'] >= 100 ? 1 : 0;
      assert.ok(book.acts.findIndex((a) => a.id === read.game.state.act) >= Math.min(next, book.acts.length - 1), `${name}: ${read.game.state.act}`);
    }
  }
});

test('any letters survive', () => {
  const r = new Rng(1);
  for (let n = 0; n < 40; n++) {
    const s = JSON.stringify(Array.from({ length: n }, () => String.fromCharCode(r.int(0x3000))).join('') + 'şğüİ 🚌');
    assert.equal(JSON.parse(decode(encode(s))), JSON.parse(s));
    assert.match(encode(s), /^[\w-]+$/);
  }
});

test('saved and loaded at any moment, the game goes on as if nothing had happened', () => {
  const dice = new Rng(77);
  const seen = new Set<string>();
  for (let round = 0; round < 14; round++) {
    const game = Game.start(round);
    game.tamper((s) => (s.money = round * 700));
    play(game, new SteadyHand(round, { nerve: 1.2, startled: round % 2 ? 9 : 0.3 }), { most: dice.range(5, 200) });
    // Also with somebody in the hand, in the middle of the scream, on the way …
    const { bus } = game.state;
    seen.add(bus.scream !== null ? 'scream' : bus.hand ? 'hand' : bus.phase);
    const copy = again(game);
    assert.deepEqual(copy.state, game.state);
    assert.deepEqual(copy.live().sheet, game.live().sheet);
    const [a, b] = [record(game), record(copy)];
    for (const g of [game, copy]) play(g, new SteadyHand(3, { nerve: 1 }), { most: 90, dt: 1 / 50 });
    assert.ok(a.length > 50);
    assert.deepEqual(b, a);
    assert.equal(copy.save(), game.save());
  }
  assert.ok(seen.size >= 3, [...seen].join());
});

test('in Act II as well: with a hand in the dough, air on its way out, and conductors at work', () => {
  const dice = new Rng(5);
  const seen = new Set<string>();
  for (let round = 0; round < 12; round++) {
    const game = kneading(round, dice.range(10, 60));
    // Until there is something going on in the belly, each time something else.
    const wanted = (['hand', 'leaving', 'pockets', 'mood'] as const)[round % 4]!;
    const next = (['wasp', 'bridge', 'tunnel'] as const)[(round >> 2) % 3]!;
    const there = (): boolean => (wanted === 'hand' ? !!game.belly!.hand : wanted === 'mood' ? game.mood?.id === next && game.bus.phase === 'board' : game.belly![wanted].length > 0);
    if (wanted === 'mood') game.tamper((s) => ([s.best, s.moods.seen] = [900, Object.fromEntries([...WHOLE.moods.keys()].filter((id) => id !== next).map((id) => [id, 1]))]));
    play(game, new SteadyHand(2), { until: there, most: 400 });
    assert.ok(there(), wanted);
    seen.add(wanted === 'mood' ? game.mood!.id : wanted);
    const copy = again(game);
    assert.deepEqual(copy.state, game.state);
    assert.deepEqual([copy.belly, copy.strain(), copy.live().sheet], [game.belly, game.strain(), game.live().sheet]);
    const [a, b] = [record(game), record(copy)];
    for (const g of [game, copy]) play(g, new SteadyHand(3, { nerve: 1 }), { most: 60, dt: 1 / 50 });
    assert.deepEqual(b, a);
    assert.equal(copy.save(), game.save());
  }
  assert.deepEqual([...seen].sort(), ['bridge', 'hand', 'leaving', 'pockets', 'tunnel', 'wasp']);
});

test('a save with a dent can often be mended; whatever comes out of it is complete and possible', () => {
  const text = later().save();
  const head = 'OMP.0000000.'.length;
  let mended = 0;
  const n = 150;
  for (let i = 0; i < n; i++) {
    const at = head + Math.floor(((i + 0.5) / n) * (text.length - head));
    const dent = text.slice(0, at) + (text[at] === 'E' ? 'F' : 'E') + text.slice(at + 1);
    if (dent === text) continue;
    const load = Game.load(dent);
    assert.ok(!load.ok && load.why === 'damaged');
    const read = Game.mend(dent);
    if (!read.ok) continue;
    mended++;
    read.game.tamper((_s, w) => assert.deepEqual(faults(w), []));
    play(read.game, new SteadyHand(1), { most: 5 });
  }
  assert.ok(mended > n * 0.1, `${mended} of ${n}`);
  assert.ok(!Game.mend(text.slice(0, text.length / 2)).ok && !Game.mend('two loaves').ok && !Game.mend('').ok);
  assert.ok(Game.mend(text).ok);
});

test('the text may be broken into lines, quoted and padded on its way', () => {
  const text = later().save();
  assert.match(text, /^OMP\.[0-9a-z]{7}\.[\w-]+$/);
  assert.equal(whyNot(` "${text.replace(/(.{60})/g, '$1\r\n')}" \n`), 'loaded');
});

test('text that is no save is refused, and says why', () => {
  const text = later().save();
  assert.equal(whyNot(''), 'empty');
  assert.equal(whyNot('  \n'), 'empty');
  assert.equal(whyNot('hello'), 'not-a-save');
  assert.equal(whyNot('{"money":999999}'), 'not-a-save');
  assert.equal(whyNot(text.slice(0, -5)), 'damaged');
  assert.equal(whyNot(text.slice(0, 200) + (text[200] === 'A' ? 'B' : 'A') + text.slice(201)), 'damaged');
  assert.equal(whyNot('OMP.0000000.'), 'damaged');
  assert.equal(whyNot(pack(later().state as never, VERSION + 1)), 'newer');
  assert.equal(whyNot(pack(later().state as never, 0)), 'invalid');
  assert.equal(whyNot(pack(null as never)), 'invalid');
});

test('impossible states are refused', () => {
  const bad: ((s: Loose) => void)[] = [
    (s) => (s.money = -1), (s) => (s.money = 1.5), (s) => (s.money = 1e16), (s) => (s.money = '5'), (s) => (s.rng = [1, 2, 3]), (s) => (s.time = null),
    (s) => delete s.bus, (s) => (s.bus.riders = {}), (s) => (s.bus.phase = 'fly'), (s) => (s.bus.patches = 6), (s) => (s.act = 'heaven'),
    (s) => (s.breath.phase = 1), (s) => (s.breath.rate = 0), (s) => (s.parts = { benches: 2 }), (s) => (s.parts = { weld: 0.5 }), (s) => (s.met = []),
    (s) => (s.hooks = ['weld', 'weld', null, null]), (s) => (s.best = 0), (s) => (s.nextId = 1), (s) => s.bus.riders.push(...s.bus.riders, { ...s.bus.queue[0] }),
    (s) => (s.bus.scream = 0.1), (s) => (s.bus.hand = { party: { ...s.bus.queue[0], id: s.nextId++ }, opening: 'chimney', reach: 0, held: 0, down: true }),
    (s) => (s.layers = {}), (s) => (s.options.window = 50), (s) => (s.bus.level = 1),
  ];
  for (const [i, change] of bad.entries()) assert.equal(whyNot(edited(change)), 'invalid', `number ${i}: ${change}`);
});

test('an impossible belly is refused', () => {
  const game = kneading(1, 20);
  play(game, new SteadyHand(2), { until: () => game.belly!.pockets.length > 1 && !game.bus.hand, most: 400 });
  const why = (change: (s: Loose, d: Loose) => void): string => {
    const loaded = Game.load(edited((s) => change(s, s.layers.dough), game), WHOLE);
    return loaded.ok ? 'loaded' : loaded.why;
  };
  assert.equal(why(() => {}), 'loaded');
  const bad: ((s: Loose, d: Loose) => void)[] = [
    (_s, d) => (d.pockets[0].size = -1), (_s, d) => (d.pockets[0].x = 1.2), (_s, d) => (d.pockets[0].vx = null), (_s, d) => (d.pockets[0].mine = 1),
    (_s, d) => (d.pockets[1].id = d.pockets[0].id), (s, d) => (d.pockets[0].id = s.nextId), (_s, d) => d.pockets.push(...Array.from({ length: 6 }, () => ({ ...d.pockets[0] }))),
    (s, d) => d.leaving.push({ id: s.nextId++, x: 0.5, y: 0.5, size: 1, left: 2, seconds: 1, via: -1 }),
    (s, d) => d.leaving.push({ id: s.nextId++, x: 0.5, y: 0.5, size: 1, left: 1, seconds: 0, via: -1 }),
    (_s, d) => (d.vents = [2]), (_s, d) => (d.vents = 'none'), (_s, d) => (d.palm = {}), (s) => delete s.layers.dough, (s) => (s.act = 'stop'),
    (s, d) => ([s.bus.phase, d.palm] = ['ride', { x: 0.5, y: 0.5, toX: 0.5, toY: 0.5, vx: 0, vy: 0, force: 1, press: 1 }]),
  ];
  for (const [i, change] of bad.entries()) assert.equal(why(change), 'invalid', `number ${i}: ${change}`);
});

test('nothing extra gets in, and what no longer exists goes without harm', () => {
  const loaded = Game.load(edited((s) => {
    s.extra = 'x';
    s.parts = { benches: 1, 'old-part': 3 };
    s.hooks = ['old-part', null, 'weld'];
    s.met.push('unicorn');
    s.bus.queue[0].kind = 'unicorn';
    s.stats.shoved.unicorn = 4;
    s.bus.riders.push(JSON.parse(`{"id":${s.nextId++},"kind":"regular","people":0,"load":0,"fare":0,"season":true,"__proto__":{"evil":1}}`));
  }));
  assert.ok(loaded.ok);
  const { state } = loaded.game;
  assert.ok(!('extra' in state) && !('unicorn' in state.stats.shoved));
  assert.deepEqual(state.parts, { benches: 1 });
  assert.deepEqual(state.hooks, [null, null, 'weld', null]);
  assert.ok(!state.met.includes('unicorn') && state.bus.queue[0]!.kind === 'regular');
  assert.equal(({} as Loose).evil, undefined);
  play(loaded.game, new SteadyHand(1), { most: 60 });
});

test('old saves are brought up to date, one version after the other', () => {
  const game = later();
  const old = structuredClone(game.state) as Loose;
  old.coins = old.money;
  delete old.money;
  delete old.options;
  const steps: Migrations = {
    1: ({ coins, ...rest }) => ({ ...rest, money: coins }),
    2: (s) => ({ ...s, options: { window: 1 } }),
  };
  const read = unpack(pack(old as never, 1), BOOK, 3, steps);
  assert.ok(read.ok, JSON.stringify(read));
  assert.deepEqual(read.state, game.state);
  const next = unpack(pack({ ...old, money: 7, coins: undefined } as never, 2), BOOK, 3, steps);
  assert.ok(next.ok && next.state.money === 7);
});

test('a save goes on after the data has changed', () => {
  const game = later();
  game.tamper((s) => (s.parts['megaphone'] = 1));
  const less = bookWith({ kinds: ACT1.kinds.slice(0, 1), parts: ACT1.parts.slice(0, 5) });
  const loaded = Game.load(game.save(), less);
  assert.ok(loaded.ok);
  play(loaded.game, new SteadyHand(1), { most: 60 });
  assert.ok(loaded.game.state.met.every((k) => k === 'regular'));
});

for (const act of ['stop', 'dough', 'city']) test(`whatever is changed in a save, it is refused or it can be played: ${act}`, () => {
  const dice = new Rng(5);
  const text = JSON.stringify((act === 'stop' ? later() : act === 'dough' ? kneading(3, 25) : crossing()).state);
  const spots = [...text.matchAll(/(?<=[:[,])(-?[\d.e+-]+|"[^"]*"|null|true|false)(?=[,\]}])/g)];
  const values = ['0', '-1', '1', '2.5', '1e8', '1e300', 'null', 'true', '""', '"weld"', '"regular"', '[]', '{}', '"window"'];
  let loaded = 0;
  for (let i = 0; i < 1000; i++) {
    const spot = dice.pick(spots);
    const changed = text.slice(0, spot.index) + dice.pick(values) + text.slice(spot.index + spot[0].length);
    const read = Game.load(pack(JSON.parse(changed)), WHOLE);
    if (!read.ok) continue;
    loaded++;
    play(read.game, new SteadyHand(i), { most: 3, dt: 1 / 30 });
    const what = `${text.slice(spot.index - 40, spot.index)} → ${changed.slice(spot.index, spot.index + 20)}`;
    read.game.tamper((_s, w) => assert.deepEqual(faults(w), [], what));
    const next = Game.load(read.game.save(), WHOLE);
    assert.ok(next.ok, next.ok ? '' : `${what}: ${next.detail}`);
  }
  assert.ok(loaded > 100 && loaded < 900, `${loaded} loaded`);
});

test('there is a good moment to save after every trip, burst and purchase', () => {
  const game = scene({ aboard: { regular: 17 }, line: ['regular'] });
  const why: string[] = [];
  game.events.on('save', (e) => why.push(e.why));
  stepUntil(game, () => game.bus.phase === 'burst');
  assert.deepEqual(why, ['burst']);
  game.tamper((s) => (s.money = 90));
  game.do({ type: 'buy', part: 'benches' });
  assert.deepEqual(why, ['burst', 'purchase']);
  game.do({ type: 'assist', window: 1.5 });
  assert.deepEqual(why, ['burst', 'purchase', 'option']);
  assert.equal(again(game).state.options.window, 1.5);
  for (let i = 0; i < 10; i++) game.step(DT);
});
