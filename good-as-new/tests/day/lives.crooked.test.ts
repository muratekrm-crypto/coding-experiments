/** Checks 1 and 2 for whoever tapes and lies: the money is there early, and then it isn't. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { table } from '../../tools/sim/print.ts';
import { lived, mean, ROW, row, troubles } from './lives.ts';

const PRICE = 2500;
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
  // Some are back before it has had time to break.
  const towed = all.filter(({ weeks }) => weeks.some(({ hook }) => hook > 0)).length;
  assert.ok(towed >= all.length - 1, `only in ${towed} lives anybody came on the tow truck`);
});

test('the money is there after the third week, and a week later there is less than they think', () => {
  const days = all.map(({ tin }) => tin.findIndex((left) => left >= PRICE) + 1);
  const there = mean(days.map((day) => (day === 0 ? 20 : day)));
  // Two days later than when "I'm sorry" still brought back whoever had paid five hundred for nothing.
  assert.ok(there >= 13 && there <= 18, `on days ${days.join(', ')}`);
  for (const { tin, seed } of all) {
    // What a day has brought up to the best one, and what it brings from there on.
    const top = tin.findIndex((left) => left >= PRICE);
    if (top < 0 || top > 14) continue;
    const pace = tin[top]! / (top + 1);
    const then = (tin[top + 5]! - tin[top]!) / 5;
    assert.ok(then < 0.5 * pace, `${seed}: ${pace.toFixed(0)} a day, and then ${then.toFixed(0)}`);
  }
});

test('no two of them tell the same story', () => {
  for (const [i, one] of all.entries()) {
    for (const other of all.slice(i + 1)) {
      const same = one.backs.filter((back) => other.backs.includes(back)).length;
      assert.ok(same < 0.67 * Math.min(one.backs.length, other.backs.length), `${one.seed} and ${other.seed}: ${same} of ${one.backs.length} and ${other.backs.length}`);
    }
  }
});
