/**
 * Check 1, original against copy: worth it for whoever knows their customers (`lives.honest.test.ts`), and a
 * waste for whoever changes parts at random. What a life ends with is half luck, so what is counted is the
 * difference in price itself, and who has paid it.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { table } from '../../tools/sim/print.ts';
import { TASTES } from './hands.ts';
import { end, HEAD, lived, PRICE, returned, row } from './lives.ts';

test('whoever puts the better box into everything pays for a good part of it out of their own tin', () => {
  const all = [1, 2, 3, 4, 5].map((seed) => lived('careless', seed, TASTES['only originals']));
  console.log(`${table(HEAD, all.map(row))}\nfor every lira more: ${returned(all).toFixed(2)}`);
  assert.ok(returned(all) < -0.1, returned(all).toFixed(2));
});

test('whoever only ever patches, and says so, stays poor, but nobody ends with nothing', () => {
  const all = [1, 2, 3].map((seed) => lived('patching', seed, TASTES['as they pay']));
  console.log(table(HEAD, all.map(row)));
  for (const one of all) assert.ok(Math.min(...one.tin) > 60 && end(one) > 0.3 * PRICE, `${one.seed}: ${Math.min(...one.tin)}, ${end(one)} in the end`);
});
