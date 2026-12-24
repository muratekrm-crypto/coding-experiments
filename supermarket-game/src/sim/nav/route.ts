/**
 * Turns a way over the grid into a line one can walk: straight where nothing is in the way, round at corners, and on
 * the right-hand side of aisles and doors, so that two who meet have already made room for each other.
 */
import * as exact from '../../shared/exact';
import type { Point } from '../../shared/grid';
import { awayFromWalls, isOpenBetween, isWide, roomAt, roomNear, type Floor, type Ways } from './floor';
import { GROUND, STEP, nodeAt, pointOf, type Door } from './grid';
import { priceOfLine, priceOfPeople, type Way } from './search';

/** Aisles wider than this have no sides: one takes the shortest line. */
const OPEN = 4;
/** Metres to the right that one goes in any case: in a narrow aisle those one meets matter more. */
const ALWAYS = 0.25;
/** Where there is this much room, one goes round whoever stands there and comes no nearer for the sake of the right-hand side. */
const ROOMY = 2.4;
/** Metres further to the side per point of the line, where it comes back from round somebody. */
const LEANS = 0.12;
/** Metres before and behind a door in which one stays on one's side. */
const DOORSTEP = 0.9;

/** Metres of the room somebody needs that a line may take away to round a corner. */
const CUTS = 0.1;
/** Points before and behind a place where the line has to be drawn as it was found. */
const AROUND = 3;

/** Points STEP apart, as x, z, x, z, …; the first is `start` and the last is `end`. */
export function drawRoute(floor: Floor, ways: Ways, radius: number, way: Way, start: Point, end: Point): number[] {
  const found = spread(straighten(ways, way, start, end));
  const points = found.slice();
  const last = points.length - 1;
  if (last >= 3) {
    keepRight(floor, points, radius);
    for (let round = 0; round < 5; round++) soften(floor, points, ways.need);
    keepOnThisSide(floor, points, found, ways.need);
  }
  return points.flatMap(({ x, z }) => [Math.round(x * 1000) / 1000, Math.round(z * 1000) / 1000]);
}

/** Leaves out every point that a straight line can do without, if that line is not worse ground. */
function straighten(ways: Ways, { nodes, paid }: Way, start: Point, end: Point): Point[] {
  const points = nodes.map(pointOf);
  const count = points.length;
  const line = [start];
  let at = 0;
  let here = start;
  while (at < count - 1) {
    let best = at + 1;
    let misses = 0;
    for (let next = at + 2; next < count && misses < 6; next++) {
      const target = next === count - 1 ? end : (points[next] as Point);
      const price = priceOfLine(ways, here, target);
      if (price <= ((paid[next] as number) - (paid[at] as number)) * 1.04 + 4) [best, misses] = [next, 0];
      else misses++;
    }
    at = best;
    here = at === count - 1 ? end : (points[at] as Point);
    line.push(here);
  }
  if (count === 1) line.push(end);
  return line;
}

function spread(line: Point[]): Point[] {
  const points: Point[] = [];
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i] as Point, line[i + 1] as Point];
    const parts = Math.max(1, Math.round(exact.length(b.x - a.x, b.z - a.z) / STEP));
    for (let k = 0; k < parts; k++) points.push({ x: a.x + ((b.x - a.x) * k) / parts, z: a.z + ((b.z - a.z) * k) / parts });
  }
  points.push({ ...(line[line.length - 1] as Point) });
  return points;
}

/** Moves the line towards the right-hand side of whatever it leads through. */
function keepRight(floor: Floor, points: Point[], radius: number): void {
  const last = points.length - 1;
  let shifts = new Float64Array(last + 1);
  const rights: Point[] = points.map((_, k) => {
    const [a, b] = [points[Math.max(0, k - 2)] as Point, points[Math.min(last, k + 2)] as Point];
    const length = Math.max(1e-6, exact.length(b.x - a.x, b.z - a.z));
    return { x: -(b.z - a.z) / length, z: (b.x - a.x) / length };
  });
  for (let k = 1; k < last; k++) shifts[k] = shiftAt(floor, points[k] as Point, rights[k] as Point, radius);
  for (let round = 0; round < 3; round++) {
    shifts = shifts.map((shift, k) => (k === 0 || k === last ? 0 : (shift * 2 + (shifts[k - 1] as number) + (shifts[k + 1] as number)) / 4));
  }
  for (const door of floor.grid.doors) stayInLane(points, rights, shifts, door, radius);
  keepOffPeople(floor, points, rights, shifts);
  for (let k = 1; k < last; k++) {
    // One begins where one stands and ends where one wants to be.
    const shift = (shifts[k] as number) * Math.min(1, (k * STEP) / 0.9, ((last - k) * STEP) / 0.9);
    const [point, right] = [points[k] as Point, rights[k] as Point];
    const moved = { x: point.x + right.x * shift, z: point.z + right.z * shift };
    if (roomNear(floor, moved.x, moved.z) >= Math.min(radius, roomNear(floor, point.x, point.z))) points[k] = moved;
  }
}

/** The way leads round those who stand about already, so nobody is moved to the right into them. */
function keepOffPeople(floor: Floor, points: Point[], rights: Point[], shifts: Float64Array): void {
  const most = shifts.map((shift, k) => {
    const [{ x, z }, right] = [points[k] as Point, rights[k] as Point];
    const here = priceOfPeople(x, z);
    const isRoomy = priceOfPeople(x + right.x * ALWAYS * Math.sign(shift), z + right.z * ALWAYS * Math.sign(shift)) > here
      && freeTowards(floor, { x, z }, right, 1) + freeTowards(floor, { x, z }, right, -1) > ROOMY;
    for (let far = (isRoomy ? 0 : ALWAYS) + STEP / 2; far < Math.abs(shift) + STEP / 2; far += STEP / 2) {
      const on = Math.min(far, Math.abs(shift)) * Math.sign(shift);
      if (priceOfPeople(x + right.x * on, z + right.z * on) > here) return far - STEP / 2;
    }
    return Infinity;
  });
  for (let k = 1; k < most.length; k++) most[k] = Math.min(most[k] as number, (most[k - 1] as number) + LEANS);
  for (let k = most.length - 2; k >= 0; k--) most[k] = Math.min(most[k] as number, (most[k + 1] as number) + LEANS);
  for (let k = 0; k < shifts.length; k++) shifts[k] = Math.max(-(most[k] as number), Math.min(most[k] as number, shifts[k] as number));
}

/** How far to the right one would like to walk here, in metres; negative is to the left. */
function shiftAt(floor: Floor, at: Point, right: Point, radius: number): number {
  const onTheRight = freeTowards(floor, at, right, 1);
  const onTheLeft = freeTowards(floor, at, right, -1);
  const width = onTheRight + onTheLeft;
  if (width >= OPEN) return 0;
  return (onTheRight - sideRoom(width, radius)) * Math.min(1, (OPEN - width) / 0.8);
}

/** Metres to keep from what is on the right in an aisle of this width: enough for two in 1.2 m, close to the middle in 1 m. */
function sideRoom(width: number, radius: number): number {
  if (isWide(radius)) return Math.min(width / 2, Math.max(width * 0.27, radius + 0.03));
  return width < 1.1 ? width * 0.42 : Math.min(0.8, Math.max(width * 0.27, radius + 0.03));
}

/** With less room than this there may be something thinner than the grid is wide, such as the open leaf of a door. */
const THIN = 0.15;

/** Free metres to one side, up to the next solid thing or the kerb. Something very thin is only seen if one looks `closely`. */
export function freeTowards(floor: Floor, { x, z }: Point, direction: Point, sign: 1 | -1, most = 2.5, closely = false): number {
  const { ground } = floor.grid;
  const begin = ground[nodeAt(x, z)];
  let far = 0;
  while (far < most) {
    const px = x + direction.x * sign * far;
    const pz = z + direction.z * sign * far;
    let room = roomNear(floor, px, pz);
    if (closely && room < THIN) room = roomAt(floor, px, pz);
    if (room < 0.04) return Math.min(most, far + Math.max(0, room));
    if (begin !== GROUND.road && ground[nodeAt(px, pz)] === GROUND.road) return far;
    // Nothing is nearer than the room says, so it can be left out at once.
    far += Math.max(0.06, room * 0.9);
  }
  return most;
}

/** Whoever goes through a door goes straight, on the right half of it, so that others can come out. */
function stayInLane(points: Point[], rights: Point[], shifts: Float64Array, door: Door, radius: number): void {
  const last = points.length - 1;
  const across = ({ x, z }: Point) => (door.alongZ ? z - door.z : x - door.x);
  const beside = ({ x, z }: Point) => (door.alongZ ? x - door.x : z - door.z);
  for (let k = 1; k <= last; k++) {
    const [a, b] = [points[k - 1] as Point, points[k] as Point];
    if (across(a) * across(b) > 0 || Math.abs(beside(b)) > door.width / 2) continue;
    const forwards = across(b) > across(a) ? 1 : -1;
    const side = door.width / 2 - sideRoom(door.width, radius);
    // To the right of somebody who walks towards +z is −x, and to the right of somebody who walks towards +x is +z.
    const lane = (door.alongZ ? -forwards : forwards) * side;
    for (let i = 1; i < last; i++) {
      const point = points[i] as Point;
      const right = rights[i] as Point;
      const beyond = Math.abs(across(point)) - door.depth;
      if (beyond > DOORSTEP * 1.6 || Math.abs(i - k) * STEP > 3) continue;
      const pull = Math.min(1, Math.max(0, (DOORSTEP * 1.6 - beyond) / (DOORSTEP * 0.6)));
      const wanted = (lane - beside(point)) * (door.alongZ ? right.x : right.z);
      shifts[i] = (shifts[i] as number) * (1 - pull) + wanted * pull;
    }
    return;
  }
}

/**
 * Beside the open leaf of a door, one point of the line may have been moved past it and the next one not. Then the line
 * would lead right through: there it stays as it was found.
 */
function keepOnThisSide(floor: Floor, points: Point[], found: readonly Point[], need: number): void {
  for (let k = 1; k < points.length; k++) {
    const [a, b] = [points[k - 1] as Point, points[k] as Point];
    if (Math.min(roomNear(floor, a.x, a.z), roomNear(floor, b.x, b.z)) > need + STEP) continue;
    // One may begin and end where there is less room.
    const [from, to] = [found[k - 1] as Point, found[k] as Point];
    if (isOpenBetween(floor, a, b, Math.min(need, roomNear(floor, from.x, from.z), roomNear(floor, to.x, to.z)) - CUTS)) continue;
    const first = Math.max(1, k - AROUND);
    let isNew = false;
    for (let i = first; i <= Math.min(points.length - 2, k + AROUND); i++) {
      isNew ||= points[i] !== found[i];
      points[i] = found[i] as Point;
    }
    if (isNew) k = Math.max(0, first - 2);
  }
}

/** Rounds the corners a little, and keeps off the shelves while doing so. */
function soften(floor: Floor, points: Point[], need: number): void {
  let before = points[0] as Point;
  for (let k = 1; k < points.length - 1; k++) {
    const [point, next] = [points[k] as Point, points[k + 1] as Point];
    const moved = { x: (before.x + 2 * point.x + next.x) / 4, z: (before.z + 2 * point.z + next.z) / 4 };
    before = point;
    const room = roomNear(floor, moved.x, moved.z);
    const wanted = Math.min(need + 0.08, roomNear(floor, point.x, point.z));
    if (room < wanted) {
      const away = awayFromWalls(floor, moved.x, moved.z);
      moved.x += away.x * (wanted - room);
      moved.z += away.z * (wanted - room);
    }
    points[k] = moved;
  }
}
