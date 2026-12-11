// Popping candy, part one: lighting a fuse. From zone 3 on, seeded veins of
// popping candy run through the toppings (worldgen.ts). A candy cell's piece
// is one of the 31,415,926 like any other sprinkle (the cell's lowest starting
// slot); only its look and its fuse differ.
//
// When the player's tools remove a piece, by any means (a Clean Sweep they set
// off included), its fuse is lit and the chain is planned at once: every piece
// still in place along the same vein, ring by ring outward from the one that
// was lit, about 40 ms a ring. The crew remove pieces quietly (suction posts
// light them with a perk), so a chain is always someone's own work. A chain
// follows its own vein: a blast that takes a piece of another vein does not
// light it, and a perk lets chains jump short gaps. What a chain will reach is
// fixed when it is lit; candy.ts pops it ring by ring. This file removes
// nothing, so removal.ts can light fuses without an import cycle.

import { CANDY } from '../content/zones.ts';
import { GU_MASK, GU_SHIFT, GV, tileOfCell } from './geom.ts';
import { SRC_POSTS, isPlayerSource, type Sim } from './state.ts';
import { candySlot, isCandyCell } from './worldgen.ts';

/** While above zero, removals light nothing (a chain's own blasts). */
let _quiet = 0;

export function quietFuses(on: boolean): void {
  _quiet += on ? 1 : -1;
}

/** Does a removal by this source light a piece's fuse? The player's tools do; posts with the perk. */
export function setsOff(sim: Sim, src: number): boolean {
  return isPlayerSource(src) || (src === SRC_POSTS && sim.d.postCandy >= 1);
}

/** Is this cell's candy piece still in place? */
export function pieceInPlace(sim: Sim, cell: number): boolean {
  return ((sim.s.rem[cell] >> candySlot(sim.world, cell)) & 1) === 1;
}

const _ring: number[] = [];

/** The cells planned to pop (sim.popCells), worked out afresh from `s.pops` when out of step with it. */
export function plannedCells(sim: Sim): Set<number> {
  const pc = sim.popCells;
  const pops = sim.s.pops;
  if (pc.pops !== pops || pc.cells.size !== pops.length) {
    pc.pops = pops;
    pc.cells.clear();
    for (const p of pops) pc.cells.add(p.cell);
  }
  return pc.cells;
}

/**
 * `bits` were just removed from `cell` by `src`: if they took the cell's candy
 * piece, count it gone, and if the source lights fuses, plan the chain.
 */
export function maybeLight(sim: Sim, cell: number, bits: number, src: number): void {
  if (!isCandyCell(sim.world, cell)) return;
  if (((bits >> candySlot(sim.world, cell)) & 1) === 0) return;
  sim.candyGone++; // a piece went, however it went (tickets.ts reads this)
  if (_quiet > 0 || !setsOff(sim, src)) return;
  lightFuse(sim, cell, src);
}

/**
 * Plan a chain from `cell`, whose piece has just gone: a breadth-first walk
 * over the vein's cells whose pieces are still in place, in certified zones,
 * neighbours within 1 + the jump perk's gap of each other. A cell already on
 * a burning chain is not planned again (that chain will get there).
 */
export function lightFuse(sim: Sim, cell: number, src: number): void {
  const s = sim.s;
  const w = sim.world;
  const planned = plannedCells(sim);
  if (planned.has(cell)) return;
  const reach = 1 + Math.max(0, Math.round(sim.d.candyGap));
  const seen = new Set<number>([cell]);
  let ring: number[] = [cell];
  const id = s.chainSeq++;
  const start = s.tick;
  let k = 0;
  let pieces = 0;
  while (ring.length > 0) {
    const at = start + Math.round(k * CANDY.ringTicks);
    for (const c of ring) {
      s.pops.push({ at, cell: c, chain: id });
      planned.add(c);
      pieces++;
    }
    _ring.length = 0;
    for (const c of ring) {
      const ci = c & GU_MASK;
      const cj = c >>> GU_SHIFT;
      for (let dj = -reach; dj <= reach; dj++) {
        const j = cj + dj;
        if (j < 0 || j >= GV) continue;
        for (let di = -reach; di <= reach; di++) {
          const n = (j << GU_SHIFT) | ((ci + di) & GU_MASK);
          if (seen.has(n) || !isCandyCell(w, n)) continue;
          seen.add(n);
          if (planned.has(n) || !pieceInPlace(sim, n)) continue;
          if (s.zoneCert[w.tileZone[tileOfCell(n)]] !== 1) continue;
          _ring.push(n);
        }
      }
    }
    ring = _ring.slice();
    k++;
  }
  s.chains.push({ id, src, left: pieces, pieces: 0, removed: 0, mc: 0 });
  sim.chainLook.lowerAt = -1; // the pieces now burning no longer count toward a chain to come (tickets.ts)
  sim.ev.push({ t: 'fuse', chain: id, cell, src, pieces });
}
