import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Loop, MAX_DT, PHASES } from '../src/app/loop.ts';
import type { FrameSource } from '../src/app/loop.ts';

/** A display that shows a frame only when told to. */
function fakeDisplay() {
  let pending: { handle: number; callback: (now: number) => void } | null = null;
  let handles = 0;
  const source: FrameSource = {
    request(callback) {
      assert.equal(pending, null, 'asked for two frames at once');
      pending = { handle: ++handles, callback };
      return handles;
    },
    cancel(handle) {
      if (pending?.handle === handle) pending = null;
    },
  };
  return {
    source,
    get waiting() {
      return pending !== null;
    },
    show(now: number) {
      const frame = pending;
      pending = null;
      frame?.callback(now);
    },
  };
}

function near(actual: number | undefined, expected: number) {
  assert.ok(actual !== undefined && Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);
}

test('phases run in order, whatever the order of subscribing', () => {
  const loop = new Loop('manual');
  const seen: string[] = [];
  for (const phase of [...PHASES].reverse()) {
    loop.on(phase, () => seen.push(`${phase} 1`));
    loop.on(phase, () => seen.push(`${phase} 2`));
  }
  loop.step(0.016);
  assert.deepEqual(seen, [
    'input 1', 'input 2', 'sim 1', 'sim 2', 'view 1', 'view 2', 'render 1', 'render 2',
  ]);
});

test('manual mode passes dt and time in seconds and asks for no display frames', () => {
  const display = fakeDisplay();
  const loop = new Loop('manual', display.source);
  const seen: [number, number][] = [];
  loop.on('sim', (dt, time) => seen.push([dt, time]));
  loop.start();
  assert.equal(display.waiting, false);
  assert.equal(seen.length, 0);
  loop.step(0.05);
  loop.step(0.025);
  assert.equal(seen.length, 2);
  near(seen[1]?.[0], 0.025);
  near(seen[1]?.[1], 0.075);
  near(loop.time, 0.075);
});

test('a step is capped, and nonsense is refused', () => {
  const loop = new Loop('manual');
  const steps: number[] = [];
  loop.on('sim', (dt) => steps.push(dt));
  loop.step(5);
  assert.deepEqual(steps, [MAX_DT]);
  assert.equal(loop.time, MAX_DT);
  assert.throws(() => loop.step(-0.01), RangeError);
  assert.throws(() => loop.step(Number.NaN), RangeError);
  assert.equal(steps.length, 1);
});

test('real mode follows the display, and a hidden tab gives one capped step', () => {
  const display = fakeDisplay();
  const loop = new Loop('real', display.source);
  const steps: number[] = [];
  loop.on('sim', (dt) => steps.push(dt));
  assert.equal(display.waiting, false, 'runs before start');
  loop.start();
  loop.start();
  display.show(1000);
  display.show(1020);
  display.show(3_600_000);
  display.show(3_600_010);
  assert.equal(steps.length, 3);
  near(steps[0], 0.02);
  near(steps[1], MAX_DT);
  near(steps[2], 0.01);
});

test('time spent stopped or in manual mode does not count', () => {
  const display = fakeDisplay();
  const loop = new Loop('real', display.source);
  const steps: number[] = [];
  loop.on('sim', (dt) => steps.push(dt));
  loop.start();
  display.show(0);
  loop.stop();
  assert.equal(display.waiting, false);
  loop.start();
  display.show(50);
  assert.equal(steps.length, 0);
  loop.setMode('manual');
  assert.equal(display.waiting, false);
  loop.step(0.01);
  loop.setMode('real');
  display.show(90);
  display.show(100);
  assert.equal(steps.length, 2);
  near(steps[1], 0.01);
});

test('step is refused in real mode', () => {
  assert.throws(() => new Loop('real', fakeDisplay().source).step(0.01), /manual/);
});

test('stopping from inside a frame lets it finish and shows no further one', () => {
  const display = fakeDisplay();
  const loop = new Loop('real', display.source);
  let rendered = 0;
  loop.on('input', () => loop.stop());
  loop.on('render', () => rendered++);
  loop.start();
  display.show(0);
  display.show(16);
  assert.equal(rendered, 1);
  assert.equal(display.waiting, false);
});

test('subscribing and leaving during a frame counts from the next frame', () => {
  const loop = new Loop('manual');
  const seen: string[] = [];
  const leave = loop.on('render', () => seen.push('old'));
  const once = loop.on('input', () => {
    once();
    leave();
    loop.on('render', () => seen.push('new'));
  });
  loop.step(0.01);
  assert.deepEqual(seen, ['old']);
  loop.step(0.01);
  assert.deepEqual(seen, ['old', 'new']);
});

test('the same function subscribed twice is removed once', () => {
  const loop = new Loop('manual');
  let calls = 0;
  const count = () => calls++;
  loop.on('sim', count);
  loop.on('sim', count)();
  loop.step(0.01);
  assert.equal(calls, 1);
});

test('a frame that throws does not end the loop', () => {
  const display = fakeDisplay();
  const loop = new Loop('real', display.source);
  let frames = 0;
  loop.on('sim', () => {
    if (++frames === 1) throw new Error('one bad frame');
  });
  loop.start();
  display.show(0);
  assert.throws(() => display.show(10), /one bad frame/);
  display.show(20);
  assert.equal(frames, 2);
});

test('a frame cannot start inside a frame', () => {
  const loop = new Loop('manual');
  loop.on('sim', () => loop.step(0.01));
  assert.throws(() => loop.step(0.01), /inside another frame/);
});
