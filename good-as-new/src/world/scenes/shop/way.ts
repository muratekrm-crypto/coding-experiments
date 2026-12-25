/**
 * The ways of the cars in front of No. 14. They come in by the arch, along the far lane, turn left over
 * the drain and roll in nose first; they leave backwards, and then by the arch again. A car follows the
 * line that its back axle draws, as cars do, so the nose swings out by itself.
 */
import { MARKS, STREET } from '../../../content/places/shop.ts';
import type { MarkId } from '../../../content/places/shop.ts';

/** The middle between the axles, and which way the nose looks: 0 is −Z, anticlockwise from above, radians. */
export interface Pose {
  readonly x: number;
  readonly z: number;
  readonly turn: number;
}

/** So many metres while the bend goes evenly from one to the other: radians per metre, to the left. */
type Piece = readonly [metres: number, from: number, to: number];
type Point = Pose & { readonly bend: number };

/** Metres from the middle to the back axle. */
export const AXLE = 1.21;
/** The steering wheel goes round while it rolls so far, and the tightest it draws without a squeal of tyres. */
const WINDS = 2.2;
const TIGHT = 1 / 4.7;
const FINE = 0.05;
/** Behind the arch nobody sees them any more. */
const GONE = STREET.arch - 5;
const { ours, theirs } = STREET.lanes;
/** How far out they back: over the middle of the road, so that nobody has to turn on the spot. */
const BACKS_TO = 11.7;

const QUARTER = Math.PI / 2;

export class Way {
  /** 1 goes ahead, −1 backs. */
  readonly gear: 1 | -1;
  #points: readonly Point[];

  constructor(from: Pose, gear: 1 | -1, pieces: readonly Piece[]) {
    this.gear = gear;
    let { turn } = from;
    let [x, z] = [from.x + Math.sin(turn) * AXLE, from.z + Math.cos(turn) * AXLE];
    const points: Point[] = [];
    const note = (bend: number): void => {
      points.push({ x: x - Math.sin(turn) * AXLE, z: z - Math.cos(turn) * AXLE, turn, bend });
    };
    note(0);
    let left = 0;
    for (const [metres, low, high] of pieces) {
      let at = 0;
      while (at < metres - 1e-9) {
        const by = Math.min(FINE - left, metres - at);
        const bend = low + (high - low) * ((at + by / 2) / metres);
        const middle = turn + (bend * by) / 2;
        x -= Math.sin(middle) * by * gear;
        z -= Math.cos(middle) * by * gear;
        turn += bend * by;
        at += by;
        left += by;
        if (left < FINE - 1e-9) continue;
        left = 0;
        note(bend);
      }
    }
    note(0);
    this.#points = points;
  }

  /** The same line the other way, from one place on it to another before that. */
  back(from: number, to: number): Way {
    const way = new Way(this.at(from), this.gear === 1 ? -1 : 1, []);
    way.#points = this.#points.slice(Math.round(to / FINE), Math.round(from / FINE) + 1).reverse().map((point) => ({ ...point, bend: -point.bend }));
    return way;
  }

  get long(): number {
    return (this.#points.length - 1) * FINE;
  }

  at(metres: number): Point {
    const last = this.#points.length - 1;
    const share = Math.min(last, Math.max(0, metres / FINE));
    const i = Math.min(last - 1, Math.floor(share));
    const [a, b, t] = [this.#points[i]!, this.#points[i + 1]!, share - i];
    const mix = (from: number, to: number): number => from + (to - from) * t;
    return { x: mix(a.x, b.x), z: mix(a.z, b.z), turn: mix(a.turn, b.turn), bend: mix(a.bend, b.bend) };
  }

  /** The first place on it where that is so. */
  where(is: (pose: Pose) => boolean): number {
    const i = this.#points.findIndex(is);
    return i < 0 ? this.long : i * FINE;
  }
}

/** A quarter of a circle, with the steering wheel going round at both ends of it. */
const quarter = (to: 1 | -1): Piece[] => [[WINDS, 0, to * TIGHT], [QUARTER / TIGHT - WINDS, to * TIGHT, to * TIGHT], [WINDS, to * TIGHT, 0]];

/** Where a mark has a car. */
export function poseAt(mark: MarkId): Pose {
  const { at: [x, , z], turn } = MARKS[mark];
  return { x, z, turn: (turn * Math.PI) / 180 };
}

const BAY = poseAt('car.hook');

/** From the arch to the hook. The apron lies on this way. */
export function wayIn(): Way {
  const bend = new Way({ x: 0, z: 0, turn: -QUARTER }, 1, quarter(1));
  const [from, to] = [bend.at(0), bend.at(bend.long)];
  // The quarter has to begin so far before the door, and end so high above it, that both lines are met.
  const begins = BAY.x - (to.x - from.x);
  const ends = theirs + (to.z - from.z);
  return new Way({ x: GONE, z: theirs, turn: -QUARTER }, 1, [[begins - GONE, 0, 0], ...quarter(1), [ends - BAY.z, 0, 0]]);
}

/** Where those stop who come and find somebody else in the way, before the first turn, and those behind them. */
export const HOLDS = -9.5;
export const queued = (nth: number): Pose => ({ x: HOLDS - 5 * nth, z: theirs, turn: -QUARTER });
/** Where everybody comes from. */
export const ARCH: Pose = { x: GONE, z: theirs, turn: -QUARTER };

/** From wherever one stands and out by the arch, or straight on if one hasn't turned in yet. */
export function waysOut(from: Pose): Way[] {
  if (from.turn < -QUARTER / 2) return [new Way(from, 1, [[STREET.end + 8 - from.x, 0, 0]])];
  const ways: Way[] = [];
  let here = from;
  if (from.turn < QUARTER * 0.8) {
    const bend = new Way({ x: 0, z: 0, turn: from.turn }, -1, quarter(1));
    const straight = Math.max(0, BACKS_TO - from.z - (bend.at(bend.long).z - bend.at(0).z));
    const back = new Way(from, -1, [[straight, 0, 0], ...quarter(1)]);
    ways.push(back);
    here = back.at(back.long);
  }
  const { pieces, along } = aside(ours - here.z, 1, 0.17);
  return [...ways, new Way(here, 1, [...pieces, [here.x - along - GONE, 0, 0]])];
}

/** Along the kerb the nose looks to the arch. From there one goes back until one can turn in, and then into the bay. */
export function waysRound(from: Pose): Way[] {
  const turns = new Way({ x: 0, z: 0, turn: QUARTER }, 1, quarter(-1));
  const [here, there] = [turns.at(0), turns.at(turns.long)];
  const x = BAY.x - (there.x - here.x);
  const { pieces, along } = aside(BACKS_TO - from.z, -1, 0.17);
  const back = new Way(from, -1, [...pieces, [Math.max(0, x - from.x - along), 0, 0]]);
  const stands = back.at(back.long);
  return [back, new Way(stands, 1, [[Math.max(0, stands.x - x), 0, 0], ...quarter(-1), [stands.z + (there.z - here.z) - BAY.z, 0, 0]])];
}

/** From the kerb to the wall beside the door, where it stands in nobody's way. */
export function waysAside(from: Pose): Way[] {
  const { x, z } = poseAt('car.parked');
  const { pieces, along } = aside(z - from.z, 1, 0.2);
  const back = Math.max(0, x + along - from.x);
  return [new Way(from, -1, [[back, 0, 0]]), new Way({ ...from, x: from.x + back }, 1, pieces)];
}

/** Metres from the middle of the truck to the hook, and from there to the middle of what hangs on it. */
export const HOOK = { far: 3.14, car: 1.72 } as const;

/** The apron lies on the way into the bay. */
export const APRON = poseAt('car.apron').z;

/** The truck comes out of the side street behind the corner, with a car behind it, to where that one is let down. */
export function wayTowed(): Way {
  const bend = new Way({ x: 0, z: 0, turn: 0 }, 1, quarter(1));
  const [from, to] = [bend.at(0), bend.at(bend.long)];
  const { x, z } = poseAt('car.kerb');
  return new Way({ x: STREET.end + 3.2, z: z - (to.z - from.z) + 6, turn: 0 }, 1, [
    [6, 0, 0], ...quarter(1), [STREET.end + 3.2 + (to.x - from.x) - (x - HOOK.far - HOOK.car), 0, 0],
  ]);
}

interface Aside {
  readonly pieces: readonly Piece[];
  /** Metres along the street that it takes. */
  readonly along: number;
}

/** So far out into the street, with the nose looking to the arch before and after: a bend, and the same the other way. */
function aside(out: number, gear: 1 | -1, tight: number): Aside {
  const metres = Math.max(1.5, Math.sqrt(Math.abs(out) / (2 * tight)));
  const straight = { x: 0, z: 0, turn: QUARTER };
  let bend = (gear * out) / (2 * metres * metres);
  for (;;) {
    const pieces: Piece[] = [[metres, 0, bend], [metres, bend, 0], [metres, 0, -bend], [metres, -bend, 0]];
    const way = new Way(straight, gear, pieces);
    const { x, z } = way.at(way.long);
    if (Math.abs(z - out) < 0.002) return { pieces, along: Math.abs(x) };
    bend *= out / z;
  }
}
