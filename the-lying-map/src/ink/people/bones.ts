// From a pose to joints in space.
import { clamp, mix } from '../curve.ts';
import type { Look } from './look.ts';
import type { Pose } from './pose.ts';
import { add, at, bent, between, DOWN, GROUND, ring, standing, turned, unit, way, type Frame, type Ring, type V3 } from './space.ts';

/** Measures of a person of size 1, in units */
export const ANKLE = 3;
const SHIN = 11.4;
const THIGH = 12;
const HIP = 25.7;
const WAIST = 29;
const SHOULDER = 40.6;
const NECK = 43;
const UPPER = 9.8;
const FORE = 9;
/** From the ankle to the ball of the foot, and back to the heel */
export const BALL = 3.4;
export const HEEL = -2.2;

export type Pair<T> = readonly [left: T, right: T];

export interface Bones {
  look: Look;
  pose: Pose;
  /** units to a unit of the measures above */
  k: number;
  heading: number;
  ground: Frame;
  hips: Frame;
  /** at the waist, looking the way the chest looks */
  chest: Frame;
  /** at the top of the neck; the head's middle is above it */
  head: Frame;
  shoulder: Pair<V3>;
  elbow: Pair<V3>;
  wrist: Pair<V3>;
  hip: Pair<V3>;
  knee: Pair<V3>;
  /** at the ankle, pointing where the toes point */
  foot: Pair<Frame>;
  /** where the foot bears: the ball or the heel when it rolls */
  sole: Pair<V3>;
  /** the satchel: its middle, looking away from the body */
  bag: Frame;
}

/** A spot on the picture's ground. It is steeper than the figure, so steps towards us drop further down. */
const grounded = (p: V3): V3 => [p[0], p[1], p[2] - p[1] * (GROUND - DOWN)];

export function bones(look: Look, pose: Pose, heading: number): Bones {
  const k = look.size;
  const level = standing(heading);
  const ground = { ...level, o: [pose.shake * k * 0.6, 0, pose.rise * k] as V3 };
  const legs = look.legs;
  const hipHeight = (HIP - ANKLE) * legs + ANKLE;
  const hips = turned(ground, pose.pelvis[0], pose.pelvis[1], pose.pelvis[2], at(ground, pose.hip[0] * k, pose.hip[1] * k, (hipHeight + pose.hip[2]) * k));
  const waist = at(hips, 0, 0, (WAIST - HIP) * k);
  const chest = turned(hips, pose.chest[0], pose.chest[1] + look.stoop, pose.chest[2], waist);
  const neck = at(chest, 0, look.stoop * 5 * k, (NECK - WAIST) * k);
  // The head keeps its own counsel: a bent back does not bend the look.
  const head = turned(chest, pose.head[0], pose.head[1] - look.stoop * 0.85, pose.head[2], neck);

  const wide = 6.5 * look.shoulders;
  const shoulder = ([-1, 1] as const).map((s) => at(chest, s * wide * k, 0, (SHOULDER - WAIST + pose.shrug) * k)) as unknown as Pair<V3>;

  const side = -1;
  const bagOut = 8.2 * look.girth + 1.4;
  const hung = turned(hips, side * 2.05, 0.06, 0, at(hips, side * bagOut * 0.82 * k, -bagOut * 0.62 * k, -2.2 * k));
  const bag = pose.seat > 0 ? seated(hung, ground, pose.seat, k) : hung;

  const brim = (s: number) => at(head, s * 6.6 * look.head * k, -0.6 * k, (look.hat === 'straw' ? 12 : 14.4) * look.head * k);
  const lips = (s: number) => at(head, s * 2.1 * k, 9 * look.head * k, 2.4 * k);
  const strap = at(chest, 1 * k, 7.4 * look.girth * k, 4.6 * k);
  const flap = add(bag.o, way(bag, 0, 2.4 * k, 3.8 * k));
  const hands = ([0, 1] as const).map((i): V3 => {
    const s = i ? 1 : -1;
    const L = !i;
    let h = at({ ...chest, o: shoulder[i] }, ...((L ? pose.handL : pose.handR).map((v) => v * k) as unknown as [number, number, number]));
    h = between(h, brim(s), clamp(L ? pose.hatL : pose.hatR));
    h = between(h, lips(s), clamp(L ? pose.mouthL : pose.mouthR));
    h = between(h, strap, clamp(L ? pose.strapL : pose.strapR));
    return between(h, flap, clamp(L ? pose.bagL : pose.bagR));
  }) as unknown as Pair<V3>;
  const elbow = ([0, 1] as const).map((i): V3 => {
    const s = i ? 1 : -1;
    const out = i ? pose.elbowR : pose.elbowL;
    return bent(shoulder[i], hands[i], UPPER * k, FORE * k, way(chest, s * (0.15 + out), -1 + 0.8 * out, -0.35 - 0.5 * out));
  }) as unknown as Pair<V3>;

  const hip = ([-1, 1] as const).map((s) => at(hips, s * 3.1 * look.girth * k, 0, 0)) as unknown as Pair<V3>;
  const feet = ([0, 1] as const).map((i) => {
    const s = i ? 1 : -1;
    const [r, f, u] = i ? pose.footR : pose.footL;
    const [pitch, out] = i ? pose.toeR : pose.toeL;
    const base = turned(level, s * out);
    // Feet do not tremble with the rest.
    const spot = at({ ...level, o: [0, 0, pose.rise * k] }, r * k, f * k, u * k);
    // It rolls over the ball when the heel comes up, over the heel when the toes do.
    const pivot = pitch < 0 ? BALL : HEEL;
    const bears = at({ ...base, o: spot }, 0, pivot * k, 0);
    const rolled = turned(base, 0, -pitch, 0, bears);
    const ankle = at(rolled, 0, -pivot * k, ANKLE * k);
    return { frame: { ...rolled, o: grounded(ankle) } as Frame, bears: grounded(bears) };
  });
  const foot = [feet[0].frame, feet[1].frame] as const;
  const sole = [feet[0].bears, feet[1].bears] as const;
  const knee = ([0, 1] as const).map((i): V3 => {
    const s = i ? 1 : -1;
    const toes = foot[i].f;
    const pole = unit(add(add([toes[0], toes[1], 0], hips.f, 1.2), hips.r, s * (0.12 + pose.knees * 0.1)));
    return bent(hip[i], foot[i].o, THIGH * legs * k, SHIN * legs * k, add(pole, [0, 0, 1], 0.25));
  }) as unknown as Pair<V3>;
  return { look, pose, k, heading, ground, hips, chest, head, shoulder, elbow, wrist: hands, hip, knee, foot, sole, bag };
}

/** The satchel stood on the ground to be sat on */
function seated(hung: Frame, ground: Frame, t: number, k: number): Frame {
  const o = at(ground, 0, -3.4 * k, 4.4 * k);
  const down = turned(ground, 0, 0, 0, o);
  const m = (a: V3, b: V3) => unit(between(a, b, t));
  return { o: between(hung.o, down.o, t), r: m(hung.r, down.r), f: m(hung.f, down.f), u: m(hung.u, down.u) };
}

/** Cross-cuts of the trunk from the neck to the hem. `lag` is how far the hem trails behind the hips. */
export function trunk(b: Bones, lag: V3): Ring[] {
  const { look, pose, k, chest, hips, knee, foot, hip } = b;
  const g = look.girth;
  const s = look.shoulders;
  const up = (u: number) => (u - WAIST) * k;
  const lift = pose.shrug * k;
  const belly = Math.max(0, g - 1) * 4;
  const rings = [
    ring(chest, 0, 0, up(NECK + 0.4) + lift * 0.4, 3.5 * k, 3.3 * k),
    ring(chest, 0, 0, up(41.9) + lift, 6.3 * s * k, 4 * k),
    ring(chest, 0, 0.1 * k, up(38.6) + lift * 0.7, 7.9 * s * k, 4.9 * g * k),
    ring(chest, 0, (0.4 + belly * 0.3) * k, up(34), 7.2 * mix(s, g, 0.5) * k, 5.2 * g * k),
    ring(chest, 0, (0.2 + belly * 0.5) * k, up(WAIST + 0.6), 6.2 * g * k, 4.9 * g * k),
    ring(hips, 0, belly * 0.3 * k, -0.2 * k, 7.3 * g * k, 5.7 * g * k),
  ];
  const full = look.hem;
  // A coat ends above the ground, whoever sits down in it.
  const drop = Math.min(full * k, Math.max(1.5 * k, hips.o[2] - 1.8 * k));
  if (full > 3) {
    for (const t of full > 14 ? [0.45, 1] : [0.5, 1]) {
      const u = -drop * t;
      // Legs push the cloth out before and behind.
      let front = 0;
      let back = 0;
      let right = 0;
      let left = 0;
      for (const i of [0, 1] as const) {
        const depth = u;
        const chain = [hip[i], knee[i], foot[i].o];
        const rel = chain.map((p): V3 => [
          (p[0] - hips.o[0]) * hips.r[0] + (p[1] - hips.o[1]) * hips.r[1] + (p[2] - hips.o[2]) * hips.r[2],
          (p[0] - hips.o[0]) * hips.f[0] + (p[1] - hips.o[1]) * hips.f[1] + (p[2] - hips.o[2]) * hips.f[2],
          (p[0] - hips.o[0]) * hips.u[0] + (p[1] - hips.o[1]) * hips.u[1] + (p[2] - hips.o[2]) * hips.u[2],
        ]);
        let j = 0;
        while (j < 1 && rel[j + 1][2] > depth) j++;
        const part = clamp((rel[j][2] - depth) / (rel[j][2] - rel[j + 1][2] || 1));
        const p = between(rel[j], rel[j + 1], part);
        front = Math.max(front, p[1]);
        back = Math.min(back, p[1]);
        right = Math.max(right, p[0]);
        left = Math.min(left, p[0]);
      }
      const spare = 3.1 * k;
      const most = 10.5 * k;
      const F = Math.min(most, Math.max((5.6 * g + look.flare * t) * k, front + spare));
      const B = Math.min(most, Math.max((5.6 * g + look.flare * t) * k, -back + spare));
      const R = Math.max((7 * g + look.flare * t) * k, right + spare);
      const Q = Math.max((7 * g + look.flare * t) * k, -left + spare);
      const o = ring(hips, (R - Q) / 2, (F - B) / 2, u, (R + Q) / 2, (F + B) / 2);
      rings.push({ ...o, c: add(o.c, lag, t) });
    }
  } else rings.push(ring(hips, 0, belly * 0.2 * k, -full * k, (6.9 * g + look.flare) * k, (5.5 * g + look.flare) * k));
  return rings;
}
