// Is a Second Helping clearly faster than the first shift on the same donut
// (docs/SPEC.md, "After the ending": "a faster and different run")? D183 and
// D200.
//
// One run of the reference is one throw of its coin: it buys the best payback
// four times in five and any affordable item otherwise, and a different throw
// early on moves its bell by minutes. On one donut its bell spreads over about
// four to nine minutes from draw to draw (a standard deviation of 0.9% to 1.5%
// of the shift). One first shift against one Second Helping is then a lottery:
// on seed 11 the matrix's own draws were the fastest first shift of four and
// the slowest Second Helping of four, 0.6% apart, where the means of four were
// 3.9% apart. So each shift is played HELP_DRAWS times, with other throws of
// the coin (sim-run.ts coinSeed), and a Second Helping is clearly faster when
// every one of its draws rings the bell before every draw of the first shift:
// if the two shifts were equally fast, that would happen by chance once in 70.
// The means are reported beside it.

/** Draws of the reference's coin per shift and seed: draw 0 is the matrix's own run. */
export const HELP_DRAWS = 4;

export interface HelpingVerdict {
  /** Mean bell of each shift's draws (seconds), null when a draw did not ring it. */
  firstMean: number | null;
  againMean: number | null;
  /** The Second Helping's mean over the first shift's, less one (negative: sooner). */
  change: number | null;
  /** The first shift's fastest bell less the Second Helping's slowest (seconds; above 0: no overlap). */
  gap: number | null;
  /** Every Second Helping draw rang the bell before every first-shift draw. */
  faster: boolean;
}

const mean = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;

/** The verdict on one seed, from the bells (seconds, null: not rung within the cap) of each shift's draws. */
export function helpingVerdict(first: readonly (number | null)[], again: readonly (number | null)[]): HelpingVerdict {
  const f = first.filter((x): x is number => x !== null);
  const a = again.filter((x): x is number => x !== null);
  const whole = f.length === first.length && a.length === again.length && f.length > 0 && a.length > 0;
  const firstMean = f.length === first.length && f.length > 0 ? mean(f) : null;
  const againMean = a.length === again.length && a.length > 0 ? mean(a) : null;
  const gap = whole ? Math.min(...f) - Math.max(...a) : null;
  return {
    firstMean,
    againMean,
    change: firstMean !== null && againMean !== null ? againMean / firstMean - 1 : null,
    gap,
    faster: gap !== null && gap > 0,
  };
}
