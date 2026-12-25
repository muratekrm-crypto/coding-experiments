/** The post of the morning: which coupon lies on the mat, and what is printed on it. */
import { expect, it } from 'vitest';
import { lines } from '../../src/data/index';
import { brokenIn, goodsOf, postOf } from '../../src/game/day/post';
import { startPreset } from '../../src/test/presets';

const morning = (day: number, more: { phase?: 'morning' | 'open' | 'closing' | 'evening'; open?: string[] } = {}) => {
  const { state } = startPreset('day1', { seed: 1 });
  Object.assign(state.clock, { day, phase: more.phase ?? 'morning' });
  state.orders.offered = lines.all.filter(({ from }) => from !== null && from <= day).map(({ id }) => id);
  state.orders.open.push(...((more.open ?? []) as typeof state.orders.open));
  return postOf(state);
};

it('brings each line once, on the first morning on which it can be had', () => {
  const brought = Array.from({ length: 40 }, (_, i) => morning(i + 1));
  const wanted = lines.all.filter(({ from }) => from !== null && from >= 2 && from <= 40);
  expect(brought.flat()).toEqual(wanted.toSorted((a, b) => (a.from ?? 0) - (b.from ?? 0)).map(({ id }) => id));
  expect(brought[0]).toEqual([]);
  expect(morning(4)).toEqual(['from_the_sea']);
});

it('leaves it there until it is taken on or the day is over', () => {
  expect(morning(4, { phase: 'open' })).toEqual(['from_the_sea']);
  expect(morning(4, { phase: 'evening' })).toEqual([]);
  expect(morning(4, { open: ['from_the_sea'] })).toEqual([]);
  expect(morning(5)).not.toContain('from_the_sea');
});

it('prints the name in two lines at most, and what is in it below', () => {
  expect(brokenIn('Breakfast')).toEqual(['Breakfast']);
  expect(brokenIn('From the sea')).toHaveLength(2);
  for (const { id, name } of lines.all) {
    expect(brokenIn(name).join(' ')).toBe(name);
    const rows = goodsOf(id);
    expect(rows.length).toBeLessThanOrEqual(2);
    expect(rows[0]).not.toBe('');
  }
});
