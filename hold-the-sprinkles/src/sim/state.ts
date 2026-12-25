// Game state: everything that is saved, hashed and replayed lives in GameState.
// Everything derived or transient (the generated world, derived stats, event
// queues, scratch buffers) lives beside it in Sim.

import { CATALOG } from '../content/catalog.ts';
import { FINDS } from '../content/finds.ts';
import { MOMENTS } from '../content/moments.ts';
import { ACHIEVEMENTS } from '../content/achievements.ts';
import { PERKS, STAR_SOURCES } from '../content/perks.ts';
import { PLATE_DONUT } from '../content/plates.ts';
import { TICKETS } from '../content/tickets.ts';
import { ZONES, HOUSE_SEED } from '../content/zones.ts';
import { SPAWN, passProp } from '../content/pass.ts';
import { STAT_DEFAULTS, type Derived } from '../content/stats.ts';
import { TOOL_TWEEZERS } from '../content/tools.ts';
import { wrapTau } from './dmath.ts';
import { R_MAJOR, R_TUBE, TILES, TOTAL_SPRINKLES } from './geom.ts';
import { rngSeed } from './hash.ts';
import { generateWorld, type World } from './worldgen.ts';

export const TICK_HZ = 60;
export const DT = 1 / TICK_HZ;
/**
 * Version of the GameState shape. 2: the economy (M2). 3: logistics and crew
 * (M3): the Glazier's heading, speed and hopper; travel; suction posts' work
 * (an inlet's unused 'load' became 'acc'); busbots. 4: the systems (M4): stars,
 * perks, popping candy, finds, tickets, the small moments. 5: the full arc
 * (M5): the fan and its gust, the swarm and its flag, Last Call, the last
 * sprinkle and the ending. 6: the progress record and the receipt's figures.
 * 7: achievements, the Staff Party Fund, and the stars a Second Helping keeps.
 * 8: the Staff Party Fund as a sink, with its own total, paid from the
 * buy-out on. 9: what each ticket on the rail asks for (its count, and a
 * colour ticket's zone and colour), since a ticket whose own target is gone
 * for good is printed for something else of its kind, and the stars each
 * ticket done paid. 10: no new field; the two mid-game hand orders (LG-6)
 * and the two early find orders (LG-8) became tile orders, so one of them on
 * the rail is printed again as its row asks now, and the busbots' speed has
 * three levels, not four (LG-7), so a save at the fourth keeps the third and
 * gets the fourth's price back. 11: which plate the shift is on (the stretch
 * goal's second order); every shift before it was on the donut.
 * serialize.ts migrates older shapes.
 */
export const STATE_SCHEMA = 11;

// Buttons in InputFrame.buttons
export const BTN_USE = 1;
export const BTN_SPRINT = 2;
export const BTN_HOP = 4;
export const BTN_FORK = 8;
/** Pouring is allowed this tick (auto-pour setting, or the interact key held). */
export const BTN_POUR = 16;
/** Call a gust from the ceiling fan (the Fan Remote), whatever is in hand. */
export const BTN_GUST = 32;

/** What the player's hands and feet are doing this tick. */
export interface InputFrame {
  /** Forward (+) / back (-), -1..1. */
  mf: number;
  /** Strafe right (+) / left (-), -1..1. */
  ms: number;
  /** Heading the player moves along, radians in the tangent plane. */
  yaw: number;
  /** Direction of the tool's aim ray. Equal to the camera's unless Steady Hands is active. */
  aimYaw: number;
  aimPitch: number;
  buttons: number;
}

export function neutralInput(yaw = 0): InputFrame {
  return { mf: 0, ms: 0, yaw, aimYaw: yaw, aimPitch: -0.6, buttons: BTN_POUR };
}

// Who removed a sprinkle. The first six match the tool ids.
export const SRC_TWEEZERS = 0;
export const SRC_BRUSH = 1;
export const SRC_SCRAPER = 2;
export const SRC_VAC = 3;
export const SRC_RIDE = 4;
export const SRC_FAN = 5;
export const SRC_FLIES = 6; // the swarm while it follows the player
export const SRC_ANTS = 7;
export const SRC_BOTS = 8;
export const SRC_POSTS = 9;
export const SRC_FLIES_PARKED = 10;
export const SRC_MOMENT = 11;
export const SRC_COUNT = 12;

/** True for sources that count as the player's own work (pillar 3 and its band). */
export function isPlayerSource(src: number): boolean {
  return src <= SRC_FLIES;
}

/** True for the crew's sources. The small moments are neither the player's nor the crew's: they count for nobody. */
export function isCrewSource(src: number): boolean {
  return src > SRC_FLIES && src < SRC_MOMENT;
}

// Groups the Time Clock and the payback estimate split rates into.
export const G_HAND = 0; // the tweezers
export const G_TOOLS = 1; // the player's other tools, and the swarm while it follows them
export const G_ANTS = 2;
export const G_BOTS = 3;
export const G_POSTS = 4;
export const G_FLIES = 5; // the swarm parked on a flag
export const G_OTHER = 6; // the small moments: they count for nobody
export const G_COUNT = 7;
const SRC_GROUP = [G_HAND, G_TOOLS, G_TOOLS, G_TOOLS, G_TOOLS, G_TOOLS, G_TOOLS, G_ANTS, G_BOTS, G_POSTS, G_FLIES, G_OTHER];
export function groupOf(src: number): number {
  return SRC_GROUP[src];
}

// What the player was doing in a tick, for the efficiency report.
export const ACT_WORK = 0; // using a tool (including short steps between patches)
export const ACT_WALK = 1;
export const ACT_POUR = 2;
export const ACT_FULL = 3; // waiting with a full pouch
export const ACT_IDLE = 4; // standing, shopping, reading
export const ACT_COUNT = 5;
/** Ticks after the last use of a tool that still count as working. */
export const WORK_GRACE = 90;

// History: a snapshot of the cumulative counters every HIST_TICKS, kept for
// HIST_LEN snapshots (ten minutes). Rates over any recent window are differences.
export const HIST_TICKS = 600;
export const HIST_LEN = 61;
/** Snapshot layout: activity ticks, work ticks per tool, removed per group, value per group. */
export const H_ACT = 0;
export const H_TOOL = H_ACT + ACT_COUNT;
export const H_REM = H_TOOL + 6;
export const H_VAL = H_REM + G_COUNT;
export const H_W = H_VAL + G_COUNT;

// The progress record, for the receipt's graph at the ending: how many sprinkles
// were left, sampled once each progEvery ticks of the shift clock (a minute to
// begin with) until the bell, whose own pair ends it. A record that reaches
// PROG_CAP pairs is thinned to every other pair and the stretch doubled, so it
// never grows past that however long a shift runs.
export const PROG_TICKS = 3600;
export const PROG_CAP = 1024;

export interface PlayerState {
  u: number;
  v: number;
  /** Velocity along +u and +v, metres per second. */
  ve: number;
  vs: number;
  yaw: number;
  aimYaw: number;
  aimPitch: number;
  /** Height above the glaze during a hop, and vertical speed. */
  hop: number;
  hopVel: number;
  tool: number;
  /** Seconds until the current tool can act again. */
  cd: number;
  /** Metres walked or driven in total. */
  dist: number;
  /** Buttons held last tick, for edge detection. */
  prevButtons: number;
  /** Tick at which the tool button was last held (for the activity split). */
  lastUse: number;
  /** Scraper: ticks for which the blade counts as loaded (it slows the walk). */
  load: number;
  /** Metres moved along +u and +v in the last tick (the scraper sweeps what the blade passed over). */
  stepE: number;
  stepS: number;
  /** The Glazier: its own heading (steered; the camera stays free) and its speed along it, m/s (negative in reverse). */
  rideYaw: number;
  rideV: number;
  /** Travel by tube or zipline: ticks left (0 when not travelling), where it ends, and how (0 tube, 1 zipline). */
  travelT: number;
  travelU: number;
  travelV: number;
  travelKind: number;
}

export interface Colony {
  u: number;
  v: number;
  /** Fractional sprinkles of work carried between crew updates. */
  acc: number;
}

export interface Inlet {
  u: number;
  v: number;
  /** 0 = the Pass chute, 1 = a placed tube inlet, 2 = a suction post. */
  kind: number;
  /** Suction posts: fractional sprinkles of work carried between crew updates (0 for other inlets). */
  acc: number;
}

/**
 * A busbot: the block of tiles it has been given, how far through its lanes it
 * is, and carried work; and its hopper: it sweeps until the hopper is full, then
 * drives to the nearest inlet to unload and back, sweeping nothing meanwhile.
 */
export interface BotState {
  /** Block id (see crew.ts), or -1 when it has none. */
  block: number;
  /** Cells of the block worked through, in lane order (0..BLOCK_CELLS). */
  k: number;
  acc: number;
  /** Seconds of sweeping in the hopper since it was last emptied (0..hopperSecs). */
  fill: number;
  /** Seconds left of the round trip to the inlet (0 while sweeping), and the trip's whole length. */
  trip: number;
  tripLen: number;
}

/**
 * A gust from the ceiling fan on its way (fan.ts): where its front is (the
 * middle of the front's line) and its heading in the tangent plane, the metres
 * it still has to run, its width and the metres it runs a tick; whether it has
 * come back from the frosting's edge; and what it has taken and paid so far.
 */
export interface Gust {
  u: number;
  v: number;
  yaw: number;
  left: number;
  wid: number;
  step: number;
  bounced: number;
  n: number;
  mc: number;
}

/** The flag the swarm is parked on (swarm.ts), and the swarm's work carried there. */
export interface Flag {
  u: number;
  v: number;
  acc: number;
}

export interface GameState {
  schema: number;
  seed: number;
  /** MODE_FIRST (the first shift, on the house donut), MODE_SECONDS (a Second Helping) or MODE_NO_CREW (one with the No Crew modifier). */
  mode: number;
  /** What is on the plate: PLATE_DONUT or PLATE_BAGEL (content/plates.ts). It is looked at and named by it; no rule asks. */
  plate: number;
  tick: number;
  /** Away time credited to the shift clock, in ticks. */
  awayTicks: number;
  rng: Uint32Array;

  // --- the donut ---
  /** Remaining sprinkles: 16 slot bits per cell. */
  rem: Uint16Array;
  /** Remaining count per tile (the protected last sprinkle is not counted). */
  tileRem: Uint16Array;
  /** Per tile: bit 0 = finished. */
  tileDone: Uint8Array;
  /** Remaining count per zone (index 1..10; the last sprinkle is not counted). */
  zoneRem: Float64Array;
  /** 1 when the zone's certification is held (index 1..10). */
  zoneCert: Uint8Array;
  /** Sprinkles left on the whole donut, the last one included. The counter. */
  remaining: number;
  lastAlive: number;
  /** Lifetime sprinkles removed per source. */
  removedBy: Float64Array;
  tilesDone: number;

  // --- the player ---
  p: PlayerState;
  /** Sprinkles in the pouch and what they are worth, in mc. */
  pouchN: number;
  pouchMc: number;
  /** Fractional sprinkles of pour progress carried between ticks. */
  pourAcc: number;
  /** Inlet being poured into (-1 when not pouring), and the count and value poured in this visit. */
  pourInlet: number;
  pourRunN: number;
  pourRunMc: number;
  /** The Glazier's hopper: sprinkles and their worth, mc. It goes where the Glazier goes. */
  hopperN: number;
  hopperMc: number;
  /** Inlet the hopper is unloading into (-1 when not), fractional progress, and this visit's count and value. */
  unloadInlet: number;
  unloadAcc: number;
  unloadRunN: number;
  unloadRunMc: number;

  // --- money ---
  /** Dollars in mc (thousandths of a cent). */
  money: number;
  /** Lifetime earnings in mc. */
  earned: number;
  /** Value of the sprinkles each source has removed (accrued at removal time), mc. */
  valueBy: Float64Array;

  // --- logistics ---
  /** The Pass chute first, then placed tube inlets and suction posts, in the order placed. */
  inlets: Inlet[];
  /** Ant colonies placed on the donut. */
  colonies: Colony[];
  /** Busbots, one per unit owned. */
  bots: BotState[];

  // --- the catalog ---
  /** Levels owned of every catalog item, in CATALOG order. */
  levels: Uint8Array;
  /** What is still owed for a certificate issued on credit, mc. Half of each payment goes to it. */
  debt: number;

  // --- the Time Clock ---
  /** Lifetime ticks spent in each activity (ACT_*), and working with each tool. */
  act: Float64Array;
  toolWork: Float64Array;
  /** Ring of snapshots (H_W numbers each) taken every HIST_TICKS; histN snapshots written so far. */
  hist: Float64Array;
  histN: number;

  // --- Gold Stars and perks ---
  /** Stars earned so far, by where they came from (STAR_SOURCES order). Spent stars stay counted here. */
  starsBy: Float64Array;
  /** How many milestones have been reached (an index into the milestones in the order they come). */
  milestone: number;
  /** Perks held, in PERKS order: 1 = held. What they cost is out of the stars until put back. */
  perks: Uint8Array;

  // --- popping candy ---
  /** Chains burning, and the pops planned for them (in the order planned). */
  chains: Chain[];
  pops: Pop[];
  /** The id the next chain gets. */
  chainSeq: number;

  // --- finds and the dowsing fork ---
  /** Per find (FINDS order): FIND_BURIED, FIND_OUT (uncovered, lying on the glaze) or FIND_TAKEN. */
  finds: Uint8Array;
  /** Per find: why it has a map marker (MARK_*), or MARK_NONE. The Hair is never marked. */
  findMark: Uint8Array;
  /** Per find: the tick it was picked up (0 until then). */
  findAt: Float64Array;
  /** Ticks the fork has been held with nothing in range since it last pinned a find or one was picked up. */
  forkDry: number;
  /** Money paid as tips (finds that pay dollars, and order tickets), in mc; already in `earned`. */
  tipsMc: number;

  // --- order tickets ---
  /** The tickets on the rail, in the order they printed (a slot is a place in this list). */
  rail: RailTicket[];
  /** Tickets still to be dealt (TICKETS indices), in dealing order: one whose target ran out goes back in next in line, a swapped one at the bottom (D162). */
  deck: number[];
  /** Per ticket (TICKETS order): TICKET_OPEN (in the deck or on the rail), TICKET_DONE, or TICKET_GONE (taken off the rail: nothing of its kind can ever be asked for again). */
  ticketState: Uint8Array;
  /** Per ticket (TICKETS order): the stars it paid when it was spiked (0 until then). */
  ticketPaid: Uint8Array;
  /** The tick of the last swap (-1: none yet). */
  swapAt: number;
  /** Sprinkles plucked with the tweezers (the plucks themselves, not what their chains and sweeps take). */
  plucked: number;
  /** Sprinkles the player sent down an inlet: poured from the pouch, unloaded from the Glazier, or straight down the tube while hooked up. */
  poured: number;
  /** Levels bought at the Supply Locker. */
  bought: number;
  /** Tiles finished by the player's own work (a Clean Sweep one of the player's tools set off). */
  tilesMine: number;

  // --- small moments ---
  /** Per moment (MOMENTS order): ticks of play until it is next due; -1 until the counter passes its `from`. */
  momentLeft: Float64Array;
  /** Per moment: how often it has happened (a drip fallen, a fly shooed, a rush served). */
  momentN: Float64Array;
  /** 1 while a housefly waits to be shooed, at (flyU, flyV), with the tip it will leave (flyMc, fixed when it landed); 0 (at 0, 0, no tip) when there is none. */
  fly: number;
  flyU: number;
  flyV: number;
  flyMc: number;
  /** 1 while the lunch rush waits for the next ticket to print. */
  rush: number;
  /**
   * A drip on its way: the tiles it will take (the first is where it lands) and
   * the ticks until it lands; none ([] and 0) between drips.
   */
  dripTiles: number[];
  dripLeft: number;

  // --- the Fan Remote ---
  /** Seconds until the fan can be called again (0: ready). */
  fanCd: number;
  /** The gust on its way, or null. */
  gust: Gust | null;
  /** Gusts called so far. */
  gusts: number;

  // --- trained flies ---
  /** Fractional sprinkles of the following swarm's share carried between ticks. */
  swarmAcc: number;
  /** The flag the swarm is parked on, or null while it follows the player. */
  flag: Flag | null;

  // --- the end ---
  /** The tick Last Call began (fewer than lastCallShare of the sprinkles left), or -1. */
  lastCall: number;
  /** The tick the protected sprinkle became the only one left, or -1. */
  lastOne: number;
  /** The tick the service bell was rung (the ending), or -1. */
  endTick: number;
  /** The customer's review card: 0 before the ending, then 5 stars with the Hair in hand, 4 without (5 once it is found after). */
  review: number;
  /** The progress record: [tick, sprinkles left] pairs, flat, oldest first; the bell's pair ends it. */
  prog: number[];
  /** Ticks of the shift clock between two samples of the progress record. */
  progEvery: number;
  /** At the bell, for the receipt: wages earned over the shift, money left, metres walked or driven (empty before it). */
  endStats: number[];

  // --- achievements ---
  /**
   * Per achievement (ACHIEVEMENTS order): 0 until earned; the tick it was
   * earned plus one; or ACH_KEPT, earned on an earlier shift and brought along
   * by a Second Helping.
   */
  ach: Float64Array;
  /** The most pieces one popping-candy chain has had (a chain counts once it has burnt out). */
  bigChain: number;
  /** Perks taken, and perks put back, over the shift. */
  perksTaken: number;
  perksBack: number;

  // --- the Staff Party Fund ---
  /** The tick the catalog was bought out, from when spare wages go to the fund, or -1. */
  fundAt: number;
  /**
   * The fund's total, mc: the money in hand at the buy-out, then every payment the player keeps (after
   * the credit's half). Once it is open the money in hand stays at 0.
   */
  fund: number;
  /** Decorations up (PARTY order): the fund has passed this many of their thresholds. */
  party: number;
}

export { MODE_FIRST, MODE_NO_CREW, MODE_SECONDS } from './modes.ts';
/** An achievement earned on an earlier shift (state `ach`). */
export const ACH_KEPT = -1;

/**
 * A ticket on the rail. Most kinds are measured by a counter that only grows
 * (plucked, poured, bought, tilesMine, a tool's removal, finds picked up):
 * `base` is its value when the ticket printed and the progress is the
 * difference. A colour ticket counts its colour as it is removed, and a chain
 * ticket keeps the largest chain set off since it printed, in `got`; its
 * `base` is the number the next fuse lit would get when it printed (chainSeq),
 * and only chains numbered from there count (a colour ticket's is 0).
 *
 * What it asks for is printed on it: its row's count, zone and colour, or,
 * when that was gone for good as it was dealt, something else of its kind that
 * there was (tickets.ts, D202).
 */
export interface RailTicket {
  /** The ticket (TICKETS index). */
  k: number;
  /** The tick it printed. */
  at: number;
  /** The tip printed on it, mc. */
  tip: number;
  base: number;
  got: number;
  /** How many it asks for (a chain ticket: the pieces of one chain). */
  count: number;
  /** A colour ticket's zone (1..10) and colour (an index into that zone's topping's variants); 0 and 0 for the other kinds. */
  zone: number;
  variant: number;
}

// A ticket's state.
export const TICKET_OPEN = 0;
export const TICKET_DONE = 1;
export const TICKET_GONE = 2;

// A find's state, and why it is marked on the map.
export const FIND_BURIED = 0;
export const FIND_OUT = 1;
export const FIND_TAKEN = 2;
export const MARK_NONE = 0;
export const MARK_SEEN = 1;
export const MARK_PINNED = 2;
export const MARK_REPORTED = 3;
export const MARK_LAST_CALL = 4;
/** The reasons in MARK_* order (from MARK_SEEN), as event payloads. */
export const MARK_WHY = ['seen', 'pinned', 'reported', 'lastCall'] as const;
export type MarkWhy = (typeof MARK_WHY)[number];

/** A popping-candy chain that is burning: who lit it, the pieces still to pop, and what it has done so far. */
export interface Chain {
  id: number;
  src: number;
  left: number;
  pieces: number;
  removed: number;
  /** Paid so far, mc. */
  mc: number;
}

/** One planned pop: a vein cell, the tick it pops at, and the chain it belongs to. */
export interface Pop {
  at: number;
  cell: number;
  chain: number;
}

export interface AimState {
  ok: boolean;
  u: number;
  v: number;
  /** Surface distance from the player's feet. */
  reach: number;
  /** Pluck candidates this tick (cells and slots), nearest first. */
  n: number;
  cells: Int32Array;
  slots: Int32Array;
}

export type SimEvent =
  | { t: 'pluck'; cell: number; slot: number; u: number; v: number; zone: number; variant: number; index: number; toPouch: boolean }
  | { t: 'pouchFull' }
  /**
   * A use came to nothing, and why: the pouch or the hopper full, an uncertified zone, a gust refused
   * (cooling down; pointed off the frosting, beyond its reach, or at no glaze at all), or ('last')
   * another tool on the last sprinkle, which only the tweezers take (sent once per use).
   */
  | { t: 'blocked'; why: 'full' | 'cert' | 'last' | 'hopper' | 'edge' | 'cooldown' | 'far' | 'aim' }
  | { t: 'pourStart'; inlet: number }
  | { t: 'pourEnd'; inlet: number; n: number; mc: number }
  | { t: 'hopperFull' }
  | { t: 'unloadStart'; inlet: number }
  | { t: 'unloadEnd'; inlet: number; n: number; mc: number }
  | { t: 'tool'; tool: number }
  | { t: 'stroke'; u: number; v: number; r: number; n: number }
  | { t: 'buy'; item: string; level: number; mc: number }
  | { t: 'cert'; zone: number; credit: boolean; mc: number }
  | { t: 'tileDone'; tile: number; src: number; n: number; bonus: number }
  | { t: 'zoneDone'; zone: number; bonus: number }
  | { t: 'place'; kind: 'inlet' | 'colony' | 'post' | 'flag'; index: number }
  /**
   * A placed thing was picked up from `index`, its place in its list (`s.inlets` for an inlet or a post,
   * `s.colonies` for a colony; 0 for the flag). Each one after it in that list has moved down a place, so what
   * is kept by place follows them (the inlets' counters, the colonies' boxes and their sound). A pour or an
   * unload into it was ended first, and its end names the same place.
   */
  | { t: 'pickup'; kind: 'inlet' | 'colony' | 'post' | 'flag'; index: number }
  | { t: 'move'; kind: 'inlet' | 'colony' | 'post' | 'flag'; index: number }
  /**
   * A gust was called: it touches down at (u, v), the point aimed at, and its swath runs `len` metres
   * along `yaw`, `wid` wide; `run` is how far it will get before the frosting's edge or an uncertified
   * zone stops it (`len` when nothing does; with the fanBounce perk it comes back from the edge).
   */
  | { t: 'gust'; u: number; v: number; yaw: number; len: number; wid: number; run: number }
  /** The gust reached the frosting's edge and came back (the fanBounce perk), from (u, v) along `yaw`. */
  | { t: 'gustBounce'; u: number; v: number; yaw: number }
  /** The gust died away: it ran its length, reached the edge, or met an uncertified zone. */
  | { t: 'gustEnd'; n: number; mc: number; why: 'done' | 'edge' | 'border' }
  /** The parked swarm's area is done and, at Last Call, its flag moved itself to open ground. */
  | { t: 'flagMoved' }
  /** Last Call: few enough are left that every unfinished tile gets a beacon and the crew retarget themselves. */
  | { t: 'lastCall'; left: number }
  /** The protected sprinkle is the only one left: everything else stops, and the pouch and the hopper were paid (mc). */
  | { t: 'lastOne'; mc: number }
  /** The protected sprinkle was plucked: not one is left (the bell at the Pass ends the shift). */
  | { t: 'cleared' }
  /** The service bell was rung: the ending, with the customer's review card. */
  | { t: 'ending'; review: number }
  /** The Hair, found after the ending: the review card is amended to five stars. */
  | { t: 'reviewAmended' }
  /** The service bell rang without ending anything. */
  | { t: 'bell' }
  /** Achievement `index` (ACHIEVEMENTS order) was earned: a plaque at the Pass, or a Second Helping badge. */
  | { t: 'achievement'; index: number }
  /** The catalog is bought out: the money in hand, and from now on every spare payment, goes into the Staff Party Fund. */
  | { t: 'fundOpen' }
  /** The fund passed decoration `index`'s threshold (PARTY order): it goes up at the Pass. */
  | { t: 'party'; index: number }
  /** Colony `index` had nothing left in reach and moved itself (the colonyMove perk). */
  | { t: 'colonyMoved'; index: number }
  /** Bot `bot` was given `block`: by the player, or (planner) it took it itself, with the route planner or following the player. */
  | { t: 'assign'; bot: number; block: number; planner: boolean }
  | { t: 'botDone'; bot: number; block: number }
  | { t: 'travelStart'; kind: 'tube' | 'zip'; fromU: number; fromV: number; toU: number; toV: number; ticks: number }
  | { t: 'travelEnd'; kind: 'tube' | 'zip' }
  | {
      t: 'away';
      /** Ticks the player was gone, as measured, and ticks credited (crew time, on the shift clock). */
      asked: number;
      ticks: number;
      end: AwayEnd;
      /** Removed and earned (gross mc) meanwhile by ants, busbots and posts. */
      removed: number[];
      mc: number[];
      /** Paid off the credit meanwhile, mc. */
      repaid: number;
      tiles: number;
      /** Zones finished meanwhile, and zones certified on credit meanwhile. */
      zones: number[];
      credit: number[];
    }
  /** A milestone was reached: `index` into MILESTONES, and the stars it pays. */
  | { t: 'milestone'; index: number; stars: number }
  /** Stars arrived (`from` indexes STAR_SOURCES). */
  | { t: 'stars'; from: number; n: number }
  /** A popping-candy fuse was lit at `cell`: the chain will pop `pieces` pieces. */
  | { t: 'fuse'; chain: number; cell: number; src: number; pieces: number }
  /** A piece popped, taking `n` sprinkles around it. */
  | { t: 'pop'; cell: number; chain: number; n: number }
  /** A chain has burnt out: its size and what it earned. */
  | { t: 'chain'; chain: number; src: number; pieces: number; removed: number; mc: number }
  /** A perk was taken (on) or put back for its refund (off) at the Pass. */
  | { t: 'perk'; id: string; on: boolean }
  /** The last sprinkle over find `find` went (removed by `src`): it lies on the glaze. */
  | { t: 'findUncovered'; find: number; src: number }
  /** Find `find` got a map marker. */
  | { t: 'findMarked'; find: number; why: MarkWhy }
  /** Find `find` was picked up: the stars it paid and any dollars (mc). */
  | { t: 'find'; find: number; stars: number; mc: number }
  /** A ticket printed onto the rail at `slot`, with the tip it pays (mc). */
  | { t: 'ticketPrinted'; ticket: number; slot: number; tip: number }
  /** A ticket was filled: spiked, its star and tip paid. */
  | { t: 'ticketDone'; ticket: number; slot: number; stars: number; mc: number }
  /** A ticket's target ran out: it leaves the rail, and another is dealt in its place if one can be. */
  | { t: 'ticketGone'; ticket: number; slot: number }
  | { t: 'ticketBack'; ticket: number; slot: number }
  /** A ticket was swapped to the bottom of the deck; its replacement prints at the same slot, or the slot closes when none can be dealt yet (D162). */
  | { t: 'ticketSwapped'; ticket: number; slot: number }
  /** The giant hand lifted the mug: a drip falls on (u, v), the middle of the first of these tiles, and lands in `ticks`. */
  | { t: 'mugLifted'; tiles: number[]; u: number; v: number; ticks: number }
  /** The drip landed: these tiles dissolved (those still open of the ones it fell for), n sprinkles in all, paid mc (to nobody's account). */
  | { t: 'drip'; tiles: number[]; n: number; mc: number }
  /** A housefly landed at (u, v) with a tip of mc: a new one, or one following the player. */
  | { t: 'flyLanded'; u: number; v: number; mc: number }
  /** The housefly was shooed and left a tip (mc). */
  | { t: 'flyShooed'; mc: number }
  /** The lunch rush: the next ticket to print pays a double tip. */
  | { t: 'lunchRush' }
  /** Ticket `ticket` printed at `slot` while the lunch rush waited: its tip is doubled. */
  | { t: 'rushServed'; ticket: number; slot: number }
  | { t: 'refused'; why: RefuseReason }
  | { t: 'edge' }
  | { t: 'hop' }
  | { t: 'land' };

export type SimEventType = SimEvent['t'];

/**
 * How an absence's credit ended: the player came back, the cap was reached,
 * or the crew ran out of work first.
 */
export type AwayEnd = 'back' | 'cap' | 'idle';

/**
 * Why a command did nothing (shown to the player in plain words). Placement:
 * 'edge' (too near the frosting edge), 'pad' (on the Pass pad), 'crowded' (too
 * near another of its kind), 'spot' (not a place on the donut at all). Travel:
 * 'notAtInlet' (a tube ride starts at an inlet), 'notAtZip' (the zipline at
 * one of its anchors), 'travelling' (already on the way). Finds: 'buried',
 * 'taken', 'tooFar'. Tickets: 'tooSoon' (a swap within a minute of the last),
 * 'noOther' (no other ticket to swap it for). The catalog: 'noCrew' (a crew row
 * on a shift with the No Crew modifier).
 */
export type RefuseReason =
  | 'money'
  | 'stars'
  | 'maxed'
  | 'locked'
  | 'planned'
  | 'noCrew'
  | 'notAtPass'
  | 'noPermit'
  | 'edge'
  | 'pad'
  | 'crowded'
  | 'spot'
  | 'unknown'
  | 'notAtInlet'
  | 'notAtZip'
  | 'travelling'
  | 'buried'
  | 'taken'
  | 'tooFar'
  | 'tooSoon'
  | 'noOther'
  | 'notAtBell'
  | 'notYet';

/** Cells changed by area removal since the last drain: hints for particles. */
export interface FxBuffer {
  n: number;
  cells: Int32Array;
  masks: Uint16Array;
  src: Uint8Array;
}

export interface DirtyTiles {
  n: number;
  list: Int32Array;
  flag: Uint8Array;
}

export interface Sim {
  /** Seconds until another 'blocked' event may be emitted (presentation only). */
  blockCd: number;
  /**
   * The 'last' blocked event has been sent during the use under way (presentation only): it is said
   * once per use, and the latch is let go when the use ends (tools.ts).
   */
  lastSaid: boolean;
  world: World;
  s: GameState;
  /** Derived stats: defaults changed by owned catalog levels and perks. */
  d: Derived;
  /** Value of one sprinkle per zone (index 1..10) for tools and for hand plucks, in mc. */
  valTool: Float64Array;
  valHand: Float64Array;
  aim: AimState;
  ev: SimEvent[];
  fx: FxBuffer;
  dirty: DirtyTiles;
  /** Save regions (8 x 8 over the grid) changed since the last save. Consumed by the save writer. */
  saveDirty: Uint8Array;
  /** Clean Sweep: per tile, the count at or below which the tile is finished. */
  sweepAt: Uint16Array;
  /** Per colony: the tiles within its range, nearest first (a cache; see ReachCache in crew.ts). */
  colonyReach: (ReachCache | undefined)[];
  /** Per colony: the tile the ants are working (-1 when idle), for the ant lines. */
  colonyTarget: Int32Array;
  /** Hookup: the inlet the player's collected sprinkles go straight down this tick, or -1. */
  hooked: number;
  /** Per inlet: the tiles a suction post there clears, nearest first (a cache, as for colonies). */
  postReach: (ReachCache | undefined)[];
  /** Per inlet: the tile a suction post is working (-1 when idle or not a post), for decoration. */
  inletTarget: Int32Array;
  /** Per busbot: the cell it is working (-1 when idle), for decoration. */
  botCell: Int32Array;
  /**
   * Per busbot: when its route planner last found no free block, the number of
   * zones certified then and every bot's block, in one array (a cache, as for
   * the colonies' reach). Tiles are only ever finished and sprinkles never put
   * back, so only a certificate or a bot leaving a block can free one: until
   * either happens another look would find nothing too, and is skipped.
   */
  planNone: (Int32Array | undefined)[];
  /** What the dowsing fork feels this tick (presentation reads it; worked out in fork.ts). */
  fork: ForkSignal;
  /**
   * Per zone (1..10): how many sprinkles of each colour of its topping are still
   * on the tiles counted so far, kept exact by every removal from them
   * (colours.ts); null until the first is counted. Worked out from the mask,
   * never saved.
   */
  colours: (Float64Array | null)[];
  /** Per zone: how many of its tiles are counted, in the order of the world's tilesByZone; and 1 for each tile that is. */
  colourTo: Int32Array;
  colourIn: Uint8Array;
  /** The zone being counted ahead (countAhead); one past the last once all of them are. */
  colourZone: number;
  /** Per zone: the colours (a bitmask of variants) whose removal by the player tickets on the rail are counting. */
  colourWatch: Uint16Array;
  /** The rail has changed since colourWatch was worked out. */
  watchStale: boolean;
  /** Pieces of popping candy removed since this Sim was attached: tells tickets.ts that a vein has changed. */
  candyGone: number;
  /** What tickets.ts last learned about the chains that could still be set off. */
  chainLook: ChainLook;
  /**
   * The cells of `s.pops` (each is planned at most once), kept by fuse.ts as it
   * plans and by candy.ts as it pops, and worked out afresh when it is out of
   * step with the list (a loaded game, a test that edits the list). A cache:
   * working it out from every pop still to come for each fuse lit made a burst
   * of fuses quadratic.
   */
  popCells: { pops: Pop[] | null; cells: Set<number> };
  /** The parked swarm's tiles within reach, nearest first (a cache, as for colonies). */
  flagReach: ReachCache | undefined;
  /** The tile the parked swarm is working (-1 when idle or not parked), for decoration. */
  flagTarget: number;
}

/**
 * What the last walk over the veins learned (tickets.ts): with the zones
 * certified (`cert`, a bitmask) and the fuse's reach as they were, no chain
 * bigger than `upper` can be set off (removing pieces only shrinks chains), and
 * while `candyGone` is still `lowerAt` one of `lower` pieces can.
 */
export interface ChainLook {
  cert: number;
  reach: number;
  upper: number;
  lower: number;
  lowerAt: number;
}

/**
 * The dowsing fork this tick. `target` is the find it feels (-1: none), at
 * `dist` metres, at (`u`, `v`); `heat` runs from 0 at the edge of its `range`
 * to 1 on the spot; `bearing` is the direction to it from where the player
 * faces, as the view shows it (radians, positive to the right). The needle
 * and the readout show `bearing` and `dist` once their upgrades are owned
 * (sim.d.forkNeedle, sim.d.forkReadout).
 */
export interface ForkSignal {
  out: boolean;
  /** The find the fork points at, or -1. */
  target: number;
  /** The popping-candy cell it points at instead (perk forkCandy), or -1. */
  candy: number;
  dist: number;
  heat: number;
  bearing: number;
  u: number;
  v: number;
  range: number;
}

/**
 * A crew unit's tiles within reach, nearest first, worked out for one spot and
 * reach (u, v, r) and rebuilt when any of them changes. `skip` counts the
 * leading tiles finished for good (done, or emptied: nothing is ever put back),
 * so the next look starts after them. A cache only: it never changes what the
 * crew do, only how quickly the next workable tile is found.
 */
export interface ReachCache {
  u: number;
  v: number;
  r: number;
  tiles: Int32Array;
  skip: number;
}

export function freshDerived(): Derived {
  return { ...STAT_DEFAULTS };
}

export interface NewGameOptions {
  seed?: number;
  mode?: number;
  plate?: number;
  /** Reuse an already generated world for this seed (generation takes a moment). */
  world?: World;
}

export function createSim(opts: NewGameOptions = {}): Sim {
  const seed = (opts.seed ?? HOUSE_SEED) >>> 0;
  const world = opts.world && opts.world.seed === seed ? opts.world : generateWorld(seed);
  const s = newGameState(world, opts.mode ?? 0, opts.plate);
  return attachSim(world, s);
}

/** Wrap a state (new or loaded) with its world and fresh transient buffers. */
export function attachSim(world: World, s: GameState): Sim {
  const sim: Sim = {
    blockCd: 0,
    lastSaid: false,
    world,
    s,
    d: freshDerived(),
    valTool: new Float64Array(ZONES.length + 1),
    valHand: new Float64Array(ZONES.length + 1),
    aim: { ok: false, u: 0, v: 0, reach: 0, n: 0, cells: new Int32Array(8), slots: new Int32Array(8) },
    ev: [],
    fx: { n: 0, cells: new Int32Array(4096), masks: new Uint16Array(4096), src: new Uint8Array(4096) },
    dirty: { n: 0, list: new Int32Array(TILES), flag: new Uint8Array(TILES) },
    saveDirty: new Uint8Array(64).fill(1),
    sweepAt: new Uint16Array(TILES),
    colonyReach: [],
    colonyTarget: new Int32Array(16).fill(-1),
    hooked: -1,
    postReach: [],
    inletTarget: new Int32Array(32).fill(-1),
    botCell: new Int32Array(16).fill(-1),
    planNone: [],
    fork: { out: false, target: -1, candy: -1, dist: 0, heat: 0, bearing: 0, u: 0, v: 0, range: 0 },
    colours: new Array<Float64Array | null>(ZONES.length + 1).fill(null),
    colourTo: new Int32Array(ZONES.length + 1),
    colourIn: new Uint8Array(TILES),
    colourZone: 1,
    colourWatch: new Uint16Array(ZONES.length + 1),
    watchStale: true,
    candyGone: 0,
    chainLook: { cert: -1, reach: 0, upper: Infinity, lower: 0, lowerAt: -1 },
    popCells: { pops: null, cells: new Set<number>() },
    flagReach: undefined,
    flagTarget: -1,
  };
  return sim;
}

export function newGameState(world: World, mode: number, plate = PLATE_DONUT): GameState {
  const rng = new Uint32Array(4);
  rngSeed(rng, world.seed ^ 0x9e3779b9);
  const zoneRem = new Float64Array(ZONES.length + 1);
  for (let z = 1; z <= ZONES.length; z++) zoneRem[z] = world.zoneStart[z];
  const zoneCert = new Uint8Array(ZONES.length + 1);
  zoneCert[1] = 1;
  const chute = passProp('chute');
  // Tiles that start empty (the Pass pad) are finished from the start, but not counted as work.
  const tileDone = new Uint8Array(TILES);
  for (let t = 0; t < TILES; t++) if (world.tileStart[t] === 0) tileDone[t] = 1;
  return {
    schema: STATE_SCHEMA,
    seed: world.seed,
    mode,
    plate,
    tick: 0,
    awayTicks: 0,
    rng,
    rem: world.orig.slice(),
    tileRem: world.tileStart.slice(),
    tileDone,
    zoneRem,
    zoneCert,
    remaining: TOTAL_SPRINKLES,
    lastAlive: 1,
    removedBy: new Float64Array(SRC_COUNT),
    tilesDone: 0,
    p: {
      u: wrapTau(SPAWN.x / R_MAJOR),
      v: SPAWN.y / R_TUBE,
      ve: 0,
      vs: 0,
      yaw: SPAWN.yaw,
      aimYaw: SPAWN.yaw,
      aimPitch: -0.5,
      hop: 0,
      hopVel: 0,
      tool: TOOL_TWEEZERS,
      cd: 0,
      dist: 0,
      prevButtons: 0,
      lastUse: -1_000_000,
      load: 0,
      stepE: 0,
      stepS: 0,
      rideYaw: SPAWN.yaw,
      rideV: 0,
      travelT: 0,
      travelU: 0,
      travelV: 0,
      travelKind: 0,
    },
    pouchN: 0,
    pouchMc: 0,
    pourAcc: 0,
    pourInlet: -1,
    pourRunN: 0,
    pourRunMc: 0,
    hopperN: 0,
    hopperMc: 0,
    unloadInlet: -1,
    unloadAcc: 0,
    unloadRunN: 0,
    unloadRunMc: 0,
    money: 0,
    earned: 0,
    valueBy: new Float64Array(SRC_COUNT),
    inlets: [{ u: wrapTau(chute.x / R_MAJOR), v: chute.y / R_TUBE, kind: 0, acc: 0 }],
    colonies: [],
    bots: [],
    levels: new Uint8Array(CATALOG.length),
    debt: 0,
    act: new Float64Array(ACT_COUNT),
    toolWork: new Float64Array(6),
    hist: new Float64Array(HIST_LEN * H_W),
    histN: 1,
    starsBy: new Float64Array(STAR_SOURCES.length),
    milestone: 0,
    perks: new Uint8Array(PERKS.length),
    chains: [],
    pops: [],
    chainSeq: 0,
    finds: new Uint8Array(FINDS.length),
    findMark: new Uint8Array(FINDS.length),
    findAt: new Float64Array(FINDS.length),
    forkDry: 0,
    tipsMc: 0,
    rail: [],
    deck: TICKETS.map((_, k) => k),
    ticketState: new Uint8Array(TICKETS.length),
    ticketPaid: new Uint8Array(TICKETS.length),
    swapAt: -1,
    plucked: 0,
    poured: 0,
    bought: 0,
    tilesMine: 0,
    momentLeft: new Float64Array(MOMENTS.length).fill(-1),
    momentN: new Float64Array(MOMENTS.length),
    fly: 0,
    flyU: 0,
    flyV: 0,
    flyMc: 0,
    rush: 0,
    dripTiles: [],
    dripLeft: 0,
    fanCd: 0,
    gust: null,
    gusts: 0,
    swarmAcc: 0,
    flag: null,
    lastCall: -1,
    lastOne: -1,
    endTick: -1,
    review: 0,
    prog: [],
    progEvery: PROG_TICKS,
    endStats: [],
    ach: new Float64Array(ACHIEVEMENTS.length),
    bigChain: 0,
    perksTaken: 0,
    perksBack: 0,
    fundAt: -1,
    fund: 0,
    party: 0,
  };
}

export function markDirty(sim: Sim, tile: number): void {
  // save region: 64 tiles across, 16 tiles down
  sim.saveDirty[((tile >>> 9) >> 4) * 8 + ((tile & 511) >> 6)] = 1;
  const d = sim.dirty;
  if (d.flag[tile] === 0) {
    d.flag[tile] = 1;
    d.list[d.n++] = tile;
  }
}

/** Forget the dirty-tile list. Called by whoever consumed it (renderer, map). */
export function clearDirty(sim: Sim): void {
  const d = sim.dirty;
  for (let i = 0; i < d.n; i++) d.flag[d.list[i]] = 0;
  d.n = 0;
}

/** Forget the particle hints. Called once a frame by whoever drew them (the renderer's caller). */
export function clearFx(sim: Sim): void {
  sim.fx.n = 0;
}

export function pushFx(sim: Sim, cell: number, mask: number, src: number): void {
  const f = sim.fx;
  if (f.n < f.cells.length) {
    f.cells[f.n] = cell;
    f.masks[f.n] = mask;
    f.src[f.n] = src;
    f.n++;
  }
}
