/** What a car costs, in shares of the first one, because every machine is as fast as it is. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import type { BufferAttribute, BufferGeometry, SkinnedMesh } from 'three';
import type { CarRun } from '../../src/sim/index.ts';
import { arrive, bring, hotIdle, machine } from '../../tools/sim/lab.ts';
import { CarView } from '../../src/world/car/view.ts';
import { frame, packs, spec, table } from './lab.ts';

setFlagsFromString('--expose-gc');
const sweep = runInNewContext('gc') as () => void;
/** Megabytes that somebody still holds. */
function held(): number {
  sweep();
  sweep();
  const { heapUsed, arrayBuffers } = process.memoryUsage();
  return (heapUsed + arrayBuffers) / 1e6;
}
/** Seconds of the processor, whoever else wants it just now. */
const worked = (): number => {
  const { user, system } = process.cpuUsage();
  return (user + system) / 1e6;
};

const healthy = machine(arrive(3));
/** Every sign that any cause has, all at once. */
const wreck = hotIdle(bring('hose_split', 5));
for (const part of Object.values(wreck.car.parts)) Object.assign(part, { wear: 0.9, damage: Math.max(part.damage, 0.7), dirt: 0.9 });
for (const grime of Object.values(wreck.car.grime)) Object.assign(grime, { oil: 0.8, soot: 0.8, dust: 0.8, wet: 0.8, crust: 0.8 });

const { stage, scene, of } = table();
const models = { body: of(packs.body), bay: of(packs.bay), cabin: of(packs.cabin) };
const cars: CarView[] = [];
/** Every copy of a model that anybody has ever made. */
const copies: WeakRef<object>[] = [];
for (const mould of Object.values(models)) {
  const make = mould.make.bind(mould);
  mould.make = (options) => {
    const copy = make(options);
    copies.push(new WeakRef(copy));
    return copy;
  };
}
/** One more of them on the same stage: how many seconds it took to make, and the megabytes it holds, now and once somebody has looked at it. */
function drivesIn(run: CarRun): { took: number; made: number; looked: number } {
  const before = held();
  const from = worked();
  const view = new CarView(stage, spec, models);
  const took = worked() - from;
  cars.push(view);
  view.open('bonnet', 1, true);
  view.sync(run.car);
  const made = held() - before;
  for (let i = 0; i < 3; i++) frame({ view, stage, scene }, run, i === 0 ? 0 : 1 / 60);
  return { took, made, looked: held() - before };
}
const first = drivesIn(healthy);

test('the second car of a model takes a fifth of the first at most, and next to no memory', () => {
  const { took, made, looked } = drivesIn(healthy);
  assert.ok(took < first.took / 5, `it took ${took.toFixed(2)} s, and the first one ${first.took.toFixed(2)}`);
  assert.ok(made < 12, `it holds ${made.toFixed(1)} MB`);
  assert.ok(looked < 16, `it holds ${looked.toFixed(1)} MB with the lists of its triangles`);
});

/** Seconds that each step takes until a car is there that nobody has seen the like of, and one more of them. */
function inSteps(): { first: number[]; second: number[] } {
  const others = table();
  const fresh = { body: others.of({ ...packs.body }), bay: others.of({ ...packs.bay }), cabin: others.of({ ...packs.cabin }) };
  const through = (): number[] => {
    const work = CarView.inSteps(others.stage, spec, fresh);
    const all: number[] = [];
    for (let done = false; !done;) {
      const from = worked();
      done = work.next().done === true;
      all.push(worked() - from);
    }
    return all;
  };
  return { first: through(), second: through() };
}

test('in steps, none of them takes more than a fiftieth of the first car', () => {
  // Whatever else goes on in here now and then, like somebody clearing up, doesn't meet the same step three times.
  const runs = [inSteps(), inSteps(), inSteps()];
  for (const which of ['first', 'second'] as const) {
    const [one, ...more] = runs.map((run) => run[which]) as [number[], ...number[][]];
    assert.ok(more.every(({ length }) => length === one.length), 'the same car, but not the same steps');
    const least = one.map((took, i) => Math.min(took, ...more.map((run) => run[i] as number)));
    const longest = Math.max(...least);
    assert.ok(longest < first.took / 50, `step ${least.indexOf(longest)} of ${least.length} of the ${which} one takes ${(1000 * longest).toFixed(0)} ms, the whole first car ${(1000 * first.took).toFixed(0)}`);
  }
});

test('what cars have in common was measured from a car that is gone for good', async () => {
  // Nothing goes before the work is done in which somebody last asked for it.
  await new Promise((done) => { setTimeout(done, 0); });
  sweep();
  const there = copies.filter((copy) => copy.deref() !== undefined).length;
  assert.equal(copies.length, 3 * (cars.length + 1));
  assert.equal(there, 3 * cars.length, 'something still holds it');
});

test('one that has everything at once stays small, too', () => {
  const { looked } = drivesIn(wreck);
  assert.ok(looked < 30, `it holds ${looked.toFixed(1)} MB`);
});

test('four of them fit on a graphics card beside the shop, even in the simplest quality', () => {
  drivesIn(healthy);
  assert.equal(cars.length, 4);
  const all = new Set<BufferAttribute>();
  scene.traverse((object) => {
    const { isSkinnedMesh, geometry } = object as SkinnedMesh<BufferGeometry>;
    if (isSkinnedMesh) for (const one of [geometry.index, ...Object.values(geometry.attributes)] as BufferAttribute[]) all.add(one);
  });
  const sum = [...all].reduce((bytes, { array }) => bytes + array.byteLength, 0) / 1e6;
  // 120 MB is what design.md allows there, and the shop itself takes 40.
  assert.ok(sum < 80, `they take ${sum.toFixed(1)} MB`);
});
