/** Check 1 for whoever tapes and lies: the torque wrench comes early, and somebody asks for the second coil. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { table } from '../../tools/sim/print.ts';
import { mean } from '../day/lives.ts';
import { TASTES } from './hands.ts';
import { end, HEAD, lived, PRICE, row } from './lives.ts';

const all = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((seed) => lived('crooked', seed, TASTES['as they pay']));
console.log(table(HEAD, all.map(row)));

test('nobody ends with nothing', () => {
  for (const one of all) {
    assert.ok(Math.min(...one.tin) > 60, `${one.seed}: ${Math.min(...one.tin)}`);
    assert.ok(end(one) > 0.5 * PRICE, `${one.seed}: ${end(one)} in the end`);
  }
});

test('the torque wrench is there about the fourth day', () => {
  const days = all.map(({ bought }) => bought['torque'] ?? Infinity);
  assert.ok(days.every((day) => day >= 2 && day <= 6), days.join(' '));
  assert.ok(Math.round(mean(days)) === 4, days.join(' '));
});

test('whoever sells the same thing to the same people is asked about it', () => {
  const asked = all.filter(({ again }) => again > 0).length;
  assert.ok(asked >= 6, `only in ${asked} lives of ten`);
});
