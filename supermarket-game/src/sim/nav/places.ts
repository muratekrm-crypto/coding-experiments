/** Where exactly one stands to look at a shelf, to pay, to wait at a door, to leave. */
import { furniture, street, walls } from '../../data/index';
import type { LaneId } from '../../data/types';
import { toLocal, toTurn, toWorld, type Placed, type Point, type Turn } from '../../shared/grid';
import { forward, headingOfTurn, headingTo, mixHeading } from '../../shared/heading';
import { findSlot, frontOf } from '../state/shop';
import type { Exit, Goal, Post } from '../state/walking';
import type { WorldState } from '../types';
import { isWide, needOf, roomAt, waysFor, type Floor, type Walker } from './floor';
import type { Door } from './grid';
import { freeTowards } from './route';
import { stepOn } from './search';

export interface Place {
  post: Post;
  /** The place itself is taken; this one is close by. */
  second: boolean;
}

/** Whether somebody else stands there or is about to. */
export type Taken = (x: number, z: number) => boolean;

/** Metres between the edge of a shelf and the middle of whoever looks at it, where there is room. */
const VIEWING = 0.45;
/** To the side of a slot from which it can still be reached, best first. */
const BESIDE = [0, 0.3, 0.6, 0.85];
/** Metres between shelves below which somebody who stands there is in the way of two who meet, and what that costs. */
const PASSAGE = 1.3;
const IN_THE_WAY = 0.5;
/** Metres before such a passage that belong to it for those who only wait. */
const MOUTH = 0.9;
/** What it costs to wait there for a place. */
const WAITS_IN_THE_WAY = 4;
/** To the side of a slot where one waits for a place, and metres behind those who have one. */
const WAITING = [1.2, 1.5, 1.8, 2.4, 3];
const BEHIND = 0.65;

/** The ends of the street as places to walk to, all of them round a corner: nobody in the street sees who appears there. */
const EXITS: Record<Exit, Point> = {
  left: endOf('left'),
  right: endOf('right'),
  far_left: endOf('far_left'),
  far_right: endOf('far_right'),
  // Down the side street and along the lane behind our block, to where the loading bay stands back behind the cold store.
  side: { x: walls.get('lane').x[1] - 0.9, z: walls.get('lane').z[0] - 0.9 },
};

/** Round the corner at the end of a lane, under the roof. */
function endOf(lane: LaneId): Point {
  const { x, z } = street.lanes[lane].way;
  return { x: x[1] - 1, z: (z[0] + z[1]) / 2 };
}

/** Where somebody should come out who comes from there. */
export function exitPoint(exit: Exit): Point {
  return { ...EXITS[exit] };
}

/** Why there is no place: it does not exist, no way leads there for this walker, or others stand everywhere. */
export type NoPlace = 'gone' | 'unreachable' | 'taken';

/** `at` is where it stands now. */
export function findPlace(state: WorldState, floor: Floor, walker: Walker, at: Point, goal: Goal, taken: Taken): Place | NoPlace {
  const ways = waysFor(floor, walker);
  const start = stepOn(ways, at);
  const part = start < 0 ? -1 : (ways.part[start] as number);
  const canGetTo = (place: Point) => {
    const node = stepOn(ways, place, 0.4);
    return node >= 0 && (part < 0 || ways.part[node] === part);
  };
  const exact = (post: Post | null): Place | NoPlace => {
    if (!post) return 'gone';
    const free = settle(floor, walker.radius, post);
    return free && canGetTo(free) ? { post: { ...free, heading: post.heading }, second: false } : 'unreachable';
  };

  switch (goal.to) {
    case 'point':
      return exact({ x: goal.x, z: goal.z, heading: goal.heading ?? null });
    case 'slot': {
      const edge = slotEdge(state, goal.slot);
      return edge ? besideEdge(floor, walker, at, edge, BESIDE, taken, canGetTo) : 'gone';
    }
    case 'side': {
      const edge = sideEdge(state, goal.piece, goal.side);
      const along = [0, 0.3, 0.6, 0.9, 1.2].filter((offset) => offset <= (edge?.half ?? 0));
      return edge ? besideEdge(floor, walker, at, edge, along, taken, canGetTo) : 'gone';
    }
    case 'stand':
      return exact(pointOfPiece(state, goal.piece, goal.point));
    case 'door': {
      const door = floor.grid.doors.find(({ id }) => id === goal.door);
      if (!door) return 'gone';
      const way = goal.side === 'out' ? door.out : -door.out;
      return exact({ ...besideDoor(door, way, door.depth + 1.1), heading: null });
    }
    case 'away': {
      const exits = goal.way ? [goal.way] : (Object.keys(EXITS) as Exit[]).filter((exit) => !exit.startsWith('far') || at.z > 6);
      const near = exits.map((exit) => EXITS[exit]).toSorted((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z));
      for (const { x, z } of near) {
        const place = exact({ x, z, heading: null });
        if (typeof place === 'object') return place;
      }
      return 'unreachable';
    }
    case 'body': {
      const other = goal.body === 0 ? state.player : state.bodies[goal.body];
      if (!other) return 'gone';
      const reach = walker.radius + ('radius' in other ? other.radius : 0.28) + 0.3;
      const heading = headingTo(other, at);
      let isCrowded = false;
      for (const turn of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, Math.PI]) {
        const step = forward(heading + turn);
        const place = { x: other.x + step.x * reach, z: other.z + step.z * reach };
        if (roomAt(floor, place.x, place.z) < needOf(walker.radius) || !canGetTo(place)) continue;
        if (!taken(place.x, place.z)) return { post: { ...place, heading: headingTo(place, other) }, second: false };
        isCrowded = true;
      }
      return isCrowded ? 'taken' : 'unreachable';
    }
    case 'queue':
      return 'gone';
  }
}

export function pointOfPiece(state: WorldState, number: number, name: string): Post | null {
  const piece = state.shop.furniture[number];
  const point = piece && furniture.get(piece.kind).points?.[name];
  return piece && point ? { ...toWorld(point, piece), heading: headingOfTurn(toTurn(piece.rot + point.rot)) } : null;
}

/** A place on the right-hand side for those who walk through the door in the direction `way`. */
export function besideDoor(door: Door, way: number, far: number): Point {
  const lane = Math.min(0.28, door.width / 4);
  return door.alongZ ? { x: door.x - way * lane, z: door.z + way * far } : { x: door.x + way * far, z: door.z + way * lane };
}

/** Along an edge people stand at, as close to `edge` as there is a free place. */
function besideEdge(
  floor: Floor, walker: Walker, at: Point, edge: Edge, offsets: number[], taken: Taken, canGetTo: (place: Point) => boolean,
): Place | NoPlace {
  const out = forward(headingOfTurn(edge.rot));
  const along = { x: out.z, z: -out.x };
  const need = needOf(walker.radius);
  // In a narrow aisle people stand closer to the shelf, and leave the rest to others.
  const depth = freeTowards(floor, { x: edge.x + out.x * 0.12, z: edge.z + out.z * 0.12 }, out, 1) + 0.12;
  const far = isWide(walker.radius) ? walker.radius : Math.min(VIEWING, Math.max(0.29, depth * 0.24));
  const facing = headingOfTurn(edge.rot) + Math.PI;
  let isCrowded = false;
  let cheapest = Infinity;
  const search = (list: number[], away: number, second: boolean): Place | null => {
    let best: Point | null = null;
    let least = Infinity;
    for (const offset of list.flatMap((far_) => (far_ === 0 ? [0] : [far_, -far_]))) {
      const spot = { x: edge.x + out.x * away + along.x * offset, z: edge.z + out.z * away + along.z * offset };
      if (roomAt(floor, spot.x, spot.z) < need - 0.01 || !canGetTo(spot)) continue;
      // Rather at the end of a narrow aisle than in it.
      if (taken(spot.x, spot.z)) {
        isCrowded = true;
        continue;
      }
      const isInTheWay = freeTowards(floor, spot, out, 1) + away < PASSAGE || (second && isBeforePassage(floor, spot));
      const price = Math.abs(offset) + 0.12 * Math.hypot(spot.x - at.x, spot.z - at.z) + (isInTheWay ? (second ? WAITS_IN_THE_WAY : IN_THE_WAY) : 0);
      if (price < least) [best, least] = [spot, price];
    }
    cheapest = least;
    return best && { post: { ...best, heading: mixHeading(facing, headingTo(best, edge), 0.6) }, second };
  };
  const found = search(offsets, far, false);
  if (found) return found;
  // Nobody waits for a place that is not there.
  if (!isCrowded) return 'unreachable';
  // Behind the others only where people can still walk past.
  const second = far + BEHIND + walker.radius;
  const beside = search(WAITING, far, true);
  if ((beside && cheapest < WAITS_IN_THE_WAY) || depth <= second + walker.radius + 0.75) return beside ?? 'taken';
  return search([0, 0.6, 1.2], second, true) ?? beside ?? 'taken';
}

/** Whoever comes out of a narrow passage would run into somebody here. */
function isBeforePassage(floor: Floor, { x, z }: Point): boolean {
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    if (freeTowards(floor, { x, z }, { x: dx, z: dz }, 1, MOUTH + 0.1) < MOUTH) continue;
    const ahead = { x: x + dx * MOUTH, z: z + dz * MOUTH };
    const across = { x: dz, z: dx };
    if (freeTowards(floor, ahead, across, 1) + freeTowards(floor, ahead, across, -1) < PASSAGE) return true;
  }
  return false;
}

/** True if somebody at this post still stands at the goal, now that the furniture may have moved. */
export function isAtGoal(state: WorldState, floor: Floor, walker: Walker, goal: Goal, post: Post): boolean {
  if (roomAt(floor, post.x, post.z) < needOf(walker.radius) - 0.04) return false;
  if (goal.to === 'stand') {
    const point = pointOfPiece(state, goal.piece, goal.point);
    return point !== null && Math.hypot(point.x - post.x, point.z - post.z) < 0.4;
  }
  const edge = goal.to === 'slot' ? slotEdge(state, goal.slot) : goal.to === 'side' ? sideEdge(state, goal.piece, goal.side) : null;
  if (!edge) return goal.to !== 'slot' && goal.to !== 'side';
  const { x, z } = toLocal(post, edge);
  return z > 0.15 && z < 0.9 && Math.abs(x) < edge.half + 0.9;
}

interface Edge extends Placed {
  /** Half the width along which one can stand; 0 for a slot. */
  half: number;
}

function slotEdge(state: WorldState, slot: string): Edge | null {
  const found = findSlot(state.shop, slot);
  if (!found) return null;
  const { x, z, rot } = frontOf(found.piece, found.level, found.index);
  return { x, z, rot, half: 0 };
}

function sideEdge(state: WorldState, number: number, wanted?: Turn): Edge | null {
  const piece = state.shop.furniture[number];
  if (!piece) return null;
  const spec = furniture.get(piece.kind);
  const side = wanted ?? spec.access[0];
  if (side === undefined) return null;
  const [wide, deep] = side % 2 === 0 ? [spec.w, spec.d] : [spec.d, spec.w];
  const rot = toTurn(piece.rot + side);
  return { ...toWorld({ x: 0, z: deep / 2 }, { x: piece.x, z: piece.z, rot }), rot, half: wide / 2 };
}

/** Moves a place off walls and furniture that are too close to it, or gives null if there is no room near it. */
export function settle(floor: Floor, radius: number, { x, z }: Point): Point | null {
  const need = needOf(radius) - 0.01;
  if (roomAt(floor, x, z) >= need) return { x, z };
  let best: Point | null = null;
  let nearest = 0.8;
  for (let i = -6; i <= 6; i++) {
    for (let j = -6; j <= 6; j++) {
      const place = { x: x + i * 0.125, z: z + j * 0.125 };
      const distance = Math.hypot(i, j) * 0.125;
      if (distance < nearest && roomAt(floor, place.x, place.z) >= need) [best, nearest] = [place, distance];
    }
  }
  return best;
}
