/** A car stops for you and for nobody else. So everybody else is out of its way before it comes, however it comes. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SpotId } from '../../src/content/story/places.ts';
import { demirkuyu } from '../../src/content/people/index.ts';
import { createGame } from '../../src/sim/index.ts';
import type { PersonId } from '../../src/sim/index.ts';
import { Lanes, under } from '../../src/world/scenes/cast/lanes.ts';
import type { Directs } from '../../src/world/scenes/cast/troupe.ts';
import { Tow } from '../../src/world/scenes/shop/tow.ts';
import { Traffic } from '../../src/world/scenes/shop/traffic.ts';
import { Stage } from '../../tools/story/stage.ts';
import { Bare, POSE } from './bare.ts';

/** Metres from the middle of a car to its side and to its end, with half of somebody seen from the side. */
const OUTLINE = [0.8 + 0.2, 2.03 + 0.15] as const;
/** Where you stand when you have pulled the chain. */
const CHAIN = [1.75, 1.6, 4] as const;

interface Set {
  readonly bare: Bare;
  readonly traffic: Traffic;
  /** Everybody is asked to stand there. After a while they do, and before that they are on their way. */
  stand(at: Readonly<Record<PersonId, SpotId>>, seconds?: number): void;
  pass(seconds: number, seen?: () => void): void;
}

async function set(): Promise<Set> {
  const bare = await Bare.on(new Stage(1));
  bare.you.set(...CHAIN);
  const game = createGame(demirkuyu, 1);
  game.dispatch({ type: 'car.arrive', car: { id: 'one', model: 'keklik', owner: 'somebody', odo: 41_000, colour: 'cream' } });
  game.dispatch({ type: 'car.wake', car: 'one', awake: true });
  const traffic = new Traffic({ game: () => game, feet: () => ({ x: CHAIN[0], z: CHAIN[2], y: 0 }), gap: () => 2.6 });
  traffic.onGone = (id) => traffic.drop(id);
  const lanes = new Lanes();
  traffic.isBefore = (id) => {
    const lane = lanes.of(traffic.all, null, new Set()).find(({ car, rolls }) => car === id && rolls);
    return lane !== undefined && bare.troupe.before(lane);
  };
  const story = { now: 1, bodies: {}, runs: [], mouth: { now: null } };
  let people: Directs['people'] = [];
  const pass = (seconds: number, seen: () => void = () => {}): void => {
    for (let t = 0; t < seconds; t += POSE) {
      for (let i = 0; i < 5; i++) {
        traffic.step(POSE / 5);
        game.tick(POSE / 5);
        game.drain();
      }
      bare.passes(traffic.all.map(({ pose }) => pose), lanes.of(traffic.all, traffic.tow, new Set()));
      bare.troupe.pass(POSE, { people, story: story as unknown as Directs['story'], facts: { open: true, number: 1 } });
      story.now += POSE;
      seen();
    }
  };
  return {
    bare, traffic, pass,
    stand: (at, seconds = 25) => {
      people = Object.entries(at).map(([who, spot]) => ({ who, does: 'any.stands', at: spot, with: null, looks: null, says: null, since: story.now }));
      pass(seconds);
    },
  };
}

/** Whoever is in the outline of a car that rolls, or of the truck, and how often one has looked. */
function rolls({ bare, traffic, pass }: Set, most: number): { hit: string[]; rolled: number } {
  const hit = new Map<string, string>();
  let rolled = 0;
  pass(most, () => {
    const cars = [...traffic.all.filter(({ going }) => going !== null).map(({ pose }) => pose), ...(traffic.tow === null ? [] : [traffic.tow.pose])];
    if (traffic.all.some(({ going }) => going !== null) || traffic.tow !== null) rolled++;
    for (const [who, { person: { puppet: { moves: { root } } } }] of bare.troupe.all) for (const car of cars) {
      if (under(car, root, ...OUTLINE) && !hit.has(who)) hit.set(who, `${who} at ${root.x.toFixed(2)} ${root.z.toFixed(2)}, the car at ${car.x.toFixed(2)} ${car.z.toFixed(2)}`);
    }
  });
  return { hit: [...hit.values()], rolled };
}

const CROWD = { sabri: 'gate', fikret: 'outside', 'the beekeeper': 'you' } as const satisfies Record<string, SpotId>;
/** Where a car stands before the door nobody can have stood. */
const INSIDE = { ...CROWD, fikret: 'tail' } as const satisfies Record<string, SpotId>;
const COMES: Readonly<Record<string, (one: Set) => void>> = {
  'pushed, from before the door': ({ traffic, pass }) => {
    const car = traffic.put('one', 'apron');
    // Until somebody has gone round it and put his shoulder against it.
    pass(2);
    Object.assign(car, { waits: true, pushed: true });
  },
  'on its own wheels, by the arch': ({ traffic }) => void traffic.arrive('one', 'engine'),
  'on the hook, and then in from the kerb': ({ traffic }) => void traffic.bring('one', new Tow(demirkuyu)),
};

for (const [how, comes] of Object.entries(COMES)) for (const [they, seconds] of [['stand', 25], ['walk', 6]] as const) test(`nobody is in the way of a car that comes ${how}, while they ${they} about`, async () => {
  const one = await set();
  one.stand(how.startsWith('pushed') ? INSIDE : CROWD, seconds);
  comes(one);
  const { hit, rolled } = rolls(one, 60);
  assert.ok(rolled * POSE > 5, `it rolls for ${(rolled * POSE).toFixed(1)} s`);
  assert.equal(one.traffic.get('one')?.spot, 'bay', 'it gets there');
  assert.deepEqual(hit, []);
});

test('a car doesn\'t set off with somebody before it, says so once, and doesn\'t wait for ever', async () => {
  const { traffic, pass } = await set();
  const car = traffic.put('one', 'apron');
  const toots: number[] = [];
  let seconds = 0;
  traffic.onWaits = () => toots.push(seconds);
  traffic.isBefore = () => true;
  Object.assign(car, { waits: true });
  let left = 0;
  pass(20, () => {
    seconds += POSE;
    if (left === 0 && (car.going?.speed ?? 0) > 0.1) left = seconds;
  });
  assert.ok(left > 4 && left < 7, `it goes after ${left.toFixed(1)} s`);
  assert.equal(toots.length, 1, 'one toot');
  assert.ok(toots[0]! > 2 && toots[0]! < 3, `after ${toots[0]!.toFixed(1)} s`);
});

test('nor of one that backs out', async () => {
  const one = await set();
  one.traffic.put('one', 'bay');
  one.stand({ ...CROWD, 'the beekeeper': 'tail' });
  one.traffic.leave('one');
  const { hit, rolled } = rolls(one, 30);
  assert.ok(rolled * POSE > 5, `it rolls for ${(rolled * POSE).toFixed(1)} s`);
  assert.deepEqual(hit, []);
});

test('nobody chooses a place where a car is about to come in, as long as there is another', async () => {
  const one = await set();
  const { bare, traffic } = one;
  traffic.put('one', 'apron');
  // Out of the shop, from the bench and from the stool: he comes to you by the chain.
  for (const from of ['his bench', 'stool', 'post'] as const) {
    one.stand({ sabri: from });
    one.stand({ sabri: 'you' });
    const { root } = bare.troupe.all.get('sabri')!.person.puppet.moves;
    assert.ok(Math.hypot(root.x - CHAIN[0], root.z - CHAIN[2]) < 1.6, `he is with you: ${root.x.toFixed(2)} ${root.z.toFixed(2)}`);
    assert.ok(!bare.crossed('sabri', root), `from ${from} he comes to ${root.x.toFixed(2)} ${root.z.toFixed(2)}`);
  }
});
