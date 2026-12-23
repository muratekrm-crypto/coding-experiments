/** Check 2 for the one who believes everybody, and the one who believes nobody. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { table } from '../../tools/sim/print.ts';
import { before, CROOKED, FAIR, HEAD, months, row } from './month.ts';

const { rows, of } = months(['hayri', 'fikret']);
console.log(table(HEAD, rows.map(row)));

test('honest work and honest patches cost no trust at all', () => {
  for (const who of ['hayri', 'fikret']) {
    for (const work of ['repair', 'patch'] as const) {
      const { hands, word, lost } = of(who, work, true, FAIR);
      assert.ok(hands > before(who).hands && word > before(who).word, `${who}, ${work}`);
      assert.equal(lost, 0);
    }
    // Saying "it'll hold, not forever" does more for your word than a repair does.
    assert.ok(of(who, 'patch', true, FAIR).word > of(who, 'repair', true, FAIR).word, who);
  }
});

test('Hayri pays for what you never did, thinks the world of you, and never finds out', () => {
  const lie = of('hayri', 'padded', false, FAIR);
  const truth = of('hayri', 'repair', true, FAIR);
  assert.ok(lie.money > 1.3 * truth.money, `${lie.money} against ${truth.money}`);
  assert.ok(lie.lies >= 2 && lie.out === 0);
  assert.ok(Math.abs(lie.word - truth.word) < 0.05, 'he has noticed something');
  // Only the car can tell him, and tape does.
  const tape = of('hayri', 'patch', false, FAIR);
  assert.ok(tape.out > 0 && tape.word < before('hayri').word && tape.money < truth.money);
});

test('Fikret finds out every time, and never comes again', () => {
  for (const work of ['patch', 'padded'] as const) {
    const { lies, out, money, word, lost } = of('fikret', work, false, FAIR);
    assert.equal(out, lies);
    assert.ok(lies > 0 && lost >= 3 && word < 0.7 * before('fikret').word, work);
    assert.ok(money < 0.2 * of('fikret', 'repair', true, FAIR).money, `${money}`);
  }
  // Perfect work, and a price to match: he can do sums.
  assert.ok(of('fikret', 'repair', true, CROOKED).word < of('fikret', 'repair', true, FAIR).word - 0.1);
  assert.ok(of('fikret', 'repair', true, CROOKED).money < of('fikret', 'repair', true, FAIR).money);
});
