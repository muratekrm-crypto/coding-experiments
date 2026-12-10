// Order tickets (docs/SPEC.md, "Order tickets" and "Onboarding"; D132). A
// fixed deck (content/tickets.ts) is dealt by progress: a ticket is offered
// once the counter has passed its `at`, a slot on the rail is free, and what it
// asks for exists in a certified zone. One slot early, up to three later (one
// more with a perk). The reward is printed on the ticket: its stars, and a tip
// of `tipSecs` seconds of the income of the ten minutes before it printed,
// fixed then. A ticket never expires; one whose target has since run out is
// replaced at no cost; a ticket can be swapped once a minute and goes back
// into the deck, next in line. The first four are the tutorial: dealt one at
// a time, in order, and never swapped. Tickets gate nothing.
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

import { CATALOG, catalogIndex, levelCount } from '../content/catalog.ts';
import { FINDS } from '../content/finds.ts';
import { PERKS } from '../content/perks.ts';
import { TICKETS, TICKET_SLOTS, TICKET_SWAP_SECS } from '../content/tickets.ts';
import { TOOLS } from '../content/tools.ts';
import { WORLD_GEN, ZONES } from '../content/zones.ts';
import { TICKET_VARIANT, zoneColours } from './colours.ts';
import { forkFull, recentIncome } from './finds.ts';
import { pieceInPlace } from './fuse.ts';
import { rushMult, serveRush } from './moments.ts';
import { CELLS, GU_MASK, GU_SHIFT, GV, TOTAL_SPRINKLES, tileOfCell } from './geom.ts';
import { pay } from './removal.ts';
import { addStars } from './stars.ts';
import { FIND_TAKEN, TICKET_DONE, TICKET_GONE, TICKET_OPEN, isPlayerSource, type GameState, type RailTicket, type RefuseReason, type Sim } from './state.ts';
import { isCandyCell, type World } from './worldgen.ts';

/** Per ticket: the source index of the tool a tool ticket names (-1 for other kinds). */
const TOOL_SRC: readonly number[] = TICKETS.map((t) => (t.kind === 'tool' ? TOOLS.findIndex((x) => x.id === t.tool) : -1));
/** Per ticket: the catalog item it waits for (-1: none). */
export const TICKET_NEEDS: readonly number[] = TICKETS.map((t) => (t.needs ? catalogIndex(t.needs[0]) : -1));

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

/** Sprinkles left in the certified zones (the protected last sprinkle is not in the zone counts). */
function certifiedLeft(sim: Sim): number {
  const s = sim.s;
  let n = 0;
  for (let z = 1; z <= ZONES.length; z++) if (s.zoneCert[z] === 1) n += s.zoneRem[z];
  return n;
}

/** Are there `need` unfinished tiles in the certified zones? */
function tilesLeft(sim: Sim, need: number): boolean {
  const s = sim.s;
  const w = sim.world;
  let n = 0;
  for (let z = 1; z <= ZONES.length; z++) {
    if (s.zoneCert[z] !== 1) continue;
    const end = w.zoneTileOffset[z] + w.zoneTileCount[z];
    for (let i = w.zoneTileOffset[z]; i < end; i++) if (s.tileDone[w.tilesByZone[i]] === 0 && ++n >= need) return true;
  }
  return false;
}

/** Finds that can still be picked up in the certified zones (the Hair, wherever it was put, only with the full fork). */
function findsLeft(sim: Sim): number {
  const s = sim.s;
  let n = 0;
  for (let k = 0; k < FINDS.length; k++) {
    if (s.finds[k] === FIND_TAKEN || s.zoneCert[sim.world.finds[k].zone] !== 1) continue;
    if (FINDS[k].hair && !forkFull(sim)) continue;
    n++;
  }
  return n;
}

/** Is there anything left to buy at the Supply Locker (an item that is sold and not at its last level)? */
function anythingToBuy(sim: Sim): boolean {
  for (let i = 0; i < CATALOG.length; i++) if (!CATALOG[i].planned && sim.s.levels[i] < levelCount(CATALOG[i])) return true;
  return false;
}

/** Can ticket `k` still be done with `need` more of what it counts (a chain ticket: one chain of `need` pieces)? */
function enough(sim: Sim, k: number, need: number): boolean {
  if (need <= 0) return true;
  const def = TICKETS[k];
  switch (def.kind) {
    case 'pluck':
    case 'hand':
    case 'tool':
      return certifiedLeft(sim) >= need;
    case 'pour':
      return certifiedLeft(sim) + sim.s.pouchN >= need;
    case 'buy':
      return anythingToBuy(sim);
    case 'tiles':
      return tilesLeft(sim, need);
    case 'colour': {
      const z = def.zone!;
      return sim.s.zoneCert[z] === 1 && zoneColours(sim, z)[TICKET_VARIANT[k]] >= need;
    }
    case 'chain':
      return chainPossible(sim, need);
    case 'find':
      return findsLeft(sim) >= need;
  }
}

/** What a ticket on the rail still needs, in the units `enough` takes. */
function stillNeeded(sim: Sim, t: RailTicket): number {
  const def = TICKETS[t.k];
  return def.kind === 'chain' ? def.count : def.count - ticketProgress(sim, t);
}

// --- popping-candy chains that could still be set off --------------------------------

const _cellsByZone = new WeakMap<World, Int32Array[]>();

/** The world's popping-candy cells, by zone (index 1..10), in cell order. */
function candyCells(w: World): Int32Array[] {
  let out = _cellsByZone.get(w);
  if (out) return out;
  const lists: number[][] = Array.from({ length: ZONES.length + 1 }, () => []);
  for (let i = 0; i < w.candy.length; i++) {
    let b = w.candy[i];
    while (b !== 0) {
      const bit = 31 - Math.clz32(b & -b);
      b &= b - 1;
      const cell = (i << 3) | bit;
      lists[w.tileZone[tileOfCell(cell)]].push(cell);
    }
  }
  out = lists.map((l) => Int32Array.from(l));
  _cellsByZone.set(w, out);
  return out;
}

let _seen: Uint8Array | null = null;
const _visited: number[] = [];
const _stack: number[] = [];

/**
 * The pieces a chain lit at `cell` (in place) would reach: the same walk as
 * fuse.ts (pieces in place, in certified zones, neighbours within `reach`),
 * marking what it visits.
 */
function component(sim: Sim, cell: number, reach: number, seen: Uint8Array): number {
  const s = sim.s;
  const w = sim.world;
  let n = 0;
  seen[cell >> 3] |= 1 << (cell & 7);
  _visited.push(cell);
  _stack.length = 0;
  _stack.push(cell);
  while (_stack.length > 0) {
    const c = _stack.pop()!;
    n++;
    const ci = c & GU_MASK;
    const cj = c >>> GU_SHIFT;
    for (let dj = -reach; dj <= reach; dj++) {
      const j = cj + dj;
      if (j < 0 || j >= GV) continue;
      for (let di = -reach; di <= reach; di++) {
        const nb = (j << GU_SHIFT) | ((ci + di) & GU_MASK);
        if ((seen[nb >> 3] & (1 << (nb & 7))) !== 0 || !isCandyCell(w, nb)) continue;
        if (!pieceInPlace(sim, nb) || s.zoneCert[w.tileZone[tileOfCell(nb)]] !== 1) continue;
        seen[nb >> 3] |= 1 << (nb & 7);
        _visited.push(nb);
        _stack.push(nb);
      }
    }
  }
  return n;
}

/**
 * Could the player still set off a chain of `need` pieces in the certified
 * zones? A walk over the veins, newest zone first, that stops at the first
 * chain big enough. What it learns is kept until it could be wrong: removing
 * pieces only shrinks chains, so a "no" holds until a zone is certified or the
 * jump perk changes; a "yes" holds until a piece goes.
 */
export function chainPossible(sim: Sim, need: number): boolean {
  const s = sim.s;
  const look = sim.chainLook;
  const reach = 1 + Math.max(0, Math.round(sim.d.candyGap));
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
  if (_seen === null) _seen = new Uint8Array(CELLS >> 3);
  const seen = _seen;
  const lists = candyCells(sim.world);
  let best = 0;
  try {
    for (let z = ZONES.length; z >= WORLD_GEN.candyFirstZone; z--) {
      if (s.zoneCert[z] !== 1) continue;
      for (const cell of lists[z]) {
        if ((seen[cell >> 3] & (1 << (cell & 7))) !== 0 || !pieceInPlace(sim, cell)) continue;
        const n = component(sim, cell, reach, seen);
        if (n > best) best = n;
        if (best >= need) {
          look.lower = best;
          look.lowerAt = sim.candyGone;
          return true;
        }
      }
    }
    look.upper = best;
    look.lower = best;
    look.lowerAt = sim.candyGone;
    return false;
  } finally {
    for (const c of _visited) seen[c >> 3] = 0;
    _visited.length = 0;
  }
}

// --- dealing ----------------------------------------------------------------------

/** May ticket `k` be dealt now? Its progress point, the tutorial's order, what it waits for, and its target. */
function dealable(sim: Sim, k: number, removed: number): boolean {
  const s = sim.s;
  const def = TICKETS[k];
  if (removed < def.at) return false;
  if (def.tutorial) for (let j = 0; j < k; j++) if (TICKETS[j].tutorial && s.ticketState[j] === TICKET_OPEN) return false;
  if (TICKET_NEEDS[k] >= 0 && s.levels[TICKET_NEEDS[k]] < def.needs![1]) return false;
  return enough(sim, k, def.count);
}

/** The place in the deck of the next ticket that may be dealt now, or -1. */
export function nextInDeck(sim: Sim): number {
  const removed = TOTAL_SPRINKLES - sim.s.remaining;
  const deck = sim.s.deck;
  for (let i = 0; i < deck.length; i++) if (dealable(sim, deck[i], removed)) return i;
  return -1;
}

/** Print ticket `k` at `slot` (the end of the rail, or in place of the ticket there). Its tip is fixed now. */
function print(sim: Sim, k: number, slot: number): void {
  const s = sim.s;
  // seconds of the last ten minutes' income, times the tip multiplier, doubled while the lunch rush waits
  const tip = Math.floor(TICKETS[k].tipSecs * recentIncome(sim, 600) * sim.d.tipMult * rushMult(sim));
  const c = ticketCounter(sim, k);
  const t: RailTicket = { k, at: s.tick, tip, base: c < 0 ? 0 : c, got: 0 };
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

/** The ticket at `slot` is done: spiked, its stars and tip paid. */
function finish(sim: Sim, slot: number): void {
  const s = sim.s;
  const t = s.rail[slot];
  const def = TICKETS[t.k];
  s.rail.splice(slot, 1);
  s.ticketState[t.k] = TICKET_DONE;
  sim.watchStale = true;
  addStars(sim, 'ticket', def.stars);
  if (t.tip > 0) {
    pay(sim, t.tip);
    s.tipsMc += t.tip;
  }
  sim.ev.push({ t: 'ticketDone', ticket: t.k, slot, stars: def.stars, mc: t.tip });
}

/** Spike the tickets that are done; once a second, replace those whose target has run out and deal into free slots. */
export function updateTickets(sim: Sim): void {
  const s = sim.s;
  for (let i = 0; i < s.rail.length; i++) {
    const t = s.rail[i];
    if (ticketProgress(sim, t) >= TICKETS[t.k].count) finish(sim, i--);
  }
  if (s.tick % 60 !== 0) return;
  for (let i = 0; i < s.rail.length; i++) {
    const t = s.rail[i];
    if (enough(sim, t.k, stillNeeded(sim, t))) continue;
    s.ticketState[t.k] = TICKET_GONE;
    sim.watchStale = true;
    sim.ev.push({ t: 'ticketGone', ticket: t.k, slot: i });
    const pos = nextInDeck(sim);
    if (pos >= 0) deal(sim, pos, i);
    else s.rail.splice(i--, 1);
  }
  const slots = ticketSlots(sim);
  while (s.rail.length < slots) {
    const pos = nextInDeck(sim);
    if (pos < 0) break;
    deal(sim, pos, s.rail.length);
  }
}

// --- swapping ---------------------------------------------------------------------

/** Why the ticket at `slot` cannot be swapped now, or null if it can. */
export function swapRefusal(sim: Sim, slot: number): RefuseReason | null {
  const s = sim.s;
  if (!Number.isInteger(slot) || slot < 0 || slot >= s.rail.length) return 'unknown';
  if (TICKETS[s.rail[slot].k].tutorial) return 'locked';
  if (sim.d.ticketSwapFree < 1 && s.swapAt >= 0 && s.tick - s.swapAt < SWAP_TICKS) return 'tooSoon';
  if (nextInDeck(sim) < 0) return 'noOther';
  return null;
}

/**
 * Swap the ticket at `slot` for the next one the deck can deal: the new one
 * prints in its place, and the old one goes back into the deck where the new
 * one was. Free, once a minute.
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
  const k = s.deck[pos];
  s.deck[pos] = old;
  s.swapAt = s.tick;
  sim.ev.push({ t: 'ticketSwapped', ticket: old, slot });
  print(sim, k, slot);
  return true;
}

/** Seconds until the next free swap (0: now). */
export function swapWait(sim: Sim): number {
  const s = sim.s;
  if (sim.d.ticketSwapFree >= 1 || s.swapAt < 0) return 0;
  return Math.max(0, (s.swapAt + SWAP_TICKS - s.tick) / 60);
}

// --- what the rules report ---------------------------------------------------------

/** A chain set off by `src` has finished with `pieces` pieces: the player's own count toward chain tickets. */
export function noteChain(sim: Sim, src: number, pieces: number): void {
  if (!isPlayerSource(src)) return;
  for (const t of sim.s.rail) if (TICKETS[t.k].kind === 'chain' && pieces > t.got) t.got = pieces;
}
