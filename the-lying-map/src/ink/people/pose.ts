// A pose is a list of numbers, so that any two can be mixed: that is what makes every movement join every other.
import { clamp } from '../curve.ts';
import type { V3 } from './space.ts';

/**
 * Measures are those of a grown person 62 units tall; others are scaled. Directions are the person's own: to their
 * right, forward, up. Angles in radians: turned to the right, bent forward, leaned to the right are positive.
 */
export const REST = {
  /** the whole figure off the ground: a hop, a haystack */
  rise: 0,
  /** the pelvis, from where it is when they stand */
  hip: [0, 0, 0] as V3,
  /** the pelvis: turned, bent, leaned */
  pelvis: [0, 0, 0] as V3,
  /** the chest, against the pelvis */
  chest: [0, 0.03, 0] as V3,
  /** the head, against the chest */
  head: [0, -0.03, 0] as V3,
  /** shoulders pulled up, units */
  shrug: 0,
  /** Where the foot would stand if it were flat, from the anchor */
  footL: [-3.1, 0, 0] as V3,
  footR: [3.1, 0, 0] as V3,
  /** toe up is positive; how far it points outward */
  toeL: [0, 0.3] as readonly [number, number],
  toeR: [0, 0.3] as readonly [number, number],
  /** knees apart, units */
  knees: 0,
  /** hands, from their shoulder, in the chest's directions; an arm is 21 long */
  handL: [-3.8, 1.8, -18.4] as V3,
  handR: [3.8, 1.8, -18.4] as V3,
  /** elbows: 0 behind, 1 out to the side */
  elbowL: 0.45,
  elbowR: 0.45,
  /** 0 a loose hand, 1 a fist round something, -1 spread fingers */
  gripL: 0,
  gripR: 0,
  /** 1: the hand is on the hat's brim, whatever `hand` says */
  hatL: 0,
  hatR: 0,
  /** 1: the hand is before the mouth */
  mouthL: 0,
  mouthR: 0,
  /** 1: the hand holds the satchel's strap at the chest */
  strapL: 0,
  strapR: 0,
  /** 1: the hand is at the satchel's flap */
  bagL: 0,
  bagR: 0,

  /** closed eyes */
  blink: 0,
  /** where the eyes go: to their right, up */
  gaze: [0, 0] as readonly [number, number],
  /** brows up, or down when negative */
  brow: 0,
  /** corners of the mouth */
  smile: 0.35,
  /** open mouth */
  gape: 0,

  /** how fast they go forward, units a second: moves cloth and bag */
  pace: 0,
  /** the wind, across the picture, units a second */
  wind: 3,
  /** a tremble of cold or fright, units */
  shake: 0,

  // Things, 0 away, 1 all there
  letter: 0,
  umbrella: 0,
  lantern: 0,
  sign: 0,
  /** the satchel, from the hip (0) to the ground as a seat (1) */
  seat: 0,
  /** white breath in the cold: age of the puff, 0 none */
  breath: 0,

  // The Angler's things
  /** 0 the rod lies in the hands as when fishing, 1 carried over the shoulder */
  shouldered: 0,
  /** the rod's angle: to the right of straight ahead, up */
  rod: [0, 0.5] as readonly [number, number],
  /** bend of the rod under a load */
  bow: 0.1,
  /** how much line is out: 1 to the float, 0 wound up to the tip */
  line: 1,
  /** the float dips */
  dip: 0,
  /** what hangs on the hook: 1 there */
  fish: 0,
  boot: 0,
  /** the rod laid across the knees */
  laid: 0,
  /** wriggling toes */
  toes: 0,
  /** snores */
  zed: 0,
  /** the stool under him, 1 there */
  stool: 0,
};

export type Pose = typeof REST;
export type Change = Partial<Pose>;

const KEYS = Object.keys(REST) as (keyof Pose)[];

export function mixed(a: Pose, b: Pose, t: number): Pose {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const out: Record<string, unknown> = {};
  for (const key of KEYS) {
    const p = a[key];
    const q = b[key];
    out[key] = typeof p === 'number' ? p + ((q as number) - p) * t : p === q ? p : (p as readonly number[]).map((v, i) => v + ((q as readonly number[])[i] - v) * t);
  }
  return out as Pose;
}

/** `base` with some of it changed by the share t */
export const changed = (base: Pose, change: Change, t = 1): Pose => (t <= 0 ? base : mixed(base, { ...base, ...change }, t));

/** What is added on top: a breath, a nod, a sway. Numbers are summed. */
export function plus(base: Pose, more: Change, k = 1): Pose {
  const out: Record<string, unknown> = { ...base };
  for (const [key, v] of Object.entries(more)) {
    const p = base[key as keyof Pose];
    out[key] = typeof p === 'number' ? p + (v as number) * k : (p as readonly number[]).map((x, i) => x + (v as readonly number[])[i] * k);
  }
  return out as Pose;
}

/** How a key pose is reached */
export const pace = {
  soft: (t: number) => t * t * (3 - 2 * t),
  /** quick away, slow home: something light */
  snap: (t: number) => 1 - Math.pow(1 - t, 3),
  /** slow away: something heavy, or a wind-up */
  heavy: (t: number) => t * t * t * (t * (6 * t - 15) + 10),
  /** goes past and comes back */
  over: (t: number) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2),
  even: (t: number) => t,
};

export type Key = readonly [time: number, change: Change, how?: (t: number) => number];

/** Key poses on a time line, each written as what differs from `base`. */
export function keyed(base: Pose, t: number, keys: readonly Key[]): Pose {
  let i = 0;
  while (i < keys.length && keys[i][0] <= t) i++;
  const full = (k: Key): Pose => ({ ...base, ...k[1] });
  if (i === 0) return full(keys[0]);
  if (i === keys.length) return full(keys[i - 1]);
  const [a, b] = [keys[i - 1], keys[i]];
  return mixed(full(a), full(b), (b[2] ?? pace.soft)(clamp((t - a[0]) / (b[0] - a[0]))));
}
