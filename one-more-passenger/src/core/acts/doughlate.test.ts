import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ACT2, AWAY } from '../data/act2.ts';
import { BOOK, Game, WHOLE } from '../game.ts';
import { faults } from '../save/faults.ts';
import { BEAT, doughScene, DT, GOOD, layerOf, only, record, scene, shove, stepUntil, streetBus, stroke } from '../testing.ts';

// The parts of Act II for more than six hundred people, and the conductors on their own.

const line = Array.from({ length: 8 }, () => 'regular');
const wait = (game: Game, seconds: number): void => {
  for (let t = 0; t < seconds; t += DT) game.step(DT);
};
const nearDoor = { x: 0.98, y: 0.5 };
/** One pocket after the other at the door, as if the hand had brought them there. */
const pressOut = (game: Game, share: number, mine = true): number => {
  const events = record(game);
  game.tamper((s, w) => layerOf(game).pockets.push({ id: s.nextId++, ...nearDoor, vx: 0, vy: 0, size: share * w.live(s.bus).sheet.room, mine, fly: 0 }));
  game.step(DT);
  const [e] = only(events, 'pfft');
  assert.ok(e);
  return e.coins;
};

test('champagne cork: the first big pocket of a trip that you press out pays three times, and says so', () => {
  const make = (parts = {}) => doughScene({ aboard: { regular: 9 }, parts: { weld: 9, ...parts }, line });
  const usual = pressOut(make(), 0.06);
  const game = make({ cork: 1 });
  const events = record(game);
  assert.ok(pressOut(game, 0.01) < usual / 3, 'a small one leaves it where it is');
  pressOut(game, 0.06, false);
  assert.ok(only(events, 'pfft').every((e) => !e.cork), 'and so does one that goes by itself');
  const first = pressOut(game, 0.06);
  assert.ok(Math.abs(first / usual - 3) < 0.25, `${first}, ${usual}`);
  assert.ok(pressOut(game, 0.06) < first / 2);
  assert.deepEqual(only(events, 'pfft').map((e) => e.cork), [false, false, true, false]);
  shove(game);
  game.do({ type: 'pullAway' });
  stepUntil(game, () => game.bus.phase === 'board');
  assert.ok(pressOut(game, 0.06) > usual * 2, 'the next trip has another one');
});

test('fishing net: in the scream it keeps most of those who would fall out', () => {
  const fallen = (parts = {}): number => {
    const game = doughScene({ parts: { weld: 9, ...parts }, aboard: { regular: 40 }, line });
    game.tamper((s, w) => {
      streetBus(game).shock['test'] = 2;
      w.touch(s.bus);
    });
    const events = record(game);
    stepUntil(game, () => game.bus.scream !== null);
    assert.equal(game.do({ type: 'pullAway' }), null);
    return only(events, 'spilled').flatMap((e) => e.parties).reduce((n, p) => n + p.people, 0);
  };
  const [open, net] = [fallen(), fallen({ net: 1 })];
  assert.ok(open >= 5 && net >= 1 && net < open * 0.5, `${open}, ${net}`);
});

test('hovercraft skirt and ballroom floor: what you press out makes the next shoves soft and the doors free; what goes by itself does not', () => {
  const after = (parts: Record<string, number>, mine: boolean): Game => {
    const game = doughScene({ parts: { weld: 9, ...parts }, aboard: { regular: 9 }, line });
    shove(game);
    assert.ok((game.bus.sore['door'] ?? 0) > 0 && game.bus.next > 0);
    pressOut(game, 0.03, mine);
    return game;
  };
  const shock = (game: Game): number => shove(game, GOOD).shock;
  const plain = shock(after({}, true));
  const game = after({ skirt: 1 }, true);
  assert.ok(shock(game) < plain * 0.5 && shock(game) < plain * 0.6 && shock(game) > plain * 0.7, 'two of them');
  assert.ok(shock(after({ skirt: 1 }, false)) > plain * 0.9);
  const [waxed, not] = [after({ ballroom: 1 }, true), after({ ballroom: 1 }, false)];
  assert.ok(!waxed.bus.sore['door'] && waxed.bus.next === 0);
  assert.ok(not.bus.sore['door']! > 0 && not.bus.next > 0);
});

test('foghorn: after three perfect shoves in a row all conductors shove at once', () => {
  const game = doughScene({ parts: { weld: 9, crew: 3, foghorn: 1 }, line });
  const events = record(game);
  for (let i = 0; i < 3; i++) {
    assert.equal(only(events, 'mustered').length, 0);
    const done = shove(game, BEAT, { hold: 0.35 });
    assert.equal(done.grade, 'perfect');
  }
  const [e] = only(events, 'mustered');
  assert.deepEqual([e!.men, e!.from], [3, 'foghorn']);
  const crew = only(events, 'crew').filter((c) => c.together);
  assert.ok(crew.length === 3 && crew.every((c) => c.shove.quality > 0.8));
  // Without conductors it calls, and nobody comes.
  const alone = doughScene({ parts: { weld: 9, foghorn: 1 }, line });
  for (let i = 0; i < 3; i++) shove(alone, BEAT, { hold: 0.35 });
  assert.equal(alone.bus.trip.streak, 3);
});

test('soda siphon: two pockets that you bring together fizz, and that is paid with the fares; two that meet by themselves do not', () => {
  const meet = (parts: Record<string, number>, mine: boolean) => {
    const game = doughScene({ parts: { weld: 9, ...parts }, aboard: { regular: 9 }, line, pockets: [{ x: 0.3, y: 0.5, share: 0.05 }, { x: 0.31, y: 0.5, share: 0.04 }] });
    layerOf(game).pockets[1]!.mine = mine;
    const events = record(game);
    game.step(DT);
    const [e] = only(events, 'merged');
    return { coins: e!.coins, tips: game.worth.tips };
  };
  const fizz = meet({ siphon: 1 }, true);
  assert.ok(fizz.coins > 0 && Math.abs(fizz.tips - fizz.coins) <= 1, `${fizz.coins}, ${fizz.tips}`);
  assert.equal(meet({ siphon: 1 }, false).coins, 0);
  assert.equal(meet({}, true).coins, 0);
});

test('oven glove: the hand works while they breathe out, too, and nobody minds', () => {
  const push = (parts: Record<string, number>, at: number) => {
    const game = doughScene({ parts, aboard: { regular: 8 }, pockets: [{ x: 0.5, y: 0.5, share: 0.04 }] });
    stroke(game, at, [{ x: 0.58, y: 0.5 }, { x: 0.5, y: 0.5 }], 0.5);
    return { way: 0.5 - (game.belly!.pockets[0]?.x ?? 0), shock: game.bus.shock['knead'] ?? 0 };
  };
  const [bare, gloved, inhale] = [push({}, 0.72), push({ glove: 1 }, 0.72), push({}, 0.08)];
  assert.ok(gloved.way > 1.5 * bare.way && gloved.way > 0.6 * inhale.way, `${bare.way}, ${gloved.way}, ${inhale.way}`);
  assert.ok(bare.shock > 0.01 && gloved.shock === 0);
});

// On their own

const crewed = (parts: Record<string, number> = {}): Game => doughScene({ parts: { weld: 9, crew: 3, cord: 1, ...parts }, line });
const { after } = ACT2.parts.find((p) => p.id === 'cord')!.effects[0];

test('without a cord of their own the conductors wait for ever; with one they pull away when nobody has done anything for a while, again and again', () => {
  const without = crewed({ cord: 0 });
  const quiet = record(without);
  wait(without, 200);
  assert.equal(only(quiet, 'paid').length, 0);
  assert.equal(without.belly!.relief, null);

  const game = crewed();
  const events = record(game);
  assert.equal(game.belly!.relief, after);
  wait(game, after - 1);
  assert.equal(only(events, 'relief').length, 0);
  assert.ok(Math.abs(game.belly!.relief! - 1) < 0.05);
  wait(game, 240);
  const trips = only(events, 'paid');
  assert.ok(trips.length >= 4 && trips.length === only(events, 'relief').length, `${trips.length}`);
  assert.ok(trips.every((e) => e.receipt.total > 0 && !e.receipt.saved));
  assert.equal(only(events, 'burst').length + only(events, 'scream').length, 0);
  assert.equal(game.belly!.relief, 0);
  game.tamper((_s, w) => assert.deepEqual(faults(w), []));
});

test('whoever is there is never overruled: any command, a moving hand, or only a mouse that moves', () => {
  const always: ((game: Game, i: number) => void)[] = [
    (game) => void assert.equal(game.do({ type: 'here' }), null),
    (game, i) => {
      if (game.bus.phase === 'board') game.do({ type: 'knead', x: i % 2 ? 0.3 : 0.34, y: 0.1 });
    },
    (game) => void (game.do({ type: 'beginShove' }) ?? game.do({ type: 'aim', opening: null }) ?? game.do({ type: 'endShove' })),
  ];
  for (const [n, keep] of always.entries()) {
    const game = crewed();
    const events = record(game);
    for (let i = 0; i < 14; i++) {
      keep(game, i);
      wait(game, after - 5);
    }
    assert.equal(only(events, 'relief').length, 0, `${n}`);
  }
  // A hand that lies in the dough and does not move is asleep.
  const asleep = crewed();
  const events = record(asleep);
  for (let t = 0; t < after + 60; t += DT) {
    if (asleep.bus.phase === 'board' && !asleep.bus.hand) asleep.do({ type: 'knead', x: 0.3, y: 0.1 });
    asleep.step(DT);
  }
  assert.ok(only(events, 'relief').length >= 1);
});

test('their trips pay every ticket twice, but far less than yours; what you have begun pays what it is worth', () => {
  const plain = (parts = {}): number => {
    const game = crewed(parts);
    const events = record(game);
    stepUntil(game, () => only(events, 'paid').length > 0, 120);
    const { receipt } = only(events, 'paid')[0]!;
    return receipt.plain / receipt.people;
  };
  const game = crewed();
  const events = record(game);
  shove(game);
  const { worth } = game;
  assert.ok(worth.total > 0);
  stepUntil(game, () => only(events, 'paid').length > 0, 120);
  const mine = only(events, 'paid')[0]!.receipt;
  assert.ok(Math.abs(plain() / (mine.plain / mine.people) - 2) < 0.1);
});

test('with nobody hired, or nobody who may shove, the bus does not stand there all night', () => {
  const game = doughScene({ parts: { weld: 9, crew: 1, cord: 1 }, line });
  const events = record(game);
  wait(game, 300);
  assert.ok(only(events, 'relief').length >= 3);
});

test('a sack for the time away: nothing for a moment, more for longer, never as much as an evening of work, and only with the cord', () => {
  const back = (seconds: number, parts = {}, incomes = [900, 1000, 1100]) => {
    const game = crewed(parts);
    game.tamper((s) => ((s.stats.incomes = incomes), (s.money = 0)));
    const events = record(game);
    const no = game.do({ type: 'away', seconds });
    const [e] = only(events, 'sack');
    assert.equal(no === null, e !== undefined);
    assert.equal(game.state.money, e?.coins ?? 0);
    if (e) assert.ok(only(events, 'save').length === 1, 'and it is written down at once');
    return no ?? e!.coins;
  };
  assert.equal(back(AWAY.least - 1), 'not-now');
  assert.equal(back(NaN), 'not-now');
  assert.equal(back(-5), 'not-now');
  assert.equal(back(7200, { cord: 0 }), 'nothing-to-use');
  assert.equal(back(7200, {}, []), 'not-now');
  const [five, hour, night, week] = [300, 3600, 8 * 3600, 7 * 86_400].map((s) => back(s) as number) as [number, number, number, number];
  assert.ok(five > 0 && five < hour && hour < night && night === week, `${five}, ${hour}, ${night}, ${week}`);
  assert.ok(night > 5000 && night < 6 * 1000 + 1, 'about six trips');
  assert.equal(scene({ line, book: WHOLE }).do({ type: 'away', seconds: 9000 }), 'no-such-command', 'nobody works for you in Act I');
});

test('how long nobody has done anything is in the save, and an evening of version 5 goes on with nobody asleep', () => {
  const game = crewed();
  wait(game, after - 3);
  const read = Game.load(game.save(), WHOLE);
  assert.ok(read.ok);
  assert.deepEqual(read.game.state, game.state);
  assert.equal(read.game.belly!.relief, game.belly!.relief);

  for (const name of ['v5-hand-300', 'v5-ride-1200', 'v5-deep-9000']) {
    const old = Game.load(readFileSync(`src/core/save/old/${name}.txt`, 'utf8'), WHOLE);
    assert.ok(old.ok, name);
    const layer = layerOf(old.game);
    assert.ok(layer.idle === 0 && layer.palm === null && layer.pockets.every((p) => p.fly === 0), name);
    old.game.tamper((s, w) => ((s.parts['cord'] = 1), w.touch()));
    wait(old.game, 60);
    old.game.tamper((_s, w) => assert.deepEqual(faults(w), [], name));
  }
});

test('from nine hundred to three and a half thousand there is always something on the wall that is not a strip', () => {
  assert.ok(BOOK.parts.has('siphon'));
  const real = ACT2.parts.filter((p) => 'shown' in p && p.shown.best >= 660 && p.id !== 'strip');
  assert.ok(real.length >= 11, `${real.length}`);
  // Each is clearly dearer than the one before it, and none twice as dear: the next one is never far.
  const prices = real.map((p) => p.price[0]!).sort((a, b) => a - b);
  for (let i = 1; i < prices.length; i++) assert.ok(prices[i]! / prices[i - 1]! < 1.5, prices.join());
  // In the shape of the bus nothing plain among them.
  for (const p of real) assert.ok(p.effects.some((e) => e.type !== 'mod' || e.stat !== 'room'), p.id);
});
