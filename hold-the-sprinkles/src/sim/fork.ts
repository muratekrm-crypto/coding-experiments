// The dowsing fork (docs/SPEC.md, "Finds"): hold it to feel for the nearest
// find not yet picked up or marked, in a certified zone, within its range.
// It ticks faster the nearer it is (sim.fork.heat); its upgrades add a
// direction (the needle) and a distance (the readout). Within the pin range it
// pins the find: a marker on the map. Held for long with nothing in range, its
// range quietly widens until it next pins one or a find is picked up. The Hair
// is felt only by the fully upgraded fork and is never pinned. While it is
// held the hand tools are put away; the Glazier drives on.

import { FINDS } from '../content/finds.ts';
import { FORK_TUNING } from '../content/tools.ts';
import { datan2, wrapPi } from './dmath.ts';
import { R_TUBE, ringAt } from './geom.ts';
import { findU, findV, forkFull } from './finds.ts';
import { BTN_FORK, FIND_TAKEN, MARK_NONE, MARK_PINNED, type InputFrame, type Sim } from './state.ts';

/** How far the fork feels right now: its range stat, quietly widened by fruitless use. */
export function forkRange(sim: Sim): number {
  const every = FORK_TUNING.widenEvery * 60;
  const widen = Math.min(FORK_TUNING.widenMax, 1 + FORK_TUNING.widenStep * Math.floor(sim.s.forkDry / every));
  return sim.d.forkRange * widen;
}

/** Could the fork feel find `k` (wherever it is)? Not taken, not marked, certified, the Hair only when full. */
export function forkFeels(sim: Sim, k: number): boolean {
  const s = sim.s;
  if (s.finds[k] === FIND_TAKEN || s.findMark[k] !== MARK_NONE) return false;
  if (s.zoneCert[sim.world.finds[k].zone] !== 1) return false;
  return !FINDS[k].hair || forkFull(sim);
}

function quiet(sim: Sim): void {
  const f = sim.fork;
  f.out = false;
  f.target = -1;
  f.dist = 0;
  f.heat = 0;
  f.bearing = 0;
  f.range = forkRange(sim);
}

/** Is the fork held this tick? (Then the hand tools are put away; step.ts.) */
export function forkHeld(sim: Sim, inp: InputFrame): boolean {
  return sim.d.forkUnlocked >= 1 && (inp.buttons & BTN_FORK) !== 0;
}

/**
 * What the fork feels this tick, from where the player now stands and faces
 * (called after the player has moved). Pins a find within the pin range; held
 * with nothing in range, counts towards widening.
 */
export function updateFork(sim: Sim, held: boolean): void {
  quiet(sim);
  if (!held) return;
  const s = sim.s;
  const f = sim.fork;
  const p = s.p;
  f.out = true;
  const range = f.range;
  let best = -1;
  let bestD = range;
  let bu = 0;
  let bv = 0;
  for (let k = 0; k < sim.world.finds.length; k++) {
    if (!forkFeels(sim, k)) continue;
    const u = findU(sim, k);
    const v = findV(sim, k);
    const dx = ringAt(0.5 * (p.v + v)) * wrapPi(u - p.u);
    const dy = R_TUBE * (v - p.v);
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d <= bestD) {
      best = k;
      bestD = d;
      bu = u;
      bv = v;
    }
  }
  if (best < 0) {
    s.forkDry++;
    return;
  }
  f.target = best;
  f.dist = bestD;
  f.heat = range > 0 ? 1 - bestD / range : 0;
  f.u = bu;
  f.v = bv;
  // (east, south) as in player.ts: facing is (cos yaw, sin yaw) and right is
  // (sin yaw, -cos yaw), so a direction at yaw + a lies to the left for a > 0
  const dx = ringAt(0.5 * (p.v + bv)) * wrapPi(bu - p.u);
  const dy = R_TUBE * (bv - p.v);
  f.bearing = wrapPi(p.yaw - datan2(dy, dx));
  if (bestD <= FORK_TUNING.pinRange && !FINDS[best].hair) {
    s.findMark[best] = MARK_PINNED;
    s.forkDry = 0;
    sim.ev.push({ t: 'findMarked', find: best, why: 'pinned' });
  }
}
