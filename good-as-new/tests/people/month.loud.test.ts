/** Check 2 for the loud one, and the one with the form. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { table } from '../../tools/sim/print.ts';
import { before, CROOKED, FAIR, HEAD, months, row } from './month.ts';

const PEOPLE = ['bayram', 'rustu'] as const;
const { rows, of } = months(PEOPLE);
console.log(table(HEAD, rows.map(row)));

test('honest work and honest patches cost no trust at all', () => {
  for (const who of PEOPLE) {
    for (const work of ['repair', 'patch'] as const) {
      const { hands, word, lost } = of(who, work, true, FAIR);
      assert.ok(hands > before(who).hands && word > before(who).word && lost === 0, `${who}, ${work}`);
    }
  }
});

test('a lie is free until it is found out, and dear from then on', () => {
  const first = of('bayram', 'padded', false, FAIR);
  const honest = of('bayram', 'repair', true, FAIR);
  assert.ok(first.week > 2 * honest.week, `after a week ${first.week} against ${honest.week}`);
  assert.ok(first.money < 0.8 * honest.money, `after a month ${first.money} against ${honest.money}`);
  for (const who of PEOPLE) {
    for (const work of ['patch', 'padded'] as const) {
      const { out, word, lost, money } = of(who, work, false, FAIR);
      assert.ok(out > 0 && word < 0.9 * before(who).word && lost >= 2, `${who}, ${work}`);
      assert.ok(money < 0.8 * of(who, 'repair', true, FAIR).money, `${who}, ${work}: ${money}`);
    }
  }
});

test('perfect work at a crooked price has a price of its own', () => {
  for (const who of PEOPLE) {
    const dear = of(who, 'repair', true, CROOKED);
    const fair = of(who, 'repair', true, FAIR);
    assert.ok(dear.word < fair.word && dear.lost > 0 && dear.money < fair.money, who);
  }
});
