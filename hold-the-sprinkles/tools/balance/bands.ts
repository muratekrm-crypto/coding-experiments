// The pacing and balance bands (docs/SPEC.md, "Pacing and balance bands"),
// measured on the runs of the model players. A band is either a gate (the
// balance run fails when it is missed) or reported (shown in the report with its
// result, not yet enforced because a system it depends on is not built).
//
// The bands are a fixed yardstick. Change a limit only to correct a plain error
// and record why in docs/DECISIONS.md.

import { CATALOG_INDEX, CATALOG, worthOf } from '../../src/content/catalog.ts';
import { FINDS } from '../../src/content/finds.ts';
import { MILESTONES } from '../../src/content/milestones.ts';
import { ZONE_STARS } from '../../src/content/perks.ts';
import { TICKETS } from '../../src/content/tickets.ts';
import { ZONES } from '../../src/content/zones.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import type { RunResult } from './sim-run.ts';

export interface BandResult {
  id: string;
  /** What the band asks, in words. */
  text: string;
  /** Measured value, formatted. */
  value: string;
  pass: boolean;
  gate: boolean;
}

const MIN = 60;

function fmtSecs(s: number | null): string {
  if (s === null) return 'never';
  if (s < 120) return `${s.toFixed(1)} s`;
  return fmtClock(s);
}

/** Minutes and seconds, rounded to the second first (959.7 s is 16:00, not 15:60). */
export function fmtClock(secs: number): string {
  const t = Math.round(secs);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

/** Hours, minutes and seconds ("4:31:07"), rounded to the second first. */
export function fmtHms(secs: number): string {
  const t = Math.round(secs);
  return `${Math.floor(t / 3600)}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

/**
 * Share of the donut removed by second `secs` of a run: between the minute samples in a straight
 * line, and all of it once the bell has ended the shift.
 */
export function shareAtSec(r: RunResult, secs: number): number {
  if (r.finish !== null && secs >= r.finish) return 1;
  let t0 = 0;
  let s0 = 0;
  for (const smp of r.samples) {
    const s1 = (TOTAL_SPRINKLES - smp.remaining) / TOTAL_SPRINKLES;
    if (smp.t >= secs) return s0 + ((secs - t0) / Math.max(1e-9, smp.t - t0)) * (s1 - s0);
    t0 = smp.t;
    s0 = s1;
  }
  return s0;
}

/** Share removed at checkpoint minute m (sim-run.ts CHECKPOINTS): all of it if the shift ended before; undefined past the run. */
export function shareAtCheckpoint(r: RunResult, m: number): number | undefined {
  return r.share[m] ?? (r.finish !== null && r.finish <= m * MIN ? 1 : undefined);
}

/**
 * Whole-game bands the reference does not meet yet while M5 tunes the late
 * game (D160). `--quick` (npm run check, for every commit) prints them (tools/balance/run.ts), and
 * gates the ones that were gated before the runs reached the bell on the first
 * two hours, as it did then; the full run (npm run balance, inside npm run
 * verify) gates all of them on the whole game, so the M5 exit cannot pass while
 * one is open. The yardstick tests' reference run (tests/tools/yardstick.test.ts)
 * passes over the ones `--quick` does not gate. An id leaves this list once its band is met
 * on every seed; the list is empty at the M5 exit.
 */
// stars.share left the list in M5d: met on every seed of the matrix (71% to 75%). cadence.max left it when the
// four-minute ceiling moved to the best-payback policy as the brief words it; that policy's band is cadence.best (D186)
// payback.start and payback.outliers joined it with D198: the band now judges every level whose worth is income, as
// the catalog card does (the late tweezers, the hand premium and the earning unlocks); their misses are LG-4's repricing
export const OPEN_UNTIL_M5_EXIT = new Set<string>(['cadence.best', 'novelty.max', 'payback.outliers', 'payback.rise', 'payback.start', 'removal.rising']);
/** Open bands that were gated on the first two hours before the runs reached the bell; the rest were reported only. */
export const GATED_TO_TWO_HOURS = new Set<string>(['novelty.max', 'payback.rise']);

/**
 * Bands read over the whole game: a run cut off before the bell cannot meet them (the yardstick
 * tests play a shorter run and check these at their limits instead).
 */
export const WHOLE_GAME_BANDS: readonly string[] = ['share.3:00', 'share.4:00', 'finish', 'catalog.last', 'finds.pace', 'stars.share'];

/** One run of the matrix against the reference on the same seed: when each rang the bell (seconds, null: not within its cap) and how far the run went. */
export interface FinishPair {
  finish: number | null;
  secs: number;
  ref: number | null;
}

/**
 * The finishing bands of the matrix (docs/SPEC.md "Pacing and balance bands"), each run against the
 * reference on the same seed: the fast expert finishes in no less than 3:15 and no less than 75% of
 * the reference's time; the casual player within 6:30; the crew manager takes at least twice as long
 * (a run cut off at its cap counts when the cap is at least twice the reference's time); every other
 * policy, with the reference's hands and only buying differently, finishes within twice it.
 */
export function finishBand(model: string, pairs: readonly FinishPair[]): { text: string; pass: boolean } {
  if (model === 'expert') {
    return {
      text: 'finishes in no less than 3:15 and no less than 75% of the reference time',
      pass: pairs.every((x) => x.finish !== null && x.ref !== null && x.finish >= 195 * MIN && x.finish >= 0.75 * x.ref),
    };
  }
  if (model === 'casual') return { text: 'finishes within 6:30', pass: pairs.every((x) => x.finish !== null && x.finish <= 390 * MIN) };
  if (model === 'manager') {
    return {
      text: 'takes at least twice as long as the reference',
      pass: pairs.every((x) => x.ref !== null && (x.finish === null ? x.secs >= 2 * x.ref : x.finish >= 2 * x.ref)),
    };
  }
  return { text: 'finishes within twice the reference time', pass: pairs.every((x) => x.finish !== null && x.ref !== null && x.finish <= 2 * x.ref) };
}

/** Every built catalog level, as "item#level". */
export const CATALOG_LEVELS: readonly string[] = CATALOG.filter((it) => !it.planned).flatMap((it) => it.price.map((_, k) => `${it.id}#${k + 1}`));

function pct(x: number): string {
  return `${(x * 100).toFixed(3)}%`;
}

export function median(xs: number[]): number {
  if (xs.length === 0) return NaN;
  const a = [...xs].sort((p, q) => p - q);
  const h = a.length >> 1;
  return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2;
}

/** Purchases made in [from, to) seconds. */
function buysBetween(r: RunResult, from: number, to: number): number {
  let n = 0;
  for (const p of r.purchases) if (p.tick / 60 >= from && p.tick / 60 < to) n++;
  return n;
}

/**
 * The lowest share of removal by the player's own tools over any 30-minute window (minute resolution).
 * The denominator is every sprinkle removed: player, crew and the small moments ("nobody").
 */
export function playerShareMin(r: RunResult): { min: number; at: number } {
  const player = [0];
  const total = [0];
  for (const s of r.samples) {
    player.push(s.removedPlayer);
    total.push(s.removedPlayer + s.removedCrew + s.removedNobody);
  }
  let min = 1;
  let at = 0;
  for (let a = 0; a + 30 < player.length; a++) {
    const dt = total[a + 30] - total[a];
    if (dt <= 0) continue;
    const share = (player[a + 30] - player[a]) / dt;
    if (share < min) {
      min = share;
      at = a;
    }
  }
  return { min, at };
}

/** Gaps between consecutive purchases, in seconds, grouped by when the earlier purchase was made. */
export function purchaseGaps(r: RunResult, from: number, to: number): number[] {
  const ts = r.purchases.map((p) => p.tick / 60).sort((a, b) => a - b);
  const out: number[] = [];
  for (let i = 1; i < ts.length; i++) if (ts[i - 1] >= from && ts[i - 1] < to) out.push(ts[i] - ts[i - 1]);
  return out;
}

/**
 * The longest gap between purchases until the catalog is bought out, in seconds (0 with fewer than two).
 * The brief's four-minute ceiling is for "a policy that buys the best affordable item": the matrix holds
 * the best-payback policy to it, and the reference's own longest gap, which can include saving for a gate,
 * is shown beside it (D186).
 */
export function longestPurchaseGap(r: RunResult): number {
  const gaps = purchaseGaps(r, 0, r.secs);
  return gaps.length ? Math.max(...gaps) : 0;
}

/** The brief's ceiling on the gap between purchases for a policy that buys the best affordable item, in seconds. */
export const BEST_GAP_MAX = 4 * MIN;

/** The best-payback policy's band: no gap between purchases longer than 4 minutes until the catalog is bought out (D186). */
export function bestGapBand(r: RunResult): BandResult {
  const g = longestPurchaseGap(r);
  return { id: 'cadence.best', text: 'best-payback policy: no gap between purchases longer than 4 minutes until the catalog is bought out', value: fmtSecs(g), pass: g <= BEST_GAP_MAX, gate: true };
}

/** Gaps between beats (something new), from the start of the shift. */
export function beatGaps(r: RunResult): number[] {
  const ts = [0, ...r.beats.map((b) => b.t)].sort((a, b) => a - b);
  const out: number[] = [];
  for (let i = 1; i < ts.length; i++) out.push(ts[i] - ts[i - 1]);
  out.push(r.secs - ts[ts.length - 1]);
  return out;
}

/** Gaps between events at times `ts` (seconds), from the start of the shift to the end of the run. */
export function gapsFromStart(ts: number[], end: number): number[] {
  const a = [0, ...ts].sort((p, q) => p - q);
  const out: number[] = [];
  for (let i = 1; i < a.length; i++) out.push(a[i] - a[i - 1]);
  out.push(end - a[a.length - 1]);
  return out;
}

/** Stars a complete run earns: every ticket, find, milestone and zone (what the perks cost together, D85). */
export const COMPLETE_STARS =
  TICKETS.reduce((n, t) => n + t.stars, 0) + FINDS.reduce((n, f) => n + f.stars, 0) + MILESTONES.reduce((n, m) => n + m.stars, 0) + ZONE_STARS * ZONES.length;

/** The bands of the M4 systems for one run of the reference player: tickets, finds, closed loops, stars. */
export function systemBands(r: RunResult): BandResult[] {
  const out: BandResult[] = [];
  const end = fmtClock(r.secs);
  // tickets of the deck as they first print (a swapped ticket printing again is not a new one)
  const dealt = r.dealt.map((d) => d.t);
  const tMean = dealt.length > 1 ? (dealt[dealt.length - 1] - dealt[0]) / (dealt.length - 1) : Infinity;
  out.push({
    id: 'tickets.pace',
    text: 'an order ticket about every 5 to 8 minutes (the deck after the tutorial, as each first prints)',
    value: dealt.length > 1 ? `${dealt.length} by ${end}, one every ${fmtClock(tMean)}; ${r.ticketsDone.length} done` : `${dealt.length} by ${end}`,
    pass: tMean >= 5 * MIN && tMean <= 8 * MIN,
    gate: true,
  });
  // finds: an average over the whole run (gated from M5, when the runs reach the bell)
  const fMean = r.finds.length > 0 ? r.secs / r.finds.length : Infinity;
  out.push({
    id: 'finds.pace',
    text: 'a find, on average, every 10 to 12 minutes for a player who uses the fork (over the whole run)',
    value: `${r.finds.length} by ${end}, one every ${Number.isFinite(fMean) ? fmtClock(fMean) : '-'}`,
    pass: fMean >= 10 * MIN && fMean <= 12 * MIN,
    gate: true,
  });
  // closed loops bigger than a tile: a ticket done, a find, a milestone, a tool unlocked, a zone finished
  const g15 = Math.max(...gapsFromStart(r.loops.map((l) => l.t), r.secs));
  out.push({ id: 'loops.15', text: 'every 15 minutes hold a closed loop bigger than a tile (ticket, find, milestone, tool, zone)', value: `longest gap ${fmtClock(g15)}`, pass: g15 <= 15 * MIN, gate: true });
  const big = r.loops.filter((l) => l.kind === 'milestone' || l.kind === 'tool' || l.kind === 'zone').map((l) => l.t);
  const g45 = Math.max(...gapsFromStart(big, r.secs));
  out.push({ id: 'loops.45', text: 'every 45 minutes hold a milestone, a new tool or a finished zone', value: `longest gap ${fmtClock(g45)}`, pass: g45 <= 45 * MIN, gate: true });
  // stars: two thirds to three quarters of a complete run, over the whole run (gated from M5)
  out.push({
    id: 'stars.share',
    text: `the reference earns about two thirds to three quarters of a complete run's ${COMPLETE_STARS} stars (over the whole run)`,
    value: `${r.stars} by ${end} (${((r.stars / COMPLETE_STARS) * 100).toFixed(0)}%); ${r.perks.length} perks taken`,
    pass: r.stars >= (2 / 3) * COMPLETE_STARS && r.stars <= 0.75 * COMPLETE_STARS,
    gate: true,
  });
  return out;
}

/**
 * Paybacks (seconds) at purchase for levels whose worth is income (D198, `worthOf` in the catalog: kinds
 * rate and value, and the unlocks of tools and crew), which the catalog card shows a payback for.
 * 'judged': the band's levels, every one bought with a payback in view, whatever its purpose. 'unseen':
 * levels bought with no payback in view, because what they raise had no part in the last two minutes of
 * play (the catalog card shows none for them either: src/ui/values.ts), or because they would take longer
 * than a whole game to pay for themselves (NEVER_SECS; the card says "over an hour"), so the band has no
 * payback to judge (D136, D143). Levels whose worth is the player's own time (friction, the hookup) are
 * never here: the card shows the seconds a minute they save instead (`timeSavers`), and convenience items
 * and certificates show neither.
 */
export function paybacks(r: RunResult, which: 'judged' | 'unseen' = 'judged'): { t: number; item: string; level: number; s: number; why: string }[] {
  const out: { t: number; item: string; level: number; s: number; why: string }[] = [];
  for (const p of r.purchases) {
    const item = CATALOG[CATALOG_INDEX.get(p.item)!];
    if (worthOf(item) !== 'income') continue;
    if (p.payback === null) continue;
    const kind = Number.isFinite(p.payback) ? 'judged' : 'unseen';
    if (kind !== which) continue;
    out.push({ t: p.tick / 60, item: p.item, level: p.level, s: p.payback, why: p.why });
  }
  return out;
}

/**
 * Levels whose worth is the player's own time (D198: kind friction, and rows marked `savesTime`, the
 * hookup) as the reference bought them, with the seconds a minute each would save at purchase (null when
 * there was too little play to judge from). The brief's stated-worth rule counts them among the purchases
 * "whose benefit is not income"; the payback band does not judge them.
 */
export function timeSavers(r: RunResult): { t: number; item: string; level: number; saves: number | null; why: string }[] {
  const out: { t: number; item: string; level: number; saves: number | null; why: string }[] = [];
  for (const p of r.purchases) {
    if (worthOf(CATALOG[CATALOG_INDEX.get(p.item)!]) !== 'time') continue;
    out.push({ t: p.tick / 60, item: p.item, level: p.level, saves: p.saves, why: p.why });
  }
  return out;
}

/** The payback bands (D107, D198): what the brief asks of the levels whose worth is income, which change a rate or a value. */
export function paybackBands(r: RunResult): BandResult[] {
  const out: BandResult[] = [];
  const pb = paybacks(r);
  const lo = pb.length ? Math.min(...pb.map((p) => p.s)) : NaN;
  out.push({ id: 'payback.min', text: 'no payback under 20 s at purchase', value: fmtSecs(lo), pass: !(lo < 20), gate: true });
  // "a minute or two at the start": the first five minutes, while everything earned so far is
  // still only a few minutes of income (the brief's own arithmetic; D108). Both ends: an opening
  // that pays back in half a minute is not "a minute or two" either (D147)
  const start = median(pb.filter((p) => p.t < 5 * MIN).map((p) => p.s));
  out.push({ id: 'payback.start', text: 'median payback a minute or two at the start (first 5 minutes)', value: fmtSecs(start), pass: start >= MIN && start <= 2 * MIN, gate: true });
  // half-hour medians: rising smoothly (never more than a fifth below the highest so far), at most about 40 minutes
  const halves: string[] = [];
  const meds: number[] = [];
  let outliers = 0;
  const worst: string[] = [];
  // half-hours the run covers in full (a run to 2:02 has four; the stub after them is no half hour)
  for (let h = 0; (h + 1) * 30 * MIN <= r.secs; h++) {
    const inHalf = pb.filter((p) => p.t >= h * 30 * MIN && p.t < (h + 1) * 30 * MIN);
    const med = median(inHalf.map((p) => p.s));
    if (!Number.isFinite(med)) continue;
    meds.push(med);
    halves.push(`${h * 30}-${(h + 1) * 30}: ${fmtClock(med)}`);
    for (const p of inHalf) {
      if (p.s <= 3 * med) continue;
      outliers++;
      worst.push(`${p.item} ${p.level} at ${fmtClock(p.t)} ${p.s === Infinity ? 'never' : (p.s / med).toFixed(1) + 'x'}`);
    }
  }
  let smooth = true;
  let high = 0;
  for (const m of meds) {
    if (m < 0.8 * high) smooth = false;
    high = Math.max(high, m);
  }
  out.push({ id: 'payback.rise', text: 'median payback rises smoothly by half hour, to no more than about 40 minutes', value: halves.join('; ') || 'n/a', pass: smooth && high <= 44 * MIN, gate: true });
  out.push({
    id: 'payback.outliers',
    text: 'no level over 3x the median payback of its half hour',
    value: `${outliers} of ${pb.length}${worst.length ? ': ' + worst.slice(0, 6).join(', ') + (worst.length > 6 ? ', ...' : '') : ''}`,
    pass: outliers === 0,
    gate: true,
  });
  // levels whose worth is the player's own time: not judged by payback; shown for LG-4, which owns any repricing (D198)
  const time = timeSavers(r);
  const random = time.filter((p) => p.why === 'random').length;
  const saved = time.map((p) => p.saves).filter((x): x is number => x !== null);
  const per = (x: number): string => `${x.toFixed(1)} s`;
  out.push({
    id: 'payback.time',
    text: 'levels whose worth is the player\'s own time (friction, the hookup) are not judged by payback; their card shows the seconds a minute they save (bought; chosen and random-fifth buys; saved at purchase)',
    value: `${time.length} bought, ${time.length - random} chosen, ${random} random${saved.length ? `; saving ${per(Math.min(...saved))} to ${per(Math.max(...saved))} a minute, median ${per(median(saved))}` : ''}`,
    pass: true,
    gate: false,
  });
  // bought with no payback in view: only the reference's fifth, random, buy may do that, since the
  // best-payback choice never picks a level with none (D107); listed so that a level that keeps
  // turning up here (a tool put away for good, say) is seen
  const unseen = paybacks(r, 'unseen');
  const chosen = unseen.filter((p) => p.why !== 'random');
  out.push({
    id: 'payback.unseen',
    text: 'levels bought with no payback in view (what they raise had no part in the last two minutes, or it would take longer than a whole game) are random buys only',
    value: `${unseen.length} bought${unseen.length ? ': ' + unseen.map((p) => `${p.item} ${p.level} at ${fmtClock(p.t)} (${p.why})`).join(', ') : ''}`,
    pass: chosen.length === 0,
    gate: true,
  });
  return out;
}

/**
 * The first-minutes bands (docs/SPEC.md, "Pacing and balance bands"): a first of the shift and the
 * latest second it may come. The real-input test checks the same table in the browser.
 */
export const FIRST_MINUTES: readonly { id: string; text: string; key: string; limit: number }[] = [
  { id: 'first.pluck', text: 'first sprinkle plucked within 10 s', key: 'pluck', limit: 10 },
  { id: 'first.sale', text: 'first sale within 60 s', key: 'sale', limit: 60 },
  { id: 'first.purchase', text: 'first purchase within 2 min', key: 'purchase', limit: 2 * MIN },
  { id: 'first.brush', text: 'the brush within 5 min', key: 'brush', limit: 5 * MIN },
  { id: 'first.tile', text: 'first tile finished within 6 min', key: 'tile', limit: 6 * MIN },
];
/** ... and at least this many purchases by minute 10. */
export const BUYS_BY_10 = 8;

/** Every band for one run of the reference (steady) player. */
export function steadyBands(r: RunResult): BandResult[] {
  const f = r.firsts;
  const out: BandResult[] = [];
  const first = (id: string, text: string, key: string, limit: number, gate = true): void => {
    const v = f[key];
    out.push({ id, text, value: fmtSecs(v), pass: v !== null && v <= limit, gate });
  };
  for (const b of FIRST_MINUTES) first(b.id, b.text, b.key, b.limit);
  const b10 = buysBetween(r, 0, 10 * MIN);
  out.push({ id: 'buys.10', text: `at least ${BUYS_BY_10} purchases by minute 10`, value: String(b10), pass: b10 >= BUYS_BY_10, gate: true });
  const b30 = buysBetween(r, 0, 30 * MIN);
  out.push({ id: 'buys.30', text: 'at least 25 purchases by minute 30', value: String(b30), pass: b30 >= 25, gate: true });
  // "by about minute 20": read as no later than 22:00 (D50)
  first('first.inlet', 'first tube inlet placed by about minute 20 (22:00)', 'inlet', 22 * MIN);
  first('first.cert2', 'zone 2 certificate by about minute 20 (22:00)', 'cert2', 22 * MIN);
  const crew = f.crew;
  out.push({ id: 'first.crew', text: 'first crew placed between minutes 18 and 30', value: fmtSecs(crew), pass: crew !== null && crew >= 18 * MIN && crew <= 30 * MIN, gate: true });
  const s30 = r.share[30];
  if (s30 !== undefined) out.push({ id: 'share.0:30', text: 'share removed at 0:30 between 0.1% and 0.3%', value: pct(s30), pass: s30 >= 0.001 && s30 <= 0.003, gate: true });
  const s60 = r.share[60];
  if (s60 !== undefined) out.push({ id: 'share.1:00', text: 'share removed at 1:00 between 0.6% and 1.6%', value: pct(s60), pass: s60 >= 0.006 && s60 <= 0.016, gate: true });
  const s120 = r.share[120];
  if (s120 !== undefined) out.push({ id: 'share.2:00', text: 'share removed at 2:00 between 4% and 10%', value: pct(s120), pass: s120 >= 0.04 && s120 <= 0.1, gate: true });
  // the rest of the share table and the finish: the runs go to the bell (M5)
  const s180 = shareAtCheckpoint(r, 180);
  out.push({ id: 'share.3:00', text: 'share removed at 3:00 between 18% and 34%', value: s180 === undefined ? 'n/a' : pct(s180), pass: s180 !== undefined && s180 >= 0.18 && s180 <= 0.34, gate: true });
  const s240 = shareAtCheckpoint(r, 240);
  out.push({ id: 'share.4:00', text: 'share removed at 4:00 between 55% and 80%', value: s240 === undefined ? 'n/a' : pct(s240), pass: s240 !== undefined && s240 >= 0.55 && s240 <= 0.8, gate: true });
  out.push({
    id: 'finish',
    text: 'the finish (the bell) between 4:15 and 5:00',
    value: r.finish === null ? `not by ${fmtHms(r.secs)}` : fmtHms(r.finish),
    pass: r.finish !== null && r.finish >= 255 * MIN && r.finish <= 300 * MIN,
    gate: true,
  });
  const ps = playerShareMin(r);
  out.push({ id: 'player.share', text: "player's own work at least 40% of all sprinkles removed (crew and small moments included) in every 30-minute window", value: `${(ps.min * 100).toFixed(1)}% (from ${ps.at} min)`, pass: ps.min >= 0.4, gate: true });

  // purchase cadence: gated over the horizon of the run (everything it measures exists)
  const g1 = purchaseGaps(r, 0, 30 * MIN);
  const m1 = median(g1);
  out.push({ id: 'cadence.0-30', text: 'median gap between purchases 60 s or less in the first 30 minutes', value: `${m1.toFixed(0)} s`, pass: m1 <= 60, gate: true });
  const g2 = purchaseGaps(r, 30 * MIN, 180 * MIN);
  const m2 = median(g2);
  out.push({ id: 'cadence.30-180', text: 'median gap between purchases 90 s or less from 0:30 to 3:00', value: `${m2.toFixed(0)} s`, pass: m2 <= 90, gate: true });
  // after 3:00, until the catalog is bought out (a gap is counted from the purchase that opens it)
  const g3 = purchaseGaps(r, 180 * MIN, r.secs);
  const m3 = median(g3);
  out.push({ id: 'cadence.180+', text: 'median gap between purchases 120 s or less from 3:00 until the catalog is bought out', value: g3.length ? `${m3.toFixed(0)} s` : 'no purchases after 3:00', pass: g3.length === 0 || m3 <= 120, gate: true });
  // the four-minute ceiling is the best-payback policy's, held in the matrix (the brief: "for a policy that buys
  // the best affordable item"); the reference, which saves for a gate under 90 s away, shows its own (D186)
  const gmax = longestPurchaseGap(r);
  out.push({ id: 'cadence.max', text: 'longest gap between purchases until the catalog is bought out (shown; the 4-minute ceiling is held by the best-payback policy)', value: fmtSecs(gmax), pass: gmax <= BEST_GAP_MAX, gate: false });
  // the catalog bought out by the reference, the last purchase late: between 75% and 92% of the donut
  const bought = new Set(r.purchases.map((p) => `${p.item}#${p.level}`));
  const missing = CATALOG_LEVELS.filter((k) => !bought.has(k));
  const lastT = r.purchases.length ? Math.max(...r.purchases.map((p) => p.tick / 60)) : 0;
  const lastShare = shareAtSec(r, lastT);
  out.push({
    id: 'catalog.last',
    text: 'the catalog bought out, the last purchase between 75% and 92% of the donut',
    value: `${CATALOG_LEVELS.length - missing.length} of ${CATALOG_LEVELS.length} levels${missing.length ? ` (not ${missing.slice(0, 4).join(', ')}${missing.length > 4 ? ', ...' : ''})` : ''}; the last at ${fmtHms(lastT)}, ${pct(lastShare)}`,
    pass: missing.length === 0 && lastShare >= 0.75 && lastShare <= 0.92,
    gate: true,
  });
  // novelty: gated from M4, whose tickets, milestones and finds bring the beats between the tools (D136)
  const bg = beatGaps(r);
  const bm = median(bg);
  const bx = Math.max(...bg);
  out.push({ id: 'novelty.median', text: 'something new: median gap 8 minutes or less', value: fmtSecs(bm), pass: bm <= 8 * MIN, gate: true });
  out.push({ id: 'novelty.max', text: 'something new: no gap longer than 15 minutes', value: fmtSecs(bx), pass: bx <= 15 * MIN, gate: true });
  // payback: gated from M3 (D93, D107)
  out.push(...paybackBands(r));
  // a new tool opens ahead of the old one (D36): the player's own removal in the
  // five minutes before the unlock against five minutes starting two minutes after
  const player = [0, ...r.samples.map((s) => s.removedPlayer)];
  const rate = (a: number, b: number): number => (a < 0 || b >= player.length ? NaN : (player[b] - player[a]) / ((b - a) * 60));
  const ahead: string[] = [];
  let aheadOk = true;
  for (const [key, name] of [['brush', 'brush'], ['scraper', 'scraper'], ['vac', 'vac'], ['ride', 'Glazier']] as const) {
    const t = r.firsts[key];
    if (t === null) continue;
    const m = Math.floor(t / 60);
    const ratio = rate(m + 2, m + 7) / rate(Math.max(0, m - 5), m);
    if (!Number.isFinite(ratio)) continue;
    ahead.push(`${name} ${ratio.toFixed(2)}x`);
    if (ratio < 1.3) aheadOk = false;
  }
  out.push({ id: 'tool.ahead', text: 'a new tool opens about 1.5x ahead of the old one (delivered rate)', value: ahead.join(', ') || 'n/a', pass: aheadOk, gate: false });
  // removal rate over ten-minute windows keeps rising until Last Call begins (windows that end before it)
  const removed = [0, ...r.samples.map((s) => TOTAL_SPRINKLES - s.remaining)];
  const stop = r.lastCall ?? r.secs;
  const rates: number[] = [];
  for (let a = 0; a + 10 < removed.length && (a + 10) * MIN <= stop; a += 10) rates.push((removed[a + 10] - removed[a]) / 600);
  let rising = true;
  for (let i = 1; i < rates.length; i++) if (rates[i] < rates[i - 1]) rising = false;
  out.push({
    id: 'removal.rising',
    text: 'removal rate rises from each ten-minute window to the next until Last Call',
    value: rates.map((x, i) => (i && x < rates[i - 1] ? '**' + x.toFixed(0) + '**' : x.toFixed(0))).join(' < ') + ' /s',
    pass: rising,
    gate: true,
  });
  out.push(...systemBands(r));
  return out;
}
