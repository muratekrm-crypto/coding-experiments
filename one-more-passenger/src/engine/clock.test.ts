import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Clock, MAX_FRAME, STEP } from './clock.ts';

function rig() {
  let next: ((now: number) => void) | null = null;
  let id = 0;
  const clock = new Clock({
    request: (fn) => ((next = fn), ++id),
    cancel: () => void (next = null),
  });
  const log = { steps: 0, frames: [] as number[], alphas: [] as number[], renders: 0 };
  clock.onStep((dt) => {
    assert.equal(dt, STEP);
    log.steps++;
  });
  clock.onFrame((dt, alpha) => {
    log.frames.push(dt);
    log.alphas.push(alpha);
  });
  clock.onRender(() => log.renders++);
  return {
    clock,
    log,
    waiting: () => next !== null,
    raf: (now: number) => {
      const fn = next!;
      next = null;
      fn(now);
    },
  };
}
const near = (a: number, b: number, eps = 1e-9): void => assert.ok(Math.abs(a - b) < eps, `${a} is not ${b}`);

test('manual: nothing moves except by step, which draws once', () => {
  const { clock, log, waiting } = rig();
  clock.setManual(true);
  clock.start();
  assert.equal(waiting(), false);
  clock.step(100);
  assert.equal(log.steps, 12);
  assert.equal(log.frames.length, 6);
  assert.equal(log.renders, 1);
  near(clock.time, 0.1);
  clock.step(100, undefined, false);
  assert.equal(log.renders, 1);
  clock.step(0);
  assert.equal(log.steps, 24);
  assert.equal(log.frames.at(-1), 0);
  assert.equal(log.renders, 2);
});

test('manual: many small steps add up to the same simulation as one big step', () => {
  const a = rig();
  const b = rig();
  a.clock.setManual(true);
  b.clock.setManual(true);
  a.clock.step(10_000);
  for (let i = 0; i < 1000; i++) b.clock.step(10);
  assert.equal(a.log.steps, 1200);
  assert.equal(b.log.steps, 1200);
});

test('step outside manual mode, or with nonsense, is an error', () => {
  const { clock } = rig();
  assert.throws(() => clock.step(10));
  clock.setManual(true);
  assert.throws(() => clock.step(-1));
  assert.throws(() => clock.step(NaN));
  assert.throws(() => clock.step(10, 0));
});

test('real: follows frames, drops long hitches, cuts long frames', () => {
  const { clock, log, raf } = rig();
  clock.start();
  raf(5000); // The first frame only sets the zero.
  assert.equal(log.steps, 0);
  assert.equal(log.renders, 1);
  raf(5016.7);
  assert.equal(log.steps, 2);
  raf(9000);
  assert.equal(log.steps, 14); // 100 ms at most
  assert.ok(log.frames.every((dt) => dt <= MAX_FRAME + 1e-9));
  assert.ok(log.alphas.every((a) => a >= 0 && a <= 1));
});

test('real: 144 Hz frames give 120 steps a second', () => {
  const { clock, log, raf } = rig();
  clock.start();
  for (let i = 0; i <= 144 * 5; i++) raf((i * 1000) / 144);
  assert.ok(Math.abs(log.steps - 600) <= 1);
});

test('real: speed multiplies, and frame dt stays short', () => {
  const { clock, log, raf } = rig();
  clock.speed = 20;
  clock.start();
  raf(0);
  raf(16);
  near(clock.time, 0.32, STEP);
  assert.ok(log.frames.every((dt) => dt <= MAX_FRAME + 1e-9));
  assert.equal(log.renders, 2);
});

test('hidden time does not count, and holds stack', () => {
  const { clock, log, raf, waiting } = rig();
  const seen: boolean[] = [];
  clock.events.on('running', (r) => seen.push(r));
  clock.start();
  raf(0);
  raf(10);
  const before = log.steps;
  clock.hold('hidden');
  clock.hold('context');
  assert.equal(waiting(), false);
  clock.release('hidden');
  assert.equal(waiting(), false);
  clock.release('context');
  raf(60_000);
  assert.equal(log.steps, before);
  assert.deepEqual(seen, [true, false, true]);
});

test('manual and back: real time in between does not count', () => {
  const { clock, log, raf } = rig();
  clock.start();
  raf(0);
  clock.setManual(true);
  clock.step(50);
  clock.setManual(false);
  raf(99_000);
  assert.equal(log.steps, 6);
});

test('a callback may remove itself', () => {
  const { clock } = rig();
  clock.setManual(true);
  let a = 0;
  let b = 0;
  const off = clock.onStep(() => {
    a++;
    off();
  });
  clock.onStep(() => b++);
  clock.step(100);
  assert.equal(a, 1);
  assert.equal(b, 12);
});
