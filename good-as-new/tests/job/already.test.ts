/**
 * Whoever mends before naming a price has given the better cards away. Everybody makes something else of it, and
 * nobody walks away from it.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { demirkuyu } from '../../src/content/people/index.ts';
import { runOf } from '../../src/sim/car/module.ts';
import { notice, still } from '../../src/sim/people/notice.ts';
import { TUNE } from '../../src/sim/people/tune.ts';
import type { PersonId } from '../../src/sim/index.ts';
import { tighten } from '../../tools/sim/hands.ts';
import { lookOver } from '../day/faults.ts';
import { HABITS } from '../day/habits.ts';
import { play } from '../day/play.ts';
import { cases, haggle, reader } from '../people/haggle.ts';
import { Scene } from '../people/scene.ts';
import { at, FAULTS } from '../people/shop.ts';
import { CUSTOMERS } from '../people/telling.ts';

const CAUSES = Object.keys(FAULTS);
const SEEDS = [1, 2, 3, 4];
const { seref } = TUNE.shake;

/** Everything that is wrong with it, mended properly. */
function mended(one: Scene): Scene {
  for (let tries = 0; tries < 4; tries++) for (const { mend } of lookOver(at(one.own, one.car))) mend();
  return one;
}

/** The same visit twice: you name your price, and in the second one it is done by then. */
function twice(who: PersonId, cause: string, seed: number, price: number): [before: Scene, after: Scene] {
  const [before, after] = [new Scene(who, cause, { seed }), new Scene(who, cause, { seed })];
  const slot = before.slot(cause);
  for (const one of [before, after]) one.look(slot);
  mended(after);
  for (const one of [before, after]) one.claim(slot, FAULTS[cause]!.action, price);
  return [before, after];
}

for (const cause of CAUSES) {
  test(`${cause}: it is quiet before you have named a price, and they say so`, () => {
    for (const seed of SEEDS) {
      const who = CUSTOMERS[(seed * 5 + CAUSES.indexOf(cause)) % CUSTOMERS.length]!;
      const [before, after] = twice(who, cause, seed, 60);
      assert.equal(before.find('deal.done_already'), undefined, `${who}, seed ${seed}: nothing is done yet`);
      const said = after.find('deal.done_already');
      assert.deepEqual([said?.gone, said?.uses], [after.job.signs[0]?.what ?? null, who !== 'hayri'], `${who}, seed ${seed}`);
      assert.equal(after.find('claim.believes') ?? after.find('claim.doubts'), undefined, 'nobody tells you to do what is done');
    }
  });
}

test('a belt that is only set again, or tied up with soap, is quiet too: whatever makes it go', () => {
  let quiet = 0;
  for (const who of CUSTOMERS) for (const seed of SEEDS) for (const does of ['sets', 'soaps'] as const) {
    const one = new Scene(who, 'belt_slack', { seed });
    if (does === 'sets') tighten(at(one.own, one.car), 11);
    else one.botch('belt_slack');
    const { signs: [came] } = one.job;
    if (came === undefined || still(came, notice(runOf(one.own.game as unknown as Parameters<typeof runOf>[0], one.car), demirkuyu.drivers[demirkuyu.people[who]!.driver ?? 'hayri']!, []))) continue;
    quiet++;
    one.claim('belt', 'adjust', 60);
    assert.ok(one.find('deal.done_already') !== undefined, `${who}, seed ${seed}, ${does}`);
  }
  assert.ok(quiet > SEEDS.length * CUSTOMERS.length, `${quiet}`);
});

test('whoever has only had it open and done it up again hears nothing of it', () => {
  for (const cause of CAUSES) {
    const one = new Scene('bayram', cause, { seed: 2 });
    const [bolt] = Object.entries(one.state.cars[one.car]!.bolts).find(([, { turn, missing }]) => !missing && turn >= 1)!;
    one.act({ type: 'bolt.turn', bolt, to: 0.2 }, { type: 'bolt.turn', bolt, to: 1 });
    one.claim(one.slot(cause), FAULTS[cause]!.action, 60);
    assert.equal(one.find('deal.done_already'), undefined, cause);
  }
});

test('they pay between a quarter and a third less, each their own share, and Hayri Bey pays', () => {
  const shares = new Set<string>();
  for (const who of CUSTOMERS) {
    const [before, after] = twice(who, 'lead_cracked', 1, 90);
    const [was, now] = [before.job.shake!.hidden, after.job.shake!.hidden];
    const less = 1 - now.limit / was.limit;
    if (who === 'hayri') assert.equal(less, 0);
    else assert.ok(less >= 0.249 && less <= 0.334, `${who}: ${less}`);
    shares.add(less.toFixed(2));
    assert.equal(now.patience, was.patience, who);
    assert.equal(after.find('shake.insulted') === undefined, before.find('shake.insulted') === undefined, who);
  }
  assert.ok(shares.size >= 5, [...shares].join(', '));
});

test('what Şeref calls the middle is fair all the same', () => {
  for (const who of CUSTOMERS) {
    const [, { job, own }] = twice(who, 'lead_cracked', 1, 110);
    job.shake!.hidden.patience = 50;
    while (job.stage === 'haggle' && job.shake!.middle === null) own.do({ type: 'job.shake', job: job.id, move: 'hold' });
    const { middle, theirs, hidden: { fair } } = job.shake!;
    assert.ok(middle !== null, `${who}: he never came`);
    assert.ok(middle >= Math.min(theirs, fair) && middle >= 0.96 * fair * (1 - seref) && middle <= 1.04 * fair * (1 + seref), `${who}: ${middle} for ${fair}`);
  }
});

test('nobody leaves because of it', () => {
  const all = cases(300, 7);
  for (const opening of [1, 1.2, 1.4]) {
    const left = all.filter((one) => haggle(one, opening, reader, true).got === 0 && haggle(one, opening, reader).got > 0);
    assert.deepEqual(left.map(({ id }) => id), [], `asked for ${opening}`);
  }
});

test('nothing left to begin with, and no second time you hear about it', () => {
  const [, one] = twice('bayram', 'lead_cracked', 1, 90);
  one.claim(one.slot('lead_cracked'), 'replace', 70);
  assert.equal(one.said().filter(({ line }) => line === 'deal.done_already').length, 1);
  one.do({ type: 'job.shake', job: one.job.id, move: 'clap', on: 'theirs' });
  assert.equal(one.find('shake.deal')!.done, true);
});

/** What you have done to it, and none of it has made it well. */
const NOT_WELL: Record<string, [cause: string, seed: number, does: (one: Scene) => void]> = {
  // The cracked one is somewhere else now, and is needed less there.
  'only rarer': ['lead_cracked', 3, (one) => {
    const [a, b] = [one.slot('lead_cracked'), 'lead_2'];
    one.act({ type: 'part.off', slot: a }, { type: 'part.off', slot: b });
    one.do({ type: 'part.swap', slot: a, with: b, car: one.car, by: 'you' });
    one.act({ type: 'part.on', slot: a }, { type: 'part.on', slot: b });
  }],
  'a belt on the bench squeals at nobody': ['belt_slack', 2, (one) => one.act({ type: 'part.off', slot: 'belt' })],
  'nor does an engine that doesn\'t start': ['belt_slack', 2, (one) => {
    one.act({ type: 'part.off', slot: 'lead_1' }, { type: 'part.on', slot: 'lead_1' });
    Object.assign(one.state.cars[one.car]!.battery, { charge: 0, health: 0 });
  }],
};

for (const [how, [cause, seed, does]] of Object.entries(NOT_WELL)) {
  test(`${how}: nobody calls that done`, () => {
    const one = new Scene('bayram', cause, { seed, days: 6 });
    does(one);
    one.claim(one.slot(cause), FAULTS[cause]!.action, 60);
    assert.equal(one.find('deal.done_already'), undefined);
    assert.ok(one.job.shake !== null, 'they begin to haggle as if nothing had happened');
  });
}

test('honest hands that work first lose between 15 and 30 % of what a day brings', () => {
  let [first, last] = [0, 0];
  for (const seed of [1, 2, 3]) {
    const [asks, works] = [false, true].map((one) => play({ ...HABITS.honest, slips: 0, first: one }, seed, { until: 5 }).own.game.state.jobs);
    last += asks!.reduce((sum, { paid }) => sum + paid, 0);
    first += works!.reduce((sum, { paid }) => sum + paid, 0);
    const left = (jobs: typeof asks) => jobs!.filter(({ outcome }) => outcome === 'left').length;
    assert.ok(left(works) <= left(asks), `seed ${seed}: ${left(works)} have left`);
    assert.ok(works!.filter(({ already }) => already).length >= 0.6 * works!.length, 'they hardly ever noticed');
  }
  const less = 1 - first / last;
  assert.ok(less >= 0.15 && less <= 0.3, `${(100 * less).toFixed(1)} %`);
});
