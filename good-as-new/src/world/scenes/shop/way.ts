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
  readonly #points: readonly (Pose & { readonly bend: number })[];

  constructor(from: Pose, gear: 1 | -1, pieces: readonly Piece[]) {
    this.gear = gear;
    let { turn } = from;
    let [x, z] = [from.x + Math.sin(turn) * AXLE, from.z + Math.cos(turn) * AXLE];
    const points: (Pose & { bend: number })[] = [];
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

  get long(): number {
    return (this.#points.length - 1) * FINE;
  }

  at(metres: number): Pose & { readonly bend: number } {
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

/** From wherever one stands to our lane and out by the arch. */
export function waysOut(from: Pose): Way[] {
  const ways: Way[] = [];
  let here = from;
  if (from.turn < QUARTER * 0.8) {
    const bend = new Way({ x: 0, z: 0, turn: from.turn }, -1, quarter(1));
    const straight = Math.max(0, BACKS_TO - from.z - (bend.at(bend.long).z - bend.at(0).z));
    const back = new Way(from, -1, [[straight, 0, 0], ...quarter(1)]);
    ways.push(back);
    here = back.at(back.long);
  }
  return [...ways, over(here)];
}

/** Ahead and over to our lane, by a bend to one side and the same to the other. */
function over(from: Pose): Way {
  const aside = ours - from.z;
  const metres = Math.max(1.5, Math.sqrt(Math.abs(aside) * 6));
  // For small angles a double bend shifts by twice the bend times the square of a piece.
  const bend = aside / (2 * metres * metres);
  const pieces: Piece[] = [[metres, 0, bend], [metres, bend, 0], [metres, 0, -bend], [metres, -bend, 0]];
  return new Way(from, 1, [...pieces, [Math.max(1, from.x - GONE - 4 * metres), 0, 0]]);
}
