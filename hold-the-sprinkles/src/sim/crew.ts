// Crew, simulated as rates over tiles (never as thousands of objects):
//  - ants: each colony carries sprinkles from the nearest unfinished tiles
//    within its range back to its box, where they are paid for at once;
//  - suction posts: each post (an inlet of kind 2) clears the tiles within its
//    radius, nearest first, straight down its own tube;
//  - busbots: each bot sweeps the block of tiles it was given, lane by lane, and
//    drives to the nearest inlet to unload (a closed form: see BOT_TUNING);
//  - the swarm parked on its flag (swarm.ts): the nearest unfinished tiles
//    within flagRange of the flag, paid at once.
// Crew stop at uncertified zones, never take the last sprinkle and never pick
// up finds. What the player sees (ant lines, posts pulling, bots in their lanes,
// the swarm over the flag) is decoration driven by colonyTarget, inletTarget,
// botCell and flagTarget. At Last Call the crew retarget themselves: a colony
// or the flag with nothing left in reach moves to the nearest open ground, and
// a bot with nothing to sweep takes the nearest block with work.

import { BOT_TUNING, FLY_TUNING } from '../content/crew.ts';
import { botCap } from './catalog.ts';
import { wrapPi } from './dmath.ts';
import { CELL_H, DENSITY, DU, DV, GU_SHIFT, R_MAJOR, R_TUBE, ROW_AREA, TU, TU_SHIFT, TV, V_MAX, surfDist, tileAt, tileCenterU, tileCenterV, tileOfCell } from './geom.ts';
import { spotRefusal } from './place.ts';
import { pay, removeBits, removeBitsFx, tileOriginCell } from './removal.ts';
import { DT, SRC_ANTS, SRC_BOTS, SRC_FLIES_PARKED, SRC_POSTS, type ReachCache, type Sim } from './state.ts';
import { flagRate } from './swarm.ts';

/** Crew act every this many ticks (10 Hz). */
export const CREW_EVERY = 6;

/** Narrowest tile (on the hole side) and tile height, metres. */
const TILE_W_MIN = 8 * DU * (R_MAJOR - R_TUBE);
const TILE_H = 8 * CELL_H;

/** Tiles whose centre lies within `range` of (u, v), nearest first. */
export function tilesInRange(u: number, v: number, range: number): Int32Array {
  const ti0 = Math.floor(u / (8 * DU));
  const tj0 = Math.floor((v + V_MAX) / (8 * DV));
  const ri = Math.ceil(range / TILE_W_MIN) + 1;
  const rj = Math.ceil(range / TILE_H) + 1;
  const list: number[] = [];
  const dist: number[] = [];
  for (let dj = -rj; dj <= rj; dj++) {
    const tj = tj0 + dj;
    if (tj < 0 || tj >= TV) continue;
    for (let di = -ri; di <= ri; di++) {
      const ti = (((ti0 + di) % TU) + TU) % TU;
      const t = (tj << TU_SHIFT) | ti;
      const d = surfDist(u, v, tileCenterU(t), tileCenterV(t));
      if (d <= range) {
        list.push(t);
        dist.push(d);
      }
    }
  }
  const order = list.map((_, i) => i).sort((a, b) => dist[a] - dist[b] || list[a] - list[b]);
  return Int32Array.from(order.map((i) => list[i]));
}

/** Unit i's reach in `cache`, rebuilt if the spot or the reach changed. */
function reachOf(cache: (ReachCache | undefined)[], i: number, u: number, v: number, r: number): ReachCache {
  let c = cache[i];
  if (c === undefined || c.u !== u || c.v !== v || c.r !== r) {
    c = { u, v, r, tiles: tilesInRange(u, v, r), skip: 0 };
    cache[i] = c;
  }
  return c;
}

/** Move the reach's cursor past the leading tiles that can never be worked again, and return it. */
function firstOpen(sim: Sim, c: ReachCache): number {
  const s = sim.s;
  const tiles = c.tiles;
  let k = c.skip;
  while (k < tiles.length && (s.tileDone[tiles[k]] !== 0 || s.tileRem[tiles[k]] === 0)) k++;
  c.skip = k;
  return k;
}

function colonyReach(sim: Sim, i: number): ReachCache {
  const c = sim.s.colonies[i];
  return reachOf(sim.colonyReach, i, c.u, c.v, sim.d.antRange);
}

/** True when colony i has nothing left to carry (the player should move it). */
export function colonyIdle(sim: Sim, i: number): boolean {
  const s = sim.s;
  const w = sim.world;
  const reach = colonyReach(sim, i);
  const tiles = reach.tiles;
  for (let k = firstOpen(sim, reach); k < tiles.length; k++) {
    const t = tiles[k];
    if (s.tileDone[t] === 0 && s.tileRem[t] > 0 && s.zoneCert[w.tileZone[t]] === 1) return false;
  }
  return true;
}

/**
 * The k-th cell (0..63) of tile t in the order a colony at (cu, cv) works it:
 * row by row from the side nearest the colony, each row from its nearer end.
 */
export function antOrderCell(cu: number, cv: number, t: number, k: number): number {
  const fromLowU = wrapPi(cu - tileCenterU(t)) < 0;
  const fromLowV = cv < tileCenterV(t);
  const r = k >> 3;
  const q = k & 7;
  const row = fromLowV ? r : 7 - r;
  return tileOriginCell(t) + (row << GU_SHIFT) + (fromLowU ? q : 7 - q);
}

/** The cell colony i's ants are working now (for the ant lines), or -1 when they stand idle. */
export function colonyWorkCell(sim: Sim, i: number): number {
  const t = sim.colonyTarget[i];
  const c = sim.s.colonies[i];
  if (t < 0 || !c) return -1;
  for (let k = 0; k < 64; k++) {
    const cell = antOrderCell(c.u, c.v, t, k);
    if (sim.s.rem[cell] !== 0) return cell;
  }
  return -1;
}

/** The tile the last takeNearest() worked (-1: none). */
let _target = -1;

/**
 * A crew unit at (cu, cv) takes up to `want` sprinkles from the nearest
 * workable tile in its reach (and the next ones, if that tile runs out), each
 * tile from the corner nearest the unit, paid at once and credited to `src`.
 * Returns how many it took; the stragglers of a Clean Sweep it set off come on
 * top, as for the player. `fx` leaves particle hints for the renderer.
 */
function takeNearest(sim: Sim, reach: ReachCache, cu: number, cv: number, want: number, src: number, fx: boolean): number {
  const s = sim.s;
  const w = sim.world;
  const tiles = reach.tiles;
  let got = 0;
  let target = -1;
  for (let k = firstOpen(sim, reach); k < tiles.length && got < want; k++) {
    const t = tiles[k];
    if (s.tileDone[t] !== 0 || s.tileRem[t] === 0) continue;
    const zone = w.tileZone[t];
    if (s.zoneCert[zone] !== 1) continue;
    target = t;
    const val = sim.valTool[zone];
    for (let q = 0; q < 64 && got < want && s.tileDone[t] === 0; q++) {
      const cell = antOrderCell(cu, cv, t, q);
      let m = s.rem[cell];
      if (m === 0) continue;
      let bits = 0;
      let n = 0;
      while (m !== 0 && n < want - got) {
        const bit = m & -m;
        m ^= bit;
        bits |= bit;
        n++;
      }
      const took = fx ? removeBitsFx(sim, cell, bits, src) : removeBits(sim, cell, bits, src);
      if (took > 0) {
        const mc = val * took;
        s.valueBy[src] += mc;
        pay(sim, mc);
        got += took;
      }
    }
  }
  _target = target;
  return got;
}

/** Ants of colony i take up to `want` sprinkles from the nearest workable tiles. */
function antsWork(sim: Sim, i: number, want: number): number {
  const c = sim.s.colonies[i];
  const got = takeNearest(sim, colonyReach(sim, i), c.u, c.v, want, SRC_ANTS, false);
  sim.colonyTarget[i] = _target;
  return got;
}

/** Idle colonies look for new ground once in this many ticks of crew time (ten seconds), with the perk. */
export const COLONY_MOVE_EVERY = 600;
/** Is there an open tile in some certified zone? */
function openCertified(sim: Sim): boolean {
  const s = sim.s;
  for (let z = 1; z < s.zoneRem.length; z++) if (s.zoneCert[z] === 1 && s.zoneRem[z] > 0) return true;
  return false;
}

/** The inner equator's ring: no ring round the donut is smaller. */
const RING_MIN = R_MAJOR - R_TUBE;

/**
 * The open tile nearest (u0, v0), in a certified zone, at whose middle a colony
 * (colony i, clear of the others) or the flag may stand by the placing rules,
 * the lower tile of two as near, or -1. Every open tile of the certified zones
 * is looked at, where a search in widening rings took a hundred times as long
 * when nothing anywhere would do. One that cannot be nearer than the best so
 * far, measured with the shortest ring there is (a hair under it, for rounding),
 * is passed over without the sine its own distance takes: with ten zones open
 * that is nearly all of them, and measuring each held a frame up for 10 ms.
 */
function nearestSpot(sim: Sim, kind: 'colony' | 'flag', i: number, u0: number, v0: number): number {
  const s = sim.s;
  const w = sim.world;
  let best = -1;
  let bestD = Infinity;
  let far2 = Infinity;
  for (let z = 1; z < w.zoneTileCount.length; z++) {
    if (s.zoneCert[z] !== 1) continue;
    const end = w.zoneTileOffset[z] + w.zoneTileCount[z];
    for (let k = w.zoneTileOffset[z]; k < end; k++) {
      const t = w.tilesByZone[k];
      if (s.tileRem[t] === 0) continue;
      const v = tileCenterV(t);
      const dy = R_TUBE * (v - v0);
      if (dy * dy > far2) continue;
      const u = tileCenterU(t);
      const dx = RING_MIN * wrapPi(u - u0);
      if (dx * dx + dy * dy > far2) continue;
      const d = surfDist(u0, v0, u, v);
      if ((d < bestD || (d === bestD && t < best)) && spotRefusal(sim, kind, u, v, i) === null) {
        best = t;
        bestD = d;
        far2 = d * d * (1 + 1e-9);
      }
    }
  }
  return best;
}

/** Where colony i would move to: the nearest open tile it may stand at, or -1. */
export function colonySpot(sim: Sim, i: number): number {
  const c = sim.s.colonies[i];
  return nearestSpot(sim, 'colony', i, c.u, c.v);
}

/** Do the crew retarget themselves now: at Last Call, every one of them does. */
export function retargeting(sim: Sim): boolean {
  return sim.s.lastCall >= 0;
}

/**
 * Colonies on the Move (perk colonyMove, and everyone at Last Call): a colony
 * with nothing left in reach moves itself to the middle of the nearest open
 * tile it may stand at, and its ants carry on from there. Nothing moves when no
 * certified zone has work left.
 */
function moveIdleColonies(sim: Sim): void {
  const s = sim.s;
  if ((sim.d.colonyMove < 1 && !retargeting(sim)) || s.colonies.length === 0 || !openCertified(sim)) return;
  for (let i = 0; i < s.colonies.length; i++) {
    if (!colonyIdle(sim, i)) continue;
    const t = colonySpot(sim, i);
    if (t < 0) continue;
    const c = s.colonies[i];
    c.u = tileCenterU(t);
    c.v = tileCenterV(t);
    c.acc = 0;
    sim.colonyTarget[i] = -1;
    sim.ev.push({ t: 'colonyMoved', index: i });
  }
}

// --- suction posts -----------------------------------------------------------------

function postReach(sim: Sim, i: number): ReachCache {
  const inl = sim.s.inlets[i];
  return reachOf(sim.postReach, i, inl.u, inl.v, sim.d.postRadius);
}

/** True when the post at inlet index i has nothing left to clear. */
export function postIdle(sim: Sim, i: number): boolean {
  const s = sim.s;
  const w = sim.world;
  const reach = postReach(sim, i);
  const tiles = reach.tiles;
  for (let k = firstOpen(sim, reach); k < tiles.length; k++) {
    const t = tiles[k];
    if (s.tileDone[t] === 0 && s.tileRem[t] > 0 && s.zoneCert[w.tileZone[t]] === 1) return false;
  }
  return true;
}

/** The post at inlet index i pulls up to `want` sprinkles from the nearest workable tiles in its circle. */
function postWork(sim: Sim, i: number, want: number): number {
  const inl = sim.s.inlets[i];
  const got = takeNearest(sim, postReach(sim, i), inl.u, inl.v, want, SRC_POSTS, true);
  if (i < sim.inletTarget.length) sim.inletTarget[i] = _target;
  return got;
}

// --- the swarm on its flag -----------------------------------------------------------

function flagReach(sim: Sim): ReachCache {
  const f = sim.s.flag!;
  let c = sim.flagReach;
  if (c === undefined || c.u !== f.u || c.v !== f.v || c.r !== FLY_TUNING.flagRange) {
    c = { u: f.u, v: f.v, r: FLY_TUNING.flagRange, tiles: tilesInRange(f.u, f.v, FLY_TUNING.flagRange), skip: 0 };
    sim.flagReach = c;
  }
  return c;
}

/** True when the swarm on the flag has nothing left in reach (or there is no flag). */
export function flagIdle(sim: Sim): boolean {
  const s = sim.s;
  if (s.flag === null) return true;
  const w = sim.world;
  const reach = flagReach(sim);
  const tiles = reach.tiles;
  for (let k = firstOpen(sim, reach); k < tiles.length; k++) {
    const t = tiles[k];
    if (s.tileDone[t] === 0 && s.tileRem[t] > 0 && s.zoneCert[w.tileZone[t]] === 1) return false;
  }
  return true;
}

/** Where the flag would move to: the nearest open tile it may stand at, or -1. */
function flagSpot(sim: Sim): number {
  const f = sim.s.flag!;
  return nearestSpot(sim, 'flag', 0, f.u, f.v);
}

/** At Last Call a flag with nothing left in reach moves itself to the nearest open tile. */
function moveIdleFlag(sim: Sim): void {
  const s = sim.s;
  if (s.flag === null || !retargeting(sim) || !flagIdle(sim) || !openCertified(sim)) return;
  const t = flagSpot(sim);
  if (t < 0) return;
  s.flag.u = tileCenterU(t);
  s.flag.v = tileCenterV(t);
  s.flag.acc = 0;
  sim.flagTarget = -1;
  sim.ev.push({ t: 'flagMoved' });
}

/** The parked swarm works for `secs` seconds; returns how many it took. */
function flagWork(sim: Sim, secs: number): number {
  const f = sim.s.flag;
  if (f === null) return 0;
  f.acc += flagRate(sim) * secs;
  const want = Math.floor(f.acc);
  if (want <= 0) return 0;
  const got = takeNearest(sim, flagReach(sim), f.u, f.v, want, SRC_FLIES_PARKED, true);
  sim.flagTarget = _target;
  // nothing left in reach: the swarm hovers and banks nothing
  f.acc = got < want ? 0 : f.acc - want;
  return got;
}

// --- busbots ---------------------------------------------------------------------

const BT = BOT_TUNING.blockTiles;
/** Blocks around the ring and across the tube, and in all. */
export const BLOCKS_U = TU / BT;
export const BLOCKS_V = TV / BT;
export const BLOCKS = BLOCKS_U * BLOCKS_V;
const SIDE = BT * 8; // cells on a block's side
/** Cells in a block, worked in lane order. */
export const BLOCK_CELLS = SIDE * SIDE;
const LANE_ROWS = BOT_TUNING.laneRows;
const LANE_CELLS = LANE_ROWS * SIDE;

export function blockOfTile(t: number): number {
  return Math.floor((t >>> TU_SHIFT) / BT) * BLOCKS_U + Math.floor((t & (TU - 1)) / BT);
}
export function blockCenterU(b: number): number {
  return ((b % BLOCKS_U) * SIDE + SIDE / 2) * DU;
}
export function blockCenterV(b: number): number {
  return -V_MAX + (Math.floor(b / BLOCKS_U) * SIDE + SIDE / 2) * DV;
}

/**
 * The k-th cell (0..BLOCK_CELLS-1) of block b in the order a bot sweeps it: in
 * lanes LANE_ROWS cells tall across the block, each lane the other way from the
 * one before, a column of the lane at a time.
 */
export function botCellOf(b: number, k: number): number {
  const bi = b % BLOCKS_U;
  const bj = Math.floor(b / BLOCKS_U);
  const lane = Math.floor(k / LANE_CELLS);
  const rest = k - lane * LANE_CELLS;
  const col = Math.floor(rest / LANE_ROWS);
  const r = rest - col * LANE_ROWS;
  const j = bj * SIDE + lane * LANE_ROWS + r;
  const i = bi * SIDE + ((lane & 1) === 0 ? col : SIDE - 1 - col);
  return (j << GU_SHIFT) | i;
}

/** True when a tile is waiting for crew: unfinished, not empty, in a certified zone. */
function workableTile(sim: Sim, t: number): boolean {
  const s = sim.s;
  return s.tileDone[t] === 0 && s.tileRem[t] > 0 && s.zoneCert[sim.world.tileZone[t]] === 1;
}

/** True when a block holds any tile waiting for crew. */
export function blockWorkable(sim: Sim, b: number): boolean {
  const bi = b % BLOCKS_U;
  const bj = Math.floor(b / BLOCKS_U);
  for (let tj = bj * BT; tj < (bj + 1) * BT; tj++) {
    for (let ti = bi * BT; ti < (bi + 1) * BT; ti++) if (workableTile(sim, (tj << TU_SHIFT) | ti)) return true;
  }
  return false;
}

/** Surface distance from (u, v) to the nearest tube inlet of any kind. */
export function nearestInletDist(sim: Sim, u: number, v: number): number {
  let best = Infinity;
  for (const inl of sim.s.inlets) {
    const d = surfDist(u, v, inl.u, inl.v);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Seconds a bot working block b takes to drive to the nearest inlet, unload and
 * come back: measured from the block's centre, so that every trip from a block
 * is the same length and the map can quote it.
 */
export function botTripSecs(sim: Sim, b: number): number {
  const dist = nearestInletDist(sim, blockCenterU(b), blockCenterV(b));
  return (2 * dist) / (sim.d.botSpeed * BOT_TUNING.travelMult) + BOT_TUNING.unloadSecs;
}

/**
 * Share of its time a bot working block b spends sweeping, the rest going on
 * round trips to the nearest inlet and unloading there (BOT_TUNING). A bot
 * really does sweep for hopperSecs and then make the trip, so this is its
 * average over each cycle.
 */
export function botDuty(sim: Sim, b: number): number {
  return BOT_TUNING.hopperSecs / (BOT_TUNING.hopperSecs + botTripSecs(sim, b));
}

/** Sprinkles a second one bot takes from a fresh block b (the rate the map and the Time Clock quote). */
export function botRate(sim: Sim, b: number): number {
  return sim.d.botWidth * sim.d.botSpeed * DENSITY * botDuty(sim, b);
}

/**
 * The nearest block to block `from` that holds work and that no other bot has,
 * or -1. Searched ring by ring outward; a ring can be stopped at once it is
 * further than the best candidate so far.
 */
export function nextBlock(sim: Sim, from: number, bot: number): number {
  const bots = sim.s.bots;
  const fi = from % BLOCKS_U;
  const fj = Math.floor(from / BLOCKS_U);
  const fu = blockCenterU(from);
  const fv = blockCenterV(from);
  // the narrowest a block gets (on the hole side), metres
  const minSide = Math.min(SIDE * DU * (R_MAJOR - R_TUBE), SIDE * CELL_H);
  let best = -1;
  let bestD = Infinity;
  const maxR = Math.max(BLOCKS_U / 2, BLOCKS_V);
  for (let r = 0; r <= maxR; r++) {
    if ((r - 1) * minSide > bestD) break;
    for (let dj = -r; dj <= r; dj++) {
      const bj = fj + dj;
      if (bj < 0 || bj >= BLOCKS_V) continue;
      const edge = dj === -r || dj === r;
      for (let di = -r; di <= r; di += edge ? 1 : 2 * r) {
        const bi = (((fi + di) % BLOCKS_U) + BLOCKS_U) % BLOCKS_U;
        const b = bj * BLOCKS_U + bi;
        if (b === from && r > 0) continue;
        let taken = false;
        for (let o = 0; o < bots.length; o++) if (o !== bot && bots[o].block === b) taken = true;
        if (taken || !blockWorkable(sim, b)) continue;
        const d = surfDist(fu, fv, blockCenterU(b), blockCenterV(b));
        if (d < bestD || (d === bestD && b < best)) {
          bestD = d;
          best = b;
        }
      }
    }
  }
  return best;
}

/** Zones certified so far (certificates are never taken back, so the count says which changed). */
function certCount(sim: Sim): number {
  const c = sim.s.zoneCert;
  let n = 0;
  for (let z = 0; z < c.length; z++) n += c[z];
  return n;
}

/**
 * nextBlock for bot i from block `from` (its own, or the player's for the bot
 * that follows them), or -1. A look that found nothing is remembered with what
 * could change that (Sim.planNone), and not repeated until a zone is certified
 * or a bot's block changes: with every block taken or finished, eight waiting
 * bots would otherwise each search all 1,024 blocks once a second, and once a
 * second of every absence. Where it looks from does not matter to that: a look
 * that finds nothing has looked at every block.
 */
function planNext(sim: Sim, i: number, from: number): number {
  const bots = sim.s.bots;
  const certs = certCount(sim);
  const none = sim.planNone[i];
  if (none !== undefined && none.length === bots.length + 1 && none[0] === certs) {
    let same = true;
    for (let o = 0; o < bots.length && same; o++) same = none[o + 1] === bots[o].block;
    if (same) return -1;
  }
  const next = nextBlock(sim, from, i);
  if (next < 0) {
    const m = none !== undefined && none.length === bots.length + 1 ? none : new Int32Array(bots.length + 1);
    m[0] = certs;
    for (let o = 0; o < bots.length; o++) m[o + 1] = bots[o].block;
    sim.planNone[i] = m;
  }
  return next;
}

/** The block the player stands in. */
export function playerBlock(sim: Sim): number {
  return blockOfTile(tileAt(sim.s.p.u, sim.s.p.v));
}

/**
 * Does bot i follow the player (perk botFollow)? The first bot does: whenever
 * it has nothing to sweep it takes the block the player is in, or the nearest
 * block to it with work that no other bot has, instead of waiting (or, with the
 * route planner, instead of the one nearest its own block).
 */
export function botFollows(sim: Sim, i: number): boolean {
  return i === 0 && sim.d.botFollow >= 1;
}

/** Where bot i looks for its next block from, when it takes one itself: the player's block for one that follows them or has never had one. */
function lookFrom(sim: Sim, i: number): number {
  const b = sim.s.bots[i].block;
  return botFollows(sim, i) || b < 0 ? playerBlock(sim) : b;
}

/** Add the bots the fleet has grown by (they arrive with no block). */
export function syncBots(sim: Sim): void {
  const cap = botCap(sim.d);
  while (sim.s.bots.length < cap) sim.s.bots.push({ block: -1, k: 0, acc: 0, fill: 0, trip: 0, tripLen: 0 });
}

/** Below this many seconds a hopper counts as full and a trip as over (sums of 0.1 s steps are not exact). */
const BOT_EPS = 1e-9;

/**
 * Bot i works on for `secs` seconds. While sweeping it covers width x speed
 * square metres a second of its block's lanes and takes everything on them;
 * finished tiles and uncertified ones it plans around at no cost. After
 * hopperSecs of sweeping its hopper is full and it drives to the nearest inlet
 * to unload and back (botTripSecs), sweeping nothing on the way; over a cycle
 * that comes to botDuty of its time. At the end of its block it waits for the
 * player, or, with the route planner, takes the nearest block with work; a
 * planned bot that found none looks again when `replan` is set (about once a
 * second), so a zone certified later gets its bots without the player's help.
 */
function botWork(sim: Sim, i: number, secs: number, replan: boolean): void {
  const s = sim.s;
  const b = s.bots[i];
  // a trip under way is finished whatever happens to the block
  let t = secs;
  if (b.trip > 0) {
    const use = Math.min(t, b.trip);
    b.trip -= use;
    t -= use;
    if (b.trip <= BOT_EPS) {
      b.trip = 0;
      b.tripLen = 0;
      b.fill = 0;
    }
  }
  const idle = b.block < 0 || b.k >= BLOCK_CELLS;
  if (idle && replan && (botFollows(sim, i) || retargeting(sim) || (b.block >= 0 && sim.d.botPlanner >= 1))) {
    const next = planNext(sim, i, lookFrom(sim, i));
    if (next >= 0) {
      b.block = next;
      b.k = 0;
      b.acc = 0;
      sim.ev.push({ t: 'assign', bot: i, block: next, planner: true });
    }
  }
  if (b.block < 0 || b.k >= BLOCK_CELLS) {
    if (i < sim.botCell.length) sim.botCell[i] = -1;
    return;
  }
  const full = BOT_TUNING.hopperSecs;
  const perSec = sim.d.botWidth * sim.d.botSpeed;
  while (t > BOT_EPS && b.trip === 0) {
    const use = Math.min(t, full - b.fill);
    t -= use;
    b.fill += use;
    b.acc += perSec * use;
    if (!sweep(sim, i)) return;
    if (b.fill >= full - BOT_EPS) {
      // the hopper is full: off to the nearest inlet and back
      b.fill = full;
      b.tripLen = botTripSecs(sim, b.block);
      b.trip = b.tripLen;
      const ride = Math.min(t, b.trip);
      b.trip -= ride;
      t -= ride;
      if (b.trip <= BOT_EPS) {
        b.trip = 0;
        b.tripLen = 0;
        b.fill = 0;
      }
    }
  }
  if (i < sim.botCell.length) sim.botCell[i] = b.k < BLOCK_CELLS ? botCellOf(b.block, b.k) : -1;
}

/**
 * Bot i takes the cells its carried work (acc, square metres) covers, in lane
 * order. Returns false when that finished the block (the bot then waits, or
 * the planner gives it the next one).
 */
function sweep(sim: Sim, i: number): boolean {
  const s = sim.s;
  const w = sim.world;
  const b = s.bots[i];
  while (b.k < BLOCK_CELLS) {
    const cell = botCellOf(b.block, b.k);
    const t = tileOfCell(cell);
    if (!workableTile(sim, t)) {
      b.k++;
      continue;
    }
    const area = ROW_AREA[cell >>> GU_SHIFT];
    if (b.acc < area) break;
    b.acc -= area;
    b.k++;
    let m = s.rem[cell];
    if (cell === w.lastCell) m &= ~(1 << w.lastSlot);
    if (m === 0) continue;
    const took = removeBits(sim, cell, m, SRC_BOTS);
    if (took > 0) {
      const mc = sim.valTool[w.tileZone[t]] * took;
      s.valueBy[SRC_BOTS] += mc;
      pay(sim, mc);
    }
  }
  if (b.k < BLOCK_CELLS) return true;
  // the block is done: nothing is banked while the bot waits
  b.acc = 0;
  if (i < sim.botCell.length) sim.botCell[i] = -1;
  if (botFollows(sim, i) || retargeting(sim) || sim.d.botPlanner >= 1) {
    const next = planNext(sim, i, lookFrom(sim, i));
    if (next >= 0) {
      b.block = next;
      b.k = 0;
      sim.ev.push({ t: 'assign', bot: i, block: next, planner: true });
      return false;
    }
  }
  sim.ev.push({ t: 'botDone', bot: i, block: b.block });
  return false;
}

/** Give bot i a block of tiles to sweep, or take its block away (-1). */
export function assignBot(sim: Sim, i: number, block: number): boolean {
  const s = sim.s;
  if (!Number.isInteger(i) || i < 0 || i >= s.bots.length) {
    sim.ev.push({ t: 'refused', why: 'unknown' });
    return false;
  }
  if (!Number.isInteger(block) || block < -1 || block >= BLOCKS) {
    sim.ev.push({ t: 'refused', why: 'spot' });
    return false;
  }
  const b = s.bots[i];
  // the block it is still sweeping: it carries on from where it is rather than starting the
  // lanes again over cells it has already swept (a finished block is started again: tiles
  // closed to it before may be open now)
  if (block !== b.block || b.k >= BLOCK_CELLS) {
    b.block = block;
    b.k = 0;
    b.acc = 0;
  }
  sim.ev.push({ t: 'assign', bot: i, block, planner: false });
  return true;
}

/** Waiting planned bots look for a block once in this many ticks (a second). */
const REPLAN_EVERY = 60;

export function updateCrew(sim: Sim): void {
  const tick = sim.s.tick;
  if (tick % CREW_EVERY !== 0) return;
  crewWork(sim, CREW_EVERY * DT, tick % REPLAN_EVERY === 0);
}

/**
 * The crew's work for `secs` seconds: every colony, post and bot takes its
 * rate's worth. Returns how many sprinkles they removed (Clean Sweep stragglers
 * included). Called every CREW_EVERY ticks in play, and a second at a time for
 * an absence (away.ts).
 */
export function crewWork(sim: Sim, secs: number, replan: boolean): number {
  const s = sim.s;
  // with one sprinkle left there is nothing any crew may take
  if (s.lastOne >= 0) return 0;
  const before = s.remaining;
  // in play this runs every CREW_EVERY ticks, and an absence works in steps that start on whole
  // seconds, so both pass every tick that is a multiple of ten seconds
  if (s.tick % COLONY_MOVE_EVERY === 0) {
    moveIdleColonies(sim);
    moveIdleFlag(sim);
  }
  const step = sim.d.antRate * secs;
  for (let i = 0; i < s.colonies.length; i++) {
    const c = s.colonies[i];
    c.acc += step;
    const want = Math.floor(c.acc);
    if (want <= 0) continue;
    const got = antsWork(sim, i, want);
    // nothing left in range: the colony stands idle and banks nothing
    c.acc = got < want ? 0 : c.acc - want;
  }
  const pull = sim.d.postPull * secs;
  for (let i = 0; i < s.inlets.length; i++) {
    const inl = s.inlets[i];
    if (inl.kind !== 2) continue;
    inl.acc += pull;
    const want = Math.floor(inl.acc);
    if (want <= 0) continue;
    const got = postWork(sim, i, want);
    inl.acc = got < want ? 0 : inl.acc - want;
  }
  flagWork(sim, secs);
  syncBots(sim);
  for (let i = 0; i < s.bots.length; i++) botWork(sim, i, secs, replan);
  return before - s.remaining;
}

/**
 * True when some crew unit has work it can reach: a colony or a post with a
 * workable tile in range, or a bot with workable tiles left in its block (a
 * bot that has none waits for the player, or the planner gives it a block the
 * next time it works); with the perks, also a colony that has open ground to
 * move to, and the bot that follows the player when there is a block with
 * work for it.
 */
export function crewHasWork(sim: Sim): boolean {
  const s = sim.s;
  if (s.lastOne >= 0) return false;
  const lc = retargeting(sim);
  for (let i = 0; i < s.colonies.length; i++) if (!colonyIdle(sim, i)) return true;
  if ((sim.d.colonyMove >= 1 || lc) && s.colonies.length > 0 && openCertified(sim)) {
    for (let i = 0; i < s.colonies.length; i++) if (colonySpot(sim, i) >= 0) return true;
  }
  for (let i = 0; i < s.inlets.length; i++) if (s.inlets[i].kind === 2 && !postIdle(sim, i)) return true;
  if (s.flag !== null && flagRate(sim) > 0) {
    if (!flagIdle(sim)) return true;
    if (lc && openCertified(sim) && flagSpot(sim) >= 0) return true;
  }
  for (const b of s.bots) {
    if (b.block >= 0 && b.k < BLOCK_CELLS && blockWorkable(sim, b.block)) return true;
  }
  if (sim.d.botPlanner >= 1 || lc) {
    for (let i = 0; i < s.bots.length; i++) {
      const b = s.bots[i];
      if ((b.block >= 0 || lc) && nextBlock(sim, b.block >= 0 ? b.block : playerBlock(sim), i) >= 0) return true;
    }
  }
  if (s.bots.length > 0 && botFollows(sim, 0) && nextBlock(sim, playerBlock(sim), 0) >= 0) return true;
  return false;
}

