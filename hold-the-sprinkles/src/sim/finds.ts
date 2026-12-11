// Finds, part two: seeing them and picking them up (docs/SPEC.md, "Finds").
// An uncovered find (uncover.ts) lies on the glaze with a small glint: once
// the player comes within the glint range it is marked on the map. Picking one
// up (a command, within reach) pays its stars, folds its small permanent bonus
// into the derived stats (catalog.ts), and for a few finds pays dollars worth
// some seconds of the income of the last ten minutes, like an order tip. The
// Hair is never marked, and only a fully upgraded dowsing fork (fork.ts) finds
// it: without one it cannot be picked up even by a player standing on it.

import { amendReview } from './endgame.ts';
import { FINDS, FIND_TUNING } from '../content/finds.ts';
import { FORK_TUNING } from '../content/tools.ts';
import { refreshDerived } from './catalog.ts';
import { DU, GU_MASK, GU_SHIFT, ROW_V, surfDist } from './geom.ts';
import { recent, type Window } from './history.ts';
import { pay } from './removal.ts';
import { addStars } from './stars.ts';
import { FIND_OUT, FIND_TAKEN, G_COUNT, H_VAL, H_W, MARK_NONE, MARK_SEEN, type RefuseReason, type Sim } from './state.ts';
import { travelling } from './travel.ts';

/** Where find `k` lies: the centre of its cell, in (u, v). */
export function findU(sim: Sim, k: number): number {
  return ((sim.world.finds[k].cell & GU_MASK) + 0.5) * DU;
}

export function findV(sim: Sim, k: number): number {
  return ROW_V[sim.world.finds[k].cell >>> GU_SHIFT];
}

/** Metres along the surface from the player to find `k`. */
export function findDist(sim: Sim, k: number): number {
  const p = sim.s.p;
  return surfDist(p.u, p.v, findU(sim, k), findV(sim, k));
}

/** Is the fork fully upgraded (the needle, the readout and the top range)? Only then is the Hair felt or picked up. */
export function forkFull(sim: Sim): boolean {
  const d = sim.d;
  return d.forkNeedle >= 1 && d.forkReadout >= 1 && d.forkRange >= FORK_TUNING.hairRange;
}

/** Mark the uncovered finds the player has come within glint range of. Called every tick. */
export function updateFinds(sim: Sim): void {
  const s = sim.s;
  const n = sim.world.finds.length;
  for (let k = 0; k < n; k++) {
    if (s.finds[k] !== FIND_OUT || s.findMark[k] !== MARK_NONE || FINDS[k].hair) continue;
    if (findDist(sim, k) > sim.d.glintRange) continue;
    s.findMark[k] = MARK_SEEN;
    sim.ev.push({ t: 'findMarked', find: k, why: 'seen' });
  }
}

/** The nearest uncovered find within reach, or -1 (what the interact prompt offers). */
export function findInReach(sim: Sim): number {
  const s = sim.s;
  let best = -1;
  let bestD: number = FIND_TUNING.reach;
  for (let k = 0; k < sim.world.finds.length; k++) {
    if (s.finds[k] !== FIND_OUT || (FINDS[k].hair && !forkFull(sim))) continue;
    const d = findDist(sim, k);
    if (d <= bestD) {
      best = k;
      bestD = d;
    }
  }
  return best;
}

/** Why find `k` cannot be picked up now, or null if it can. */
export function findRefusal(sim: Sim, k: number): RefuseReason | null {
  if (!Number.isInteger(k) || k < 0 || k >= sim.world.finds.length) return 'unknown';
  if (travelling(sim)) return 'travelling';
  const st = sim.s.finds[k];
  if (st === FIND_TAKEN) return 'taken';
  if (FINDS[k].hair && !forkFull(sim)) return 'locked';
  if (st !== FIND_OUT) return 'buried';
  if (findDist(sim, k) > FIND_TUNING.reach) return 'tooFar';
  return null;
}

const _w: Window = { secs: 0, c: new Float64Array(H_W) };

/**
 * Income per second (mc) averaged over about the last `secs` seconds: every
 * sprinkle's value, whoever removed it. A shift younger than that counts the
 * time before it began as earning nothing, so a tip printed in the first
 * minutes is worth what the brief says, seconds of income "averaged over the
 * ten minutes before it prints", not seconds of the first few plucks.
 */
export function recentIncome(sim: Sim, secs: number): number {
  const w = recent(sim, secs, _w);
  if (w.secs <= 0) return 0;
  let v = 0;
  for (let g = 0; g < G_COUNT; g++) v += w.c[H_VAL + g];
  return v / Math.max(w.secs, secs);
}

/** Pick up find `k`. Returns false (with a 'refused' event) when it cannot be. */
export function takeFind(sim: Sim, k: number): boolean {
  const why = findRefusal(sim, k);
  if (why !== null) {
    sim.ev.push({ t: 'refused', why });
    return false;
  }
  const s = sim.s;
  const def = FINDS[k];
  s.finds[k] = FIND_TAKEN;
  s.findAt[k] = s.tick;
  s.forkDry = 0;
  addStars(sim, 'find', def.stars);
  refreshDerived(sim);
  let mc = 0;
  if (def.cashSecs !== undefined) {
    mc = Math.floor(def.cashSecs * recentIncome(sim, 600));
    if (mc > 0) {
      pay(sim, mc);
      s.tipsMc += mc;
    }
  }
  sim.ev.push({ t: 'find', find: k, stars: def.stars, mc });
  amendReview(sim, k);
  return true;
}
