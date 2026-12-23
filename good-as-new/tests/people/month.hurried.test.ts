/** Check 2 for the one who knows nothing about cars, and looks at you. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { table } from '../../tools/sim/print.ts';
import { before, CROOKED, FAIR, HEAD, months, row } from './month.ts';

const { rows, of } = months(['gulizar']);
console.log(table(HEAD, rows.map(row)));
const was = before('gulizar');
const fair = of('gulizar', 'repair', true, FAIR);

test('honest work and honest patches cost no trust at all', () => {
  for (const { hands, word, lost } of [fair, of('gulizar', 'patch', true, FAIR)]) assert.ok(hands > was.hands && word > was.word && lost === 0);
});

test('she can\'t say what it is, but she knows that it isn\'t true, and asks until somebody can', () => {
  for (const work of ['patch', 'padded'] as const) {
    const { out, word, lost, money } = of('gulizar', work, false, FAIR);
    assert.ok(out >= 2 && lost >= 3 && word < 0.6 * was.word && money < 0.2 * fair.money, work);
  }
});

test('she is in a hurry and pays a crooked price more often than not, and you gain nothing by it', () => {
  const dear = of('gulizar', 'repair', true, CROOKED);
  assert.ok(dear.money > 0.8 * fair.money && dear.money < 1.2 * fair.money, `${dear.money} against ${fair.money}`);
  assert.ok(dear.word < fair.word && dear.lost > 0);
});
