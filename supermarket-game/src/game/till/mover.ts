/** Something on its way: by itself, or in a hand that has it for a while. A hand may let go at any moment, and nothing jumps. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Movable } from '../../render/hands/types';

export interface Way {
  /** Where it goes. Asked again in every picture: a drawer and a palm move. */
  to(into: Matrix4): void;
  seconds: number;
  /** Seconds until it sets off. What it was doing goes on until then, and is done by then. */
  after?: number;
  /** Metres that it rises over the straight line. */
  high?: number;
  /** Out of something: first straight up until it is so many metres higher than the higher end, then over, and down. Instead of `high`. */
  clears?: number;
  /** Slow at first and quickest at the end, like what is dropped. Everything else sets off quickly and arrives softly. */
  falls?: boolean;
  lands?(): void;
}

export interface Mover extends Movable {
  /** Where it is in this picture. Reading only. */
  readonly place: Matrix4;
  readonly isMoving: boolean;
  /** Where it will be when it has done what it does now. */
  arrives(into: Matrix4): Matrix4;
  /** Is there at once, whatever it was doing. */
  put(place: Matrix4): void;
  /** Sets off from where it is, or from where a hand lets go of it. In a hand it goes with the hand, and arrives in time all the same. */
  go(way: Way): void;
  /** Once per picture, after the hands. */
  frame(dt: number): void;
}

const ONE = new Vector3(1, 1, 1);
const soft = (part: number) => part * part * (3 - 2 * part);
/** The part of the time in which it rises, in which it goes over, and from which on it comes down. */
const OUT_OF = { up: 0.5, over: [0.3, 0.92], down: 0.72 } as const;
/** An arc is at least so many times as long as it is high. */
const FLAT = 3;
const within = (part: number, from: number, to: number) => Math.min(1, Math.max(0, (part - from) / (to - from)));
const [there, atEnd, turnAtEnd, size] = [new Matrix4(), new Vector3(), new Quaternion(), new Vector3()];

export function createMover(draw: (place: Matrix4) => void): Mover {
  const place = new Matrix4();
  const at = new Vector3();
  /** Where it set off, and when: seconds of the present way. */
  const from = { at: new Vector3(), turn: new Quaternion(), passed: 0 };
  let way: Way | null = null;
  let passed = 0;
  /** What comes after that, and in how many seconds. */
  let next: Way | null = null;
  let waits = 0;
  /** A hand has it. */
  let isTouched = false;

  function setOff(): void {
    place.decompose(from.at, from.turn, size);
    from.passed = passed;
  }

  function begin(one: Way): void {
    [way, next, passed] = [one, null, 0];
    setOff();
  }

  /** A little further on its way. */
  function goOn({ to, seconds, high = 0, clears, falls }: Way): void {
    const part = Math.min(1, (passed - from.passed) / Math.max(1e-3, seconds - from.passed));
    to(there);
    there.decompose(atEnd, turnAtEnd, size);
    const share = clears !== undefined ? soft(within(part, ...OUT_OF.over)) : falls ? part * part : 1 - (1 - part) ** 2;
    at.lerpVectors(from.at, atEnd, share);
    // What a hand has brought to its place does not rise once more.
    const rise = Math.min(clears ?? high, from.at.distanceTo(atEnd) / FLAT);
    if (clears === undefined) at.y += rise * 4 * part * (1 - part);
    else {
      const top = Math.max(from.at.y, atEnd.y) + rise;
      at.y = part < OUT_OF.down ? from.at.y + (top - from.at.y) * soft(within(part, 0, OUT_OF.up)) : top + (atEnd.y - top) * soft(within(part, OUT_OF.down, 1));
    }
    place.compose(at, turnAtEnd.slerp(from.turn, 1 - share), ONE);
    draw(place);
  }

  const mover: Mover = {
    place,
    get isMoving() { return way !== null || next !== null; },
    arrives(into) {
      const last = next ?? way;
      if (last) last.to(into);
      else into.copy(place);
      return into;
    },
    moveTo(to) {
      isTouched = true;
      place.copy(to);
      draw(place);
    },
    put(to) {
      way = next = null;
      place.copy(to);
      draw(place);
    },
    go(one) {
      if (!one.after) {
        begin(one);
        return;
      }
      [next, waits] = [one, one.after];
      // Whoever comes for it finds it there.
      if (!way || way.seconds - passed <= waits) return;
      setOff();
      way = { ...way, seconds: passed + waits };
    },
    frame(dt) {
      let time = dt;
      if (next && (waits -= dt) <= 0) {
        begin(next);
        time = -waits;
      }
      if (way) passed += time;
      if (isTouched) {
        isTouched = false;
        setOff();
      } else if (way) goOn(way);
      if (!way || passed < way.seconds) return;
      const { lands } = way;
      way = null;
      lands?.();
    },
  };
  return mover;
}
