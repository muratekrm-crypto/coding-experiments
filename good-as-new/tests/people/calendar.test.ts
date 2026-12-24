/** What cars, jobs and people do for the calendar (`src/sim/day`): doors it may open that nobody else needs. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameEvent, PersonId } from '../../src/sim/index.ts';
import { at, DRY, FAULTS, jobOn, shop } from './shop.ts';
import type { Shop } from './shop.ts';

/** Somebody comes with a slack belt. */
function comes(who: PersonId, seed = 1): Shop {
  const own = shop(seed);
  own.do({ type: 'car.arrive', car: { id: 'their car', model: 'keklik', owner: who, odo: 80_000 } });
  own.do({ type: 'car.break', car: 'their car', cause: 'belt_slack' });
  return own;
}
const heard = <T extends GameEvent['type']>(own: Shop, type: T) => own.heard.filter((event) => event.type === type) as Extract<GameEvent, { type: T }>[];
const drive = (own: Shop, days: number, driver: string, rain = 0): void =>
  own.do({ type: 'car.age', car: 'their car', days, driver, weather: rain === 0 ? DRY : [{ day: 14, night: 8, rain }] });

test('what others have settled nobody shakes hands about', () => {
  const own = comes('gulizar');
  own.do({ type: 'job.open', car: 'their car', agreed: { slot: 'oil_filter', action: 'replace', grade: 'original', price: 30 } });
  const job = jobOn(own.game, 'their car');
  assert.deepEqual([job.stage, job.price, job.claim?.slot], ['work', 30, 'oil_filter']);
  assert.equal(heard(own, 'job.shaken').length, 0);
});

test('while the clock stands aside work takes nobody’s time', () => {
  const own = comes('gulizar');
  const { clock } = own.game.state;
  const { minute } = clock;
  const hands = at(own, 'their car');
  own.do({ type: 'clock.aside', on: true });
  FAULTS['belt_slack']!.mend(hands, 'belt');
  assert.equal(clock.minute, minute);
  own.do({ type: 'clock.aside', on: false });
  assert.ok(!('aside' in clock), 'and leaves no trace in what is saved');
  own.do({ type: 'job.open', car: 'their car' });
  assert.ok(clock.minute > minute);
});

/** Bayram pays for a belt and gets soap on the old one. */
function patched(own: Shop): number {
  own.do({ type: 'job.open', car: 'their car' });
  const job = jobOn(own.game, 'their car');
  own.do({ type: 'job.near', job: job.id, who: job.who, here: false });
  own.do({ type: 'job.claim', job: job.id, slot: 'belt', action: 'replace', price: 60 });
  while (job.stage === 'haggle') own.do({ type: 'job.shake', job: job.id, move: 'give' });
  FAULTS['belt_slack']!.botch(at(own, 'their car'), 'belt');
  own.do({ type: 'job.hand', job: job.id, say: 'new' });
  assert.equal(job.stage, 'done');
  return job.id;
}

test('whoever left it at “sorry” comes again when the same patch gives up', () => {
  const own = comes('hayri');
  const id = patched(own);
  const job = own.game.state.jobs.find((one) => one.id === id)!;
  own.do({ type: 'job.amends', job: id, how: 'sorry' });
  assert.equal(job.outcome, 'settled');
  for (let day = 0; day < 30 && own.game.state.desk.due.length === 0; day++) {
    drive(own, 1, 'fikret', 0.8);
    own.do({ type: 'clock.sleep' });
  }
  assert.equal(own.game.state.cars['their car']!.parts['belt']!.patch?.life, 0);
  assert.equal(own.game.state.desk.due[0]?.job, id);
  assert.notEqual(job.outcome, 'settled');
});

test('whoever has had it done elsewhere has nothing to say to you any more', () => {
  const own = comes('bayram');
  patched(own);
  for (let day = 0; day < 30 && own.game.state.desk.due.length === 0; day++) {
    drive(own, 1, 'fikret', 0.8);
    own.do({ type: 'clock.sleep' });
  }
  assert.equal(own.game.state.desk.due.length, 1);
  own.do({ type: 'job.away', car: 'their car' });
  assert.deepEqual([own.game.state.desk.due, own.game.state.desk.roads['their car']], [[], undefined]);
});

test('what you left loose comes off in the next street, and they are back the same day', () => {
  const own = comes('gulizar');
  own.do({ type: 'job.open', car: 'their car' });
  const job = jobOn(own.game, 'their car');
  own.do({ type: 'job.claim', job: job.id, slot: 'belt', action: 'replace', price: 60 });
  while (job.stage === 'haggle') own.do({ type: 'job.shake', job: job.id, move: 'give' });
  FAULTS['belt_slack']!.mend(at(own, 'their car'), 'belt');
  const { cars } = own.game.content;
  const [bolt] = Object.entries(cars['keklik']!.bolts).find(([, { holds }]) => holds.includes('alternator'))!;
  own.do({ type: 'bolt.turn', car: 'their car', by: 'you', bolt, to: 0.12 });
  own.do({ type: 'job.hand', job: job.id, say: 'new' });
  if (job.stage !== 'done') own.do({ type: 'job.hand', job: job.id, say: 'free' });
  own.do({ type: 'job.rattle', job: job.id });
  const [due] = own.game.state.desk.due;
  assert.deepEqual([due?.about, due?.day], ['loose', own.game.state.clock.day]);
  own.do({ type: 'job.open', car: 'their car', how: 'wheels' });
  assert.equal(jobOn(own.game, 'their car').back, job.id);
});
