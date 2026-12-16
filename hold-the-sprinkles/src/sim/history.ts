// What the player has been doing, for the Time Clock: every tick is put in one
// activity (working, walking, pouring, waiting with a full pouch, idle), and
// every HIST_TICKS the cumulative counters are written to a ring of snapshots.
// Rates over any of the last ten minutes are differences of two snapshots.

import { TOOL_RIDE } from '../content/tools.ts';
import {
  ACT_COUNT,
  ACT_FULL,
  ACT_IDLE,
  ACT_POUR,
  ACT_WALK,
  ACT_WORK,
  G_COUNT,
  H_ACT,
  H_REM,
  H_TOOL,
  H_VAL,
  H_W,
  HIST_LEN,
  HIST_TICKS,
  PROG_CAP,
  WORK_GRACE,
  groupOf,
  type GameState,
  type Sim,
} from './state.ts';

/** Put this tick in one activity. Called at the end of step(). */
export function recordActivity(sim: Sim): void {
  const s = sim.s;
  const p = s.p;
  const moving = p.ve * p.ve + p.vs * p.vs > 0.25;
  const riding = p.tool === TOOL_RIDE;
  // while hooked up nothing fills: what the tools collect goes straight down the tube
  const full = sim.hooked < 0 && (riding ? s.hopperN >= sim.d.hopperCap : s.pouchN >= sim.d.pouchCap);
  const using = s.tick - p.lastUse <= WORK_GRACE;
  let a: number;
  if (p.travelT > 0) a = ACT_WALK; // getting somewhere, if faster than walking
  else if (s.pourInlet >= 0) a = ACT_POUR;
  else if (full && (!moving || s.tick === p.lastUse)) a = ACT_FULL;
  else if (using && !full) a = ACT_WORK;
  else if (s.unloadInlet >= 0) a = ACT_POUR;
  else if (moving) a = ACT_WALK;
  else a = ACT_IDLE;
  s.act[a]++;
  if (a === ACT_WORK) s.toolWork[p.tool]++;
  if ((s.tick + 1) % HIST_TICKS === 0) snapshot(sim);
}

/**
 * Move the shift clock on by `n` ticks with nobody at the controls (an absence,
 * away.ts): no activity is counted, and the ring gets a snapshot at every
 * HIST_TICKS boundary passed, as if those ticks had been stepped.
 */
export function passTicks(sim: Sim, n: number): void {
  const s = sim.s;
  const from = s.tick;
  s.tick += n;
  for (let k = Math.floor(from / HIST_TICKS) + 1; k * HIST_TICKS <= s.tick; k++) snapshot(sim);
  sampleProgress(sim);
}

/**
 * The progress record (state.ts, PROG_TICKS): once the shift clock is a
 * stretch past the last sample, how many are left now. Called after the clock
 * has moved on (the end of step(), a stretch of away time); nothing is sampled
 * after the bell, whose pair ends the record (endgame.ts).
 */
export function sampleProgress(sim: Sim): void {
  const s = sim.s;
  if (s.endTick >= 0) return;
  const n = s.prog.length;
  if (n > 0 && s.tick < s.prog[n - 2] + s.progEvery) return;
  pushProgress(s, s.tick, s.remaining);
}

/** Add a pair to the progress record; a full record is first thinned to every other pair, the stretch doubled. */
export function pushProgress(s: GameState, tick: number, left: number): void {
  if (s.prog.length >= PROG_CAP * 2) {
    const kept: number[] = [];
    for (let i = 0; i < s.prog.length; i += 4) kept.push(s.prog[i], s.prog[i + 1]);
    s.prog = kept;
    s.progEvery *= 2;
  }
  s.prog.push(tick, left);
}

/** Write the cumulative counters into the ring (also used to read "now"). */
export function fillCounters(sim: Sim, out: Float64Array, o: number): void {
  const s = sim.s;
  for (let k = 0; k < 5; k++) out[o + H_ACT + k] = s.act[k];
  for (let k = 0; k < 6; k++) out[o + H_TOOL + k] = s.toolWork[k];
  for (let g = 0; g < G_COUNT; g++) {
    out[o + H_REM + g] = 0;
    out[o + H_VAL + g] = 0;
  }
  for (let src = 0; src < s.removedBy.length; src++) {
    const g = groupOf(src);
    out[o + H_REM + g] += s.removedBy[src];
    out[o + H_VAL + g] += s.valueBy[src];
  }
}

function snapshot(sim: Sim): void {
  const s = sim.s;
  fillCounters(sim, s.hist, (s.histN % HIST_LEN) * H_W);
  s.histN++;
}

/** Totals over a window ending now: seconds covered, then the H_W counters. */
export interface Window {
  secs: number;
  c: Float64Array;
}

const _now = new Float64Array(H_W);

/**
 * Counter totals over (about) the last `secs` seconds, using the snapshot
 * ring. The window is shorter when the shift is younger or the ring shorter.
 */
export function recent(sim: Sim, secs: number, out: Window = { secs: 0, c: new Float64Array(H_W) }): Window {
  fillCounters(sim, _now, 0);
  return since(sim, Math.min(bucketsFor(secs), oldest(sim)), out);
}

/**
 * recent(), reaching back to no snapshot from before tick `from`. Snapshot k
 * holds the counters as the shift clock reached k * HIST_TICKS, so the window
 * starts at the oldest snapshot within `secs` taken at `from` or later; until
 * the ring holds one, it is empty (no seconds, nothing counted). With `from` 0
 * it is recent(). A read for the displays: no rule calls it. The rates on the
 * heads-up display and the Time Clock read the end of a shift this way
 * (ui/clockdata.ts, rateFrom).
 */
export function recentFrom(sim: Sim, secs: number, from: number, out: Window = { secs: 0, c: new Float64Array(H_W) }): Window {
  const back = Math.min(bucketsFor(secs), oldest(sim), sim.s.histN - 1 - Math.ceil(from / HIST_TICKS));
  if (back < 0) {
    out.secs = 0;
    out.c.fill(0);
    return out;
  }
  fillCounters(sim, _now, 0);
  return since(sim, back, out);
}

/**
 * Counter totals over the window ending now that holds about `playSecs` seconds
 * of play: ticks spent working, walking, pouring or waiting with a full pouch.
 * Standing still (reading the catalog or the map, a pause) stretches the window
 * back instead of filling it, as far as the ring reaches; it is never shorter
 * than recent(sim, playSecs). The payback estimate reads the player's own last
 * two minutes of play this way (D137).
 */
export function playWindow(sim: Sim, playSecs: number, out: Window = { secs: 0, c: new Float64Array(H_W) }): Window {
  const s = sim.s;
  fillCounters(sim, _now, 0);
  const avail = oldest(sim);
  const need = playSecs * 60;
  const newest = s.histN - 1;
  let back = Math.min(bucketsFor(playSecs), avail);
  for (; back < avail; back++) {
    const o = ring(newest - back);
    let play = 0;
    for (let k = 0; k < ACT_COUNT; k++) if (k !== ACT_IDLE) play += _now[H_ACT + k] - s.hist[o + H_ACT + k];
    if (play >= need) break;
  }
  return since(sim, back, out);
}

/** Whole snapshots a window of `secs` seconds reaches back (at least one). */
function bucketsFor(secs: number): number {
  return Math.max(1, Math.round((secs * 60) / HIST_TICKS));
}

/** How many snapshots back the oldest one the ring still holds lies. */
function oldest(sim: Sim): number {
  return Math.min(sim.s.histN, HIST_LEN) - 1; // snapshots before the newest one
}

/** Offset in the ring of snapshot number `idx`. */
function ring(idx: number): number {
  return (((idx % HIST_LEN) + HIST_LEN) % HIST_LEN) * H_W;
}

/** Totals from the snapshot `back` before the newest one up to now (`_now` filled). */
function since(sim: Sim, back: number, out: Window): Window {
  const s = sim.s;
  const newest = s.histN - 1;
  const o = ring(newest - back);
  const sinceNewest = (s.tick - newest * HIST_TICKS) / 60;
  out.secs = back * (HIST_TICKS / 60) + sinceNewest;
  for (let k = 0; k < H_W; k++) out.c[k] = _now[k] - s.hist[o + k];
  return out;
}
