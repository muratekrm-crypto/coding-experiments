/** "Another coil?" Whoever has paid for a new part remembers which. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameEvent, Grade } from '../../src/sim/index.ts';
import { renew } from '../../tools/sim/hands.ts';
import { at, giveBack, nights } from '../people/shop.ts';
import type { Shop } from '../people/shop.ts';
import { after, of, promised, street, things } from './street.ts';

const SLOT = 'coil';

/** Somebody pays for a new coil. `really`: it is changed as well. `bad`: there was something wrong with the old one, for everybody to see. */
function sells(own: Shop, { really = true, bad = false, give = 'cloth' as 'cloth' | 'gone' } = {}): GameEvent[] {
  const before = own.heard.length;
  const car = 'adems';
  if (own.game.state.cars[car] === undefined) own.do({ type: 'car.arrive', car: { id: car, model: 'keklik', owner: 'adem', odo: 60_000 } });
  // What anybody can see on a coil is how black it is.
  Object.assign(own.game.state.cars[car]!.parts[SLOT]!, { damage: bad ? 0.7 : 0, dirt: bad ? 0.8 : 0.1, wear: 0.1 });
  const { job } = promised(own, 'adem', SLOT, 90);
  own.do({ type: 'job.near', job, who: 'adem', here: false });
  if (really) {
    own.do({ type: 'trade.go', to: 'nurten' });
    own.do({ type: 'trade.buy', what: { kind: SLOT, grade: 'original' satisfies Grade } });
    own.do({ type: 'trade.go', to: null });
    renew(at(own, car), SLOT);
  }
  const old = own.game.state.jobs.find(({ id }) => id === job)!.old;
  if (old?.how === 'asked') own.do({ type: 'job.old_part', job, give });
  own.do({ type: 'job.near', job, who: 'adem', here: true });
  giveBack(own, job, 'new');
  return own.heard.slice(before);
}

function shop(seed = 1): Shop {
  const own = street(seed);
  own.do({ type: 'money.move', amount: 1000, what: 'tin' });
  // Nobody who trusts you asks for an old part. The first time.
  own.game.state.people['adem']!.word = 0.95;
  own.game.state.people['adem']!.hands = 0.95;
  return own;
}
const outs = (events: readonly GameEvent[]) => of(events, 'truth.out').filter(({ who }) => who === 'adem');

test('the first one nobody asks about, and the second one they do', () => {
  const own = shop();
  assert.equal(of(sells(own), 'job.again').length, 0);
  nights(own, 5);
  const [again] = of(sells(own), 'job.again');
  assert.deepEqual([again!.who, again!.part, again!.days, again!.times], ['adem', 'coil', 5, 2]);
  assert.ok(again!.paid > 0);
});

test('there is nothing wrong with the old one, and that was a lie, both times', () => {
  const own = shop();
  assert.equal(outs(sells(own)).length, 0, 'the first time nobody notices');
  nights(own, 5);
  const seen = outs(sells(own));
  assert.deepEqual(seen.map(({ what, job }) => [job, what]), [[2, ['needless']], [1, ['needless']]]);
});

test('Hayri Bey only says what a lot of coils a car needs, and thanks you for both', () => {
  const own = street();
  own.do({ type: 'car.arrive', car: { id: 'hayris', model: 'keklik', owner: 'hayri', odo: 60_000 } });
  const claims = (): GameEvent[] => {
    const before = own.heard.length;
    const { job } = promised(own, 'hayri', SLOT, 60);
    own.do({ type: 'job.near', job, who: 'hayri', here: false });
    giveBack(own, job, 'new');
    return own.heard.slice(before);
  };
  claims();
  nights(own, 5);
  const events = claims();
  assert.deepEqual(of(events, 'job.again').map(({ times, asks }) => [times, asks]), [[2, false]]);
  assert.deepEqual([of(events, 'job.old_part').length, of(events, 'truth.out').length], [0, 0]);
});

test('without an old one to show it is no better', () => {
  const own = shop();
  sells(own, { really: false });
  nights(own, 5);
  const seen = outs(sells(own, { really: false, give: 'gone' }));
  assert.deepEqual(seen.map(({ what }) => what), [['unchanged'], ['unchanged']]);
});

test('whoever really had to change it again shows it, and that is that', () => {
  const own = shop();
  sells(own, { bad: true });
  nights(own, 5);
  const events = sells(own, { bad: true });
  assert.equal(of(events, 'job.again').length, 1, 'they ask all the same');
  assert.deepEqual(of(events, 'job.old_part').map(({ give, plain }) => [give, plain]), [['cloth', true]]);
  assert.deepEqual(outs(events), []);
});

test('and when every decent shop\'s word has run out it is only a part that has worn out', () => {
  const own = shop();
  sells(own);
  own.do({ type: 'clock.sleep', days: 70 });
  assert.equal(of(sells(own), 'job.again').length, 0);
});

test('whoever asks for the old part takes it home', () => {
  const own = shop();
  sells(own);
  nights(own, 5);
  const before = things(own, 'box', SLOT).length;
  const events = sells(own);
  assert.deepEqual(of(events, 'thing.gone').map(({ to, kind }) => [to, kind]), [['adem', 'coil']]);
  assert.equal(things(own, 'box', SLOT).length, before, 'and the box gets nothing');
  assert.equal(after(own, { type: 'clock.sleep' }).filter(({ type }) => type === 'thing.gone').every((event) => event.type === 'thing.gone' && event.to !== 'adem'), true);
});
