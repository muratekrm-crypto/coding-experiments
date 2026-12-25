/** Check 1 for those who mean well, over ten seeds: what a week leaves over, and that nobody ends with nothing. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { table } from '../../tools/sim/print.ts';
import { mean } from '../day/lives.ts';
import { TASTES } from './hands.ts';
import { end, HEAD, lived, PRICE, returned, row } from './lives.ts';

const all = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((seed) => lived('honest', seed, TASTES['as they pay']));
console.log(table(HEAD, all.map(row)));

test('nobody ends with nothing, and nobody is ever too poor for a belt', () => {
  for (const one of all) {
    assert.ok(Math.min(...one.tin) > 60, `${one.seed}: ${Math.min(...one.tin)}`);
    assert.ok(end(one) > 0.6 * PRICE, `${one.seed}: ${end(one)} in the end`);
  }
});

test('whoever knows who can pay for the better box earns something by it', () => {
  console.log(`for every lira more: ${returned(all).toFixed(2)}`);
  assert.ok(returned(all) > 0.05, returned(all).toFixed(2));
});

test('a week leaves room for one tool, and the shop is nearly paid for', () => {
  const tools = mean(all.map(({ bought }) => Object.keys(bought).length));
  assert.ok(tools >= 3.5, `${tools} in four weeks`);
  const share = mean(all.map(end)) / PRICE;
  assert.ok(share > 0.75 && share < 1.05, `${share.toFixed(2)} of the price`);
});

test('the torque wrench comes in the second week', () => {
  const days = all.map(({ bought }) => bought['torque'] ?? Infinity).sort((a, b) => a - b);
  assert.ok(days[0]! > 5, `one had it on day ${days[0]}`);
  assert.ok(days.filter((day) => day <= 10).length > 6, days.join(' '));
});
