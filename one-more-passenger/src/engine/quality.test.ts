import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Governor, pixelsFor, STEPS } from './quality.ts';

/** A machine that needs so many milliseconds for a picture at each step, on a screen of so many pictures a second. */
function drive(g: Governor, seconds: number, cost: (step: number, lean: number, t: number) => { gpu: number; cpu?: number }, o: { hz?: number; calm?: boolean } = {}): { t: number; log: string[] } {
  const { hz = 60, calm = true } = o;
  const tick = 1000 / hz;
  let t = 0;
  let n = 0;
  while (t < seconds * 1000) {
    const { gpu, cpu = 4 } = cost(g.step, g.lean, t / 1000);
    // The browser waits for the next picture of the screen; and no frame is as long as the one before.
    const need = Math.max(gpu, cpu) * (1 + 0.06 * Math.sin(n++ * 2.4));
    const long = Math.max(1, Math.ceil(need / tick - 1e-6)) * tick;
    g.frame(long, cpu, calm);
    t += long;
  }
  return { t, log: [...g.log] };
}
const make = (differs?: (a: number, b: number) => boolean): Governor => new Governor(5, 3, differs);

test('a quick machine stays at the best picture, on any screen', () => {
  for (const hz of [60, 75, 120, 144]) {
    const g = make();
    drive(g, 600, () => ({ gpu: 9 }), { hz });
    assert.deepEqual(g.log, []);
  }
});

test('sixty pictures a second are enough on a screen that has a hundred and twenty', () => {
  const g = make();
  drive(g, 300, () => ({ gpu: 13 }), { hz: 120 });
  assert.equal(g.step, 0);
  const slow = make();
  drive(slow, 60, (s) => ({ gpu: [30, 22, 14, 10, 7][s]! }), { hz: 120 });
  assert.equal(slow.step, 2);
});

test('a slow one steps down within seconds, and stays where it is quick enough', () => {
  const g = make();
  const cost = (s: number): { gpu: number } => ({ gpu: [34, 25, 15, 11, 8][s]! });
  drive(g, 14, cost);
  assert.equal(g.step, 2);
  // For an hour: it tries again twice at the most, and each time comes back at once.
  drive(g, 3600, cost);
  assert.equal(g.step, 2);
  assert.ok(g.log.length <= 2 + 4, g.log.join(', '));
});

test('a very slow one takes two steps at a time', () => {
  const g = make();
  drive(g, 8, (s) => ({ gpu: [90, 60, 45, 30, 15][s]! }));
  assert.ok(g.step >= 3, String(g.step));
});

test('even one that needs half a second for each picture is noticed', () => {
  const g = make();
  drive(g, 20, (s) => ({ gpu: [900, 600, 450, 300, 200][s]! }));
  assert.equal(g.step, 4);
});

test('it goes up again when the load is gone, but only when nobody is busy', () => {
  const heavy = (s: number): { gpu: number } => ({ gpu: [30, 14, 10, 8, 6][s]! });
  const g = make();
  drive(g, 20, heavy);
  assert.equal(g.step, 1);
  drive(g, 200, () => ({ gpu: 9 }), { calm: false });
  assert.equal(g.step, 1);
  drive(g, 65, () => ({ gpu: 9 }));
  assert.equal(g.step, 0);
});

test('hitches, a page in the background and pauses say nothing', () => {
  const g = make();
  for (let i = 0; i < 4000; i++) g.frame(i % 100 === 0 ? 400 : i % 40 === 0 ? 120 : 16.7, 4, true);
  assert.deepEqual(g.log, []);
  for (let i = 0; i < 200; i++) {
    g.pause(1500);
    for (let j = 0; j < 20; j++) g.frame(60, 4, true);
  }
  assert.deepEqual(g.log, []);
});

test('where fewer pixels are no help everything is given back: a screen or a browser with thirty pictures a second', () => {
  const g = make();
  drive(g, 240, () => ({ gpu: 8 }), { hz: 30 });
  assert.equal(g.step, 0);
  assert.equal(g.lean, 0);
  assert.equal(g.log.length, 3, g.log.join(', '));
});

test('when it is the processor, it has less to do, and the picture stays fine', () => {
  const g = make();
  drive(g, 40, (_s, lean) => ({ gpu: 6, cpu: [21, 15, 12][lean]! }));
  assert.equal(g.lean, 1);
  assert.equal(g.step, 0);
});

test('work that only grows because the pictures come late is not the reason for it', () => {
  const g = make();
  drive(g, 20, (s) => ({ gpu: [200, 130, 80, 40, 18][s]!, cpu: [40, 40, 24, 12, 5][s]! }));
  assert.equal(g.step, 4);
  assert.equal(g.lean, 0);
});

test('steps that change nothing in a small window are left out', () => {
  const g = make((a, b) => !(a === 0 && b === 1));
  drive(g, 12, (s) => ({ gpu: s < 2 ? 25 : 10 }));
  assert.equal(g.step, 2);
});

test('pixels: never more than the screen has, never more than the step allows', () => {
  assert.deepEqual(pixelsFor(STEPS[0]!, 1280, 720, 1), { world: 1, canvas: 1 });
  assert.deepEqual(pixelsFor(STEPS[0]!, 1280, 720, 2), { world: 2, canvas: 2 });
  for (const step of STEPS) for (const [w, h, dpr] of [[2560, 1440, 2], [1512, 945, 2], [3840, 2160, 1], [800, 600, 3]] as const) {
    const { world, canvas } = pixelsFor(step, w, h, dpr);
    assert.ok(world <= canvas && canvas <= Math.min(2, dpr));
    assert.ok(w * h * world ** 2 <= step.world * 1.001 && w * h * canvas ** 2 <= step.canvas * 1.001);
  }
  assert.equal(pixelsFor(STEPS[0]!, 2560, 1440, 2).canvas, 2);
});
