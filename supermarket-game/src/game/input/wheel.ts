/**
 * The wheel of a mouse and two fingers on a trackpad. Over a price tag they turn the price in steps, elsewhere, with a
 * free cursor, they turn the view. What a movement was begun on it stays with: a tag that comes under the cursor while
 * the view glides past is not changed.
 */

/** What the browser says about one turn. */
export interface Turn {
  deltaX: number;
  deltaY: number;
  /** WheelEvent.deltaMode: 0 is pixels. */
  deltaMode: number;
  /** Milliseconds. */
  timeStamp: number;
}

/** Milliseconds without a turn after which the next one is a new movement. */
const PAUSE = 160;
/** Pixels of a trackpad for each step after the first one. */
const STEP = 44;
/** A turn at least this long is a notch of a wheel, not a part of a glide. */
const NOTCH = 90;
/** Pixels a notch counts for the view. */
const NOTCH_VIEW = 36;
/** Trackpads roll on after the fingers have left. Below this part of the fastest turn, steps are no longer meant. */
const ROLLS_ON = 0.4;

export interface Wheel {
  turn(event: Turn): void;
  /** A movement has begun since the last take(); then `belongsTo` has to be set before it. */
  readonly isNew: boolean;
  belongsTo: 'thing' | 'view';
  /** Steps for the thing: up is positive. Pixels for the view: to the right and down are positive. */
  take(): { steps: number; right: number; down: number };
}

export function createWheel(): Wheel {
  let [last, rest, fastest, turns] = [-1e9, 0, 0, 0];
  let isNew = false;
  let [steps, right, down] = [0, 0, 0];

  const wheel: Wheel = {
    belongsTo: 'view',
    get isNew() {
      return isNew;
    },
    turn({ deltaX, deltaY, deltaMode, timeStamp }) {
      if (deltaX === 0 && deltaY === 0) return;
      if (timeStamp - last > PAUSE) {
        [rest, fastest, turns, isNew] = [0, 0, 0, true];
      }
      last = timeStamp;
      turns++;
      const isNotch = deltaMode !== 0 || (Math.abs(deltaY) >= NOTCH && deltaX === 0 && turns < 3) || fastest === Infinity;
      if (isNotch) {
        // One notch is one step, however far this browser would scroll for it.
        fastest = Infinity;
        steps -= Math.sign(deltaY);
        right += Math.sign(deltaX) * NOTCH_VIEW;
        down += Math.sign(deltaY) * NOTCH_VIEW;
        return;
      }
      right += deltaX;
      down += deltaY;
      fastest = Math.max(fastest, Math.abs(deltaY));
      if (turns > 6 && Math.abs(deltaY) < fastest * ROLLS_ON) return;
      // The first turn is answered at once.
      rest += turns === 1 ? Math.sign(deltaY) * STEP : deltaY;
      const whole = Math.trunc(rest / STEP);
      rest -= whole * STEP;
      steps -= whole;
    },
    take() {
      const taken = wheel.belongsTo === 'thing' ? { steps, right: 0, down: 0 } : { steps: 0, right, down };
      [steps, right, down, isNew] = [0, 0, 0, false];
      return taken;
    },
  };
  return wheel;
}
