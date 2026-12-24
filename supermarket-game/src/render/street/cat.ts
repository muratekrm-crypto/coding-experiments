/**
 * The cat of Lantern Street: where it sits, when it comes, and how it gets there. What it looks like is the shape `cat` of
 * the pack `street`; whoever makes a better one changes that, and has here to see to `HALF` and `BOARD`.
 *
 *   where   by the hour in one of the places of `town.cat` in street.json, all of them outside. On `SILL`, before our own
 *           window, when nobody else will come to us today: Dot has told what that means, and it is a rule of the game.
 *   when    it never moves while somebody could see it come out of nothing: only when neither the old place nor the new one
 *           is in view. The sill is the exception: seen from inside, it jumps up from the pavement, which the wall hides.
 *   how     `HOP`: from so far under the sill and in front of it, in so many seconds, `over` it a little in the middle.
 *
 * The ledge under our window is a hand deep, less than a cat. So a board is nailed to it at that place, which
 * `building/shopfront.ts` builds from `BOARD`.
 */
import { Vector3, type PerspectiveCamera } from 'three';
import { town, walls } from '../../data/index';
import type { Place, Solid } from '../solids/solids';
import { groundAt } from './heights';

const DEGREE = Math.PI / 180;

/** Its paws are at x, z on the top of the board, and it looks along the window, a little into the shop. */
const SILL = { x: 3.1, z: 0.515, heading: 100 };
/** x: along the front. z: from the frame of the window outwards. y: from under the board to its top, which clears the ledge. */
export const BOARD = { x: [SILL.x - 0.31, SILL.x + 0.17], y: [0.498, 0.52], z: [0.384, 0.645] } as const;
const HOP = { from: 0.55, over: 0.2, out: 0.35, seconds: 0.42 };
/** Half of it, all around. */
const HALF = 0.25;
const FRONT = walls.get('front');

export interface Cat {
  /** `isQuiet`: nobody will come to us any more today. `time` in seconds, 0 when nothing out there moves. */
  follow(time: number, hour: number, eye: PerspectiveCamera, isQuiet: boolean): void;
}

/** `shade(at)` puts the shade under it. */
export function createCat(cat: Solid, shade: (at: Place) => void): Cat {
  let seat: (typeof town.cat)[number] | null = null;
  let isOnSill = false;
  /** 0 on the pavement, 1 up there. */
  let hopped = 0;
  let asOf = 0;
  const ahead = new Vector3();
  const towards = new Vector3();

  function put(at: Place): void {
    cat.moveTo(at);
    shade(at);
  }

  /** Whether somebody who looks from here could see this place. */
  function isAhead(eye: PerspectiveCamera, x: number, y: number, z: number): boolean {
    towards.set(x, y, z).sub(eye.position);
    return towards.lengthSq() < 45 ** 2 && towards.normalize().dot(eye.getWorldDirection(ahead)) > 0.55;
  }

  /** The same for a place across the pavement, for somebody who may stand in the shop: our wall hides most of the street. */
  function isInView(eye: PerspectiveCamera, x: number, y: number, z: number): boolean {
    if (!isAhead(eye, x, y, z)) return false;
    if (eye.position.z > 0) return true;
    // Where the view goes through both sides of the wall: in one and the same window or door.
    const through = FRONT.z.map((at) => {
      const share = (at - eye.position.z) / (z - eye.position.z);
      return [eye.position.x + share * (x - eye.position.x), eye.position.y + share * (y + HALF - eye.position.y)] as const;
    });
    return FRONT.openings.some(({ from, to, sill, top }) => through.every(([a, b]) => a > from - HALF && a < to + HALF && b > sill - HALF && b < top + HALF));
  }

  /** True while it is on our sill, or on its way up. */
  function sitOnSill(eye: PerspectiveCamera, isQuiet: boolean, time: number): boolean {
    const dt = Math.max(0, time - asOf);
    asOf = time;
    const seesSill = isAhead(eye, SILL.x, BOARD.y[1], SILL.z);
    if (!isOnSill) {
      // From the pavement one would see it come out of nothing.
      if (!isQuiet || (seat && isInView(eye, seat.x, seat.y, seat.z)) || (seesSill && eye.position.z > 0)) return false;
      [isOnSill, seat, hopped] = [true, null, seesSill && time > 0 ? 0 : 1];
    } else if (!isQuiet && !seesSill) return (isOnSill = false);
    else if (hopped >= 1) return true;
    hopped = time > 0 ? Math.min(1, hopped + dt / HOP.seconds) : 1;
    const left = 1 - hopped;
    put({ x: SILL.x, y: BOARD.y[1] - HOP.from * left ** 2 + HOP.over * 4 * hopped * left, z: SILL.z + HOP.out * left, heading: SILL.heading * DEGREE });
    return true;
  }

  function sitOutside(hour: number, eye: PerspectiveCamera): void {
    const wanted = town.cat.findLast(({ from }) => hour >= from) ?? town.cat.at(-1) ?? null;
    if (!wanted || wanted === seat) return;
    if (seat && (isAhead(eye, seat.x, seat.y, seat.z) || isAhead(eye, wanted.x, wanted.y, wanted.z))) return;
    seat = wanted;
    put({ x: seat.x, y: groundAt(seat.x, seat.z) + seat.y, z: seat.z, heading: seat.heading * DEGREE });
  }

  return {
    follow(time, hour, eye, isQuiet) {
      if (!sitOnSill(eye, isQuiet, time)) sitOutside(hour, eye);
      cat.move('tail', 0.42 * Math.sin(time * 0.9) * Math.max(0, Math.sin(time * 0.23)));
    },
  };
}
