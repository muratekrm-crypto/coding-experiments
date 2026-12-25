/** Cars that come, wait and go in front of No. 14 under the real rules, for as long as it takes to get in each other's way. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cars as content } from '../../src/content/cars/index.ts';
import { createGame, loadGame } from '../../src/sim/index.ts';
import type { Game } from '../../src/sim/index.ts';
import { Tow } from '../../src/world/scenes/shop/tow.ts';
import { Traffic } from '../../src/world/scenes/shop/traffic.ts';
import type { Rolling } from '../../src/world/scenes/shop/traffic.ts';
import type { Pose } from '../../src/world/scenes/shop/way.ts';

const DT = 1 / 30;
const AWAY = { x: 2, z: -5, y: 0 };

function set() {
  let game: Game = createGame(content, 3);
  let feet = AWAY;
  let gap = 2.6;
  const told: string[] = [];
  const traffic = new Traffic({ game: () => game, feet: () => feet, gap: () => gap });
  traffic.onStands = (id, spot) => void told.push(`${id} ${spot}`);
  traffic.onGone = (id) => {
    told.push(`${id} gone`);
    traffic.drop(id);
  };
  traffic.onWaits = (id) => void told.push(`${id} toots`);
  const car = (id: string): string => {
    if (game.state.cars[id] === undefined) game.dispatch({ type: 'car.arrive', car: { id, model: 'keklik', owner: 'somebody', odo: 41_000, colour: 'cream' } });
    game.dispatch({ type: 'car.wake', car: id, awake: true });
    return id;
  };
  const live = (seconds: number, until: () => boolean = () => false): boolean => {
    for (let t = 0; t < seconds; t += DT) {
      traffic.step(DT);
      game.tick(DT);
      game.drain();
      apart(traffic.all);
      if (until()) return true;
    }
    return false;
  };
  return {
    traffic, told, car, live,
    spots: () => Object.fromEntries(traffic.all.map(({ id, spot }) => [id, spot])),
    stand: (at: typeof AWAY) => { feet = at; },
    shutter: (metres: number) => { gap = metres; },
    reload: () => {
      const [state, kept] = [game.save(), JSON.parse(JSON.stringify(traffic.kept))];
      game = loadGame(content, state);
      traffic.kept = kept;
    },
    tow: (id: string) => traffic.bring(car(id), new Tow(content)),
  };
}

/** Whether two rectangles as big as a Keklik touch: some line goes between them, or none does. */
function touch(a: Pose, b: Pose): boolean {
  const sides = ({ turn }: Pose): [number, number][] => [[Math.cos(turn), -Math.sin(turn)], [Math.sin(turn), Math.cos(turn)]];
  const half = (one: Pose, [x, z]: [number, number]): number => {
    const [across, along] = sides(one) as [[number, number], [number, number]];
    return 0.83 * Math.abs(across[0] * x + across[1] * z) + 1.97 * Math.abs(along[0] * x + along[1] * z);
  };
  return [...sides(a), ...sides(b)].every((line) => Math.abs((a.x - b.x) * line[0] + (a.z - b.z) * line[1]) < half(a, line) + half(b, line));
}

function apart(all: readonly Rolling[]): void {
  for (const [i, one] of all.entries()) {
    for (const other of all.slice(i + 1)) assert.ok(!touch(one.pose, other.pose), `${JSON.stringify([one, other].map(({ id, spot, pose, going }) => [id, spot, pose, going?.to]))}`);
  }
}

test('one comes in, the second waits on the apron and makes room for the first', () => {
  const { traffic, car, live, told, spots } = set();
  traffic.arrive(car('a'), 'engine');
  assert.ok(live(40, () => traffic.get('a')!.spot === 'bay'));
  traffic.arrive(car('b'), 'engine');
  assert.ok(live(40, () => traffic.get('b')!.spot === 'apron'));
  live(5);
  traffic.leave('a');
  assert.ok(live(90, () => traffic.get('a') === undefined && traffic.get('b')!.spot === 'bay'), JSON.stringify(spots()));
  assert.deepEqual(told, ['a bay', 'b apron', 'b road', 'a gone', 'b bay']);
});

test('five at once, and everybody gets their turn', () => {
  const { traffic, car, live, told, spots } = set();
  const all = ['a', 'b', 'c', 'd', 'e'];
  for (const id of all) {
    assert.ok(live(20, () => traffic.open));
    traffic.arrive(car(id), 'engine');
  }
  for (const id of all) {
    assert.ok(live(120, () => traffic.get(id)!.spot === 'bay'), `${id}: ${JSON.stringify(spots())} ${told.join(', ')}`);
    live(2);
    traffic.leave(id);
  }
  assert.ok(live(120, () => traffic.all.length === 0), JSON.stringify(spots()));
});

test('somebody who waits goes away, and nobody minds', () => {
  const { traffic, car, live, spots } = set();
  for (const id of ['a', 'b', 'c', 'd']) {
    traffic.arrive(car(id), 'engine');
    live(6);
  }
  live(40);
  for (const id of ['b', 'd', 'c', 'a']) traffic.leave(id);
  assert.ok(live(240, () => traffic.all.length === 0), JSON.stringify(spots()));
});

test('the truck lets down what it has brought, and that is pushed in, or out of the way', () => {
  const { traffic, car, live, told, tow, spots } = set();
  traffic.arrive(car('a'), 'engine');
  live(40);
  tow('dead');
  assert.ok(live(120, () => traffic.get('dead')!.spot === 'kerb'), JSON.stringify(spots()));
  assert.ok(live(120, () => traffic.get('dead')!.spot === 'wall'), JSON.stringify(spots()));
  traffic.leave('a');
  assert.ok(live(200, () => traffic.get('dead')!.spot === 'bay'), JSON.stringify(spots()));
  assert.equal(traffic.tow, null);
  assert.deepEqual(told, ['a bay', 'dead kerb', 'dead wall', 'a gone', 'dead bay']);
});

test('nobody drives through a shutter or over somebody, and the horn says so', () => {
  const { traffic, car, live, told, stand, shutter } = set();
  shutter(0.5);
  traffic.arrive(car('a'), 'engine');
  live(40);
  assert.equal(traffic.get('a')!.spot, 'apron');
  shutter(2.6);
  stand({ x: 0, z: 3, y: 0 });
  live(20);
  assert.ok(traffic.get('a')!.pose.z > 5 && told.includes('a toots'), JSON.stringify(traffic.get('a')!.pose));
  stand(AWAY);
  assert.ok(live(40, () => traffic.get('a')!.spot === 'bay'));
});

test('whoever has slapped the roof and stays there is in nobody\'s way', () => {
  for (const x of [1.08, 1.21, -1.08]) {
    const { traffic, car, live, stand } = set();
    traffic.arrive(car('a'), 'engine');
    assert.ok(live(60, () => traffic.get('a')!.spot === 'bay'));
    live(5);
    stand({ x, z: 0.35, y: 0 });
    traffic.leave('a');
    assert.ok(live(60, () => traffic.get('a') === undefined), `from ${x} m one sees it drive off`);
  }
});

test('closed at any moment and opened again, all of it goes on where it was', () => {
  const { traffic, car, live, reload, tow, spots, told } = set();
  let left = 0;
  const every = (): boolean => {
    if (++left % 75 > 0) return false;
    const before = traffic.all.map(({ pose }) => pose);
    reload();
    traffic.all.forEach(({ pose }, i) => assert.ok(Math.hypot(pose.x - before[i]!.x, pose.z - before[i]!.z) < 0.01));
    return false;
  };
  traffic.arrive(car('a'), 'engine');
  live(8, every);
  traffic.arrive(car('b'), 'engine');
  live(35, every);
  tow('dead');
  live(60, every);
  traffic.leave('a');
  const bay = (id: string) => () => (every(), traffic.get(id)?.spot === 'bay');
  // Whoever has made room for the truck comes after what it has brought.
  assert.ok(live(200, bay('dead')), `${JSON.stringify(spots())} ${told.join(', ')}`);
  traffic.leave('dead');
  assert.ok(live(200, bay('b')), `${JSON.stringify(spots())} ${told.join(', ')}`);
});

test('a week of cars at random moments', () => {
  const { traffic, car, live, tow, stand, shutter, reload, spots, told } = set();
  let seed = Number(process.env.SEED ?? 12);
  const chance = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let nth = 0;
  for (let i = 0; i < 50; i++) {
    const what = chance();
    if (what < 0.35 && traffic.all.length < 5 && traffic.open) traffic.arrive(car(`c${nth++}`), chance() < 0.85 ? 'engine' : 'hands');
    else if (what < 0.42 && traffic.tow === null && traffic.all.length < 5) tow(`t${nth++}`);
    else if (what < 0.75 && traffic.all.length > 0) {
      const one = traffic.all[Math.floor(chance() * traffic.all.length)]!;
      if (one.spot !== 'way') traffic.leave(one.id);
    } else if (what < 0.82) shutter(chance() < 0.4 ? 0 : 2.6);
    else if (what < 0.92) stand({ x: chance() * 6 - 4, z: 5.5 + chance() * 3, y: 0 });
    else reload();
    live(4 + 16 * chance());
  }
  stand(AWAY);
  shutter(2.6);
  for (let i = 0; i < 12 && traffic.all.length > 0; i++) {
    for (const { id, spot } of traffic.all) if (spot === 'bay') traffic.leave(id);
    live(60);
  }
  assert.equal(traffic.all.length, 0, `${JSON.stringify(spots())}: ${told.slice(-12).join(', ')}`);
});
