/** How a price is seen and heard to change by hand: once for each notch of the wheel. */

const NOTCH = 5;
const QUARTER = 25;
/** A wheel that is spun is only longer, not richer. */
const MOST = 3;

export interface Notches {
  count: number;
  /** With Shift a notch is a quarter of a florin. */
  isQuarter: boolean;
}

export function notchesOf(from: number, to: number): Notches {
  const way = Math.abs(to - from);
  const isQuarter = way >= QUARTER && way % QUARTER === 0;
  return { count: Math.max(1, Math.min(MOST, Math.round(way / (isQuarter ? QUARTER : NOTCH)))), isQuarter };
}
