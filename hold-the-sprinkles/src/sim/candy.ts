// Popping candy, part two: a lit chain pops, ring by ring (fuse.ts plans it).
// Each piece it reaches goes with every sprinkle in the square of cells
// around it, paid at once (no pouch) and credited to whoever lit the fuse.
// When the last piece has popped the chain is announced with its size.

import { WORLD_GEN } from '../content/zones.ts';
import { GU_MASK, GU_SHIFT, GV, tileOfCell } from './geom.ts';
import { quietFuses } from './fuse.ts';
import { pay, removeBitsFx, sweepTile } from './removal.ts';
import { SRC_TWEEZERS, type Chain, type Sim } from './state.ts';
import { noteChain } from './tickets.ts';

/** Pop every piece whose ring is due this tick. A chain's own blasts light nothing. */
export function updateChains(sim: Sim): void {
  const s = sim.s;
  if (s.pops.length === 0) return;
  // the planned cells (fuse.ts) follow the list while they are in step with it
  const planned = sim.popCells.pops === s.pops && sim.popCells.cells.size === s.pops.length ? sim.popCells.cells : null;
  quietFuses(true);
  try {
    let keep = 0;
    for (let i = 0; i < s.pops.length; i++) {
      const p = s.pops[i];
      if (p.at > s.tick) {
        s.pops[keep++] = p;
        continue;
      }
      planned?.delete(p.cell);
      popCell(sim, p.cell, p.chain);
    }
    s.pops.length = keep;
  } finally {
    quietFuses(false);
  }
}

function chainById(sim: Sim, id: number): Chain | undefined {
  for (const c of sim.s.chains) if (c.id === id) return c;
  return undefined;
}

const _tiles: number[] = [];

function popCell(sim: Sim, cell: number, id: number): void {
  const s = sim.s;
  const w = sim.world;
  const ch = chainById(sim, id);
  if (!ch) return;
  const b = WORLD_GEN.candyBlastCells;
  const ci = cell & GU_MASK;
  const cj = cell >>> GU_SHIFT;
  const hand = ch.src === SRC_TWEEZERS && sim.d.handChains >= 1;
  let n = 0;
  let mc = 0;
  _tiles.length = 0;
  for (let dj = -b; dj <= b; dj++) {
    const j = cj + dj;
    if (j < 0 || j >= GV) continue;
    for (let di = -b; di <= b; di++) {
      const c2 = (j << GU_SHIFT) | ((ci + di) & GU_MASK);
      const t = tileOfCell(c2);
      if (_tiles.indexOf(t) < 0) _tiles.push(t);
      const k = removeBitsFx(sim, c2, 0xffff, ch.src);
      if (k === 0) continue;
      const z = w.tileZone[t];
      n += k;
      mc += (hand ? sim.valHand[z] : sim.valTool[z]) * k;
    }
  }
  if (mc > 0) {
    s.valueBy[ch.src] += mc;
    pay(sim, mc);
  }
  // the chain-sweep perk: a tile the blast touched with little enough left is finished
  const share = sim.d.chainSweep;
  if (share > 0) {
    for (const t of _tiles) {
      if (s.tileDone[t] === 0 && s.zoneCert[w.tileZone[t]] === 1 && s.tileRem[t] <= Math.floor(share * w.tileStart[t])) sweepTile(sim, t, ch.src);
    }
  }
  ch.pieces++;
  ch.removed += n;
  ch.mc += mc;
  ch.left--;
  sim.ev.push({ t: 'pop', cell, chain: id, n });
  if (ch.left <= 0) {
    sim.ev.push({ t: 'chain', chain: id, src: ch.src, pieces: ch.pieces, removed: ch.removed, mc: ch.mc });
    if (ch.pieces > s.bigChain) s.bigChain = ch.pieces;
    s.chains.splice(s.chains.indexOf(ch), 1);
    noteChain(sim, ch.id, ch.src, ch.pieces);
  }
}
