// The sales slip for a pour's pay, as figures and words, without the page (src/ui/hud.ts draws it). The brief:
// "Receipts (sales, away progress, the ending) are thermal paper with a dot-matrix face" (docs/SPEC.md,
// "Interface"). A pour paid at an inlet, or a hopper unloaded from the Glazier, prints a small slip over the pouch:
// what went down the tube, at what price a sprinkle, the total, and, while a credit is being paid, the credit's
// share. Sales that come while a slip is still up are added to it rather than printing another (merged, as the
// feedback table merges frequent events), and it goes SLIP_STAY seconds after the last one. Money is integer mc and
// is rounded down on screen, as everywhere. No DOM here.

import { fmtFixed, fmtInt, fmtMoney, t } from '../i18n/index.ts';

/** How long a slip stays after the last sale added to it, seconds. */
export const SLIP_STAY = 3.5;

/** Thousandths of a cent in a dollar. */
const MC_DOLLAR = 100_000;

/**
 * What a credit had of a sale: nothing (none was being paid), half (a certificate issued on credit takes "half of
 * each payment until it is settled", docs/SPEC.md, and src/sim/removal.ts pay() cuts it), or the last of what was
 * owed, so it is paid off now.
 */
export type SlipCredit = 'none' | 'half' | 'paid';

/** What a slip adds up: sprinkles, money (mc), how many sales, and what a credit had of them. */
export interface Sale {
  n: number;
  mc: number;
  sales: number;
  credit: SlipCredit;
}

const CREDIT_RANK: Record<SlipCredit, number> = { none: 0, half: 1, paid: 2 };

/** A sale added to the slip that is up (null: none is), or put on a new one. A credit paid off stays said. */
export function addSale(open: Sale | null, n: number, mc: number, credit: SlipCredit): Sale {
  if (!open) return { n, mc, sales: 1, credit };
  return { n: open.n + n, mc: open.mc + mc, sales: open.sales + 1, credit: CREDIT_RANK[credit] > CREDIT_RANK[open.credit] ? credit : open.credit };
}

/**
 * A price a sprinkle (mc, may be fractional: the average of a pour that mixed toppings) in dollars, rounded down:
 * cents from a dollar up ("$4.37"); under a dollar, to a hundredth of a cent with the zeros after the cents left
 * off ("$0.01", "$0.0125", "$0.28"), since a sprinkle is often worth a cent or a part of one.
 */
export function priceText(mcEach: number): string {
  if (mcEach >= MC_DOLLAR) return fmtMoney(Math.floor(mcEach));
  const text = fmtFixed(mcEach / MC_DOLLAR, 4);
  // "0.0100" -> "0.01", "0.2800" -> "0.28", "0.0125" stays (the decimal mark is the language's own)
  return '$' + text.replace(/(\d{2}\d*?)0+$/, '$1');
}

/** The slip's lines in the current language. */
export interface SlipText {
  head: string;
  qty: string;
  each: string;
  totalLabel: string;
  total: string;
  /** The credit's share, while a credit was being paid; null otherwise. */
  credit: string | null;
}

export function slipText(s: Sale): SlipText {
  return {
    head: t('slip.head'),
    qty: s.n === 1 ? t('slip.qtyOne') : t('slip.qty', { n: fmtInt(s.n) }),
    each: t('slip.each', { price: priceText(s.n > 0 ? s.mc / s.n : 0) }),
    totalLabel: t('slip.total'),
    total: fmtMoney(s.mc),
    credit: s.credit === 'half' ? t('slip.credit') : s.credit === 'paid' ? t('slip.creditPaid') : null,
  };
}
