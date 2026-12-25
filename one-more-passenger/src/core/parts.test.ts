import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PartDef } from './content.ts';
import { ACT1 } from './data/act1.ts';
import { ACT2 } from './data/act2.ts';
import { ACT3 } from './data/act3.ts';
import { ACT4 } from './data/act4.ts';
import type { Effect } from './effects.ts';
import { EXHALE } from './breath.ts';
import { FEEL } from './data/feel.ts';
import { BOOK, type Game } from './game.ts';
import { heard, HOOKS, levelsOf, priceOf } from './shop.ts';
import { BEAT, bookWith, DT, FULL, GOOD, only, record, scene, shove, stepUntil } from './testing.ts';

const line = Array.from({ length: 6 }, () => 'regular');
const part = (id: string, price: number, effects: Effect[], more: Partial<PartDef> = {}): PartDef => ({ id, name: id, about: '', price: [price], slot: 'body', effects, ...more });
/** A garage that sells just these. */
const shop = (...parts: PartDef[]): Game => scene({ line, book: bookWith({ parts }) });
const rich = (game: Game, money = 1e6): Game => (game.tamper((s) => (s.money = money)), game);
const nextStop = (game: Game): void => {
  if (!game.mayPullAway) shove(game);
  assert.equal(game.do({ type: 'pullAway' }), null);
  stepUntil(game, () => game.bus.phase === 'board');
};
const hooks = (game: Game): (string | null)[] => [...game.state.hooks];

// Behaviour

test('every part of Act I does something', () => {
  const aboard = { regular: 5, musician: 1 };
  const plain = scene({ aboard, line });
  for (const { id, effects } of ACT1.parts) {
    const game = scene({ aboard, parts: { [id]: 1 }, line });
    const changed = JSON.stringify([game.live().sheet, game.live().openings]) !== JSON.stringify([plain.live().sheet, plain.live().openings]);
    const acts = game.live().effects.some((x) => x.from === id && Object.keys(x.rule).some((hook) => hook !== 'numbers'));
    assert.ok(changed || acts, id);
    assert.ok(effects.length > 0);
  }
});

test('numbers: first everything that adds, then everything that multiplies, each level again', () => {
  const book = bookWith({
    parts: [
      part('long', 10, [{ type: 'mod', stat: 'room', add: 3 }], { price: [10, 20, 30] }),
      part('wide', 10, [{ type: 'mod', stat: 'room', times: 1.5, most: 2 }], { price: [10, 20, 30] }),
      part('choir', 10, [{ type: 'mod', stat: 'fare', times: 2, with: 'musician' }]),
      part('many', 10, [{ type: 'mod', stat: 'hands', add: 50 }]),
      part('half', 10, [{ type: 'mod', stat: 'hands', times: 1.5 }]),
    ],
  });
  assert.equal(scene({ book, parts: { wide: 3, long: 2 } }).live().sheet.room, (15 + 6) * 1.5 ** 2);
  assert.equal(scene({ book, parts: { choir: 1 }, aboard: { regular: 2 } }).live().sheet.fare, 5);
  assert.ok(scene({ book, parts: { choir: 1 }, aboard: { musician: 1 } }).live().sheet.fare >= 10);
  assert.equal(scene({ book, parts: { many: 1 } }).live().sheet.hands, 12, 'within reason');
  assert.equal(scene({ book, parts: { half: 1 } }).live().sheet.hands, 2, 'no half hands');
});

test('the hatch opens a third way in', () => {
  assert.ok(!scene().live().openings.includes('hatch'));
  const game = scene({ parts: { hatch: 1 }, line });
  assert.deepEqual(game.live().openings, ['door', 'window', 'hatch']);
  assert.equal(shove(game, GOOD, { opening: 'hatch' }).opening, 'hatch');
});

test('the evil eye holds the bus together once a trip', () => {
  const game = scene({ aboard: { regular: 17 }, parts: { 'evil-eye': 1 }, line });
  const events = record(game);
  stepUntil(game, () => game.bus.scream !== null);
  const { room } = game.live().sheet;
  stepUntil(game, () => game.bus.scream === null);
  assert.equal(only(events, 'rescued')[0]!.part, 'evil-eye');
  assert.equal(game.bus.phase, 'board');
  assert.equal(game.live().people, 17);
  assert.ok(game.live().sheet.room > room && game.bus.trip.cause === null);
  game.tamper((s) => (s.bus.riders[0]!.load = 9));
  stepUntil(game, () => game.bus.phase === 'burst');
  assert.equal(only(events, 'rescued').length, 1);
  stepUntil(game, () => game.bus.phase === 'board');
  game.tamper((s) => (s.bus.riders[0]!.load = 90));
  stepUntil(game, () => only(events, 'rescued').length === 2);
});

test('what is set off: as the door opens, by every so many shoves, by perfect ones in a row', () => {
  const book = bookWith({
    parts: [
      part('oil', 10, [{ type: 'slick', on: 'start', shoves: 2, shock: 0.1 }]),
      part('goat', 10, [{ type: 'soothe', on: { every: 3 }, share: 1 }]),
      part('jar', 10, [{ type: 'tip', on: { streak: 2 }, fares: 4 }]),
      part('yoga', 10, [{ type: 'sigh', on: { streak: 4 }, longer: 2 }]),
    ],
  });
  const game = scene({ book, line, parts: { oil: 1, goat: 1, jar: 1, yoga: 1 } });
  const events = record(game);
  const jar = (): number => game.worth.tips - game.worth.applause;
  nextStop(game);
  events.length = 0;
  const shoves = [1, 2, 3, 4].map(() => shove(game, BEAT));
  assert.ok(shoves.every((s) => s.grade === 'perfect'));
  assert.ok(shoves[1]!.shock < shoves[2]!.shock * 0.3, 'the first two slid in');
  const cues = only(events, 'cue').map((e) => `${e.from} ${e.cue}`);
  assert.deepEqual(cues, ['jar tip', 'goat soothe', 'jar tip', 'yoga sigh']);
  assert.equal(jar(), 2 * 4 * 5);
  assert.ok(game.state.breath.sigh === 2 || game.breath.period > 4);
  // A good one keeps the streak and sets nothing off again; after a dull one it is not in a row any more.
  shove(game, EXHALE + 0.16);
  assert.equal(jar(), 2 * 4 * 5);
  shove(game, FULL);
  shove(game, BEAT);
  assert.equal(jar(), 2 * 4 * 5);
});

test('a conductor shoves unasked, on the exhale, up to a level, and leaves your streak alone', () => {
  const book = bookWith({ parts: [part('conductor', 10, [{ type: 'conductor', bars: 2, quality: 0.8, upTo: 0.5 }])] });
  const game = scene({ book, parts: { conductor: 1 }, line });
  const events = record(game);
  shove(game, BEAT);
  assert.equal(game.bus.trip.streak, 1);
  const bars: number[] = [];
  game.events.on('shoved', () => bars.push(game.breath.bar));
  for (let i = 0; i < 45 / DT; i++) game.step(DT);
  assert.ok(bars.every((b, i) => i === 0 || b - bars[i - 1]! === 2), 'every other bar');
  const theirs = only(events, 'shoved').filter((e) => e.shove.by === 'conductor');
  assert.equal(theirs.length, 7);
  assert.ok(theirs.every((e) => e.shove.phase > 6 / 9 && e.shove.grade === 'good'));
  assert.equal(game.bus.trip.streak, 1);
  assert.equal(game.bus.trip.shoves, 1);
  assert.ok(game.live().fill >= 0.5 && game.live().fill < 0.6);

  // A slippery sill is for the player's own hand.
  const first = (used: Record<string, number>): number => {
    const other = scene({ aboard: { regular: 3 }, parts: { sill: 1, conductor: 1 }, line, book: bookWith({ parts: [...ACT1.parts, ...book.parts.values()] }) });
    other.tamper((s) => (s.bus.trip.used = used));
    const list = record(other);
    stepUntil(other, () => only(list, 'shoved').length > 0);
    return only(list, 'shoved')[0]!.shove.shock;
  };
  assert.equal(first({ 'sill.slick': 4 }), first({}));
});

test('the second level of a part does it twice', () => {
  const jar = part('jar', 10, [{ type: 'tip', on: { every: 1 }, fares: 1 }], { price: [10, 20] });
  const tips = [1, 2].map((level) => {
    const game = scene({ book: bookWith({ parts: [jar] }), parts: { jar: level }, line });
    shove(game);
    return game.worth.tips;
  });
  assert.deepEqual(tips, [5, 10]);
});

// The garage

test('buying: needs the money and a hook, takes the price, is bolted on at once', () => {
  const game = scene({ line });
  const events = record(game);
  const [first] = game.wall.offers;
  assert.equal(game.do({ type: 'buy', part: first!.part.id }), 'too-dear');
  assert.equal(game.do({ type: 'buy', part: 'suspenders' }), 'not-on-sale');
  assert.equal(game.do({ type: 'buy', part: 'toString' }), 'not-on-sale');
  rich(game, first!.price + 3);
  const { room } = game.live().sheet;
  assert.equal(game.do({ type: 'buy', part: 'benches' }), null);
  assert.equal(game.state.money, 3);
  assert.equal(game.state.parts['benches'], 1);
  assert.ok(game.live().sheet.room > room);
  assert.deepEqual(only(events, 'bought'), [{ type: 'bought', part: 'benches', owned: 1, price: first!.price }]);
  assert.equal(only(events, 'save')[0]!.why, 'purchase');
  assert.equal(game.do({ type: 'buy', part: 'benches' }), 'not-on-sale');
  assert.ok(!hooks(game).includes('benches') && !hooks(game).includes(null), 'the next one takes its hook');
});

test('levels get dearer, and the endless part is never sold out', () => {
  const weld = BOOK.parts.get('weld')!;
  const prices = Array.from({ length: 60 }, (_, i) => priceOf(weld, i));
  for (let i = 1; i < prices.length; i++) assert.ok(prices[i]! > prices[i - 1]!);
  assert.ok(priceOf(weld, 5000) <= Number.MAX_SAFE_INTEGER);
  assert.equal(levelsOf(weld), Infinity);
  const two = part('two', 10, [{ type: 'mod', stat: 'room', add: 1 }], { price: [10, 25] });
  const game = rich(shop(two), 100);
  assert.deepEqual([game.do({ type: 'buy', part: 'two' }), game.do({ type: 'buy', part: 'two' }), game.do({ type: 'buy', part: 'two' })], [null, null, 'not-on-sale']);
  assert.equal(game.state.money, 65);
  assert.deepEqual(game.wall, { offers: [], next: null });
});

test('the wall: at most four, the cheapest first, what hangs keeps its hook, the outline shows what follows', () => {
  const mod: Effect[] = [{ type: 'mod', stat: 'room', add: 1 }];
  const game = shop(part('a', 50, mod), part('b', 40, mod), part('c', 30, mod), part('d', 20, mod), part('e', 60, mod), part('late', 5, mod, { shown: { trips: 1 } }), part('f', 70, mod, { needs: ['a'] }));
  assert.deepEqual(hooks(game), ['d', 'c', 'b', 'a']);
  assert.equal(game.wall.next!.id, 'e');
  rich(game, 100);
  game.do({ type: 'buy', part: 'c' });
  assert.deepEqual(hooks(game), ['d', 'e', 'b', 'a']);
  assert.equal(game.wall.next!.id, 'late');
  nextStop(game);
  assert.deepEqual(hooks(game), ['d', 'late', 'b', 'a'], 'cheaper ones come in at the next stop');
  game.do({ type: 'buy', part: 'a' });
  assert.deepEqual(hooks(game), ['d', 'late', 'b', 'e']);
  assert.equal(game.wall.next!.id, 'f');
  // However cheap: first what it is bolted on to.
  const pair = rich(shop(part('a', 50, mod), part('f', 5, mod, { needs: ['a'] })));
  assert.deepEqual([hooks(pair)[0], pair.wall.next!.id, pair.wall.offers.length], ['a', 'f', 1]);
  pair.do({ type: 'buy', part: 'a' });
  assert.deepEqual([hooks(pair)[0], pair.wall.next], ['f', null]);
});

test('haggling: after many shoves without a purchase every price comes down, step by step, and a purchase ends it', () => {
  const { after, each, off, least } = FEEL.haggle;
  const game = scene({ line });
  const told: number[] = [];
  game.events.on('haggled', (e) => told.push(e.share));
  const tag = (): number => game.wall.offers[0]!.price;
  const { full } = game.wall.offers[0]!;
  game.tamper((s) => (s.waited = after - 1));
  shove(game);
  assert.deepEqual([tag(), told], [full, []]);
  shove(game);
  assert.deepEqual([tag(), game.wall.offers[0]!.full, told], [Math.round(full * (1 - off)), full, [1 - off]]);
  for (let i = 0; i < each; i++) {
    game.tamper((s) => (s.bus.riders = []));
    shove(game);
  }
  assert.equal(told.length, 2);
  game.tamper((s) => (s.waited = 1e6));
  assert.equal(tag(), Math.round(full * least));
  rich(game, tag());
  assert.equal(game.do({ type: 'buy', part: game.wall.offers[0]!.part.id }), null);
  assert.equal(game.state.money, 0);
  assert.ok(game.wall.offers.every((o) => o.price === o.full));
});

test('haggling: only an empty purse softens the mechanic, and a burst counts as many shoves', () => {
  const { after, off, pity }: Record<'after' | 'off' | 'pity', number> = FEEL.haggle;
  // Dear things only: the coins from the street do not buy one.
  const game = scene({ line, parts: { benches: 1, shoehorn: 1, sill: 1, 'roof-rack': 1, 'front-door': 1, 'change-tray': 1 } });
  rich(game, game.wall.offers[0]!.price);
  game.tamper((s) => (s.waited = after));
  shove(game);
  assert.equal(game.state.waited, after, 'who can pay and waits, waits for nothing');
  rich(game, 0);
  shove(game);
  assert.equal(game.wall.offers[0]!.price, Math.round(game.wall.offers[0]!.full * (1 - off)));
  game.tamper((s) => ([s.waited, s.bus.riders[0]!.load] = [0, 90]));
  stepUntil(game, () => game.bus.phase === 'recover');
  assert.ok(game.state.stats.bursts === 1 && game.state.waited === pity);
});

test('haggling: one burst never lets the prices fall by more than two steps', () => {
  const { after, off, drop } = FEEL.haggle;
  for (const waited of [0, 14, after, after + 1, after + 9]) {
    const game = scene({ line });
    shove(game);
    game.tamper((s) => ([s.waited, s.bus.riders[0]!.load, s.money] = [waited, 90, 0]));
    const share = (): number => game.wall.offers[0]!.price / game.wall.offers[0]!.full;
    const before = share();
    stepUntil(game, () => game.bus.phase === 'recover');
    assert.ok(before - share() < drop * off + 0.02, `${waited}: from ${before} to ${share()}`);
  }
});

test('perfect shoves in a row raise the fare of everybody, and a dull one takes nothing away', () => {
  const game = scene({ line });
  game.tamper((s) => (s.bus.trip.longest = 1));
  shove(game);
  const plain = game.worth;
  game.tamper((s) => (s.bus.trip.longest = 5));
  assert.equal(game.worth.flair, 4 * FEEL.flair.each[0]!);
  assert.ok(game.worth.total >= plain.total + Math.floor(plain.plain * game.worth.flair) - 1);
  game.tamper((s) => ([s.bus.trip.streak, s.bus.trip.longest] = [0, 99]));
  assert.equal(game.worth.flair, FEEL.flair.most * FEEL.flair.each[0]!);
});

test('the tag says how many trips away it is, by what the last trips brought', () => {
  const game = scene({ line });
  assert.equal(game.wall.offers[0]!.trips, null);
  game.tamper((s) => ([s.stats.incomes, s.money] = [[20, 40, 30], 25]));
  const [benches] = game.wall.offers;
  assert.equal(benches!.trips, Math.ceil((benches!.price - 25) / 30));
  assert.equal(benches!.affordable, false);
  rich(game);
  assert.ok(game.wall.offers.every((o) => o.affordable && o.trips === 0));
});

test('there is always something to buy, whatever has been bought already', () => {
  const game = scene({ line, book: bookWith({}) });
  for (let i = 0; i < 70; i++) {
    rich(game, 1e15);
    const { offers } = game.wall;
    assert.ok(offers.length > 0 && offers.length <= HOOKS, `after ${i} purchases`);
    assert.equal(game.do({ type: 'buy', part: offers[(i * 7) % offers.length]!.part.id }), null);
    if (i % 5 === 0) nextStop(game);
  }
});

test('the mechanic hears one shove a breath: hammering softens nobody', () => {
  const game = scene({ line });
  game.tamper((s, w) => {
    for (let i = 0; i < 5; i++) heard(w, s.bus);
  });
  assert.equal(game.state.waited, 1);
  stepUntil(game, () => game.breath.bar > 0);
  game.tamper((s, w) => heard(w, s.bus));
  assert.equal(game.state.waited, 2);
});

test('the wall is never bare: every act has a part without an end, on offer from the first minute', () => {
  for (const act of [ACT1, ACT2, ACT3, ACT4]) assert.ok((act.parts as readonly PartDef[]).some((p) => p.more && !p.shown && !p.needs), act.parts[0].id);
});
