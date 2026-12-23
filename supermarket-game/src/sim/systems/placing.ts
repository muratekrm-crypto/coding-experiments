/** May a piece of furniture stand here? Asked by the commands, and by the ghost in build mode before one clicks. */
import { furniture, rooms, walls } from '../../data/index';
import { doorZone, type Block } from '../../data/plot';
import type { FurnitureKind } from '../../data/types';
import { boxesOverlap, boxOf, boxTouchesCircle, type Box } from '../../shared/boxes';
import { contains, footprint, isOnGrid, overlaps, rotate, type Placed, type Point, type Rect } from '../../shared/grid';
import { insideOf, type Carton, type CartonPlace, type Piece } from '../state/shop';
import type { Derived, ReasonCode, WorldState } from '../types';
import { isAllInReach, type Standing } from './ways';

declare module '../types' {
  interface ReasonMap {
    /** Not completely inside one of our rooms, or on the pavement where we have a permit. */
    outside: true;
    /** Its edges do not lie on the half-metre grid. */
    off_grid: true;
    /** It needs a solid wall behind its whole back. */
    needs_wall: true;
    /** It hangs, and there is only the sky. */
    needs_ceiling: true;
    /** The floor in front of a door stays free. */
    blocks_door: true;
    /** Another piece of furniture is there. */
    furniture_in_the_way: true;
    /** A carton stands there. */
    carton_in_the_way: true;
    /** Somebody stands there, the player perhaps. */
    somebody_there: true;
    /** Something, or somebody, could no longer be reached from the door. */
    blocks_way: true;
  }
}

/** How much room the player needs. */
const PLAYER_RADIUS = 0.28;

export interface Wish extends Placed {
  kind: FurnitureKind;
  /** The piece that moves there, if it stands in the shop already. */
  piece?: number;
}

const doorZones: Rect[] = walls.all.flatMap((wall) =>
  wall.openings.filter(({ kind }) => kind === 'door').map((door) => doorZone(wall, door)),
);

export function isInDoorway(area: Rect): boolean {
  return doorZones.some((zone) => overlaps(zone, area));
}

export function isBoxInDoorway(box: Box): boolean {
  return doorZones.some((zone) => boxesOverlap(boxOf(zone), box));
}

/** null if it may stand there. */
export function whyNotHere(state: WorldState, derived: Derived, wish: Wish): ReasonCode | null {
  const { shop } = state;
  const spec = furniture.get(wish.kind);
  const area = footprint(spec, wish);
  if (!isOnGrid(area)) return 'off_grid';
  const room = rooms.all.find(({ id }) => id in shop.rooms && contains(rooms.get(id), area));
  if (!room) return 'outside';
  const others = Object.values(shop.furniture).filter(({ id }) => id !== wish.piece);

  if (spec.stands === 'ceiling') {
    if (room.roof === 'sky') return 'needs_ceiling';
    return others.some((other) => furniture.get(other.kind).stands === 'ceiling' && overlaps(areaOf(other), area)) ? 'furniture_in_the_way' : null;
  }
  if (leans(wish) && !hasWallBehind(derived.walls, area, wish, topOf(wish))) return 'needs_wall';
  if (others.some((other) => isAboveAnother(wish, other) && overlaps(areaOf(other), area))) return 'furniture_in_the_way';
  if (spec.stands === 'hung') return null;
  if (isInDoorway(area)) return 'blocks_door';
  const standing = others.filter((other) => !hangs(other));
  if (standing.some((other) => overlaps(areaOf(other), area))) return 'furniture_in_the_way';
  const box = boxOf(area);
  if (Object.values(shop.cartons).some((carton) => isLying(carton) && boxesOverlap(boxOfCarton(carton), box))) return 'carton_in_the_way';
  if (isSomebodyIn(state, box)) return 'somebody_there';
  return isAllInReach(derived.freeFloor, [...standing, wish], peopleOf(state)) ? null : 'blocks_way';
}

/** The same question for the whole shop as it stands, after a wall has gone or come. */
export function isShopSound(state: WorldState, derived: Derived): boolean {
  const pieces = Object.values(state.shop.furniture);
  const standing = pieces.filter((piece) => !hangs(piece));
  return (
    pieces.filter(leans).every((piece) => hasWallBehind(derived.walls, areaOf(piece), piece, topOf(piece))) &&
    isAllInReach(derived.freeFloor, standing, peopleOf(state))
  );
}

type OfKind = Pick<Piece, 'kind'>;

/** From the ceiling or on a wall: the floor below is free. */
export function hangs({ kind }: OfKind): boolean {
  const { stands } = furniture.get(kind);
  return stands === 'ceiling' || stands === 'hung';
}

/** Needs a wall behind it. */
function leans({ kind }: OfKind): boolean {
  const { stands } = furniture.get(kind);
  return stands === 'wall' || stands === 'hung';
}

function topOf({ kind }: OfKind): number {
  const { bottom = 0, h } = furniture.get(kind);
  return bottom + h;
}

/** One of the two is hung on a wall, and they would touch if they were in the same place. Lamps hang further out. */
function isAboveAnother(one: OfKind, other: OfKind): boolean {
  const [a, b] = [furniture.get(one.kind), furniture.get(other.kind)];
  if ((a.stands !== 'hung' && b.stands !== 'hung') || a.stands === 'ceiling' || b.stands === 'ceiling') return false;
  return (a.bottom ?? 0) < topOf(other) && (b.bottom ?? 0) < topOf(one);
}

export function areaOf(piece: Standing): Rect {
  return footprint(furniture.get(piece.kind), piece);
}

/** A carton on a floor or on the pavement, or on others that stand there. */
export type LyingCarton = Carton & { at: Extract<CartonPlace, { heading: number }> };

export function isLying(carton: Carton): carton is LyingCarton {
  return carton.at.where === 'floor' || carton.at.where === 'pavement';
}

/** The floor it covers. */
export function boxOfCarton(carton: LyingCarton): Box {
  const { w, d } = insideOf(carton);
  const { x, z, heading } = carton.at;
  return { x, z, w, d, heading };
}

export function isSomebodyIn({ bodies, player }: Pick<WorldState, 'bodies' | 'player'>, box: Box): boolean {
  return (
    Object.values(bodies).some((body) => boxTouchesCircle(box, body, body.radius)) ||
    // A script that plays without walking stands nowhere.
    (!player.bot && boxTouchesCircle(box, player, PLAYER_RADIUS))
  );
}

function peopleOf({ bodies, player }: Pick<WorldState, 'bodies' | 'player'>): Point[] {
  return player.bot ? Object.values(bodies) : [...Object.values(bodies), player];
}

/** Solid wall, as high as the piece, along its whole back. A window or a passage is none. */
function hasWallBehind(blocks: readonly Block[], area: Rect, { rot }: Placed, height: number): boolean {
  const back = rotate({ x: 0, z: -1 }, rot);
  const thin = 0.1;
  const behind: Rect = {
    x: back.x === 0 ? area.x : back.x < 0 ? [area.x[0] - thin, area.x[0]] : [area.x[1], area.x[1] + thin],
    z: back.z === 0 ? area.z : back.z < 0 ? [area.z[0] - thin, area.z[0]] : [area.z[1], area.z[1] + thin],
  };
  const along = back.x === 0 ? 'x' : 'z';
  const covered = blocks
    .filter((block) => block.y[0] === 0 && block.y[1] >= height && overlaps(block, behind))
    .reduce((sum, block) => sum + Math.min(block[along][1], behind[along][1]) - Math.max(block[along][0], behind[along][0]), 0);
  return covered >= behind[along][1] - behind[along][0] - 1e-6;
}
