import { describe, expect, it } from 'vitest';
import { clockText, dayOfSeason, seasonOf, weekdayOf, yearOf } from '../../src/shared/calendar';
import {
  cellsOf, contains, footprint, isInside, isOnGrid, overlaps, rotate, snap, toLocal, toTurn, toWorld, type Turn,
} from '../../src/shared/grid';
import { forward, headingOfTurn, headingTo, mixHeading, turnBetween } from '../../src/shared/heading';
import { formatMoney, parseMoney, roundTo5 } from '../../src/shared/money';
import { capitalise, countWords, joinList, plural } from '../../src/shared/text';

const TURNS: Turn[] = [0, 1, 2, 3];

describe('money', () => {
  it.each([
    [0, '0.00'],
    [5, '0.05'],
    [95, '0.95'],
    [123_450, '1,234.50'],
    [100_000_000, '1,000,000.00'],
    [-50, '−0.50'],
  ])('writes %i cents as %s, and reads it back', (cents, text) => {
    expect(formatMoney(cents)).toBe(text);
    expect(parseMoney(text)).toBe(cents);
  });

  it.each([
    ['12', 1200],
    ['.95', 95],
    ['3.2', 320],
    ['ƒ 1,200', 120_000],
    ['-4', -400],
  ])('reads "%s" as people type it', (text, cents) => {
    expect(parseMoney(text)).toBe(cents);
  });

  it.each(['', '.', '-', 'free', '1.234', '1,23', '12,3456', '1.2.3', '1e3'])('does not take "%s" for money', (text) => {
    expect(parseMoney(text)).toBeNull();
  });

  it('rounds to 5 cents', () => {
    expect([0, 2, 3, 7, 8, 12.5, 97, -3, -2].map(roundTo5)).toEqual([0, 0, 5, 5, 10, 15, 95, -5, 0]);
  });
});

describe('text', () => {
  it('counts, joins and capitalises', () => {
    expect([plural(1, 'tin'), plural(0, 'tin'), plural(2, 'loaf', 'loaves')]).toEqual(['1 tin', '0 tins', '2 loaves']);
    expect([joinList([]), joinList(['peas']), joinList(['peas', 'tea']), joinList(['peas', 'beans', 'tea'])]).toEqual([
      '', 'peas', 'peas and tea', 'peas, beans and tea',
    ]);
    expect(capitalise('plum jam')).toBe('Plum jam');
    expect([countWords(''), countWords(' One small  change ')]).toEqual([0, 3]);
  });
});

describe('calendar', () => {
  it('begins on a Monday in spring and has 56 days', () => {
    expect([1, 7, 8, 56].map(weekdayOf)).toEqual(['mon', 'sun', 'mon', 'sun']);
    expect([1, 14, 15, 29, 43, 56, 57].map(seasonOf)).toEqual(['spring', 'spring', 'summer', 'autumn', 'winter', 'winter', 'spring']);
    expect([1, 14, 15, 57].map(dayOfSeason)).toEqual([1, 14, 1, 1]);
    expect([1, 56, 57].map(yearOf)).toEqual([1, 1, 2]);
  });

  it('writes the time', () => {
    expect([0, 8 * 3600, 13 * 3600 + 59 * 60 + 59].map(clockText)).toEqual(['00:00', '08:00', '13:59']);
  });
});

describe('the grid', () => {
  it('turns counter-clockwise seen from above: the front goes from the street to the right', () => {
    expect(TURNS.map((rot) => rotate({ x: 0, z: 1 }, rot))).toEqual([{ x: 0, z: 1 }, { x: 1, z: 0 }, { x: 0, z: -1 }, { x: -1, z: 0 }]);
    expect([-1, 4, 7].map(toTurn)).toEqual([3, 0, 3]);
  });

  it('goes into the world and back', () => {
    for (const rot of TURNS) {
      const at = { x: 3.5, z: -4.25, rot };
      const local = { x: 0.3, z: -0.8 };
      const back = toLocal(toWorld(local, at), at);
      expect(back.x).toBeCloseTo(local.x, 12);
      expect(back.z).toBeCloseTo(local.z, 12);
    }
  });

  it('covers as many cells turned as unturned', () => {
    const shelf = { w: 1, d: 0.5 };
    expect(footprint(shelf, { x: 2, z: -5.75, rot: 0 })).toEqual({ x: [1.5, 2.5], z: [-6, -5.5] });
    expect(footprint(shelf, { x: 0.25, z: -3, rot: 1 })).toEqual({ x: [0, 0.5], z: [-3.5, -2.5] });
    for (const rot of TURNS) expect(cellsOf(footprint(shelf, snap(shelf, { x: 1.9, z: -3.1, rot })))).toHaveLength(2);
    expect(cellsOf({ x: [-0.5, 0.5], z: [-1, -0.5] })).toEqual([[-1, -2], [0, -2]]);
  });

  it('snaps edges to the grid by moving less than half a cell', () => {
    for (const rot of TURNS) {
      for (const size of [{ w: 1, d: 0.5 }, { w: 2, d: 1 }, { w: 0.5, d: 0.5 }]) {
        const free = { x: 1.13, z: -2.37, rot };
        const snapped = snap(size, free);
        expect(isOnGrid(footprint(size, snapped))).toBe(true);
        expect(Math.abs(snapped.x - free.x)).toBeLessThanOrEqual(0.25);
        expect(Math.abs(snapped.z - free.z)).toBeLessThanOrEqual(0.25);
      }
    }
  });

  it('knows neighbours from overlaps', () => {
    const a = { x: [0, 1], z: [0, 1] } satisfies Parameters<typeof overlaps>[0];
    expect(overlaps(a, { x: [1, 2], z: [0, 1] })).toBe(false);
    expect(overlaps(a, { x: [0.5, 2], z: [0.5, 1] })).toBe(true);
    expect(contains(a, { x: [0, 1], z: [0.5, 1] })).toBe(true);
    expect(contains(a, { x: [0, 1.5], z: [0.5, 1] })).toBe(false);
    expect(isInside(a, { x: 1, z: 0 })).toBe(true);
  });
});

describe('headings', () => {
  it('agree with the quarter turns of furniture', () => {
    for (const rot of TURNS) {
      const step = forward(headingOfTurn(rot));
      const front = rotate({ x: 0, z: 1 }, rot);
      expect(step.x).toBeCloseTo(front.x, 12);
      expect(step.z).toBeCloseTo(front.z, 12);
    }
  });

  it('point at things and turn the short way', () => {
    expect(headingTo({ x: 1, z: 1 }, { x: 3, z: 1 })).toBeCloseTo(Math.PI / 2, 12);
    expect(turnBetween(0.1, 2 * Math.PI - 0.1)).toBeCloseTo(-0.2, 12);
    expect(turnBetween(-3, 3)).toBeCloseTo(6 - 2 * Math.PI, 12);
    expect(mixHeading(3, -3, 0.5)).toBeCloseTo(Math.PI, 12);
  });
});
