// First-guess prices for the catalog, from one stated curve. Each level gets a
// target purchase time for the reference player; the price is the "typical
// purchase price" at that time (about a minute of the reference player's income)
// times a weight for how much the level does. The balance simulator then shows
// when each level is really bought, and the prices in src/content/catalog.ts are
// retuned by hand from there. This script only prints suggestions.
//
//   node tools/balance/design.ts            prints every row of the plan
//   node tools/balance/design.ts --json     prints { id: prices } for pasting

// Typical purchase price ($) at time T (minutes), interpolated in log space.
const CURVE: [number, number][] = [
  [0, 0.2], [0.5, 0.25], [1, 0.3], [2, 0.45], [3, 0.7], [5, 1.5], [8, 3], [10, 4.5], [15, 8], [20, 13], [25, 20],
  [30, 30], [40, 70], [50, 160], [60, 350], [75, 1_000], [90, 2_500], [105, 6_000], [120, 13_000], [150, 50_000],
  [180, 180_000], [210, 550_000], [240, 1_500_000], [260, 2_800_000],
];

export function typicalPrice(t: number): number {
  if (t <= CURVE[0][0]) return CURVE[0][1];
  for (let i = 1; i < CURVE.length; i++) {
    const [t1, p1] = CURVE[i];
    const [t0, p0] = CURVE[i - 1];
    if (t <= t1) return Math.exp(Math.log(p0) + ((t - t0) / (t1 - t0)) * (Math.log(p1) - Math.log(p0)));
  }
  const [t0, p0] = CURVE[CURVE.length - 2];
  const [t1, p1] = CURVE[CURVE.length - 1];
  return Math.exp(Math.log(p1) + ((t - t1) / (t1 - t0)) * (Math.log(p1) - Math.log(p0)));
}

// The planned progress curve: share of all sprinkles removed by the reference
// player at minute T. The first hour is what the reference player measures on
// the house seed (docs/balance/samples.csv, M2); after that it runs through the
// geometric middles of the share bands (2:00 4%-10%, 3:00 18%-34%, 4:00 55%-80%)
// to a finish at 4:30 (the band is 4:15 to 5:00). The first values of the
// tables placed by progress (tickets, milestones, beats) are read off it, and
// the content tests check their spacing on it; once those systems exist the
// balance simulator measures the real curve instead (docs/DECISIONS.md D83).
export const PLAN_SHARE: readonly (readonly [number, number])[] = [
  [0, 0], [1, 0.000002], [2, 0.000005], [3, 0.000009], [5, 0.000021], [10, 0.000088], [15, 0.000209], [20, 0.000467],
  [25, 0.000815], [30, 0.00128], [35, 0.00184], [40, 0.00249], [45, 0.00322], [50, 0.00424], [55, 0.00559], [60, 0.00705],
  [120, 0.063], [180, 0.247], [240, 0.66], [270, 1],
];

/** Share removed at minute T on the planned curve (log-linear between points). */
export function planShareAt(t: number): number {
  for (let i = 1; i < PLAN_SHARE.length; i++) {
    const [t1, s1] = PLAN_SHARE[i];
    const [t0, s0] = PLAN_SHARE[i - 1];
    if (t <= t1) return s0 === 0 ? (s1 * (t - t0)) / (t1 - t0) : Math.exp(Math.log(s0) + ((t - t0) / (t1 - t0)) * Math.log(s1 / s0));
  }
  return 1;
}

/** Minute at which the planned curve reaches a share (the inverse of planShareAt). */
export function planMinuteAt(share: number): number {
  for (let i = 1; i < PLAN_SHARE.length; i++) {
    const [t1, s1] = PLAN_SHARE[i];
    const [t0, s0] = PLAN_SHARE[i - 1];
    if (share <= s1) return s0 === 0 ? t0 + ((t1 - t0) * share) / s1 : t0 + ((t1 - t0) * Math.log(share / s0)) / Math.log(s1 / s0);
  }
  return PLAN_SHARE[PLAN_SHARE.length - 1][0];
}

const NICE = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
/** Round a dollar price to a "menu" number (two significant figures on a 1-1.2-1.5-2-2.5-3-4-5-6-8 ladder). */
export function nice(d: number): number {
  const e = Math.floor(Math.log10(d));
  const m = d / 10 ** e;
  let best = NICE[0];
  for (const n of NICE) if (Math.abs(Math.log(n / m)) < Math.abs(Math.log(best / m))) best = n;
  return Math.round(best * 10 ** e * 100) / 100;
}
/** The next menu number above a price. */
function niceAbove(d: number): number {
  let x = nice(d);
  let k = 1.001;
  while (x <= d) x = nice(d * (k += 0.05));
  return x;
}

/**
 * The payback the catalog aims at for a rate, value or capacity level bought at
 * minute t, in seconds. It follows the brief's "money stays scarce" figure
 * (everything earned so far over what is earned a minute now), which the
 * reference run measures at about 2 min at 0:02, 4 at 0:05, 8 at 0:30, 15 at
 * 1:00 and 22 at 2:00, kept a little under it in the opening so that the first
 * ten minutes pay back in a minute or two, and it levels off under 40 minutes
 * (D107). `tools/balance/fit.ts` with HTS_FIT_MODE=payback prices toward it.
 */
export function paybackTarget(t: number): number {
  return 60 * (1 + 40 * (1 - Math.exp(-t / 150)) * (t / (t + 8)));
}

/**
 * A payback longer than a whole game (the brief's four to five hours) is never
 * recouped: a level that would take that long is judged as one that never pays
 * for itself, like one with no gain in view, so it is nobody's best buy and the
 * band has no payback to judge it by (D107, D136, D143). The band's own limit
 * stays far below it: three times a half hour's median of at most about 40
 * minutes. On seed 11 the reference had just put the vac away for the Glazier
 * when it bought vac suction 6 as its best payback, 70 hours, for half a second
 * of the vac in its two minutes of play.
 */
export const NEVER_SECS = 5 * 3600;

/**
 * Levels whose worth is not income, so that a payback from income cannot judge
 * them (D107, D136). The tweezers past their opening levels, the multi-pluck and
 * the hand premium are for the hand orders and the last sprinkle: once the
 * brush is in hand the reference player plucks only for those, and what they
 * pay is stars and tips. In a full reference run 11 of their 12 levels are
 * bought on the random fifth, eight with no payback in view at all.
 */
export const LATER_PURPOSE: readonly { id: string; from: number; why: string }[] = [
  { id: 'tweezers.speed', from: 3, why: 'hand orders and the last sprinkle' },
  { id: 'tweezers.multi', from: 1, why: 'hand orders and the last sprinkle' },
  { id: 'paper.premium', from: 1, why: 'hand orders and the last sprinkle' },
];

/** Is this level left out of the payback band (its worth is not income)? */
export function laterPurpose(id: string, level: number): boolean {
  return LATER_PURPOSE.some((r) => r.id === id && level >= r.from);
}

export interface PlanRow {
  id: string;
  weight: number;
  /** Target purchase time of each level for the reference player, minutes. */
  t: number[];
}

// Weights: how much a level does, against an ordinary +10-20% level (1).
export const PLAN: PlanRow[] = [
  { id: 'tweezers.speed', weight: 1, t: [1, 3, 45, 70, 100, 165] },
  { id: 'tweezers.snap', weight: 0.8, t: [0, 2, 55, 90] },
  { id: 'tweezers.multi', weight: 1.5, t: [75, 110, 151] },
  { id: 'brush.unlock', weight: 3, t: [4] },
  { id: 'brush.radius', weight: 1, t: [5, 7, 9, 12, 16, 20] },
  { id: 'brush.rate', weight: 1, t: [6, 8, 11, 14, 18] },
  { id: 'scraper.unlock', weight: 3, t: [40] },
  { id: 'scraper.width', weight: 1, t: [42, 45, 48, 52, 57, 63] },
  { id: 'scraper.push', weight: 1, t: [43, 46, 50, 55] },
  { id: 'vac.unlock', weight: 3, t: [75] },
  { id: 'vac.range', weight: 1, t: [80, 90, 100, 108, 115] },
  { id: 'vac.cone', weight: 1, t: [85, 95, 105, 113] },
  { id: 'vac.suction', weight: 1, t: [80, 86, 93, 100, 106, 112] },
  { id: 'ride.unlock', weight: 3, t: [126] },
  { id: 'ride.deck', weight: 1.5, t: [129, 146, 162] },
  { id: 'ride.speed', weight: 1.5, t: [133, 152, 170] },
  { id: 'fan.unlock', weight: 3, t: [220] },
  { id: 'fan.length', weight: 1.5, t: [234, 241] },
  { id: 'fan.width', weight: 1.5, t: [238, 243] },
  { id: 'fan.cooldown', weight: 1.5, t: [236, 238] },
  { id: 'fork.unlock', weight: 2, t: [45] },
  { id: 'fork.range', weight: 1, t: [60, 100, 210] },
  { id: 'fork.needle', weight: 1.5, t: [80] },
  { id: 'fork.readout', weight: 1.5, t: [124] },
  { id: 'carry.apron', weight: 1, t: [1, 2, 4, 7, 11] },
  { id: 'carry.tub', weight: 1, t: [15, 21, 28, 39, 46] },
  { id: 'carry.hopper', weight: 1, t: [50, 57, 66, 78, 92] },
  { id: 'carry.funnel', weight: 1, t: [2, 5, 8, 12, 17] },
  { id: 'carry.instant', weight: 2, t: [32] },
  { id: 'carry.hookup', weight: 3, t: [70] },
  { id: 'carry.hookupRange', weight: 1, t: [76, 88, 102, 123, 207] },
  { id: 'carry.rideHopper', weight: 1, t: [128, 143, 169, 193, 214, 221] },
  { id: 'carry.intake', weight: 0.7, t: [6, 11, 16, 24] },
  { id: 'legs.walk', weight: 1, t: [4, 15, 33, 52, 75] },
  { id: 'legs.skates', weight: 0.8, t: [24, 45, 65, 90] },
  { id: 'legs.permits', weight: 1.5, t: [17, 27, 40, 55, 72, 95, 121, 197] },
  { id: 'legs.tubePass', weight: 2, t: [55] },
  { id: 'legs.pager', weight: 1.5, t: [50] },
  { id: 'legs.zipline', weight: 1.5, t: [94] },
  { id: 'crew.ants', weight: 3, t: [21] },
  { id: 'crew.colonies', weight: 1.5, t: [24, 31, 39, 48, 58, 72, 92] },
  { id: 'crew.antRate', weight: 1.2, t: [27, 36, 46, 57, 70, 88] },
  { id: 'crew.antRange', weight: 1, t: [42, 60, 80, 100, 129] },
  { id: 'crew.bots', weight: 3, t: [80] },
  { id: 'crew.fleet', weight: 1.5, t: [86, 100, 118, 149, 202] },
  { id: 'crew.botWidth', weight: 1, t: [100, 139, 186] },
  { id: 'crew.botSpeed', weight: 1, t: [115, 154, 173, 214] },
  { id: 'crew.planner', weight: 1.5, t: [140] },
  { id: 'crew.posts', weight: 3, t: [107] },
  { id: 'crew.postCount', weight: 1.5, t: [116, 137, 186, 228] },
  { id: 'crew.postRadius', weight: 1, t: [120, 141, 159, 195, 239] },
  { id: 'crew.postPull', weight: 1.5, t: [155, 166, 176, 217] },
  { id: 'crew.flies', weight: 3, t: [180] },
  { id: 'crew.swarm', weight: 2, t: [200, 204, 208, 212, 215, 218] },
  { id: 'crew.flag', weight: 3, t: [204] },
  { id: 'paper.cert', weight: 5, t: [19, 38, 61, 86, 99, 116, 152, 166, 189] },
  { id: 'paper.raise', weight: 2, t: [8, 17, 28, 42, 57, 75, 98, 124, 150, 178, 205, 228, 242] },
  { id: 'paper.seniority', weight: 1, t: [131, 142, 164, 190, 200, 218, 236, 245, 248] },
  { id: 'paper.tileBonus', weight: 1.2, t: [10, 22, 40, 62, 85] },
  { id: 'paper.zoneBonus', weight: 1.5, t: [25, 60, 110] },
  { id: 'paper.tips', weight: 1, t: [66, 100, 145, 230] },
  { id: 'paper.premium', weight: 1, t: [30, 55, 80, 110, 177] },
];

export function planPrices(row: PlanRow): number[] {
  const out: number[] = [];
  for (const t of row.t) {
    let p = Math.max(0.25, nice(typicalPrice(t) * row.weight));
    if (out.length && p <= out[out.length - 1]) p = niceAbove(out[out.length - 1]);
    out.push(p);
  }
  return out;
}

// Run as a script (`node tools/balance/design.ts [--json]`): print the planned prices. The test build's
// hooks reach this module through the bot's policies (NEVER_SECS), and a page has no `process`.
if (typeof process !== 'undefined' && import.meta.url === `file://${process.argv[1]}`) {
  const json = process.argv.includes('--json');
  const all: Record<string, number[]> = {};
  let n = 0;
  for (const row of PLAN) {
    const prices = planPrices(row);
    all[row.id] = prices;
    n += prices.length;
    if (!json) console.log(row.id.padEnd(22), prices.map((p, i) => `${row.t[i]}m:$${p}`).join('  '));
  }
  if (json) console.log(JSON.stringify(all));
  else console.log(`${n} levels`);
}
