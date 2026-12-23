/** The shelves of the shop as people walk up to them: where one stands to look along each side, and how far that is. */
import { furniture } from '../../data/index';
import { toTurn, toWorld, type Point } from '../../shared/grid';
import { forward, headingOfTurn, headingTo } from '../../shared/heading';
import { heightsNow, isInSight, type World } from '../look/heights';
import { shelvesOf, type Shelf } from '../look/shelves';
import { keep, layFloor, needOf, roomAt, waysFor, type Floor, type Ways } from '../nav/floor';
import { COLUMNS, GROUND, POINTS, STEP, nodeAt, pointOf } from '../nav/grid';
import { METRE, findNearest, stepOn } from '../nav/search';
import type { Body } from '../state/people';
import { isStreetDoor } from './doors';

type Stand = Point & { heading: number };

/** One side of a piece of furniture with shelves, and the place from which one looks along it. */
export interface Side {
  /** Number of the piece × 4 + side. */
  id: number;
  /** Position in the list of all of them. */
  n: number;
  shelves: readonly Shelf[];
  /** The middle of its front edge, and the way it faces. */
  x: number;
  z: number;
  out: Point;
  /** Height of the goods on its topmost board. */
  top: number;
  stand: Stand;
}

/** Metres one likes to step back to see a whole shelf. In a narrow aisle it is less. */
const STEP_BACK = [0.95, 0.8, 0.65, 0.5];
/** Shelves whose middle is no further to the side than this are looked over in one go. */
const BESIDE = 1.3;

/** The floor without cartons: they come and go, and hardly change how far it is. */
function bareFloor({ state, derived }: World): Floor {
  const { walkGrid } = derived;
  return keep(walkGrid, 'bare floor', () => layFloor({ ...state, shop: { ...state.shop, cartons: {} } }, derived));
}

/** Whether nothing stands between two places. */
function isOpen(floor: Floor, from: Point, to: Point): boolean {
  const parts = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.1);
  for (let i = 1; i <= parts; i++) if (roomAt(floor, from.x + ((to.x - from.x) * i) / parts, from.z + ((to.z - from.z) * i) / parts) <= 0) return false;
  return true;
}

/** All sides of shelves on the sales floor. */
export function sidesOf(world: World): readonly Side[] {
  const { state, derived } = world;
  return keep(derived.walkGrid, 'sides', () => {
    const floor = bareFloor(world);
    const sides: Side[] = [];
    for (const [id, shelves] of shelvesOf(world).sides) {
      const piece = state.shop.furniture[id >> 2];
      if (!piece) continue;
      const spec = furniture.get(piece.kind);
      const side = toTurn(id & 3);
      const rot = toTurn(piece.rot + side);
      const edge = toWorld({ x: 0, z: (side % 2 === 0 ? spec.d : spec.w) / 2 }, { x: piece.x, z: piece.z, rot });
      const out = forward(headingOfTurn(rot));
      const place = (metres: number) => ({ x: edge.x + out.x * metres, z: edge.z + out.z * metres });
      const metres = STEP_BACK.find((far) => roomAt(floor, place(far).x, place(far).z) > needOf(0.28) + 0.04 && isOpen(floor, place(0.05), place(far))) ?? 0.45;
      const stand = { ...place(metres), heading: headingOfTurn(rot) + Math.PI };
      if (derived.walkGrid.ground[nodeAt(stand.x, stand.z)] !== GROUND.sales) continue;
      sides.push({ id, n: sides.length, shelves, x: edge.x, z: edge.z, out, stand, top: Math.max(...shelves.map(({ y }) => y)) });
    }
    return sides;
  });
}

export function sideById(world: World, id: number): Side | undefined {
  return keep(world.derived.walkGrid, 'sides by number', () => new Map(sidesOf(world).map((side) => [side.id, side]))).get(id);
}

const nothing: ReadonlySet<number> = new Set();

/** The sides that somebody looks along who stands in front of this one: itself, and what goes on beside it. */
export function sidesBeside(world: World, id: number): ReadonlySet<number> {
  const known = keep(world.derived.walkGrid, 'sides beside', () => new Map<number, ReadonlySet<number>>());
  let beside = known.get(id);
  if (!beside) {
    const side = sideById(world, id);
    if (!side) return nothing;
    const { out } = side;
    const isBeside = (other: Side) => {
      if (other.out.x !== out.x || other.out.z !== out.z) return false;
      const [dx, dz] = [other.x - side.x, other.z - side.z];
      return Math.abs(dx * out.x + dz * out.z) < 0.3 && Math.abs(dx * out.z - dz * out.x) < BESIDE;
    };
    beside = new Set(sidesOf(world).filter(isBeside).map((other) => other.id));
    known.set(id, beside);
  }
  return beside;
}

/* ------------------------------------------------------------------ who fits where */

/** Those who need no more room than an adult go the same ways, and so do all who push a pram. */
const WIDTHS = [0.28, 0.5];
const ON_FOOT = 0;

function widthOf({ radius }: Body): number {
  const width = WIDTHS.findIndex((widest) => radius <= widest + 0.05);
  return width < 0 ? WIDTHS.length - 1 : width;
}

/** Metres behind a door to the street. Whoever comes in there may see a shelf in the next room, and none in this one. */
const BEHIND_DOOR = 1;

/** Places from which the way to every shelf is known: first those before the sides, in the same order, then those behind the doors. */
function startsOf(world: World): readonly Point[] {
  const { walkGrid } = world.derived;
  return keep(walkGrid, 'starts', () => {
    const inside = walkGrid.doors
      .filter(({ id }) => isStreetDoor(id))
      .map(({ x, z, alongZ, out }) => (alongZ ? { x, z: z - out * BEHIND_DOOR } : { x: x - out * BEHIND_DOOR, z }))
      .filter((at) => walkGrid.ground[nodeAt(at.x, at.z)] === GROUND.sales);
    return [...sidesOf(world).map(({ stand }): Point => stand), ...inside];
  });
}

/** The floor for people of one width, and the point of it that is next to each of the starts, or −1 if they do not get in front of it. */
interface Reach {
  ways: Ways;
  nodes: readonly number[];
}

function reachOf(world: World, width: number): Reach {
  const floor = bareFloor(world);
  return keep(floor, `reach ${width}`, () => {
    const ways = waysFor(floor, { radius: WIDTHS[width] as number, role: 'shopper' });
    const sides = sidesOf(world);
    const nodes = startsOf(world).map((start, n) => {
      const [node, side] = [stepOn(ways, start), sides[n]];
      return node < 0 || !side || isOpen(floor, { x: side.x + side.out.x * 0.05, z: side.z + side.out.z * 0.05 }, pointOf(node)) ? node : -1;
    });
    return { ways, nodes };
  });
}

/** The number of the part of the floor that somebody is on; 0 if they are squeezed in where they do not fit. */
const partUnder = ({ ways }: Reach, body: Point) => ways.part[stepOn(ways, body)] ?? 0;

/** Whether there is a way to this side that is wide enough for this person. */
export function getsTo(world: World, body: Body, { n }: Side): boolean {
  const reach = reachOf(world, widthOf(body));
  const part = partUnder(reach, body);
  return part === 0 || reach.ways.part[reach.nodes[n] as number] === part;
}

/** Whether people get there from the street: those on foot, or `onWheels` those with a pram. */
export function isWithinReach(world: World, { n }: Side, onWheels = false): boolean {
  const { ways, nodes } = reachOf(world, onWheels ? WIDTHS.length - 1 : ON_FOOT);
  const inside = nodes.slice(sidesOf(world).length);
  const node = nodes[n] as number;
  return inside.length === 0 || (node >= 0 && inside.some((start) => ways.part[start] === ways.part[node]));
}

/** Metres that somebody goes back at most from a shelf to a place that is wide enough. */
const LONGEST_AISLE = 15;

/** Where somebody has to stop for whom the way to a side is too narrow: as near to it as they get. Null if nobody gets there. */
export function mouthOf(world: World, body: Body, side: Side): Stand | null {
  const width = widthOf(body);
  const reach = reachOf(world, width);
  const part = partUnder(reach, body);
  if (part === 0) return null;
  const mouths = keep(bareFloor(world), `mouths ${width} ${part}`, () => new Map<number, Stand | null>());
  let mouth = mouths.get(side.id);
  if (mouth === undefined) {
    const { ground } = world.derived.walkGrid;
    const onFoot = reachOf(world, ON_FOOT);
    const start = onFoot.nodes[side.n] as number;
    const back = start < 0 ? null : findNearest(onFoot.ways, start, LONGEST_AISLE * METRE, (node) => reach.ways.part[node] === part && ground[node] === GROUND.sales);
    const at = back && pointOf(back.nodes.at(-1) as number);
    mouth = at && { ...at, heading: headingTo(at, side) };
    mouths.set(side.id, mouth);
  }
  return mouth;
}

/** All sides for which this person has to stop at the same place as for this one. */
export function sidesBehind(world: World, body: Body, side: Side): number[] {
  const mouth = mouthOf(world, body, side);
  if (!mouth) return [];
  return sidesOf(world).flatMap((other) => {
    const place = getsTo(world, body, other) ? null : mouthOf(world, body, other);
    return place && Math.hypot(place.x - mouth.x, place.z - mouth.z) < 1 ? [other.id] : [];
  });
}

/* ------------------------------------------------------------------ how far it is */

/** From one point of the grid to those around it, and what each of the steps costs. */
const STEPS: [number, number][] = [
  [1, 5], [-1, 5], [COLUMNS, 5], [-COLUMNS, 5], [COLUMNS + 1, 7], [COLUMNS - 1, 7], [1 - COLUMNS, 7], [-1 - COLUMNS, 7],
];

/** Further than any way in the shop: not reached yet. */
const FAR = 65535;

/** Metres over the sales floor from one of the starts to all others. A search over the whole town would cost thirty times as much. */
function metresFrom(world: World, from: number, width: number): Float32Array {
  const { ways, nodes } = reachOf(world, width);
  const fields = keep(bareFloor(world), `metres between sides ${width}`, () => new Map<number, Float32Array>());
  let field = fields.get(from);
  if (!field) {
    field = spreadFrom(ways, world.derived.walkGrid.ground, nodes[from] as number, nodes);
    fields.set(from, field);
  }
  return field;
}

function spreadFrom({ cost }: Ways, ground: Uint8Array, start: number, wanted: readonly number[]): Float32Array {
  // Straight on costs 5 and across 7, so eight lists are enough for everything that waits.
  const lists: number[][] = Array.from({ length: 8 }, () => []);
  const best = new Uint16Array(POINTS).fill(FAR);
  best[start] = 0;
  lists[0]?.push(start);
  for (let total = 0, empty = 0; empty < 8; total++) {
    const list = lists[total % 8] as number[];
    empty = list.length === 0 ? empty + 1 : 0;
    for (let node = list.pop(); node !== undefined; node = list.pop()) {
      if (best[node] !== total) continue;
      for (const [step, price] of STEPS) {
        const next = node + step;
        if (!cost[next] || ground[next] !== GROUND.sales || total + price >= (best[next] as number)) continue;
        best[next] = total + price;
        (lists[(total + price) % 8] as number[]).push(next);
      }
    }
  }
  return Float32Array.from(wanted, (node) => (node < 0 || best[node] === FAR ? Infinity : ((best[node] as number) * STEP) / 5));
}

/** The nearest of the starts that is not behind something, and not in an aisle that is too narrow; −1 if there is none. */
function nearestStart(world: World, body: Body, reach: Reach): number {
  const starts = startsOf(world);
  const heights = heightsNow(world);
  const { x, z } = body;
  const part = partUnder(reach, body);
  const squares = starts.map((start, n) => {
    const node = reach.nodes[n] as number;
    return node < 0 || (part !== 0 && reach.ways.part[node] !== part) ? Infinity : (start.x - x) ** 2 + (start.z - z) ** 2;
  });
  for (let tries = 0; tries < starts.length; tries++) {
    let nearest = -1;
    for (let n = 0; n < squares.length; n++) if ((squares[n] as number) < (squares[nearest] ?? Infinity)) nearest = n;
    const start = starts[nearest];
    if (!start) return -1;
    if ((squares[nearest] as number) < 1 || isInSight(heights, x, 0.3, z, start.x, 0.3, start.z)) return nearest;
    squares[nearest] = Infinity;
  }
  return -1;
}

/** Metres from where somebody is to every side, `onFoot` as if they had no pram. Infinity where they do not get to. */
export function metresToSides(world: World, body: Body, onFoot = false): (side: Side) => number {
  const width = onFoot ? ON_FOOT : widthOf(body);
  const here = nearestStart(world, body, reachOf(world, width));
  const start = startsOf(world)[here];
  if (!start) return (side) => (getsTo(world, body, side) ? Math.hypot(side.stand.x - body.x, side.stand.z - body.z) : Infinity);
  const first = Math.hypot(start.x - body.x, start.z - body.z);
  const metres = metresFrom(world, here, width);
  return ({ n }) => first + (n === here ? 0 : (metres[n] as number));
}
