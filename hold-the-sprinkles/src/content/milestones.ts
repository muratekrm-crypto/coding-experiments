// Milestones: round numbers on the counter (docs/SPEC.md, "Milestones"). The
// 1-2-5 ladder of sprinkles removed while progress is exponential, then shares
// of the donut through the middle and late game, then a countdown of what is
// left. Each pays stars and gets a short ceremony (a flourish on the counter
// when two land within a minute of each other).
//
// The brief asks for one every 5 to 15 minutes until the countdown, chosen from
// the measured progress curve. The ladder alone is too coarse where progress
// slows (2.5x a rung is half an hour around 1:30), and so are the tenths before
// 40% (a tenth is half an hour around 2:30), so the first values fill those
// stretches with 3-and-7 rungs and with 12.5%, 16%, 25% and 35%: see
// docs/DECISIONS.md D84 (16% was 15% until LG-8, which split the stretch from
// 12.5% to 20% evenly on the measured runs). tests/content/systems.test.ts
// checks the spacing on the planned curve (tools/balance/design.ts); the
// balance simulator measures it on the real one and gates it on every
// reference run (tools/balance/bands.ts,
// `milestone.gap` and `milestone.floor`). Chosen again from the measured curve
// in D199: 1,250,000 (1,000,000 to 1,500,000 took 13:45 to 16:10 on the five
// matrix seeds) and 45% (40% to 50% took 12:34 to 14:12).
// The rules pay them in the order they come (src/sim/stars.ts).

export type MilestoneKind = 'ladder' | 'share' | 'countdown';

export interface MilestoneDef {
  kind: MilestoneKind;
  /** ladder: sprinkles removed; share: share of the donut removed (0..1); countdown: sprinkles left. */
  n: number;
  stars: number;
  planned?: boolean;
  /**
   * Chosen from the measured runs rather than the planned curve (D199): the balance bands hold its
   * spacing on every reference run (`milestone.gap`, `milestone.floor`), and the planned curve, which
   * runs ahead of the measured one here, does not hold it to the five-minute floor.
   */
  fromRuns?: boolean;
}

const ladder = (n: number): MilestoneDef => ({ kind: 'ladder', n, stars: 1 });
/** Tenths of the donut pay two stars; the shares between them pay one. */
const share = (n: number): MilestoneDef => ({ kind: 'share', n, stars: Math.round(n * 1000) % 100 === 0 ? 2 : 1 });
const left = (n: number): MilestoneDef => ({ kind: 'countdown', n, stars: 1 });

/** The thresholds D199 chose from the measured runs. */
const FROM_RUNS: ReadonlySet<number> = new Set([1_250_000, 0.45]);
const fromRuns = (m: MilestoneDef): MilestoneDef => (FROM_RUNS.has(m.n) ? { ...m, fromRuns: true } : m);

export const MILESTONES: readonly MilestoneDef[] = [
  ...[1_000, 2_000, 5_000, 10_000, 20_000, 50_000, 100_000, 200_000, 300_000, 500_000, 700_000, 1_000_000, 1_250_000, 1_500_000, 2_000_000, 2_500_000].map(ladder).map(fromRuns),
  ...[0.1, 0.125, 0.16, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.6, 0.7, 0.8, 0.9].map(share).map(fromRuns),
  ...[1_000_000, 100_000, 10_000, 1_000, 100, 10].map(left),
];

/** The rungs the brief names; they may land closer than five minutes apart. */
export const NAMED_RUNGS: readonly number[] = [1_000, 2_000, 5_000, 10_000];

/**
 * Whether the brief itself names this threshold: a rung of the 1-2-5 ladder, a tenth of the donut or a
 * step of the countdown. The rest were chosen to keep the spacing (D84, D199). The brief's own early
 * rungs come faster than five minutes apart, so the five-minute floor binds only a gap with a chosen
 * threshold at one end or both (D199).
 */
export function namedByBrief(m: MilestoneDef): boolean {
  if (m.kind === 'countdown') return true;
  if (m.kind === 'share') return Math.abs(m.n * 10 - Math.round(m.n * 10)) < 1e-9;
  let e = 1;
  while (e * 10 <= m.n) e *= 10;
  return m.n === e || m.n === 2 * e || m.n === 5 * e;
}

/** Sprinkles removed when a milestone is reached, out of `total`. */
export function milestoneRemoved(m: MilestoneDef, total: number): number {
  if (m.kind === 'ladder') return m.n;
  if (m.kind === 'share') return Math.ceil(m.n * total);
  return total - m.n;
}
