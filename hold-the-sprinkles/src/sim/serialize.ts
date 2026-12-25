// Saving and loading the game state, as plain bytes and plain JSON. No storage,
// no compression and no clock here (those belong to src/platform); this file
// only turns a GameState into parts and back, and refuses anything that does
// not add up.
//
// The donut is saved as 64 regions of 512 x 128 cells. Each cell is written in
// "swept" form: 0xFFFF when the cell is empty, otherwise the bits removed so far
// (orig & ~rem). Untouched ground is all zeros and cleaned ground is all ones,
// so both compress to almost nothing, and only regions that changed since the
// last save need to be encoded again.
//
// Counts that follow from the mask (per tile, per zone) are not saved; they are
// recomputed on load and checked against the saved counter. A tile is finished
// exactly when its count is zero (Clean Sweep takes the stragglers), so the
// saved tile flags are checked against the mask too.
//
// Formats: 1 was the toy (M1). 2 adds the catalog levels, the credit debt, ant
// colonies and the Time Clock's counters. migrateHeader() turns a format 1
// header into a format 2 one; restoreState() then fixes what a format 1 save
// could not know (which tiles are finished). Inside format 2, the state schema
// grows: 3 brought logistics and crew (M3), 4 the Gold Stars, milestones,
// perks, popping candy, finds and order tickets (M4), 5 the fan, the flies and
// the end of the shift, 6 the progress record, 7 achievements, the Staff Party
// Fund and the Second Helping (M5), 8 the fund as a sink: its own total, paid
// from the buy-out on, 9 what each ticket on the rail asks for and the stars
// each ticket done paid, 10 four mid-game orders (two by hand, two for a
// find) turned tile orders and the busbots' speed in three levels, not four,
// 11 which plate the shift is on.

import { CATALOG, CERT_ITEM, catalogIndex, findItem, levelCount } from '../content/catalog.ts';
import { BOT_TUNING } from '../content/crew.ts';
import { ACHIEVEMENTS } from '../content/achievements.ts';
import { partyUp } from '../content/party.ts';
import { STAT_DEFAULTS, type Derived } from '../content/stats.ts';
import { FINDS, HAIR_INDEX } from '../content/finds.ts';
import { MOMENTS } from '../content/moments.ts';
import { PERKS, STAR_KEPT, STAR_SOURCES, ZONE_STARS, perkIndex } from '../content/perks.ts';
import { PLATES, PLATE_DONUT } from '../content/plates.ts';
import { RETIRED_LEVELS, TICKETS_AT_4, TICKETS_REPLACED, TICKET_STARS_AT_4 } from '../content/retired.ts';
import { PLAIN_STARS, TICKETS } from '../content/tickets.ts';
import { TOPPINGS } from '../content/toppings.ts';
import { TRAVEL } from '../content/travel.ts';
import { ZONES, WORLD_TABLE_VERSION } from '../content/zones.ts';
import { earnAchievements } from './achieve.ts';
import { botCap, boughtOut, colonyCap, deriveStats, postCap } from './catalog.ts';
import { BLOCK_CELLS, BLOCKS } from './crew.ts';
import { DRIP_FALL_TICKS, MOMENT_FLY, MOMENT_MUG, MOMENT_RUSH, momentLeftMax } from './moments.ts';
import { MILESTONE_ORDER } from './stars.ts';
import { MODE_FIRST, MODES } from './modes.ts';
import { RAIL_MAX, ROW_VARIANT, ROW_ZONE, TICKET_NEEDS, counterIn } from './tickets.ts';
import { TAU } from './dmath.ts';
import { CELLS, GU, GU_SHIFT, GV, TILE_SHIFT, TILES, TOTAL_SPRINKLES, TU, TU_SHIFT, V_MAX, surfDist, tileAt, tileCenterU, tileCenterV, tileOfCell } from './geom.ts';
import { popcount16 } from './hash.ts';
import { ACH_KEPT, ACT_COUNT, FIND_BURIED, FIND_OUT, FIND_TAKEN, H_W, HIST_LEN, MARK_LAST_CALL, MARK_PINNED, MARK_NONE, PROG_CAP, PROG_TICKS, SRC_COUNT, STATE_SCHEMA, TICKET_DONE, TICKET_GONE, TICKET_OPEN, freshDerived, isPlayerSource, type BotState, type Chain, type Colony, type Flag, type GameState, type Gust, type Inlet, type PlayerState, type Pop, type RailTicket } from './state.ts';
import { coverClearIn } from './uncover.ts';
import { WORLD_GEN_VERSION, isCandyCell, type World } from './worldgen.ts';

export const SAVE_FORMAT = 2;
export const REGIONS = 64;
export const REGION_W = GU / 8; // 512 cells
export const REGION_H = GV / 8; // 128 cells
export const REGION_BYTES = REGION_W * REGION_H * 2;

export class SaveError extends Error {
  readonly reason: string;
  constructor(reason: string, detail = '') {
    super(detail ? `${reason}: ${detail}` : reason);
    this.reason = reason;
  }
}

/** Everything in GameState except the large arrays that are saved as bytes or recomputed. */
export interface SaveHeader {
  format: number;
  schema: number;
  worldGen: number;
  worldTable: number;
  seed: number;
  mode: number;
  plate: number;
  tick: number;
  awayTicks: number;
  rng: number[];
  zoneCert: number[];
  remaining: number;
  lastAlive: number;
  removedBy: number[];
  tilesDone: number;
  p: PlayerState;
  pouchN: number;
  pouchMc: number;
  pourAcc: number;
  pourInlet: number;
  pourRunN: number;
  pourRunMc: number;
  hopperN: number;
  hopperMc: number;
  unloadInlet: number;
  unloadAcc: number;
  unloadRunN: number;
  unloadRunMc: number;
  money: number;
  earned: number;
  valueBy: number[];
  inlets: Inlet[];
  colonies: Colony[];
  bots: BotState[];
  /** Catalog levels owned, by item id (items at level 0 are left out). */
  levels: Record<string, number>;
  debt: number;
  act: number[];
  toolWork: number[];
  hist: number[];
  histN: number;
  /** Stars earned, by source (STAR_SOURCES order). */
  starsBy: number[];
  milestone: number;
  /** Perks held, by id. */
  perks: string[];
  chains: Chain[];
  pops: Pop[];
  chainSeq: number;
  /** Per find (FINDS order): buried, uncovered or picked up; why it is marked; the tick it was picked up. */
  finds: number[];
  findMark: number[];
  findAt: number[];
  forkDry: number;
  tipsMc: number;
  /** Order tickets: the rail, the deck still to deal (in order), each ticket's state and the stars it paid, the tick of the last swap. */
  rail: RailTicket[];
  deck: number[];
  ticketState: number[];
  ticketPaid: number[];
  swapAt: number;
  /** The counters tickets are measured by. */
  plucked: number;
  poured: number;
  bought: number;
  tilesMine: number;
  /** Small moments: each clock (ticks of play; -1 before its threshold), how often each has happened, the fly, the rush. */
  momentLeft: number[];
  momentN: number[];
  fly: number;
  flyU: number;
  flyV: number;
  flyMc: number;
  rush: number;
  /** A drip on its way: the tiles it will take, and ticks until it lands ([] and 0 between drips). */
  dripTiles: number[];
  dripLeft: number;
  /** The fan: seconds of cooldown left, the gust on its way (or null), gusts called. */
  fanCd: number;
  gust: Gust | null;
  gusts: number;
  /** The swarm: the following share's fraction carried over, and the flag it is parked on (or null). */
  swarmAcc: number;
  flag: Flag | null;
  /** The end: the ticks Last Call began, the protected sprinkle was left alone and the bell was rung (-1: not yet), and the review card (0 before the ending). */
  lastCall: number;
  lastOne: number;
  endTick: number;
  review: number;
  /** The progress record for the receipt: [tick, left] pairs, and the ticks between samples. */
  prog: number[];
  progEvery: number;
  /** At the bell: wages earned, money left, metres walked (empty before it). */
  endStats: number[];
  /** Achievements earned, by id: the tick earned plus one, or ACH_KEPT (from an earlier shift). */
  ach: Record<string, number>;
  /** The largest popping-candy chain so far, in pieces; perks taken and put back. */
  bigChain: number;
  perksTaken: number;
  perksBack: number;
  /** The Staff Party Fund: the tick it opened (-1: not yet), its total in mc, and the decorations up. */
  fundAt: number;
  fund: number;
  party: number;
}

export function regionOfTile(tile: number): number {
  return ((tile >>> TU_SHIFT) >> 4) * 8 + ((tile & (TU - 1)) >> 6);
}

const LITTLE_ENDIAN = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;

/** Encode one region of the mask. The result is little-endian 16-bit words. */
export function encodeRegion(world: World, s: GameState, r: number): Uint8Array {
  return encodeRegionCells(world, regionCells(s.rem, r), r);
}

/** A copy of one region's remaining-sprinkle masks, row by row (much quicker than encoding them). */
export function regionCells(rem: Uint16Array, r: number): Uint16Array {
  const out = new Uint16Array(REGION_W * REGION_H);
  const c0 = (r & 7) * REGION_W;
  const r0 = (r >> 3) * REGION_H;
  for (let row = 0; row < REGION_H; row++) {
    const base = ((r0 + row) << GU_SHIFT) + c0;
    out.set(rem.subarray(base, base + REGION_W), row * REGION_W);
  }
  return out;
}

/** Encode one region from a copy of its masks made by regionCells. */
export function encodeRegionCells(world: World, cells: Uint16Array, r: number): Uint8Array {
  const out = new Uint16Array(REGION_W * REGION_H);
  const c0 = (r & 7) * REGION_W;
  const r0 = (r >> 3) * REGION_H;
  const orig = world.orig;
  let k = 0;
  for (let row = r0; row < r0 + REGION_H; row++) {
    const base = row << GU_SHIFT;
    for (let col = c0; col < c0 + REGION_W; col++) {
      const m = cells[k];
      out[k++] = m === 0 ? 0xffff : orig[base | col] & ~m;
    }
  }
  const bytes = new Uint8Array(out.buffer);
  if (!LITTLE_ENDIAN) for (let i = 0; i < bytes.length; i += 2) [bytes[i], bytes[i + 1]] = [bytes[i + 1], bytes[i]];
  return bytes;
}

function decodeRegion(world: World, rem: Uint16Array, r: number, bytes: Uint8Array): void {
  if (bytes.length !== REGION_BYTES) throw new SaveError('region size', `region ${r} has ${bytes.length} bytes`);
  const c0 = (r & 7) * REGION_W;
  const r0 = (r >> 3) * REGION_H;
  const orig = world.orig;
  let k = 0;
  for (let row = r0; row < r0 + REGION_H; row++) {
    const base = row << GU_SHIFT;
    for (let col = c0; col < c0 + REGION_W; col++) {
      const cell = base | col;
      const v = bytes[k] | (bytes[k + 1] << 8);
      k += 2;
      if (v === 0xffff) rem[cell] = 0;
      else {
        if ((v & ~orig[cell]) !== 0) throw new SaveError('mask', `cell ${cell} removed bits that were never there`);
        rem[cell] = orig[cell] & ~v;
      }
    }
  }
}

export function makeHeader(s: GameState): SaveHeader {
  return {
    format: SAVE_FORMAT,
    schema: s.schema,
    worldGen: WORLD_GEN_VERSION,
    worldTable: WORLD_TABLE_VERSION,
    seed: s.seed,
    mode: s.mode,
    plate: s.plate,
    tick: s.tick,
    awayTicks: s.awayTicks,
    rng: Array.from(s.rng),
    zoneCert: Array.from(s.zoneCert),
    remaining: s.remaining,
    lastAlive: s.lastAlive,
    removedBy: Array.from(s.removedBy),
    tilesDone: s.tilesDone,
    p: { ...s.p },
    pouchN: s.pouchN,
    pouchMc: s.pouchMc,
    pourAcc: s.pourAcc,
    pourInlet: s.pourInlet,
    pourRunN: s.pourRunN,
    pourRunMc: s.pourRunMc,
    hopperN: s.hopperN,
    hopperMc: s.hopperMc,
    unloadInlet: s.unloadInlet,
    unloadAcc: s.unloadAcc,
    unloadRunN: s.unloadRunN,
    unloadRunMc: s.unloadRunMc,
    money: s.money,
    earned: s.earned,
    valueBy: Array.from(s.valueBy),
    inlets: s.inlets.map((i) => ({ ...i })),
    colonies: s.colonies.map((c) => ({ ...c })),
    bots: s.bots.map((b) => ({ ...b })),
    levels: levelsById(s.levels),
    debt: s.debt,
    act: Array.from(s.act),
    toolWork: Array.from(s.toolWork),
    hist: Array.from(s.hist),
    histN: s.histN,
    starsBy: Array.from(s.starsBy),
    milestone: s.milestone,
    perks: PERKS.filter((_, i) => s.perks[i] === 1).map((p) => p.id),
    chains: s.chains.map((c) => ({ ...c })),
    pops: s.pops.map((p) => ({ ...p })),
    chainSeq: s.chainSeq,
    finds: Array.from(s.finds),
    findMark: Array.from(s.findMark),
    findAt: Array.from(s.findAt),
    forkDry: s.forkDry,
    tipsMc: s.tipsMc,
    rail: s.rail.map((t) => ({ ...t })),
    deck: s.deck.slice(),
    ticketState: Array.from(s.ticketState),
    ticketPaid: Array.from(s.ticketPaid),
    swapAt: s.swapAt,
    plucked: s.plucked,
    poured: s.poured,
    bought: s.bought,
    tilesMine: s.tilesMine,
    momentLeft: Array.from(s.momentLeft),
    momentN: Array.from(s.momentN),
    fly: s.fly,
    flyU: s.flyU,
    flyV: s.flyV,
    flyMc: s.flyMc,
    rush: s.rush,
    dripTiles: s.dripTiles.slice(),
    dripLeft: s.dripLeft,
    fanCd: s.fanCd,
    gust: s.gust === null ? null : { ...s.gust },
    gusts: s.gusts,
    swarmAcc: s.swarmAcc,
    flag: s.flag === null ? null : { ...s.flag },
    lastCall: s.lastCall,
    lastOne: s.lastOne,
    endTick: s.endTick,
    review: s.review,
    prog: s.prog.slice(),
    progEvery: s.progEvery,
    endStats: s.endStats.slice(),
    ach: achById(s.ach),
    bigChain: s.bigChain,
    perksTaken: s.perksTaken,
    perksBack: s.perksBack,
    fundAt: s.fundAt,
    fund: s.fund,
    party: s.party,
  };
}

function achById(ach: Float64Array): Record<string, number> {
  const out: Record<string, number> = {};
  for (let i = 0; i < ACHIEVEMENTS.length; i++) if (ach[i] !== 0) out[ACHIEVEMENTS[i].id] = ach[i];
  return out;
}

function levelsById(levels: Uint8Array): Record<string, number> {
  const out: Record<string, number> = {};
  for (let i = 0; i < CATALOG.length; i++) if (levels[i] > 0) out[CATALOG[i].id] = levels[i];
  return out;
}

/** State schemas this build can bring up to date (the current one needs nothing). */
const MIGRATABLE_SCHEMAS = new Set([2, 3, 4, 5, 6, 7, 8, 9, 10, STATE_SCHEMA]);

/**
 * Schema 2 to 3: logistics and crew arrived. Nobody had any of it yet, so it
 * starts the way a new game would have it: the Glazier parked facing where the
 * player faces, with an empty hopper; nobody travelling; no busbots. An inlet's
 * 'load' (never read) became 'acc', a suction post's carried work.
 */
function schema2to3(h: Record<string, unknown>): Record<string, unknown> {
  const p = (h.p && typeof h.p === 'object' ? h.p : {}) as Record<string, unknown>;
  const inlets = Array.isArray(h.inlets)
    ? h.inlets.map((i: unknown) => {
        if (!i || typeof i !== 'object') return i;
        const { load: _load, ...rest } = i as Record<string, unknown>;
        return { ...rest, acc: 0 };
      })
    : h.inlets;
  return {
    ...h,
    schema: 3,
    p: { ...p, rideYaw: p.yaw, rideV: 0, travelT: 0, travelU: 0, travelV: 0, travelKind: 0 },
    inlets,
    bots: [],
    hopperN: 0,
    hopperMc: 0,
    unloadInlet: -1,
    unloadAcc: 0,
    unloadRunN: 0,
    unloadRunMc: 0,
  };
}

/**
 * Schema 3 to 4: Gold Stars, milestones, perks, popping candy and finds
 * arrived. No perks are held, no chain is burning, and the milestone cursor
 * starts at the beginning, so the milestones already passed are paid, and
 * announced, on the first tick. The stars for zones already finished are
 * counted from the mask by restoreState(), and so are the finds already
 * uncovered (lying where they were, unmarked: nobody was looking for them).
 * The ticket deck is whole and the rail empty, as in a new game: the first
 * tick deals by the counter, starting with the tutorial's four, and the
 * counters tickets read start at zero. The small moments' clocks have not
 * started (each starts on the first tick once the counter is past its
 * threshold), no fly or rush is waiting, and no drip is on its way.
 */
function schema3to4(h: Record<string, unknown>): Record<string, unknown> {
  return {
    ...h,
    schema: 4,
    // the four sources of schema 4: milestones, zones, tickets, finds
    starsBy: [0, 0, 0, 0],
    milestone: 0,
    perks: [],
    chains: [],
    pops: [],
    chainSeq: 0,
    finds: [],
    findMark: [],
    findAt: [],
    forkDry: 0,
    tipsMc: 0,
    rail: [],
    deck: TICKETS.map((_, k) => k),
    ticketState: new Array<number>(TICKETS.length).fill(0),
    swapAt: -1,
    plucked: 0,
    poured: 0,
    bought: 0,
    tilesMine: 0,
    momentLeft: MOMENTS.map(() => -1),
    momentN: MOMENTS.map(() => 0),
    fly: 0,
    flyU: 0,
    flyV: 0,
    flyMc: 0,
    rush: 0,
    dripTiles: [],
    dripLeft: 0,
  };
}

/**
 * Within schema 4: the ticket table was reordered during schema 5 (the party
 * orders of M5a), and a schema 4 save names its tickets by their place in the
 * table as it was (content/retired.ts, TICKETS_AT_4). Each is found again by its
 * id, or, for a row that has left the table, by the row printed in its place.
 * The deck still to deal follows today's order. A ticket on the rail whose row
 * was replaced goes back to the top of the deck, to print again as the row it is
 * now; done, gone or in the deck, a ticket keeps its state, and each done paid
 * the one star every ticket paid then. A header that does not hold a schema 4
 * deck is left as it is, for restoreState to judge.
 */
function retable4(h: Record<string, unknown>): Record<string, unknown> {
  const n = TICKETS_AT_4.length;
  if (!Array.isArray(h.deck) || !Array.isArray(h.rail) || !Array.isArray(h.ticketState) || h.ticketState.length !== n) return h;
  const to = TICKETS_AT_4.map((id) => TICKETS.findIndex((t) => t.id === (TICKETS_REPLACED[id] ?? id)));
  const at = (k: unknown): number => (typeof k === 'number' && Number.isInteger(k) && k >= 0 && k < n ? to[k] : -1);
  if (to.some((j) => j < 0) || new Set(to).size !== TICKETS.length || (h.deck as unknown[]).some((k) => at(k) < 0)) return h;
  if ((h.rail as unknown[]).some((t) => !t || typeof t !== 'object' || at((t as { k?: unknown }).k) < 0)) return h;
  const replaced = (k: number): boolean => TICKETS_REPLACED[TICKETS_AT_4[k]] !== undefined;
  const rail = h.rail as { k: number }[];
  const state = new Array<unknown>(TICKETS.length).fill(0);
  (h.ticketState as unknown[]).forEach((v, k) => (state[to[k]] = v));
  return {
    ...h,
    rail: rail.filter((t) => !replaced(t.k)).map((t) => ({ ...t, k: to[t.k] })),
    deck: [...rail.filter((t) => replaced(t.k)).map((t) => to[t.k]), ...(h.deck as number[]).map((k) => to[k]).sort((a, b) => a - b)],
    ticketState: state,
    ticketPaid: state.map((v) => (v === TICKET_DONE ? TICKET_STARS_AT_4 : 0)),
  };
}

/**
 * Schema 4 to 5: the fan, the flies and the end of the shift arrived. Nobody
 * had the fan or the flies yet: the fan is cool, no gust is on its way and
 * none has been called; the swarm carries nothing and no flag stands. Last
 * Call, the last sprinkle and the bell have not happened: a save already past
 * one of them catches up on the first tick (endgame.ts), as a game would have
 * at that tick.
 */
function schema4to5(h: Record<string, unknown>): Record<string, unknown> {
  return {
    ...h,
    schema: 5,
    fanCd: 0,
    gust: null,
    gusts: 0,
    swarmAcc: 0,
    flag: null,
    lastCall: -1,
    lastOne: -1,
    endTick: -1,
    review: 0,
  };
}

/**
 * Schema 5 to 6: the progress record arrived. What came before the save is not
 * known, so the record starts empty, and the next tick samples where the shift
 * is (the receipt draws from the full donut at the start of the shift). A save
 * already past the bell gets the bell's own pair, which ends every record.
 */
function schema5to6(h: Record<string, unknown>): Record<string, unknown> {
  const endTick = typeof h.endTick === 'number' ? h.endTick : -1;
  return {
    ...h,
    schema: 6,
    prog: endTick >= 0 ? [endTick, 0] : [],
    progEvery: PROG_TICKS,
    // the receipt's numbers at the bell were not kept: those at the save are the nearest there are
    endStats: endTick >= 0 ? [h.earned, h.money, (h.p as Record<string, unknown> | undefined)?.dist] : [],
  };
}

/**
 * Schema 6 to 7: achievements, the Staff Party Fund and the Second Helping
 * arrived. The achievements a save has already earned are given as it loads,
 * quietly (restoreState): no ceremony for what happened before them. The
 * largest chain was not kept: it counts as one piece if a chain has burnt out,
 * which earns the first chain's plaque and leaves the big one to a new chain.
 * Perks held count as taken, none as put back. The fund opens on the first tick
 * if the catalog is already bought out, and its decorations go up as they would
 * have. A first shift keeps no stars from an earlier one.
 */
function schema6to7(h: Record<string, unknown>): Record<string, unknown> {
  const burning = Array.isArray(h.chains) ? h.chains.length : 0;
  const started = typeof h.chainSeq === 'number' ? h.chainSeq : 0;
  return {
    ...h,
    schema: 7,
    starsBy: Array.isArray(h.starsBy) ? [...(h.starsBy as unknown[]), 0] : h.starsBy,
    ach: {},
    bigChain: started > burning ? 1 : 0,
    perksTaken: Array.isArray(h.perks) ? h.perks.length : 0,
    perksBack: 0,
    fundAt: -1,
    party: 0,
  };
}

/**
 * Schema 7 to 8: the Staff Party Fund became a sink. Under schema 7 the fund
 * was the money in hand once the catalog was bought out (nothing was taken),
 * and the money box showed it as the fund: so an open fund takes that money as
 * its total, and the money in hand becomes 0, which is what the player saw.
 * The receipt's money left at the bell stays as it was printed.
 */
function schema7to8(h: Record<string, unknown>): Record<string, unknown> {
  const open = typeof h.fundAt === 'number' && h.fundAt >= 0;
  return {
    ...h,
    schema: 8,
    money: open ? 0 : h.money,
    fund: open ? h.money : 0,
  };
}

/**
 * Schema 8 to 9: a ticket on the rail holds what it asks for, since one whose
 * own target is gone for good is printed for something else of its kind, and
 * each ticket done the stars it paid. Every ticket under schema 8 was printed
 * for what its row asks and paid its row's stars.
 */
function schema8to9(h: Record<string, unknown>): Record<string, unknown> {
  const rail = Array.isArray(h.rail)
    ? h.rail.map((t: unknown) => {
        if (!t || typeof t !== 'object') return t;
        const r = t as Record<string, unknown>;
        const k = r.k;
        const ok = typeof k === 'number' && Number.isInteger(k) && k >= 0 && k < TICKETS.length;
        return { ...r, count: ok ? TICKETS[k].count : 0, zone: ok ? ROW_ZONE[k] : 0, variant: ok ? ROW_VARIANT[k] : 0 };
      })
    : h.rail;
  const state = Array.isArray(h.ticketState) ? (h.ticketState as unknown[]) : [];
  return {
    ...h,
    schema: 9,
    rail,
    // a schema 4 save has them already (retable4): its tickets paid what they paid then
    ticketPaid: Array.isArray(h.ticketPaid) ? h.ticketPaid : TICKETS.map((t, k) => (state[k] === TICKET_DONE ? t.stars : 0)),
  };
}

/**
 * The deck's rows whose order changed with schema 10: the hand orders of 200
 * and 300 became tile orders of 10 and 30 (LG-6), and the find orders at
 * 712,000 and 2,790,000 tile orders of 15 and 25 (LG-8: a find order waits for
 * the fork's needle, which now arrives at 16%), all in the same places.
 */
export const REPRINTED_AT_10: readonly number[] = ['tiles10', 'tiles15', 'tiles25', 'tiles30'].map((id) => TICKETS.findIndex((t) => t.id === id));

/**
 * Schema 9 to 10: one of those rows on the rail was printed as a hand order
 * or a find order; it goes back to the top of the deck and prints again, as a
 * tile order, on the first tick (its point has come, and its slot is free).
 * Done, gone or still in the deck, nothing about it changes: the stars it paid
 * were the plain one either way. (The busbots' fourth speed level, which went
 * with this schema, is paid back by recountLevels, as every lost level is.)
 */
function schema9to10(h: Record<string, unknown>): Record<string, unknown> {
  const isOld = (t: unknown): boolean => !!t && typeof t === 'object' && REPRINTED_AT_10.includes((t as { k?: unknown }).k as number);
  let out: Record<string, unknown> = { ...h, schema: 10 };
  if (Array.isArray(h.rail) && Array.isArray(h.deck)) {
    const back = (h.rail as unknown[]).filter(isOld).map((t) => (t as { k: number }).k);
    out = { ...out, rail: (h.rail as unknown[]).filter((t) => !isOld(t)), deck: [...back, ...(h.deck as unknown[])] };
  }
  return out;
}

/** Schema 10 to 11: there is a second order (content/plates.ts); every shift before it was on the donut. */
function schema10to11(h: Record<string, unknown>): Record<string, unknown> {
  return { ...h, schema: 11, plate: PLATE_DONUT };
}

/**
 * Catalog rows that lost levels since the save was written (content/retired.ts):
 * a row bought past its last level keeps the last level, and the money paid for
 * the levels that went comes back, at what the last build of the save's schema
 * charged for them. It comes back into the pocket, or into the Staff Party Fund
 * when the fund is open (an open fund takes all the money in hand). Each level
 * paid back is a purchase undone, so the purchases counter goes down with it (a
 * ticket counting purchases never counts from above it); and a ticket on the rail
 * that waits for a level the row no longer reaches goes back to the top of the
 * deck, to print again when it can. A row past more levels than the table knows
 * is left as it is, and restoreState refuses it ('levels').
 */
export function recountLevels(h: Record<string, unknown>, fromSchema: number): Record<string, unknown> {
  const retired = RETIRED_LEVELS[fromSchema];
  const levels = h.levels;
  if (!retired || !levels || typeof levels !== 'object' || Array.isArray(levels) || typeof h.money !== 'number') return h;
  const lv = { ...(levels as Record<string, unknown>) };
  let refund = 0;
  let lost = 0;
  for (const [id, prices] of Object.entries(retired)) {
    const n = lv[id];
    const idx = findItem(id);
    if (idx < 0 || typeof n !== 'number' || !Number.isInteger(n)) continue;
    const last = levelCount(CATALOG[idx]);
    if (n <= last || n - last > prices.length) continue;
    for (let k = 0; k < n - last; k++) refund += Math.round(prices[k] * 100_000);
    lost += n - last;
    lv[id] = last;
  }
  if (lost === 0) return h;
  const out: Record<string, unknown> = { ...h, levels: lv };
  const fundOpen = typeof h.fundAt === 'number' && h.fundAt >= 0 && typeof h.fund === 'number';
  if (fundOpen) out.fund = (h.fund as number) + refund;
  else out.money = h.money + refund;
  const bought = typeof h.bought === 'number' ? Math.max(0, h.bought - lost) : h.bought;
  out.bought = bought;
  if (Array.isArray(h.rail) && Array.isArray(h.deck)) {
    const owned = (k: number): boolean => TICKET_NEEDS[k] < 0 || ((lv[CATALOG[TICKET_NEEDS[k]].id] as number | undefined) ?? 0) >= TICKETS[k].needs![1];
    const rows = (t: unknown): number => (t && typeof t === 'object' ? (t as { k?: unknown }).k : -1) as number;
    const known = (k: number): boolean => Number.isInteger(k) && k >= 0 && k < TICKETS.length;
    const rail = (h.rail as unknown[]).filter((t) => !known(rows(t)) || owned(rows(t)));
    const back = (h.rail as unknown[]).filter((t) => known(rows(t)) && !owned(rows(t))).map(rows);
    out.rail = rail.map((t) => {
      const k = rows(t);
      if (!known(k) || TICKETS[k].kind !== 'buy' || typeof bought !== 'number') return t;
      const r = t as Record<string, unknown>;
      return typeof r.base === 'number' && r.base > bought ? { ...r, base: bought } : t;
    });
    out.deck = [...back, ...(h.deck as unknown[])];
  }
  return out;
}

/**
 * Perks whose price rose since an older save was written can cost more, together,
 * than the stars the save has earned. Then the dearest are put back (the later
 * in the table first, between two at one price) until the rest fit: a perk put
 * back returns its stars, as putting it back at the Pass does, and can be taken
 * again. A perk this build does not know, or stars that are not a list of
 * numbers, or a perk held twice, are left for restoreState to refuse.
 */
export function refitPerks(h: Record<string, unknown>): Record<string, unknown> {
  if (!Array.isArray(h.perks) || !Array.isArray(h.starsBy) || !h.starsBy.every((x) => typeof x === 'number')) return h;
  const held = (h.perks as unknown[]).map((id) => (typeof id === 'string' ? perkIndex(id) : -1));
  if (held.some((i) => i < 0) || new Set(held).size !== held.length) return h;
  let earned = 0;
  for (const x of h.starsBy as number[]) earned += x;
  let spent = 0;
  for (const i of held) spent += PERKS[i].price;
  if (spent <= earned) return h;
  const order = held.slice().sort((a, b) => PERKS[b].price - PERKS[a].price || b - a);
  const back = new Set<number>();
  for (const i of order) {
    if (spent <= earned) break;
    back.add(i);
    spent -= PERKS[i].price;
  }
  return {
    ...h,
    perks: held.filter((i) => !back.has(i)).map((i) => PERKS[i].id),
    perksBack: typeof h.perksBack === 'number' ? h.perksBack + back.size : h.perksBack,
  };
}

/**
 * Bring an older header up to the current format and schema. Format 1 (the
 * toy) had no catalog, colonies, debt or Time Clock: they start empty, exactly
 * as they would have in a new game. Each later schema step adds what arrived
 * with it, as a new game would have it. Returns the header and the format it
 * came from.
 */
export function migrateHeader(raw: unknown): { header: SaveHeader; from: number; fromSchema: number } {
  if (!raw || typeof raw !== 'object') throw new SaveError('header');
  let h = raw as Record<string, unknown>;
  const from = h.format;
  if (from === 1) {
    const p = (h.p && typeof h.p === 'object' ? h.p : {}) as Record<string, unknown>;
    h = {
      ...h,
      format: SAVE_FORMAT,
      schema: 2,
      p: { ...p, lastUse: -1_000_000, load: 0, stepE: 0, stepS: 0 },
      colonies: [],
      levels: {},
      debt: 0,
      act: new Array<number>(ACT_COUNT).fill(0),
      toolWork: new Array<number>(6).fill(0),
      hist: new Array<number>(HIST_LEN * H_W).fill(0),
      histN: 1,
    };
  } else if (from !== SAVE_FORMAT) {
    throw new SaveError('format', String(from));
  }
  const fromSchema = h.schema as number;
  if (h.schema === 2) h = schema2to3(h);
  if (h.schema === 3) h = schema3to4(h);
  else if (h.schema === 4) h = retable4(h);
  if (h.schema === 4) h = schema4to5(h);
  if (h.schema === 5) h = schema5to6(h);
  if (h.schema === 6) h = schema6to7(h);
  if (h.schema === 7) h = schema7to8(h);
  if (h.schema === 8) h = schema8to9(h);
  if (h.schema === 9) h = schema9to10(h);
  if (h.schema === 10) h = schema10to11(h);
  // then what content changes since the save ask of it; a save of this schema was written with
  // today's tables, and one that does not add up under them is refused (a change to a table that
  // would refuse it comes with a new schema and its step here)
  if (from === 1 || fromSchema < STATE_SCHEMA) {
    h = recountLevels(h, fromSchema);
    h = refitPerks(h);
  }
  return { header: h as unknown as SaveHeader, from: from as number, fromSchema };
}

/**
 * Why this build cannot read a header at all (a format, state schema or world
 * version it does not know), or null when it can try. A save this build cannot
 * read is kept and reported, never taken for damage.
 */
export function unreadable(raw: unknown): string | null {
  if (!raw || typeof raw !== 'object') return 'header';
  const h = raw as Record<string, unknown>;
  if (h.format !== 1 && h.format !== SAVE_FORMAT) return `format ${String(h.format)}`;
  if (h.format === SAVE_FORMAT && !MIGRATABLE_SCHEMAS.has(h.schema as number)) return `schema ${String(h.schema)}`;
  if (h.worldGen !== WORLD_GEN_VERSION || h.worldTable !== WORLD_TABLE_VERSION) return 'world version';
  return null;
}

/**
 * True for a header written by an earlier format or state schema than this
 * build's. Such a save that passes its sums and is still refused was not
 * damaged: it holds something this build no longer has, and says so.
 */
export function olderSave(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object') return false;
  const h = raw as Record<string, unknown>;
  return h.format === 1 || (h.format === SAVE_FORMAT && typeof h.schema === 'number' && h.schema < STATE_SCHEMA);
}

const num = (x: unknown, what: string): number => {
  if (typeof x !== 'number' || !Number.isFinite(x)) throw new SaveError('field', what);
  return x;
};
const nums = (x: unknown, n: number, what: string): number[] => {
  if (!Array.isArray(x) || x.length !== n) throw new SaveError('field', what);
  return x.map((v, i) => num(v, `${what}[${i}]`));
};
/** Accumulated fractional work (posts, busbots): never negative. */
const frac = (x: unknown, what: string): number => {
  const v = num(x, what);
  if (v < 0) throw new SaveError('field', what);
  return v;
};
/** Counts and currencies: whole numbers, never negative. */
const count = (x: unknown, what: string): number => {
  const v = num(x, what);
  if (v < 0 || !Number.isInteger(v)) throw new SaveError('field', what);
  return v;
};

/**
 * Rebuild a GameState from a header, the 64 region blobs and the per-tile flags.
 * Throws SaveError when anything is inconsistent; never returns a state that
 * breaks the counter's invariants.
 */
export function restoreState(world: World, raw: SaveHeader, regions: Uint8Array[], tileFlags: Uint8Array): GameState {
  const { header: h, from, fromSchema } = migrateHeader(raw);
  if (h.schema !== STATE_SCHEMA) throw new SaveError('schema', String(h.schema));
  if (h.worldGen !== WORLD_GEN_VERSION || h.worldTable !== WORLD_TABLE_VERSION) throw new SaveError('world version');
  if (h.seed !== world.seed) throw new SaveError('seed');
  if (regions.length !== REGIONS) throw new SaveError('regions', String(regions.length));
  if (tileFlags.length !== TILES) throw new SaveError('tile flags');

  const rem = new Uint16Array(GU * GV);
  for (let r = 0; r < REGIONS; r++) decodeRegion(world, rem, r, regions[r]);

  const lastAlive = num(h.lastAlive, 'lastAlive');
  if (lastAlive !== 0 && lastAlive !== 1) throw new SaveError('field', 'lastAlive');
  const lastOn = (rem[world.lastCell] >> world.lastSlot) & 1;
  if (lastOn !== lastAlive) throw new SaveError('last sprinkle');

  // Recount everything from the mask.
  const tileRem = new Uint16Array(TILES);
  const zoneRem = new Float64Array(ZONES.length + 1);
  let total = 0;
  for (let t = 0; t < TILES; t++) {
    const tj = t >>> TU_SHIFT;
    const ti = t & (TU - 1);
    let n = 0;
    for (let row = tj << TILE_SHIFT; row < (tj + 1) << TILE_SHIFT; row++) {
      const base = (row << GU_SHIFT) | (ti << TILE_SHIFT);
      for (let k = 0; k < 8; k++) n += popcount16(rem[base + k]);
    }
    total += n;
    if (lastOn && tileOfCell(world.lastCell) === t) n--;
    tileRem[t] = n;
    zoneRem[world.tileZone[t]] += n;
  }
  // A tile is finished exactly when nothing countable is left on it; tiles
  // that start empty are finished from the start and are not counted as work.
  const tileDone = tileFlags.slice();
  let finished = 0;
  for (let t = 0; t < TILES; t++) {
    const done = tileRem[t] === 0 ? 1 : 0;
    if (from === 1) tileDone[t] = (tileDone[t] & ~1) | done;
    else if ((tileDone[t] & 1) !== done) throw new SaveError('tile flags', `tile ${t}`);
    if (done && world.tileStart[t] > 0) finished++;
  }
  const tilesDone = from === 1 ? finished : count(h.tilesDone, 'tilesDone');
  if (tilesDone !== finished) throw new SaveError('tile flags', `${tilesDone} finished, mask says ${finished}`);

  const remaining = num(h.remaining, 'remaining');
  if (total !== remaining) throw new SaveError('counter', `mask holds ${total}, counter says ${remaining}`);
  if (remaining > TOTAL_SPRINKLES || remaining < 0) throw new SaveError('counter');
  const removedBy = nums(h.removedBy, SRC_COUNT, 'removedBy').map((v, i) => count(v, `removedBy[${i}]`));
  let removed = 0;
  for (const x of removedBy) removed += x;
  if (removed + remaining !== TOTAL_SPRINKLES) throw new SaveError('removed', `${removed} + ${remaining}`);

  const p = h.p;
  if (!p || typeof p !== 'object') throw new SaveError('field', 'p');
  const player: PlayerState = {
    u: num(p.u, 'p.u'),
    v: num(p.v, 'p.v'),
    ve: num(p.ve, 'p.ve'),
    vs: num(p.vs, 'p.vs'),
    yaw: num(p.yaw, 'p.yaw'),
    aimYaw: num(p.aimYaw, 'p.aimYaw'),
    aimPitch: num(p.aimPitch, 'p.aimPitch'),
    hop: num(p.hop, 'p.hop'),
    hopVel: num(p.hopVel, 'p.hopVel'),
    tool: num(p.tool, 'p.tool'),
    cd: num(p.cd, 'p.cd'),
    dist: num(p.dist, 'p.dist'),
    prevButtons: num(p.prevButtons, 'p.prevButtons'),
    lastUse: num(p.lastUse, 'p.lastUse'),
    load: num(p.load, 'p.load'),
    stepE: num(p.stepE, 'p.stepE'),
    stepS: num(p.stepS, 'p.stepS'),
    rideYaw: num(p.rideYaw, 'p.rideYaw'),
    rideV: num(p.rideV, 'p.rideV'),
    travelT: count(p.travelT, 'p.travelT'),
    travelU: num(p.travelU, 'p.travelU'),
    travelV: num(p.travelV, 'p.travelV'),
    travelKind: num(p.travelKind, 'p.travelKind'),
  };
  if (player.travelT > Math.max(TRAVEL.tubeTicks, TRAVEL.zipTicks)) throw new SaveError('field', 'p.travelT');
  if (player.travelKind !== 0 && player.travelKind !== 1) throw new SaveError('field', 'p.travelKind');

  // The catalog: levels by id, inside each item's range; certificates and zone
  // flags must agree.
  if (!h.levels || typeof h.levels !== 'object' || Array.isArray(h.levels)) throw new SaveError('field', 'levels');
  const levels = new Uint8Array(CATALOG.length);
  for (const [id, lv] of Object.entries(h.levels)) {
    const idx = findItem(id);
    if (idx < 0) throw new SaveError('levels', `unknown item ${id}`);
    const n = count(lv, `levels.${id}`);
    if (n > levelCount(CATALOG[idx])) throw new SaveError('levels', `${id} at ${n}`);
    levels[idx] = n;
  }
  const certItem = CATALOG[catalogIndex(CERT_ITEM)];
  const certs = levels[catalogIndex(CERT_ITEM)];
  const zoneCert = Uint8Array.from(nums(h.zoneCert, ZONES.length + 1, 'zoneCert'));
  for (let z = 0; z <= ZONES.length; z++) {
    let want = z === 1 ? 1 : 0;
    for (let k = 0; k < certs; k++) if (certItem.zones![k] === z) want = 1;
    if (zoneCert[z] !== want) throw new SaveError('certificates', `zone ${z}`);
  }
  // Gold Stars: the milestone cursor never runs ahead of the counter and its stars match it;
  // the zone stars match the zones finished; the perks held cost no more than was earned.
  const starsBy = nums(h.starsBy, STAR_SOURCES.length, 'starsBy').map((v, i) => count(v, `starsBy[${i}]`));
  const milestone = count(h.milestone, 'milestone');
  const removedNow = TOTAL_SPRINKLES - remaining;
  let passed = 0;
  let milestoneStars = 0;
  while (passed < MILESTONE_ORDER.length && MILESTONE_ORDER[passed].at <= removedNow) passed++;
  if (milestone > passed) throw new SaveError('milestone', `${milestone} reached, the counter allows ${passed}`);
  for (let k = 0; k < milestone; k++) milestoneStars += MILESTONE_ORDER[k].def.stars;
  if (starsBy[0] !== milestoneStars) throw new SaveError('stars', `${starsBy[0]} from milestones, ${milestoneStars} expected`);
  let zonesDone = 0;
  for (let z = 1; z <= ZONES.length; z++) if (zoneRem[z] === 0 && world.zoneStart[z] > 0) zonesDone++;
  if (fromSchema < 4) starsBy[1] = ZONE_STARS * zonesDone;
  else if (starsBy[1] !== ZONE_STARS * zonesDone) throw new SaveError('stars', `${starsBy[1]} from zones, ${zonesDone} zones finished`);
  if (!Array.isArray(h.perks)) throw new SaveError('field', 'perks');
  const perks = new Uint8Array(PERKS.length);
  let spent = 0;
  for (const id of h.perks) {
    const i = typeof id === 'string' ? perkIndex(id) : -1;
    if (i < 0 || perks[i] === 1) throw new SaveError('perks', `perk ${String(id)}`);
    perks[i] = 1;
    spent += PERKS[i].price;
  }
  let earnedStars = 0;
  for (const x of starsBy) earnedStars += x;
  if (spent > earnedStars) throw new SaveError('perks', `${spent} stars held in perks, ${earnedStars} earned`);

  // Popping candy: every planned pop is a vein cell, due now or later, on a chain that is burning;
  // each chain has exactly as many pops planned as it has pieces left.
  const tick = num(h.tick, 'tick');
  const chainSeq = count(h.chainSeq, 'chainSeq');
  if (!Array.isArray(h.chains) || !Array.isArray(h.pops)) throw new SaveError('field', 'chains');
  const chains: Chain[] = h.chains.map((c, k) => {
    const src = count(c.src, `chains[${k}].src`);
    if (src >= SRC_COUNT) throw new SaveError('field', `chains[${k}].src`);
    return { id: count(c.id, `chains[${k}].id`), src, left: count(c.left, `chains[${k}].left`), pieces: count(c.pieces, `chains[${k}].pieces`), removed: count(c.removed, `chains[${k}].removed`), mc: count(c.mc, `chains[${k}].mc`) };
  });
  const pops: Pop[] = h.pops.map((p, k) => ({ at: count(p.at, `pops[${k}].at`), cell: count(p.cell, `pops[${k}].cell`), chain: count(p.chain, `pops[${k}].chain`) }));
  const left = new Map<number, number>();
  for (const c of chains) {
    if (c.id >= chainSeq || left.has(c.id) || c.left < 1) throw new SaveError('chains', `chain ${c.id}`);
    left.set(c.id, c.left);
  }
  for (const p of pops) {
    const n = left.get(p.chain);
    if (n === undefined || p.cell >= CELLS || !isCandyCell(world, p.cell) || p.at < tick) throw new SaveError('chains', `pop at cell ${p.cell}`);
    left.set(p.chain, n - 1);
  }
  for (const [id, n] of left) if (n !== 0) throw new SaveError('chains', `chain ${id} has ${n} pops missing or extra`);

  // Finds: a find is uncovered exactly when every sprinkle over it is gone (nothing is put back);
  // a 'seen' or 'reported' marker needs an uncovered find; the Hair is never marked; the find
  // stars are those of the finds picked up, each picked up at a tick of this shift.
  const nf = FINDS.length;
  let finds: Uint8Array;
  let findMark: Uint8Array;
  let findAt: Float64Array;
  if (fromSchema < 4) {
    finds = new Uint8Array(nf);
    for (let k = 0; k < nf; k++) finds[k] = coverClearIn(rem, world.finds[k].cell) ? FIND_OUT : FIND_BURIED;
    findMark = new Uint8Array(nf);
    findAt = new Float64Array(nf);
  } else {
    finds = Uint8Array.from(nums(h.finds, nf, 'finds').map((v, k) => count(v, `finds[${k}]`)));
    findMark = Uint8Array.from(nums(h.findMark, nf, 'findMark').map((v, k) => count(v, `findMark[${k}]`)));
    findAt = Float64Array.from(nums(h.findAt, nf, 'findAt').map((v, k) => count(v, `findAt[${k}]`)));
  }
  let findStars = 0;
  for (let k = 0; k < nf; k++) {
    const st = finds[k];
    const mark = findMark[k];
    if (st > FIND_TAKEN || mark > MARK_LAST_CALL) throw new SaveError('finds', `find ${k}`);
    if ((st !== FIND_BURIED) !== coverClearIn(rem, world.finds[k].cell)) throw new SaveError('finds', `find ${k} uncovered: ${st !== FIND_BURIED}`);
    if (st === FIND_BURIED && mark !== MARK_NONE && mark !== MARK_PINNED && mark !== MARK_LAST_CALL) throw new SaveError('finds', `find ${k} marked unseen`);
    if (k === HAIR_INDEX && mark !== MARK_NONE) throw new SaveError('finds', 'the Hair is marked');
    if ((st === FIND_TAKEN) !== (findAt[k] > 0) || findAt[k] > tick) throw new SaveError('finds', `find ${k} picked up at ${findAt[k]}`);
    if (st === FIND_TAKEN) findStars += FINDS[k].stars;
  }
  if (fromSchema >= 4 && starsBy[3] !== findStars) throw new SaveError('stars', `${starsBy[3]} from finds, ${findStars} expected`);
  const forkDry = count(h.forkDry, 'forkDry');
  const tipsMc = count(h.tipsMc, 'tipsMc');
  if (tipsMc > count(h.earned, 'earned')) throw new SaveError('field', 'tipsMc');

  // Order tickets: an open ticket is either on the rail or in the deck, once; a ticket done or
  // replaced is in neither. The rail holds no more than it ever can, each ticket printed at a tick
  // of this shift, in a certified zone, with what it waits for owned, the tutorial's in order. The
  // counters agree with what they count, and a ticket's counter has not gone back past its print.
  // What a ticket asks for is no more than its row's count, and a colour ticket's colour is one of
  // its certified zone's (another than its row's only when printed for something else, which pays
  // the plain star). The ticket stars are those the tickets done paid: each its row's or the plain.
  const plucked = count(h.plucked, 'plucked');
  const poured = count(h.poured, 'poured');
  const bought = count(h.bought, 'bought');
  const tilesMine = count(h.tilesMine, 'tilesMine');
  let byPlayer = 0;
  for (let src = 0; src < SRC_COUNT; src++) if (isPlayerSource(src)) byPlayer += removedBy[src];
  let levelSum = 0;
  for (const lv of levels) levelSum += lv;
  if (plucked > removedBy[0] || poured > byPlayer || bought > levelSum || tilesMine > tilesDone) throw new SaveError('tickets', 'counters');
  const counters = { plucked, poured, bought, tilesMine, removedBy, finds };
  const nt = TICKETS.length;
  const ticketState = Uint8Array.from(nums(h.ticketState, nt, 'ticketState').map((v, k) => count(v, `ticketState[${k}]`)));
  if (!Array.isArray(h.deck) || !Array.isArray(h.rail)) throw new SaveError('field', 'tickets');
  const placed = new Uint8Array(nt);
  const deck = h.deck.map((v: unknown, i: number) => count(v, `deck[${i}]`));
  for (const k of deck) {
    if (k >= nt || placed[k] !== 0) throw new SaveError('tickets', `deck holds ${k}`);
    placed[k] = 1;
  }
  if (h.rail.length > RAIL_MAX) throw new SaveError('tickets', `${h.rail.length} on the rail`);
  const rail: RailTicket[] = h.rail.map((t: RailTicket, i: number) => {
    const r: RailTicket = {
      k: count(t.k, `rail[${i}].k`),
      at: count(t.at, `rail[${i}].at`),
      tip: count(t.tip, `rail[${i}].tip`),
      base: count(t.base, `rail[${i}].base`),
      got: count(t.got, `rail[${i}].got`),
      count: count(t.count, `rail[${i}].count`),
      zone: count(t.zone, `rail[${i}].zone`),
      variant: count(t.variant, `rail[${i}].variant`),
    };
    if (r.k >= nt || placed[r.k] !== 0 || r.at > tick) throw new SaveError('tickets', `rail[${i}]`);
    placed[r.k] = 1;
    const def = TICKETS[r.k];
    if (r.count < 1 || r.count > def.count) throw new SaveError('tickets', `rail[${i}] asks for ${r.count}`);
    if (def.kind === 'colour') {
      if (r.zone < 1 || r.zone > ZONES.length || r.variant >= TOPPINGS[ZONES[r.zone - 1].topping].variants.length) throw new SaveError('tickets', `rail[${i}] colour ${r.zone}, ${r.variant}`);
    } else if (r.zone !== 0 || r.variant !== 0) throw new SaveError('tickets', `rail[${i}] zone ${r.zone}, ${r.variant}`);
    if (def.tutorial && r.count !== def.count) throw new SaveError('tickets', `rail[${i}] tutorial asks for ${r.count}`);
    const c = counterIn(counters, r.k);
    if (c >= 0 ? r.base > c || r.got !== 0 : r.base > (def.kind === 'chain' ? chainSeq : 0)) throw new SaveError('tickets', `rail[${i}] counted ${r.base}, ${r.got}`);
    if (def.kind === 'colour' && (zoneCert[r.zone] !== 1 || r.got > world.zoneStart[r.zone] - zoneRem[r.zone])) throw new SaveError('tickets', `rail[${i}] colour`);
    if (def.kind === 'chain' && r.got > world.veinCells) throw new SaveError('tickets', `rail[${i}] chain`);
    if (TICKET_NEEDS[r.k] >= 0 && levels[TICKET_NEEDS[r.k]] < def.needs![1]) throw new SaveError('tickets', `rail[${i}] needs ${def.needs![0]}`);
    if (def.tutorial) for (let j = 0; j < r.k; j++) if (TICKETS[j].tutorial && ticketState[j] === TICKET_OPEN) throw new SaveError('tickets', `rail[${i}] before the tutorial's ${j}`);
    return r;
  });
  const ticketPaid = Uint8Array.from(nums(h.ticketPaid, nt, 'ticketPaid').map((v, k) => count(v, `ticketPaid[${k}]`)));
  let ticketStars = 0;
  for (let k = 0; k < nt; k++) {
    const st = ticketState[k];
    if (st > TICKET_GONE || (st === TICKET_OPEN) !== (placed[k] !== 0)) throw new SaveError('tickets', `ticket ${k}`);
    const paid = ticketPaid[k];
    if (st === TICKET_DONE ? paid !== TICKETS[k].stars && paid !== PLAIN_STARS : paid !== 0) throw new SaveError('tickets', `ticket ${k} paid ${paid}`);
    ticketStars += paid;
  }
  if (starsBy[2] !== ticketStars) throw new SaveError('stars', `${starsBy[2]} from tickets, ${ticketStars} expected`);
  const swapAt = num(h.swapAt, 'swapAt');
  if (!Number.isInteger(swapAt) || swapAt < -1 || swapAt > tick) throw new SaveError('field', 'swapAt');

  // Small moments: a clock is -1 until the counter has passed its moment's threshold (a save from
  // before them has every clock at -1: they start on the first tick), then no more than the moment's
  // longest spacing. A fly waits on the frosting of a certified zone once its clock has started, with a
  // tip to leave, or there is none (at 0, 0, with none); the rush waits or not, once its clock has started.
  const momentLeft = Float64Array.from(nums(h.momentLeft, MOMENTS.length, 'momentLeft'));
  for (let k = 0; k < MOMENTS.length; k++) {
    const v = momentLeft[k];
    if (v === -1) continue;
    if (!(v >= 0 && v <= momentLeftMax(k)) || removedNow < MOMENTS[k].from) throw new SaveError('field', `momentLeft[${k}]`);
  }
  const momentN = Float64Array.from(nums(h.momentN, MOMENTS.length, 'momentN').map((v, k) => count(v, `momentN[${k}]`)));
  const fly = count(h.fly, 'fly');
  const flyU = num(h.flyU, 'flyU');
  const flyV = num(h.flyV, 'flyV');
  const flyMc = count(h.flyMc, 'flyMc');
  if (fly > 1) throw new SaveError('field', 'fly');
  if (fly === 0 ? flyU !== 0 || flyV !== 0 || flyMc !== 0 : momentLeft[MOMENT_FLY] < 0 || flyMc === 0 || !(flyU >= 0 && flyU < TAU && Math.abs(flyV) <= V_MAX) || zoneCert[world.tileZone[tileAt(flyU, flyV)]] !== 1) throw new SaveError('field', 'fly');
  const rush = count(h.rush, 'rush');
  if (rush > 1 || (rush === 1 && momentLeft[MOMENT_RUSH] < 0)) throw new SaveError('field', 'rush');
  // A drip on its way falls toward one to four distinct tiles in certified zones, the first within its
  // cluster's reach of the others, and lands within the fall's ticks; between drips there is none.
  const dripLeft = count(h.dripLeft, 'dripLeft');
  if (!Array.isArray(h.dripTiles)) throw new SaveError('field', 'dripTiles');
  const dripTiles = h.dripTiles.map((t, k) => count(t, `dripTiles[${k}]`));
  const dripP = MOMENTS[MOMENT_MUG].params;
  if (
    dripLeft === 0
      ? dripTiles.length !== 0
      : dripLeft > DRIP_FALL_TICKS ||
        momentLeft[MOMENT_MUG] < 0 ||
        dripTiles.length < 1 ||
        dripTiles.length > dripP.tiles ||
        new Set(dripTiles).size !== dripTiles.length ||
        dripTiles.some(
          (t) => t >= TILES || zoneCert[world.tileZone[t]] !== 1 || surfDist(tileCenterU(dripTiles[0]), tileCenterV(dripTiles[0]), tileCenterU(t), tileCenterV(t)) > dripP.clusterMetres,
        )
  )
    throw new SaveError('field', 'dripTiles');

  const derived = freshDerived();
  deriveStats(levels, derived, perks, finds);

  if (!Array.isArray(h.inlets) || h.inlets.length < 1) throw new SaveError('field', 'inlets');
  const inlets: Inlet[] = h.inlets.map((i, k) => ({ u: num(i.u, `inlets[${k}].u`), v: num(i.v, `inlets[${k}].v`), kind: num(i.kind, `inlets[${k}].kind`), acc: frac(i.acc, `inlets[${k}].acc`) }));
  if (inlets[0].kind !== 0) throw new SaveError('field', 'inlets[0]');
  for (let k = 1; k < inlets.length; k++) if (inlets[k].kind !== 1 && inlets[k].kind !== 2) throw new SaveError('field', `inlets[${k}].kind`);
  const placedInlets = inlets.filter((i) => i.kind === 1).length;
  if (placedInlets > Math.round(derived.inletPermits)) throw new SaveError('inlets', `${placedInlets} placed`);
  const posts = inlets.filter((i) => i.kind === 2).length;
  if (posts > postCap(derived)) throw new SaveError('inlets', `${posts} posts`);
  if (!Array.isArray(h.bots)) throw new SaveError('field', 'bots');
  const bots: BotState[] = h.bots.map((b, k) => {
    const block = num(b.block, `bots[${k}].block`);
    const kk = count(b.k, `bots[${k}].k`);
    if (!Number.isInteger(block) || block < -1 || block >= BLOCKS || kk > BLOCK_CELLS) throw new SaveError('field', `bots[${k}]`);
    const fill = frac(b.fill, `bots[${k}].fill`);
    const trip = frac(b.trip, `bots[${k}].trip`);
    const tripLen = frac(b.tripLen, `bots[${k}].tripLen`);
    // a hopper holds hopperSecs of sweeping; a trip under way is no longer than itself, and under an hour
    if (fill > BOT_TUNING.hopperSecs + 1e-6 || trip > tripLen || tripLen > 3600) throw new SaveError('field', `bots[${k}]`);
    return { block, k: kk, acc: frac(b.acc, `bots[${k}].acc`), fill, trip, tripLen };
  });
  if (bots.length > botCap(derived)) throw new SaveError('bots', `${bots.length} bots`);
  if (!Array.isArray(h.colonies)) throw new SaveError('field', 'colonies');
  const colonies: Colony[] = h.colonies.map((c, k) => ({ u: num(c.u, `colonies[${k}].u`), v: num(c.v, `colonies[${k}].v`), acc: num(c.acc, `colonies[${k}].acc`) }));
  if (colonies.length > colonyCap(derived)) throw new SaveError('colonies', `${colonies.length} placed`);
  const pourInlet = num(h.pourInlet, 'pourInlet');
  if (!Number.isInteger(pourInlet) || pourInlet < -1 || pourInlet >= inlets.length) throw new SaveError('field', 'pourInlet');
  const unloadInlet = num(h.unloadInlet, 'unloadInlet');
  if (!Number.isInteger(unloadInlet) || unloadInlet < -1 || unloadInlet >= inlets.length) throw new SaveError('field', 'unloadInlet');
  const hopperN = count(h.hopperN, 'hopperN');
  const hopperMc = count(h.hopperMc, 'hopperMc');
  if (hopperN === 0 && hopperMc !== 0) throw new SaveError('field', 'hopperMc');
  const money = count(h.money, 'money');

  // The fan: cooling for no longer than its slowest cooldown; a gust on its way only with the remote,
  // on the frosting, no longer and no wider than the remote can call, moving forward.
  const fanCd = frac(h.fanCd, 'fanCd');
  if (fanCd > STAT_DEFAULTS.fanCooldown + 1e-6 || (fanCd > 0 && derived.fanUnlocked < 1)) throw new SaveError('field', 'fanCd');
  const gust = h.gust === null ? null : readGust(h.gust, derived);
  const gusts = count(h.gusts, 'gusts');
  if (gust !== null && gusts === 0) throw new SaveError('field', 'gusts');
  // The swarm: a fraction carried, and a flag only with flag training, on the frosting.
  const swarmAcc = frac(h.swarmAcc, 'swarmAcc');
  if (swarmAcc >= 1) throw new SaveError('field', 'swarmAcc');
  let flag: Flag | null = null;
  if (h.flag !== null) {
    const f = h.flag as unknown as Record<string, unknown>;
    if (!f || typeof f !== 'object') throw new SaveError('field', 'flag');
    flag = { u: num(f.u, 'flag.u'), v: num(f.v, 'flag.v'), acc: frac(f.acc, 'flag.acc') };
    if (derived.fliesUnlocked < 1 || derived.flyFlag < 1 || !(flag.u >= 0 && flag.u < TAU) || Math.abs(flag.v) > V_MAX || flag.acc >= 1) throw new SaveError('field', 'flag');
  }
  // The end, in order: Last Call, the last sprinkle left alone (with nothing carried), the bell on a
  // clean donut and the review it gave. A save from before them catches up on its first tick.
  const lastCall = num(h.lastCall, 'lastCall');
  const lastOne = num(h.lastOne, 'lastOne');
  const endTick = num(h.endTick, 'endTick');
  const review = count(h.review, 'review');
  const tickOk = (t: number): boolean => Number.isInteger(t) && t >= -1 && t <= tick;
  if (!tickOk(lastCall)) throw new SaveError('field', 'lastCall');
  if (!tickOk(lastOne) || (lastOne >= 0 && (remaining > 1 || hopperN !== 0 || count(h.pouchN, 'pouchN') !== 0 || gust !== null))) throw new SaveError('field', 'lastOne');
  if (!tickOk(endTick) || (endTick >= 0 && (remaining !== 0 || lastOne < 0 || endTick < lastOne))) throw new SaveError('field', 'endTick');
  if (endTick < 0 ? review !== 0 : review !== (finds[HAIR_INDEX] === FIND_TAKEN ? 5 : 4)) throw new SaveError('field', 'review');
  const { prog, progEvery } = readProgress(h.prog, h.progEvery, tick, remaining, endTick);
  const endStats = readEndStats(h.endStats, endTick, count(h.earned, 'earned'), player.dist);
  // A first shift keeps no stars from an earlier one; a Second Helping keeps those of its perks.
  const mode = num(h.mode, 'mode');
  if (!MODES.includes(mode)) throw new SaveError('field', 'mode');
  const plate = num(h.plate, 'plate');
  if (!PLATES[plate]) throw new SaveError('field', 'plate');
  if (mode === MODE_FIRST && starsBy[STAR_KEPT] !== 0) throw new SaveError('stars', `${starsBy[STAR_KEPT]} kept on a first shift`);
  // Achievements: known ones, earned by now (or kept from an earlier shift); the largest chain, and
  // perks taken and put back; the fund opened only on a bought-out catalog, taking all the money in hand,
  // with a total only once open and no decoration its total has not reached.
  const ach = readAch(h.ach, tick);
  const bigChain = count(h.bigChain, 'bigChain');
  if (bigChain > 0 && chainSeq === 0) throw new SaveError('field', 'bigChain');
  const perksTaken = count(h.perksTaken, 'perksTaken');
  const perksBack = count(h.perksBack, 'perksBack');
  const fundAt = num(h.fundAt, 'fundAt');
  if (!tickOk(fundAt) || (fundAt >= 0 && !boughtOut({ mode, levels }))) throw new SaveError('field', 'fundAt');
  const fund = count(h.fund, 'fund');
  if ((fundAt < 0 && fund > 0) || (fundAt >= 0 && money > 0)) throw new SaveError('field', 'fund');
  const party = count(h.party, 'party');
  if (party > partyUp(fund)) throw new SaveError('field', 'party');

  const state: GameState = {
    schema: STATE_SCHEMA,
    seed: world.seed,
    mode,
    plate,
    tick: num(h.tick, 'tick'),
    awayTicks: num(h.awayTicks, 'awayTicks'),
    rng: Uint32Array.from(nums(h.rng, 4, 'rng')),
    rem,
    tileRem,
    tileDone,
    zoneRem,
    zoneCert,
    remaining,
    lastAlive,
    removedBy: Float64Array.from(removedBy),
    tilesDone,
    p: player,
    pouchN: count(h.pouchN, 'pouchN'),
    pouchMc: count(h.pouchMc, 'pouchMc'),
    pourAcc: num(h.pourAcc, 'pourAcc'),
    pourInlet,
    pourRunN: count(h.pourRunN, 'pourRunN'),
    pourRunMc: count(h.pourRunMc, 'pourRunMc'),
    hopperN,
    hopperMc,
    unloadInlet,
    unloadAcc: num(h.unloadAcc, 'unloadAcc'),
    unloadRunN: count(h.unloadRunN, 'unloadRunN'),
    unloadRunMc: count(h.unloadRunMc, 'unloadRunMc'),
    money,
    earned: count(h.earned, 'earned'),
    valueBy: Float64Array.from(nums(h.valueBy, SRC_COUNT, 'valueBy').map((v, i) => count(v, `valueBy[${i}]`))),
    inlets,
    colonies,
    bots,
    levels,
    debt: count(h.debt, 'debt'),
    act: Float64Array.from(nums(h.act, ACT_COUNT, 'act').map((v, i) => count(v, `act[${i}]`))),
    toolWork: Float64Array.from(nums(h.toolWork, 6, 'toolWork').map((v, i) => count(v, `toolWork[${i}]`))),
    hist: Float64Array.from(nums(h.hist, HIST_LEN * H_W, 'hist').map((v, i) => count(v, `hist[${i}]`))),
    histN: count(h.histN, 'histN'),
    starsBy: Float64Array.from(starsBy),
    milestone,
    perks,
    chains,
    pops,
    chainSeq,
    finds,
    findMark,
    findAt,
    forkDry,
    tipsMc,
    rail,
    deck,
    ticketState,
    ticketPaid,
    swapAt,
    plucked,
    poured,
    bought,
    tilesMine,
    momentLeft,
    momentN,
    fly,
    flyU,
    flyV,
    flyMc,
    rush,
    dripTiles,
    dripLeft,
    fanCd,
    gust,
    gusts,
    swarmAcc,
    flag,
    lastCall,
    lastOne,
    endTick,
    review,
    prog,
    progEvery,
    endStats,
    ach,
    bigChain,
    perksTaken,
    perksBack,
    fundAt,
    fund,
    party,
  };
  // a save from before the achievements gets those it has already earned, quietly
  if (fromSchema < 7) earnAchievements(state, null);
  return state;
}

/** Achievements by id: each one known, earned at a tick no later than the save's, or kept from an earlier shift. */
function readAch(raw: unknown, tick: number): Float64Array {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new SaveError('field', 'ach');
  const ach = new Float64Array(ACHIEVEMENTS.length);
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    const i = ACHIEVEMENTS.findIndex((a) => a.id === id);
    if (i < 0) throw new SaveError('field', `ach ${id}`);
    const at = num(v, `ach ${id}`);
    if (at !== ACH_KEPT && !(Number.isInteger(at) && at >= 1 && at <= tick + 1)) throw new SaveError('field', `ach ${id}`);
    ach[i] = at;
  }
  return ach;
}

/** The receipt's numbers at the bell: none before it; after it, wages and walking no more than there are now. */
function readEndStats(raw: unknown, endTick: number, earned: number, dist: number): number[] {
  if (!Array.isArray(raw) || raw.length !== (endTick >= 0 ? 3 : 0)) throw new SaveError('field', 'endStats');
  if (endTick < 0) return [];
  const e = count(raw[0], 'endStats[0]');
  const m = count(raw[1], 'endStats[1]');
  const d = num(raw[2], 'endStats[2]');
  if (e > earned || !(d >= 0 && d <= dist)) throw new SaveError('field', 'endStats');
  return [e, m, d];
}

/**
 * The progress record, read back. The stretch is a minute doubled a whole number
 * of times; the pairs fit the record, their ticks never go back and are not in
 * the future, the count left never rises and is never below what is left now,
 * and a record of a shift that has ended ends on the bell with none left.
 */
function readProgress(rawProg: unknown, rawEvery: unknown, tick: number, remaining: number, endTick: number): { prog: number[]; progEvery: number } {
  const progEvery = count(rawEvery, 'progEvery');
  let every = PROG_TICKS;
  while (every < progEvery && every < 2 ** 40) every *= 2;
  if (every !== progEvery) throw new SaveError('field', 'progEvery');
  if (!Array.isArray(rawProg) || rawProg.length % 2 !== 0 || rawProg.length > PROG_CAP * 2) throw new SaveError('field', 'prog');
  const prog = rawProg.map((v, i) => count(v, `prog[${i}]`));
  for (let i = 0; i < prog.length; i += 2) {
    const t = prog[i];
    const left = prog[i + 1];
    if (t > tick || left > TOTAL_SPRINKLES || left < remaining) throw new SaveError('field', 'prog');
    if (i > 0 && (t < prog[i - 2] || left > prog[i - 1])) throw new SaveError('field', 'prog');
  }
  if (endTick >= 0 && (prog.length < 2 || prog[prog.length - 2] !== endTick || prog[prog.length - 1] !== 0)) throw new SaveError('field', 'prog');
  return { prog, progEvery };
}

/** A gust on its way, read back: on the frosting, heading somewhere, no longer or wider than the remote can call. */
function readGust(raw: unknown, d: Derived): Gust {
  if (!raw || typeof raw !== 'object') throw new SaveError('field', 'gust');
  const g = raw as Record<string, unknown>;
  const gust: Gust = {
    u: num(g.u, 'gust.u'),
    v: num(g.v, 'gust.v'),
    yaw: num(g.yaw, 'gust.yaw'),
    left: frac(g.left, 'gust.left'),
    wid: frac(g.wid, 'gust.wid'),
    step: frac(g.step, 'gust.step'),
    bounced: count(g.bounced, 'gust.bounced'),
    n: count(g.n, 'gust.n'),
    mc: count(g.mc, 'gust.mc'),
  };
  if (
    d.fanUnlocked < 1 ||
    !(gust.u >= 0 && gust.u < TAU) ||
    Math.abs(gust.v) > V_MAX ||
    Math.abs(gust.yaw) > 4 * TAU ||
    gust.left <= 0 ||
    gust.left > d.gustLength + 1e-6 ||
    gust.wid <= 0 ||
    gust.wid > d.gustWidth + 1e-6 ||
    gust.step <= 0 ||
    gust.step > gust.left + d.gustLength ||
    gust.bounced > 1
  )
    throw new SaveError('field', 'gust');
  return gust;
}
