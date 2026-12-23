import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Game } from './game.ts';
import { DT, record, scene, shove, stepUntil } from './testing.ts';

test('long steps are cut, no step at all does nothing', () => {
  const [a, b] = [Game.start(1), Game.start(1)];
  a.step(1);
  for (let i = 0; i < 20; i++) b.step(1 / 20);
  assert.equal(a.save(), b.save());
  const before = a.save();
  for (const dt of [0, -1, NaN]) a.step(dt);
  assert.equal(a.save(), before);
});

test('events come after the fact and in order, and a listener may give commands', () => {
  const game = scene({ aboard: { regular: 5 }, line: ['regular', 'regular', 'regular', 'regular'] });
  const order: string[] = [];
  game.events.on('shoved', (e) => {
    assert.ok(game.bus.riders.some((p) => p.id === e.shove.parties[0]!.id));
    order.push('shoved');
    assert.equal(game.do({ type: 'pullAway' }), null);
    order.push('answered');
  });
  game.events.on('paid', () => order.push('paid'));
  game.events.on('record', () => order.push('record'));
  shove(game);
  assert.deepEqual(order, ['shoved', 'answered', 'record', 'paid']);
});

test('a listener that fails does not stop the ones after it for good', () => {
  const game = scene({ line: ['regular', 'regular', 'regular', 'regular'] });
  const off = game.events.on('took', () => {
    throw new Error('view is broken');
  });
  assert.throws(() => game.do({ type: 'beginShove' }), /view is broken/);
  off();
  const events = record(game);
  game.do({ type: 'endShove' });
  stepUntil(game, () => events.some((e) => e.type === 'shoved'));
});

test('whoever watches can stop', () => {
  const game = scene({ line: ['regular'] });
  let n = 0;
  const off = game.watch(() => n++);
  shove(game);
  assert.ok(n > 0);
  off();
  n = 0;
  shove(game);
  assert.equal(n, 0);
});

test('what the bus is worth is what it pays', () => {
  const game = scene({ aboard: { regular: 7, auntie: 1 }, line: ['regular', 'student'] });
  shove(game);
  const { worth } = game;
  let paid = 0;
  game.events.on('paid', (e) => (paid = e.receipt.total));
  game.step(DT);
  game.do({ type: 'pullAway' });
  assert.equal(paid, worth.total);
  assert.equal(game.state.money, paid);
});
