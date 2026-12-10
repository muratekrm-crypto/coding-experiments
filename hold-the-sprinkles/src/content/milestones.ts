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
// stretches with 3-and-7 rungs and with 12.5%, 15%, 25% and 35%: see
// docs/DECISIONS.md D84. tests/content/systems.test.ts checks the spacing on
// the planned curve (tools/balance/design.ts); the balance simulator measures
// it on the real one once milestones are built (M4), and the thresholds are
// chosen again from that.
//
// Planned (M4): first values; the ceremony text is written when the system is built.

export type MilestoneKind = 'ladder' | 'share' | 'countdown';

export interface MilestoneDef {
  kind: MilestoneKind;
  /** ladder: sprinkles removed; share: share of the donut removed (0..1); countdown: sprinkles left. */
  n: number;
  stars: number;
  planned?: boolean;
}

const ladder = (n: number): MilestoneDef => ({ kind: 'ladder', n, stars: 1, planned: true });
/** Tenths of the donut pay two stars; the shares between them pay one. */
const share = (n: number): MilestoneDef => ({ kind: 'share', n, stars: Math.round(n * 1000) % 100 === 0 ? 2 : 1, planned: true });
const left = (n: number): MilestoneDef => ({ kind: 'countdown', n, stars: 1, planned: true });

export const MILESTONES: readonly MilestoneDef[] = [
  ...[1_000, 2_000, 5_000, 10_000, 20_000, 50_000, 100_000, 200_000, 300_000, 500_000, 700_000, 1_000_000, 1_500_000, 2_000_000, 2_500_000].map(ladder),
  ...[0.1, 0.125, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].map(share),
  ...[1_000_000, 100_000, 10_000, 1_000, 100, 10].map(left),
];

/** The rungs the brief names; they may land closer than five minutes apart. */
export const NAMED_RUNGS: readonly number[] = [1_000, 2_000, 5_000, 10_000];

/** Sprinkles removed when a milestone is reached, out of `total`. */
export function milestoneRemoved(m: MilestoneDef, total: number): number {
  if (m.kind === 'ladder') return m.n;
  if (m.kind === 'share') return Math.ceil(m.n * total);
  return total - m.n;
}
