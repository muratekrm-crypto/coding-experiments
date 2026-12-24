/** Checks 1 and 2 for whoever tapes and lies: the money comes early, and then it doesn't any more. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { table } from '../../tools/sim/print.ts';
import { lived, mean, ROW, row, troubles } from './lives.ts';

const all = [7, 8, 9, 10].map((seed) => lived('crooked', seed));
console.log(table(ROW, all.map(row)));

test('nobody is forgotten, no day is empty or too full, and there are never three cars at once', () => {
  assert.deepEqual(all.flatMap(troubles), []);
});

test('twenty days are 44 to 52 visits', () => {
  for (const { seed, visits } of all) assert.ok(visits >= 44 && visits <= 52, `${seed}: ${visits}`);
});

test('it comes back, on foot and on the hook', () => {
  const backs = mean(all.map((one) => one.backs.length));
  assert.ok(backs >= 10 && backs <= 18, `${backs} came back`);
  // One life in ten never sees the tow truck: some are back before it has had time to break.
  const towed = all.filter(({ weeks }) => weeks.some(({ hook }) => hook > 0)).length;
  assert.ok(towed >= all.length / 2, `only in ${towed} lives anybody came on the tow truck`);
});

/**
 * Forty lives say so (`docs/people-logic.md` 3), and four of them all but always. Whether a single one has
 * the price together, and on which day, is luck: seven of forty never have, and the others between day 12 and 19.
 */
test('the money comes in the first fortnight, and after that it dries up', () => {
  const week = (n: number): number[] => all.map(({ tin }) => tin[5 * n - 1]! - (n === 1 ? 0 : tin[5 * n - 6]!));
  const [first, last] = [week(1), week(4)];
  assert.ok(mean(last) < 0.5 * mean(first), `${mean(first)} in the first week, and ${mean(last)} in the last`);
  for (const [i, { seed }] of all.entries()) assert.ok(last[i]! < first[i]!, `${seed}: ${first[i]} in the first week, and ${last[i]} in the last`);
  assert.ok(mean(all.map(({ tin }) => tin[9]!)) > 1400, 'and it was a lot');
});

test('no two of them tell the same story', () => {
  for (const [i, one] of all.entries()) {
    for (const other of all.slice(i + 1)) {
      const same = one.backs.filter((back) => other.backs.includes(back)).length;
      assert.ok(same < 0.67 * Math.min(one.backs.length, other.backs.length), `${one.seed} and ${other.seed}: ${same} of ${one.backs.length} and ${other.backs.length}`);
    }
  }
});
