/** Coins, notes and purses. */
import { describe, expect, it } from 'vitest';
import {
  choosePayment, fillPurse, isNote, payExactly, PIECES, smallestChange, spareCoin, without, worthOf, type Habit, type Piece,
} from '../../src/shared/coins';
import { createRng, int, pick } from '../../src/shared/rng';

const HABITS: Habit[] = ['round', 'exact', 'small'];
/** Every sum a handful of pieces can make, the slow and certain way. */
function allSums(purse: readonly Piece[]): Set<number> {
  let sums = new Set([0]);
  for (const piece of purse) sums = new Set([...sums, ...[...sums].map((sum) => sum + piece)]);
  return sums;
}

describe('the smallest change', () => {
  it('has the fewest pieces for every amount up to sixty florins', () => {
    const fewest = [0];
    for (let step = 1; step <= 6000 / 5; step++) {
      fewest[step] = 1 + Math.min(...PIECES.filter((piece) => piece <= step * 5).map((piece) => fewest[step - piece / 5]!));
    }
    for (let cents = 0; cents <= 6000; cents += 5) {
      const change = smallestChange(cents);
      expect(worthOf(change)).toBe(cents);
      expect(change.length, `for ${cents} cents`).toBe(fewest[cents / 5]);
    }
  });

  it('cannot be had for sums without coins', () => {
    for (const cents of [3, -5, 7.5, Number.NaN]) expect(() => smallestChange(cents)).toThrow(RangeError);
  });
});

describe('a purse', () => {
  it('holds exactly what it should, in pieces that suit its owner', () => {
    const dice = createRng(1, 'purses');
    for (let i = 0; i < 600; i++) {
      const [habit, cents] = [pick(dice, HABITS), int(dice, 0, 2000) * 5];
      const purse = fillPurse(dice, cents, habit);
      expect(worthOf(purse)).toBe(cents);
      expect(purse).toEqual(purse.toSorted((a, b) => b - a));
      expect(purse.length).toBeLessThan(110);
      if (habit === 'round') expect(purse.filter((piece) => !isNote(piece)).length).toBeLessThan(40);
      if (habit === 'small' && cents <= 400) expect(purse.every((piece) => piece <= 50)).toBe(true);
    }
  });

  it('gives up only what is in it', () => {
    expect(without([500, 100, 100, 5], [100, 5])).toEqual([500, 100]);
    expect(without([500, 100], [100, 100])).toBeNull();
    expect(spareCoin([1000, 100, 50, 20], 60)).toBe(50);
    expect(spareCoin([1000, 500], 5000)).toBeNull();
  });
});

describe('paying', () => {
  it('is always possible with enough in the purse, with nothing on the tray that is not needed', () => {
    const dice = createRng(2, 'paying');
    for (let i = 0; i < 400; i++) {
      const habit = pick(dice, HABITS);
      const purse = fillPurse(dice, int(dice, 20, 1200) * 5, pick(dice, HABITS));
      const cents = int(dice, 1, worthOf(purse) / 5 + 40) * 5;
      const paid = choosePayment(purse, cents, habit);
      if (cents > worthOf(purse)) {
        expect(paid).toBeNull();
        continue;
      }
      expect(without(purse, paid!)).not.toBeNull();
      const above = worthOf(paid!) - cents;
      expect(above).toBeGreaterThanOrEqual(0);
      for (const piece of paid!) expect(piece, `${paid!.join(' ')} for ${cents}`).toBeGreaterThan(above);
    }
  });

  it('is exact whenever that can be done, for those who like it', () => {
    const dice = createRng(3, 'exact');
    for (let i = 0; i < 300; i++) {
      const purse = Array.from({ length: int(dice, 1, 9) }, () => pick(dice, PIECES));
      const cents = int(dice, 1, worthOf(purse) / 5) * 5;
      const possible = allSums(purse).has(cents);
      expect(payExactly(purse, cents) !== null).toBe(possible);
      for (const habit of ['exact', 'small'] as const) expect(worthOf(choosePayment(purse, cents, habit)!) === cents).toBe(possible);
    }
  });

  it.each<[string, Piece[], number, Habit, boolean, Piece[]]>([
    ['with a note', [2000, 1000, 500, 200, 100, 50, 20, 10, 5], 735, 'round', false, [1000]],
    ['with one coin instead of a handful', [2000, 200, 100, 50, 20, 20, 5], 175, 'round', false, [200]],
    ['with a few pieces rather than a note that is far too large', [5000, 1000, 200, 50, 5], 1230, 'round', false, [1000, 200, 50]],
    ['with coins on top, so that the change comes out even', [2000, 200, 20, 10, 5], 1035, 'round', true, [2000, 20, 10, 5]],
    ['to the cent', [1000, 200, 100, 50, 20, 10, 5], 385, 'exact', false, [200, 100, 50, 20, 10, 5]],
    ['with a heap of small coins', [100, 50, 50, 20, 20, 20, 10, 10, 10, 5, 5], 100, 'small', false, [20, 20, 20, 10, 10, 10, 5, 5]],
  ])('%s', (_, purse, cents, habit, eases, expected) => {
    expect(choosePayment(purse, cents, habit, eases)).toEqual(expected);
  });
});
