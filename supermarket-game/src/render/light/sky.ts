/** The light out of doors: what comes in through a window from each direction, and what lies on the street itself. */
import type { HourNow } from '../look/hours';
import type { Rgb, Triple } from './scene';

/** One moment in plain numbers, so that it can be sent to a worker. */
export interface Sky {
  /** Towards the sun, and what a white surface sends back that faces it. */
  sunward: Triple;
  sun: Rgb;
  zenith: Rgb;
  horizon: Rgb;
  /** What street and house fronts send back. */
  street: Rgb;
  /** 1 when the lamps of the street are on. */
  lamps: number;
  /** See outsideLight(). */
  outside: number[];
}

/**
 * Eyes get used to a room, a picture does not: daylight indoors counts for more than it should, so that shop and street
 * are both well lit in one picture.
 */
const INDOORS = 7;
/** Once the lamps of the street are on, by this share more: the window turns blue. */
const AT_NIGHT = 1.2;
/** Sine of the height at which the fronts across the street end, and of that at which nothing but sky is left. */
const ROOFS = [0.14, 0.56] as const;
/** The sky is brighter around the sun, by this share of its light. */
const GLOW = 0.06;
/** Away from the sun its colours fade from the horizon, by so much. */
const FADED = 0.85;
/** What an evening sky throws into a room is paler than the sky by so much, or orange and blue make everything pink. */
const PALE = 0.4;

export function skyOf(now: HourNow): Sky {
  const { sunward, sun, zenith, horizon, street, lamps } = now;
  return {
    sunward: sunward.toArray(), sun: sun.toArray(), zenith: zenith.toArray(), horizon: horizon.toArray(), street: street.toArray(), lamps,
    outside: [...outsideLight(now, new Float32Array(12))],
  };
}

/** Writes what comes in from a direction into `target`. */
export function lightFrom({ sunward, sun, zenith, horizon, street, lamps }: Sky, x: number, y: number, z: number, target: [number, number, number]): void {
  const above = smooth((y - ROOFS[0]) / (ROOFS[1] - ROOFS[0]));
  const below = smooth(-6 * y);
  const near = Math.max(0, x * sunward[0] + y * sunward[1] + z * sunward[2]) ** 4;
  const mean = 0.2126 * horizon[0] + 0.7152 * horizon[1] + 0.0722 * horizon[2];
  const faded = FADED * smooth(0.5 - 0.7 * (x * sunward[0] + z * sunward[2]));
  const glow = GLOW * near * (1 - below);
  // Pavement and cobbles in the sun light the ceiling behind the window.
  const strength = INDOORS * (1 + AT_NIGHT * lamps);
  const onGround = 0.3 * Math.max(0, sunward[1]);
  for (let colour = 0; colour < 3; colour++) {
    const at = colour as 0 | 1 | 2;
    const pale = horizon[at] + (mean - horizon[at]) * PALE;
    const low = pale + (1.2 * zenith[at] - pale) * faded;
    const overRoofs = 1.1 * zenith[at] + 0.2 * low;
    const fronts = 0.3 * street[at] + 0.25 * low + 0.4 * zenith[at];
    const ground = 0.8 * street[at] + onGround * sun[at];
    target[at] = strength * ((1 - below) * (above * overRoofs + (1 - above) * fronts) + below * ground + glow * sun[at]);
  }
}

/** The light in the street, as the harmonics of docs/architecture.md 7.5: x, y, z and constant for red, green and blue. */
export function outsideLight({ zenith, horizon, street }: HourNow, target: Float32Array): Float32Array {
  for (let colour = 0; colour < 3; colour++) {
    const above = 0.72 * (0.45 * zenith.getComponent(colour) + 0.55 * horizon.getComponent(colour)) + 0.12 * street.getComponent(colour);
    const below = 0.8 * street.getComponent(colour);
    target[colour * 4 + 1] = (above - below) / 2;
    target[colour * 4 + 3] = (above + below) / 2;
  }
  return target;
}

function smooth(share: number): number {
  const t = Math.min(1, Math.max(0, share));
  return t * t * (3 - 2 * t);
}
