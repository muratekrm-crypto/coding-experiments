// The one place sprinkles leave the donut. Every tool and every helper removes
// sprinkles by clearing bits through removeBits(), so the invariants hold by
// construction: the counter never rises, removed + remaining is always
// 31,415,926, nothing is removed in an uncertified zone, and the last sprinkle
// is protected until it is the only one left.

import { ZONES } from '../content/zones.ts';
import { GU_SHIFT, TILE_SHIFT, TU, TU_SHIFT, tileOfCell } from './geom.ts';
import { popcount16 } from './hash.ts';
import { markDirty, pushFx, type Sim } from './state.ts';

/** Recompute the per-zone sprinkle values from the derived stats. */
export function refreshValues(sim: Sim): void {
  const d = sim.d;
  const raise = Math.round(d.raiseMult * 1000);
  const premium = Math.round(d.handPremium * 1000);
  for (let z = 1; z <= ZONES.length; z++) {
    const base = ZONES[z - 1].valueMc;
    const v = Math.floor((base * raise) / 1000);
    sim.valTool[z] = v;
    sim.valHand[z] = Math.floor((v * premium) / 1000);
  }
}

/** Can anything be removed from this cell right now? (certification and protection) */
export function canWorkCell(sim: Sim, cell: number): boolean {
  return sim.s.zoneCert[sim.world.tileZone[tileOfCell(cell)]] === 1;
}

/**
 * Clear the given slot bits of a cell. Returns how many sprinkles were actually
 * removed (0 when the zone is not certified, the bits were already gone, or the
 * only bit asked for is the protected last sprinkle).
 */
export function removeBits(sim: Sim, cell: number, bits: number, src: number): number {
  const s = sim.s;
  const w = sim.world;
  let m = s.rem[cell] & bits;
  if (m === 0) return 0;
  if (cell === w.lastCell) {
    m &= ~(1 << w.lastSlot);
    if (m === 0) return 0;
  }
  const tile = tileOfCell(cell);
  const zone = w.tileZone[tile];
  if (s.zoneCert[zone] === 0) return 0;
  s.rem[cell] &= ~m;
  const n = popcount16(m);
  s.tileRem[tile] -= n;
  s.zoneRem[zone] -= n;
  s.remaining -= n;
  s.removedBy[src] += n;
  markDirty(sim, tile);
  return n;
}

/** As removeBits, and also leaves a particle hint for the renderer. */
export function removeBitsFx(sim: Sim, cell: number, bits: number, src: number): number {
  const before = sim.s.rem[cell];
  const n = removeBits(sim, cell, bits, src);
  if (n > 0) pushFx(sim, cell, before & ~sim.s.rem[cell], src);
  return n;
}

/**
 * The last sprinkle: removable only by a hand pluck, and only when it is the
 * only one left on the donut.
 */
export function removeLastSprinkle(sim: Sim, src: number): boolean {
  const s = sim.s;
  const w = sim.world;
  if (s.lastAlive === 0 || s.remaining !== 1) return false;
  s.rem[w.lastCell] &= ~(1 << w.lastSlot);
  s.lastAlive = 0;
  s.remaining = 0;
  s.removedBy[src] += 1;
  markDirty(sim, tileOfCell(w.lastCell));
  return true;
}

/** Money arrives. All payments go through here. */
export function pay(sim: Sim, mc: number): void {
  if (mc <= 0) return;
  const s = sim.s;
  s.money += mc;
  s.earned += mc;
}

/** First cell index of a tile (its top-left corner in grid terms). */
export function tileOriginCell(tile: number): number {
  const ti = tile & (TU - 1);
  const tj = tile >>> TU_SHIFT;
  return ((tj << TILE_SHIFT) << GU_SHIFT) | (ti << TILE_SHIFT);
}
