// What the player has been doing, for the Time Clock: every tick is put in one
// activity (working, walking, pouring, waiting with a full pouch, idle), and
// every HIST_TICKS the cumulative counters are written to a ring of snapshots.
// Rates over any of the last ten minutes are differences of two snapshots.

import { TOOL_RIDE } from '../content/tools.ts';
import {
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
  WORK_GRACE,
  groupOf,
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
  const s = sim.s;
  fillCounters(sim, _now, 0);
  const buckets = Math.max(1, Math.round((secs * 60) / HIST_TICKS));
  const avail = Math.min(s.histN, HIST_LEN) - 1; // snapshots before the newest one
  const back = Math.min(buckets, avail);
  // newest snapshot index and the one `back` snapshots before it
  const newest = s.histN - 1;
  const idx = newest - back;
  const o = (((idx % HIST_LEN) + HIST_LEN) % HIST_LEN) * H_W;
  const sinceNewest = (s.tick - newest * HIST_TICKS) / 60;
  out.secs = back * (HIST_TICKS / 60) + sinceNewest;
  for (let k = 0; k < H_W; k++) out.c[k] = _now[k] - s.hist[o + k];
  return out;
}
