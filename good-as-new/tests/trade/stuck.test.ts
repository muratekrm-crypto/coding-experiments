/** Nobody is ever stuck, and the way out has a face. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { market } from '../../src/content/stock.ts';
import type { SlotId, WayOn } from '../../src/sim/index.ts';
import { sendOff } from '../people/shop.ts';
import type { Shop } from '../people/shop.ts';
import { after, lay, of, promised, street, things, tradeOf } from './street.ts';

/** Nothing in the tin, and nobody in this street would write your name down. */
function poor(seed = 1): Shop {
  const own = street(seed);
  own.do({ type: 'money.move', amount: -own.game.state.money, what: 'tin' });
  for (const one of Object.values(own.game.state.people)) one.word = Math.min(one.word, 0.45);
  return own;
}
const ways = (own: Shop): WayOn['how'][] => (tradeOf(own).stuck?.ways ?? []).map(({ how }) => how);

const SLOTS: readonly SlotId[] = Object.entries(market.cars['keklik']!.slots)
  .filter(([, { kind }]) => market.prices.kinds[kind] !== undefined && market.prices.labour[market.prices.kinds[kind]!.fit] < 400).map(([slot]) => slot);

test('whatever has been promised, with nothing in the tin there is a way on', () => {
  const own = poor();
  const { car, job } = promised(own, 'adem', 'water_pump', 100);
  const visit = own.game.state.jobs.find(({ id }) => id === job)!;
  let asked = 0;
  for (const slot of SLOTS) {
    const { kind } = own.game.state.cars[car]!.parts[slot]!;
    if (things(own, 'shelf', kind).length > 0) continue;
    asked++;
    Object.assign(visit.claim!, { slot, part: kind });
    // Somebody drops a coin, and picks it up again.
    for (const amount of [1, -1]) own.do({ type: 'money.move', amount, what: 'tin' });
    const { stuck } = tradeOf(own);
    assert.deepEqual([stuck?.slot, stuck?.kind], [slot, kind]);
    assert.ok(stuck!.ways.length > 0, `nobody knows what to do about a ${kind}`);
    for (const { who } of stuck!.ways) assert.ok(market.people[who] !== undefined, `${who} has no face`);
  }
  assert.ok(asked > 40, `${asked}`);
});

test('it stands in the state as long as it is so, and is said once', () => {
  const own = poor();
  const before = own.heard.length;
  promised(own, 'adem', 'water_pump', 100);
  assert.equal(of(own.heard.slice(before), 'trade.stuck').length, 1);
  assert.equal(of(after(own, { type: 'money.move', amount: 5, what: 'tin' }), 'trade.stuck').length, 0, 'five lira change nothing');
  own.do({ type: 'money.move', amount: 100, what: 'tin' });
  assert.equal(tradeOf(own).stuck, null);
});

test('each way is there when it is really there', () => {
  const own = poor();
  promised(own, 'adem', 'water_pump', 100);
  assert.ok(ways(own).includes('ahead') && !ways(own).includes('book') && !ways(own).includes('mend'));
  for (const one of Object.values(own.game.state.people)) one.word = 0.9;
  lay(own, 'water_pump', {});
  own.do({ type: 'money.move', amount: 25, what: 'tin' });
  assert.deepEqual(ways(own).slice(0, 3), ['book', 'used', 'mend']);
});

test('"could you pay for the part first?" It comes off the bill in the end', () => {
  const own = poor();
  const { job } = promised(own, 'adem', 'coil', 90);
  const { price } = own.game.state.jobs.find(({ id }) => id === job)!;
  const [ahead] = of(after(own, { type: 'job.ahead', job }), 'job.ahead');
  assert.deepEqual([ahead!.who, ahead!.amount, own.game.state.money], ['adem', 45, 45]);
  assert.equal(tradeOf(own).stuck, null, 'and there is enough for the part');
  assert.throws(() => own.do({ type: 'job.ahead', job }));
  own.do({ type: 'job.near', job, who: 'adem', here: false });
  own.do({ type: 'job.hand', job, say: 'new' });
  if (own.game.state.jobs[0]!.stage !== 'done') own.do({ type: 'job.hand', job, say: 'new' });
  assert.equal(own.game.state.jobs[0]!.stage, 'done');
  assert.equal(own.game.state.money, own.game.state.jobs[0]!.paid);
  assert.ok(own.game.state.jobs[0]!.paid <= price!);
});

test('and if nothing comes of it they get it back, as far as it is there', () => {
  const own = poor();
  const { job } = promised(own, 'adem', 'coil', 90);
  own.do({ type: 'job.ahead', job });
  own.do({ type: 'money.move', amount: -10, what: 'part' });
  sendOff(own, job);
  assert.equal(own.game.state.jobs[0]!.outcome, 'left');
  assert.equal(own.game.state.money, 0);
});
