// The numbers behind the Time Clock and its heads-up panel, read from the
// simulation's history ring (D45): removal and pay split into the player and
// each crew type, with a trend against the minute before, the share of recent
// time spent on each activity, and the efficiency report's one suggestion.
// Pure functions of the state, so they can be checked under Node.

import { CATALOG, findItem, levelCount } from '../content/catalog.ts';
import { EFFICIENCY_HINTS, type HintAct, type HintWhen } from '../content/hints.ts';
import { recent, type Window } from '../sim/history.ts';
import { freeToPlace } from '../sim/place.ts';
import {
  ACT_FULL,
  ACT_IDLE,
  ACT_POUR,
  ACT_WALK,
  ACT_WORK,
  G_ANTS,
  G_BOTS,
  G_COUNT,
  G_FLIES,
  G_HAND,
  G_POSTS,
  G_TOOLS,
  H_ACT,
  H_REM,
  H_VAL,
  H_W,
  HIST_LEN,
  HIST_TICKS,
  type Sim,
} from '../sim/state.ts';

/** Who the Time Clock splits the work into: the player, then each crew type built so far. */
export type Who = 'you' | 'ants' | 'bots' | 'posts';
export const WHO_GROUPS: Record<Who, readonly number[]> = { you: [G_HAND, G_TOOLS], ants: [G_ANTS], bots: [G_BOTS], posts: [G_POSTS] };
/** Every crew's work together, for the graph's second line (the swarm parked on a flag is crew too). */
export const CREW_GROUPS: readonly number[] = [G_ANTS, G_BOTS, G_POSTS, G_FLIES];

/** The player, then each crew type that has been hired, in the order they arrive. */
export function whoRows(sim: Sim): Who[] {
  const out: Who[] = ['you'];
  if (sim.d.antsUnlocked >= 1) out.push('ants');
  if (sim.d.botsUnlocked >= 1) out.push('bots');
  if (sim.d.postsUnlocked >= 1) out.push('posts');
  return out;
}

export interface RateRow {
  who: Who;
  /** Sprinkles a second over the last minute. */
  perSec: number;
  /** Dollars a minute over the last minute, in mc. */
  mcPerMin: number;
  /** Against the minute before: 1 up, -1 down, 0 about the same (or too early to tell). */
  trend: -1 | 0 | 1;
}

/** A change smaller than this share counts as "about the same". */
export const TREND_DEADBAND = 0.08;

const wNow: Window = { secs: 0, c: new Float64Array(H_W) };
const wTwo: Window = { secs: 0, c: new Float64Array(H_W) };

function sum(c: Float64Array, base: number, groups: readonly number[]): number {
  let v = 0;
  for (const g of groups) v += c[base + g];
  return v;
}

/** Rates for the player and each crew type that exists, over the last minute. */
export function rateRows(sim: Sim): RateRow[] {
  recent(sim, 60, wNow);
  recent(sim, 120, wTwo);
  const out: RateRow[] = [];
  for (const who of whoRows(sim)) {
    const g = WHO_GROUPS[who];
    const secs = Math.max(1e-6, wNow.secs);
    const rem = sum(wNow.c, H_REM, g);
    const val = sum(wNow.c, H_VAL, g);
    let trend: -1 | 0 | 1 = 0;
    const prevSecs = wTwo.secs - wNow.secs;
    if (wNow.secs >= 50 && prevSecs >= 50) {
      const now = rem / wNow.secs;
      const before = (sum(wTwo.c, H_REM, g) - rem) / prevSecs;
      if (now > before * (1 + TREND_DEADBAND) && now - before > 0.05) trend = 1;
      else if (now < before * (1 - TREND_DEADBAND) && before - now > 0.05) trend = -1;
    }
    out.push({ who, perSec: wNow.secs > 0 ? rem / secs : 0, mcPerMin: wNow.secs > 0 ? (val / secs) * 60 : 0, trend });
  }
  return out;
}

/**
 * What the whole shift (the player and every crew) is earning a minute, over
 * the last minute of the history ring: the HUD's rate. A pure function of the
 * saved state, so it is right the moment a shift starts or a save is loaded.
 * `secs` is how much play the window covers (less in a young shift).
 */
export function earnRate(sim: Sim): { mcPerMin: number; secs: number } {
  recent(sim, 60, wNow);
  let val = 0;
  for (let g = 0; g < G_COUNT; g++) val += wNow.c[H_VAL + g];
  return { mcPerMin: wNow.secs > 0 ? (val / wNow.secs) * 60 : 0, secs: wNow.secs };
}

/** The HUD shows no rate until the window covers this much play. */
export const RATE_MIN_SECS = 5;

export interface ActivityShares {
  secs: number;
  work: number;
  walk: number;
  pour: number;
  full: number;
  idle: number;
}

/** Share of the last few minutes (five by default) spent on each activity. */
export function activityShares(sim: Sim, secs = 300): ActivityShares {
  const w = recent(sim, secs, wNow);
  let total = 0;
  for (let k = 0; k < 5; k++) total += w.c[H_ACT + k];
  const f = total > 0 ? 1 / total : 0;
  return {
    secs: total / 60,
    work: w.c[H_ACT + ACT_WORK] * f,
    walk: w.c[H_ACT + ACT_WALK] * f,
    pour: w.c[H_ACT + ACT_POUR] * f,
    full: w.c[H_ACT + ACT_FULL] * f,
    idle: w.c[H_ACT + ACT_IDLE] * f,
  };
}

/** The report needs this much play before it says anything. */
export const REPORT_MIN_SECS = 60;

function maxed(sim: Sim, id: string): boolean {
  const i = findItem(id);
  return i < 0 || sim.s.levels[i] >= levelCount(CATALOG[i]);
}

/** Does a hint's condition hold right now? */
export function hintHolds(sim: Sim, when: HintWhen): boolean {
  switch (when) {
    case 'always':
      return true;
    case 'noPermit':
      return sim.d.inletPermits < 1;
    case 'freePermit':
      return freeToPlace(sim, 'inlet') > 0;
    case 'havePermit':
      return sim.d.inletPermits >= 1;
    case 'legsLeft':
      return !maxed(sim, 'legs.walk');
    case 'funnelLeft':
      return !maxed(sim, 'carry.funnel') || !maxed(sim, 'carry.instant');
    case 'intakeLeft':
      return sim.d.instantDeposit < 1 && !maxed(sim, 'carry.intake');
    case 'pouchLeft':
      return !maxed(sim, 'carry.hopper');
    default:
      return false;
  }
}

export interface Suggestion {
  /** String key of the suggestion, or null when it is too early to tell. */
  key: (typeof EFFICIENCY_HINTS)[number]['key'] | 'hint.none' | null;
  act: HintAct | null;
  share: number;
}

/**
 * One plain suggestion: the biggest friction first (walking, pouring, a full
 * pouch), then a note on standing still or on working, else nothing stands out.
 */
export function suggestion(sim: Sim, shares: ActivityShares = activityShares(sim)): Suggestion {
  if (shares.secs < REPORT_MIN_SECS) return { key: null, act: null, share: 0 };
  const frictions: HintAct[] = (['walk', 'pour', 'full'] as const).slice().sort((a, b) => shares[b] - shares[a]);
  for (const act of [...frictions, 'idle', 'work'] as HintAct[]) {
    for (const row of EFFICIENCY_HINTS) {
      if (row.act === act && shares[act] >= row.min && hintHolds(sim, row.when)) return { key: row.key, act, share: shares[act] };
    }
  }
  return { key: 'hint.none', act: null, share: 0 };
}

/** Sprinkles a second per 10-second step over the last ten minutes, for the graph: [you, crew]. */
export function removalSeries(sim: Sim): { you: number[]; crew: number[] } {
  const s = sim.s;
  const you: number[] = [];
  const crew: number[] = [];
  const n = Math.min(s.histN, HIST_LEN);
  const step = HIST_TICKS / 60;
  for (let k = s.histN - n + 1; k < s.histN; k++) {
    const a = (((k - 1) % HIST_LEN) + HIST_LEN) % HIST_LEN;
    const b = ((k % HIST_LEN) + HIST_LEN) % HIST_LEN;
    let y = 0;
    let c = 0;
    for (const g of WHO_GROUPS.you) y += s.hist[b * H_W + H_REM + g] - s.hist[a * H_W + H_REM + g];
    for (const g of CREW_GROUPS) c += s.hist[b * H_W + H_REM + g] - s.hist[a * H_W + H_REM + g];
    you.push(y / step);
    crew.push(c / step);
  }
  return { you, crew };
}
