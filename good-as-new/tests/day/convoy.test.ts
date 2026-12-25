/** Somebody gets married at five, and what their car does at six is up to the car. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { demirkuyu } from '../../src/content/people/index.ts';
import { slice, whole } from '../../src/content/days.ts';
import { createGame } from '../../src/sim/index.ts';
import type { Command, GameEvent, Visit } from '../../src/sim/index.ts';
import { fill, renew, takeOff } from '../../tools/sim/hands.ts';
import { at, shop } from '../people/shop.ts';
import type { Shop } from '../people/shop.ts';

const HOSE = 'hose_bottom';
const CAR = 'ribbon';

/** Her afternoon, in this weather. */
function afternoon(degrees: number, rain: number, seed = 1): { own: Shop; job: Visit; act: (command: object) => void } {
  const plan = { ...slice, days: [{ ...slice.days[1]!, on: 1, room: 1 }], sky: slice.sky.map((one) => ({ ...one, day: degrees, night: degrees - 6, rain })) };
  const own = shop(seed, createGame({ ...demirkuyu, plan }, seed));
  own.do({ type: 'day.begin' });
  own.do({ type: 'day.rest' });
  own.game.tick(1 / 60);
  own.game.drain();
  const { id } = own.game.state.days.callers.find(({ stage }) => stage === 'door')!;
  own.do({ type: 'day.greet', visit: id });
  return { own, job: own.game.state.jobs.at(-1)!, act: (command) => own.do({ car: CAR, by: 'you', ...command } as Command) };
}

/** Until she goes, and then the half hour. */
function passes({ game, do: send, heard }: Shop): Extract<GameEvent, { type: 'convoy.passed' }> {
  for (let tries = 0; tries < 200 && game.state.days.convoy === undefined; tries++) {
    send({ type: 'clock.wait', minutes: 1 });
    for (let i = 0; i < 6 * 60; i++) game.tick(1 / 60);
    game.drain();
  }
  send({ type: 'day.convoy' });
  return heard.findLast((event) => event.type === 'convoy.passed')!;
}

const WAYS: Record<string, { how: 'runs' | 'steams'; patch: 'holds' | null; does: (hands: ReturnType<typeof afternoon>) => void }> = {
  'as it came': { how: 'steams', patch: null, does: () => {} },
  'a new hose': { how: 'runs', patch: null, does: ({ own }) => {
    renew(at(own, CAR), HOSE);
    fill(at(own, CAR), 'coolant');
  } },
  'tape, on a hose that has been wiped': { how: 'runs', patch: 'holds', does: ({ act }) => {
    act({ type: 'car.wipe', region: HOSE, care: 0.9 });
    act({ type: 'part.clean', slot: HOSE, care: 0.8 });
    act({ type: 'patch.put', slot: HOSE, material: 'tape', place: 'tube', care: 0.7 });
  } },
  'the lid off, and water': { how: 'runs', patch: null, does: ({ own }) => fill(at(own, CAR), 'coolant') },
};

for (const [degrees, rain] of [[14, 1], [24, 0], [0, 0]] as const) for (const [name, { how, patch, does }] of Object.entries(WAYS)) {
  test(`at ${degrees} degrees, ${rain > 0 ? 'in the rain' : 'dry'}, ${name}: it ${how}`, () => {
    const hands = afternoon(degrees, rain);
    // On the way to you there was nothing the matter but the noise.
    assert.deepEqual(hands.job.signs.map(({ what }) => what), ['noise']);
    does(hands);
    const past = passes(hands.own);
    assert.deepEqual([past.how, past.patch, past.tins], [how, patch, true]);
    assert.equal(past.bouquet, how === 'runs' ? 'now' : null);
  });
}

test('she goes at four, with it or without, and whoever has told her about the water finds flowers in the morning', () => {
  const { own, job } = afternoon(14, 1);
  own.do({ type: 'job.ask', job: job.id, ask: 'whose', thing: 'tins' });
  own.do({ type: 'job.claim', job: job.id, slot: null, action: 'nothing', price: 0 });
  own.do({ type: 'job.hand', job: job.id, say: 'more', slot: HOSE });
  const past = passes(own);
  assert.deepEqual([past.how, past.warned, past.bouquet], ['steams', true, 'morning']);
  own.do({ type: 'day.end' });
  assert.equal(own.game.state.days.convoy!.past!.bouquet, 'morning');
});

test('nobody lets go of her at a quarter to, and at four she is off by herself', () => {
  const { own, job } = afternoon(14, 1);
  passes(own);
  const [gone] = own.heard.filter((event) => event.type === 'job.left' || event.type === 'job.handed');
  assert.ok(gone !== undefined && job.stage === 'done');
  const { minute } = own.game.state.clock;
  assert.ok(minute >= 18 * 60, `${minute}`);
  assert.throws(() => own.do({ type: 'day.convoy' }), /Nobody is coming past/);
});

test('what lies on your cloth at four stays with you, and she goes on foot', () => {
  const { own, job } = afternoon(14, 1);
  takeOff(at(own, CAR), 'belt');
  own.do({ type: 'clock.wait', minutes: 16 * 60 - own.game.state.clock.minute });
  for (let i = 0; i < 60; i++) own.game.tick(1 / 60);
  own.game.drain();
  assert.deepEqual([job.stage, job.near, own.game.state.days.convoy], ['talk', [], undefined]);
  assert.equal(own.game.state.days.callers.find(({ who }) => who === 'bride')!.stays, true);
  assert.equal(own.heard.filter((event) => event.type === 'day.overnight').length, 1);
  // Nobody has to be there for you to shut.
  own.do({ type: 'day.end' });
  assert.ok(!own.heard.some((event) => event.type === 'convoy.passed'));
});

test('in the big game she comes on one day of the first three weeks, and not on the same one in every life', () => {
  const days = new Set<number>();
  for (let seed = 1; seed <= 12; seed++) {
    const own = shop(seed, createGame({ ...demirkuyu, plan: { ...whole, days: whole.days.map((one) => ({ ...one, visits: [] })) } }, seed));
    const came: number[] = [];
    for (let day = 1; day <= 15; day++) {
      own.do({ type: 'day.begin' });
      const her = own.game.state.days.callers.find(({ plan }) => plan === 'the bride');
      // The first time you have shut before she has got to you. Whoever hasn't seen her will.
      if (her !== undefined && came.push(day) > 1) {
        while (her.stage === 'expected') {
          own.game.tick(1 / 60);
          const door = own.game.state.days.callers.find(({ stage }) => stage === 'door');
          if (door !== her) own.do(door === undefined ? { type: 'day.rest' } : { type: 'day.later', visit: door.id });
        }
      }
      own.do({ type: 'day.end' });
      while (own.game.state.days.stage === 'gap') own.do({ type: 'day.pass' });
    }
    const [first, second = first, ...more] = came;
    days.add(first!);
    assert.ok(first! >= 3 && second! <= 15 && more.length === 0, `seed ${seed}: ${came}`);
  }
  assert.ok(days.size >= 5, [...days].join(' '));
});
