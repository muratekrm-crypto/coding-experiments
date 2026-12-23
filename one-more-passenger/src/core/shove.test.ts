import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Act } from './acts/act.ts';
import { stop } from './acts/stop.ts';
import type { PartDef } from './content.ts';
import { EXHALE } from './breath.ts';
import { FEEL } from './data/feel.ts';
import { makeRulebook } from './rulebook.ts';
import { BEAT, DT, FULL, GOOD, only, record, scene, shove, stepUntil, streetBus } from './testing.ts';

const line = Array.from({ length: 6 }, () => 'regular');

test('timing: on the beat is perfect, in the exhale good, on full lungs dull, and each costs more than the one before', () => {
  const at = (phase: number, hold = 0.3) => shove(scene({ aboard: { regular: 9 }, line }), phase, { hold });
  const [perfect, good, dull] = [at(BEAT), at(GOOD), at(FULL)];
  assert.deepEqual([perfect.grade, good.grade, dull.grade], ['perfect', 'good', 'dull']);
  assert.ok(perfect.shock < good.shock && good.shock * 3 < dull.shock);
  // Without a real hold it cannot be perfect, and it is rougher.
  const tap = at(BEAT, 0.1);
  assert.equal(tap.grade, 'good');
  assert.ok(tap.shock > good.shock && tap.charge < perfect.charge);
});

test('two people fit into one exhale, both on a beat, one after the other by hand', () => {
  const game = scene({ aboard: { regular: 6 }, line });
  const first = shove(game, BEAT);
  const { bar } = game.breath;
  const second = shove(game, 8 / 9, { hold: 0.22 });
  assert.equal(game.breath.bar, bar);
  assert.deepEqual([first.grade, second.grade, second.streak], ['perfect', 'perfect', 2]);
});

test('applause: every perfect shove brings coins at once, the more the longer the streak; a good one keeps it, a dull one ends it', () => {
  const game = scene({ line: ['regular', 'regular', 'auntie', ...line] });
  const coins = [1, 2, 3].map(() => shove(game, BEAT).applause);
  assert.ok(coins[0]! >= 1 && coins[1]! > coins[0]! && coins[2]! > 2 * coins[1]!, 'more from whoever pays more');
  const good = shove(game, EXHALE + 0.16);
  assert.deepEqual([good.grade, good.applause, good.streak], ['good', 0, 3]);
  assert.equal(shove(game, BEAT).streak, 4);
  const sum = game.bus.trip.applause;
  const dull = shove(game, FULL);
  assert.deepEqual([dull.applause, dull.streak], [0, 0]);
  assert.equal(shove(game, BEAT).streak, 1);
  const { worth } = game;
  assert.ok(sum > 0 && worth.applause > sum);
  assert.deepEqual([worth.tips, worth.perfect, worth.streak], [worth.applause, 5, 4]);
  // There is an end to it.
  const long = (streak: number): number => {
    const other = scene({ line });
    other.tamper((s) => (s.bus.trip.streak = streak));
    return shove(other, BEAT).applause;
  };
  assert.ok(long(5) < long(9));
  assert.equal(long(40), long(20));
});

test('the fuller the bus, the greater the shock', () => {
  const at = (n: number) => shove(scene({ aboard: { regular: n }, line })).shock;
  assert.ok(at(4) < at(8) && at(8) < at(12));
});

test('a quick tap goes through the least of a shove by itself', () => {
  const game = scene({ line });
  const events = record(game);
  assert.equal(game.do({ type: 'beginShove' }), null);
  assert.equal(game.do({ type: 'endShove' }), null);
  assert.equal(only(events, 'shoved').length, 0);
  assert.equal(game.do({ type: 'endShove' }), 'hand-empty');
  const t = game.state.time;
  stepUntil(game, () => !game.bus.hand);
  assert.ok(Math.abs(game.state.time - t - FEEL.hand.least) < 2 * DT);
  assert.equal(only(events, 'shoved').length, 1);
});

test('nobody holds forever: when the arm gives up they go in by themselves, and the button that is still down does nothing more', () => {
  const game = scene({ line });
  const events = record(game);
  const { people } = game.live();
  const t = game.state.time;
  assert.equal(game.do({ type: 'beginShove' }), null);
  stepUntil(game, () => !game.bus.hand);
  assert.ok(Math.abs(game.state.time - t - FEEL.hand.tired) < 2 * DT);
  assert.equal(only(events, 'shoved').length, 1);
  assert.equal(game.live().people, people + 1);
  for (let i = 0; i < 200; i++) game.step(DT);
  assert.equal(only(events, 'shoved').length, 1);
  assert.equal(game.do({ type: 'endShove' }), 'hand-empty');
});

test('whom and where: the first few in line may be chosen, any opening may be used, one at a time', () => {
  const game = scene({ line: line.slice(0, 4) });
  const [, second, third, fourth] = game.bus.queue;
  assert.equal(game.do({ type: 'beginShove', person: fourth!.id }), 'out-of-reach');
  assert.equal(game.do({ type: 'beginShove', person: 999 }), 'nobody');
  assert.equal(game.do({ type: 'beginShove', opening: 'chimney' }), 'no-such-opening');
  assert.equal(game.do({ type: 'beginShove', person: third!.id }), null);
  assert.equal(game.bus.hand!.party.id, third!.id);
  assert.ok(game.bus.hand!.reach > 0);
  assert.equal(game.do({ type: 'beginShove' }), 'hand-full');
  assert.equal(game.bus.queue.length, game.live().sheet.reach + 1, 'somebody else joins the queue');
  const far = scene({ line });
  far.do({ type: 'beginShove', opening: 'window' });
  assert.equal(far.bus.hand!.reach, FEEL.hand.carry);
  assert.equal(shove(scene({ line }), GOOD, { opening: 'window' }).opening, 'window');
  assert.ok(!game.bus.queue.some((p) => p.id === third!.id) && game.bus.queue.some((p) => p.id === second!.id));
});

test('carried to another opening the hold begins anew; let go in the air they go back in line', () => {
  const game = scene({ line });
  const { id } = game.bus.queue[0]!;
  game.do({ type: 'beginShove' });
  stepUntil(game, () => game.charge > 0.5);
  assert.equal(game.do({ type: 'aim', opening: 'window' }), null);
  assert.equal(game.charge, 0);
  assert.ok(game.bus.hand!.reach > 0);
  assert.equal(game.do({ type: 'aim', opening: 'chimney' }), 'no-such-opening');
  assert.equal(game.do({ type: 'aim', opening: null }), null);
  for (let i = 0; i < 100; i++) game.step(DT);
  assert.equal(game.charge, 0);
  assert.equal(game.do({ type: 'endShove' }), null);
  assert.equal(game.bus.hand, null);
  assert.equal(game.bus.queue[0]!.id, id);
  assert.equal(game.do({ type: 'aim', opening: 'door' }), 'hand-empty');
});

test('an opening is sore after a shove, another one is not, and it passes', () => {
  const game = scene({ aboard: { regular: 9 }, line });
  shove(game);
  assert.ok(game.tight('door') > game.tight('window') + 0.3);
  const again = shove(scene({ aboard: { regular: 9 }, line }), GOOD);
  const busy = scene({ aboard: { regular: 9 }, line });
  busy.tamper((s) => (s.bus.sore['door'] = 1.5));
  assert.ok(shove(busy, GOOD, { opening: 'window' }).shock < shove(scene({ aboard: { regular: 9 }, line }), GOOD).shock * 1.01);
  busy.tamper((s) => (s.bus.sore['door'] = 1.5));
  assert.ok(shove(busy, GOOD).shock > again.shock);
  const soon = game.tight('door');
  for (let i = 0; i < 5 / DT; i++) game.step(DT);
  assert.ok(game.tight('door') < soon - 0.3);
});

test('full lungs hold up the queue, the more so in a full bus', () => {
  const wait = (n: number, at: number): number => {
    const game = scene({ aboard: { regular: n }, line });
    shove(game, at);
    return game.bus.next;
  };
  assert.ok(Math.abs(wait(12, GOOD) - FEEL.hand.step) < 2 * DT);
  assert.ok(wait(12, FULL) > wait(12, GOOD) + 0.4);
  assert.ok(wait(12, FULL) > wait(2, FULL) + 0.3);
  // The next one can be taken meanwhile, but does not get there any sooner.
  const game = scene({ aboard: { regular: 12 }, line });
  shove(game, FULL);
  const { next } = game.bus;
  game.do({ type: 'beginShove' });
  assert.equal(game.bus.hand!.reach, next);
});

test('with more hands more go in at once, but into full lungs only the first', () => {
  const three = { 'second-hand': 1, 'wide-door': 1, plunger: 1 };
  const game = scene({ parts: three, line });
  const ids = game.bus.queue.slice(0, 3).map((p) => p.id);
  assert.equal(game.live().sheet.hands, 3);
  const good = shove(game);
  assert.deepEqual(good.parties.map((p) => p.id), ids);
  assert.equal(game.live().people, 3);
  const [first, bounced] = game.bus.queue;
  const dull = shove(game, FULL);
  assert.deepEqual(dull.parties.map((p) => p.id), [first!.id]);
  assert.equal(game.bus.queue[0]!.id, bounced!.id);
  assert.equal(game.bus.queue.length, game.live().sheet.reach + 3);
});

test('an act may hold somebody back, from every hand', () => {
  const strict: Act = { ...stop, allow: (_w, _s, _bus, party) => (party.kind === 'auntie' ? 'not-now' : null) };
  const conductor: PartDef = { id: 'conductor', name: '', about: '', price: [1], slot: 'body', effects: [{ type: 'conductor', bars: 1, quality: 1, upTo: 1 }] };
  const book = makeRulebook([{ ...strict, content: { ...stop.content, parts: [...stop.content.parts, conductor] } }]);
  const people = ['regular', 'auntie', 'regular', 'auntie'];
  const game = scene({ book, line: people, parts: { 'second-hand': 1 } });
  assert.equal(game.do({ type: 'beginShove', person: game.bus.queue[1]!.id }), 'not-now');
  assert.deepEqual(shove(game).parties.map((p) => p.kind), ['regular']);
  const alone = scene({ book, line: people, parts: { conductor: 1 } });
  stepUntil(alone, () => alone.live().people === 3);
  assert.ok(alone.bus.riders.every((p) => p.kind === 'regular'));
});

test('what a shove will cost can be known beforehand, to the last digit', () => {
  for (const [parts, at] of [[{}, GOOD], [{}, FULL], [{ 'second-hand': 1, sill: 1 }, BEAT]] as const) {
    const game = scene({ aboard: { regular: 8, auntie: 1 }, parts, line: ['wrestler', 'regular', 'auntie', 'regular'] });
    let risk = 0;
    game.events.on('shoved', () => assert.ok(Math.abs(game.strain() - risk) < 0.02, `${game.strain()} is not ${risk}`));
    game.do({ type: 'beginShove' });
    stepUntil(game, () => game.charge > 0.6 && Math.abs(game.breath.phase - at) < 0.01);
    const before = JSON.stringify(game.state);
    risk = game.risk;
    assert.equal(JSON.stringify(game.state), before, 'asking changes nothing');
    game.do({ type: 'endShove' });
    assert.ok(risk > 0);
  }
});

test('the hand may take hold while the last walk-ons go in, and not on the way', () => {
  const game = scene({ line });
  shove(game);
  assert.equal(game.do({ type: 'pullAway' }), null);
  assert.equal(game.do({ type: 'beginShove' }), 'not-now');
  stepUntil(game, () => game.bus.phase === 'arrive');
  assert.equal(game.do({ type: 'beginShove' }), null);
  assert.ok(Math.abs(game.bus.hand!.reach - FEEL.time.arrive) < 2 * DT);
  stepUntil(game, () => game.charge > 0);
  assert.equal(streetBus(game).phase, 'board');
});
