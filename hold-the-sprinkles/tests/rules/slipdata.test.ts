// The sales slip a pour prints (src/ui/slipdata.ts; docs/SPEC.md, "Interface": "Receipts (sales, away progress, the
// ending) are thermal paper with a dot-matrix face"; job M6-20): what it adds up when pours come quickly, the price a
// sprinkle as it is written (rounded down, to a hundredth of a cent under a dollar), and its words in both languages.

import { afterEach, describe, expect, it } from 'vitest';
import { setLocale } from '../../src/i18n/index.ts';
import { SLIP_STAY, addSale, priceText, slipText } from '../../src/ui/slipdata.ts';

afterEach(() => setLocale('en'));

describe('the sales slip', () => {
  it('adds the pours that come while it is up: sprinkles, money and sales; a credit paid off stays said', () => {
    let s = addSale(null, 120, 120_000, 'none');
    expect(s).toEqual({ n: 120, mc: 120_000, sales: 1, credit: 'none' });
    s = addSale(s, 80, 100_000, 'half');
    expect(s).toEqual({ n: 200, mc: 220_000, sales: 2, credit: 'half' });
    s = addSale(s, 10, 12_500, 'paid');
    expect(s.credit).toBe('paid');
    s = addSale(s, 5, 6_250, 'none');
    expect(s).toEqual({ n: 215, mc: 238_750, sales: 4, credit: 'paid' });
    // brief: a few seconds after the last pour
    expect(SLIP_STAY).toBeGreaterThanOrEqual(2);
    expect(SLIP_STAY).toBeLessThanOrEqual(5);
  });

  it('writes a price a sprinkle rounded down: cents from a dollar, a hundredth of a cent under one', () => {
    expect(priceText(1_000)).toBe('$0.01');
    expect(priceText(1_250)).toBe('$0.0125');
    expect(priceText(1_259.9)).toBe('$0.0125');
    expect(priceText(28_000)).toBe('$0.28');
    expect(priceText(10_000)).toBe('$0.10');
    expect(priceText(999)).toBe('$0.0099');
    expect(priceText(0)).toBe('$0.00');
    expect(priceText(100_000)).toBe('$1.00');
    expect(priceText(437_999)).toBe('$4.37');
    setLocale('tr');
    expect(priceText(1_250)).toBe('$0,0125');
    expect(priceText(437_999)).toBe('$4,37');
  });

  it('says it in both languages, in the language of the moment: quantity, price, total, the credit\'s share', () => {
    const sale = addSale(addSale(null, 1_234, 1_542_500, 'half'), 1_000, 1_250_000, 'none');
    expect(slipText(sale)).toEqual({
      head: 'Sale',
      qty: '2,234 sprinkles',
      each: 'at $0.0125 each',
      totalLabel: 'Total',
      total: '$27.92',
      credit: 'Half went to the credit',
    });
    expect(slipText(addSale(null, 1, 1_000, 'none'))).toMatchObject({ qty: '1 sprinkle', each: 'at $0.01 each', total: '$0.01', credit: null });
    expect(slipText(addSale(null, 3, 3_000, 'paid')).credit).toBe('Credit paid off');
    setLocale('tr');
    expect(slipText(sale)).toEqual({
      head: 'Satış',
      qty: '2.234 şeker',
      each: 'tanesi $0,0125',
      totalLabel: 'Toplam',
      total: '$27,92',
      credit: 'Yarısı borca gitti',
    });
    expect(slipText(addSale(null, 3, 3_000, 'paid')).credit).toBe('Borç kapandı');
  });
});
