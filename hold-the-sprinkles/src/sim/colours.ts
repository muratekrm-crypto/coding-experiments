// The colours left in each zone, counted exactly. A colour ticket names a zone
// and one colour of its topping, and the brief asks that a ticket only ever ask
// for something that exists, and that one whose target has since run out be
// replaced (docs/SPEC.md, "Order tickets"). A sprinkle's colour comes from a
// hash of its cell and slot (geom.ts), so a zone is counted sprinkle by
// sprinkle, and every removal after that keeps the count exact: removal.ts
// calls noteColours with the bits it took. The count is worked out from the
// mask and never saved; read at any time it is exact, so a loaded game decides
// as the uninterrupted one would.
//
// Counting a whole late zone takes up to a tenth of a second, and a ticket asks
// in the middle of play: so the zones are counted ahead, a few tiles a tick
// (countAhead), in about a minute. A question that comes sooner has the rest of
// its zone counted there and then.
//
// The same pass counts the player's own removal of the colours the tickets on
// the rail ask for (the zone and colour printed on each, which may not be its
// row's: tickets.ts). This file removes nothing, so removal.ts can call it
// without an import cycle.

import { TICKETS } from '../content/tickets.ts';
import { TOPPINGS } from '../content/toppings.ts';
import { ZONES } from '../content/zones.ts';
import { GU_SHIFT, TILE_SHIFT, TU, TU_SHIFT, slotHash, slotRoll, tileOfCell, variantOfRoll } from './geom.ts';
import { isPlayerSource, type Sim } from './state.ts';

/** Colours (variants) of each zone's topping, by zone (index 1..10). */
const VARIANTS: readonly number[] = [0, ...ZONES.map((z) => TOPPINGS[z.topping].variants.length)];

/** The colour a ticket's row asks for, as an index into its zone's variants (-1 for other kinds). */
export const TICKET_VARIANT: readonly number[] = TICKETS.map((t) =>
  t.kind === 'colour' && t.zone !== undefined ? TOPPINGS[ZONES[t.zone - 1].topping].variants.findIndex((v) => v.key === t.variant) : -1,
);

/** How many sprinkles of each colour zone `z` still holds (what is not counted yet is counted now). */
export function zoneColours(sim: Sim, z: number): Float64Array {
  countOn(sim, z, Infinity);
  return sim.colours[z]!;
}

/** Tiles with sprinkles on them counted ahead a tick (some 8,000 sprinkles, a tenth of a millisecond), and how many empty ones it passes over. */
const AHEAD = 16;
const AHEAD_EMPTY = 1024;

/** One tick's share of the counting ahead: the zones in turn, until every one is counted. */
export function countAhead(sim: Sim): void {
  let left = AHEAD;
  while (left > 0 && sim.colourZone <= ZONES.length) {
    const z = sim.colourZone;
    left -= countOn(sim, z, left);
    if (sim.colourTo[z] < sim.world.zoneTileCount[z]) return;
    sim.colourZone++;
  }
}

/**
 * Count on in zone z from the mask, by colour: up to `want` more of its tiles
 * that hold sprinkles, in the order of tilesByZone. The protected last sprinkle
 * is not counted. Returns how many tiles it counted.
 */
function countOn(sim: Sim, z: number, want: number): number {
  const w = sim.world;
  const s = sim.s;
  const n = VARIANTS[z];
  const out = (sim.colours[z] ??= new Float64Array(n));
  const start = w.zoneTileOffset[z];
  const end = start + w.zoneTileCount[z];
  let i = start + sim.colourTo[z];
  let counted = 0;
  const pass = want === Infinity ? end : Math.min(end, i + AHEAD_EMPTY);
  for (; i < pass && counted < want; i++) {
    const tile = w.tilesByZone[i];
    sim.colourIn[tile] = 1;
    if (s.tileRem[tile] === 0) continue;
    counted++;
    const c0 = (((tile >>> TU_SHIFT) << TILE_SHIFT) << GU_SHIFT) | ((tile & (TU - 1)) << TILE_SHIFT);
    for (let q = 0; q < 64; q++) {
      const cell = c0 + ((q >> 3) << GU_SHIFT) + (q & 7);
      let m = s.rem[cell];
      if (cell === w.lastCell) m &= ~(1 << w.lastSlot);
      while (m !== 0) {
        const b = 31 - Math.clz32(m & -m);
        m &= m - 1;
        out[variantOfRoll(slotRoll(slotHash(cell, b)), n)]++;
      }
    }
  }
  sim.colourTo[z] = i - start;
  return counted;
}

/** Work out which colours of which zones the tickets on the rail are counting. */
function watchColours(sim: Sim): void {
  sim.colourWatch.fill(0);
  for (const t of sim.s.rail) if (TICKETS[t.k].kind === 'colour') sim.colourWatch[t.zone] |= 1 << t.variant;
  sim.watchStale = false;
}

const _mine = new Float64Array(16);

/**
 * The slot bits `m` have just left `cell` in `zone`, taken by `src`: keep the
 * zone's colour count exact, and count the player's removal of a colour a
 * ticket on the rail asks for.
 */
export function noteColours(sim: Sim, cell: number, m: number, zone: number, src: number): void {
  if (sim.watchStale) watchColours(sim);
  // (a tile not counted yet is counted from the mask later, without these)
  const left = sim.colourIn[tileOfCell(cell)] !== 0 ? sim.colours[zone] : null;
  const watch = isPlayerSource(src) ? sim.colourWatch[zone] : 0;
  if (left === null && watch === 0) return;
  const n = VARIANTS[zone];
  let any = false;
  while (m !== 0) {
    const b = 31 - Math.clz32(m & -m);
    m &= m - 1;
    const v = variantOfRoll(slotRoll(slotHash(cell, b)), n);
    if (left !== null) left[v]--;
    if (((watch >>> v) & 1) !== 0) {
      _mine[v]++;
      any = true;
    }
  }
  if (!any) return;
  for (const t of sim.s.rail) if (TICKETS[t.k].kind === 'colour' && t.zone === zone) t.got += _mine[t.variant];
  _mine.fill(0);
}
