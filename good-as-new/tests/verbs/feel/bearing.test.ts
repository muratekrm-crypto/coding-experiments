/** A wheel under two fingers, without a car: what tells a good bearing from a dry one and from a worn one. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bearing, PUSH } from '../../../src/hands/verbs/feel/bearing.ts';
import type { Shaft } from '../../../src/hands/verbs/feel/bearing.ts';

const STEP = 1 / 120;
const SHAFTS = { good: { rough: 0, coasts: 5 }, dry: { rough: 0.12, coasts: 1.4 }, worn: { rough: 0.74, coasts: 0.58 } } satisfies Record<string, Shaft>;

/** Fingers that go a sixth of a turn round with it, faster and faster, and then off until it stands. */
function pushed(shaft: Shaft) {
  const wheel = new Bearing();
  let [caught, uneven] = [0, 0];
  for (let t = 0; t < 0.3; t += STEP) {
    const before = wheel.rate;
    wheel.drive(STEP, 1.5 * (t / 0.3) ** 2, shaft);
    caught += wheel.ticks.length;
    if (t > 0.1) uneven = Math.max(uneven, Math.abs(wheel.rate - before) / STEP);
  }
  wheel.let(PUSH);
  const from = wheel.angle;
  for (let t = 0; !wheel.still && t < 20; t += STEP) wheel.step(STEP, shaft);
  return { ran: (wheel.angle - from) / (Math.PI * 2), caught, uneven };
}

test('a good one runs on, a dry one stops early, a worn one catches under the fingers', () => {
  const [good, dry, worn] = [pushed(SHAFTS.good), pushed(SHAFTS.dry), pushed(SHAFTS.worn)];
  assert.ok(good.ran > 2.5 * dry.ran, `good ran ${good.ran.toFixed(2)} turns, dry ${dry.ran.toFixed(2)}`);
  assert.ok(dry.ran > 1.4 * worn.ran, `dry ran ${dry.ran.toFixed(2)} turns, worn ${worn.ran.toFixed(2)}`);
  assert.equal(good.caught, 0);
  assert.ok(worn.caught >= 2, `the worn one caught ${worn.caught} times`);
  assert.ok(worn.uneven > 2 * good.uneven, `jerks: worn ${worn.uneven.toFixed(1)}, good ${good.uneven.toFixed(1)}`);
});

test('the same push does the same thing twice', () => {
  assert.deepEqual(pushed(SHAFTS.worn), pushed(SHAFTS.worn));
});
