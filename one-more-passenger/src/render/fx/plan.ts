import type { Rng } from '../../engine/rng.ts';
import { clamp01, lerp } from './ease.ts';

/** Who throws which coin when. Pure, so that it can be tested. */
export type Tier = 'coin' | 'roll' | 'sack';

export interface FlyingFare {
  /** What it is worth. All together make the total exactly. */
  amount: number;
  tier: Tier;
  /** Points of the path it passes, from the payer to the driver. */
  via: number[];
  /** Seconds from the start of the payout. */
  start: number;
  hop: number;
  /** When it leaves the driver's hand, and when it lands on the pile. */
  toss: number;
  land: number;
}

export interface FarePlan {
  fares: FlyingFare[];
  /** Size of a coin: more fares, bigger coins. */
  size: number;
  /** When the last one lands. */
  length: number;
}

/** Things in the air at most. */
export const MAX_FLYING = 44;
const MAX_HOPS = 6;

export function planFares(count: number, total: number, points: number, rng: Rng): FarePlan {
  const fareCount = Math.max(1, Math.floor(count));
  const worth = Math.max(0, Math.round(total));
  const many = fareCount <= 24 ? fareCount : 24 + 20 * clamp01(Math.log(fareCount / 24) / Math.log(1000 / 24));
  const n = Math.max(1, Math.min(MAX_FLYING, Math.round(many), Math.max(1, worth)));
  const per = fareCount / n;
  // 1.5 s for 10 fares, 2.4 s for 1,000 and any number above.
  const length = fareCount < 10 ? 0.75 + 0.075 * fareCount : 1.5 + 0.9 * clamp01(Math.log10(fareCount / 10) / 2);
  const last = Math.max(0, points - 1);
  const fares: FlyingFare[] = [];
  let given = 0;
  for (let k = 0; k < n; k++) {
    const u = n > 1 ? k / (n - 1) : 1;
    // Those in front pay first; behind them it comes from everywhere.
    const far = clamp01(u * 0.8 + rng.range(0.06, 0.34));
    const from = Math.max(0, Math.min(last - 1, Math.round(last - far * last)));
    const hops = Math.min(MAX_HOPS, Math.max(1, last - from));
    const via: number[] = [];
    for (let i = 0; i <= hops; i++) via.push(last === 0 ? 0 : Math.round(lerp(from, last, i / hops)));
    const flight = lerp(0.34, 0.22, u);
    const first = Math.min(0.62, length * 0.42);
    // Gaps between landings shrink to about a third: it speeds up like a rattle.
    const land = n > 1 ? lerp(first, length, 0.42 * u + 0.58 * (1 - (1 - u) ** 1.9)) : length;
    const toss = land - flight;
    const hop = Math.min(lerp(0.17, 0.1, u), toss / hops);
    const sum = k === n - 1 ? worth : Math.floor((worth * (k + 1)) / n);
    const top: Tier = per >= 9 ? 'sack' : per >= 1.8 ? 'roll' : 'coin';
    const small: Tier = top === 'sack' ? 'roll' : 'coin';
    fares.push({ amount: sum - given, tier: rng.chance(0.3) ? small : top, via, start: toss - hop * hops, hop, toss, land });
    given = sum;
  }
  return { fares, size: 1 + 0.16 * Math.log10(Math.max(1, per)), length };
}
