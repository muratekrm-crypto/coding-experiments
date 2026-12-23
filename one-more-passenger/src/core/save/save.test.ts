import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '../../engine/rng.ts';
import { ACT1 } from '../data/act1.ts';
import { BOOK, Game } from '../game.ts';
import { play } from '../play/player.ts';
import { SteadyHand } from '../play/steady.ts';
import { bookWith, DT, record, scene, stepUntil } from '../testing.ts';
import { decode, encode } from './base64.ts';
import { faults } from './faults.ts';
import { pack, unpack, VERSION, type Migrations } from './save.ts';

type Loose = Record<string, any>;
const again = (game: Game): Game => {
  const loaded = Game.load(game.save());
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

test('whatever is changed in a save, it is refused or it can be played', () => {
  const dice = new Rng(5);
  const text = JSON.stringify(later().state);
  const spots = [...text.matchAll(/(?<=[:[,])(-?[\d.e+-]+|"[^"]*"|null|true|false)(?=[,\]}])/g)];
  const values = ['0', '-1', '1', '2.5', '1e8', '1e300', 'null', 'true', '""', '"weld"', '"regular"', '[]', '{}', '"window"'];
  let loaded = 0;
  for (let i = 0; i < 1000; i++) {
    const spot = dice.pick(spots);
    const changed = text.slice(0, spot.index) + dice.pick(values) + text.slice(spot.index + spot[0].length);
    const read = Game.load(pack(JSON.parse(changed)));
    if (!read.ok) continue;
    loaded++;
    play(read.game, new SteadyHand(i), { most: 3, dt: 1 / 30 });
    const what = `${text.slice(spot.index - 40, spot.index)} → ${changed.slice(spot.index, spot.index + 20)}`;
    read.game.tamper((_s, w) => assert.deepEqual(faults(w), [], what));
    const next = Game.load(read.game.save());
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
