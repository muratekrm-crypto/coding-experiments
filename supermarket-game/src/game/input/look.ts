/**
 * Where the view goes. With the pointer lock the mouse turns it directly, without any delay or smoothing. With a free
 * cursor it is made for two hours on a trackpad: the middle of the picture is calm, near the edges the view turns, the
 * faster the nearer; two fingers or a drag turn it too, and so do the arrow keys.
 */
import { turnBetween } from '../../shared/heading';

/** Radians for each pixel of the mouse. */
export const PER_PIXEL = 0.0021;
/** A drag has less room than a mouse, and two fingers less than a drag. */
const PER_DRAGGED = 0.0034;
const PER_ROLLED = 0.0024;
/** How far one can look up and down. */
export const HIGHEST = 1.45;

/**
 * Parts of the way from the middle to the edge within which nothing turns: across and up. Whoever sits at their work has
 * all of it in the picture, some of it near the edge.
 */
const CALM = { x: 0.62, y: 0.66 };
const CALM_SEATED = { x: 0.9, y: 0.9 };
/**
 * Radians to either side of their work up to which the edges turn the view of whoever sits at it, and those before that
 * in which they get slower: a cursor that is left at the edge would spin the shop round them for ever. A drag, two
 * fingers and the arrow keys turn it all the way round.
 */
const SIDEWAYS = { most: 1.9, ends: 0.5 };
/**
 * A drag ends wherever there was room for it, often near an edge, and the view is where it was wanted. So the edges wait
 * until the cursor has been back in the middle, or this part of half the picture away from there.
 */
const MEANT = 0.6;
/** Radians per second at the very edge. */
const FASTEST = { yaw: 1.9, pitch: 1 };
/** The view gets going softly and stops sooner; per second. */
const BEGINS = 7;
const ENDS = 14;
/** Seconds the view turns on after the cursor has left the picture, and seconds it takes to stop then. */
const LEAVES = 0.9;
const FADES = 0.5;
/** Radians per second for the arrow keys. */
const KEYS = 2.1;
/** Two fingers are followed within a moment instead of in the jerks in which their turns arrive. */
const FOLLOWS = 28;

export interface View {
  /** Radians, heading as in src/shared/heading.ts: growing counter-clockwise. */
  heading: number;
  /** Radians above the horizon. */
  pitch: number;
}

export interface Taste {
  /** 1 is normal. */
  speed: number;
  /** Up is down. */
  isInverted: boolean;
}

function turn(view: View, right: number, down: number, { speed, isInverted }: Taste): void {
  view.heading -= right * speed;
  view.pitch = Math.min(HIGHEST, Math.max(-HIGHEST, view.pitch - down * speed * (isInverted ? -1 : 1)));
}

/** The mouse has moved so many pixels while it belongs to the game. */
export function turnByMouse(view: View, right: number, down: number, taste: Taste): void {
  turn(view, right * PER_PIXEL, down * PER_PIXEL, taste);
}

export interface FreeLook {
  /** Where the cursor is: −1 to 1 from left to right and from top to bottom. */
  moveTo(x: number, y: number): void;
  /** The cursor has left the picture, or the page has lost the focus: then at once. */
  leave(atOnce: boolean): void;
  /** Pixels the cursor was moved with the button held. */
  drag(right: number, down: number): void;
  /** Pixels two fingers have moved. */
  roll(right: number, down: number): void;
  /** Nothing turns until the cursor is moved again: after a page, a click that woke the game, a change of the way to look. */
  settle(): void;
  /**
   * `keys` is −1 for left, 1 for right. `isHeld`: the edges do not turn anything now. `front`: where the work of somebody
   * lies who sits at it; then only the outermost part of the edges turns the view, and not away from there for ever.
   */
  frame(view: View, dt: number, taste: Taste, keys: number, isHeld: boolean, front?: number | null): void;
}

export function createFreeLook(): FreeLook {
  let [x, y] = [0, 0];
  let isAwake = false;
  /** Where a drag has ended, as long as the cursor lies there. */
  let ended: { x: number; y: number } | null = null;
  /** Seconds since the cursor left, or null while it is there. */
  let gone: number | null = null;
  const speed = { yaw: 0, pitch: 0 };
  let keySpeed = 0;
  const dragged = { right: 0, down: 0 };
  const rolled = { right: 0, down: 0 };

  return {
    moveTo(nextX, nextY) {
      gone = null;
      [x, y] = [nextX, nextY];
      const isOut = Math.abs(x) > CALM.x || Math.abs(y) > CALM.y;
      if (ended && isOut && Math.max(Math.abs(x - ended.x), Math.abs(y - ended.y)) < MEANT) return;
      [isAwake, ended] = [true, null];
    },
    leave(atOnce) {
      if (atOnce) [isAwake, speed.yaw, speed.pitch] = [false, 0, 0];
      gone ??= 0;
    },
    drag(right, down) {
      dragged.right += right;
      dragged.down += down;
      [isAwake, ended] = [false, { x, y }];
    },
    roll(right, down) {
      rolled.right += right;
      rolled.down += down;
    },
    settle() {
      [isAwake, speed.yaw, speed.pitch, keySpeed] = [false, 0, 0, 0];
      [rolled.right, rolled.down, dragged.right, dragged.down] = [0, 0, 0, 0];
    },
    frame(view, dt, taste, keys, isHeld, front = null) {
      // What the hand does directly is there in the same picture.
      turn(view, dragged.right * PER_DRAGGED, dragged.down * PER_DRAGGED, taste);
      [dragged.right, dragged.down] = [0, 0];
      if (dt <= 0) return;

      const now = 1 - Math.exp(-FOLLOWS * dt);
      turn(view, rolled.right * now * PER_ROLLED, rolled.down * now * PER_ROLLED, taste);
      rolled.right *= 1 - now;
      rolled.down *= 1 - now;

      let share = isAwake && !isHeld ? 1 : 0;
      if (gone !== null) {
        gone += dt;
        share *= Math.min(1, Math.max(0, (LEAVES + FADES - gone) / FADES));
      }
      const calm = front === null ? CALM : CALM_SEATED;
      const across = beyond(x, calm.x);
      const left = front === null ? Infinity : SIDEWAYS.most + Math.sign(across) * turnBetween(front, view.heading);
      approach(speed, 'yaw', share * across * Math.min(1, Math.max(0, left / SIDEWAYS.ends)) * FASTEST.yaw, dt);
      approach(speed, 'pitch', share * beyond(y, calm.y) * FASTEST.pitch, dt);
      turn(view, speed.yaw * dt, speed.pitch * dt, { ...taste, isInverted: false });
      keySpeed += (keys * KEYS - keySpeed) * (1 - Math.exp(-(keys === 0 ? 18 : 12) * dt));
      if (keys === 0 && Math.abs(keySpeed) < 0.01) keySpeed = 0;
      turn(view, keySpeed * dt, 0, taste);
    },
  };
}

/** 0 in the calm middle, up to 1 or −1 at the edge, slowly at first. */
function beyond(at: number, calm: number): number {
  const far = Math.min(1, Math.max(0, (Math.abs(at) - calm) / (1 - calm)));
  return Math.sign(at) * far ** 1.6;
}

function approach(speed: { yaw: number; pitch: number }, axis: 'yaw' | 'pitch', goal: number, dt: number): void {
  const rate = Math.abs(goal) < Math.abs(speed[axis]) ? ENDS : BEGINS;
  speed[axis] += (goal - speed[axis]) * (1 - Math.exp(-rate * dt));
  if (goal === 0 && Math.abs(speed[axis]) < 0.002) speed[axis] = 0;
}
