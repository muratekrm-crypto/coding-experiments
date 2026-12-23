/** What a right hand does over a counter with the tip of something: it writes with a pen, or points with its fingers. How it is held then, and the way of the tip. */
import { Matrix4, Vector3 } from 'three';

export interface Hold {
  /** Where fingers and palm look, seen from the person: left, up, ahead. */
  fingers: Vector3;
  palm: Vector3;
  /** How far fingers and thumb are closed. */
  closed: number;
  thumb: number;
  /** From `grip_r` to the tip. */
  tip: Vector3;
}

const PEN_TIP = new Vector3(0.052, -0.062, 0.022);
export const HOLDS: Record<'sign' | 'point', Hold> = {
  sign: { fingers: new Vector3(0.42, -0.42, 0.8), palm: new Vector3(0.7, -0.66, -0.25), closed: 0.6, thumb: 0.85, tip: PEN_TIP },
  // All fingers of a hand bend together, so it points with all of them.
  point: { fingers: new Vector3(0.12, -0.6, 0.79), palm: new Vector3(0.35, -0.72, -0.6), closed: 0.14, thumb: 0.6, tip: new Vector3(-0.004, -0.098, 0.018) },
};

/** From `grip_r`: the way from the point of the pen to its other end. */
const SHAFT = new Vector3(-0.62, 0.62, 0.3).normalize();
/** Metres from the point to the middle of the pen, and from its underside to its axis, as `counter_pen` lies on a table (art/till/tools.py). */
const HALF = 0.069;
const THICK = 0.0063;

/** From the hand to `counter_pen`, whose point looks along +z. */
export const PEN = penInHand();

function penInHand(): Matrix4 {
  const z = SHAFT.clone().negate();
  // Its clip looks away from the palm.
  const y = new Vector3(0, 0, 1).addScaledVector(z, -z.z).normalize();
  const x = new Vector3().crossVectors(y, z);
  const middle = PEN_TIP.clone().addScaledVector(SHAFT, HALF).addScaledVector(y, -THICK);
  return new Matrix4().makeBasis(x, y, z).setPosition(middle);
}

/** Metres: a signature is so wide, its first letter so high and the others so high. */
const WIDE = 0.055;
const FIRST = 0.0075;
const OTHERS = 0.0032;
const LETTERS = 6;
/** Part of the time after which the name is there; then comes a line below it. */
const NAMED = 0.76;
const LIFTS = 0.006;

/** Where the point is when this part of a signature is written: metres to the left, up from the paper, and ahead. */
export function signature(part: number, target: Vector3): Vector3 {
  if (part < NAMED) {
    const name = part / NAMED;
    const high = OTHERS + (FIRST - OTHERS) * Math.max(0, 1 - name * 4);
    const round = name * LETTERS * Math.PI * 2;
    return target.set(WIDE * (0.5 - name) + high * 0.7 * Math.sin(round), 0, high * (1 - Math.cos(round)) * 0.5);
  }
  const line = (part - NAMED) / (1 - NAMED);
  // Back to where the name begins, over the paper, and out again with a stroke.
  const back = Math.min(1, line / 0.4);
  const out = Math.max(0, (line - 0.4) / 0.6);
  return target.set(WIDE * (-0.5 + 0.8 * back - 0.95 * out), LIFTS * 4 * back * (1 - back), -0.005 * back);
}

/** Metres that fingers stay over what they point at; how far they dip towards it, how long that takes, and how often it comes back. */
const OVER = 0.08;
const DIPS = 0.028;
const DIP = 0.3;
const AGAIN = 1.9;

/** Where the fingertips are so many seconds after they came to what they point at: metres to the left, up, and ahead. Twice they say "that one". */
export function pointing(seconds: number, target: Vector3): Vector3 {
  const since = Math.max(0, seconds) % AGAIN;
  return target.set(0, OVER - (since < 2 * DIP ? DIPS * Math.sin((since / DIP) * Math.PI) ** 2 : 0), 0);
}
