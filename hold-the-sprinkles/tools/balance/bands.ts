// The pacing and balance bands (docs/SPEC.md, "Pacing and balance bands"),
// measured on the runs of the model players. A band is either a gate (the
// balance run fails when it is missed) or reported (shown in the report with its
// result and never failing the run; REPORTED says why for each).
//
// The bands are a fixed yardstick. Change a limit only to correct a plain error
// and record why in docs/DECISIONS.md.

import { CATALOG_INDEX, CATALOG, worthOf } from '../../src/content/catalog.ts';
import { FINDS } from '../../src/content/finds.ts';
import { MILESTONES, namedByBrief } from '../../src/content/milestones.ts';
import { ZONE_STARS } from '../../src/content/perks.ts';
import { TICKETS } from '../../src/content/tickets.ts';
import { TOOL_FAN, TOOL_RIDE } from '../../src/content/tools.ts';
import { HOUSE_SEED, ZONES } from '../../src/content/zones.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { MODELS, type PolicyId } from './models.ts';
import type { RunResult, Sample } from './sim-run.ts';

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

// The bands held open while M5 tuned the late game (D160) all closed: novelty.max and payback.outliers were the
// last, met on every seed of the matrix in LG-7, so every band is gated on the whole game (`--quick` on the house
// seed, the matrix on every seed) and nothing is held open.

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

/** A finishing band's reading of one run against the reference's (`finishBand`), as the matrix report shows it. */
export function finishValue(model: string, x: FinishPair): string {
  if (x.finish === null) return `not by ${fmtHms(x.secs)}`;
  if (model === 'casual') return fmtHms(x.finish);
  const ratio = x.ref === null ? '-' : `${(x.finish / x.ref).toFixed(2)}x`;
  return model === 'expert' ? `${fmtHms(x.finish)}, ${ratio}` : ratio;
}

// ---- two of three (D237)

/**
 * The draws of a player's coin that a band is judged on (D237, the user's answer to D236): a player whose run depends
 * on its coin (policies.ts COIN_PLAYERS) plays every seed's draws 0, 1 and 2 (sim-run.ts coinSeed). A band judged on
 * one seed's run is met there when at least two of that seed's three runs meet it; a band read on the seeds pooled
 * (D216's payback medians, D228's removal rate) is pooled at each draw and met when at least two of the three draws'
 * pools meet it. A player that flips no coin plays one run, which is every draw of its own. With three throws of the
 * reference's random fifth the middle one decides: one unlucky throw in three is not read as the game's pace.
 */
export const JUDGED_DRAWS = 3;
/** How many of the JUDGED_DRAWS readings must meet a band (D237: two of three). */
export const MET_OF = 2;
/** The draws judged: 0, 1 and 2. */
export const DRAWS: readonly number[] = Array.from({ length: JUDGED_DRAWS }, (_, d) => d);

/** Two of three (D237): is a band met, from whether each of a seed's three runs (or each draw's pool) met it? */
export function metOnDraws(passes: readonly boolean[]): boolean {
  if (passes.length !== JUDGED_DRAWS) throw new Error(`a band is judged on ${JUDGED_DRAWS} draws, not ${passes.length}`);
  return passes.filter(Boolean).length >= MET_OF;
}

/** One draw's reading of a band: what it measured and whether it met the band. */
export interface DrawReading {
  value: string;
  pass: boolean;
}

/** A band judged on the three draws (D237): each draw's reading, in draw order, and the verdict. */
export interface DrawnBand {
  id: string;
  text: string;
  gate: boolean;
  runs: DrawReading[];
  pass: boolean;
}

/**
 * The bands of a seed's three runs (one list a draw, each as `steadyBands` gives it, in draw order), or of the three
 * draws' pools (one band a list), judged two of three.
 */
export function judgeOnDraws(byDraw: readonly (readonly BandResult[])[]): DrawnBand[] {
  if (byDraw.length !== JUDGED_DRAWS) throw new Error(`a band is judged on ${JUDGED_DRAWS} draws, not ${byDraw.length}`);
  return byDraw[0].map((b0, k) => {
    const runs = byDraw.map((bs) => {
      const b = bs[k];
      if (b === undefined || b.id !== b0.id) throw new Error(`the draws' bands differ at ${b0.id}`);
      return { value: b.value, pass: b.pass };
    });
    return { id: b0.id, text: b0.text, gate: b0.gate, runs, pass: metOnDraws(runs.map((r) => r.pass)) };
  });
}

/** A band read on the seeds pooled (`paybackRiseBand`, `removalRisingBand`), pooled at each draw (one list of runs a draw) and judged two of three. */
export function pooledOnDraws(byDraw: readonly (readonly RunResult[])[], band: (runs: readonly RunResult[]) => BandResult): DrawnBand {
  return judgeOnDraws(byDraw.map((runs) => [band(runs)]))[0];
}

/**
 * A finishing band on one seed (D237): each of the player's draws against the reference's run of the same draw (a
 * player that flips no coin has one run, set against each of the reference's three), met when two of the three meet
 * it (`finishBand`).
 */
export function finishOnDraws(model: string, pairs: readonly FinishPair[]): { runs: DrawReading[]; pass: boolean } {
  const runs = pairs.map((x) => ({ value: finishValue(model, x), pass: finishBand(model, [x]).pass }));
  return { runs, pass: metOnDraws(runs.map((r) => r.pass)) };
}

/**
 * A judged band's cell in the report: the three readings in draw order, a reading that missed in bold (its own bold
 * dropped), and how many met it ("79.7% · **81.3%** · 78.0% (2 of 3)"). `missed` marks a reading that missed, for text
 * that is not markdown.
 */
export function drawnCell(b: { runs: readonly DrawReading[] }, missed: (v: string) => string = (v) => `**${v}**`): string {
  const met = b.runs.filter((r) => r.pass).length;
  return `${b.runs.map((r) => (r.pass ? r.value : missed(r.value.replace(/\*\*/g, '')))).join(' · ')} (${met} of ${b.runs.length})`;
}

/** The two rises, judged on the seeds pooled (D216, D228): a run's own reading of each is a row that fails nothing. */
const RISES: Readonly<Record<string, string>> = { 'removal.rising.seed': "the removal rate's rise", 'payback.rise.seed': "the payback medians' rise" };

/**
 * How the runs come out read one at a time, without the two of three (D237) and without the pools (D216, D228): said
 * at the head of the report, so that "met on every seed" is not taken for "met by every run" (D536). One list a seed,
 * as `judgeOnDraws` gives it.
 */
export function runByRun(judged: readonly (readonly DrawnBand[])[]): string {
  const missed = judged.flatMap((bs) => DRAWS.map((d) => bs.filter((b) => (b.gate || b.id in RISES) && !b.runs[d].pass).map((b) => b.id)));
  const by = (is: (id: string) => boolean): number => missed.filter((ids) => ids.some(is)).length;
  const clean = missed.filter((ids) => ids.length === 0).length;
  const head = `Read one run at a time, without the two of three and without the pools, ${clean === 0 ? 'none' : clean} of the ${missed.length} reference runs meet${clean < 2 ? 's' : ''} every band`;
  const parts = [...Object.entries(RISES).map(([id, name]) => [by((x) => x === id), name] as const), [by((x) => !(x in RISES)), 'one of the other bands'] as const].filter(([n]) => n > 0);
  return parts.length === 0 ? `${head}.` : `${head}: ${parts.map(([n, name], i) => `${n}${i === 0 ? ` miss${n === 1 ? 'es' : ''}` : ''} ${name}`).join(', ')} (each in bold in the first table).`;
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

/**
 * "A new tool opens clearly ahead of what the player was using at the time (about 1.5 times), never behind it"
 * (docs/SPEC.md, "Rules for tools"; D212). The brief's 1.5 is a ratio of tools' rates, in the power budget's own
 * unit (raw rate, the sprinkles a second while the tool works): the new tool as it opens against the tool in use with
 * the levels the player owned then, both at the width each really clears (econ.ts workRate). "About" is read as D50
 * reads it, a tenth: at least 1.35.
 */
export const AHEAD_MIN = 1.35;
/** "Never behind it", in play: the new tool's rate at work in its first minutes against the old tool's just before (D212). */
export const BEHIND_MIN = 1;
/** Minutes each side of an opening that the readings in play take. */
export const OPENING_MINS = 5;
/** Least time at work with a tool in a window for its rate at work there to be read, in seconds. */
export const OPENING_WORK_MIN = 30;

/** The tools' names in the report, in the order of TOOLS. */
export const TOOL_NAMES: readonly string[] = ['tweezers', 'brush', 'scraper', 'vac', 'Glazier', 'fan'];
/** A tool that opens as a second source beside another, not in its place: the fan, "used alongside the ride-on" (the brief). */
const ALONGSIDE: ReadonlyMap<number, number> = new Map([[TOOL_FAN, TOOL_RIDE]]);

/** One tool's opening, read three ways (D212). */
export interface ToolOpening {
  tool: number;
  name: string;
  /** When the unlock was bought, seconds into the shift. */
  t: number;
  /** What the player was using: the tool with the most time at work in the five minutes before (the fan: the Glazier, which it joins). */
  old: number;
  /** The new tool's work rate as it opened over the old tool's then; for a second source, the two together over the old one alone (gated). */
  rate: number;
  /**
   * In play: what the new tool took a second at work in the five minutes after the minute it opened in, over what the
   * old one took a second at work in the five minutes before (a second source: both, a second the old one was at work).
   * NaN when either was at work for under 30 s; undefined when the run ended first (gated: never behind).
   */
  play: number | undefined;
  /** The player's own removal a second of the shift, five minutes from two minutes after against the five before (D36's reading; shown); undefined when the run ended first. */
  shift: number | undefined;
}

/** Every tool that opened in a run, read at its opening (D212). */
export function toolOpenings(r: RunResult): ToolOpening[] {
  const n = r.samples.length;
  /** A running total at whole minute i of the shift (0 at the start). */
  const at = (i: number, f: (x: Sample) => number): number => (i <= 0 ? 0 : f(r.samples[i - 1]));
  const work = (k: number, a: number, b: number): number => at(b, (x) => x.toolWork[k]) - at(a, (x) => x.toolWork[k]);
  const took = (k: number, a: number, b: number): number => at(b, (x) => x.removedTool[k]) - at(a, (x) => x.removedTool[k]);
  const own = (a: number, b: number): number => (at(b, (x) => x.removedPlayer) - at(a, (x) => x.removedPlayer)) / ((b - a) * MIN);
  const out: ToolOpening[] = [];
  for (const o of r.openings) {
    const m = Math.floor(o.t / MIN);
    const m0 = Math.max(0, m - OPENING_MINS);
    let old = ALONGSIDE.get(o.tool) ?? -1;
    if (old < 0) {
      old = 0;
      for (let k = 0; k < o.rate.length; k++) if (k !== o.tool && work(k, m0, Math.min(m, n)) > work(old, m0, Math.min(m, n))) old = k;
    }
    const beside = ALONGSIDE.has(o.tool);
    const rate = beside ? (o.rate[old] + o.rate[o.tool]) / o.rate[old] : o.rate[o.tool] / o.rate[old];
    let play: number | undefined;
    const a = m + 1;
    const b = a + OPENING_MINS;
    if (b <= n) {
      const wOld = work(old, m0, m);
      const wNew = work(beside ? old : o.tool, a, b);
      const before = took(old, m0, m) / wOld;
      const after = (took(o.tool, a, b) + (beside ? took(old, a, b) : 0)) / wNew;
      play = wOld < OPENING_WORK_MIN || wNew < OPENING_WORK_MIN ? NaN : after / before;
    }
    const shift = m + 7 <= n && m > 0 ? own(m + 2, m + 7) / own(m0, m) : undefined;
    out.push({ tool: o.tool, name: TOOL_NAMES[o.tool], t: o.t, old, rate, play, shift });
  }
  return out;
}

/** The opening bands (D212): the tools' rates gated at about 1.5 times, never behind in play, and the shift's own removal shown. */
export function openingBands(r: RunResult): BandResult[] {
  const ops = toolOpenings(r);
  const x = (v: number): string => `${v.toFixed(2)}x`;
  const named = (o: ToolOpening): string => (ALONGSIDE.has(o.tool) ? `${o.name} with the ${TOOL_NAMES[o.old]}` : o.name);
  const list = (f: (o: ToolOpening) => string | null): string => ops.map((o) => [named(o), f(o)]).filter(([, v]) => v !== null).map(([k, v]) => `${k} ${v}`).join(', ') || 'n/a';
  const played = ops.filter((o) => o.play !== undefined);
  const shifted = ops.filter((o) => o.shift !== undefined);
  return [
    {
      id: 'tool.ahead',
      text: `a new tool opens about 1.5 times ahead of the tool in use: its work rate as it opens against the old tool's with the levels owned then (the fan: with the Glazier against the Glazier alone), at least ${AHEAD_MIN}`,
      value: list((o) => x(o.rate)),
      pass: ops.every((o) => o.rate >= AHEAD_MIN),
      gate: true,
    },
    {
      id: 'tool.ahead.play',
      text: `never behind it in play: what the new tool takes a second at work in the ${OPENING_MINS} minutes after the minute it opens in, against the old tool in the ${OPENING_MINS} before, at least ${BEHIND_MIN} (each at work ${OPENING_WORK_MIN} s or more)`,
      value: list((o) => (o.play === undefined ? null : Number.isNaN(o.play) ? 'n/a (under 30 s at work)' : x(o.play))),
      pass: played.every((o) => o.play! >= BEHIND_MIN),
      gate: true,
    },
    {
      id: 'tool.ahead.shift',
      text: `the player's own removal a second of the shift, ${OPENING_MINS} minutes from two minutes after an opening against the ${OPENING_MINS} before, at least ${AHEAD_MIN} (D36's reading: those minutes hold the shopping, the map and the first trips as well, and chance moves it by a fifth either way)`,
      value: list((o) => (o.shift === undefined ? null : x(o.shift))),
      pass: shifted.every((o) => o.shift! >= AHEAD_MIN),
      gate: false,
    },
  ];
}

/** Gaps between beats (something new), from the start of the shift. */
export function beatGaps(r: RunResult): number[] {
  const ts = [0, ...r.beats.map((b) => b.t)].sort((a, b) => a - b);
  const out: number[] = [];
  for (let i = 1; i < ts.length; i++) out.push(ts[i] - ts[i - 1]);
  out.push(r.secs - ts[ts.length - 1]);
  return out;
}

/** A milestone's name in the report: "1,000,000", "45%", "1,000,000 left". */
function milestoneName(index: number): string {
  const m = MILESTONES[index];
  if (m.kind === 'share') return `${+(m.n * 100).toFixed(1)}%`;
  return m.kind === 'ladder' ? m.n.toLocaleString('en-US') : `${m.n.toLocaleString('en-US')} left`;
}

/** One gap between milestones, in seconds, and where it lies. */
export interface MilestoneGap {
  secs: number;
  where: string;
}

/**
 * The spacing of the milestones until the countdown (docs/SPEC.md, "Milestones": "one lands every 5 to 15
 * minutes until the countdown, which is allowed to come fast"), measured on a run (D199). The gaps run from the
 * start of the shift to the first milestone, between each two, and to the countdown's first step; a run cut
 * off before the countdown adds the gap from its last milestone to its end.
 * - `longest`: the longest of those gaps (the brief's 15 minutes).
 * - `shortest`: the shortest gap between two milestones, whichever they are (shown).
 * - `floor`: the shortest gap between two milestones with a threshold chosen for the curve at one end or both
 *   (the brief's five minutes). The brief names the 1-2-5 rungs, the tenths and the countdown itself, and its
 *   first rungs come two to five minutes apart while progress is fastest; only the thresholds chosen from the
 *   measured curve can be held to the floor (content/milestones.ts, namedByBrief). Null when there is none yet.
 */
export function milestoneSpacing(r: RunResult): { longest: MilestoneGap; shortest: MilestoneGap | null; floor: MilestoneGap | null } {
  const ms = [...r.milestones].sort((a, b) => a.t - b.t);
  const cd = ms.findIndex((m) => MILESTONES[m.index].kind === 'countdown');
  const until = cd < 0 ? ms : ms.slice(0, cd + 1);
  const span = (a: { t: number; index: number }, b: { t: number; index: number }): MilestoneGap => ({
    secs: b.t - a.t,
    where: `${milestoneName(a.index)} to ${milestoneName(b.index)}, ${fmtHms(a.t)} to ${fmtHms(b.t)}`,
  });
  let longest: MilestoneGap = until.length ? { secs: until[0].t, where: `the start to ${milestoneName(until[0].index)}` } : { secs: r.secs, where: 'no milestone' };
  let shortest: MilestoneGap | null = null;
  let floor: MilestoneGap | null = null;
  for (let i = 1; i < until.length; i++) {
    const g = span(until[i - 1], until[i]);
    if (g.secs > longest.secs) longest = g;
    if (shortest === null || g.secs < shortest.secs) shortest = g;
    const chosen = !namedByBrief(MILESTONES[until[i - 1].index]) || !namedByBrief(MILESTONES[until[i].index]);
    if (chosen && (floor === null || g.secs < floor.secs)) floor = g;
  }
  if (cd < 0 && until.length) {
    const last = until[until.length - 1];
    if (r.secs - last.t > longest.secs) longest = { secs: r.secs - last.t, where: `${milestoneName(last.index)} at ${fmtHms(last.t)} to the end of the run, ${fmtHms(r.secs)}` };
  }
  return { longest, shortest, floor };
}

/** The brief's spacing of milestones until the countdown: at most this long between two... */
export const MILESTONE_GAP_MAX = 15 * MIN;
/** ... and at least this long where a threshold was chosen for the curve (D199). */
export const MILESTONE_GAP_MIN = 5 * MIN;

/** The milestone spacing bands of one run (D199): gated for the reference, reported for the other players of the matrix. */
export function milestoneBands(r: RunResult): BandResult[] {
  const { longest, shortest, floor } = milestoneSpacing(r);
  return [
    {
      id: 'milestone.gap',
      text: 'a milestone at least every 15 minutes until the countdown (the shortest gap shown beside)',
      value: `longest ${fmtClock(longest.secs)} (${longest.where}); shortest ${shortest ? `${fmtClock(shortest.secs)} (${shortest.where})` : '-'}`,
      pass: longest.secs <= MILESTONE_GAP_MAX,
      gate: true,
    },
    {
      id: 'milestone.floor',
      text: "no gap under 5 minutes until the countdown where a threshold was chosen for the curve (the brief's own 1-2-5 rungs and tenths may come faster)",
      value: floor ? `shortest ${fmtClock(floor.secs)} (${floor.where})` : 'none yet',
      pass: floor === null || floor.secs >= MILESTONE_GAP_MIN,
      gate: true,
    },
  ];
}

/**
 * One cell of the matrix report's milestone table (D199): the longest gap until the countdown and the shortest
 * where a threshold was chosen, each in bold when it is out of the brief's band.
 */
export function milestoneSpacingCell(r: RunResult): string {
  const { longest, floor } = milestoneSpacing(r);
  const hi = fmtClock(longest.secs);
  const lo = floor ? fmtClock(floor.secs) : '-';
  return `${longest.secs <= MILESTONE_GAP_MAX ? hi : `**${hi}**`} / ${floor === null || floor.secs >= MILESTONE_GAP_MIN ? lo : `**${lo}**`}`;
}

/**
 * The matrix report's milestone table (D199): for every player and seed, the longest gap between milestones until
 * the countdown and the shortest where a threshold was chosen. The reference's are gated through its bands
 * (`milestone.gap`, `milestone.floor`); the other players' are shown.
 */
export function milestoneSpacingTable(all: readonly RunResult[], players: readonly PolicyId[]): string[] {
  const seedName = (seed: number): string => (seed === HOUSE_SEED ? 'house' : String(seed));
  const seeds = [...new Set(all.map((r) => r.seed))];
  const L: string[] = [];
  L.push('## Milestone spacing, every player', '');
  L.push(
    'Until the countdown: the longest gap between milestones (the brief: at most 15 minutes) and, after the slash, the shortest where a threshold was chosen for the curve (at least 5; the brief\'s own 1-2-5 rungs and tenths may come faster). Gated for the reference (its table above, two of three: D237), shown for the other players; a player that flips a coin shows its draws 0, 1 and 2 in order; bold is out of the band (D199).',
    '',
  );
  L.push(`| Player | ${seeds.map(seedName).join(' | ')} |`);
  L.push(`|---|${seeds.map(() => '---').join('|')}|`);
  for (const model of players) {
    const cells = seeds.map((seed) => {
      const rs = all.filter((x) => x.model === model && x.seed === seed).sort((a, b) => a.draw - b.draw);
      return rs.length ? rs.map(milestoneSpacingCell).join(' · ') : '-';
    });
    L.push(`| ${MODELS[model].label}${model === 'steady' ? ' (gated)' : ''} | ${cells.join(' | ')} |`);
  }
  L.push('');
  return L;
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

/**
 * "A median that rises smoothly ... to no more than about 40 minutes in the last hour" (D207): no half-hour median
 * more than this share below the highest before it...
 */
export const RISE_FALL = 0.2;
/** ... and none over this many seconds ("about 40" minutes, a tenth over, as D50 reads "about"). */
export const RISE_MAX = 44 * MIN;

/** One half hour of the shift clock in the payback reading: which (0 is 0:00 to 0:30), its median payback (seconds) and the judged levels it holds. */
export interface PaybackHalf {
  h: number;
  med: number;
  n: number;
}

/**
 * The half-hour medians of the judged paybacks (D198's levels, `paybacks`) of one run, or of several pooled (D216): in
 * each half hour that every run covers in full (D108), the median of all the levels the runs bought in it together, not
 * a median of their medians. A half hour with no judged level is passed over. The stub after the last full half hour is
 * no half hour (in a run to the bell its last 12 to 23 minutes, whose 2 to 8 judged levels are in no median).
 */
export function paybackHalves(runs: readonly RunResult[]): PaybackHalf[] {
  if (runs.length === 0) return [];
  const secs = Math.min(...runs.map((r) => r.secs));
  const pbs = runs.map((r) => paybacks(r));
  const out: PaybackHalf[] = [];
  for (let h = 0; (h + 1) * 30 * MIN <= secs; h++) {
    const xs = pbs.flatMap((pb) => pb.filter((p) => p.t >= h * 30 * MIN && p.t < (h + 1) * 30 * MIN).map((p) => p.s));
    if (xs.length === 0) continue;
    out.push({ h, med: median(xs), n: xs.length });
  }
  return out;
}

/** Do half-hour medians rise smoothly (D207): none more than a fifth below the highest before it, and none over 44 minutes? */
export function risesSmoothly(meds: readonly number[]): boolean {
  let high = 0;
  for (const m of meds) {
    if (m < (1 - RISE_FALL) * high || m > RISE_MAX) return false;
    high = Math.max(high, m);
  }
  return true;
}

/** Half-hour medians as the report shows them ("0-30: 6:25; 30-60: 16:01"), with the levels each holds when `counts`. */
export function halvesText(hs: readonly PaybackHalf[], counts = false): string {
  return hs.map((x) => `${x.h * 30}-${(x.h + 1) * 30}: ${fmtClock(x.med)}${counts ? ` (${x.n})` : ''}`).join('; ') || 'n/a';
}

/** What `payback.rise` asks, in words. */
const RISE_TEXT = 'median payback rises smoothly by half hour (none more than a fifth below the highest before it), to no more than about 40 minutes (at most 44)';

/**
 * The matrix's `payback.rise` (D216, the user's answer to D207's question): the reference's judged levels from every
 * seed of the matrix together, by half hour of the shift clock, in each half hour that every seed's run covers in full;
 * the pooled medians must rise smoothly (`risesSmoothly`). Gated by the matrix. A half hour pools 53 to 118 levels,
 * where one seed's holds 9 to 17 and moves about a fifth by chance (D207); each seed's own reading is
 * `payback.rise.seed`, shown and not gated.
 */
export function paybackRiseBand(runs: readonly RunResult[]): BandResult {
  const hs = paybackHalves(runs);
  return {
    id: 'payback.rise',
    text: `${RISE_TEXT}: the reference's levels from the ${runs.length} seeds pooled, in the half hours every seed's run covers in full`,
    value: halvesText(hs, true),
    pass: risesSmoothly(hs.map((x) => x.med)),
    gate: true,
  };
}

/**
 * The matrix report's payback table (D216): the half-hour medians of each seed's reference run and of the seeds pooled,
 * each with the levels it holds. A median more than a fifth below the highest before it in its column, or over 44
 * minutes, is in bold; the pooled column is the gated one, the seeds' are shown.
 */
export function paybackRiseTable(runs: readonly RunResult[]): string[] {
  const seedName = (seed: number): string => (seed === HOUSE_SEED ? 'house' : String(seed));
  const cols = [...runs.map((r) => paybackHalves([r])), paybackHalves(runs)];
  const rows = [...new Set(cols.flatMap((c) => c.map((x) => x.h)))].sort((a, b) => a - b);
  // each column judged as the band judges it: against the highest before it, and the ceiling
  const marked = cols.map((c) => {
    let high = 0;
    return new Map(
      c.map((x) => {
        const bad = x.med < (1 - RISE_FALL) * high || x.med > RISE_MAX;
        high = Math.max(high, x.med);
        const cell = `${fmtClock(x.med)} (${x.n})`;
        return [x.h, bad ? `**${cell}**` : cell];
      }),
    );
  });
  // the shift clock in hours and minutes: half hour 5 is 2:30-3:00
  const hm = (m: number): string => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  const L: string[] = [];
  L.push(`| Half hour | ${runs.map((r) => seedName(r.seed)).join(' | ')} | The ${runs.length} pooled (gated) |`);
  L.push(`|---|${runs.map(() => '---').join('|')}|---|`);
  for (const h of rows) L.push(`| ${hm(h * 30)}-${hm((h + 1) * 30)} | ${marked.map((m) => m.get(h) ?? '-').join(' | ')} |`);
  return L;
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
  // "a median that rises smoothly ... to no more than about 40 minutes in the last hour", read on the half hours the
  // run covers in full (D108): no median more than a fifth below the highest before it, and none over 44 minutes
  // ("about" as D50 reads it, a tenth over) in any of them. After the first hour a half hour holds 9 to 17 judged
  // levels, and its median moves by about a fifth (one standard error) by chance: on runs that rise smoothly by
  // construction the fifth already sees a fall on a quarter to two thirds of them, so it is not tightened, and the
  // yardstick is not loosened (D207, which holds the measurements). The matrix gates the reading on the five seeds
  // pooled (`paybackRiseBand`, D216); one seed's own reading is shown beside it and not gated, here and in --quick
  const own = paybackHalves([r]);
  out.push({
    id: 'payback.rise.seed',
    text: `${RISE_TEXT}, on this seed alone (shown: the matrix gates the five seeds pooled, D216)`,
    value: halvesText(own),
    pass: risesSmoothly(own.map((x) => x.med)),
    gate: false,
  });
  // no level over three times the median of its own half hour, in this run's own half hours (D216 pooled the rise only)
  let outliers = 0;
  const worst: string[] = [];
  for (const { h, med } of own) {
    for (const p of pb) {
      if (p.t < h * 30 * MIN || p.t >= (h + 1) * 30 * MIN || p.s <= 3 * med) continue;
      outliers++;
      worst.push(`${p.item} ${p.level} at ${fmtClock(p.t)} ${p.s === Infinity ? 'never' : (p.s / med).toFixed(1) + 'x'}`);
    }
  }
  out.push({
    id: 'payback.outliers',
    text: 'no level over 3x the median payback of its half hour',
    value: `${outliers} of ${pb.length}${worst.length ? ': ' + worst.slice(0, 6).join(', ') + (worst.length > 6 ? ', ...' : '') : ''}`,
    pass: outliers === 0,
    gate: true,
  });
  // the tweezers' own levels, bought with no payback in view (a model player plucks for orders alone once it has a
  // brush): judged as what they are for, by what they pay a player who plucks (D538). Only a level that pays back too
  // slowly is a fault of its price. One that pays back in seconds was open for an hour or more before the random fifth
  // came upon it, and a player who plucks would have bought it then: those are told and not judged
  const hand = r.purchases
    .filter((p) => p.plucking !== null && p.payback === Infinity)
    .map((p) => ({ name: `${p.item} ${p.level}`, t: p.tick / 60, s: p.plucking!, half: own.find((x) => x.h === Math.floor(p.tick / 60 / (30 * MIN))) }))
    .filter((p) => p.half !== undefined)
    .map((p) => ({ ...p, times: p.s / p.half!.med }))
    .sort((a, b) => b.times - a.times);
  const slow = hand.filter((p) => p.times > 3);
  const quick = hand.filter((p) => p.s < 20);
  const told = (p: (typeof hand)[number]): string => `${p.name} at ${fmtClock(p.t)} ${fmtClock(p.s)}, ${p.times.toFixed(1)}x`;
  out.push({
    id: 'payback.plucking',
    text: "the tweezers' own levels bought with no payback in view, judged by what they pay a player who plucks without a pause: none over 3x the median payback of its half hour (bought so late that they pay back in under 20 s: told, not judged)",
    value: `${slow.length} of ${hand.length}${slow.length ? ': ' + slow.map(told).join(', ') : hand.length ? `; the slowest ${told(hand[0])}` : ''}${quick.length ? `; under 20 s ${quick.map(told).join(', ')}` : ''}`,
    pass: slow.length === 0,
    gate: true,
  });
  // levels whose worth is the player's own time: not judged by payback, only shown (D198)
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

/**
 * The rows of a run that are shown and fail nothing (`gate: false`), each with the reason: none is held open, none is
 * short of its band and let through. The matrix report prints the reasons under its table; tests/tools/yardstick.test.ts
 * keeps the two lists the same.
 */
export const REPORTED: Readonly<Record<string, string>> = {
  'cadence.max':
    "The longest gap between purchases. The brief asks its four minutes of \"a policy that buys the best affordable item\", so the best-payback policy is held to it, further down (D186). The reference also saves for an unlock or a certificate and buys at random one time in five; its own longest gap is shown.",
  'payback.rise.seed': "The payback medians' rise on one seed. It is gated on the five seeds pooled at each draw (D216, D237, below): one seed's half hour holds 9 to 17 levels, and its median moves by about a fifth by chance.",
  'payback.time': "Levels whose worth is the player's own time (the pouch, the pour, walking, the hookup). Their card shows the seconds a minute they save and no payback, so there is no payback to judge (D107, D198). How many were bought, how they were chosen and what they saved is shown.",
  'tool.ahead.shift': "The player's own removal a second of the shift round a new tool (D36's reading). Those minutes also hold the shopping, the map, the pause to read and the first trips, and on the same donut another throw of the reference's coin moves it by a fifth either way (D212). The two rows above it are gated.",
  'removal.rising.seed': "The removal rate's rise on one seed. It is gated on the five seeds pooled at each draw (D228, D237, below): on one run about one ten-minute window in nine falls by chance (D227).",
};

/** The plaques the band on plaques leaves out (D178), each with how many of the matrix's runs came by it all the same. */
export function byTheWay(plaques: readonly { id: string; runs: number }[], runs: number): string {
  return plaques.map((p) => (p.runs === 0 ? `${p.id}, which no run earns` : `${p.id}, which ${p.runs} of the ${runs} runs come by all the same`)).join('; ');
}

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
  // novelty: gated from M4, whose tickets, milestones and finds bring the beats between the tools (D136); a zone
  // counts when its certificate opens it, and a zone finished is a closed loop, not something new (D199)
  const bg = beatGaps(r);
  const bm = median(bg);
  const bx = Math.max(...bg);
  out.push({ id: 'novelty.median', text: 'something new: median gap 8 minutes or less', value: fmtSecs(bm), pass: bm <= 8 * MIN, gate: true });
  out.push({ id: 'novelty.max', text: 'something new: no gap longer than 15 minutes', value: fmtSecs(bx), pass: bx <= 15 * MIN, gate: true });
  // milestones: one every 5 to 15 minutes until the countdown, on the measured run (D199)
  out.push(...milestoneBands(r));
  // payback: gated from M3 (D93, D107)
  out.push(...paybackBands(r));
  // a new tool opens about 1.5 times ahead of the tool in use, never behind it (D212)
  out.push(...openingBands(r));
  // removal rate over ten-minute windows keeps rising until Last Call begins (windows that end before it). One run's
  // rate grows about 17% a window with a spread of about 14%, so about one window in nine falls by chance; the matrix
  // gates the five seeds pooled (`removalRisingBand`, D228), and this seed's own windows are shown, here and in --quick
  const own = removalWindows([r]);
  out.push({
    id: 'removal.rising.seed',
    text: `${REMOVAL_TEXT}, on this seed alone (shown: the matrix gates the five seeds pooled, D228)`,
    value: windowsText(own),
    pass: risesEveryWindow(own),
    gate: false,
  });
  out.push(...systemBands(r));
  return out;
}

/** What `removal.rising` asks, in words. */
const REMOVAL_TEXT = 'removal rate rises from each ten-minute window to the next until Last Call';

/** The removal reading's windows, in minutes of the shift clock (the brief's "ten-minute windows"). */
export const REMOVAL_WINDOW_MIN = 10;

/** One ten-minute window of the shift clock in the removal reading: which (0 is 0:00 to 0:10), and the sprinkles removed a second in it. */
export interface RemovalWindow {
  w: number;
  /** Sprinkles removed a second in the window: one run's; for several pooled, their removal together over the runs (a run's average). */
  rate: number;
}

/**
 * "Averaged over ten-minute windows, the removal rate keeps rising until Last Call begins" (docs/SPEC.md), read on one
 * run or on several pooled (D228, the user's answer to D227's question): in each ten-minute window of the shift clock
 * that ends before Last Call in every run (a run with no Last Call: before its end), so before the earliest of their
 * Last Calls, the runs' removal in the window together. Not a median of the runs' rates, nor a count of the runs that
 * rise: one run's fall is outweighed by the others' rise, as one seed's half-hour median is in `paybackHalves` (D216).
 * The rate is shown as a run's average (the runs' removal together over their number), which rises and falls with the
 * total.
 */
export function removalWindows(runs: readonly RunResult[]): RemovalWindow[] {
  if (runs.length === 0) return [];
  const stop = Math.min(...runs.map((r) => r.lastCall ?? r.secs));
  /** Sprinkles removed by whole minute m of a run (0 at the start). */
  const removedBy = (r: RunResult, m: number): number => (m <= 0 ? 0 : TOTAL_SPRINKLES - r.samples[m - 1].remaining);
  const out: RemovalWindow[] = [];
  const span = REMOVAL_WINDOW_MIN;
  for (let a = 0; (a + span) * MIN <= stop && runs.every((r) => a + span <= r.samples.length); a += span) {
    let n = 0;
    for (const r of runs) n += removedBy(r, a + span) - removedBy(r, a);
    out.push({ w: a / span, rate: n / (span * MIN) / runs.length });
  }
  return out;
}

/** Does the removal rate rise in every window, none below the one before it? */
export function risesEveryWindow(ws: readonly RemovalWindow[]): boolean {
  for (let i = 1; i < ws.length; i++) if (ws[i].rate < ws[i - 1].rate) return false;
  return true;
}

/**
 * Windows as the report shows them ("5 < 20 > **19** < 51 /s"): a window below the one before it in bold, and the sign
 * before it turned round, since a missed run is in bold as a whole and its falls would not be seen otherwise.
 */
export function windowsText(ws: readonly RemovalWindow[]): string {
  if (ws.length === 0) return 'n/a';
  const shown = (x: RemovalWindow, i: number): string => {
    const rate = x.rate.toFixed(0);
    if (i === 0) return rate;
    const before = ws[i - 1].rate;
    return x.rate < before ? ` > **${rate}**` : `${x.rate > before ? ' < ' : ' = '}${rate}`;
  };
  return ws.map(shown).join('') + ' /s';
}

/** Are two readings of a report the same? The signs between windows follow from the figures and make no difference (older reports wrote "<" throughout). */
export function sameReading(a: string, b: string): boolean {
  const figures = (x: string): string => x.replace(/ [<=>] (?=\**\d)/g, ' ');
  return figures(a) === figures(b);
}

/**
 * The matrix's `removal.rising` (D228): the reference's runs of every seed of the matrix together, in each ten-minute
 * window that ends before the earliest of their Last Calls, their removal together rising from each window to the next.
 * Gated by the matrix. One run's rate falls in about one window in nine by chance (D227), so every one of fifteen runs
 * had a fall somewhere while the five pooled had none; each seed's own reading is `removal.rising.seed`, shown and not
 * gated.
 */
export function removalRisingBand(runs: readonly RunResult[]): BandResult {
  const ws = removalWindows(runs);
  return {
    id: 'removal.rising',
    text: `${REMOVAL_TEXT}: the reference's runs of the ${runs.length} seeds pooled (their removal together, shown as a run's average), in the windows that end before the earliest Last Call`,
    value: windowsText(ws),
    pass: risesEveryWindow(ws),
    gate: true,
  };
}

/**
 * The matrix report's removal table (D228): each seed's ten-minute windows to its own Last Call and the seeds' pooled
 * to the earliest, a second. A window below the one before it in its column is in bold; the pooled column is the gated
 * one, the seeds' are shown.
 */
export function removalRisingTable(runs: readonly RunResult[]): string[] {
  const seedName = (seed: number): string => (seed === HOUSE_SEED ? 'house' : String(seed));
  const cols = [...runs.map((r) => removalWindows([r])), removalWindows(runs)];
  const rows = [...new Set(cols.flatMap((c) => c.map((x) => x.w)))].sort((a, b) => a - b);
  const marked = cols.map((c) => new Map(c.map((x, i) => [x.w, i && x.rate < c[i - 1].rate ? `**${x.rate.toFixed(0)}**` : x.rate.toFixed(0)])));
  const hm = (m: number): string => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  const span = REMOVAL_WINDOW_MIN;
  const L: string[] = [];
  L.push(`| Window | ${runs.map((r) => seedName(r.seed)).join(' | ')} | The ${runs.length} pooled (gated) |`);
  L.push(`|---|${runs.map(() => '---').join('|')}|---|`);
  for (const w of rows) L.push(`| ${hm(w * span)}-${hm((w + 1) * span)} | ${marked.map((m) => m.get(w) ?? '-').join(' | ')} |`);
  return L;
}
