/** What stops the player, for the few square metres around them: walls, furniture and cartons, as boxes on the floor. */
import * as exact from '../../shared/exact';
import type { Point } from '../../shared/grid';
import { keep, type Floor } from '../../sim/nav/floor';
import { TOWN, tileAt } from '../../sim/nav/grid';

/** Half the shoulders of the player; people reckon with the same (src/sim/systems/movement.ts). */
export const RADIUS = 0.28;
/** Thinner than any wall or shelf: the open leaf of a door, which people walk round but which gives way to the player. */
const LEAF = 0.1;

/** A box on the floor, turned by any angle. */
export interface Solid extends Point {
  halfW: number;
  halfD: number;
  sin: number;
  cos: number;
  /** A carton: it can be thrown onto, and it is gone sooner than a wall. */
  isCarton: boolean;
  /** For each corner whether something else goes on there in one line, as in a row of shelves: such a seam is no corner. */
  seams: readonly boolean[];
}

/** Everything solid within a metre of a place, kept until the shop is changed. */
export function solidsNear(floor: Floor, x: number, z: number): readonly Solid[] {
  const known = keep(floor, 'solids of the player', () => new Map<number, Solid[]>());
  const tile = tileAt(clamp(x, TOWN.x), clamp(z, TOWN.z));
  let solids = known.get(tile);
  if (!solids) {
    const still = (floor.grid.near[tile] ?? []).filter((rect) => Math.min(rect.x[1] - rect.x[0], rect.z[1] - rect.z[0]) > LEAF);
    solids = still.map((rect): Solid => ({
      x: (rect.x[0] + rect.x[1]) / 2, z: (rect.z[0] + rect.z[1]) / 2, halfW: (rect.x[1] - rect.x[0]) / 2, halfD: (rect.z[1] - rect.z[0]) / 2, sin: 0, cos: 1, isCarton: false, seams: NO_SEAMS,
    }));
    for (const solid of solids) solid.seams = seamsOf(solid, solids);
    for (const { x: cx, z: cz, halfW, halfD, sin, cos } of floor.near.get(tile) ?? []) solids.push({ x: cx, z: cz, halfW, halfD, sin, cos, isCarton: true, seams: NO_SEAMS });
    known.set(tile, solids);
  }
  return solids;
}

const NO_SEAMS = [false, false, false, false] as const;
/** The corners in the frame of the box, in the order of `seams`. */
const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const;
const BESIDE = 0.01;

/** Only for boxes that are not turned: walls and furniture. */
function seamsOf(solid: Solid, all: readonly Solid[]): boolean[] {
  const isCovered = (x: number, z: number) => all.some((other) => other !== solid && Math.abs(x - other.x) < other.halfW && Math.abs(z - other.z) < other.halfD);
  return CORNERS.map(([u, v]) => {
    const [x, z] = [solid.x + u * solid.halfW, solid.z + v * solid.halfD];
    return isCovered(x + u * BESIDE, z - v * BESIDE) || isCovered(x - u * BESIDE, z + v * BESIDE);
  });
}

const clamp = (value: number, [from, to]: readonly [number, number]) => Math.min(to - 1e-3, Math.max(from, value));

/** How far something is, and the direction that leads away from it. Negative inside. */
export interface Contact {
  distance: number;
  /** Length 1. */
  nx: number;
  nz: number;
  /** At a seam: what goes on there is nearer, and leads along one line. */
  isSeam: boolean;
}

/** From the edge of a box to a point. The result is written into `out`. */
export function contactOf(solid: Solid, x: number, z: number, out: Contact): Contact {
  const { sin, cos, halfW, halfD } = solid;
  const [dx, dz] = [x - solid.x, z - solid.z];
  // In the frame of the box.
  const [u, v] = [dx * cos - dz * sin, dx * sin + dz * cos];
  const [beyondU, beyondV] = [Math.abs(u) - halfW, Math.abs(v) - halfD];
  let nu = 0;
  let nv = 0;
  out.isSeam = false;
  if (beyondU <= 0 || beyondV <= 0) {
    // Beside one of its sides, or inside: straight out through the nearest one.
    if (beyondU > beyondV) nu = u < 0 ? -1 : 1;
    else nv = v < 0 ? -1 : 1;
    out.distance = Math.max(beyondU, beyondV);
  } else {
    out.distance = Math.sqrt(beyondU * beyondU + beyondV * beyondV);
    nu = ((u < 0 ? -1 : 1) * beyondU) / out.distance;
    nv = ((v < 0 ? -1 : 1) * beyondV) / out.distance;
    out.isSeam = solid.seams[(u < 0 ? 0 : 1) + (v < 0 ? 0 : 2)] ?? false;
  }
  out.nx = nu * cos + nv * sin;
  out.nz = nv * cos - nu * sin;
  return out;
}

const scratch: Contact = { distance: 0, nx: 0, nz: 0, isSeam: false };

/** Room between a place and the nearest solid thing, up to a metre. Cartons may be left out. */
export function roomAround(floor: Floor, x: number, z: number, withCartons = true): number {
  let room = 1;
  for (const solid of solidsNear(floor, x, z)) if (withCartons || !solid.isCarton) room = Math.min(room, contactOf(solid, x, z, scratch).distance);
  return room;
}

export function isFree(floor: Floor, x: number, z: number, radius = RADIUS): boolean {
  for (const solid of solidsNear(floor, x, z)) if (contactOf(solid, x, z, scratch).distance < radius) return false;
  return true;
}

/** The nearest place where somebody fits, or null if there is none within `far` metres. */
export function nearestFree(floor: Floor, { x, z }: Point, far = 4): Point | null {
  if (isFree(floor, x, z)) return { x, z };
  for (let ring = 0.05; ring <= far; ring += 0.05) {
    const parts = Math.max(16, Math.ceil(ring * 40));
    for (let i = 0; i < parts; i++) {
      const turn = (i / parts) * Math.PI * 2;
      const place = { x: x + exact.sin(turn) * ring, z: z + exact.cos(turn) * ring };
      if (isFree(floor, place.x, place.z, RADIUS + 0.002)) return place;
    }
  }
  return null;
}
