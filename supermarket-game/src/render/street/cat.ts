/**
 * The cat of Lantern Street: where it sits, when it comes and how it goes. What it looks like and what it does there is in
 * src/render/cat; this only knows the places.
 *
 *   where   by the hour in one of the places of `town.cat` in street.json, all of them outside. On a board before our own
 *           window, when nobody else will come to us today: Dot has told what that means, and it is a rule of the game.
 *   when    it never moves while somebody could see it come out of nothing: only when neither the old place nor the new one
 *           is in view. The board is the exception: seen from inside, it jumps up from the pavement, which the wall hides. It
 *           leaves the same way, or is gone when nobody has looked for a moment.
 *   board   the ledge under our window is a hand deep, less than a cat. So somebody has nailed a piece of a shelf to it: the
 *           shape `cat_board` of the pack `street`. It keeps out of the way of whatever is put under the window: see `BAYS`.
 */
import { Vector3, type PerspectiveCamera } from 'three';
import { town, walls } from '../../data/index';
import type { PoseName } from '../cat/pack';
import { groundAt } from './heights';

const DEGREE = Math.PI / 180;

/** The board before one light of the window: half its length and depth, its top, and where its middle lies in front of the wall. */
export const BOARD = { half: [0.25, 0.166], top: 0.52, z: 0.552 } as const;
/** It lies before the middle light. Where something stands in its way it is nailed before another one, and nowhere if there is none. */
export const BAYS = [3.1, 1.62, 4.38] as const;
/** On the board it looks along the window, a little into the shop. */
const HEADING = 100 * DEGREE;
/** The frame of the window ends here, and above it the pane begins. */
const FRAME = { top: 0.578, z: 0.384 } as const;
const PANE = 0.349;
/** How far around a place nobody may look when it changes. */
const HALF = 0.25;
const FRONT = walls.get('front');

/** Where it is. `floor` is under its paws, `on` says what it sits on: on the board, in the street, or where it was asked to sit. */
export interface Spot {
  x: number;
  y: number;
  z: number;
  /** Radians, as in heading.ts: 0 looks along +z. */
  heading: number;
  on: 'board' | 'street' | 'guest';
  /** There is room to turn round and to lie down. */
  isWide: boolean;
}

/** Where somebody else wants it, and how it is to sit there. */
export type Invitation = Omit<Spot, 'on'> & { pose: PoseName };

/** What the rule tells whoever draws the cat. */
export type Coming =
  /** It has been there for a while: nobody has seen it come. */
  | { how: 'there'; pose: PoseName }
  /** Up from the pavement, or down to it. */
  | { how: 'up' }
  | { how: 'down' };

export interface CatPlace {
  readonly spot: Readonly<Spot>;
  /** The middle of the board, or null while there is no room for it. */
  readonly board: number | null;
  /** Another place than its own, for as long as somebody wants it there: see 7.15 in docs/architecture.md. */
  invite(spot: Invitation | null): void;
  /**
   * Once per picture. `isQuiet`: nobody will come to us any more today. `isBusy`: it is on its way and cannot be asked.
   * `isTaken(x)`: something stands where the board would be. Returns what is to be shown, or null if it stays.
   */
  follow(now: { hour: number; eye: PerspectiveCamera; isQuiet: boolean; isBusy: boolean; isCalm: boolean; dt: number; isTaken(x: number): boolean }): Coming | null;
  /** At once, whoever looks. For pictures; it stays until the rule moves it. */
  put(spot: Spot): void;
  /** It has jumped down and sits on the pavement now. */
  land(spot: Pick<Spot, 'x' | 'y' | 'z' | 'heading'>): void;
}

export const boardAt = (x: number): Spot => ({ x, y: BOARD.top, z: BOARD.z, heading: HEADING, on: 'board', isWide: true });

export function createCatPlace(): CatPlace {
  let spot: Spot = { x: 0, y: -9, z: 0, heading: 0, on: 'street', isWide: true };
  let seat: (typeof town.cat)[number] | null = null;
  let bay: number | null = BAYS[0];
  let guest: (Spot & { pose: PoseName }) | null = null;
  /** Seconds since it might have gone. */
  let restless = 0;
  const ahead = new Vector3();
  const towards = new Vector3();

  /** Whether somebody who looks from here could see this place. */
  function isAhead(eye: PerspectiveCamera, { x, y, z }: Pick<Spot, 'x' | 'y' | 'z'>): boolean {
    towards.set(x, y, z).sub(eye.position);
    return towards.lengthSq() < 45 ** 2 && towards.normalize().dot(eye.getWorldDirection(ahead)) > 0.55;
  }

  /** The same for a place across the pavement, for somebody who may stand in the shop: our wall hides most of the street. */
  function isInView(eye: PerspectiveCamera, at: Pick<Spot, 'x' | 'y' | 'z'>, half = HALF): boolean {
    if (!isAhead(eye, at)) return false;
    if (eye.position.z > 0) return true;
    // Where the view goes through both sides of the wall: in one and the same window or door.
    const through = FRONT.z.map((z) => {
      const share = (z - eye.position.z) / (at.z - eye.position.z);
      return [eye.position.x + share * (at.x - eye.position.x), eye.position.y + share * (at.y + half - eye.position.y)] as const;
    });
    return FRONT.openings.some(({ from, to, sill, top }) => through.every(([a, b]) => a > from - half && a < to + half && b > sill - half && b < top + half));
  }

  /** From where it would jump, close to the wall. Whoever leans out over the sill would see it there. */
  const below = (x: number) => ({ x: x - 0.5, y: 0, z: BOARD.z + 0.1 });

  function sitOutside(hour: number, eye: PerspectiveCamera): Coming | null {
    const wanted = town.cat.findLast(({ from }) => hour >= from) ?? town.cat.at(-1) ?? null;
    if (!wanted || wanted === seat) return null;
    const next: Spot = { x: wanted.x, y: groundAt(wanted.x, wanted.z) + wanted.y, z: wanted.z, heading: wanted.heading * DEGREE, on: 'street', isWide: !wanted.narrow };
    if (spot.y > -5 && (isInView(eye, spot) || isInView(eye, next))) return null;
    [seat, spot] = [wanted, next];
    return { how: 'there', pose: wanted.narrow ? 'sit' : hour >= 20 || hour < 7 ? 'loaf' : 'sit' };
  }

  return {
    get spot() {
      return spot;
    },
    get board() {
      return bay;
    },
    invite(next) {
      guest = next && { ...next, on: 'guest' };
    },
    put(at) {
      [spot, seat] = [at, null];
      guest = at.on === 'guest' ? { ...at, pose: 'sit' } : null;
    },
    land(at) {
      spot = { ...at, on: 'street', isWide: true };
      seat = null;
    },
    follow({ hour, eye, isQuiet, isBusy, isCalm, dt, isTaken }) {
      if (isBusy) return null;
      if (guest || spot.on === 'guest') {
        const next = guest;
        if (next && spot.on === 'guest' && next.x === spot.x && next.y === spot.y && next.z === spot.z && next.heading === spot.heading) return null;
        if (isInView(eye, spot) || (next && isInView(eye, next))) return null;
        if (!next) return (seat = null), sitOutside(hour, eye);
        [spot, seat] = [next, null];
        return { how: 'there', pose: next.pose };
      }
      const isHere = spot.on === 'board';
      const seesBoard = isAhead(eye, boardAt(bay ?? BAYS[0]));
      // Somebody has put something under the window: the board goes, and the cat with it, when nobody looks.
      if (!seesBoard && (bay === null || isTaken(bay))) {
        const free = BAYS.find((x) => !isTaken(x)) ?? null;
        if (free !== bay) {
          bay = free;
          if (isHere) {
            spot = { ...spot, on: 'street', y: -9 };
            seat = null;
          }
        }
      }
      if (spot.on === 'board') {
        restless = isQuiet ? 0 : restless + dt;
        if (isQuiet || restless < 0.02) return null;
        if (!seesBoard) return (seat = null), (spot = { ...spot, y: -9, on: 'street' }), sitOutside(hour, eye);
        if (restless < 5 || isCalm) return null;
        restless = 0;
        return { how: 'down' };
      }
      restless = 0;
      if (!isQuiet || bay === null || isInView(eye, spot)) return sitOutside(hour, eye);
      // From the pavement one would see it come out of nothing.
      if (seesBoard && (eye.position.z > 0 || isCalm || isInView(eye, below(bay), 0.1))) return null;
      [spot, seat] = [boardAt(bay), null];
      return seesBoard ? { how: 'up' } : { how: 'there', pose: 'sit' };
    },
  };
}

/**
 * Keeps its fur out of what is solid around the board: nothing of it is below the boards, in the frame or in the glass.
 * `x`: the middle of the board. Beside it only the wall and the pavement count.
 */
export function limitsAtBoard(x: number): (points: Float32Array, i: number) => void {
  const [long, deep] = BOARD.half;
  return (points, i) => {
    const [px, z] = [points[i] as number, points[i + 2] as number];
    const y = points[i + 1] as number;
    const isOver = Math.abs(px - x) < long && z < BOARD.z + deep;
    if (isOver && y > BOARD.top - 0.05 && y < BOARD.top + 0.0006) points[i + 1] = BOARD.top + 0.0006;
    else if (y < 0.0006) points[i + 1] = 0.0006;
    const high = points[i + 1] as number;
    const wall = high > FRAME.top ? PANE : high > 0.49 ? FRAME.z : 0.508;
    if (z < wall) points[i + 2] = wall;
  };
}

/** The same anywhere else: what it sits on is flat. */
export const limitsOn = (floor: number) => (points: Float32Array, i: number): void => {
  if ((points[i + 1] as number) < floor + 0.0006) points[i + 1] = floor + 0.0006;
};
