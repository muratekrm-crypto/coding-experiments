// A model player that plays the real simulation through the same doors as a
// person: an input frame every tick (move, look, use, pour) and the commands
// the interface sends (choose a tool, buy, place, move on the map, assign a
// bot). It never touches the state directly. The model's numbers (docs/SPEC.md,
// models.ts) shape how well it plays:
//
//  - share of raw rate: actions are rationed to that share of the tool's
//    maximum while it works (moving between nearby patches included);
//  - overlap: brush strokes sit on a lattice, and scraper and Glazier lanes on
//    a spacing, that lose that share of width (strokes can never lose less than
//    the 17% that discs need to cover a plane; the vac's suction is its limit,
//    so its lanes lose nothing but walking);
//  - extra distance: travel goes at 1 / (1 + extra) of the speed;
//  - trips: with the tube pass or the zipline, a long trip rides when the ride
//    (boarding included) saves a quarter of the walk (D164);
//  - catalog visits, map visits, reading pauses and idle blocks are spent
//    standing still.
//
// Where it works: every tile sorted by distance from its "anchor" (the inlet it
// pours into), nearest unfinished certified tile of the oldest zone with work
// first; a zone's last pockets that the best tool takes on foot in two minutes
// or less are finished before the Glazier drives on (D165). It places a tube
// inlet at the work when the nearest one is far (with the hookup: when the
// work is about to leave its range), and ant colonies and suction posts just
// beyond the work; it moves them on the map when their area is done, and gives
// each waiting busbot the nearest block with work clear of its own. Placing a
// new thing happens in the world, within reach; moving happens on the map, from
// anywhere. With the pager it shops where it stands.
//
// Tools: the one that takes the most a second in the model's hands. The
// Glazier works tiles that still hold most of their sprinkles, in driven lanes
// with U-turns at the ends; whatever it leaves is cleaned up on foot.
//
// Tickets, finds and the small moments (the model's habits, models.ts): with
// the 'area' and 'pays' habits it swaps a ticket that does not lie in the area
// it works whenever a swap is free; with 'all' it never swaps and works towards
// its tickets (the zone of a colour order, the tool a tool order names, the
// tweezers for hand-plucking). A hand order is taken at once: on the Glazier,
// at the end of the stretch being driven, and plucked on the nearest full
// glaze rather than in the Glazier's wake (D211). Everyone walks over to a
// find it has seen (or that the map shows lying out within reach of a short
// detour) and to a housefly that lands nearby. With the fork and its needle,
// the 'fork' and 'all' habits take it out now and then, follow the needle to a
// find (within about 60 m for 'fork'), uncover it if it is buried, and pick it
// up. Perks are taken at the Pass, in the policy's order of taste, on the way
// past or on a trip made for them when stars are waiting.
//
// The Fan Remote: it calls the model's share of the gusts the cooldown allows
// (the brief's share of a tool's raw rate), with the gust key, aimed at the
// point within the fan's reach whose swath adds the most: glaze that the lanes
// it is still to drive (and the swarm round them) will not take anyway, when
// that is worth a gust; the hands go on with the work. The
// swarm follows the player while the hands work (it multiplies their own
// take); the flag is planted with the swarmSplit perk (half the swarm stays)
// or by the crew manager, whose hands are down, and moved on the map when it
// has nothing left in reach. At the end: the free ride home, the tweezers, the
// last pluck and the bell.

import { CATALOG } from '../../src/content/catalog.ts';
import { BOT_TUNING, FLY_TUNING } from '../../src/content/crew.ts';
import { FINDS, FIND_TUNING } from '../../src/content/finds.ts';
import { PERKS } from '../../src/content/perks.ts';
import { TICKETS } from '../../src/content/tickets.ts';
import { WORLD_GEN } from '../../src/content/zones.ts';
import { passProp } from '../../src/content/pass.ts';
import { PLACE_TUNING } from '../../src/content/place.ts';
import { TRAVEL } from '../../src/content/travel.ts';
import { TOOLS, TOOL_BRUSH, TOOL_FAN, TOOL_RIDE, TOOL_SCRAPER, TOOL_TUNING, TOOL_TWEEZERS, TOOL_VAC } from '../../src/content/tools.ts';
import { DEG, PI, datan2, dsin, wrapPi, wrapTau } from '../../src/sim/dmath.ts';
import {
  CELL_H,
  DENSITY,
  DU,
  DV,
  EYE_HEIGHT,
  GU_MASK,
  GU_SHIFT,
  GV,
  R_MAJOR,
  R_TUBE,
  TILES,
  TU,
  TU_SHIFT,
  TV,
  V_MAX,
  aimAngles,
  cellAt,
  ringAt,
  slotHash,
  slotU,
  slotV,
  surfDist,
  tileAt,
  tileCenterU,
  tileCenterV,
} from '../../src/sim/geom.ts';
import {
  BLOCK_CELLS,
  BTN_FORK,
  BTN_GUST,
  BTN_POUR,
  BTN_SPRINT,
  BTN_USE,
  DT,
  FIND_BURIED,
  FIND_OUT,
  MARK_NONE,
  MARK_PINNED,
  applyCommand,
  atBell,
  atPass,
  chainPossible,
  fanEye,
  fanReady,
  flagIdle,
  followShare,
  newGustPlan,
  planGust,
  planGustAt,
  travelling,
  boardingInlet,
  zipAnchor,
  zipAnchorInReach,
  findU,
  findV,
  forkFull,
  swapRefusal,
  swapWait,
  ticketProgress,
  BLOCKS_U,
  blockCenterU,
  blockCenterV,
  blockOfTile,
  blockWorkable,
  colonyIdle,
  freeToPlace,
  hookupReach,
  hopperRoom,
  inletInReach,
  postIdle,
  rawRate,
  savedPerMinute,
  spotRefusal,
  tilesInRange,
  unloadTarget,
  type Command,
  type GustPlan,
  type InputFrame,
  type PlaceKind,
  type RailTicket,
  type Sim,
  type SimEvent,
} from '../../src/sim/index.ts';
import { SILENCE_SECONDS } from '../../src/app/finale.ts';
import { IDLE_PERIOD, type ModelPlayer } from './models.ts';
import { NAV_RADIUS, clearSpot, freeSpot, nextWaypoint } from './nav.ts';
import { Policy, type Choice, type Why } from './policies.ts';

/** Seconds of tool actions that may be banked while moving between patches. */
export const BANK_SECS = 3;
/** Place a new inlet when the nearest one is farther than this from the work. */
export const PLACE_DIST = 6;
/** An inlet with no workable tile this close is "stale" and may be moved. */
const STALE_DIST = 12;
/** Without the hookup, move a stale inlet only when the nearest one is this far from the work. */
const FETCH_DIST = 15;
/** With the hookup, keep the work this far inside the hookup range of the nearest inlet. */
const HOOK_MARGIN = 3;
/** With the pager, the catalog is opened where the player stands at most this often, seconds. */
const PAGER_EVERY = 30;
/** Map work that can wait (idle crew, a waiting bot) is done at most this often, seconds. */
const MAP_EVERY = 60;
/** Busbots get blocks whose centre is at least this far from the player's own work, metres. */
const BOT_CLEAR = 18;
/**
 * The Glazier works tiles with at least this share of their sprinkles left; the leftovers go to the
 * crew, or are cleaned up on foot by a player with no colony or post to leave them to (D184).
 */
const RIDE_FRESH = 0.6;
/**
 * A player with no colony or post finishes the oldest zone with work left on foot before the
 * Glazier drives on, when what is left there would take the best tool on foot no longer than
 * this, seconds (D52, D165, D184).
 */
const FINISH_SECS = 120;
/** Scraper runs reach at most this many tiles either side of the tile they start from. */
const RUN_REACH = 4;
/** Vac and Glazier lanes reach this far either side: long lanes keep the walk back and the turns rare (D184). */
const LANE_REACH: Record<number, number> = { [TOOL_VAC]: 8, [TOOL_RIDE]: 24 };
/** A Glazier plan is a band of at most this many tile rows (D184). */
const RIDE_ROWS = 16;
/** Seconds the Glazier takes to get from one lane plan to the start of the next (a short drive and a turn on the spot). */
const RIDE_APPROACH = 4;
/**
 * A Glazier lane is driven only while at least this share of its strip holds glaze: the swarm, the
 * fan and the crew work beside the deck, and a player steers past a strip that is already clear
 * (the fan's GUST_FILL is the same share; D184).
 */
const LANE_FILL = 0.35;
/** ... its strip is sampled every this many metres along, three across. */
const LANE_STEP = 1.5;
/** A waiting bot is given the fullest of this many blocks near the work. */
const BLOCK_CHOICES = 12;
/** A colony, a post or the flag goes to the fullest of this many spots that would do (D188). */
const CREW_CHOICES = 16;
/** With the Glazier, a colony or a post stays in the oldest zone's leftovers while the fullest spot there holds this many seconds of its work (LG-4). */
const CREW_WORTH_SECS = 120;
/** Fresh tiles tried as the start of a Glazier plan per look for work (a pocket costs one try). */
const RIDE_TRIES = 40;
/** Of the Glazier's stretches tried nearest first, the first that clears at least this share of the deck's own rate is taken; else the best of those tried (LG-4). */
const RIDE_GOOD = 0.5;
/** The Glazier looks for its next stretch this many tile columns and rows around it first (about 40 m by 35 m). */
const NEAR_COLS = 15;
const NEAR_ROWS = 20;
/** A lane plan that has not finished in this many seconds is given up (should not happen). */
const PLAN_LIMIT = 300;
/** Trips shorter than this (metres) are made straight, without looking for a tube or the zipline. */
const SHORTCUT_MIN = 20;
/** A tube ride or the zipline is taken when the trip by it takes less than this share of going straight. */
const SHORTCUT_GAIN = 0.75;
/** Seconds a boarding costs besides the ride (slowing down, lining up, stepping out). */
const BOARD_SECS = 3;
/** How a trip goes: straight, by tube, by the zipline. */
const VIA_NONE = 0;
const VIA_TUBE = 1;
const VIA_ZIP = 2;
/** Where the bot stands to pour into the Pass chute and to open the catalog (inside the chute's reach). */
export const CHUTE_STAND = { x: -0.9, y: 0.35 };
if (Math.hypot(CHUTE_STAND.x - passProp('chute').x, CHUTE_STAND.y - passProp('chute').y) > passProp('chute').range - 0.2) throw new Error('chute stand point out of reach');
/** The movable band of v (the player stops short of the frosting's edge). */
export const V_LIMIT = V_MAX - (TOOL_TUNING.edgeMargin + 0.35) / R_TUBE;
/** A purchase visit never buys more than this many levels. */
export const MAX_BUYS = 40;
/** Purchases besides the unlocks whose first sight earns a reading pause: a new system. */
export const NEW_SYSTEMS = new Set(['carry.hookup', 'legs.pager', 'legs.tubePass', 'legs.zipline', 'crew.planner']);
/** The crew manager, hands down: how often it looks at the catalog while it waits at the Pass (seconds). */
const MANAGE_LOOK = 30;
/** ... and how long it waits between looks (seconds). */
const MANAGE_WAIT = 5;
/** Height of a row of tiles, metres. */
const ROW_H = 8 * CELL_H;
/** A housefly is walked over to when it sits within this many metres (it lands 3 to 6 m away). */
export const FLY_DETOUR = 10;
/** A find lying out that the player knows of is fetched within this many metres (the brief's "about 60 m"). */
export const FIND_DETOUR = 60;
/** Seen finds are always fetched within this many metres, whatever the habit. */
const FIND_NEAR = 30;
/** With the fork and its needle: a look every this many seconds of work ('all': twice as often). */
const DOWSE_EVERY = 90;
/** Seconds the fork is held out for a look. */
const DOWSE_LOOK = 1.5;
/** A walk after a find, a fly or a dowse is given up after this many seconds. */
const TRIP_LIMIT = 180;
/** A ticket is swapped at most once a minute, whatever the rules allow, and a ticket swapped away is kept if it comes back within this many minutes. */
const SWAP_AGAIN = 10;
/** The fan: a swath is worth a gust when what it would add is at least this share of a full swath of glaze (gustWorth). */
const GUST_FILL = 0.35;
/** ... the points it may touch down at are tried on a grid this many metres apart round the player. */
const GUST_GRID = 4.5;
/** ... a swath is sampled every this many metres along, three across. */
const GUST_STEP = 1.5;
/** ... and a point is looked for no more often than this, ticks. */
const GUST_LOOK = 30;

/**
 * The reference player rings the bell this long after the last pluck at the soonest (ticks): the silence
 * after the pluck (app/finale.ts, D170), when a press at the bell is not sent, and 0.4 s to hear the
 * bell's call and ring it.
 */
const BELL_AFTER_PLUCK_TICKS = Math.round((SILENCE_SECONDS + 0.4) * 60);

export interface Purchase {
  tick: number;
  item: string;
  level: number;
  mc: number;
  payback: number | null;
  /**
   * For a level whose worth is the player's own time (friction, the hookup), the seconds a minute
   * it would save as its card showed it at purchase (src/sim/econ.ts savedPerMinute, D198); else null.
   */
  saves: number | null;
  /** Why the policy chose it. */
  why: Why;
}

/** A perk taken at the Pass. */
export interface PerkTaken {
  tick: number;
  id: string;
}

type Goal =
  | { k: 'fly'; since: number }
  | { k: 'find'; find: number; since: number }
  | { k: 'dowse'; find: number; look: number; since: number }
  | { k: 'work' }
  | { k: 'pour'; u: number; v: number; inlet: number; shop: boolean; poured: boolean; perks?: boolean }
  | { k: 'return' }
  | { k: 'errand'; what: PlaceKind; u: number; v: number; since: number }
  | { k: 'wait' }
  | { k: 'end' };

interface ScrapePlan {
  tj: number;
  ti0: number;
  n: number; // tiles in the run
  lanes: number[]; // v of each lane centre
  lane: number;
  dir: number; // +1 east, -1 west
  phase: 'approach' | 'push';
  /** Feet position along the run (metres from its west end) to start or resume from. */
  x0: number;
}

/** Lanes over a band of tile rows, walked with the vac or driven with the Glazier. */
interface LanePlan {
  tool: number;
  ti0: number; // west end column of the run
  n: number; // tile columns in the run
  lanes: number[]; // v of each lane
  lane: number;
  dir: number; // +1 east, -1 west
  phase: 'approach' | 'go' | 'turn';
  /** Position along the run (metres from its west end) to resume the lane from; NaN for its start. */
  x0: number;
  /** The vac: half the width of the strip its lane covers, metres. */
  half: number;
  since: number;
}

/** A band of tile rows and the run of columns a lane plan covers, with the sprinkles left in it. */
interface Band {
  tj0: number;
  rows: number;
  a: number; // west end column (may be negative before wrapping)
  n: number;
  take: number;
}

const _aim = [0, 0];
const _gplan = newGustPlan();
/** Points a gust could be sent to: worth, u, v. */
const _gcand: number[] = [];
const _a = [0, 0];
const _b = [0, 0];
const _wp = [0, 0];

function passXY(u: number, v: number, out: number[]): void {
  out[0] = wrapPi(u) * R_MAJOR;
  out[1] = v * R_TUBE;
}

function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}

// ----------------------------------------------------------------------------
// The ticket habits and the brush's count of a disc, as plain functions: the
// bot uses them, and so do the real-input player's hands in the browser test
// (through read-only test hooks, src/testhooks/index.ts), so both follow one rule.

/** The tool a hand or tool order asks for (hand-plucking: the tweezers), or -1. */
export function orderTool(k: number): number {
  const def = TICKETS[k];
  if (def.kind === 'hand') return TOOL_TWEEZERS;
  if (def.kind !== 'tool' || def.tool === undefined) return -1;
  return TOOLS.findIndex((t) => t.id === def.tool);
}

/** Is tool t owned? */
export function ownsTool(sim: Sim, t: number): boolean {
  const unlock = TOOLS[t].unlock;
  return unlock === null || sim.d[unlock] >= 1;
}

/** The zone a player works: the tile's (when a tile is being worked), else the oldest certified zone with work left; 0 if none. */
export function workZoneOf(sim: Sim, tile: number): number {
  if (tile >= 0) return sim.world.tileZone[tile];
  const s = sim.s;
  for (let z = 1; z < s.zoneCert.length; z++) if (s.zoneCert[z] === 1 && s.zoneRem[z] > 0) return z;
  return 0;
}

/** Does a player of model m use the fork to look for finds? */
export function modelDowses(sim: Sim, m: ModelPlayer): boolean {
  return m.finds !== 'seen' && sim.d.forkUnlocked >= 1 && sim.d.forkNeedle >= 1;
}

/**
 * Does ticket r lie in the area of a player working zone `zone`? Hand and tool
 * orders lie in every area (the player only changes tools where they stand),
 * when the tool is owned. A colour order lies in its zone, a chain where there
 * is candy in reach, a find order with the fork in use; the rest (tiles, the
 * tutorial's four) anywhere. (The expert's own sum for hand and tool orders is
 * the bot's.)
 */
export function ticketInArea(sim: Sim, r: RailTicket, zone: number, dowses: boolean): boolean {
  const def = TICKETS[r.k];
  switch (def.kind) {
    case 'hand':
    case 'tool': {
      const t = orderTool(r.k);
      return t >= 0 && ownsTool(sim, t);
    }
    case 'colour':
      return r.zone === zone;
    case 'chain':
      return zone >= WORLD_GEN.candyFirstZone && chainPossible(sim, r.count);
    case 'find':
      return dowses;
    default:
      return true;
  }
}

/**
 * The tool an order on the rail asks for, to be worked with now (hand orders:
 * the tweezers), or -1: the first hand or tool order in the area. Every habit
 * does hand and tool orders where it stands. The Glazier is driven where it is
 * the best tool anyway, so an order for it changes nothing; nor does one for
 * the fan, whose gusts are called with the gust key from whatever is in hand
 * and fill the order as the work goes on (D157).
 */
export function railTool(sim: Sim, inArea: (r: RailTicket) => boolean): number {
  for (const r of sim.s.rail) {
    const t = orderTool(r.k);
    if (t < 0 || t === TOOL_RIDE || t === TOOL_FAN || !inArea(r)) continue;
    return t;
  }
  return -1;
}

/** The rail slots holding a ticket that does not lie in the area and may be swapped now, in order (the 'area' and 'pays' habits swap the first). */
export function swapCandidates(sim: Sim, inArea: (r: RailTicket) => boolean): number[] {
  const out: number[] = [];
  const rail = sim.s.rail;
  for (let slot = 0; slot < rail.length; slot++) if (!inArea(rail[slot]) && swapRefusal(sim, slot) === null) out.push(slot);
  return out;
}

/** Sprinkles left under a disc of radius r at (u, v), whatever tile they lie in (never the protected last one), up to `stop`. */
export function discCount(sim: Sim, u: number, v: number, r: number, stop: number): number {
  const s = sim.s;
  const w = sim.world;
  const ring = ringAt(v);
  const ci = Math.floor(wrapTau(u) / DU);
  const cj = Math.floor((v + V_MAX) / DV);
  const ri = Math.ceil(r / (ring * DU)) + 1;
  const rj = Math.ceil(r / CELL_H) + 1;
  const r2 = r * r;
  let n = 0;
  for (let dj = -rj; dj <= rj; dj++) {
    const j = cj + dj;
    if (j < 0 || j >= GV) continue;
    for (let di = -ri; di <= ri; di++) {
      const cell = (j << GU_SHIFT) | ((ci + di) & GU_MASK);
      let m = s.rem[cell];
      if (m === 0) continue;
      if (cell === w.lastCell) m &= ~(1 << w.lastSlot);
      while (m !== 0) {
        const bit = m & -m;
        m ^= bit;
        const slot = 31 - Math.clz32(bit);
        const h = slotHash(cell, slot);
        const dx = wrapPi(slotU(cell, slot, h) - u) * ring;
        const dy = (slotV(cell, slot, h) - v) * R_TUBE;
        if (dx * dx + dy * dy <= r2 && ++n >= stop) return n;
      }
    }
  }
  return n;
}

export class Bot {
  readonly sim: Sim;
  readonly m: ModelPlayer;
  readonly policy: Policy;
  readonly purchases: Purchase[] = [];
  /** Ticks spent on each goal, for the report. */
  readonly goalTicks: Record<string, number> = { work: 0, pour: 0, return: 0, errand: 0, wait: 0, dwell: 0, fly: 0, find: 0, dowse: 0, end: 0 };
  readonly perks: PerkTaken[] = [];
  /** Tickets swapped away, looks with the fork, finds gone after (for the report). */
  readonly habits = { swaps: 0, dowses: 0, findTrips: 0, flyTrips: 0, gusts: 0, flags: 0 };
  /** Seconds spent standing still, by reason. */
  readonly standSecs: Record<string, number> = {};
  /** Map actions, by kind (for the report). */
  readonly mapActs: Record<string, number> = { inlet: 0, colony: 0, post: 0, flag: 0, bot: 0, visits: 0 };

  private readonly inp: InputFrame = { mf: 0, ms: 0, yaw: 0, aimYaw: 0, aimPitch: -0.6, buttons: BTN_POUR };
  private goal: Goal = { k: 'work' };
  private dwell = 0;
  private idleDue = 0;
  /**
   * What the player has seen and read: the catalog, the perks, the map and each new tool, crew type or system. The
   * brief's model pauses to read only at the first sight of one (readPause), so on a Second Helping, which follows a
   * finished shift, what that shift saw comes along and is not read again (D200).
   */
  readonly seen: Set<string>;
  private lastVisit = -1e9;
  private lastPass = -1e9;
  private lastMap = -1e9;
  private lastDowse = 0;
  /** A buried find being uncovered: its tile is worked first. */
  private findTile = -1;
  private findFor = -1;
  /** Finds a trip could not get to (out of reach of the feet, or refused): not tried again. */
  private readonly lostFinds = new Set<number>();
  /** When each ticket was last swapped away, and when the last swap was. */
  private readonly swappedAt = new Map<number, number>();
  private lastSwap = -1e9;

  // where to work
  private anchorU = 0;
  private anchorV = 0;
  private order = new Int32Array(0);
  private ptr = 0;
  private tile = -1;
  private tileSince = 0;
  private tileRemAt = 0;
  private skip = new Set<number>();
  /** Fresh tiles in pockets too small for the Glazier: worked on foot. */
  private onFoot = new Set<number>();
  /** The zone the Glazier is working: where the last search found a stretch worth driving. */
  private rideZone = 0;
  /** The rate (a second, the drive counted) of the last Glazier plan buildLanes made. */
  private planRate = 0;
  private noWorkUntil = 0;

  // tool plans
  private lattice: number[] = []; // u, v pairs
  private latticeKeys: number[] = [];
  private latticeA = 0;
  /** Lattice points already stroked (keys), so neighbouring tiles do not stroke them again. */
  private readonly stroked = new Set<number>();
  private li = 0;
  /** The lattice point last found worth a stroke (counted once, not every tick). */
  private litCounted = -1;
  private aimedLattice = -1;
  private scrape: ScrapePlan | null = null;
  private lanes: LanePlan | null = null;
  private allow = 0;
  private done = 0;
  private remTool = -1;
  private remSeen = 0;
  private nextChecks = 0;
  /** The vac: sprinkles it took in the last tick, and for how many ticks in a row the trigger has been held. */
  private vacTook = 0;
  private useTicks = 0;
  /** The fan: gusts the model's share of the cooldown allows (one banked at most), and when it looks for a strip next. */
  private fanBudget = 0;
  private nextGustLook = 0;
  /** The free ride home has been asked for. */
  private rodeHome = false;
  /** The tick the last sprinkle was plucked (the `cleared` event), or -1. */
  private clearedAt = -1;

  /** `seen`: what the player saw on the shift before (a Second Helping); nothing on a first shift. */
  constructor(sim: Sim, model: ModelPlayer, seed: number, seen: Iterable<string> = []) {
    this.sim = sim;
    this.m = model;
    this.seen = new Set(seen);
    this.policy = new Policy(model.policy, seed, model.handsUntil);
    const chute = sim.s.inlets[0];
    this.setAnchor(chute.u, chute.v);
  }

  // --------------------------------------------------------------------------
  // the tick

  /** Decide this tick's input (and send any commands first). */
  tick(): InputFrame {
    const sim = this.sim;
    const s = sim.s;
    const p = s.p;
    const inp = this.inp;
    inp.mf = 0;
    inp.ms = 0;
    inp.yaw = p.yaw;
    inp.aimYaw = p.aimYaw;
    inp.aimPitch = p.aimPitch;
    inp.buttons = BTN_POUR;
    this.idleDue += this.m.idle * DT;

    // the shift is over: the bot stands where it rang the bell
    if (s.endTick >= 0) return inp;
    if (this.dwell > 0) {
      this.dwell -= DT;
      this.goalTicks.dwell++;
      this.useTicks = 0;
      return inp;
    }
    // the protected sprinkle is the only one left: everything else has stopped
    if (s.lastOne >= 0 && this.goal.k !== 'end') {
      this.leaveLanes();
      this.dropPlans();
      this.lanes = null;
      this.tile = -1;
      this.goal = { k: 'end' };
    }
    this.goalTicks[this.goal.k]++;
    switch (this.goal.k) {
      case 'pour':
        this.doPour(this.goal);
        break;
      case 'return':
        this.doReturn();
        break;
      case 'errand':
        this.doErrand(this.goal);
        break;
      case 'fly':
        this.doFly(this.goal);
        break;
      case 'find':
        this.doFind(this.goal);
        break;
      case 'dowse':
        this.doDowse(this.goal);
        break;
      case 'end':
        this.doEnd();
        break;
      case 'wait':
        if (s.tick >= this.noWorkUntil) {
          this.goal = { k: 'work' };
          if (this.nextTile() < 0) this.visit();
        }
        break;
      default:
        this.doWork();
    }
    if (this.goal.k === 'work') this.maybeGust();
    this.useTicks = (inp.buttons & BTN_USE) !== 0 ? this.useTicks + 1 : 0;
    return inp;
  }

  // --------------------------------------------------------------------------
  // the fan

  /**
   * The Fan Remote: the model calls its share of the gusts the cooldown allows,
   * at most one banked, with the gust key, at the point gustTarget picks. The
   * hands go on with the work (the aim turns for the one tick of the press).
   */
  private maybeGust(): void {
    const sim = this.sim;
    const s = sim.s;
    const d = sim.d;
    if (d.fanUnlocked < 1 || this.handsOff()) return;
    this.fanBudget = Math.min(1, this.fanBudget + (this.m.share * DT) / Math.max(0.5, d.fanCooldown));
    if (this.fanBudget < 1 || s.tick < this.nextGustLook || !fanReady(sim) || travelling(sim)) return;
    this.nextGustLook = s.tick + GUST_LOOK;
    if (!this.gustTarget()) return;
    this.inp.aimYaw = _aim[0];
    this.inp.aimPitch = _aim[1];
    this.inp.buttons |= BTN_GUST;
    this.fanBudget -= 1;
    this.habits.gusts++;
  }

  /**
   * Where to point a gust (the aim written into _aim): of the points on a grid
   * GUST_GRID apart within the fan's reach, the one whose swath (from the point
   * on, away from the player) would take the most that the work in hand is not
   * about to take anyway (gustWorth); false when the best is under GUST_FILL of
   * a full swath, or the aim at it would land somewhere else (the glaze hides
   * it from the eye).
   */
  private gustTarget(): boolean {
    const sim = this.sim;
    const p = sim.s.p;
    const plan = _gplan;
    const reach = TOOL_TUNING.gustReach - 0.5;
    const ring = ringAt(p.v);
    const n = Math.floor(reach / GUST_GRID);
    _gcand.length = 0;
    for (let i = -n; i <= n; i++) {
      for (let j = -n; j <= n; j++) {
        const a = i * GUST_GRID;
        const b = j * GUST_GRID;
        if ((i === 0 && j === 0) || a * a + b * b > reach * reach) continue;
        const tv = p.v + b / R_TUBE;
        if (tv <= -V_MAX || tv >= V_MAX) continue;
        const tu = wrapTau(p.u + a / ring);
        if (!planGustAt(sim, tu, tv, plan)) continue;
        const worth = this.gustWorth(plan);
        if (worth >= GUST_FILL) _gcand.push(worth, tu, tv);
      }
    }
    // the best first; at most three tried
    for (let k = 0; k < 3 && _gcand.length > 0; k++) {
      let best = 0;
      for (let c = 3; c < _gcand.length; c += 3) if (_gcand[c] > _gcand[best]) best = c;
      const tu = _gcand[best + 1];
      const tv = _gcand[best + 2];
      _gcand.splice(best, 3);
      aimAngles(p.u, p.v, fanEye(sim), tu, tv, _aim);
      if (planGust(sim, _aim[0], _aim[1], plan) && surfDist(plan.tu, plan.tv, tu, tv) < 1) return true;
    }
    return false;
  }

  /**
   * What a gust's swath would add, as a share of a full swath: its glaze,
   * sampled every GUST_STEP metres along it, at its middle and a third of its
   * width either side, up to where it will die, leaving out what lies on the
   * lanes the vac or the Glazier is about to work (the lane in hand and the
   * lanes after it, as wide as each clears): a gust there takes only
   * what the deck would have taken, and the deck then drives over bare glaze.
   */
  private gustWorth(plan: GustPlan): number {
    const sim = this.sim;
    const s = sim.s;
    const lanes = this.lanes;
    let half = 0;
    let u0 = 0;
    let run = 0;
    if (lanes && lanes.lane < lanes.lanes.length) {
      half = lanes.tool === TOOL_RIDE ? (sim.d.deckWidth * (1 + followShare(sim) * sim.d.flySwarm)) / 2 : lanes.half;
      u0 = lanes.ti0 * 8 * DU;
      run = lanes.n * 8 * DU;
    }
    const cy = Math.cos(plan.yaw);
    const sy = Math.sin(plan.yaw);
    const side = plan.wid / 3;
    const steps = Math.floor(plan.len / GUST_STEP);
    let u = plan.tu;
    let v = plan.tv;
    let worth = 0;
    for (let i = 0; i <= steps; i++) {
      if (i > 0) {
        u = wrapTau(u + (GUST_STEP * cy) / ringAt(v));
        v += (GUST_STEP * sy) / R_TUBE;
      }
      for (let j = -1; j <= 1; j++) {
        const vv = v + (j * side * cy) / R_TUBE;
        if (vv <= -V_MAX || vv >= V_MAX) continue;
        const uu = wrapTau(u - (j * side * sy) / ringAt(vv));
        if (s.rem[cellAt(uu, vv)] === 0) continue;
        if (half > 0 && wrapTau(uu - u0) <= run && this.onLanes(vv, half)) continue;
        worth++;
      }
    }
    return worth / (3 * (Math.floor(sim.d.gustLength / GUST_STEP) + 1));
  }

  /** Does v lie on the lane in hand or a lane after it (each `half` metres either side of its middle)? */
  private onLanes(v: number, half: number): boolean {
    const plan = this.lanes!;
    for (let k = plan.lane; k < plan.lanes.length; k++) if (Math.abs(v - plan.lanes[k]) * R_TUBE <= half) return true;
    return false;
  }

  // --------------------------------------------------------------------------
  // the end of the shift

  /**
   * The protected sprinkle is the only one left: the free ride home (unless
   * already at the Pass), the tweezers, the last pluck; then the bell.
   */
  private doEnd(): void {
    const sim = this.sim;
    const s = sim.s;
    const p = s.p;
    const w = sim.world;
    if (travelling(sim)) return;
    if (s.remaining > 0) {
      if (!this.rodeHome) {
        this.rodeHome = true;
        if (!atPass(sim) && this.send({ t: 'home' })) return;
      }
      if (p.tool !== TOOL_TWEEZERS) {
        this.send({ t: 'tool', tool: TOOL_TWEEZERS });
        return;
      }
      const h = slotHash(w.lastCell, w.lastSlot);
      const tu = slotU(w.lastCell, w.lastSlot, h);
      const tv = slotV(w.lastCell, w.lastSlot, h);
      if (surfDist(p.u, p.v, tu, tv) > TOOL_TUNING.tweezersReach - 0.15) {
        this.walk(tu, tv, false);
        return;
      }
      this.aimAt(tu, tv);
      this.inp.buttons |= BTN_USE;
      return;
    }
    if (!atBell(sim)) {
      const bell = passProp('bell');
      this.walk(wrapTau(bell.x / R_MAJOR), bell.y / R_TUBE, false);
      return;
    }
    // a press at the bell is not sent during the silence after the pluck (D170): a person hears the
    // bell's call, then rings it
    if (this.clearedAt >= 0 && s.tick < this.clearedAt + BELL_AFTER_PLUCK_TICKS) return;
    this.send({ t: 'bell' });
  }

  /** Stand still for a while, for a reason (the report adds them up). */
  private stand(secs: number, why: string): void {
    if (secs <= 0) return;
    this.dwell += secs;
    this.standSecs[why] = (this.standSecs[why] ?? 0) + secs;
  }

  /** Read what happened in the step (counts the tool's actions). */
  observe(ev: readonly SimEvent[]): void {
    const s = this.sim.s;
    const tool = s.p.tool;
    this.vacTook = 0;
    if (tool === TOOL_BRUSH || tool === TOOL_SCRAPER || tool === TOOL_VAC || tool === TOOL_RIDE) {
      // area tools: count sprinkles taken (Clean Sweep's stragglers included)
      const n = s.removedBy[tool];
      if (this.remTool === tool) {
        this.done += n - this.remSeen;
        if (tool === TOOL_VAC) this.vacTook = n - this.remSeen;
      }
      this.remTool = tool;
      this.remSeen = n;
    } else this.remTool = -1;
    for (const e of ev) {
      if (e.t === 'pluck') {
        if (e.index === 0 && e.toPouch) this.done++;
      } else if (e.t === 'cleared') {
        this.clearedAt = s.tick;
      } else if (e.t === 'stroke') {
        // a stroke the pouch cut short is made again after pouring
        const full = this.sim.s.pouchN >= this.sim.d.pouchCap;
        if (!full && this.aimedLattice === this.li && this.li < this.latticeKeys.length) {
          this.stroked.add(this.latticeKeys[this.li]);
          this.li++;
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // moving

  /**
   * Head for (tu, tv) the quickest way: straight there, or by tube or zipline
   * when that is clearly shorter (bestTrip), boarding when at the inlet or the
   * anchor. Returns the distance left to (tu, tv) itself.
   */
  private walk(tu: number, tv: number, travel: boolean): number {
    const sim = this.sim;
    const p = sim.s.p;
    const dist = surfDist(p.u, p.v, tu, tv);
    if (travelling(sim)) return dist;
    this.bestTrip(tu, tv);
    const via = this.via;
    if (via.kind === VIA_TUBE) {
      const at = boardingInlet(sim);
      if (at >= 0 && at !== via.to && this.send({ t: 'tube', to: via.to })) return dist;
      if (at < 0) {
        this.steer(via.u, via.v, true);
        return dist;
      }
    } else if (via.kind === VIA_ZIP) {
      if (zipAnchorInReach(sim) === via.to && this.send({ t: 'zip' })) return dist;
      if (zipAnchorInReach(sim) < 0) {
        this.steer(via.u, via.v, true);
        return dist;
      }
    }
    this.steer(tu, tv, travel);
    return dist;
  }

  /**
   * The quickest way from the player to (tu, tv), in seconds: straight there,
   * by tube from the nearest inlet to the inlet nearest the end (with the tube
   * pass), or by the zipline across the hole. A tube or the zipline is taken
   * only when it saves a clear share of the trip. `via` is left saying where to
   * board first (its kind, the spot, and the inlet or anchor boarded at), or
   * VIA_NONE for straight there.
   */
  private bestTrip(tu: number, tv: number): number {
    const sim = this.sim;
    const s = sim.s;
    const p = s.p;
    const via = this.via;
    via.kind = VIA_NONE;
    const speed = p.tool === TOOL_RIDE ? sim.d.rideSpeed : sim.d.walkSpeed * sim.d.sprintMult;
    const far = surfDist(p.u, p.v, tu, tv);
    const straight = far / speed;
    if (far < SHORTCUT_MIN) return straight;
    let best = straight * SHORTCUT_GAIN;
    if (sim.d.tubePass >= 1 && s.inlets.length > 1) {
      let a = -1;
      let da = Infinity;
      let b = -1;
      let db = Infinity;
      for (let i = 0; i < s.inlets.length; i++) {
        const inl = s.inlets[i];
        const d0 = surfDist(p.u, p.v, inl.u, inl.v);
        if (d0 < da) {
          da = d0;
          a = i;
        }
        const d1 = surfDist(tu, tv, inl.u, inl.v);
        if (d1 < db) {
          db = d1;
          b = i;
        }
      }
      const t = (da + db) / speed + TRAVEL.tubeTicks / 60 + BOARD_SECS;
      if (a !== b && t < best) {
        best = t;
        via.kind = VIA_TUBE;
        via.u = s.inlets[a].u;
        via.v = s.inlets[a].v;
        via.to = b;
      }
    }
    if (sim.d.zipline >= 1) {
      for (let k = 0; k < 2; k++) {
        const from = zipAnchor(k);
        const to = zipAnchor(1 - k);
        const t = (surfDist(p.u, p.v, from.u, from.v) + surfDist(to.u, to.v, tu, tv)) / speed + TRAVEL.zipTicks / 60 + BOARD_SECS;
        if (t < best) {
          best = t;
          via.kind = VIA_ZIP;
          via.u = from.u;
          via.v = from.v;
          via.to = k;
        }
      }
    }
    return via.kind === VIA_NONE ? straight : best;
  }

  /**
   * Steer straight for (tu, tv): set the heading and the stick (on the Glazier,
   * the steering and the throttle). Near the Pass the bot walks around the
   * furniture and enters from the open side. Returns the distance left.
   */
  private steer(tu: number, tv: number, travel: boolean): number {
    const p = this.sim.s.p;
    const inp = this.inp;
    const dist = surfDist(p.u, p.v, tu, tv);
    let wu = tu;
    let wv = tv;
    if (surfDist(p.u, p.v, 0, 0) < NAV_RADIUS || surfDist(tu, tv, 0, 0) < NAV_RADIUS) {
      passXY(p.u, p.v, _a);
      passXY(tu, tv, _b);
      nextWaypoint(_a[0], _a[1], _b[0], _b[1], _wp);
      if (_wp[0] !== _b[0] || _wp[1] !== _b[1]) {
        wu = wrapTau(_wp[0] / R_MAJOR);
        wv = _wp[1] / R_TUBE;
      }
    }
    const ring = ringAt(0.5 * (p.v + wv));
    const de = wrapPi(wu - p.u) * ring;
    const ds = (wv - p.v) * R_TUBE;
    const leg = Math.sqrt(de * de + ds * ds);
    if (leg < 1e-6) return dist;
    const heading = datan2(ds, de);
    const last = wu === tu && wv === tv;
    if (p.tool === TOOL_RIDE) {
      // the Glazier turns on the spot, so a big turn is made standing
      const err = wrapPi(heading - p.rideYaw);
      inp.ms = clamp(-err * 3, -1, 1);
      const ae = Math.abs(err);
      let mf = ae < 0.3 ? 1 : ae < 1 ? 0.35 : 0;
      if (last && leg < 2) mf = Math.min(mf, leg / 2);
      inp.mf = mf;
      return dist;
    }
    inp.yaw = heading;
    let mf = travel ? 1 / (1 + this.m.extraWalk) : 1;
    if (last && leg < 0.6) mf = Math.min(mf, leg / 0.6);
    inp.mf = mf;
    if (travel && leg > 2.5) inp.buttons |= BTN_SPRINT;
    return dist;
  }

  // --------------------------------------------------------------------------
  // work

  private setAnchor(u: number, v: number): void {
    this.anchorU = u;
    this.anchorV = v;
    const dist = new Float64Array(TILES);
    for (let t = 0; t < TILES; t++) dist[t] = surfDist(u, v, tileCenterU(t), tileCenterV(t));
    const order = new Int32Array(TILES);
    for (let t = 0; t < TILES; t++) order[t] = t;
    order.sort((a, b) => dist[a] - dist[b] || a - b);
    this.order = order;
    this.ptr = 0;
  }

  private workable(t: number): boolean {
    const s = this.sim.s;
    return s.tileDone[t] === 0 && s.tileRem[t] > 0 && s.zoneCert[this.sim.world.tileZone[t]] === 1 && !this.skip.has(t);
  }

  /**
   * A tile for the Glazier: it still holds most of its sprinkles, enough that
   * the deck takes more there than the best tool on foot would.
   */
  private fresh(t: number): boolean {
    const f = this.sim.s.tileRem[t] / this.sim.world.tileStart[t];
    return f >= RIDE_FRESH && f * this.areaRate(TOOL_RIDE) > this.areaRate(this.bestTool());
  }

  /** The Glazier is unlocked and, on fresh glaze, beats every tool on foot. */
  private rideBest(): boolean {
    return this.sim.d.rideUnlocked >= 1 && this.areaRate(TOOL_RIDE) > this.areaRate(this.bestTool());
  }

  /**
   * The next tile to work: the nearest workable tile of the oldest certified zone
   * that still has work (the reference player finishes a zone before moving on;
   * working the newest zone is the far-zone rusher's policy), else the nearest
   * workable tile of any zone.
   */
  private nextTile(): number {
    const s = this.sim.s;
    const zoneOf = this.sim.world.tileZone;
    const order = this.order;
    while (this.ptr < order.length && (s.tileDone[order[this.ptr]] !== 0 || s.tileRem[order[this.ptr]] === 0)) this.ptr++;
    // the zone worked first: the oldest certified zone with work left (the far-zone rusher: the newest)
    let oldest = 0;
    for (let z = 1; z < s.zoneCert.length; z++) {
      if (s.zoneCert[z] === 1 && s.zoneRem[z] > 0) {
        oldest = z;
        if (this.m.work !== 'newest') break;
      }
    }
    // working towards a colour order: its zone first
    const ordered = this.orderZone();
    if (ordered > 0) oldest = ordered;
    // the leftovers of the zone being finished (the pockets the Glazier left behind) go to the crew
    // (crewSpot); a player with no colony or post works them on foot before the Glazier drives on,
    // when they are a couple of minutes' work (D165, D184)
    const leftovers = oldest > 0 && !this.hasFixedCrew() && s.zoneRem[oldest] <= FINISH_SECS * rawRate(this.bestTool(), this.sim.d);
    // a hand order where the Glazier is the tool: off the seat at the end of the stretch being driven,
    // and plucked on the thickest glaze near the player rather than in the Glazier's wake (D211)
    if (oldest > 0 && this.ticketTool() === TOOL_TWEEZERS && this.rideBest()) {
      const thick = this.thickNear();
      if (thick >= 0) return thick;
    }
    // with the Glazier: fresh glaze, in the oldest zone that still has a stretch worth driving
    // (the next stretch near where the last one ended, when there is one)
    if (oldest > 0 && !leftovers && this.rideBest() && this.ticketTool() < 0) {
      if (this.rideZone >= oldest) {
        const near = this.rideNear(this.rideZone);
        if (near >= 0) return near;
      }
      let tries = 0;
      for (let z = oldest; z < s.zoneCert.length && tries < RIDE_TRIES; z++) {
        if (s.zoneCert[z] !== 1 || s.zoneRem[z] === 0) continue;
        for (let k = this.ptr; k < order.length && tries < RIDE_TRIES; k++) {
          const t = order[k];
          if (zoneOf[t] !== z || this.onFoot.has(t) || !this.workable(t) || !this.fresh(t)) continue;
          tries++;
          const plan = this.buildLanes(t, TOOL_RIDE);
          if (plan) {
            this.lanes = plan;
            this.rideZone = z;
            return t;
          }
          // a pocket: left for later, on foot
          this.onFoot.add(t);
        }
      }
    }
    let any = -1;
    for (let k = this.ptr; k < order.length; k++) {
      const t = order[k];
      if (!this.workable(t)) continue;
      if (zoneOf[t] === oldest) return t;
      if (any < 0) any = t;
    }
    return any;
  }

  /**
   * A stretch for the Glazier near the player (zones up to `maxZone`), nearest
   * first: the first whose plan clears RIDE_GOOD of the deck's rate, else the
   * best of the RIDE_TRIES tried (LG-4): the tile it starts from, with the plan
   * set, or -1.
   */
  private rideNear(maxZone: number): number {
    const sim = this.sim;
    const p = sim.s.p;
    const zoneOf = sim.world.tileZone;
    const ci = Math.floor(wrapTau(p.u) / (8 * DU));
    const cj = Math.floor((p.v + V_MAX) / (8 * DV));
    const cand: number[] = [];
    const dist: number[] = [];
    for (let dj = -NEAR_ROWS; dj <= NEAR_ROWS; dj++) {
      const j = cj + dj;
      if (j < 0 || j >= TV) continue;
      for (let di = -NEAR_COLS; di <= NEAR_COLS; di++) {
        const t = (j << TU_SHIFT) | ((ci + di) & (TU - 1));
        if (zoneOf[t] > maxZone || this.onFoot.has(t) || !this.workable(t) || !this.fresh(t)) continue;
        cand.push(t);
        dist.push(surfDist(p.u, p.v, tileCenterU(t), tileCenterV(t)));
      }
    }
    const idx = cand.map((_, k) => k).sort((a, b) => dist[a] - dist[b] || cand[a] - cand[b]);
    let tries = 0;
    const good = RIDE_GOOD * this.m.share * this.areaRate(TOOL_RIDE);
    let best: LanePlan | null = null;
    let bestT = -1;
    let bestRate = 0;
    for (const k of idx) {
      if (tries++ >= RIDE_TRIES) break;
      const t = cand[k];
      const plan = this.buildLanes(t, TOOL_RIDE);
      if (plan) {
        if (this.planRate > bestRate) {
          best = plan;
          bestT = t;
          bestRate = this.planRate;
        }
        if (bestRate >= good) break;
        continue;
      }
      this.onFoot.add(t);
    }
    if (best) this.lanes = best;
    return bestT;
  }

  private standPoint(t: number, out: number[]): void {
    let u = tileCenterU(t);
    let v = tileCenterV(t);
    if (v > V_LIMIT) v = V_LIMIT;
    else if (v < -V_LIMIT) v = -V_LIMIT;
    if (surfDist(u, v, 0, 0) < NAV_RADIUS) {
      passXY(u, v, _a);
      if (!clearSpot(_a[0], _a[1])) {
        freeSpot(_a[0], _a[1], _b);
        u = wrapTau(_b[0] / R_MAJOR);
        v = _b[1] / R_TUBE;
      }
    }
    out[0] = u;
    out[1] = v;
  }

  /**
   * Sprinkles a second the model achieves with a tool while it works, before
   * the share: the raw rate, less the overlap for tools that sweep an area
   * (the brush's raw rate already counts the discs' own overlap). The vac's
   * limit is its suction, so overlapping lanes cost it nothing.
   */
  private areaRate(tool: number): number {
    const raw = rawRate(tool, this.sim.d);
    switch (tool) {
      case TOOL_BRUSH:
        return (raw / 0.85) * (1 - this.m.overlap);
      case TOOL_SCRAPER:
      case TOOL_RIDE:
        return raw * (1 - this.m.overlap);
      default:
        return raw;
    }
  }

  /** The best tool the player owns for work on foot (by what it takes a second in the model's hands). */
  private bestTool(): number {
    let best = TOOL_TWEEZERS;
    let r = this.areaRate(TOOL_TWEEZERS);
    for (const t of [TOOL_BRUSH, TOOL_SCRAPER, TOOL_VAC]) {
      const x = this.areaRate(t);
      if (x > r) {
        r = x;
        best = t;
      }
    }
    return best;
  }

  /** The tool for a tile: the Glazier on fresh glaze when it is the fastest, else the best tool on foot. */
  private toolFor(t: number): number {
    const asked = this.ticketTool();
    if (asked >= 0) return asked;
    const hand = this.bestTool();
    if (this.sim.d.rideUnlocked >= 1 && this.fresh(t) && !this.onFoot.has(t)) return TOOL_RIDE;
    return hand;
  }

  private send(cmd: Command): boolean {
    return applyCommand(this.sim, cmd);
  }

  private hasPager(): boolean {
    return this.sim.d.pager >= 1;
  }

  private needPour(): boolean {
    const sim = this.sim;
    const d = sim.d;
    if (sim.hooked >= 0) return false;
    if (sim.s.p.tool === TOOL_RIDE) return hopperRoom(sim) < rawRate(TOOL_RIDE, d);
    const room = d.pouchCap - sim.s.pouchN;
    switch (sim.s.p.tool) {
      case TOOL_BRUSH:
        return room < 0.4 * Math.PI * d.brushRadius * d.brushRadius * DENSITY;
      case TOOL_SCRAPER:
        return room < 0.5 * rawRate(TOOL_SCRAPER, d);
      case TOOL_VAC:
        return room < 0.5 * d.vacSuction;
      default:
        return room < Math.max(1, Math.round(d.multiPluck));
    }
  }

  /**
   * Ration the tool to the model's share of its raw rate: `rate` is actions a
   * second for the tweezers, and sprinkles a second (raw rate less the model's
   * overlap) for the area tools, whose work is counted in sprinkles taken. The
   * area tools may therefore stroke or push more often to make up for patches
   * the bot covers less neatly than the model, but never beat the model.
   */
  private accrue(rate: number): void {
    this.allow += this.m.share * rate * DT;
    const cap = this.done + rate * BANK_SECS;
    if (this.allow > cap) this.allow = cap;
  }

  private dropPlans(): void {
    this.scrape = null;
    this.lanes = null;
    this.lattice = [];
  }

  private doWork(): void {
    const sim = this.sim;
    const s = sim.s;
    const p = s.p;
    const tick = s.tick;

    if (this.handsOff()) {
      this.manage();
      return;
    }
    // the pouch (or the Glazier's hopper) first
    if (this.needPour()) {
      this.startPour(false);
      return;
    }
    // an idle block, now and then
    const block = this.m.idle * IDLE_PERIOD;
    if (block > 0 && this.idleDue >= block) {
      this.idleDue -= block;
      this.stand(block, 'idle');
      return;
    }
    // now and then: shopping, inlets, crew
    if (tick >= this.nextChecks) {
      this.nextChecks = tick + 60;
      if (this.housekeeping()) return;
    }
    // a fly that landed nearby, a find lying out, a look with the fork
    if (this.sideTrip()) return;
    // a buried find being uncovered: its tile first
    if (this.findTile >= 0) {
      if (s.finds[this.findFor] !== FIND_BURIED || !this.workable(this.findTile)) {
        this.findTile = -1;
        this.findFor = -1;
      } else if (this.lanes === null && this.tile !== this.findTile) {
        this.dropPlans();
        this.onFoot.add(this.findTile);
        this.tile = this.findTile;
        this.tileSince = tick;
        this.tileRemAt = s.tileRem[this.tile];
      }
    }
    // a tile to work (a lane plan carries on over its band until its lanes are done)
    if (this.lanes === null && (this.tile < 0 || !this.workable(this.tile))) {
      this.dropPlans();
      this.tile = this.nextTile();
      this.tileSince = tick;
      this.tileRemAt = this.tile >= 0 ? s.tileRem[this.tile] : 0;
      if (this.tile < 0) {
        // nothing certified is left: the next certificate (or the credit for it) is next
        this.goal = { k: 'wait' };
        this.noWorkUntil = tick + 60;
        if (this.hasPager()) this.visit();
        else if (surfDist(p.u, p.v, 0, 0) > 4 || s.pouchN > 0) this.startPour(true);
        return;
      }
    }
    // the right tool for it
    const tool = this.lanes ? this.lanes.tool : this.toolFor(this.tile);
    if (p.tool !== tool) {
      if (!this.send({ t: 'tool', tool })) {
        this.lanes = null;
        return;
      }
      this.scrape = null;
      this.lattice = [];
      this.allow = 0;
      this.done = 0;
      return;
    }
    if (this.lanes) {
      // a plan that never ends is given up (should not happen; counted in the report)
      if (tick - this.lanes.since > 60 * PLAN_LIMIT) {
        this.standSecs.lostPlans = (this.standSecs.lostPlans ?? 0) + 1;
        this.lanes = null;
        if (this.tile >= 0) this.skip.add(this.tile);
        this.tile = -1;
        return;
      }
    } else if (tick - this.tileSince > 60 * 90) {
      // a tile that will not finish is left behind (should not happen; counted in the report)
      if (s.tileRem[this.tile] === this.tileRemAt) {
        this.skip.add(this.tile);
        this.tile = -1;
        return;
      }
      this.tileSince = tick;
      this.tileRemAt = s.tileRem[this.tile];
    }
    switch (tool) {
      case TOOL_BRUSH:
        this.workBrush();
        break;
      case TOOL_SCRAPER:
        this.workScraper();
        break;
      case TOOL_VAC:
        this.workVac();
        break;
      case TOOL_RIDE:
        this.workRide();
        break;
      default:
        this.workTweezers();
    }
  }

  /** The first sprinkle left in a tile (never the protected last one), as cell * 16 + slot; -1 if none. */
  private findSprinkle(t: number): number {
    const s = this.sim.s;
    const w = this.sim.world;
    const ti = t & (TU - 1);
    const tj = t >>> TU_SHIFT;
    for (let r = 0; r < 8; r++) {
      const base = ((tj * 8 + r) << GU_SHIFT) | (ti * 8);
      for (let q = 0; q < 8; q++) {
        const cell = base + q;
        let m = s.rem[cell];
        if (cell === w.lastCell) m &= ~(1 << w.lastSlot);
        if (m !== 0) return cell * 16 + (31 - Math.clz32(m & -m));
      }
    }
    return -1;
  }

  private aimAt(tu: number, tv: number): void {
    const p = this.sim.s.p;
    aimAngles(p.u, p.v, EYE_HEIGHT + p.hop, tu, tv, _aim);
    this.inp.aimYaw = _aim[0];
    this.inp.aimPitch = _aim[1];
  }

  private readonly _sp = [0, 0];
  /** The first leg of the trip in hand (bestTrip): how, where to board, and the inlet or anchor boarded at. */
  private readonly via = { kind: VIA_NONE, u: 0, v: 0, to: 0 };

  private workTweezers(): void {
    const sim = this.sim;
    const p = sim.s.p;
    const sp = this._sp;
    this.standPoint(this.tile, sp);
    const ds = surfDist(p.u, p.v, sp[0], sp[1]);
    if (ds > 1.0) {
      this.walk(sp[0], sp[1], ds > 6);
      if (ds < 4) this.accrue(sim.d.pluckRate);
      return;
    }
    const k = this.findSprinkle(this.tile);
    if (k < 0) {
      this.tile = -1;
      return;
    }
    const cell = Math.floor(k / 16);
    const slot = k & 15;
    const h = slotHash(cell, slot);
    const tu = slotU(cell, slot, h);
    const tv = slotV(cell, slot, h);
    this.accrue(sim.d.pluckRate);
    if (surfDist(p.u, p.v, tu, tv) > TOOL_TUNING.tweezersReach - 0.15) {
      this.walk(tu, tv, false);
      return;
    }
    this.aimAt(tu, tv);
    if (this.allow - this.done >= 0) this.inp.buttons |= BTN_USE;
  }

  /**
   * Stroke centres inside a tile, from one hex lattice laid over the whole
   * frosting (so neighbouring tiles' strokes mesh instead of overlapping), at
   * the spacing the model's overlap allows. Rows run along u; each row is
   * spaced in metres at its own ring radius.
   */
  private buildLattice(t: number): void {
    const d = this.sim.d;
    const r = d.brushRadius;
    const want = (2 * Math.PI * r * r * (1 - this.m.overlap)) / Math.sqrt(3);
    const a = Math.min(Math.sqrt(3) * r, Math.sqrt(want));
    const rowH = (Math.sqrt(3) / 2) * a;
    if (a !== this.latticeA) {
      // a new brush size: a new lattice
      this.latticeA = a;
      this.stroked.clear();
    }
    const ti = t & (TU - 1);
    const tj = t >>> TU_SHIFT;
    // every lattice point whose disc reaches into the tile and that has not been stroked yet
    const reach = r * 0.5;
    const v0 = -V_MAX + tj * 8 * DV - reach / R_TUBE;
    const v1 = -V_MAX + (tj + 1) * 8 * DV + reach / R_TUBE;
    const out: number[] = [];
    const keys: number[] = [];
    const j0 = Math.ceil(((v0 + V_MAX) * R_TUBE) / rowH - 0.5);
    for (let j = j0; ; j++) {
      const v = -V_MAX + ((j + 0.5) * rowH) / R_TUBE;
      if (v >= v1) break;
      if (v < v0 || v > V_LIMIT + 0.02 || v < -V_LIMIT - 0.02) continue;
      const ring = ringAt(v);
      const u0 = ti * 8 * DU - reach / ring;
      const u1 = (ti + 1) * 8 * DU + reach / ring;
      const shift = (j & 1) * 0.5;
      const i0 = Math.ceil((u0 * ring) / a - shift);
      const row: number[] = [];
      for (let i = i0; ; i++) {
        const u = ((i + shift) * a) / ring;
        if (u >= u1) break;
        const key = (j + 4096) * 65536 + ((i + 65536) & 65535);
        if (u >= u0 && !this.stroked.has(key)) row.push(u, key);
      }
      if (j & 1) {
        // boustrophedon
        for (let k = row.length - 2; k >= 0; k -= 2) {
          out.push(wrapTau(row[k]), v);
          keys.push(row[k + 1]);
        }
      } else
        for (let k = 0; k < row.length; k += 2) {
          out.push(wrapTau(row[k]), v);
          keys.push(row[k + 1]);
        }
    }
    this.lattice = out;
    this.latticeKeys = keys;
    this.li = 0;
    this.litCounted = -1;
  }

  /** Sprinkles left under a disc (the protected last one not counted), up to `stop`. */
  private countDisc(u: number, v: number, r: number, stop: number): number {
    return discCount(this.sim, u, v, r, stop);
  }

  private workBrush(): void {
    const sim = this.sim;
    const p = sim.s.p;
    const d = sim.d;
    const sp = this._sp;
    this.standPoint(this.tile, sp);
    const ds = surfDist(p.u, p.v, sp[0], sp[1]);
    if (ds > 0.8) {
      this.walk(sp[0], sp[1], ds > 6);
      if (ds < 4) this.accrue(this.areaRate(TOOL_BRUSH));
      return;
    }
    if (this.lattice.length === 0) this.buildLattice(this.tile);
    this.accrue(this.areaRate(TOOL_BRUSH));
    let tu = 0;
    let tv = 0;
    let found = false;
    // a stroke is worth making where at least a third of a full disc is left
    const worth = Math.max(1, Math.ceil((Math.PI * d.brushRadius * d.brushRadius * DENSITY) / 3));
    while (this.li * 2 < this.lattice.length) {
      tu = this.lattice[this.li * 2];
      tv = this.lattice[this.li * 2 + 1];
      if (this.li === this.litCounted || this.countDisc(tu, tv, d.brushRadius, worth) >= worth) {
        this.litCounted = this.li;
        found = true;
        break;
      }
      this.li++;
    }
    this.aimedLattice = -1;
    if (found) {
      this.aimedLattice = this.li;
    } else {
      // stragglers between strokes: aim at what is left until Clean Sweep takes the rest
      const k = this.findSprinkle(this.tile);
      if (k < 0) {
        this.tile = -1;
        return;
      }
      const cell = Math.floor(k / 16);
      const slot = k & 15;
      const h = slotHash(cell, slot);
      tu = slotU(cell, slot, h);
      tv = slotV(cell, slot, h);
    }
    if (surfDist(p.u, p.v, tu, tv) > TOOL_TUNING.brushReach - 0.15) {
      this.walk(tu, tv, false);
      return;
    }
    this.aimAt(tu, tv);
    if (this.allow - this.done >= 1) this.inp.buttons |= BTN_USE;
  }

  private buildScrape(t: number): ScrapePlan {
    const d = this.sim.d;
    const ti = t & (TU - 1);
    const tj = t >>> TU_SHIFT;
    let a = ti;
    let b = ti;
    const row = tj << TU_SHIFT;
    while (b - ti < RUN_REACH && this.workable(row | ((b + 1) & (TU - 1)))) b++;
    while (ti - a < RUN_REACH && this.workable(row | ((a - 1 + TU) & (TU - 1)))) a--;
    const v0 = -V_MAX + tj * 8 * DV;
    const height = ROW_H;
    const w = d.bladeWidth;
    const spacing = w * (1 - this.m.overlap);
    const lanes: number[] = [];
    if (w >= height) lanes.push(height / 2);
    else {
      for (let y = w / 2; y < height - w / 2; y += spacing) lanes.push(y);
      lanes.push(height - w / 2);
    }
    let lv = lanes.map((y) => v0 + y / R_TUBE);
    lv = lv.map((v) => (v > V_LIMIT ? V_LIMIT : v < -V_LIMIT ? -V_LIMIT : v));
    return { tj, ti0: (a + TU) & (TU - 1), n: b - a + 1, lanes: lv, lane: 0, dir: 1, phase: 'approach', x0: NaN };
  }

  private workScraper(): void {
    const sim = this.sim;
    const p = sim.s.p;
    if (!this.scrape) this.scrape = this.buildScrape(this.tile);
    const plan = this.scrape;
    if (plan.lane >= plan.lanes.length) {
      // the run is done; whatever is left in its tiles is picked by the next plan
      this.scrape = null;
      this.tile = -1;
      return;
    }
    const v = plan.lanes[plan.lane];
    const ring = ringAt(v);
    const uA = plan.ti0 * 8 * DU;
    const len = plan.n * 8 * DU * ring;
    const ahead = TOOL_TUNING.bladeAhead;
    const margin = 0.1;
    const xStart = plan.dir > 0 ? -margin - ahead : len + margin + ahead;
    const xEnd = plan.dir > 0 ? len + margin - ahead : -margin + ahead;
    const x = wrapPi(p.u - uA) * ring; // feet, metres from the west end of the run
    this.accrue(this.areaRate(TOOL_SCRAPER));
    if (plan.phase === 'approach') {
      const sx = plan.x0 === plan.x0 ? plan.x0 : xStart;
      const tu = uA + sx / ring;
      const left = surfDist(p.u, p.v, tu, v);
      if (left > 0.12) {
        this.walk(tu, v, left > 6);
        return;
      }
      plan.phase = 'push';
      plan.x0 = NaN;
    }
    // pushing along the lane
    this.inp.yaw = plan.dir > 0 ? 0 : PI;
    // stay on the lane: a small correction across it
    const off = (v - p.v) * R_TUBE;
    this.inp.ms = Math.max(-0.3, Math.min(0.3, -off * plan.dir * 2));
    if ((x - xEnd) * plan.dir >= 0) {
      plan.lane++;
      plan.dir = -plan.dir;
      plan.phase = 'approach';
      plan.x0 = NaN;
      this.inp.ms = 0;
      return;
    }
    if (this.allow - this.done >= 0) {
      this.inp.mf = 1;
      this.inp.buttons |= BTN_USE;
    } else {
      this.inp.ms = 0;
    }
  }

  // --------------------------------------------------------------------------
  // the vac and the Glazier: lanes over bands of rows

  /**
   * A band of `k` tile rows around tile t (on a fixed grid of rows, so that
   * neighbouring plans meet edge to edge) and the run of tile columns around t
   * where the band has work: for the Glazier, fresh glaze.
   */
  private band(t: number, k: number, tool: number): Band {
    const sim = this.sim;
    const rem = sim.s.tileRem;
    const start = sim.world.tileStart;
    const tj = t >>> TU_SHIFT;
    const ti = t & (TU - 1);
    const tj0 = Math.floor(tj / k) * k;
    const tj1 = Math.min(TV - 1, tj0 + k - 1);
    const colLeft = (c: number): number => {
      const col = c & (TU - 1);
      let any = false;
      let left = 0;
      let all = 0;
      for (let j = tj0; j <= tj1; j++) {
        const tt = (j << TU_SHIFT) | col;
        if (this.workable(tt)) {
          any = true;
          left += rem[tt];
        }
        all += start[tt];
      }
      return any && (tool !== TOOL_RIDE || left >= RIDE_FRESH * all) ? left : -1;
    };
    const reach = LANE_REACH[tool];
    let take = Math.max(0, colLeft(ti));
    let a = ti;
    let b = ti;
    for (let x: number; b - ti < reach && (x = colLeft(b + 1)) >= 0; b++) take += x;
    for (let x: number; ti - a < reach && (x = colLeft(a - 1)) >= 0; a--) take += x;
    return { tj0, rows: tj1 - tj0 + 1, a, n: b - a + 1, take };
  }

  /**
   * Lanes over a band of rows around tile t. The vac walks one lane down the
   * middle of a strip as wide as its cone reaches across (less the model's
   * overlap), a whole number of rows. The Glazier drives lanes no further apart
   * than the strip it clears is wide less the overlap (its deck, and beside it
   * the swarm's share of the take when the swarm follows); it tries every band
   * height up to RIDE_ROWS rows and keeps the one that clears the most a second
   * (the glaze left in the band over the time its lanes, turns, the approach
   * and the drive there take). Null when even that is no better than the best
   * tool on foot: a pocket of fresh glaze among finished tiles, or one too far
   * to be worth the drive, is left to the crew or cleaned up on foot (D184).
   * The first lane starts at the end of the run nearer the player (and the
   * nearer edge of the band).
   */
  private buildLanes(t: number, tool: number): LanePlan | null {
    const sim = this.sim;
    const d = sim.d;
    const p = sim.s.p;
    let band: Band;
    let half = 0;
    const lanes: number[] = [];
    if (tool === TOOL_VAC) {
      const across = 2 * d.vacRange * dsin(d.vacCone * DEG) * (1 - this.m.overlap);
      band = this.band(t, Math.max(1, Math.floor(across / ROW_H)), tool);
      const H = band.rows * ROW_H;
      lanes.push(-V_MAX + band.tj0 * 8 * DV + H / 2 / R_TUBE);
      half = H / 2;
    } else {
      // the swarm that follows takes flySwarm for every sprinkle the deck takes, beside the deck (D151):
      // the strip a lane clears is that much wider than the deck
      const w = d.deckWidth * (1 + followShare(sim) * d.flySwarm);
      const S = w * (1 - this.m.overlap);
      const speed = d.rideSpeed;
      const ends = 2 * (TOOL_TUNING.deckAhead + TOOL_TUNING.deckDepth / 2);
      // the drive to the plan counts in its rate: a small stretch far away is not worth it
      const drive = surfDist(p.u, p.v, tileCenterU(t), tileCenterV(t)) / speed;
      let best: Band | null = null;
      let bestRate = 0;
      let bestN = 1;
      for (let k = 1; k <= RIDE_ROWS; k++) {
        const b = this.band(t, k, tool);
        const H = b.rows * ROW_H;
        const n = H <= w ? 1 : Math.ceil((H - w) / S - 1e-9) + 1;
        const len = b.n * 8 * DU * ringAt(-V_MAX + b.tj0 * 8 * DV + H / 2 / R_TUBE);
        const r = n > 1 ? Math.max(0.3, (H - w) / (n - 1) / 2) : 0.3;
        const vt = Math.min(speed, r * TOOL_TUNING.rideTurnRate);
        // half a circle, and the braking before it and the pull away after it
        const turn = (Math.PI * r) / vt + (speed - vt) / TOOL_TUNING.rideAccel;
        const secs = (n * (len + ends)) / speed + (n - 1) * turn + RIDE_APPROACH + drive;
        const rate = b.take / secs;
        if (rate > bestRate) {
          bestRate = rate;
          best = b;
          bestN = n;
        }
      }
      // the model's hands take their share of either tool's rate; the plan's own geometry may limit the deck further
      if (!best || Math.min(bestRate, this.m.share * this.areaRate(TOOL_RIDE)) <= this.m.share * this.areaRate(this.bestTool())) return null;
      this.planRate = bestRate;
      band = best;
      const H = band.rows * ROW_H;
      const v0 = -V_MAX + band.tj0 * 8 * DV;
      if (bestN === 1) lanes.push(v0 + H / 2 / R_TUBE);
      else {
        const sp = (H - w) / (bestN - 1);
        for (let k = 0; k < bestN; k++) lanes.push(v0 + (w / 2 + k * sp) / R_TUBE);
      }
    }
    const lv = lanes.map((v) => (v > V_LIMIT ? V_LIMIT : v < -V_LIMIT ? -V_LIMIT : v));
    const ti0 = (band.a + TU) & (TU - 1);
    const n = band.n;
    // start at the nearer end (and the nearer edge of the band)
    const ring = ringAt(lv[0]);
    const x = wrapPi(p.u - ti0 * 8 * DU) * ring;
    const len = n * 8 * DU * ring;
    const dir = x > len / 2 ? -1 : 1;
    if (lv.length > 1 && Math.abs(p.v - lv[lv.length - 1]) < Math.abs(p.v - lv[0])) lv.reverse();
    return { tool, ti0, n, lanes: lv, lane: 0, dir, phase: 'approach', x0: NaN, half, since: sim.s.tick };
  }

  /** Where a lane plan was left, to pick it up again after a pour, a visit or an errand. */
  private leaveLanes(): void {
    const plan = this.lanes;
    if (!plan || plan.lane >= plan.lanes.length) return;
    if (plan.phase === 'approach') return;
    const p = this.sim.s.p;
    if (plan.phase === 'turn') {
      // the turn is abandoned: the next lane from its start
      plan.lane++;
      plan.dir = -plan.dir;
      plan.phase = 'approach';
      plan.x0 = NaN;
      if (plan.lane >= plan.lanes.length) this.lanes = null;
      return;
    }
    const ring = ringAt(plan.lanes[plan.lane]);
    // the vac steps back half a metre; the Glazier drives on from where it stopped (its deck is ahead of the seat)
    const back = plan.tool === TOOL_RIDE ? 0 : 0.5;
    plan.x0 = wrapPi(p.u - plan.ti0 * 8 * DU) * ring - plan.dir * back;
    plan.phase = 'approach';
  }

  /** Where a lane starts, metres from the run's west end. */
  private laneStart(plan: LanePlan, ring: number): number {
    const len = plan.n * 8 * DU * ring;
    if (plan.tool === TOOL_VAC) {
      // the strip's edges come into the cone this far ahead of the nozzle
      const lead = TOOL_TUNING.vacNozzle + plan.half / Math.tan(this.sim.d.vacCone * DEG);
      return plan.dir > 0 ? -lead : len + lead;
    }
    // the deck's leading edge on the run's end
    const reach = TOOL_TUNING.deckAhead + TOOL_TUNING.deckDepth / 2;
    return plan.dir > 0 ? -reach : len + reach;
  }

  /** The point a lane plan is to be picked up at (for the walk back to it); false without one. */
  private lanePoint(out: number[]): boolean {
    const plan = this.lanes;
    if (!plan || plan.lane >= plan.lanes.length) return false;
    const v = plan.lanes[plan.lane];
    const ring = ringAt(v);
    const x = plan.x0 === plan.x0 ? plan.x0 : this.laneStart(plan, ring);
    out[0] = wrapTau(plan.ti0 * 8 * DU + x / ring);
    out[1] = v;
    return true;
  }

  /** Walk or drive to the start of the current lane and face along it; true once there. */
  private approachLane(plan: LanePlan): boolean {
    const p = this.sim.s.p;
    const v = plan.lanes[plan.lane];
    const ring = ringAt(v);
    const sx = plan.x0 === plan.x0 ? plan.x0 : this.laneStart(plan, ring);
    const tu = plan.ti0 * 8 * DU + sx / ring;
    const left = surfDist(p.u, p.v, tu, v);
    const heading = plan.dir > 0 ? 0 : PI;
    if (plan.tool === TOOL_RIDE) {
      if (left > 0.5) {
        this.walk(tu, v, left > 6);
        return false;
      }
      // stopped on the spot, turn to face along the lane
      const err = wrapPi(heading - p.rideYaw);
      if (Math.abs(err) > 0.06 || Math.abs(p.rideV) > 0.3) {
        this.inp.ms = clamp(-err * 3, -1, 1);
        this.inp.mf = 0;
        return false;
      }
    } else if (left > 0.3) {
      this.walk(tu, v, left > 6);
      return false;
    }
    plan.phase = 'go';
    plan.x0 = NaN;
    return true;
  }

  private workVac(): void {
    const sim = this.sim;
    const p = sim.s.p;
    const d = sim.d;
    if (!this.lanes) {
      if (this.sim.s.tileRem[this.tile] < RIDE_FRESH * this.sim.world.tileStart[this.tile]) {
        this.vacCleanup();
        return;
      }
      this.lanes = this.buildLanes(this.tile, TOOL_VAC)!;
    }
    const plan = this.lanes;
    if (plan.lane >= plan.lanes.length) {
      this.lanes = null;
      this.tile = -1;
      return;
    }
    this.accrue(this.areaRate(TOOL_VAC));
    if (plan.phase === 'approach' && !this.approachLane(plan)) return;
    const v = plan.lanes[plan.lane];
    const ring = ringAt(v);
    const len = plan.n * 8 * DU * ring;
    const noz = TOOL_TUNING.vacNozzle;
    // the lane ends when the nozzle reaches the run's far end
    const xEnd = plan.dir > 0 ? len - noz : noz;
    const x = wrapPi(p.u - plan.ti0 * 8 * DU) * ring;
    const heading = plan.dir > 0 ? 0 : PI;
    this.inp.yaw = heading;
    this.inp.aimYaw = heading;
    this.inp.aimPitch = -0.35;
    const off = (v - p.v) * R_TUBE;
    this.inp.ms = clamp(-off * plan.dir * 2, -0.3, 0.3);
    if ((x - xEnd) * plan.dir >= 0) {
      plan.lane++;
      plan.dir = -plan.dir;
      plan.phase = 'approach';
      plan.x0 = NaN;
      this.inp.ms = 0;
      if (plan.lane >= plan.lanes.length) {
        this.lanes = null;
        this.tile = -1;
      }
      return;
    }
    if (this.allow - this.done >= 0) {
      this.inp.buttons |= BTN_USE;
      // walk on at the pace the strip feeds the model's rate; faster where the cone finds nothing
      const starved = this.useTicks >= 2 && this.vacTook < 0.5 * d.vacSuction * DT;
      const pace = (this.m.share * d.vacSuction) / (2 * plan.half * DENSITY);
      this.inp.mf = starved ? 1 : Math.min(1, pace / d.walkSpeed);
    } else this.inp.ms = 0;
  }

  /** Leftovers: point the cone at what is left in the tile until Clean Sweep takes the rest. */
  private vacCleanup(): void {
    const sim = this.sim;
    const p = sim.s.p;
    const d = sim.d;
    const k = this.findSprinkle(this.tile);
    if (k < 0) {
      this.tile = -1;
      return;
    }
    const cell = Math.floor(k / 16);
    const slot = k & 15;
    const h = slotHash(cell, slot);
    const tu = slotU(cell, slot, h);
    const tv = slotV(cell, slot, h);
    this.accrue(this.areaRate(TOOL_VAC));
    const dist = surfDist(p.u, p.v, tu, tv);
    const want = Math.min(2.5, d.vacRange - 1);
    if (dist > want) {
      this.walk(tu, tv, dist > 6);
      return;
    }
    const de = wrapPi(tu - p.u) * ringAt(0.5 * (p.v + tv));
    const ds = (tv - p.v) * R_TUBE;
    const heading = datan2(ds, de);
    this.inp.aimYaw = heading;
    this.inp.aimPitch = -0.35;
    if (dist < TOOL_TUNING.vacNozzle + 0.15) {
      // too close for the nozzle: a step back
      this.inp.yaw = heading + PI;
      this.inp.mf = 0.5;
      return;
    }
    if (this.allow - this.done >= 0) this.inp.buttons |= BTN_USE;
  }

  private workRide(): void {
    const sim = this.sim;
    const p = sim.s.p;
    const d = sim.d;
    if (!this.lanes) {
      this.lanes = this.buildLanes(this.tile, TOOL_RIDE);
      if (!this.lanes) {
        // a pocket too small for the Glazier: this tile on foot
        this.onFoot.add(this.tile);
        return;
      }
    }
    const plan = this.lanes;
    if (plan.lane >= plan.lanes.length) {
      this.lanes = null;
      this.tile = -1;
      return;
    }
    this.accrue(this.areaRate(TOOL_RIDE));
    if (plan.phase === 'approach' && !this.approachLane(plan)) return;
    const v = plan.lanes[plan.lane];
    const ring = ringAt(v);
    const len = plan.n * 8 * DU * ring;
    const reach = TOOL_TUNING.deckAhead + TOOL_TUNING.deckDepth / 2;
    // driven until the seat is where the next lane starts, the deck past the run's end
    const xEnd = plan.dir > 0 ? len + reach : -reach;
    const x = wrapPi(p.u - plan.ti0 * 8 * DU) * ring;
    const heading = plan.dir > 0 ? 0 : PI;
    const rate = TOOL_TUNING.rideTurnRate;
    if (plan.phase === 'turn') {
      // a U-turn onto the next lane: half a circle as wide as the lanes are apart
      const next = plan.lane + 1;
      const r = Math.max(0.3, (Math.abs(plan.lanes[next] - v) * R_TUBE) / 2);
      const speed = Math.min(d.rideSpeed, r * rate);
      const toward = plan.lanes[next] > v ? 1 : -1;
      // toward larger v: heading east the turn is to the left (a larger heading), heading west to the right
      this.inp.ms = -plan.dir * toward * clamp(speed / (r * rate), 0, 1);
      this.inp.mf = speed / d.rideSpeed;
      const after = plan.dir > 0 ? PI : 0;
      if (Math.abs(wrapPi(p.rideYaw - after)) < 0.08) {
        plan.lane = next;
        plan.dir = -plan.dir;
        plan.phase = 'go';
      }
      return;
    }
    // along the lane, a small correction across it
    const err = (v - p.v) * R_TUBE;
    const want = heading + plan.dir * clamp(0.4 * err, -0.25, 0.25);
    this.inp.ms = clamp(-wrapPi(want - p.rideYaw) * 3, -1, 1);
    const toGo = (xEnd - x) * plan.dir;
    if (toGo <= 0) {
      // a lane the swarm, a gust or the crew has cleared since the plan was made is passed by
      let next = plan.lane + 1;
      while (next < plan.lanes.length && this.laneFill(plan, next) < LANE_FILL) next++;
      if (next < plan.lanes.length) {
        plan.lanes.splice(plan.lane + 1, next - plan.lane - 1);
        plan.phase = 'turn';
      } else {
        this.lanes = null;
        this.tile = -1;
      }
      return;
    }
    let mf = this.allow - this.done >= 0 ? 1 : 0;
    if (mf > 0 && plan.lane + 1 < plan.lanes.length) {
      // slow down for the U-turn in time
      const r = Math.max(0.3, (Math.abs(plan.lanes[plan.lane + 1] - v) * R_TUBE) / 2);
      const vt = Math.min(d.rideSpeed, r * rate);
      const brake = (p.rideV * p.rideV - vt * vt) / (2 * TOOL_TUNING.rideAccel) + 0.2;
      if (toGo < brake) mf = vt / d.rideSpeed;
    }
    this.inp.mf = mf;
  }

  /** Share of Glazier lane k's strip that still holds glaze: sampled along the run, at its middle and a third of the deck either side. */
  private laneFill(plan: LanePlan, k: number): number {
    const s = this.sim.s;
    const v = plan.lanes[k];
    const ring = ringAt(v);
    const len = plan.n * 8 * DU * ring;
    const side = this.sim.d.deckWidth / 3 / R_TUBE;
    const steps = Math.max(1, Math.floor(len / LANE_STEP));
    let full = 0;
    let all = 0;
    for (let i = 0; i <= steps; i++) {
      const u = wrapTau(plan.ti0 * 8 * DU + (i * len) / steps / ring);
      for (let j = -1; j <= 1; j++) {
        const vv = v + j * side;
        if (vv <= -V_MAX || vv >= V_MAX) continue;
        all++;
        if (s.rem[cellAt(u, vv)] !== 0) full++;
      }
    }
    return all > 0 ? full / all : 0;
  }

  // --------------------------------------------------------------------------
  // pouring and shopping

  private startPour(forceShop: boolean, toPass = false): void {
    const sim = this.sim;
    const s = sim.s;
    const p = s.p;
    // remember where a lane was left
    if (this.scrape && this.scrape.phase === 'push') {
      // resume a little behind where the blade stopped: the full pouch left the last strip
      const ring = ringAt(this.scrape.lanes[this.scrape.lane]);
      this.scrape.x0 = wrapPi(p.u - this.scrape.ti0 * 8 * DU) * ring - this.scrape.dir * 0.6;
      this.scrape.phase = 'approach';
    }
    this.leaveLanes();
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < s.inlets.length; i++) {
      const inl = s.inlets[i];
      const dd = surfDist(p.u, p.v, inl.u, inl.v);
      if (dd < bestD) {
        bestD = dd;
        best = i;
      }
    }
    // with the pager the catalog comes along; without it, shopping is at the Pass
    const pager = this.hasPager();
    let shop = toPass || (!pager && (forceShop || best === 0));
    if (!shop && !pager && this.shopDue()) shop = true;
    if (shop) best = 0;
    const inl = s.inlets[best];
    let u = inl.u;
    let v = inl.v;
    if (best === 0) {
      u = wrapTau(CHUTE_STAND.x / R_MAJOR);
      v = CHUTE_STAND.y / R_TUBE;
    }
    this.goal = { k: 'pour', u, v, inlet: best, shop, poured: false, perks: toPass && pager };
  }

  /** Seconds to the chute at the Pass the quickest way (bestTrip). */
  private passTrip(): number {
    return this.bestTrip(wrapTau(CHUTE_STAND.x / R_MAJOR), CHUTE_STAND.y / R_TUBE);
  }

  /** Worth a trip to the Pass: something to buy, and the trip is a small share of the time since the last one. */
  private shopDue(): boolean {
    const sim = this.sim;
    const s = sim.s;
    const trip = 2 * this.passTrip();
    if ((s.tick - this.lastVisit) / 60 < trip / 0.15) return false;
    return this.policy.peek(sim, s.pouchMc) || this.policy.wantsPerk(sim);
  }

  /** Stars are waiting for a perk, and a trip to the Pass is a small share of the time since the last one. */
  private perkTripDue(): boolean {
    const sim = this.sim;
    const s = sim.s;
    if (atPass(sim) || !this.policy.wantsPerk(sim)) return false;
    const trip = 2 * this.passTrip();
    return (s.tick - this.lastPass) / 60 >= trip / 0.15;
  }

  /** With the pager: something to buy now, and the last look at the catalog was a while ago. */
  private pagerDue(): boolean {
    const sim = this.sim;
    if (!this.hasPager()) return false;
    if ((sim.s.tick - this.lastVisit) / 60 < PAGER_EVERY) return false;
    return this.policy.peek(sim, 0);
  }

  private doPour(g: Extract<Goal, { k: 'pour' }>): void {
    const sim = this.sim;
    const s = sim.s;
    const p = s.p;
    if (!g.poured) {
      if (p.tool === TOOL_RIDE) {
        // the Glazier unloads itself near an inlet (or hooked up): drive there and wait
        if (unloadTarget(sim) < 0 || (g.shop && surfDist(p.u, p.v, g.u, g.v) > 3)) {
          this.walk(g.u, g.v, true);
          return;
        }
        if (s.hopperN > 0 || (s.pouchN > 0 && sim.hooked >= 0)) return;
      } else if (sim.hooked >= 0 && !g.shop) {
        // hooked up: the pouch drains where the player stands
        if (s.pouchN > 0) return;
      } else {
        const at = inletInReach(sim);
        if (at !== g.inlet || surfDist(p.u, p.v, g.u, g.v) > 0.35) {
          if (at === g.inlet && s.pouchN > 0 && surfDist(p.u, p.v, g.u, g.v) < 1.0) return; // close enough: pour
          this.walk(g.u, g.v, true);
          return;
        }
        if (s.pouchN > 0) return; // standing at the inlet, pouring
      }
      g.poured = true;
      if (g.shop || this.pagerDue()) {
        this.visit(g.perks === true);
        return;
      }
    }
    this.goal = { k: 'return' };
  }

  /**
   * At the catalog: buy what the policy wants, then stand there for the visit's
   * time. On a trip made for a perk (with the pager) only the perks are taken:
   * the shopping was done where the player stood before setting off, and a card
   * read at the end of the walk would judge the tools by a window spent walking.
   */
  private visit(perksOnly = false): void {
    const sim = this.sim;
    const s = sim.s;
    this.lastVisit = s.tick;
    let n = 0;
    let read = 0;
    if (!this.seen.has('catalog')) {
      this.seen.add('catalog');
      read++;
    }
    const stuck = this.nextTile() < 0;
    for (let k = 0; k < (perksOnly ? 0 : MAX_BUYS); k++) {
      const c: Choice | null = this.policy.next(sim, 0, stuck);
      if (!c) break;
      const item = CATALOG[c.idx];
      const level = s.levels[c.idx] + 1;
      const before = s.money;
      const saves = savedPerMinute(sim, c.idx);
      if (!this.send({ t: 'buy', item: item.id })) break;
      this.purchases.push({ tick: s.tick, item: item.id, level, mc: before - s.money, payback: c.payback, saves, why: c.why });
      n++;
      const thing =
        item.kind === 'unlock' || NEW_SYSTEMS.has(item.id) ? item.id : item.kind === 'cert' ? 'certificates' : item.stat === 'inletPermits' ? 'inlets' : '';
      if (thing && !this.seen.has(thing)) {
        this.seen.add(thing);
        read++;
      }
    }
    // perks, at the Pass (the board stands beside the catalog)
    if (atPass(sim)) {
      this.lastPass = s.tick;
      for (let k = 0; k < PERKS.length; k++) {
        const i = this.policy.nextPerk(sim);
        if (i < 0 || !this.send({ t: 'perk', id: PERKS[i].id, on: true })) break;
        this.perks.push({ tick: s.tick, id: PERKS[i].id });
        n++;
        if (!this.seen.has('perks')) {
          this.seen.add('perks');
          read++;
        }
      }
    }
    this.stand(n > 0 ? this.m.visitBase + this.m.visitPer * n : 0, 'catalog');
    this.stand(this.m.readPause * read, 'reading');
  }

  private doReturn(): void {
    const sim = this.sim;
    const p = sim.s.p;
    if (this.handsOff()) {
      // no work to go back to: the manager's place is the Pass (manage)
      this.goal = { k: 'work' };
      return;
    }
    let tu = this.anchorU;
    let tv = this.anchorV;
    if (this.lanePoint(this._sp)) {
      tu = this._sp[0];
      tv = this._sp[1];
    } else if (this.tile >= 0) {
      if (this.scrape && this.scrape.lane < this.scrape.lanes.length) {
        const v = this.scrape.lanes[this.scrape.lane];
        const ring = ringAt(v);
        const x = this.scrape.x0 === this.scrape.x0 ? this.scrape.x0 : 0;
        tu = this.scrape.ti0 * 8 * DU + x / ring;
        tv = v;
      } else {
        this.standPoint(this.tile, this._sp);
        tu = this._sp[0];
        tv = this._sp[1];
      }
    } else {
      const t = this.nextTile();
      if (t >= 0) {
        this.standPoint(t, this._sp);
        tu = this._sp[0];
        tv = this._sp[1];
      }
    }
    if (surfDist(p.u, p.v, tu, tv) < 3) {
      this.goal = { k: 'work' };
      return;
    }
    this.walk(tu, tv, true);
  }

  // --------------------------------------------------------------------------
  // the crew manager

  /** Has this player put its hand tools down for good (the crew manager after 1:00)? */
  private handsOff(): boolean {
    const until = this.m.handsUntil;
    return until !== undefined && this.sim.s.tick >= until * 3600;
  }

  /**
   * The crew manager with its hands down: it empties what it carries, then only
   * buys, places and reassigns crew (the brief's "only buys, places and
   * reassigns crew"). It waits at the Pass, where the catalog is, and looks at
   * it every MANAGE_LOOK seconds; with the pager it waits where it stands.
   */
  private manage(): void {
    const sim = this.sim;
    const s = sim.s;
    const p = s.p;
    if (this.lanes || this.tile >= 0) {
      this.leaveLanes();
      this.dropPlans();
      this.tile = -1;
    }
    if (p.tool !== TOOL_TWEEZERS) {
      // off the Glazier, tools down
      this.send({ t: 'tool', tool: TOOL_TWEEZERS });
      return;
    }
    if (s.pouchN > 0) {
      this.startPour(true);
      return;
    }
    if (s.tick >= this.nextChecks) {
      this.nextChecks = s.tick + 60;
      if (this.housekeeping()) return;
    }
    const pager = this.hasPager();
    const su = wrapTau(CHUTE_STAND.x / R_MAJOR);
    const sv = CHUTE_STAND.y / R_TUBE;
    if (!pager && surfDist(p.u, p.v, su, sv) > 1) {
      this.walk(su, sv, true);
      return;
    }
    if ((s.tick - this.lastVisit) / 60 >= MANAGE_LOOK && this.policy.peek(sim, 0)) this.visit();
    else this.stand(MANAGE_WAIT, 'managing');
  }

  // --------------------------------------------------------------------------
  // housekeeping: shopping, inlets, crew

  /** Where the player's own work is: the lane plan's resume point, the tile's stand point, or the feet. */
  private workPoint(out: number[]): void {
    const p = this.sim.s.p;
    if (this.lanePoint(out)) return;
    if (this.tile >= 0) {
      this.standPoint(this.tile, out);
      return;
    }
    out[0] = p.u;
    out[1] = p.v;
  }

  /** Returns true when it started something that takes the bot away from the work. */
  private housekeeping(): boolean {
    const sim = this.sim;
    const s = sim.s;
    const p = s.p;
    let nearest = Infinity;
    let nearestIdx = 0;
    for (let i = 0; i < s.inlets.length; i++) {
      const dd = surfDist(p.u, p.v, s.inlets[i].u, s.inlets[i].v);
      if (dd < nearest) {
        nearest = dd;
        nearestIdx = i;
      }
    }
    // tickets that do not lie in the area being worked are swapped away when a swap is free
    this.swapTickets();
    // shopping: with the pager where the player stands, without it a trip when the work is far from the Pass
    if (this.hasPager()) {
      if (this.pagerDue()) {
        this.leaveLanes();
        this.visit();
        return true;
      }
      if (this.perkTripDue()) {
        // what there is to buy is bought where the player stands, then the walk to the board
        this.leaveLanes();
        if (this.policy.peek(sim, 0)) this.visit();
        this.startPour(true, true);
        return true;
      }
    } else if (nearestIdx !== 0 && this.shopDue()) {
      this.startPour(true);
      return true;
    }
    // an inlet at the work: a new one where the player stands, or a stale one moved there on the map
    const hook = sim.d.hookupUnlocked >= 1;
    const placeAt = hook ? hookupReach(sim) - HOOK_MARGIN : PLACE_DIST;
    const moveAt = hook ? placeAt : FETCH_DIST;
    let moveInlet = -1;
    if (this.tile >= 0 || this.lanes) {
      if (nearest > placeAt && freeToPlace(sim, 'inlet') > 0) {
        if (spotRefusal(sim, 'inlet', p.u, p.v) === null && this.send({ t: 'place', kind: 'inlet', u: p.u, v: p.v })) {
          this.leaveLanes();
          this.stand(this.m.visitPer, 'placing');
          this.setAnchor(p.u, p.v);
          return true;
        }
      } else if (nearest > moveAt) moveInlet = this.staleInlet();
    }
    // the map: the inlet now; idle crew and waiting bots at most every MAP_EVERY seconds
    if (this.mapWork(moveInlet)) return true;
    // new colonies and posts are carried out and placed in the world, and the flag when the model plants it
    for (const kind of ['colony', 'post', 'flag'] as const) {
      if (freeToPlace(sim, kind) <= 0 || (kind === 'flag' && !this.wantsFlag())) continue;
      const spot = this.crewSpot(kind, -1);
      if (spot) {
        this.leaveLanes();
        this.goal = { k: 'errand', what: kind, u: spot[0], v: spot[1], since: s.tick };
        return true;
      }
    }
    return false;
  }

  /**
   * The map, from wherever the player stands: move a stale inlet to the work
   * (when `inlet` names one), idle colonies and posts to new work, and give
   * waiting bots blocks. Opened for the inlet at once, for the rest at most
   * every MAP_EVERY seconds; everything due is done in the one visit.
   */
  private mapWork(inlet: number): boolean {
    const sim = this.sim;
    const s = sim.s;
    const p = s.p;
    const due = (s.tick - this.lastMap) / 60 >= MAP_EVERY;
    if (inlet < 0 && !due) return false;
    let n = 0;
    if (inlet >= 0 && spotRefusal(sim, 'inlet', p.u, p.v, inlet) === null && this.send({ t: 'move', kind: 'inlet', index: inlet, u: p.u, v: p.v })) {
      this.setAnchor(p.u, p.v);
      this.mapActs.inlet++;
      n++;
    }
    if (due || n > 0) {
      for (let i = 0; i < s.colonies.length; i++) {
        if (!colonyIdle(sim, i)) continue;
        const spot = this.crewSpot('colony', i);
        if (spot && this.send({ t: 'move', kind: 'colony', index: i, u: spot[0], v: spot[1] })) {
          this.mapActs.colony++;
          n++;
        }
      }
      for (let i = 1; i < s.inlets.length; i++) {
        if (s.inlets[i].kind !== 2 || !postIdle(sim, i)) continue;
        const spot = this.crewSpot('post', i);
        if (spot && this.send({ t: 'move', kind: 'post', index: i, u: spot[0], v: spot[1] })) {
          this.mapActs.post++;
          n++;
        }
      }
      if (s.flag !== null && flagIdle(sim)) {
        const spot = this.crewSpot('flag', 0);
        if (spot && this.send({ t: 'move', kind: 'flag', index: 0, u: spot[0], v: spot[1] })) {
          this.mapActs.flag++;
          n++;
        }
      }
      if (sim.d.botPlanner < 1) {
        for (let i = 0; i < s.bots.length; i++) {
          const b = s.bots[i];
          if (b.block >= 0 && b.k < BLOCK_CELLS) continue;
          const block = this.botBlock(i);
          if (block >= 0 && this.send({ t: 'assign', bot: i, block })) {
            this.mapActs.bot++;
            n++;
          }
        }
      }
    }
    if (due) this.lastMap = s.tick;
    if (n === 0) return false;
    this.lastMap = s.tick;
    this.mapActs.visits++;
    this.leaveLanes();
    let read = 0;
    if (!this.seen.has('map')) {
      this.seen.add('map');
      read++;
    }
    this.stand(this.m.visitBase + this.m.visitPer * n, 'map');
    this.stand(this.m.readPause * read, 'reading');
    return true;
  }

  /** A placed inlet with no work near it and far from the current work, or -1. */
  private staleInlet(): number {
    const sim = this.sim;
    const s = sim.s;
    const p = s.p;
    for (let i = 1; i < s.inlets.length; i++) {
      const inl = s.inlets[i];
      if (inl.kind !== 1) continue;
      if (surfDist(p.u, p.v, inl.u, inl.v) < STALE_DIST) continue;
      const tiles = tilesInRange(inl.u, inl.v, STALE_DIST);
      let busy = false;
      for (let k = 0; k < tiles.length && !busy; k++) busy = this.workable(tiles[k]);
      if (!busy) return i;
    }
    return -1;
  }

  /**
   * Does the model plant the flag? While its hands work, the swarm stays with
   * them (it multiplies their own take); the flag goes down with the swarmSplit
   * perk, which keeps half the swarm with the hands, or once the hands are down
   * (the crew manager).
   */
  private wantsFlag(): boolean {
    const d = this.sim.d;
    return d.fliesUnlocked >= 1 && d.flyFlag >= 1 && (d.swarmSplit >= 1 || this.handsOff());
  }

  /**
   * Where to put a colony, a post or the flag: of the first CREW_CHOICES
   * workable tiles (nearest the anchor first) that are clear of the player's
   * work by more than its range and of the others of its kind by one and a half
   * ranges, by the placing rules, within 45 m of the player, the one whose
   * circle holds the most glaze (D188). With the Glazier, a colony or a post goes first
   * to the leftovers of the oldest zone with work left (the tiles the deck no
   * longer drives for), anywhere when it is moved on the map: the crew finish
   * the zone while the player drives on (D184). A spot there must hold two
   * minutes of the crew's work (CREW_WORTH_SECS); when none does, the fullest
   * leftovers of any zone, then any work, as a player would not park a colony
   * on a few crumbs (LG-4). `moving` is the one being
   * moved (a colony index, a post's inlet index, 0 for the flag; -1 for a new
   * one, carried out by hand).
   */
  private crewSpot(kind: 'colony' | 'post' | 'flag', moving: number): [number, number] | null {
    const sim = this.sim;
    const s = sim.s;
    const range = kind === 'colony' ? sim.d.antRange : kind === 'post' ? sim.d.postRadius : FLY_TUNING.flagRange;
    const sp = this._sp;
    this.workPoint(sp);
    const wu = sp[0];
    const wv = sp[1];
    const order = this.order;
    const zoneOf = sim.world.tileZone;
    const oldest = kind !== 'flag' && this.rideBest() ? this.oldestWork() : 0;
    // what the crew takes a second there, for a spot's minutes of work
    const pull = kind === 'colony' ? sim.d.antRate : kind === 'post' ? sim.d.postPull : 0;
    let kept: [number, number] | null = null;
    let keptGlaze = -1;
    for (let pass = oldest > 0 ? 0 : 2; pass < 3; pass++) {
      const leftovers = pass < 2;
      let tried = 0;
      let found = 0;
      let best: [number, number] | null = kept;
      let bestGlaze = keptGlaze;
      for (let k = this.ptr; k < order.length && tried < 4000 && found < CREW_CHOICES; k++) {
        const t = order[k];
        if (!this.workable(t)) continue;
        if (leftovers && ((pass === 0 && zoneOf[t] !== oldest) || (this.fresh(t) && !this.onFoot.has(t)))) continue;
        tried++;
        const u = tileCenterU(t);
        const v = tileCenterV(t);
        if (surfDist(u, v, wu, wv) < range + 2) continue;
        if ((!leftovers || moving < 0) && surfDist(u, v, s.p.u, s.p.v) > 45) continue;
        let ok = true;
        if (kind === 'colony') {
          for (let i = 0; i < s.colonies.length && ok; i++) {
            if (i !== moving && surfDist(u, v, s.colonies[i].u, s.colonies[i].v) < 1.5 * range) ok = false;
          }
        } else if (kind === 'post') {
          for (let i = 1; i < s.inlets.length && ok; i++) {
            if (i !== moving && s.inlets[i].kind === 2 && surfDist(u, v, s.inlets[i].u, s.inlets[i].v) < 1.5 * range) ok = false;
          }
        }
        if (!ok) continue;
        if (spotRefusal(sim, kind, u, v, moving) !== null) continue;
        // the fullest of the first CREW_CHOICES spots that would do: where its circle holds the most glaze (D188)
        found++;
        const g = this.glazeNear(u, v, range);
        if (g > bestGlaze) {
          bestGlaze = g;
          best = [u, v];
        }
      }
      // the oldest zone's leftovers while a spot there holds a few minutes' work; else the fullest leftovers anywhere
      if (pass === 0 && best && pull > 0 && bestGlaze < CREW_WORTH_SECS * pull) {
        kept = best;
        keptGlaze = bestGlaze;
        continue;
      }
      if (best) return best;
    }
    return null;
  }

  /** Sprinkles left on the workable tiles whose centres lie within r metres of (u, v). */
  private glazeNear(u: number, v: number, r: number): number {
    const s = this.sim.s;
    const w = this.sim.world;
    const ci = Math.floor(wrapTau(u) / (8 * DU));
    const cj = Math.floor((v + V_MAX) / (8 * DV));
    const rows = Math.ceil(r / ROW_H) + 1;
    const cols = Math.ceil(r / (8 * DU * (R_MAJOR - R_TUBE))) + 1;
    let sum = 0;
    for (let dj = -rows; dj <= rows; dj++) {
      const j = cj + dj;
      if (j < 0 || j >= TV) continue;
      for (let di = -cols; di <= cols; di++) {
        const t = (j << TU_SHIFT) | ((ci + di) & (TU - 1));
        if (s.tileDone[t] !== 0 || s.tileRem[t] === 0 || s.zoneCert[w.tileZone[t]] !== 1) continue;
        if (surfDist(u, v, tileCenterU(t), tileCenterV(t)) > r) continue;
        sum += s.tileRem[t];
      }
    }
    return sum;
  }

  /** The oldest certified zone with work left, or 0. */
  private oldestWork(): number {
    const s = this.sim.s;
    for (let z = 1; z < s.zoneCert.length; z++) if (s.zoneCert[z] === 1 && s.zoneRem[z] > 0) return z;
    return 0;
  }

  /** A colony or a suction post is placed: crew to leave a zone's leftovers to (D184). */
  private hasFixedCrew(): boolean {
    const s = this.sim.s;
    if (s.colonies.length > 0) return true;
    for (let i = 1; i < s.inlets.length; i++) if (s.inlets[i].kind === 2) return true;
    return false;
  }

  /**
   * A block for a waiting bot: of the first few blocks with work (in the order
   * the player works, nearest the anchor first) that no other bot has and that
   * are clear of the player's own work, the one with the most glaze left (a
   * bot sent to a few scraps is back on the map a minute later), or -1.
   */
  private botBlock(bot: number): number {
    const sim = this.sim;
    const s = sim.s;
    const taken = new Set<number>();
    for (let i = 0; i < s.bots.length; i++) {
      const b = s.bots[i];
      if (i !== bot && b.block >= 0 && b.k < BLOCK_CELLS) taken.add(b.block);
    }
    const sp = this._sp;
    this.workPoint(sp);
    const wu = sp[0];
    const wv = sp[1];
    const order = this.order;
    const tried = new Set<number>();
    let best = -1;
    let bestLeft = 0;
    let found = 0;
    for (let k = this.ptr; k < order.length && found < BLOCK_CHOICES; k++) {
      const t = order[k];
      if (!this.workable(t)) continue;
      const b = blockOfTile(t);
      if (taken.has(b) || tried.has(b)) continue;
      tried.add(b);
      if (surfDist(blockCenterU(b), blockCenterV(b), wu, wv) < BOT_CLEAR) continue;
      if (!blockWorkable(sim, b)) continue;
      found++;
      const left = this.blockLeft(b);
      if (left > bestLeft) {
        bestLeft = left;
        best = b;
      }
    }
    return best;
  }

  /** Sprinkles left in a block's workable tiles. */
  private blockLeft(b: number): number {
    const s = this.sim.s;
    const bi = b % BLOCKS_U;
    const bj = Math.floor(b / BLOCKS_U);
    const side = BOT_TUNING.blockTiles;
    let n = 0;
    for (let tj = bj * side; tj < (bj + 1) * side; tj++) {
      for (let ti = bi * side; ti < (bi + 1) * side; ti++) {
        const t = (tj << TU_SHIFT) | ti;
        if (this.workable(t)) n += s.tileRem[t];
      }
    }
    return n;
  }

  private doErrand(g: Extract<Goal, { k: 'errand' }>): void {
    const sim = this.sim;
    const s = sim.s;
    const p = s.p;
    if (s.tick - g.since > 60 * 90) {
      this.goal = { k: 'return' };
      return;
    }
    const left = surfDist(p.u, p.v, g.u, g.v);
    if (left > PLACE_TUNING.reach - 0.5) {
      this.walk(g.u, g.v, true);
      return;
    }
    if (this.send({ t: 'place', kind: g.what, u: g.u, v: g.v }) && g.what === 'flag') this.habits.flags++;
    this.stand(this.m.visitPer, 'placing');
    this.goal = { k: 'return' };
  }

  // --------------------------------------------------------------------------
  // tickets

  /** The zone the player works now: its tile's, or the one the next tile would be in. */
  private workZone(): number {
    return workZoneOf(this.sim, this.tile);
  }

  /** Does the player use the fork to look for finds? */
  private dowses(): boolean {
    return modelDowses(this.sim, this.m);
  }

  /**
   * Does ticket r lie in the area being worked (ticketInArea)? For the expert,
   * hand and tool orders lie in the area only when they pay for their time.
   */
  private inArea(r: RailTicket): boolean {
    const kind = TICKETS[r.k].kind;
    if (this.m.tickets === 'pays' && (kind === 'hand' || kind === 'tool')) {
      const t = orderTool(r.k);
      if (t < 0 || !ownsTool(this.sim, t)) return false;
      // the gusts fill a fan order whatever is in hand: it costs no time
      return t === TOOL_FAN || this.pays(r, t);
    }
    return ticketInArea(this.sim, r, this.workZone(), this.dowses());
  }

  private readonly inAreaFn = (r: RailTicket): boolean => this.inArea(r);

  /**
   * The expert's sum for order r in tool t: the seconds lost doing what is
   * left of it with t rather than with the best tool here, against the
   * seconds of income its tip is worth. The star comes on top.
   */
  private pays(r: RailTicket, t: number): boolean {
    const left = r.count - ticketProgress(this.sim, r);
    if (left <= 0) return true;
    const rate = this.areaRate(t);
    const best = this.areaRate(this.bestTool());
    if (rate <= 0) return false;
    const lost = left / rate - (best > 0 ? left / best : 0);
    return lost <= TICKETS[r.k].tipSecs;
  }

  /**
   * With the 'area' and 'pays' habits: swap one ticket that does not lie in the
   * area, when a swap is free and the last was a minute ago. A ticket swapped
   * away that comes back within SWAP_AGAIN minutes is kept: the deck has
   * nothing better to give for now.
   */
  private swapTickets(): void {
    if (this.m.tickets === 'all') return;
    const sim = this.sim;
    const s = sim.s;
    if (swapWait(sim) > 0 || s.tick - this.lastSwap < 3600) return;
    for (const slot of swapCandidates(sim, this.inAreaFn)) {
      const k = s.rail[slot].k;
      if (s.tick - (this.swappedAt.get(k) ?? -1e9) < SWAP_AGAIN * 3600) continue;
      if (this.send({ t: 'swapTicket', slot })) {
        this.habits.swaps++;
        this.swappedAt.set(k, s.tick);
        this.lastSwap = s.tick;
      }
      return;
    }
  }

  /** The tool an order on the rail asks for, to be worked with now, or -1 (railTool; the expert: only orders that pay). */
  private ticketTool(): number {
    return railTool(this.sim, this.inAreaFn);
  }

  /**
   * Where a hand order is plucked once the Glazier is the tool (D211): the
   * nearest workable tile around the player (the Glazier's near search) that
   * still holds at least RIDE_FRESH of its sprinkles, or -1. The tweezers'
   * raw rate, of which the model achieves its share, is a pluck's catch on
   * full glaze; the pockets and lane edges the Glazier leaves (a fifth to
   * two fifths of their sprinkles left) give a pluck less, and a thousand by
   * hand took 55 to 181 s there against 42 to 59 s on full glaze (the brief's
   * 75% of 30.5 a second: 44 s). A person plucking a thousand picks a full
   * patch, and there is one beside the stretch just driven.
   */
  private thickNear(): number {
    const sim = this.sim;
    const s = sim.s;
    const p = s.p;
    const ci = Math.floor(wrapTau(p.u) / (8 * DU));
    const cj = Math.floor((p.v + V_MAX) / (8 * DV));
    let best = -1;
    let bestD = Infinity;
    for (let dj = -NEAR_ROWS; dj <= NEAR_ROWS; dj++) {
      const j = cj + dj;
      if (j < 0 || j >= TV) continue;
      for (let di = -NEAR_COLS; di <= NEAR_COLS; di++) {
        const t = (j << TU_SHIFT) | ((ci + di) & (TU - 1));
        if (!this.workable(t) || s.tileRem[t] < RIDE_FRESH * sim.world.tileStart[t]) continue;
        const dist = surfDist(p.u, p.v, tileCenterU(t), tileCenterV(t));
        if (dist < bestD) {
          bestD = dist;
          best = t;
        }
      }
    }
    return best;
  }

  /** With the 'all' habit: the certified zone a colour order on the rail is for, when it has work left; else 0. */
  private orderZone(): number {
    if (this.m.tickets !== 'all') return 0;
    const s = this.sim.s;
    for (const r of s.rail) if (TICKETS[r.k].kind === 'colour' && s.zoneCert[r.zone] === 1 && s.zoneRem[r.zone] > 0) return r.zone;
    return 0;
  }

  // --------------------------------------------------------------------------
  // finds, the fork and the fly

  /** A side trip to start now: a fly nearby, a known find lying out, a look with the fork. True when one started. */
  private sideTrip(): boolean {
    const sim = this.sim;
    const s = sim.s;
    const p = s.p;
    // on the Glazier, only between lane plans (a plan is not broken off); the deck works on the way
    const riding = p.tool === TOOL_RIDE;
    if (riding && this.lanes !== null) return false;
    if (s.fly === 1 && surfDist(p.u, p.v, s.flyU, s.flyV) <= FLY_DETOUR) {
      this.leaveLanes();
      this.habits.flyTrips++;
      this.goal = { k: 'fly', since: s.tick };
      return true;
    }
    if (!riding && s.tick % 30 !== 0) return false;
    const k = this.knownFind();
    if (k >= 0) {
      this.leaveLanes();
      this.habits.findTrips++;
      this.goal = { k: 'find', find: k, since: s.tick };
      return true;
    }
    const every = (this.m.finds === 'all' ? DOWSE_EVERY / 2 : DOWSE_EVERY) * 60;
    if (this.findTile < 0 && this.dowses() && s.tick - this.lastDowse >= every) {
      this.lastDowse = s.tick;
      this.leaveLanes();
      this.habits.dowses++;
      this.goal = { k: 'dowse', find: -1, look: Math.round(DOWSE_LOOK * 60), since: s.tick };
      return true;
    }
    return false;
  }

  /** The nearest find lying out whose place the player knows (seen, pinned, reported), within the habit's detour; -1 if none. */
  private knownFind(): number {
    const sim = this.sim;
    const s = sim.s;
    const p = s.p;
    const far = this.m.finds === 'all' ? Infinity : this.m.finds === 'fork' ? FIND_DETOUR : FIND_NEAR;
    let best = -1;
    let bestD = far;
    for (let k = 0; k < FINDS.length; k++) {
      if (s.finds[k] !== FIND_OUT || s.findMark[k] === MARK_NONE || this.lostFinds.has(k)) continue;
      if (FINDS[k].hair && !forkFull(sim)) continue;
      const d = surfDist(p.u, p.v, findU(sim, k), findV(sim, k));
      if (d <= bestD) {
        best = k;
        bestD = d;
      }
    }
    return best;
  }

  /** Walk over to the fly: walking close enough shoos it. */
  private doFly(g: Extract<Goal, { k: 'fly' }>): void {
    const s = this.sim.s;
    if (s.fly !== 1 || s.tick - g.since > 60 * TRIP_LIMIT) {
      this.goal = { k: 'return' };
      return;
    }
    this.walk(s.flyU, s.flyV, true);
  }

  /** Walk to a find lying out and pick it up. */
  private doFind(g: Extract<Goal, { k: 'find' }>): void {
    const sim = this.sim;
    const s = sim.s;
    if (s.finds[g.find] !== FIND_OUT) {
      this.goal = { k: 'return' };
      return;
    }
    if (s.tick - g.since > 60 * TRIP_LIMIT) {
      this.lostFinds.add(g.find);
      this.goal = { k: 'return' };
      return;
    }
    const u = findU(sim, g.find);
    const v = findV(sim, g.find);
    if (this.walk(u, v, true) > FIND_TUNING.reach - 0.5) return;
    if (this.send({ t: 'takeFind', find: g.find })) this.stand(this.m.visitPer, 'finds');
    else this.lostFinds.add(g.find);
    this.goal = { k: 'return' };
  }

  /**
   * The fork: held out for a look; when it feels a find (within about 60 m by
   * the readout or, without one, by how warm it is), followed with the needle
   * until the find is pinned, then picked up, or uncovered first if buried.
   */
  private doDowse(g: Extract<Goal, { k: 'dowse' }>): void {
    const sim = this.sim;
    const s = sim.s;
    const f = sim.fork;
    this.inp.buttons = (this.inp.buttons & ~BTN_USE) | BTN_FORK;
    if (s.tick - g.since > 60 * TRIP_LIMIT) {
      this.goal = { k: 'return' };
      return;
    }
    if (g.look > 0) {
      g.look--;
      if (g.look > 0 || !f.out) return;
      if (f.target < 0) {
        this.goal = { k: 'return' };
        return;
      }
      const est = sim.d.forkReadout >= 1 ? f.dist : (1 - f.heat) * sim.d.forkRange;
      if (this.m.finds === 'fork' && est > FIND_DETOUR) {
        this.goal = { k: 'return' };
        return;
      }
      g.find = f.target;
    }
    if (s.findMark[g.find] === MARK_PINNED || s.finds[g.find] !== FIND_BURIED) {
      // found: lying out, it is picked up; buried, its tile is worked until it is
      if (s.finds[g.find] === FIND_OUT) this.goal = { k: 'find', find: g.find, since: s.tick };
      else {
        if (s.finds[g.find] === FIND_BURIED) {
          this.findFor = g.find;
          this.findTile = tileAt(findU(sim, g.find), findV(sim, g.find));
        }
        this.goal = { k: 'return' };
      }
      return;
    }
    if (f.target < 0) {
      this.goal = { k: 'return' };
      return;
    }
    // the needle points the way (it may turn to a nearer find on the way)
    g.find = f.target;
    this.walk(f.u, f.v, true);
  }
}
