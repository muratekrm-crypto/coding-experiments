// Walking. Everything here follows from one number: how far round the double step they are. The caller moves the
// anchor by `stride` in that time, and a foot that bears weight goes back by just as much, so it stands still on the land.
import { clamp, ease, mix } from '../curve.ts';
import { REST, type Pose } from './pose.ts';
import type { V3 } from './space.ts';

export interface Gait {
  /** units forward in one double step */
  stride: number;
  /** the share of it a foot spends on the ground */
  stance: number;
  /** double steps a second */
  beat: number;
}
export const WALK: Gait = { stride: 38, stance: 0.57, beat: 1.6 };
export const RUN: Gait = { stride: 80, stance: 0.33, beat: 2.35 };
export const STROLL: Gait = { stride: 30, stance: 0.62, beat: 0.8 };
export const CAREFUL: Gait = { stride: 19, stance: 0.66, beat: 1.05 };

const TAU = Math.PI * 2;
const frac = (v: number) => v - Math.floor(v);

/** One foot: where it is from the anchor, how high, how its toes point. It touches down at 0. */
function foot(p: number, { stride, stance }: Gait, lift: number, roll: number): { f: number; u: number; toe: number } {
  const a = (stride * stance) / 2;
  if (p < stance) {
    const q = p / stance;
    return { f: a - stride * p, u: 0, toe: q < 0.2 ? 0.42 * roll * (1 - ease(0, 0.2, q)) : -0.95 * roll * ease(0.56, 1.05, q) };
  }
  const q = (p - stance) / (1 - stance);
  // It leaves and lands with the speed of the ground, so there is no jerk at either end.
  const v = (-stride * (1 - stance)) / (2 * a);
  const s = v * (q - 3 * q * q + 2 * q * q * q) + q * q * (3 - 2 * q);
  return { f: -a + 2 * a * s, u: lift * Math.sin(Math.PI * Math.pow(q, 0.8)) * (1 - 0.25 * q), toe: roll * (q < 0.5 ? mix(-0.95 * ease(0.56, 1.05, 1), -0.3, q * 2) : mix(-0.3, 0.42, (q - 0.5) * 2)) };
}

const swing = (angle: number, long: number, side: number): V3 => [side * (2.2 - 1.6 * Math.max(0, Math.sin(angle))), Math.sin(angle) * long + 0.8, -Math.cos(angle) * long];

/** `phase` 0: the left heel touches down. 0.28: they stand on the left foot and the right one passes. */
export function walking(phase: number, spring = 1, gait = WALK): Pose {
  const at = frac(phase);
  const L = foot(at, gait, 3 * spring, 1);
  const Rr = foot(frac(at + 0.5), gait, 3 * spring, 1);
  const mid = gait.stance / 2;
  const c = Math.cos(TAU * at);
  const late = Math.cos(TAU * at - 0.35);
  const over = Math.cos(TAU * (at - mid));
  const bob = Math.cos(2 * TAU * (at - mid));
  const reach = gait.stride / 38;
  const left = -late * 0.62 * reach + 0.1;
  const right = late * 0.62 * reach + 0.1;
  return {
    ...REST,
    hip: [-1.1 * over, 0.5, -0.75 + 0.95 * bob * spring],
    pelvis: [0.14 * c, 0.03, 0.045 * over],
    chest: [-0.36 * c, 0.085, -0.03 * over],
    head: [0.2 * c, -0.07 + 0.035 * Math.cos(2 * TAU * (at - mid) - 0.7), 0],
    footL: [-2.9, L.f, L.u], footR: [2.9, Rr.f, Rr.u], toeL: [L.toe, 0.16], toeR: [Rr.toe, 0.16],
    handL: swing(left, 17.6 - 2 * Math.max(0, left), -1), handR: swing(right, 17.6 - 2 * Math.max(0, right), 1),
    pace: gait.stride * gait.beat,
  };
}

export function running(phase: number, gait = RUN): Pose {
  const at = frac(phase);
  const L = foot(at, gait, 8.5, 1.25);
  const Rr = foot(frac(at + 0.5), gait, 8.5, 1.25);
  const mid = gait.stance / 2;
  const c = Math.cos(TAU * at - 0.2);
  const over = Math.cos(TAU * (at - mid));
  const bob = -Math.cos(2 * TAU * (at - mid));
  const arm = (v: number, s: number): V3 => [s * mix(4, -2.6, clamp((v + 1) / 2)), mix(-5.5, 11, (v + 1) / 2), mix(-12, -6, (v + 1) / 2) - 2.6 * (1 - v * v)];
  return {
    ...REST,
    hip: [-0.8 * over, 1, 0.1 + 1.9 * bob],
    pelvis: [0.2 * c, 0.1, 0.05 * over],
    chest: [-0.5 * c, 0.24, -0.03 * over],
    head: [0.28 * c, -0.26 - 0.05 * bob, 0],
    footL: [-2.4, L.f + 1, L.u], footR: [2.4, Rr.f + 1, Rr.u], toeL: [L.toe, 0.08], toeR: [Rr.toe, 0.08],
    handL: arm(-c, -1), handR: arm(c, 1), gripL: 0.8, gripR: 0.8, elbowL: 0.4, elbowR: 0.4,
    pace: gait.stride * gait.beat, gape: 0.12,
  };
}
