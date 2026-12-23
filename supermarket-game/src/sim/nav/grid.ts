/**
 * The walk grid: the floor as points a quarter of a metre apart, each with the free room around it. It covers the
 * shop, the street in front, the side street and the lane, and is made from rooms, openings and furniture. An aisle
 * of one metre has a row of points exactly in its middle, so a pram fits.
 */
import { furniture, rooms, street, walls } from '../../data/index';
import { isThere, openingArea } from '../../data/plot';
import type { Opening, RoomId } from '../../data/types';
import { footprint, isInside, runsAlongX, type Point, type Rect } from '../../shared/grid';
import { hashText } from '../../shared/hash';
import type { Derived, WorldState } from '../types';

/** Metres between two points. */
export const STEP = 0.25;
/** The part of the town people walk in. Nobody at its ends can be seen from the shop. */
export const TOWN: Rect = { x: [-16, 36], z: [-24, street.farFronts] };
export const COLUMNS = Math.round((TOWN.x[1] - TOWN.x[0]) / STEP) + 1;
export const ROWS = Math.round((TOWN.z[1] - TOWN.z[0]) / STEP) + 1;
export const POINTS = COLUMNS * ROWS;
/** Room is measured up to this many metres; more is all the same. */
export const FAR = 1.5;
/** How far from a solid thing the exact measurements of roomAt() reach. */
const NEAR = 1;
/** Side street and lane have a pavement this wide along the houses. */
const KERB = 1.5;

/** What one walks on. 0 is no floor at all. */
export const GROUND = { none: 0, sales: 1, storage: 2, pavement: 3, road: 4 } as const;

/** An opening with a door that two people cannot always share. */
export interface Door {
  id: string;
  /** Middle of the opening. */
  x: number;
  z: number;
  /** True if one walks through it along z. */
  alongZ: boolean;
  width: number;
  /** Half the thickness of the wall. */
  depth: number;
  /** +1 or −1: the direction, along z or x, that leads out: to the street, or away from the first room it joins. */
  out: 1 | -1;
}

export interface WalkGrid {
  /** The same for two floors that are the same. */
  key: string;
  /** Metres to the nearest solid thing for every point, 0 to FAR. */
  clear: Float32Array;
  ground: Uint8Array;
  /** Everything one cannot walk through. */
  solids: Rect[];
  /** For each square metre the solid things within reach of roomAt(). */
  near: Rect[][];
  doors: Door[];
}

export function columnOf(x: number): number {
  return Math.round((x - TOWN.x[0]) / STEP);
}

export function rowOf(z: number): number {
  return Math.round((z - TOWN.z[0]) / STEP);
}

export function pointOf(node: number): Point {
  return { x: TOWN.x[0] + (node % COLUMNS) * STEP, z: TOWN.z[0] + Math.floor(node / COLUMNS) * STEP };
}

/** The grid point nearest to a place, or −1 outside the town. */
export function nodeAt(x: number, z: number): number {
  const i = columnOf(x);
  const j = rowOf(z);
  return i >= 0 && i < COLUMNS && j >= 0 && j < ROWS ? j * COLUMNS + i : -1;
}

/** Metres from a point to a rectangle; negative inside. */
export function distanceTo({ x, z }: Rect, px: number, pz: number): number {
  const dx = Math.max(x[0] - px, px - x[1]);
  const dz = Math.max(z[0] - pz, pz - z[1]);
  if (dx <= 0 && dz <= 0) return Math.max(dx, dz);
  if (dx <= 0) return dz;
  if (dz <= 0) return dx;
  return Math.sqrt(dx * dx + dz * dz);
}

export function buildGrid(state: WorldState, derived: Derived): WalkGrid {
  const { shop } = state;
  const owned = (id: string) => id in shop.rooms;
  const outside: Record<string, true> = { street: true, side_street: true, lane: true };
  const leads = ({ joins, kind }: Opening) => kind !== 'window' && joins.every((side) => owned(side) || side in outside);

  const solids: Rect[] = derived.walls.filter(({ y }) => y[0] === 0).map(({ x, z }) => ({ x, z }));
  for (const room of rooms.all) if (room.use !== 'outside' && !owned(room.id)) solids.push({ x: room.x, z: room.z });
  const doors: Door[] = [];
  const open: { area: Rect; ground: number }[] = [];
  for (const wall of walls.all) {
    for (const opening of wall.openings) {
      if (opening.kind === 'window' || !isThere(opening, owned)) continue;
      const area = openingArea(wall, opening);
      if (!leads(opening)) {
        solids.push(area);
        continue;
      }
      const isStore = opening.joins.some((side) => shop.rooms[side as RoomId]?.use === 'storage');
      open.push({ area, ground: isStore ? GROUND.storage : GROUND.sales });
      if (opening.kind === 'door' && opening.to - opening.from < 2) doors.push(doorOf(opening, area, runsAlongX(wall)));
    }
  }
  const own = Object.keys(shop.rooms) as RoomId[];
  for (const piece of Object.values(shop.furniture)) {
    const spec = furniture.get(piece.kind);
    if (spec.stands !== 'ceiling' && spec.stands !== 'hung') solids.push(footprint(spec, piece));
  }
  for (const door of doors) solids.push(...leafOf(door, solids));
  const text = `${solids.map(({ x, z }) => `${x},${z}`).join(' ')} ${own.map((id) => `${id}:${shop.rooms[id]?.use}`).join(' ')}`;
  solids.push(...neighbours());

  const ground = new Uint8Array(POINTS);
  pave(ground, { x: TOWN.x, z: [street.pavement[0], TOWN.z[1]] }, GROUND.road);
  pave(ground, { x: TOWN.x, z: street.pavement }, GROUND.pavement);
  pave(ground, { x: TOWN.x, z: street.farPavement }, GROUND.pavement);
  const [corner, opposite] = street.sideStreet;
  pave(ground, { x: [corner, opposite], z: [TOWN.z[0], street.pavement[0]] }, GROUND.road);
  pave(ground, { x: [corner, corner + KERB], z: [TOWN.z[0], street.pavement[0]] }, GROUND.pavement);
  pave(ground, { x: [-0.5, corner], z: [TOWN.z[0], -20] }, GROUND.pavement);
  for (const { area, ground: kind } of open) pave(ground, area, kind);
  for (const id of own) {
    const room = rooms.get(id);
    if (room.use !== 'outside') pave(ground, room, shop.rooms[id]?.use === 'storage' ? GROUND.storage : GROUND.sales);
  }

  const clear = new Float32Array(POINTS).fill(FAR);
  for (const solid of solids) stamp(clear, solid);
  for (let node = 0; node < POINTS; node++) if (ground[node] === GROUND.none) clear[node] = 0;
  const near = tiles(solids);
  closeGaps(clear, near);
  return { key: hashText(text).map((part) => part.toString(36)).join(''), clear, ground, solids, near, doors };
}

function doorOf({ id, joins }: Opening, area: Rect, alongX: boolean): Door {
  const [x, z] = [(area.x[0] + area.x[1]) / 2, (area.z[0] + area.z[1]) / 2];
  const [along, across] = alongX ? [area.x, area.z] : [area.z, area.x];
  const room = rooms.get(joins[0]);
  const inner = alongX ? room.z : room.x;
  const out = (inner[0] + inner[1]) / 2 < (alongX ? z : x) ? 1 : -1;
  return {
    id, x, z, alongZ: alongX, width: along[1] - along[0], depth: (across[1] - across[0]) / 2, out,
  };
}

/**
 * The open leaf stands in the first room the door joins, at the lower end of the opening: people walk round it. It is
 * left out where there is no room to do that.
 */
function leafOf({ x, z, alongZ, width, depth, out }: Door, solids: Rect[]): Rect[] {
  const [near, far] = [-out * depth, -out * (depth + width)];
  const across: [number, number] = [Math.min(near, far), Math.max(near, far)];
  const hinge: [number, number] = [-width / 2 - 0.03, -width / 2 + 0.03];
  const beyond = far - out * 0.5;
  const [px, pz] = alongZ ? [x - width / 2, z + beyond] : [x + beyond, z - width / 2];
  if (solids.some((solid) => distanceTo(solid, px, pz) < 0.5)) return [];
  const [along, side] = alongZ ? [hinge, across] : [across, hinge];
  return [{ x: [x + along[0], x + along[1]], z: [z + side[0], z + side[1]] }];
}

/** The houses of other people and the edge of the town. */
function neighbours(): Rect[] {
  const [west, east] = TOWN.x;
  const [north, south] = TOWN.z;
  const [corner, opposite] = street.sideStreet;
  const front = street.pavement[0];
  return [
    { x: [west - 1, -0.5], z: [north, front] },
    { x: [opposite, east + 1], z: [north, front] },
    { x: [8, 15], z: [-22, -21.5] },
    { x: [15, corner], z: [-22, -17.5] },
    { x: [west, east], z: [south, south + 1] },
    { x: [west, east], z: [north - 1, north] },
  ];
}

function pave(ground: Uint8Array, { x, z }: Rect, kind: number): void {
  const [i0, i1] = [Math.max(0, Math.ceil((x[0] - TOWN.x[0]) / STEP)), Math.min(COLUMNS - 1, Math.floor((x[1] - TOWN.x[0]) / STEP))];
  const [j0, j1] = [Math.max(0, Math.ceil((z[0] - TOWN.z[0]) / STEP)), Math.min(ROWS - 1, Math.floor((z[1] - TOWN.z[0]) / STEP))];
  for (let j = j0; j <= j1; j++) ground.fill(kind, j * COLUMNS + i0, j * COLUMNS + i1 + 1);
}

function stamp(clear: Float32Array, solid: Rect): void {
  const { x, z } = solid;
  const [i0, i1] = [Math.max(0, Math.ceil((x[0] - FAR - TOWN.x[0]) / STEP)), Math.min(COLUMNS - 1, Math.floor((x[1] + FAR - TOWN.x[0]) / STEP))];
  const [j0, j1] = [Math.max(0, Math.ceil((z[0] - FAR - TOWN.z[0]) / STEP)), Math.min(ROWS - 1, Math.floor((z[1] + FAR - TOWN.z[0]) / STEP))];
  for (let j = j0; j <= j1; j++) {
    const pz = TOWN.z[0] + j * STEP;
    const dz = Math.max(z[0] - pz, pz - z[1], 0);
    for (let i = i0; i <= i1; i++) {
      const node = j * COLUMNS + i;
      const known = clear[node] as number;
      if (known <= dz) continue;
      const px = TOWN.x[0] + i * STEP;
      const dx = Math.max(x[0] - px, px - x[1], 0);
      const distance = dx === 0 ? dz : dz === 0 ? dx : Math.sqrt(dx * dx + dz * dz);
      if (distance < known) clear[node] = distance;
    }
  }
}

/** Half a metre between two pieces of furniture, or beside a wall, is no way for anybody. */
function closeGaps(clear: Float32Array, near: Rect[][]): void {
  const reach = STEP + 0.01;
  for (let node = 0; node < POINTS; node++) {
    const room = clear[node] as number;
    if (room < STEP - 0.01 || room > reach) continue;
    const { x, z } = pointOf(node);
    const isBetween = (dx: number, dz: number) => isSolid(near, x + dx, z + dz) && isSolid(near, x - dx, z - dz);
    if (isBetween(reach, 0) || isBetween(0, reach)) clear[node] = STEP / 2;
  }
}

const TILE_COLUMNS = Math.ceil(TOWN.x[1] - TOWN.x[0]);
const TILE_ROWS = Math.ceil(TOWN.z[1] - TOWN.z[0]);

/** The square metre a place lies in, or −1. */
export function tileAt(x: number, z: number): number {
  const i = Math.floor(x - TOWN.x[0]);
  const j = Math.floor(z - TOWN.z[0]);
  return i >= 0 && i < TILE_COLUMNS && j >= 0 && j < TILE_ROWS ? j * TILE_COLUMNS + i : -1;
}

function tiles(solids: Rect[]): Rect[][] {
  const near: Rect[][] = Array.from({ length: TILE_COLUMNS * TILE_ROWS }, () => []);
  for (const solid of solids) forTiles(solid, NEAR, (tile) => near[tile]?.push(solid));
  return near;
}

/** Every square metre within `reach` of a rectangle. */
export function forTiles({ x, z }: Rect, reach: number, visit: (tile: number) => void): void {
  const [i0, i1] = [Math.max(0, Math.floor(x[0] - reach - TOWN.x[0])), Math.min(TILE_COLUMNS - 1, Math.floor(x[1] + reach - TOWN.x[0]))];
  const [j0, j1] = [Math.max(0, Math.floor(z[0] - reach - TOWN.z[0])), Math.min(TILE_ROWS - 1, Math.floor(z[1] + reach - TOWN.z[0]))];
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) visit(j * TILE_COLUMNS + i);
}

/** True inside a wall, a piece of furniture or somebody else's house. */
export function isSolid(near: Rect[][], x: number, z: number): boolean {
  const solids = near[tileAt(x, z)];
  if (!solids) return true;
  for (let i = 0; i < solids.length; i++) if (isInside(solids[i] as Rect, { x, z })) return true;
  return false;
}
