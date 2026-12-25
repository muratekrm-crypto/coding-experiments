/** The calendar on the wall: a leaf for every day of the game, and what stands on it belongs to its date. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { slice, whole } from '../../src/content/days.ts';
import { LEAVES } from '../../src/content/leaves.ts';
import { dateOf } from '../../src/sim/day/calendar.ts';

const nights = LEAVES.map((_, i) => i + 1);
const on = (day: number, month: number) => {
  const night = nights.find((one) => {
    const date = dateOf(whole, one);
    return date.day === day && date.month === month;
  });
  assert.ok(night !== undefined, `${day}/${month}`);
  return LEAVES[night - 1]!;
};

test('there is one for every day until the last, and none says what another has said', () => {
  assert.equal(LEAVES.length, whole.days.at(-1)!.on);
  assert.deepEqual(whole.begins, slice.begins);
  assert.equal(new Set(LEAVES.map(([, says]) => says)).size, LEAVES.length);
  // Beans come back, as they do.
  assert.ok(new Set(LEAVES.map(([dish]) => dish)).size > LEAVES.length - 6);
});

test('what stands on them belongs to their date', () => {
  assert.match(on(29, 10)[1], /Republic Day/);
  assert.match(on(10, 11)[1], /five past nine/);
  assert.match(on(24, 11)[1], /Teachers’ Day/);
  assert.match(on(1, 12)[1], /^Thirty leaves/);
  assert.match(on(19, 12)[1], /on Wednesday/);
  assert.equal(dateOf(whole, nights.find((one) => on(21, 12) === LEAVES[one - 1])!).weekday, 2, 'the shortest day is a Wednesday');
  assert.match(on(21, 12)[1], /longest night/);
  assert.match(on(31, 12)[1], /^Last leaf/);
  for (const night of nights) {
    const says = LEAVES[night - 1]![1];
    const { weekday } = dateOf(whole, night);
    if (/\bSundays?\b/.test(says)) assert.equal(weekday, 6, says);
    if (/\bMondays?\b/.test(says)) assert.equal(weekday, 0, says);
  }
});

test('they fit on the leaf: two lines to think about, two to eat', () => {
  for (const [dish, says] of LEAVES) {
    assert.ok(says.length <= 68 && dish.length <= 32, says);
    assert.match(says, /^[A-Z“].*[.!?]$/);
    assert.doesNotMatch(says + dish, /["']/, 'the marks of a printer');
  }
});
