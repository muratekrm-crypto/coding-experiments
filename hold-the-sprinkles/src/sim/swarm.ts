// Trained flies (docs/SPEC.md, "Crew"): one swarm, which follows the player
// and multiplies what the player's current tool removes, or works on a flag.
//
// Following, it is the player's own work (SRC_FLIES): for every sprinkle the
// tool in hand, or the Glazier's deck, takes by its own action, the swarm
// takes flySwarm more (fractions carried from tick to tick) from the open
// tiles nearest the player, whole cells at a time from the side nearest them.
// It keeps out of the path the tool is about to sweep (straight ahead, as wide
// as the tool's swath): it works beside and behind, where the tool's edges
// leave tiles half done, so that it adds to the tool's take instead of eating
// the ground the tool would have taken next. Only when nothing else in reach
// is open does it go ahead.
// What it takes goes where the tool's take goes: into the pouch, the
// Glazier's hopper, or straight down the tube while hooked up; it waits for
// room like the tool. It leaves a gust alone (flies keep out of a gale), and
// what the tool's stragglers, chains and sweeps take is not multiplied: the
// swarm follows the hands, not their consequences.
//
// With flag training the player can plant a flag: the swarm parks on it and
// works as crew (SRC_FLIES_PARKED), parkRate sprinkles a second per unit of
// swarm size from the open tiles nearest the flag within flagRange, paid at
// once; it keeps working while the player is away. Picking the flag up calls
// the swarm back. With the swarmSplit perk it works the flag and stays with the
// player as well, so that the perk never costs anything (D526).
//
// Like all crew it stops at uncertified zones, never takes the last sprinkle
// and never picks up finds (uncovering one is another matter).

import { FLY_TUNING } from '../content/crew.ts';
import { TOOL_BRUSH, TOOL_RIDE, TOOL_SCRAPER, TOOL_VAC } from '../content/tools.ts';
import { dcos, dsin, wrapPi } from './dmath.ts';
import { CELL_H, DU, DV, GU_SHIFT, R_MAJOR, R_TUBE, TU, TU_SHIFT, TV, V_MAX, ringAt, tileCenterU, tileCenterV } from './geom.ts';
import { removeBitsFx, tileOriginCell } from './removal.ts';
import { SRC_FLIES, type Sim } from './state.ts';
import { collect, hopperRoom, pouchRoom } from './tools.ts';

/** Is there a swarm at all? */
export function hasSwarm(sim: Sim): boolean {
  return sim.d.fliesUnlocked >= 1;
}

/** Is the swarm parked on a flag (with the swarmSplit perk: there as well as with the player)? */
export function swarmParked(sim: Sim): boolean {
  return hasSwarm(sim) && sim.s.flag !== null;
}

/** Share of the swarm's size that follows the player: all of it, or none while parked without the swarmSplit perk. */
export function followShare(sim: Sim): number {
  if (!hasSwarm(sim)) return 0;
  return sim.s.flag === null || sim.d.swarmSplit > 0 ? 1 : 0;
}

/** Share of the swarm's size on the flag. */
export function flagShare(sim: Sim): number {
  if (!swarmParked(sim)) return 0;
  return sim.d.swarmSplit > 0 ? sim.d.swarmSplit : 1;
}

/** Sprinkles a second the parked swarm takes from fresh glaze. */
export function flagRate(sim: Sim): number {
  return FLY_TUNING.parkRate * sim.d.flySwarm * flagShare(sim);
}

/** Narrowest tile (on the hole side) and tile height, metres. */
const TILE_W_MIN = 8 * DU * (R_MAJOR - R_TUBE);
const TILE_H = 8 * CELL_H;

/** Half the width of the path the tool in hand sweeps next, metres (a little wider than its swath). */
function pathHalf(sim: Sim): number {
  const d = sim.d;
  switch (sim.s.p.tool) {
    case TOOL_RIDE:
      return 0.5 * d.deckWidth + FLY_TUNING.pathMargin;
    case TOOL_SCRAPER:
      return 0.5 * d.bladeWidth + FLY_TUNING.pathMargin;
    case TOOL_VAC:
      return d.vacRange * dsin((d.vacCone * Math.PI) / 180) + FLY_TUNING.pathMargin;
    case TOOL_BRUSH:
      return d.brushRadius + FLY_TUNING.pathMargin;
    default:
      return FLY_TUNING.pathMargin;
  }
}

/**
 * The open tile in a certified zone nearest (u, v), whose middle lies within
 * `range`, that is not in the path ahead (from `back` metres behind (u, v),
 * forward along `yaw`, `half` metres to either side); a tile in that path only
 * when no other is open. -1 when none is.
 */
function nearestOpenTile(sim: Sim, u: number, v: number, range: number, yaw: number, half: number, back: number): number {
  const s = sim.s;
  const w = sim.world;
  const cy = dcos(yaw);
  const sy = dsin(yaw);
  const ti0 = Math.floor(u / (8 * DU));
  const tj0 = Math.floor((v + V_MAX) / (8 * DV));
  const ri = Math.ceil(range / TILE_W_MIN) + 1;
  const rj = Math.ceil(range / TILE_H) + 1;
  let best = -1;
  let bestD = Infinity;
  for (let dj = -rj; dj <= rj; dj++) {
    const tj = tj0 + dj;
    if (tj < 0 || tj >= TV) continue;
    for (let di = -ri; di <= ri; di++) {
      const t = (tj << TU_SHIFT) | ((((ti0 + di) % TU) + TU) % TU);
      if (s.tileDone[t] !== 0 || s.tileRem[t] === 0 || s.zoneCert[w.tileZone[t]] !== 1) continue;
      const tv = tileCenterV(t);
      const dx = wrapPi(tileCenterU(t) - u) * ringAt(0.5 * (v + tv));
      const dy = (tv - v) * R_TUBE;
      let d = Math.sqrt(dx * dx + dy * dy);
      if (d > range) continue;
      const fwd = dx * cy + dy * sy;
      const lat = -dx * sy + dy * cy;
      // the path ahead ranks after everything else in reach
      if (fwd > -back && lat < half && lat > -half) d += range;
      if (d < bestD || (d === bestD && t < best)) {
        best = t;
        bestD = d;
      }
    }
  }
  return best;
}

/**
 * The k-th cell (0..63) of tile t in the order the swarm works it from (cu, cv):
 * row by row from the side nearest it, each row from its nearer end (the ants'
 * order, crew.ts).
 */
function cellFrom(cu: number, cv: number, t: number, k: number): number {
  const fromLowU = wrapPi(cu - tileCenterU(t)) < 0;
  const fromLowV = cv < tileCenterV(t);
  const r = k >> 3;
  const q = k & 7;
  const row = fromLowV ? r : 7 - r;
  return tileOriginCell(t) + (row << GU_SHIFT) + (fromLowU ? q : 7 - q);
}

/**
 * The swarm that follows the player: the tool in hand took `n` sprinkles by its
 * own action this tick; the swarm takes its share more. Returns how many it took.
 */
export function swarmFollow(sim: Sim, n: number): number {
  const s = sim.s;
  const share = followShare(sim);
  if (share <= 0) {
    s.swarmAcc = 0;
    return 0;
  }
  if (n > 0) s.swarmAcc += n * sim.d.flySwarm * share;
  const owed = Math.floor(s.swarmAcc);
  if (owed <= 0) return 0;
  const p = s.p;
  const ride = p.tool === TOOL_RIDE;
  const room = ride ? hopperRoom(sim) : pouchRoom(sim);
  const want = owed < room ? owed : room;
  // the way the tool is going: the Glazier's heading (turned round in reverse), else the aim
  const yaw = ride ? (p.rideV < 0 ? p.rideYaw + Math.PI : p.rideYaw) : p.aimYaw;
  const half = pathHalf(sim);
  let got = 0;
  // a few tiles at most: a tick's share is a few hundred sprinkles at the very most
  for (let tries = 0; tries < 4 && got < want; tries++) {
    const t = nearestOpenTile(sim, p.u, p.v, FLY_TUNING.reach, yaw, half, FLY_TUNING.pathBack);
    if (t < 0) break;
    const zone = sim.world.tileZone[t];
    for (let k = 0; k < 64 && got < want && s.tileDone[t] === 0; k++) {
      const cell = cellFrom(p.u, p.v, t, k);
      let m = s.rem[cell];
      if (cell === sim.world.lastCell) m &= ~(1 << sim.world.lastSlot);
      if (m === 0) continue;
      let bits = 0;
      let c = 0;
      while (m !== 0 && c < want - got) {
        const bit = m & -m;
        m ^= bit;
        bits |= bit;
        c++;
      }
      const took = removeBitsFx(sim, cell, bits, SRC_FLIES);
      if (took > 0) {
        collect(sim, took, zone, SRC_FLIES, false, ride);
        got += took;
      }
    }
  }
  // nothing is banked: what found no open tile or no room is let go, and only a fraction carries
  s.swarmAcc = got < owed ? 0 : s.swarmAcc - owed;
  return got;
}
