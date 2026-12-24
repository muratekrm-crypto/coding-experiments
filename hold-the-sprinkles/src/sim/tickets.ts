// Order tickets (docs/SPEC.md, "Order tickets" and "Onboarding"; D132, D162).
// A fixed deck (content/tickets.ts) is dealt by progress, from the top: a
// ticket is offered once the counter has passed its `at`, a slot on the rail
// is free, and what it asks for exists in a certified zone; a ticket whose
// `at` has not come holds back every ticket behind it. One slot early, up to
// three later (one more with a perk). The reward is printed on the ticket:
// its stars, and a tip of `tipSecs` seconds of the income of the ten minutes
// before it printed, fixed then. A ticket never expires; one whose target has
// since run out is replaced at no cost and goes back next in line; a ticket
// can be swapped once a minute and goes to the bottom of the deck, so it comes
// round again only after the rest of the deck (D162). The first four are the
// tutorial: dealt one at a time, in order, and never swapped. Tickets gate
// nothing.
//
// What a ticket asks for is printed on it as it is dealt (D202): what its row
// asks, while that is there in a certified zone; a ticket waits while it could
// still come (a zone not yet certified). Once it is gone for good (the colour
// short in its zone, too little of anything left on the whole donut), the
// ticket is printed for something of the same kind that there is: a colour
// order for the oldest certified zone that has as many of one colour (that
// colour), waiting while only a zone not yet certified has, or else half the
// most of one colour there is in a certified zone; the counting kinds
// for half of what is left, a chain order for half the biggest chain. Its
// reward is then the plain one star (a party's stars are for its zone while it
// is new). So a swapped ticket, or one that ran out, can always be dealt
// again, and every ticket can be filled; a ticket is gone only when nothing of
// its kind is left on the donut at all. Not even then if it wants a find: with
// every find on the shelf before it printed, it is filled as it prints (D532).
//
// A ticket counts the player's own work only. Most kinds read a counter that
// only grows (plucks, pours, purchases, tiles the player's tools finished, a
// tool's removal, finds picked up), measured from its value at print. A colour
// ticket counts its colour as the player removes it (colours.ts), and a chain
// ticket keeps the largest chain the player set off since it printed.
//
// Filling is checked every tick (a ticket is spiked the moment it is done);
// running out and dealing once a second, from tick 0, so the first tutorial
// ticket prints as the shift opens.
//
// With one sprinkle left all of it stops, until the bell. At the bell the
// tickets that want sprinkles come down as gone (railAtBell); an order for a
// find stays, or is still dealt, for as long as there are finds to pick up on
// the clean donut (D532).

import { CATALOG, catalogIndex, levelCount } from '../content/catalog.ts';
import { FINDS } from '../content/finds.ts';
import { PERKS } from '../content/perks.ts';
import { STAT_DEFAULTS } from '../content/stats.ts';
import { AFTER_BELL_SECS, PLAIN_STARS, READ_SECS, RETURN_LAST, RETURN_STEP, TICKETS, TICKET_SLOTS, TICKET_SWAP_SECS } from '../content/tickets.ts';
import { TOOLS } from '../content/tools.ts';
import { ZONES } from '../content/zones.ts';
import { TICKET_VARIANT, zoneColours } from './colours.ts';
import { forkFull, recentIncome } from './finds.ts';
import { pieceInPlace, plannedCells } from './fuse.ts';
import { rushMult, serveRush } from './moments.ts';
import { TAU } from './dmath.ts';
import { DU, GU, GU_MASK, GU_SHIFT, GV, R_MAJOR, R_TUBE, ROW_V, TOTAL_SPRINKLES, surfDist, tileOfCell } from './geom.ts';
import { pay } from './removal.ts';
import { addStars } from './stars.ts';
import { FIND_TAKEN, TICKET_DONE, TICKET_GONE, TICKET_OPEN, isPlayerSource, type GameState, type RailTicket, type RefuseReason, type Sim } from './state.ts';
import { isCandyCell, type World } from './worldgen.ts';

/** Per ticket: the source index of the tool a tool ticket names (-1 for other kinds). */
const TOOL_SRC: readonly number[] = TICKETS.map((t) => (t.kind === 'tool' ? TOOLS.findIndex((x) => x.id === t.tool) : -1));
/** Per ticket: the catalog item it waits for (-1: none). */
export const TICKET_NEEDS: readonly number[] = TICKETS.map((t) => (t.needs ? catalogIndex(t.needs[0]) : -1));

/** Per ticket: the zone and colour its row asks for (0 and 0 for the kinds other than colour), as a rail ticket holds them. */
export const ROW_ZONE: readonly number[] = TICKETS.map((t) => (t.kind === 'colour' ? t.zone! : 0));
export const ROW_VARIANT: readonly number[] = TICKET_VARIANT.map((v) => Math.max(0, v));

/** Was ticket `t` printed for something other than what its row asks (its own target was gone for good)? */
export function retargeted(t: RailTicket): boolean {
  return t.count !== TICKETS[t.k].count || t.zone !== ROW_ZONE[t.k] || t.variant !== ROW_VARIANT[t.k];
}

/** The stars printed on ticket `t`: its row's, or the plain one star when it was printed for something else. */
export function ticketStars(t: RailTicket): number {
  return retargeted(t) ? PLAIN_STARS : TICKETS[t.k].stars;
}

/** Ticks between two free swaps. */
export const SWAP_TICKS = TICKET_SWAP_SECS * 60;

/** The most tickets the rail can ever hold: the last row of TICKET_SLOTS, and the most any perk adds. */
export const RAIL_MAX = TICKET_SLOTS[TICKET_SLOTS.length - 1].slots + Math.max(0, ...PERKS.map((p) => Math.round(p.sets?.ticketSlots ?? 0)));

/** How many tickets the rail holds now: by sprinkles removed, plus the perk's. */
export function ticketSlots(sim: Sim): number {
  const removed = TOTAL_SPRINKLES - sim.s.remaining;
  let n = 0;
  for (const r of TICKET_SLOTS) if (removed >= r.at) n = r.slots;
  return n + Math.round(sim.d.ticketSlots);
}

/** The counters tickets are measured by (a loaded save is checked against them too). */
export interface TicketCounters extends Pick<GameState, 'plucked' | 'poured' | 'bought' | 'tilesMine'> {
  removedBy: ArrayLike<number>;
  finds: ArrayLike<number>;
}

/** Finds picked up so far. */
function findsTaken(s: TicketCounters): number {
  let n = 0;
  for (let k = 0; k < s.finds.length; k++) if (s.finds[k] === FIND_TAKEN) n++;
  return n;
}

/**
 * The counter ticket `k` is measured by (it only grows), or -1 for the kinds
 * that count in the ticket itself (colour and chain).
 */
export function ticketCounter(sim: Sim, k: number): number {
  return counterIn(sim.s, k);
}

export function counterIn(s: TicketCounters, k: number): number {
  switch (TICKETS[k].kind) {
    case 'pluck':
    case 'hand':
      return s.plucked;
    case 'pour':
      return s.poured;
    case 'buy':
      return s.bought;
    case 'tiles':
      return s.tilesMine;
    case 'tool':
      return s.removedBy[TOOL_SRC[k]];
    case 'find':
      return findsTaken(s);
    default:
      return -1;
  }
}

/** How far a ticket on the rail has got, in its own units; it is filled at its `count`. */
export function ticketProgress(sim: Sim, t: RailTicket): number {
  const c = ticketCounter(sim, t.k);
  return c < 0 ? t.got : c - t.base;
}

// --- does what a ticket asks for exist? -------------------------------------------

/** Sprinkles left in the certified zones, or in every zone (the protected last sprinkle is not in the zone counts). */
function sprinklesLeft(sim: Sim, anyZone: boolean): number {
  const s = sim.s;
  let n = 0;
  for (let z = 1; z <= ZONES.length; z++) if (anyZone || s.zoneCert[z] === 1) n += s.zoneRem[z];
  return n;
}

/** Unfinished tiles in the certified zones, or in every zone, counted up to `cap`. */
function tilesLeft(sim: Sim, cap: number, anyZone: boolean): number {
  const s = sim.s;
  const w = sim.world;
  let n = 0;
  for (let z = 1; z <= ZONES.length; z++) {
    if (!anyZone && s.zoneCert[z] !== 1) continue;
    const end = w.zoneTileOffset[z] + w.zoneTileCount[z];
    for (let i = w.zoneTileOffset[z]; i < end; i++) if (s.tileDone[w.tilesByZone[i]] === 0 && ++n >= cap) return n;
  }
  return n;
}

/**
 * Finds that can still be picked up in the certified zones (the Hair, wherever
 * it was put, only with the full fork), or anywhere once every zone is
 * certified and the fork is whole.
 */
function findsLeft(sim: Sim, anyZone: boolean): number {
  const s = sim.s;
  let n = 0;
  for (let k = 0; k < FINDS.length; k++) {
    if (s.finds[k] === FIND_TAKEN) continue;
    if (!anyZone && (s.zoneCert[sim.world.finds[k].zone] !== 1 || (FINDS[k].hair && !forkFull(sim)))) continue;
    n++;
  }
  return n;
}

/** Is every find on the shelf, the Hair with them? Then an order for one is filled by those brought back before it printed (print). */
function allFound(sim: Sim): boolean {
  return findsLeft(sim, true) === 0;
}

/** Is there anything left to buy at the Supply Locker (an item that is sold and not at its last level)? */
function anythingToBuy(sim: Sim): boolean {
  for (let i = 0; i < CATALOG.length; i++) if (!CATALOG[i].planned && sim.s.levels[i] < levelCount(CATALOG[i])) return true;
  return false;
}

/**
 * Can ticket `k`, asking for colour `variant` of zone `zone` if it is a colour
 * ticket, be done with `need` more of what it counts (a chain ticket: one chain
 * of `need` pieces), with what is in the certified zones now? With `ever`:
 * could it be once every zone is certified, the fork is whole and the fuse
 * reaches its furthest; false only when its target is gone for good (too few
 * sprinkles, tiles or finds left on the whole donut, its colour short in its
 * zone, nothing left to buy, no vein that big anywhere). An order for a find
 * can always be done: by one there is to pick up, or by those on the shelf.
 */
function enough(sim: Sim, k: number, zone: number, variant: number, need: number, ever = false): boolean {
  if (need <= 0) return true;
  switch (TICKETS[k].kind) {
    case 'pluck':
    case 'hand':
    case 'tool':
      return sprinklesLeft(sim, ever) >= need;
    case 'pour':
      return sprinklesLeft(sim, ever) + sim.s.pouchN >= need;
    case 'buy':
      return anythingToBuy(sim);
    case 'tiles':
      return tilesLeft(sim, need, ever) >= need;
    case 'colour':
      return (ever || sim.s.zoneCert[zone] === 1) && zoneColours(sim, zone)[variant] >= need;
    case 'chain':
      return ever ? chainEver(sim, need) : chainPossible(sim, need);
    case 'find':
      return findsLeft(sim, ever) >= need || allFound(sim);
  }
}

/**
 * Can the ticket on the rail still be done: with what is left in the certified
 * zones, or (a chain ticket) by a chain the player lit since it printed and
 * that is burning now, big enough? (A chain ticket needs one chain of its
 * whole count.)
 */
function doable(sim: Sim, t: RailTicket): boolean {
  if (TICKETS[t.k].kind !== 'chain') return enough(sim, t.k, t.zone, t.variant, t.count - ticketProgress(sim, t));
  for (const ch of sim.s.chains) if (ch.id >= t.base && isPlayerSource(ch.src) && ch.pieces + ch.left >= t.count) return true;
  return chainPossible(sim, t.count);
}

// --- what a ticket is printed asking for ---------------------------------------------

/** What the last call of aimOf settled on: the count, and a colour ticket's zone and colour (0 and 0 for the other kinds). */
const _aim = { count: 0, zone: 0, variant: 0 };

function setAim(count: number, zone: number, variant: number): true {
  _aim.count = count;
  _aim.zone = zone;
  _aim.variant = variant;
  return true;
}

/** Half of `n`, at least one: what a ticket printed for what is left asks for, so that the crew's share cannot take it away at once. */
const half = (n: number): number => Math.max(1, Math.floor(n / 2));

/**
 * The biggest chain the player could set off now in the certified zones, up
 * to `cap` pieces (0: none). Each "no" from chainPossible lowers the bound it
 * keeps, so this asks it only a few times.
 */
function largestChain(sim: Sim, cap: number): number {
  let need = cap;
  while (need >= 1) {
    if (chainPossible(sim, need)) return need;
    need = Math.min(need - 1, sim.chainLook.upper);
  }
  return 0;
}

/** The colour zone `z` has most of (the first on a tie). */
function mostColour(sim: Sim, z: number): number {
  const c = zoneColours(sim, z);
  let v = 0;
  for (let j = 1; j < c.length; j++) if (c[j] > c[v]) v = j;
  return v;
}

/**
 * Ticket `k`'s own target is gone for good: something of its kind that there
 * is in the certified zones now, in _aim, or false when there is none yet. A
 * colour order: the oldest certified zone with at least its count of one
 * colour, that colour (the one it has most of, the first on a tie), and its
 * count; while none has, it waits if a zone not yet certified has; with none
 * that big anywhere, half the most of one colour in a certified zone (the
 * oldest on a tie). The other kinds: half of what is left of what they count,
 * or half the biggest chain (always less than their count, since what their
 * row asks is gone from the whole donut).
 */
function retarget(sim: Sim, k: number): boolean {
  const def = TICKETS[k];
  const s = sim.s;
  if (def.kind === 'colour') {
    let most = 0;
    let mz = 0;
    let mv = 0;
    for (let z = 1; z <= ZONES.length; z++) {
      if (s.zoneCert[z] !== 1) continue;
      const v = mostColour(sim, z);
      const n = zoneColours(sim, z)[v];
      if (n >= def.count) return setAim(def.count, z, v);
      if (n > most) {
        most = n;
        mz = z;
        mv = v;
      }
    }
    for (let z = 1; z <= ZONES.length; z++) if (s.zoneCert[z] !== 1 && zoneColours(sim, z)[mostColour(sim, z)] >= def.count) return false;
    return most >= 1 && setAim(Math.min(def.count, half(most)), mz, mv);
  }
  let left: number;
  switch (def.kind) {
    case 'pluck':
    case 'hand':
    case 'tool':
      left = sprinklesLeft(sim, false);
      break;
    case 'pour':
      left = sprinklesLeft(sim, false) + s.pouchN;
      break;
    case 'tiles':
      left = tilesLeft(sim, def.count, false);
      break;
    case 'chain':
      left = largestChain(sim, def.count);
      break;
    case 'find':
      left = findsLeft(sim, false);
      break;
    case 'buy':
      left = anythingToBuy(sim) ? 1 : 0;
      break;
  }
  return left >= 1 && setAim(Math.min(def.count, half(left)), 0, 0);
}

/**
 * Could ticket `k` ever be printed for something of its kind, once every zone
 * is certified, the fork is whole and the fuse reaches its furthest: is any of
 * what it counts left on the donut at all?
 */
function retargetEver(sim: Sim, k: number): boolean {
  switch (TICKETS[k].kind) {
    case 'pluck':
    case 'hand':
    case 'tool':
    case 'colour':
      return sprinklesLeft(sim, true) >= 1;
    case 'pour':
      return sprinklesLeft(sim, true) + sim.s.pouchN >= 1;
    case 'buy':
      return anythingToBuy(sim);
    case 'tiles':
      return tilesLeft(sim, 1, true) >= 1;
    case 'chain':
      return chainEver(sim, 1);
    case 'find':
      return findsLeft(sim, true) >= 1;
  }
}

/**
 * What ticket `k` would be printed asking for now, in _aim, or false when it
 * cannot be dealt now: what its row asks, while that is in a certified zone;
 * nothing while that could still come (it waits, as a tutorial ticket always
 * does); once it is gone for good, something of its kind that there is
 * (retarget).
 */
function aimOf(sim: Sim, k: number): boolean {
  const def = TICKETS[k];
  if (enough(sim, k, ROW_ZONE[k], ROW_VARIANT[k], def.count)) return setAim(def.count, ROW_ZONE[k], ROW_VARIANT[k]);
  if (def.tutorial || enough(sim, k, ROW_ZONE[k], ROW_VARIANT[k], def.count, true)) return false;
  return retarget(sim, k);
}

// --- popping-candy chains that could still be set off --------------------------------

/**
 * A world's lodes, for one reach: its candy cells grouped as they would chain
 * with every piece in place and every zone certified. Pieces only go, so a vein
 * in play (pieces in place, in certified zones, neighbours within reach, the
 * walk fuse.ts makes) lies inside one lode and is no bigger than it. Worked out
 * once per world and reach; then a question walks only the lodes it must, over
 * lists of each cell's candy neighbours rather than the grid around it.
 */
interface Lodes {
  /** Every candy cell, in cell order. */
  cells: Int32Array;
  /** The zone of each. */
  zone: Uint8Array;
  /** The candy cells within reach of cells[a], as places in `cells`: adj[off[a]] up to adj[off[a + 1]]. */
  off: Int32Array;
  adj: Int32Array;
  /** Lode k is the places order[start[k]] up to order[start[k + 1]]. */
  order: Int32Array;
  start: Int32Array;
  /** The lodes, largest first. */
  bySize: Int32Array;
  /**
   * Lode k's cell centres lie within uSpan[k] after u0[k] going round the ring
   * (uSpan -1: anywhere round it) and between v0[k] and v1[k].
   */
  u0: Float64Array;
  uSpan: Float64Array;
  v0: Float64Array;
  v1: Float64Array;
  /** Scratch for the walks: a mark per place, a stack, the places marked; per lode a bound and an order. */
  mark: Uint8Array;
  stack: Int32Array;
  marked: Int32Array;
  bound: Float64Array;
  near: Int32Array;
}

const _candy = new WeakMap<World, { cells: Int32Array; zone: Uint8Array; row: Int32Array }>();
const _lodes = new WeakMap<World, Lodes[]>();

/** The fuse's reach in cells: one, and the gaps the jump perk lets a chain cross. */
function reachOf(sim: Sim): number {
  return 1 + Math.max(0, Math.round(sim.d.candyGap));
}

/** The place of candy cell `c` in `cells` (sorted), looked for from lo up to hi; -1 if it is not there. */
function placeOf(cells: Int32Array, c: number, lo: number, hi: number): number {
  hi--;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const x = cells[mid];
    if (x < c) lo = mid + 1;
    else if (x > c) hi = mid - 1;
    else return mid;
  }
  return -1;
}

/** A world's candy cells in cell order, the zone of each, and where each row's begin (row[j] up to row[j + 1]). */
function candyOf(w: World): { cells: Int32Array; zone: Uint8Array; row: Int32Array } {
  let out = _candy.get(w);
  if (out !== undefined) return out;
  const list: number[] = [];
  for (let i = 0; i < w.candy.length; i++) {
    let b = w.candy[i];
    while (b !== 0) {
      const bit = 31 - Math.clz32(b & -b);
      b &= b - 1;
      list.push((i << 3) | bit);
    }
  }
  const cells = Int32Array.from(list);
  const zone = new Uint8Array(cells.length);
  const row = new Int32Array(GV + 1);
  for (let a = 0; a < cells.length; a++) {
    zone[a] = w.tileZone[tileOfCell(cells[a])];
    row[(cells[a] >>> GU_SHIFT) + 1] = a + 1;
  }
  for (let j = 1; j <= GV; j++) if (row[j] < row[j - 1]) row[j] = row[j - 1];
  out = { cells, zone, row };
  _candy.set(w, out);
  return out;
}

/**
 * The work behind a chain ticket's first questions about a world, in parts: its
 * candy, and its lodes for each reach a fuse can have. Done in the middle of
 * play they held a frame up for 15 to 30 ms, so the page has them done one after
 * another when it makes a world (main.ts); whoever does not call them has each
 * worked out when it is asked for.
 */
export function chainParts(w: World): (() => void)[] {
  const reaches = new Set([...GAPS.map((gap) => 1 + gap), REACH_MAX]);
  return [() => void candyOf(w), ...[...reaches].map((reach) => () => void lodesOf(w, reach))];
}

function lodesOf(w: World, reach: number): Lodes {
  let byReach = _lodes.get(w);
  if (byReach === undefined) {
    byReach = [];
    _lodes.set(w, byReach);
  }
  const have = byReach[reach];
  if (have !== undefined) return have;
  const { cells, zone, row } = candyOf(w);
  const n = cells.length;
  // each cell's candy neighbours, row by row: the cells of a row come in column
  // order, so the window of columns a cell sees in each row near it only moves
  // on; a window across u = 0 is looked up cell by cell
  const off = new Int32Array(n + 1);
  const nbs: number[] = [];
  const ptr = new Int32Array(2 * reach + 1);
  let rowNow = -1;
  for (let a = 0; a < n; a++) {
    const ci = cells[a] & GU_MASK;
    const cj = cells[a] >>> GU_SHIFT;
    if (cj !== rowNow) {
      rowNow = cj;
      for (let dj = -reach; dj <= reach; dj++) ptr[dj + reach] = cj + dj < 0 || cj + dj >= GV ? 0 : row[cj + dj];
    }
    const seam = ci < reach || ci >= GU - reach;
    for (let dj = -reach; dj <= reach; dj++) {
      const j = cj + dj;
      if (j < 0 || j >= GV) continue;
      const end = row[j + 1];
      if (seam) {
        for (let di = -reach; di <= reach; di++) {
          if (di === 0 && dj === 0) continue;
          const nb = (j << GU_SHIFT) | ((ci + di) & GU_MASK);
          if (isCandyCell(w, nb)) nbs.push(placeOf(cells, nb, row[j], end));
        }
        continue;
      }
      let q = ptr[dj + reach];
      const lo = (j << GU_SHIFT) | (ci - reach);
      while (q < end && cells[q] < lo) q++;
      ptr[dj + reach] = q;
      const hi = (j << GU_SHIFT) | (ci + reach);
      for (; q < end && cells[q] <= hi; q++) if (q !== a) nbs.push(q);
    }
    off[a + 1] = nbs.length;
  }
  const adj = Int32Array.from(nbs);
  // the lodes: a walk over the neighbour lists, with each cell's column counted
  // on from its lode's first so that a lode across u = 0 stays in one piece
  const order = new Int32Array(n);
  const mark = new Uint8Array(n);
  const stack = new Int32Array(n);
  const col = new Int32Array(n);
  const start: number[] = [0];
  const u0: number[] = [];
  const uSpan: number[] = [];
  const v0: number[] = [];
  const v1: number[] = [];
  let at = 0;
  for (let first = 0; first < n; first++) {
    if (mark[first] !== 0) continue;
    mark[first] = 1;
    col[first] = cells[first] & GU_MASK;
    let lo = col[first];
    let hi = lo;
    let vLo = Infinity;
    let vHi = -Infinity;
    let sp = 0;
    stack[sp++] = first;
    while (sp > 0) {
      const a = stack[--sp];
      order[at++] = a;
      const va = ROW_V[cells[a] >>> GU_SHIFT];
      if (va < vLo) vLo = va;
      if (va > vHi) vHi = va;
      if (col[a] < lo) lo = col[a];
      if (col[a] > hi) hi = col[a];
      for (let e = off[a]; e < off[a + 1]; e++) {
        const b = adj[e];
        if (mark[b] !== 0) continue;
        mark[b] = 1;
        let d = (cells[b] & GU_MASK) - (cells[a] & GU_MASK);
        if (d > GU / 2) d -= GU;
        else if (d < -GU / 2) d += GU;
        col[b] = col[a] + d;
        stack[sp++] = b;
      }
    }
    start.push(at);
    u0.push((lo + 0.5) * DU);
    uSpan.push(hi - lo >= GU / 2 ? -1 : (hi - lo) * DU);
    v0.push(vLo);
    v1.push(vHi);
  }
  mark.fill(0);
  const count = u0.length;
  const startA = Int32Array.from(start);
  const bySize = Int32Array.from({ length: count }, (_, k) => k).sort((a, b) => startA[b + 1] - startA[b] - (startA[a + 1] - startA[a]) || a - b);
  const lodes: Lodes = {
    cells,
    zone,
    off,
    adj,
    order,
    start: startA,
    bySize,
    u0: Float64Array.from(u0),
    uSpan: Float64Array.from(uSpan),
    v0: Float64Array.from(v0),
    v1: Float64Array.from(v1),
    mark,
    stack,
    marked: new Int32Array(n),
    bound: new Float64Array(count),
    near: new Int32Array(count),
  };
  byReach[reach] = lodes;
  return lodes;
}

/**
 * Is the piece at place `a` in play: in place, not on a chain already burning
 * (`planned`: that chain will take it), and in a certified zone, or in any zone
 * when `anyZone`?
 */
function inPlay(sim: Sim, L: Lodes, a: number, planned: Set<number>, anyZone: boolean): boolean {
  return (anyZone || sim.s.zoneCert[L.zone[a]] === 1) && pieceInPlace(sim, L.cells[a]) && !planned.has(L.cells[a]);
}

/**
 * Walk the vein in play from place `first` (in play, unmarked): mark its
 * places and list them in L.marked from `at`. Returns where the list ends.
 */
function veinFrom(sim: Sim, L: Lodes, first: number, at: number, planned: Set<number>, anyZone: boolean): number {
  const { off, adj, mark, stack, marked } = L;
  mark[first] = 1;
  marked[at++] = first;
  let sp = 0;
  stack[sp++] = first;
  while (sp > 0) {
    const a = stack[--sp];
    for (let e = off[a]; e < off[a + 1]; e++) {
      const b = adj[e];
      if (mark[b] !== 0 || !inPlay(sim, L, b, planned, anyZone)) continue;
      mark[b] = 1;
      marked[at++] = b;
      stack[sp++] = b;
    }
  }
  return at;
}

/** Clear the marks of the first `n` places listed. */
function unmark(L: Lodes, n: number): void {
  for (let i = 0; i < n; i++) L.mark[L.marked[i]] = 0;
}

/** What the last walk over the veins found: the biggest chain, and the biggest lode passed over as too small. */
const _walk = { best: 0, cap: 0 };

/**
 * Walk the veins in play (in the certified zones, or in every zone when
 * `anyZone`) in L's lodes big enough for `need`, largest lode first, and stop
 * at the first chain of `need`. Sets _walk.best to the biggest chain found
 * (at least `need` when one was), and _walk.cap to the biggest lode passed
 * over as too small (no chain in it is bigger).
 */
function walkVeins(sim: Sim, L: Lodes, need: number, anyZone: boolean): void {
  const planned = plannedCells(sim);
  let best = 0;
  let cap = 0;
  let n = 0;
  try {
    for (const k of L.bySize) {
      const size = L.start[k + 1] - L.start[k];
      if (size < need) {
        cap = size;
        break;
      }
      for (let x = L.start[k]; x < L.start[k + 1] && best < need; x++) {
        const a = L.order[x];
        if (L.mark[a] !== 0 || !inPlay(sim, L, a, planned, anyZone)) continue;
        const from = n;
        n = veinFrom(sim, L, a, n, planned, anyZone);
        if (n - from > best) best = n - from;
      }
      if (best >= need) break;
    }
  } finally {
    unmark(L, n);
  }
  _walk.best = best;
  _walk.cap = cap;
}

/**
 * Could the player still set off a chain of `need` pieces in the certified
 * zones? A walk over the veins in the lodes big enough, largest lode first,
 * that stops at the first chain big enough; the pieces of a chain already
 * burning are not counted (that chain takes them). What it learns is kept
 * until it could be wrong: removing pieces only shrinks chains, so a "no"
 * holds until a zone is certified or the jump perk changes; a "yes" holds
 * until a piece goes or a fuse is lit (fuse.ts forgets it then).
 */
export function chainPossible(sim: Sim, need: number): boolean {
  const s = sim.s;
  const look = sim.chainLook;
  const reach = reachOf(sim);
  let cert = 0;
  for (let z = 1; z <= ZONES.length; z++) if (s.zoneCert[z] === 1) cert |= 1 << z;
  if (look.cert !== cert || look.reach !== reach) {
    look.cert = cert;
    look.reach = reach;
    look.upper = Infinity;
    look.lowerAt = -1;
  }
  if (need > look.upper) return false;
  if (look.lowerAt === sim.candyGone && look.lower >= need) return true;
  walkVeins(sim, lodesOf(sim.world, reach), need, false);
  look.lower = _walk.best;
  look.lowerAt = sim.candyGone;
  if (_walk.best >= need) return true;
  look.upper = Math.max(_walk.best, _walk.cap);
  return false;
}

/** The gaps a fuse can jump: the one it starts with, and each that a catalog level or a perk sets (a gap is set, not added). */
const GAPS: readonly number[] = [
  STAT_DEFAULTS.candyGap,
  ...CATALOG.flatMap((c) => (c.stat === 'candyGap' && c.values ? [...c.values] : [])),
  ...PERKS.flatMap((p) => (p.sets?.candyGap === undefined ? [] : [p.sets.candyGap])),
];

/**
 * The longest reach a fuse can ever have: one, and the largest gap there is,
 * times what the finds multiply it by. Too long a reach here only keeps a
 * ticket in the deck.
 */
const REACH_MAX = (() => {
  let gap = Math.max(...GAPS);
  for (const f of FINDS) if (f.bonus.stat === 'candyGap') gap *= Math.max(1, f.bonus.mult);
  return 1 + Math.max(0, Math.round(gap));
})();

/**
 * Could a chain of `need` pieces ever be set off again: with every zone
 * certified and the fuse's longest reach? Asked only when a chain ticket runs
 * out, so nothing is kept.
 */
function chainEver(sim: Sim, need: number): boolean {
  walkVeins(sim, lodesOf(sim.world, Math.max(REACH_MAX, reachOf(sim))), need, true);
  return _walk.best >= need;
}

/** The inner equator's ring: no ring round the donut is smaller. */
const RING_MIN = R_MAJOR - R_TUBE;

/** No cell centre in lode k is nearer (u, v) by surfDist than this (a hair under it, for rounding). */
function lodeBound(L: Lodes, k: number, u: number, v: number): number {
  let du = 0;
  const span = L.uSpan[k];
  if (span >= 0) {
    let t = (u - L.u0[k]) % TAU;
    if (t < 0) t += TAU;
    if (t > span) du = Math.min(t - span, TAU - t);
  }
  const dv = v < L.v0[k] ? L.v0[k] - v : v > L.v1[k] ? v - L.v1[k] : 0;
  const dx = RING_MIN * du;
  const dy = R_TUBE * dv;
  return Math.sqrt(dx * dx + dy * dy) * (1 - 1e-9);
}

/**
 * Where a chain of `need` pieces could be set off nearest (u, v): of the pieces
 * in play in the veins of the certified zones that would chain at least `need`
 * (the walk above), the one nearest the point by surfDist (the lower cell of
 * two as near); its cell, or -1 when no vein is that big. For the ticket radar
 * on the compass, which asks twice a second while a chain ticket is on the
 * rail: the lodes big enough are walked nearest first, and the walk stops at
 * the first lode that cannot hold anything nearer than the best piece found.
 * It changes nothing but what chainPossible keeps.
 */
export function chainSite(sim: Sim, need: number, u: number, v: number): number {
  if (!chainPossible(sim, need)) return -1;
  const L = lodesOf(sim.world, reachOf(sim));
  const { start, bound, near } = L;
  let m = 0;
  for (const k of L.bySize) {
    if (start[k + 1] - start[k] < need) break;
    bound[k] = lodeBound(L, k, u, v);
    let q = m++;
    while (q > 0 && bound[near[q - 1]] > bound[k]) {
      near[q] = near[q - 1];
      q--;
    }
    near[q] = k;
  }
  const planned = plannedCells(sim);
  let best = -1;
  let bestD = Infinity;
  let n = 0;
  try {
    for (let q = 0; q < m; q++) {
      const k = near[q];
      if (bound[k] > bestD) break;
      for (let x = start[k]; x < start[k + 1]; x++) {
        const a = L.order[x];
        if (L.mark[a] !== 0 || !inPlay(sim, L, a, planned, false)) continue;
        const from = n;
        n = veinFrom(sim, L, a, n, planned, false);
        if (n - from < need) continue;
        for (let i = from; i < n; i++) {
          const c = L.cells[L.marked[i]];
          const d = surfDist(u, v, ((c & GU_MASK) + 0.5) * DU, ROW_V[c >>> GU_SHIFT]);
          if (d < bestD || (d === bestD && c < best)) {
            bestD = d;
            best = c;
          }
        }
      }
    }
    return best;
  } finally {
    unmark(L, n);
  }
}

// --- dealing ----------------------------------------------------------------------

/** May ticket `k` be dealt now? Its progress point, the tutorial's order, what it waits for, and what it would ask for (aimOf). */
function dealable(sim: Sim, k: number, removed: number): boolean {
  const s = sim.s;
  const def = TICKETS[k];
  if (removed < def.at) return false;
  if (def.tutorial) for (let j = 0; j < k; j++) if (TICKETS[j].tutorial && s.ticketState[j] === TICKET_OPEN) return false;
  if (TICKET_NEEDS[k] >= 0 && s.levels[TICKET_NEEDS[k]] < def.needs![1]) return false;
  return aimOf(sim, k);
}

/**
 * The place in the deck of the next ticket that may be dealt now, or -1. The
 * deck is dealt from the top: a ticket whose progress point has not come
 * stops the search, so a ticket swapped to the bottom waits for the rest of
 * the deck, and what is left once the last row's point has come comes round
 * one at a time by progress (roundWaits); one whose point has come but that waits for something else (a
 * tool, a certified zone, its target while that could still come) is passed
 * over. A ticket whose own target is gone for good is not passed over: it is
 * dealt for something of its kind that there is (aimOf, D202).
 */
export function nextInDeck(sim: Sim): number {
  const removed = TOTAL_SPRINKLES - sim.s.remaining;
  const deck = sim.s.deck;
  if (roundWaits(sim, removed)) return -1;
  for (let i = 0; i < deck.length; i++) {
    if (removed < TICKETS[deck[i]].at) return -1;
    if (dealable(sim, deck[i], removed)) return i;
  }
  return -1;
}

/** The progress point of the deck's last row: past it, no row is still to come. */
const LAST_AT = TICKETS.reduce((m, t) => Math.max(m, t.at), 0);

/**
 * Once the last row's point has come, what is left in the deck comes round one at a time by progress
 * (RETURN_LAST, RETURN_STEP): with n left, must the next still wait?
 */
function roundWaits(sim: Sim, removed: number): boolean {
  const n = sim.s.deck.length;
  return n > 0 && removed >= LAST_AT && removed < RETURN_LAST - n * RETURN_STEP;
}

/** Does the deck hold a ticket whose progress point has not come yet, or one waiting its turn to come round (one that is sure to be dealt later)? */
function deckHasMore(sim: Sim): boolean {
  const removed = TOTAL_SPRINKLES - sim.s.remaining;
  for (const k of sim.s.deck) if (removed < TICKETS[k].at) return true;
  return roundWaits(sim, removed);
}

/**
 * Is a ticket to come: one the deck can deal now, or one whose progress point
 * is still ahead? A swap needs one (with neither, the swapped ticket would only
 * come straight back), and so does the lunch rush before it comes (moments.ts):
 * the ticket that will follow it, which a ticket filled or swapped makes room
 * for.
 */
export function ticketToCome(sim: Sim): boolean {
  return nextInDeck(sim) >= 0 || deckHasMore(sim);
}

/**
 * Can ticket `k`, asking for `count` (a colour ticket: of colour `variant` in
 * zone `zone`), ever be dealt again: is its target not gone for good, or, for
 * any but the tutorial's, is something of its kind left on the donut to print
 * it for (retargetEver)? A ticket that has run out goes back into the deck
 * while it can, and is marked gone when it cannot (updateTickets); the deck is
 * done when none in it can (deckDone).
 */
function canComeBack(sim: Sim, k: number, zone: number, variant: number, count: number): boolean {
  return enough(sim, k, zone, variant, count, true) || (!TICKETS[k].tutorial && retargetEver(sim, k));
}

/**
 * Is the deck done: can it deal nothing more, now or ever? Not while a ticket
 * is to come, nor while it holds one that can still be dealt: one that waits
 * for something that can still come (a tool or another purchase, a
 * certificate, a longer fuse, the whole fork), or one whose own target is gone
 * for good while something of its kind is left (canComeBack, the test that
 * sends a ticket that has run out back into the deck rather than down for
 * good). So a deck can be done without being empty. Once it is, a lunch rush
 * that waits goes (moments.ts).
 */
export function deckDone(sim: Sim): boolean {
  if (ticketToCome(sim)) return false;
  for (const k of sim.s.deck) if (canComeBack(sim, k, ROW_ZONE[k], ROW_VARIANT[k], TICKETS[k].count)) return false;
  return true;
}

/**
 * Print ticket `k` at `slot` (the end of the rail, or in place of the ticket
 * there), asking for what aimOf settles on now (what its row asks, when the
 * test hooks stage one that could not be dealt). Its tip is fixed now.
 */
function print(sim: Sim, k: number, slot: number): void {
  const s = sim.s;
  if (!aimOf(sim, k)) setAim(TICKETS[k].count, ROW_ZONE[k], ROW_VARIANT[k]);
  // seconds of the last ten minutes' income, times the tip multiplier, doubled while the lunch rush waits
  const tip = Math.floor(TICKETS[k].tipSecs * recentIncome(sim, 600) * sim.d.tipMult * rushMult(sim));
  // a counter kind keeps its counter (with every find on the shelf, an order for one keeps what it was before the
  // last of them: it is filled); a chain ticket the number the next fuse lit will get
  const c = ticketCounter(sim, k);
  const kind = TICKETS[k].kind;
  const base = c < 0 ? (kind === 'chain' ? s.chainSeq : 0) : kind === 'find' && allFound(sim) ? c - _aim.count : c;
  const t: RailTicket = { k, at: s.tick, tip, base, got: 0, count: _aim.count, zone: _aim.zone, variant: _aim.variant };
  if (slot === s.rail.length) s.rail.push(t);
  else s.rail[slot] = t;
  sim.watchStale = true;
  sim.ev.push({ t: 'ticketPrinted', ticket: k, slot, tip });
  serveRush(sim, k, slot, tip);
}

/** Take the deck's ticket at `pos` and print it at `slot`. */
function deal(sim: Sim, pos: number, slot: number): void {
  const k = sim.s.deck[pos];
  sim.s.deck.splice(pos, 1);
  print(sim, k, slot);
}

/**
 * Print ticket `k` out of the deck at `slot`: in place of the ticket there,
 * which goes back into the deck where `k` was (as a swap does, without its
 * clock), or at the end of the rail. For staging only (the test hooks put a
 * ticket in front of the player); the rules deal by progress. False if `k` is
 * not in the deck, or the slot is past the end of the rail or of its slots.
 */
export function printFromDeck(sim: Sim, k: number, slot: number): boolean {
  const s = sim.s;
  const pos = s.deck.indexOf(k);
  if (pos < 0 || !Number.isInteger(slot) || slot < 0 || slot > s.rail.length || slot >= ticketSlots(sim)) return false;
  if (slot < s.rail.length) s.deck[pos] = s.rail[slot].k;
  else s.deck.splice(pos, 1);
  print(sim, k, slot);
  return true;
}

/** The ticket at `slot` is done: spiked, its stars and tip paid. */
function finish(sim: Sim, slot: number): void {
  const s = sim.s;
  const t = s.rail[slot];
  const stars = ticketStars(t);
  s.rail.splice(slot, 1);
  s.ticketState[t.k] = TICKET_DONE;
  s.ticketPaid[t.k] = stars;
  sim.watchStale = true;
  addStars(sim, 'ticket', stars);
  if (t.tip > 0) {
    pay(sim, t.tip);
    s.tipsMc += t.tip;
  }
  sim.ev.push({ t: 'ticketDone', ticket: t.k, slot, stars, mc: t.tip });
}

/** Where a ticket goes back into the deck next in line when nothing prints in its place: the head, behind the tutorial. */
function deckHead(deck: readonly number[]): number {
  let i = 0;
  while (i < deck.length && TICKETS[deck[i]].tutorial) i++;
  return i;
}

/**
 * Spike the tickets that are done; once a second, replace those whose target
 * has run out and deal into free slots. A ticket that has run out goes back
 * into the deck next in line (not to the bottom, as a swapped one does), its
 * progress lost: the next ticket that can be dealt prints in its place, and it
 * is dealt again, with a new tip, once its target is back, or for something
 * else of its kind once its target is gone for good (aimOf). Only when nothing
 * of its kind is left on the donut is it marked gone. A tutorial ticket stays
 * on the rail and waits for its target.
 */
export function updateTickets(sim: Sim): void {
  const s = sim.s;
  // with one sprinkle left, everything else stops until the bell (endgame.ts)
  if (s.lastOne >= 0 && s.endTick < 0) return;
  for (let i = 0; i < s.rail.length; i++) {
    const t = s.rail[i];
    if (ticketProgress(sim, t) < t.count) continue;
    // (one that was filled as it printed hangs there long enough to be read)
    if (s.tick - t.at < READ_SECS * 60 && TICKETS[t.k].kind === 'find' && allFound(sim)) continue;
    finish(sim, i--);
  }
  if (s.tick % 60 !== 0) return;
  for (let i = 0; i < s.rail.length; i++) {
    const t = s.rail[i];
    if (doable(sim, t)) continue;
    const def = TICKETS[t.k];
    const back = canComeBack(sim, t.k, t.zone, t.variant, t.count);
    if (back && def.tutorial) continue;
    sim.watchStale = true;
    const pos = nextInDeck(sim);
    if (back) {
      sim.ev.push({ t: 'ticketBack', ticket: t.k, slot: i });
      if (pos >= 0) {
        const k = s.deck[pos];
        s.deck[pos] = t.k;
        print(sim, k, i);
      } else {
        s.rail.splice(i--, 1);
        s.deck.splice(deckHead(s.deck), 0, t.k);
      }
      continue;
    }
    s.ticketState[t.k] = TICKET_GONE;
    sim.ev.push({ t: 'ticketGone', ticket: t.k, slot: i });
    if (pos >= 0) deal(sim, pos, i);
    else s.rail.splice(i--, 1);
  }
  if (s.endTick >= 0 && s.tick - s.endTick < AFTER_BELL_SECS * 60) return;
  const slots = ticketSlots(sim);
  while (s.rail.length < slots) {
    const pos = nextInDeck(sim);
    if (pos < 0) break;
    deal(sim, pos, s.rail.length);
  }
}

/**
 * The bell has ended the shift: the tickets that nothing on the clean donut
 * can fill come down as gone, without a word, as the ending is the event. One
 * that is filled already, or can still be, stays (the finds lie on the glaze
 * until they are picked up); one whose find is still locked away goes back
 * into the deck, as it would in play.
 */
export function railAtBell(sim: Sim): void {
  const s = sim.s;
  const stay: RailTicket[] = [];
  for (const t of s.rail) {
    if (doable(sim, t)) stay.push(t);
    else if (canComeBack(sim, t.k, t.zone, t.variant, t.count)) s.deck.splice(deckHead(s.deck), 0, t.k);
    else s.ticketState[t.k] = TICKET_GONE;
  }
  s.rail = stay;
  sim.watchStale = true;
}

// --- swapping ---------------------------------------------------------------------

/**
 * Why the ticket at `slot` cannot be swapped now, or null if it can. A swap
 * needs something else to come: a ticket the deck can deal now, or one whose
 * progress point is still ahead (until then the slot stands empty). With
 * neither, the swapped ticket would only come straight back.
 */
export function swapRefusal(sim: Sim, slot: number): RefuseReason | null {
  const s = sim.s;
  if (!Number.isInteger(slot) || slot < 0 || slot >= s.rail.length) return 'unknown';
  const t = s.rail[slot];
  if (TICKETS[t.k].tutorial) return 'locked';
  // filled by a command this frame and spiked on the next tick: nothing to swap
  if (ticketProgress(sim, t) >= t.count) return 'maxed';
  if (sim.d.ticketSwapFree < 1 && s.swapAt >= 0 && s.tick - s.swapAt < SWAP_TICKS) return 'tooSoon';
  if (!ticketToCome(sim)) return 'noOther';
  return null;
}

/**
 * Swap the ticket at `slot`: it goes to the bottom of the deck, and the next
 * ticket the deck can deal prints in its place, or, when none can yet, the
 * slot stands empty until one is due. Free, once a minute (D162).
 */
export function swapTicket(sim: Sim, slot: number): boolean {
  const why = swapRefusal(sim, slot);
  if (why !== null) {
    sim.ev.push({ t: 'refused', why });
    return false;
  }
  const s = sim.s;
  const old = s.rail[slot].k;
  const pos = nextInDeck(sim);
  s.swapAt = s.tick;
  sim.ev.push({ t: 'ticketSwapped', ticket: old, slot });
  if (pos >= 0) deal(sim, pos, slot);
  else {
    s.rail.splice(slot, 1);
    sim.watchStale = true;
  }
  s.deck.push(old);
  return true;
}

/** Seconds until the next free swap (0: now). */
export function swapWait(sim: Sim): number {
  const s = sim.s;
  if (sim.d.ticketSwapFree >= 1 || s.swapAt < 0) return 0;
  return Math.max(0, (s.swapAt + SWAP_TICKS - s.tick) / 60);
}

// --- what the rules report ---------------------------------------------------------

/**
 * Chain `id`, set off by `src`, has finished with `pieces` pieces: the player's
 * own count toward the chain tickets that printed before it was lit.
 */
export function noteChain(sim: Sim, id: number, src: number, pieces: number): void {
  if (!isPlayerSource(src)) return;
  for (const t of sim.s.rail) if (TICKETS[t.k].kind === 'chain' && id >= t.base && pieces > t.got) t.got = pieces;
}
