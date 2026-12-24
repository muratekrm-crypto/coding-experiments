// Number formatting in both languages. Everything rounds down: the screen never
// shows more sprinkles cleared or more money than the player has.

import { describe, expect, it } from 'vitest';
import { fmtClock, fmtCompact, fmtFixed, fmtInt, fmtMoney, fmtMoneyExact, fmtMoneyShort, fmtPercentNumber, fmtPrice, fmtShareNumber, moneyStep, upper } from '../../src/i18n/format.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';

const CENT = 1_000; // mc

describe('number formatting', () => {
  it('groups digits the English and the Turkish way', () => {
    expect(fmtInt(31_415_926, 'en')).toBe('31,415,926');
    expect(fmtInt(31_415_926, 'tr')).toBe('31.415.926');
    expect(fmtInt(0, 'en')).toBe('0');
    expect(fmtInt(999, 'tr')).toBe('999');
    expect(fmtInt(1000, 'tr')).toBe('1.000');
    expect(fmtInt(1234.99, 'en')).toBe('1,234');
  });

  it('tells without making the words whether a sum of money is written the same', () => {
    let seed = 7;
    const rnd = (): number => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32;
    let same = 0;
    for (let i = 0; i < 20_000; i++) {
      // any size up to a few hundred billion dollars, and another a little above it: the money box from one frame to the next
      const a = Math.floor(10 ** (rnd() * 16));
      const b = a + Math.floor(a * 10 ** (-1 - rnd() * 6));
      const alike = fmtMoney(a, 'en') === fmtMoney(b, 'en');
      if (alike) same++;
      expect(moneyStep(a) === moneyStep(b), `${a} and ${b}`).toBe(alike);
    }
    expect(same).toBeGreaterThan(2_000);
    for (const mc of [999_999 * CENT, 1_000_000 * CENT, 99_999_999 * CENT, 100_000_000 * CENT]) expect(moneyStep(mc - 1) === moneyStep(mc)).toBe(fmtMoney(mc - 1, 'en') === fmtMoney(mc, 'en'));
  });

  it('rounds decimals down and uses the right decimal mark', () => {
    expect(fmtFixed(2.999, 2, 'en')).toBe('2.99');
    expect(fmtFixed(2.999, 2, 'tr')).toBe('2,99');
    expect(fmtFixed(0.35, 2, 'en')).toBe('0.35');
    expect(fmtFixed(1234.5, 1, 'tr')).toBe('1.234,5');
  });

  it('shows money to the cent, rounded down, and compact from $10,000', () => {
    expect(fmtMoney(0, 'en')).toBe('$0.00');
    expect(fmtMoney(CENT - 1, 'en')).toBe('$0.00');
    expect(fmtMoney(CENT, 'en')).toBe('$0.01');
    expect(fmtMoney(123_456 * CENT + 999, 'en')).toBe('$1,234.56');
    expect(fmtMoney(123_456 * CENT, 'tr')).toBe('$1.234,56');
    expect(fmtMoney(999_999 * CENT, 'en')).toBe('$9,999.99');
    // the rate panel's: no cents from $1,000 on (D548)
    expect(fmtMoneyShort(99_999 * CENT + 999, 'en')).toBe('$999.99');
    expect(fmtMoneyShort(100_000 * CENT, 'en')).toBe('$1,000');
    expect(fmtMoneyShort(247_338 * CENT, 'tr')).toBe('$2.473');
    for (const mc of [0, 12_345 * CENT, 1_234_567 * CENT, 125_000_000 * CENT]) expect(fmtMoneyShort(mc, 'tr')).toBe(fmtMoney(mc, 'tr'));
    expect(fmtMoney(1_234_567 * CENT, 'en')).toBe('$12.3K');
    expect(fmtMoney(1_234_567 * CENT, 'tr')).toBe('$12,3K');
    expect(fmtMoney(125_000_000 * CENT, 'en')).toBe('$1.25M');
    expect(fmtPrice(500 * CENT, 'en')).toBe('$5');
    expect(fmtPrice(550 * CENT, 'tr')).toBe('$5,50');
    // a sum written out in full (the contract's arithmetic) is never compact
    expect(fmtMoneyExact(31_415_926 * CENT, 'en')).toBe('$314,159.26');
    expect(fmtMoneyExact(31_415_926 * CENT + 999, 'tr')).toBe('$314.159,26');
    expect(fmtMoneyExact(5 * CENT, 'en')).toBe('$0.05');
    expect(fmtMoneyExact(-5 * CENT, 'en')).toBe('-$0.05');
  });

  it('compacts large counts to three significant digits, rounding down', () => {
    expect(fmtCompact(12_345, 'en')).toBe('12.3K');
    expect(fmtCompact(999_999, 'en')).toBe('999K');
    expect(fmtCompact(1_000_000, 'en')).toBe('1.00M');
    expect(fmtCompact(31_415_926, 'tr')).toBe('31,4M');
  });

  it('moves the progress percentage with the very first sprinkle and never rounds up to done', () => {
    expect(fmtPercentNumber(0, 'en')).toBe('0');
    const one = 1 / TOTAL_SPRINKLES;
    expect(fmtPercentNumber(one, 'en')).toBe('0.000003');
    expect(fmtPercentNumber(one, 'tr')).toBe('0,000003');
    expect(fmtPercentNumber(0.5, 'en')).toBe('50.0');
    expect(fmtPercentNumber((TOTAL_SPRINKLES - 1) / TOTAL_SPRINKLES, 'en')).toBe('99.9');
    expect(fmtPercentNumber(1, 'en')).toBe('100');
    // every step of the first hundred sprinkles shows as a different, rising number
    let prev = -1;
    let changes = 0;
    for (let n = 1; n <= 100; n++) {
      const v = Number(fmtPercentNumber(n / TOTAL_SPRINKLES, 'en'));
      expect(v).toBeGreaterThanOrEqual(prev);
      if (v > prev) changes++;
      prev = v;
    }
    expect(changes).toBeGreaterThan(90);
  });

  it('shows shares (of time, of a price saved) as whole percent from 10% and one decimal below', () => {
    expect(fmtShareNumber(0, 'en')).toBe('0');
    expect(fmtShareNumber(-0.2, 'en')).toBe('0');
    expect(fmtShareNumber(0.005, 'en')).toBe('0.5');
    expect(fmtShareNumber(0.045, 'tr')).toBe('4,5');
    expect(fmtShareNumber(0.0999, 'en')).toBe('9.9');
    expect(fmtShareNumber(0.1, 'en')).toBe('10');
    expect(fmtShareNumber(0.376, 'en')).toBe('37');
    expect(fmtShareNumber(0.999, 'en')).toBe('99');
    expect(fmtShareNumber(1, 'en')).toBe('100');
    expect(fmtShareNumber(1.4, 'en')).toBe('100');
  });

  it('formats the shift clock and upper-cases Turkish i correctly', () => {
    expect(fmtClock(0)).toBe('0:00');
    expect(fmtClock(62)).toBe('1:02');
    expect(fmtClock(3723)).toBe('1:02:03');
    expect(upper('kalan şeker', 'tr')).toBe('KALAN ŞEKER');
    expect(upper('iyi', 'tr')).toBe('İYİ');
    expect(upper('ılık', 'tr')).toBe('ILIK');
    expect(upper('iyi', 'en')).toBe('IYI');
  });
});
