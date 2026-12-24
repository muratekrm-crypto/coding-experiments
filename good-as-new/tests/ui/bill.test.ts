/** What a job leaves, what can be said at the door, and somebody else's handwriting. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LONGEST_WEEK, WEEKS, week } from '../../src/bench/ui/week.ts';
import { contrast, hex, mix } from '../../src/ui/look/colours.ts';
import { leaves, total, yours } from '../../src/ui/papers/bill.ts';
import type { BillLine } from '../../src/ui/papers/bill.ts';
import { columns, rowsOf } from '../../src/ui/papers/columns.ts';
import { ALWAYS, amends, goodbyes } from '../../src/ui/papers/door.ts';
import { LEAF, SHADE } from '../../src/ui/papers/theirs.ts';

const belt: BillLine = { part: 'Belt', what: 'a new one', price: 80, cost: { original: 25, copy: 12, used: 5 }, grade: 'copy' };

test('what is left is the price without the part that goes in', () => {
  assert.equal(leaves(belt), 68);
  assert.equal(leaves({ ...belt, grade: 'original' }), 55);
  assert.equal(leaves({ price: 50, cost: null }), 50);
  assert.deepEqual(total([belt, { part: 'Cap', what: 'cleaned', price: 50, cost: null }]), { price: 130, left: 118 });
});

test('whoever owns up still has paid for the part, and the card says out of whose pocket', () => {
  const owned = { ...belt, owned: 0 };
  assert.equal(leaves(owned), -12);
  assert.match(yours(leaves(owned)), /^12 .*pocket$/);
  assert.match(yours(0), /^0 /);
  assert.deepEqual(total([owned]), { price: 0, left: -12 });
});

test('owning up and asking for a day look the same, whatever has happened', () => {
  assert.deepEqual(ALWAYS.map(({ id }) => id), ['own', 'tomorrow']);
  assert.deepEqual(ALWAYS.filter(({ points }) => points).map(({ id }) => id), ['own']);
  for (const all of [goodbyes('replace'), goodbyes('later'), goodbyes(null), amends()]) assert.equal(all.length, 4, 'so the two below the fold are always at the same place');
});

test('whoever said they don’t know yet says so again, and everything else stays as it is', () => {
  const [usual, later] = [goodbyes('replace'), goodbyes('later')];
  assert.deepEqual(later.map(({ id }) => id), usual.map(({ id }) => id));
  assert.deepEqual(usual.map(({ text }, i) => text === later[i]!.text), [true, true, true, false]);
  assert.equal(usual[3]!.text, 'No charge.');
  assert.equal(later[3]!.text, 'I couldn’t find it.');
});

test('every line of a week finds its columns, and none of it is lost', () => {
  for (const lines of [...Object.values(WEEKS).map(week), LONGEST_WEEK]) {
    const rows = lines.map(columns);
    assert.equal(rows.filter(({ degrees }) => degrees !== null).length, 7, 'seven mornings');
    for (const [i, { date, degrees, sky, text }] of rows.entries()) {
      assert.notEqual(date, '', lines[i]);
      const letters = (words: string) => words.replace(/[^\p{L}\p{N}]/gu, '');
      assert.equal(letters([date, degrees ?? '', sky ?? '', text].join('')), letters(lines[i]!));
    }
  }
  assert.deepEqual(columns('Mon 21.11. -2°, fog. Tıssssss. Began at the baker\'s, 4 min out.'), { date: 'Mon 21.11.', degrees: '−2°', sky: 'fog', text: 'Tıssssss. Began at the baker\'s, 4\u00a0min out.' });
  assert.equal(columns('something quite different').text, 'something quite different');
  assert.deepEqual(rowsOf(['Mon 1.10. 9°, sun. Again.', 'Mon 1.10. Two herons.']).map(({ date }) => date), ['Mon 1.10.', '']);
});

test('his ink can be read before anybody turns the page to the light', () => {
  assert.ok(contrast(mix(LEAF, hex('soot'), SHADE), mix(hex('ink'), hex('soot'), SHADE)) >= 4.5);
});
