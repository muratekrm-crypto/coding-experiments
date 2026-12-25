/** One weather becomes another without anything jumping. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Sky } from '../../src/world/weather/sky.ts';
import type { Weather } from '../../src/world/weather/sky.ts';

const STEP = 1 / 60;
const LOOKS = ['sun', 'grey', 'rain', 'fog', 'snow'] as const;
const numbers = ({ rain, snow, fog, wet, lies }: Sky): number[] => [rain, snow, fog, wet, lies];

test('from any weather to any other nothing changes by more than an eye can follow, and it gets there', () => {
  for (const from of LOOKS) for (const to of LOOKS) {
    const sky = new Sky(), goal: Weather = { look: to, much: 1 };
    sky.set({ look: from, much: 1 });
    let before = numbers(sky), look = sky.now;
    for (let t = 0; t < 40; t += STEP) {
      sky.step(STEP, goal);
      const now = numbers(sky);
      now.forEach((x, i) => assert.ok(Math.abs(x - before[i]!) < 0.006, `${from} to ${to}: number ${i} jumped by ${x - before[i]!}`));
      assert.ok(sky.now.look === look.look || sky.now.much < 0.01 || look.look !== 'fog', `${from} to ${to}: the light jumped`);
      before = now;
      look = sky.now;
    }
    assert.deepEqual({ ...sky.now }, goal);
  }
});

test('two things never fall at once', () => {
  const sky = new Sky();
  sky.set({ look: 'rain', much: 1 });
  for (let t = 0; t < 40; t += STEP) {
    sky.step(STEP, { look: 'snow', much: 1 });
    assert.ok(Math.min(sky.rain, sky.snow) < 0.01);
  }
});

test('the ground is wet long after the rain, but no drop falls into it any more', () => {
  const sky = new Sky();
  sky.set({ look: 'rain', much: 1 });
  assert.equal(sky.wet, 1);
  for (let t = 0; t < 60; t += STEP) sky.step(STEP, { look: 'sun', much: 1 });
  assert.equal(sky.rain, 0);
  assert.ok(sky.wet > 0.6 && sky.wet < 0.92);
});

test('while nothing changes, neither does the weather itself, so nobody lights the street again for it', () => {
  const sky = new Sky(), goal: Weather = { look: 'rain', much: 0.7 };
  sky.set(goal);
  for (let i = 0; i < 100; i++) sky.step(STEP, goal);
  assert.equal(sky.now, goal);
});
