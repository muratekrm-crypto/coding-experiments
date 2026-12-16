// The one place sprinkles leave the donut. Every tool and every helper removes
// sprinkles by clearing bits through removeBits(), so the invariants hold by
// construction: the counter never rises, removed + remaining is always
// 31,415,926, nothing is removed in an uncertified zone, and the last sprinkle
// is protected until it is the only one left.
//
// Clean Sweep lives here too: when a tile that is being worked drops to its
// sweep threshold (3% of its starting count), the stragglers jump to the
// collector, are paid for at once, and the tile is finished.

import { ZONE_STARS } from '../content/perks.ts';
import { ZONES } from '../content/zones.ts';
import { GU_SHIFT, TILE_SHIFT, TILES, TU, TU_SHIFT, TV, tileOfCell } from './geom.ts';
import { popcount16 } from './hash.ts';
import { noteColours } from './colours.ts';
import { maybeLight } from './fuse.ts';
import { checkUncover } from './uncover.ts';
import { addStars } from './stars.ts';
import { isPlayerSource, markDirty, pushFx, type Sim } from './state.ts';

/** Recompute the per-zone sprinkle values from the derived stats. */
export function refreshValues(sim: Sim): void {
  const d = sim.d;
  const raise = Math.round(d.raiseMult * d.seniorityMult * 1000);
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
 * only bit asked for is the protected last sprinkle). May finish the tile by
 * Clean Sweep, which is credited to the same source and paid at once.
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
  noteColours(sim, cell, m, zone, src);
  maybeLight(sim, cell, m, src);
  if (w.tileFinds[tile] !== 0) checkUncover(sim, tile, src);
  if (s.tileDone[tile] === 0 && s.tileRem[tile] <= sim.sweepAt[tile]) sweepTile(sim, tile, src);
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
 * Clean Sweep: finish a tile. The stragglers are removed, credited to whoever
 * set it off and paid at once (no pouch space), the tile bonus is paid, and when
 * this was the zone's last tile the zone is finished too.
 */
export function sweepTile(sim: Sim, tile: number, src: number): void {
  const s = sim.s;
  const w = sim.world;
  if (s.tileDone[tile] !== 0) return;
  s.tileDone[tile] = 1;
  s.tilesDone++;
  if (isPlayerSource(src)) s.tilesMine++;
  const zone = w.tileZone[tile];
  let n = 0;
  const c0 = tileOriginCell(tile);
  for (let row = 0; row < 8; row++) {
    const base = c0 + (row << GU_SHIFT);
    for (let k = 0; k < 8; k++) {
      const cell = base + k;
      let m = s.rem[cell];
      if (m === 0) continue;
      if (cell === w.lastCell) m &= ~(1 << w.lastSlot);
      if (m === 0) continue;
      s.rem[cell] &= ~m;
      n += popcount16(m);
      pushFx(sim, cell, m, src);
      noteColours(sim, cell, m, zone, src);
      maybeLight(sim, cell, m, src);
    }
  }
  if (n > 0) {
    s.tileRem[tile] -= n;
    s.zoneRem[zone] -= n;
    s.remaining -= n;
    s.removedBy[src] += n;
  }
  markDirty(sim, tile);
  if (w.tileFinds[tile] !== 0) checkUncover(sim, tile, src);
  const value = sim.valTool[zone] * n;
  const bonus = Math.floor(sim.d.tileBonus * w.tileStart[tile] * sim.valTool[zone]);
  s.valueBy[src] += value + bonus;
  pay(sim, value + bonus);
  sim.ev.push({ t: 'tileDone', tile, src, n, bonus });
  if (s.zoneRem[zone] === 0) {
    const zb = Math.floor(sim.d.zoneBonus * w.zoneStart[zone] * sim.valTool[zone]);
    s.valueBy[src] += zb;
    pay(sim, zb);
    sim.ev.push({ t: 'zoneDone', zone, bonus: zb });
    addStars(sim, 'zone', ZONE_STARS);
  }
  if (sim.d.sweepSpread > 0) spreadSweep(sim, tile, src);
}

// The spreading sweep (a perk): tiles waiting to be swept, and whether a sweep is already spreading.
const _spread = new Int32Array(TILES);
const _queued = new Uint8Array(TILES);
let _spreadN = 0;
let _spreading = false;

/** Would the spreading sweep take this tile now (unfinished, certified, little enough left)? */
function spreadTakes(sim: Sim, t: number): boolean {
  const s = sim.s;
  return s.tileDone[t] === 0 && s.zoneCert[sim.world.tileZone[t]] === 1 && s.tileRem[t] <= Math.floor(sim.d.sweepSpread * sim.world.tileStart[t]);
}

/**
 * When Clean Sweep finishes a tile, each tile beside it (eight neighbours)
 * with the perk's share or less left is swept too, credited to the same
 * source, and so on outward. A stack, not recursion, so a large clean area
 * cannot run out of call depth.
 */
function spreadSweep(sim: Sim, tile: number, src: number): void {
  const ti = tile & (TU - 1);
  const tj = tile >>> TU_SHIFT;
  for (let dj = -1; dj <= 1; dj++) {
    const j = tj + dj;
    if (j < 0 || j >= TV) continue;
    for (let di = -1; di <= 1; di++) {
      if (di === 0 && dj === 0) continue;
      const t = (j << TU_SHIFT) | ((ti + di) & (TU - 1));
      if (_queued[t] === 0 && spreadTakes(sim, t)) {
        _queued[t] = 1;
        _spread[_spreadN++] = t;
      }
    }
  }
  if (_spreading) return;
  _spreading = true;
  while (_spreadN > 0) {
    const t = _spread[--_spreadN];
    _queued[t] = 0;
    if (spreadTakes(sim, t)) sweepTile(sim, t, src);
  }
  _spreading = false;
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

/**
 * Money arrives. All payments go through here. While a certificate issued on
 * credit is being paid off, half of each payment goes to the debt. Once the
 * catalog is bought out, what the player keeps is spare and goes into the
 * Staff Party Fund (party.ts).
 */
export function pay(sim: Sim, mc: number): void {
  if (mc <= 0) return;
  const s = sim.s;
  let cut = 0;
  if (s.debt > 0) {
    cut = Math.min(s.debt, Math.floor(mc / 2));
    s.debt -= cut;
  }
  if (s.fundAt >= 0) s.fund += mc - cut;
  else s.money += mc - cut;
  s.earned += mc;
}

/** First cell index of a tile (its top-left corner in grid terms). */
export function tileOriginCell(tile: number): number {
  const ti = tile & (TU - 1);
  const tj = tile >>> TU_SHIFT;
  return ((tj << TILE_SHIFT) << GU_SHIFT) | (ti << TILE_SHIFT);
}
