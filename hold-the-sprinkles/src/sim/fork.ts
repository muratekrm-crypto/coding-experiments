// The dowsing fork (docs/SPEC.md, "Finds"): hold it to feel for the nearest
// find not yet picked up or marked, in a certified zone, within its range.
// It ticks faster the nearer it is (sim.fork.heat); its upgrades add a
// direction (the needle) and a distance (the readout). Within the pin range it
// pins the find: a marker on the map. Held for long with nothing in range, its
// range quietly widens until it next pins one or a find is picked up. The Hair
// is felt only by the fully upgraded fork and is never pinned. While it is
// held the hand tools are put away; the Glazier drives on. With the forkCandy
// perk it also feels the popping candy still in place, and points at a piece
// when one is nearer than any find; candy is never pinned, and the fork's
// quiet widening still waits on finds.

import { FINDS } from '../content/finds.ts';
import { FORK_TUNING } from '../content/tools.ts';
import { wrapPi } from './dmath.ts';
import { DU, DV, GU_MASK, GU_SHIFT, R_MAJOR, R_TUBE, ROW_V, TILES, TU_SHIFT, TV, aimAngles, ringAt, surfDist, tileCenterU, tileCenterV, tileOfCell } from './geom.ts';
import { findU, findV, forkFull } from './finds.ts';
import { pieceInPlace } from './fuse.ts';
import { BTN_FORK, FIND_TAKEN, MARK_NONE, MARK_PINNED, type InputFrame, type Sim } from './state.ts';
import type { World } from './worldgen.ts';

/** How far the fork feels right now: its range stat, quietly widened by fruitless use. */
export function forkRange(sim: Sim): number {
  const every = FORK_TUNING.widenEvery * 60;
  const widen = Math.min(FORK_TUNING.widenMax, 1 + FORK_TUNING.widenStep * Math.floor(sim.s.forkDry / every));
  return sim.d.forkRange * widen;
}

/** Could the fork feel find `k` (wherever it is)? Not taken, not marked, certified, the Hair only when full. */
export function forkFeels(sim: Sim, k: number): boolean {
  const s = sim.s;
  if (s.finds[k] === FIND_TAKEN || s.findMark[k] !== MARK_NONE) return false;
  if (s.zoneCert[sim.world.finds[k].zone] !== 1) return false;
  return !FINDS[k].hair || forkFull(sim);
}

function quiet(sim: Sim): void {
  const f = sim.fork;
  f.out = false;
  f.target = -1;
  f.candy = -1;
  f.dist = 0;
  f.heat = 0;
  f.bearing = 0;
  f.range = forkRange(sim);
}

/** Is the fork held this tick? (Then the hand tools are put away; step.ts.) */
export function forkHeld(sim: Sim, inp: InputFrame): boolean {
  return sim.d.forkUnlocked >= 1 && (inp.buttons & BTN_FORK) !== 0;
}

/**
 * What the fork feels this tick, from where the player now stands and faces
 * (called after the player has moved). Pins a find within the pin range; held
 * with nothing in range, counts towards widening.
 */
export function updateFork(sim: Sim, held: boolean): void {
  quiet(sim);
  if (!held) return;
  const s = sim.s;
  const f = sim.fork;
  const p = s.p;
  f.out = true;
  const range = f.range;
  let best = -1;
  let bestD = range;
  let bu = 0;
  let bv = 0;
  for (let k = 0; k < sim.world.finds.length; k++) {
    if (!forkFeels(sim, k)) continue;
    const u = findU(sim, k);
    const v = findV(sim, k);
    const dx = ringAt(0.5 * (p.v + v)) * wrapPi(u - p.u);
    const dy = R_TUBE * (v - p.v);
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d <= bestD) {
      best = k;
      bestD = d;
      bu = u;
      bv = v;
    }
  }
  if (best < 0) s.forkDry++;
  // with the perk, a piece of popping candy still in place, when it is nearer than any find
  const cell = sim.d.forkCandy >= 1 ? nearestCandy(sim, best >= 0 ? bestD : range) : -1;
  if (cell >= 0 && (best < 0 || near.d < bestD)) {
    f.candy = cell;
    point(sim, near.d, cellU(cell), ROW_V[cell >>> GU_SHIFT]);
  } else if (best >= 0) {
    f.target = best;
    point(sim, bestD, bu, bv);
  }
  if (best >= 0 && bestD <= FORK_TUNING.pinRange && !FINDS[best].hair) {
    s.findMark[best] = MARK_PINNED;
    s.forkDry = 0;
    sim.ev.push({ t: 'findMarked', find: best, why: 'pinned' });
  }
}

/** Scratch for point: the heading (and pitch) from the player to what the fork points at. */
const _aim = new Float64Array(2);

/**
 * The fork points at (u, v), `d` metres away: how warm, and which way. The
 * way is where the spot lies as the player sees it, as the compass strip
 * takes it (ui/compassdata.ts): the line to it laid flat on the ground the
 * player stands on, in the frame the camera is placed by (aimAngles), not the
 * line on the frosting unrolled, which leans off by up to 4.5 degrees at 25 m,
 * 9 at 50 m and 45 at 150 m (the farthest the widened fork feels). The line is
 * taken from the feet: the eye is straight above them, so its height would not
 * turn it. The distance stays the walk on the frosting unrolled, as the readout
 * and the map give it.
 */
function point(sim: Sim, d: number, u: number, v: number): void {
  const f = sim.fork;
  const p = sim.s.p;
  f.dist = d;
  f.heat = f.range > 0 ? 1 - d / f.range : 0;
  f.u = u;
  f.v = v;
  // headings as in player.ts: 0 along +u (east), pi/2 along +v (south);
  // facing is (cos yaw, sin yaw) and right is (sin yaw, -cos yaw), so a
  // direction at yaw + a lies to the left for a > 0
  aimAngles(p.u, p.v, 0, u, v, _aim);
  f.bearing = wrapPi(p.yaw - _aim[0]);
}

function cellU(cell: number): number {
  return ((cell & GU_MASK) + 0.5) * DU;
}

/**
 * A world's popping-candy cells by tile: tiles[i] holds cells[start[i]] up to
 * cells[start[i + 1] - 1], and the tiles of tile row j are tiles[rows[j]] up
 * to tiles[rows[j + 1] - 1].
 */
export interface CandyTiles {
  tiles: Int32Array;
  start: Int32Array;
  cells: Int32Array;
  rows: Int32Array;
}

const candyTiles = new WeakMap<World, CandyTiles>();

/** The world's popping-candy cells grouped by tile, tiles and cells in order; worked out once a world. */
export function candyByTile(world: World): CandyTiles {
  const had = candyTiles.get(world);
  if (had) return had;
  const bits = world.candy;
  const count = new Int32Array(TILES);
  let total = 0;
  for (let i = 0; i < bits.length; i++) {
    const b = bits[i];
    if (b === 0) continue;
    for (let k = 0; k < 8; k++) {
      if (((b >> k) & 1) === 0) continue;
      count[tileOfCell((i << 3) | k)]++;
      total++;
    }
  }
  let n = 0;
  for (let t = 0; t < TILES; t++) if (count[t] > 0) n++;
  const tiles = new Int32Array(n);
  const start = new Int32Array(n + 1);
  const next = new Int32Array(TILES);
  let m = 0;
  let off = 0;
  for (let t = 0; t < TILES; t++) {
    if (count[t] === 0) continue;
    tiles[m] = t;
    start[m] = off;
    next[t] = off;
    off += count[t];
    m++;
  }
  start[n] = off;
  const cells = new Int32Array(total);
  for (let i = 0; i < bits.length; i++) {
    const b = bits[i];
    if (b === 0) continue;
    for (let k = 0; k < 8; k++) {
      if (((b >> k) & 1) === 0) continue;
      const cell = (i << 3) | k;
      cells[next[tileOfCell(cell)]++] = cell;
    }
  }
  // tiles go up by index, so each tile row's tiles are together
  const rows = new Int32Array(TV + 1);
  for (let j = 0, i = 0; j <= TV; j++) {
    while (i < n && (tiles[i] >>> TU_SHIFT) < j) i++;
    rows[j] = i;
  }
  const out = { tiles, start, cells, rows };
  candyTiles.set(world, out);
  return out;
}

/**
 * At most how much nearer to anyone a cell's centre can be than its tile's
 * centre, by surfDist (metres): a cell lies within 3.5 cells of the centre
 * either way, and the ring's radius at the middle latitude (R + r sin v) moves
 * with it by at most r per radian, over at most half a turn of u. A tile whose
 * centre is farther than the best so far by more than this holds nothing nearer.
 */
const CELL_SLACK = (R_MAJOR + R_TUBE) * 3.5 * DU + R_TUBE * DV * (3.5 + 1.75 * Math.PI) + 1e-6;

/** Scratch for nearestCandy: the nearest piece so far and its distance. */
const near = { cell: -1, d: 0 };

/** v at the centre of tile row j. */
function rowV(j: number): number {
  return tileCenterV(j << TU_SHIFT);
}

/**
 * The cell of the popping-candy piece still in place, in a certified zone,
 * nearest the player and no farther than `within` metres (the lower cell of two
 * as near), or -1; its distance is left in near.d. Tile rows are taken from the
 * player's outwards on each side until one lies too far across the tube, and
 * whole tiles are passed over by their centres (CELL_SLACK), so few cells are
 * measured.
 */
function nearestCandy(sim: Sim, within: number): number {
  const p = sim.s.p;
  const idx = candyByTile(sim.world);
  near.cell = -1;
  near.d = within;
  let up = 0;
  while (up < TV && rowV(up) < p.v) up++;
  let down = up - 1;
  for (;;) {
    const goUp = up < TV && R_TUBE * (rowV(up) - p.v) - CELL_SLACK <= near.d;
    const goDown = down >= 0 && R_TUBE * (p.v - rowV(down)) - CELL_SLACK <= near.d;
    if (!goUp && !goDown) return near.cell;
    if (goUp) candyRow(sim, idx, up++);
    if (goDown) candyRow(sim, idx, down--);
  }
}

/** Look along tile row j for a piece of candy nearer than near.d. */
function candyRow(sim: Sim, idx: CandyTiles, j: number): void {
  const s = sim.s;
  const w = sim.world;
  const p = s.p;
  for (let i = idx.rows[j]; i < idx.rows[j + 1]; i++) {
    const t = idx.tiles[i];
    if (s.zoneCert[w.tileZone[t]] !== 1) continue;
    const tu = tileCenterU(t);
    // round the ring at its narrowest first, then to the tile's centre
    if ((R_MAJOR - R_TUBE) * Math.abs(wrapPi(tu - p.u)) - CELL_SLACK > near.d) continue;
    if (surfDist(p.u, p.v, tu, tileCenterV(t)) - CELL_SLACK > near.d) continue;
    for (let k = idx.start[i]; k < idx.start[i + 1]; k++) {
      const cell = idx.cells[k];
      if (!pieceInPlace(sim, cell)) continue;
      const d = surfDist(p.u, p.v, cellU(cell), ROW_V[cell >>> GU_SHIFT]);
      if (d < near.d || (d === near.d && (near.cell < 0 || cell < near.cell))) {
        near.cell = cell;
        near.d = d;
      }
    }
  }
}
