/** Going home: whoever hears that nothing is wrong goes, and a car that doesn't start leaves the way it came. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameEvent, How } from '../../src/sim/index.ts';
import { beside } from '../../src/sim/job/ears.ts';
import { runOf } from '../../src/sim/car/module.ts';
import { visit, week, Yard } from '../day/yard.ts';
import { Scene } from '../people/scene.ts';
import { FAULTS } from '../people/shop.ts';
import { CUSTOMERS } from '../people/telling.ts';

const SEEDS = [1, 2, 3];
type Of<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;
const last = <T extends GameEvent['type']>(one: Scene, type: T): Of<T> | undefined => one.own.heard.findLast((event): event is Of<T> => event.type === type);

const wait = (one: Scene, seconds: number): void => {
  one.own.game.tick(seconds);
  one.own.game.drain();
};

test('whoever hears that nothing is wrong, and believes it, goes home, and pays for the look if there was a price', () => {
  for (const who of CUSTOMERS) for (const seed of SEEDS) for (const price of [0, 10]) {
    const one = new Scene(who, null, { seed });
    one.claim(null, 'nothing', price);
    if (one.job.stage !== 'work') continue;
    const at = `${who}, seed ${seed}, for ${price}`;
    assert.ok(one.find('claim.relieved') !== undefined, at);
    wait(one, 3);
    assert.equal(one.job.stage, 'work', `${at}: there is time for a word of yours`);
    wait(one, 4);
    assert.equal(one.job.stage, 'done', at);
    assert.deepEqual([one.job.paid, one.job.outcome, last(one, 'job.handed')?.alone, one.job.lied], [one.job.price, 'running', true, undefined], at);
    assert.equal(one.find('hand.takes'), undefined, `${at}: nobody answers what you haven't said`);
  }
});

for (const cause of Object.keys(FAULTS)) {
  test(`${cause}: whoever stays after "nothing is wrong" has said why`, () => {
    for (const [i, who] of CUSTOMERS.entries()) {
      const seed = SEEDS[i % SEEDS.length]!;
      const one = new Scene(who, cause, { seed, first: (it) => { it.person.word = 0.95; } });
      one.claim(null, 'nothing', 0);
      const relieved = one.find('claim.relieved') !== undefined;
      const said = one.said().length;
      wait(one, 10);
      if (one.job.stage === 'done') continue;
      assert.ok(!relieved || one.said().length > said, `${who}, seed ${seed}: stands there and says nothing`);
      // Either way there is a way out: your word, or another look.
      one.say('free');
      assert.equal(one.job.stage, 'done');
    }
  });
}

test('nobody watches you work for ten minutes first', () => {
  const one = new Scene('fikret', null);
  one.claim(null, 'nothing', 0);
  one.do({ type: 'clock.wait', minutes: 10 });
  assert.equal(one.job.stage, 'done');
});

test('whoever hears a price after all doesn\'t go', () => {
  const one = new Scene('hayri', 'belt_slack', { first: (it) => { it.person.word = 0.95; } });
  one.claim(null, 'nothing', 0);
  one.claim(one.slot('belt_slack'), 'replace', 30);
  wait(one, 20);
  assert.notEqual(one.job.stage, 'done');
});

/** Every way out of here there is. What each of them ends in: with your word on it, without one, or on the hook. */
const WAYS: Record<string, (one: Scene) => void> = {
  'no deal': (one) => { for (let asked = 0; asked < 4 && one.job.stage !== 'done'; asked++) one.do({ type: 'job.off', job: one.job.id }); },
  'no charge': (one) => one.say('free'),
  fetched: (one) => one.do({ type: 'job.off', job: one.job.id, towed: true }),
};

const starts = (one: Scene): boolean => beside(runOf(one.own.game as unknown as Parameters<typeof runOf>[0], one.car)).runs;
/** Not a spark left in it. */
const flat = (one: Scene): void => {
  one.do({ type: 'car.wish', car: one.car, by: one.who, wish: 'stop' });
  wait(one, 5);
  Object.assign(one.state.cars[one.car]!.battery, { charge: 0, health: 0 });
};

for (const [name, go] of Object.entries(WAYS)) {
  test(`${name}: what starts drives, and what doesn't leaves the way it came`, () => {
    for (const cause of [null, ...Object.keys(FAULTS)]) for (const came of ['wheels', 'pushed', 'towed'] as const) for (const dead of [false, true]) {
      const one = new Scene('fikret', cause, { seed: 2 });
      if (came !== 'wheels') one.job.how = came;
      if (dead) flat(one);
      const runs = starts(one);
      assert.ok(!dead || !runs);
      go(one);
      const how: How = runs ? 'wheels' : came === 'pushed' ? 'pushed' : 'towed';
      assert.equal(one.job.stage, 'done');
      assert.equal((last(one, 'job.left') ?? last(one, 'job.handed'))!.how, how, `${cause}, came ${came}, ${dead ? 'dead' : 'as it is'}`);
    }
  });
}

test('whoever has said no hears no price any more, and says what they are waiting for', () => {
  for (const who of CUSTOMERS) {
    const one = new Scene(who, 'belt_slack');
    one.act({ type: 'part.off', slot: 'belt' });
    one.do({ type: 'job.off', job: one.job.id });
    assert.equal(one.job.going, 'apart', who);
    for (const price of [60, 40, 20]) one.claim('belt', 'replace', price);
    assert.deepEqual(one.said().filter(({ line }) => line.startsWith('claim.') || line === 'also.declines').map(({ line }) => line), Array(3).fill('claim.only_car'), who);
    assert.equal(one.find('claim.only_car')!.apart, true);
    assert.deepEqual([one.job.shake, one.job.price], [null, null], `${who} still has a hand out`);
    // And as soon as it is in one piece they are off.
    one.act({ type: 'part.on', slot: 'belt' });
    wait(one, 1);
    assert.equal(one.job.stage, 'done', who);
  }
});

test('half a car is fetched on the hook', () => {
  const one = new Scene('hayri', null);
  one.job.how = 'pushed';
  one.act({ type: 'part.off', slot: 'plug_1' });
  WAYS['fetched']!(one);
  assert.equal(last(one, 'job.left')!.how, 'towed');
});

test('whoever is sent away at the gate goes as they came, and the day says so', () => {
  for (const how of ['wheels', 'pushed', 'towed'] as const) for (const dead of [false, true]) {
    const yard = new Yard(week([visit('fikret', 'taxi', { causes: ['points_worn'], how })])).begin();
    if (dead) yard.state.cars['taxi']!.battery.charge = 0;
    const { id } = yard.at('door')!;
    yard.do({ type: 'day.later', visit: id });
    assert.equal(yard.heard('day.gone').at(-1)!.how, !dead ? 'wheels' : how === 'pushed' ? 'pushed' : 'towed', `${how}, ${dead}`);
  }
});

test('and once it has been over the pit the day says the same as the job', () => {
  const yard = new Yard(week([visit('fikret', 'taxi', { causes: ['points_worn'], how: 'pushed' })])).begin();
  const job = yard.greet();
  yard.state.cars['taxi']!.battery.charge = 0;
  for (let asked = 0; asked < 4 && job.stage !== 'done'; asked++) yard.do({ type: 'job.off', job: job.id });
  assert.deepEqual([yard.heard('job.left').at(-1)!.how, yard.heard('day.gone').at(-1)!.how], ['pushed', 'pushed']);
});
