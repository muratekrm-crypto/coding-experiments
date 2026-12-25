/** Cars of one model share a great deal. What one of them has gone through must never show on another. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { BufferAttribute } from 'three';
import { fork } from '../../src/sim/index.ts';
import type { CarRun } from '../../src/sim/index.ts';
import { arrive, bring, hotIdle, machine, without } from '../../tools/sim/lab.ts';
import type { Steps } from '../../src/world/car/steps.ts';
import { apart, frame, look, lookInSteps, picture } from './lab.ts';

type Seen = ReturnType<typeof look>;

/** Everything that a car can have on it: where its parts are, which of them are seen, and the shape and the dirt of those. */
function all(seen: Seen): Map<string, readonly number[]> {
  const parts = seen.batches.flatMap(({ sheet, geometry, pieces }) => pieces.flatMap(({ name, shown, loose, whole, from, count }, i) => {
    if (!shown) return [];
    const now = ['position', 'mat', 'mask'].map((key): [string, readonly number[]] => {
      const { array, itemSize } = geometry.getAttribute(key);
      return [`${key} of ${name} ${i} in ${sheet.name}`, [...array.subarray(from * itemSize, (from + count) * itemSize)]];
    });
    return [[`${name} ${i} in ${sheet.name}`, [Number(loose), Number(whole)]] as const, ...now];
  }));
  return new Map([...picture(seen), ...parts]);
}

/** What every car borrows, in one number. */
function borrowed({ batches }: Seen): number {
  let sum = 7;
  for (const { sheet: { geometry: { attributes } } } of batches) {
    for (const { array } of Object.values(attributes) as BufferAttribute[]) {
      const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
      for (let i = 0; i < bytes.length; i++) sum = Math.imul(sum, 31) + (bytes[i] as number) | 0;
    }
  }
  return sum;
}

const stand = (seen: Seen, run: CarRun): void => {
  seen.view.sync(run.car);
  frame(seen, run, 0);
};
const same = (seen: Seen, like: Map<string, readonly number[]>, what: string): void => {
  assert.deepEqual(apart(all(seen), like), { most: 0, who: '' }, what);
};

const clean = machine(arrive(3));
/** Rust, scale, soot, a hose that has split and a belt that has had enough. */
const rusty = hotIdle(bring('hose_split', 5));
for (const part of Object.values(rusty.car.parts)) Object.assign(part, { wear: 0.8, damage: Math.max(part.damage, 0.6), dirt: 0.8 });
for (const grime of Object.values(rusty.car.grime)) Object.assign(grime, { oil: 0.5, soot: 0.6, dust: 0.7, wet: 0.4, crust: 0.8 });

/** How each looks when there is no other. */
const alone = (run: CarRun): Map<string, readonly number[]> => {
  const seen = look();
  stand(seen, run);
  const now = all(seen);
  seen.view.dispose();
  return now;
};
const [ofClean, ofRusty] = [alone(clean), alone(rusty)];

test('a rusty car and a clean one stand side by side, and each has only its own', () => {
  assert.ok(apart(ofClean, ofRusty).most > 0, 'they look alike');
  const [one, other] = [look(), look()];
  const before = borrowed(one);
  stand(one, rusty);
  stand(other, clean);
  same(one, ofRusty, 'the rusty one');
  same(other, ofClean, 'the clean one');
  // Now the good one goes bad while somebody mends the other.
  stand(other, rusty);
  stand(one, clean);
  same(one, ofClean, 'the one that has been mended');
  same(other, ofRusty, 'the one that has gone bad');
  assert.equal(borrowed(one), before, 'somebody has written into what belongs to all of them');
});

test('they run side by side, one with its hose hard and its fan a blur, the other with nothing at all', () => {
  const [one, other] = [look(), look()];
  stand(other, clean);
  stand(one, rusty);
  const runs = fork(rusty);
  for (let i = 0; i < 40; i++) frame(one, runs);
  same(other, ofClean, 'the one that only stands there');
});

test('a save is loaded in the middle: nothing stays from what stood there before', () => {
  const seen = look();
  stand(seen, rusty);
  const runs = fork(rusty);
  for (let i = 0; i < 10; i++) frame(seen, runs);
  stand(seen, without(rusty, ['hose_top', 'fan', 'battery']));
  stand(seen, clean);
  same(seen, ofClean, 'the car of the save');
});

test('one is made and dressed step by step while the other one runs, and both are as they would be alone', () => {
  const seen = look();
  stand(seen, clean);
  const runs = fork(clean);
  const comes = lookInSteps();
  let steps = 0;
  /** The one that is there moves on, right between two steps of the one that comes. */
  const meanwhile = <T>(work: Steps<T>): T => {
    for (;;) {
      const { done, value } = work.next();
      if (done === true) return value;
      if (steps++ % 25 === 0) frame(seen, runs);
    }
  };
  const other = meanwhile(comes);
  meanwhile(other.view.becoming(rusty.car));
  frame(other, rusty, 0);
  same(other, ofRusty, 'the one that came in steps');
  stand(seen, clean);
  same(seen, ofClean, 'the one that was there');
  // It has been looked at with nothing on before, and half of it has changed when somebody asks for all of it.
  const work = other.view.becoming(clean.car);
  for (let i = 0; i < 40; i++) work.next();
  stand(other, clean);
  same(other, ofClean, 'the one somebody could not wait for');
});

test('one drives off for good, and the others keep all they have', () => {
  const [one, other] = [look(), look()];
  stand(one, rusty);
  stand(other, clean);
  one.view.dispose();
  same(other, ofClean, 'the one that stays');
  stand(other, rusty);
  same(other, ofRusty, 'the one that stays, later');
});
