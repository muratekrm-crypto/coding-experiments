/** The whole front of the engine comes off and goes on again, with a mouse and nothing else. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SlotId } from '../../src/sim/index.ts';
import { watchArms } from './arms.ts';
import { lab } from './lab.ts';
import { mechanic } from './mechanic.ts';

const FRONT: readonly SlotId[] = ['lead_1', 'lead_2', 'dist_cap', 'rotor', 'hose_top', 'belt', 'fan', 'alternator', 'water_pump', 'thermostat', 'radiator'];

test('everything at the front of the engine comes off by hand, and goes on again', async () => {
  const l = await lab({ shows: 4, cuts: false });
  const { off, on, order, tension } = mechanic(l);
  const strange = watchArms(l);
  const before = structuredClone(l.rules.car);
  const heard = () => l.work.notes.slice(-12).map(({ what, on: where }) => `${what} ${where}`).join(', ');

  for (const slot of FRONT) assert.ok(off(slot), `${slot} doesn't come off: ${heard()}`);
  assert.ok(['hose_bottom', 'thermostat_housing'].every((slot) => order.includes(slot)), 'what is in the way comes off with it');
  assert.equal(l.parts.layout.all.length, order.length, 'all of it lies somewhere');

  // Enough for today. Somebody opens the save tomorrow, and goes on.
  l.reload();
  l.step(0.5);
  for (const slot of order.toReversed()) assert.ok(l.fitted(slot) || on(slot), `${slot} doesn't go on again: ${heard()}`);
  assert.ok(tension(), `the belt can't be set: ${heard()}`);
  assert.ok(l.work.notes.some(({ what, on: where }) => what === 'touch' && where === 'belt'), 'with a finger on it');
  const { parts, bolts } = l.rules.car;
  assert.deepEqual(Object.keys(parts).filter((slot) => parts[slot]!.fitted !== before.parts[slot]!.fitted), [], 'every part is where it was');
  assert.ok(l.rules.give() > 6 && l.rules.give() < 14, `the belt gives ${l.rules.give().toFixed(1)} mm`);
  assert.deepEqual(Object.keys(bolts).filter((id) => before.bolts[id]!.turn >= 0.85 && bolts[id]!.turn < 0.85), [], 'nothing is loose that was tight');
  assert.deepEqual(Object.keys(bolts).filter((id) => bolts[id]!.stripped), Object.keys(bolts).filter((id) => before.bolts[id]!.stripped), 'no thread is spoilt');
  assert.equal(l.parts.laid, false, 'the cloth is empty');
  assert.deepEqual(strange, [], 'and all of it was done with arms of one\'s own');
});
