// Everything the postie does. Most of it takes less than two seconds: brisk is who they are.
import { clamp, ease } from '../curve.ts';
import { sway } from '../random.ts';
import { CAREFUL, RUN, running, STROLL, WALK, walking } from './gait.ts';
import type { Actor, Move, Moves } from './move.ts';
import { changed, keyed, mixed, pace, plus, REST, type Change, type Key, type Pose } from './pose.ts';
import { during, starting, stopping, type SetOff } from './setoff.ts';

/** At ease: the weight on the left leg, a hand on the strap. */
export const STAND: Pose = {
  ...REST,
  hip: [-0.9, 0, -0.1], pelvis: [0.05, 0, 0.05], chest: [-0.06, 0.03, -0.06], head: [0.02, -0.04, 0.03],
  footL: [-2.9, 0, 0], footR: [3.5, 1.5, 0], toeR: [0, 0.5], strapL: 1, gripL: 1, handR: [3.6, 1, -18.6],
};
/** The same for those who carry nothing */
export const IDLE: Pose = { ...STAND, strapL: 0, gripL: 0, handL: [-3.4, 1.6, -18.4] };

/** Everybody has their own way of doing nothing. */
const RESTS: Record<string, Change> = {
  hang: {},
  hips: { handL: [-3.4, 1.4, -11.4], handR: [3.4, 1.4, -11.4], elbowL: 1.4, elbowR: 1.4, gripL: 1, gripR: 1, chest: [-0.06, -0.03, -0.05] },
  clasped: { handL: [5.4, 8.4, -13.6], handR: [-5.6, 8, -13.2], elbowL: 0.7, elbowR: 0.7, gripL: 0.8, gripR: 0.8 },
  behind: { handL: [5, -7.4, -13.6], handR: [-5, -7, -13.4], elbowL: 0.7, elbowR: 0.7, gripL: 0.8, gripR: 0.8, chest: [-0.04, -0.04, -0.05] },
  thumbs: { handL: [2, 7.6, -8.4], handR: [-2, 7.6, -8.4], elbowL: 1.3, elbowR: 1.3, gripL: 0.9, gripR: 0.9, chest: [-0.05, -0.05, -0.04] },
};
export const resting = (rest: string): Pose => changed(IDLE, RESTS[rest]);

/** breathing, 0 to 1, out at 0 */
export const breathing = (t: number, seconds = 3.4) => 0.5 - 0.5 * Math.cos((t / seconds) * Math.PI * 2);

export function blinking(t: number, seed: number): number {
  const v = ((t * 0.31 + seed * 0.37) % 1 + 1) % 1;
  return v > 0.95 ? 1 : 0;
}

/** Breathes, looks about, shifts the bag. A round takes twelve seconds. */
function idle(base: Pose, bag: boolean) {
  return (t: number, _end: number, { seed }: Actor): Pose => {
    const at = ((t % 12) + 12) % 12;
    const b = breathing(at, 3);
    const some = 0.8 + 0.4 * Math.abs(sway(seed * 1.7));
    const a = during(at, 1.2, 1.6, 3, 3.5) * some;
    const c = during(at, 4.6, 5.1, 6.6, 7.1) * some;
    const hitch = bag ? during(at, 8.6, 8.8, 8.95, 9.3) : 0;
    const eyes = during(at, 1.05, 1.15, 1.5, 1.8) - during(at, 4.45, 4.55, 5, 5.4);
    return plus(base, {
      shrug: 0.28 * b + 1.5 * hitch, chest: [0.16 * (a - c), -0.018 * b - 0.05 * hitch, -0.07 * hitch], head: [0.62 * a - 0.7 * c, 0.03 * b - 0.05 * c + 0.12 * hitch, 0.06 * a - 0.05 * c],
      handR: [0.1 * b, 0.2 * b, 0.25 * b], gaze: [1.1 * eyes, 0], hip: [0.5 * hitch, 0, 0.35 * hitch], blink: at > 0.1 && at < 11.9 ? blinking(t, seed) : 0,
    });
  };
}

// ---------------------------------------------------------------- starting and stopping

const brisk = (spring: number): SetOff => ({ step: (phase) => walking(phase, spring), gait: WALK, walk: 'walk', home: 'stand', ramp: 0.34 });

/** Two quick steps on the spot, while whoever holds the heading turns it. */
export const turning = (base: Pose): Move => ({
  kind: 'once', seconds: 0.4, home: 'stand',
  pose: (t) => {
    const l = Math.max(0, Math.sin((t / 0.2) * Math.PI)) * (t < 0.2 ? 1 : 0);
    const r = Math.max(0, Math.sin(((t - 0.18) / 0.22) * Math.PI)) * (t > 0.18 && t < 0.4 ? 1 : 0);
    const w = during(t, 0, 0.1, 0.26, 0.4);
    return plus(base, { footL: [0, 0, 2 * l], footR: [0, 0, 2 * r], toeL: [-0.25 * l, 0], toeR: [-0.25 * r, 0], hip: [0.9 * l - 0.6 * r, 0, -0.7 * w], head: [0, 0.03 * w, 0], chest: [0, 0.05 * w, 0] });
  },
});

// ---------------------------------------------------------------- single actions, as key poses

const acted = (base: Pose, seconds: number, keys: readonly Key[], more?: (p: Pose, t: number) => Pose): Move => ({
  kind: 'once', seconds, home: 'stand',
  pose: (t) => {
    const p = keyed(base, clamp(t, 0, seconds), [[0, {}], ...keys, [seconds, {}]]);
    return more ? more(p, t) : p;
  },
});

/** Gets into a pose, lives in it, and comes back. `live` adds what moves meanwhile, by the share w of being there. */
const held = (base: Pose, seconds: number, leave: number, there: Change, enter: readonly Key[], exit: readonly Key[], live: (p: Pose, t: number, w: number, who: Actor) => Pose = (p) => p): Move => ({
  kind: 'hold', seconds, leave, home: 'stand',
  pose: (t, end, who) => {
    const from = Math.max(seconds, end);
    if (t >= from) return live(keyed(base, clamp(t - from, 0, leave), [[0, there], ...exit, [leave, {}]]), t, 1 - ease(0, leave * 0.6, t - from), who);
    return live(keyed(base, Math.max(0, t), [[0, {}], ...enter, [seconds, there]]), t, ease(seconds * 0.4, seconds, t), who);
  },
});

const water = acted(STAND, 1.9, [
  // Too fast: over the edge on tiptoe
  [0.13, { strapL: 0, hip: [0, 3.2, 0.8], chest: [0, 0.4, 0], head: [0, 0.3, 0], toeL: [-0.6, 0.2], toeR: [-0.6, 0.3], handL: [-8, 11, -9], handR: [8, 11, -9], gripL: -0.8, gripR: -0.8, brow: 1, gape: 0.6 }, pace.snap],
  // and back, rowing the air
  [0.33, { strapL: 0, hip: [-0.6, -2.4, -1.6], chest: [0.1, -0.42, 0.06], head: [0, 0.5, 0], footR: [3.6, 6.5, 4.6], toeR: [0.55, 0.3], handL: [-14, 1, 9], handR: [16, -2, -1], elbowL: 0.9, elbowR: 0.9, gripL: -1, gripR: -1, brow: 1, gape: 0.9 }, pace.snap],
  [0.52, { strapL: 0, hip: [-0.9, -2, -1.4], chest: [-0.1, -0.36, -0.1], head: [0, 0.5, 0.05], footR: [3.6, 5.6, 3.4], toeR: [0.5, 0.3], handL: [-16, 0, -3], handR: [13, 3, 10], elbowL: 0.9, elbowR: 0.9, gripL: -1, gripR: -1, brow: 1, gape: 0.7 }],
  [0.7, { strapL: 0, hip: [-0.8, -1.4, -1.6], chest: [0.06, -0.22, 0.05], head: [0, 0.5, 0], footR: [3.6, 3.4, 1.4], toeR: [0.3, 0.4], handL: [-14.5, 2, 5], handR: [15, 2, 1], elbowL: 0.9, elbowR: 0.9, gripL: -1, gripR: -1, brow: 1, gape: 0.4 }],
  // Both feet down: that was close. A long look at it.
  [0.92, { strapL: 0, hip: [-0.5, -1.4, -2], chest: [0, 0.16, 0], head: [0, 0.5, 0], handL: [-12, 4, -11], handR: [12, 4, -11], elbowL: 0.7, elbowR: 0.7, gripL: -0.9, gripR: -0.9, brow: 0.8 }],
  [1.42, { strapL: 0, hip: [-0.7, -1.2, -1.2], chest: [0, 0.2, 0.02], head: [0.1, 0.52, 0.08], handL: [-9.5, 4, -14], handR: [9.5, 4, -14], elbowL: 0.6, elbowR: 0.6, gripL: -0.4, gripR: -0.4, brow: 0.5, smile: -0.3 }],
]);

const SHRUG: Change = { strapL: 0, shrug: 2.7, hip: [-0.9, 0, -0.8], chest: [-0.04, -0.06, 0], head: [0.1, 0.02, 0.24], handL: [-12.5, 5, -5.4], handR: [12.5, 5, -5.4], elbowL: 0.35, elbowR: 0.35, gripL: -1, gripR: -1, brow: 1, smile: -0.7 };
const shrug = acted(STAND, 1.55, [
  [0.16, { strapL: 0.3, shrug: -0.8, hip: [-0.9, 0, -1.2], chest: [0, 0.12, 0], head: [0, 0.12, 0], handL: [-4, 5, -16], handR: [4, 4, -17] }],
  [0.4, SHRUG, pace.over],
  [0.95, { ...SHRUG, shrug: 2.3, head: [0.05, 0.02, 0.2] }],
]);

/** One hand forgets to come down. Those with a bag keep the other on its strap. */
export const gazing = (base: Pose): Move => held(base, 0.6, 0.5,
  { ...(base.strapL ? { strapL: 0.9 } : { handL: [-4.6, -1.4, -17.8] as const, gripL: -0.2, elbowL: 0.45 }), elbowR: 0.45, hip: [-0.5, 1.2, -0.6], chest: [0.04, -0.2, 0], head: [0.05, -0.72, 0.03], handR: [6, -2.4, -17.6], gripR: -0.5, brow: 1, gape: 0.5, gaze: [0, 0.6] },
  [[0.16, { gaze: [0, 1], head: [0, -0.1, 0], brow: 0.8 }]], [],
  (p, t, w) => plus(p, { head: [0.16 * w * Math.sin(t * 0.9), 0, 0], hip: [0, 0.25 * w * Math.sin(t * 1.3), 0] }));

const holdHat = held(STAND, 0.34, 0.42,
  { strapL: 0, hatR: 1, gripR: 0.3, hip: [0, -1.2, -4], chest: [0, 0.34, 0.05], head: [0, 0.06, -0.06], shrug: 1.8, footL: [-4.6, -1.6, 0], footR: [4.6, 3, 0], handL: [-9, -2, -13.5], elbowL: 0.6, gripL: -0.6, blink: 0.35, brow: -0.8, smile: -0.5, wind: 95 },
  // Feet apart, one after the other
  [[0.12, { strapL: 0.2, hatR: 0.55, gripR: 0.2, footL: [-3.9, -1, 1.2], shrug: 1.4, wind: 50, hip: [0.6, -0.4, -1.6], chest: [0, 0.16, 0] }], [0.2, { strapL: 0, hatR: 0.9, footL: [-4.6, -1.6, 0], footR: [4.1, 2.4, 1.2], shrug: 1.8, wind: 80, hip: [0, -0.9, -2.8], chest: [0, 0.26, 0], handL: [-8, -1, -14] }]],
  [[0.14, { hatR: 0.9, footL: [-3.6, -0.7, 1.2], footR: [4.6, 3, 0], hip: [0.4, -0.6, -2.4], wind: 40, shrug: 1 }], [0.28, { hatR: 0.4, footR: [4, 2.2, 1.2], hip: [-0.4, -0.2, -1], wind: 15 }]],
  (p, t, w) => plus(p, { hip: [0.3 * w * sway(t * 5), 0, 0.35 * w * sway(t * 4 + 9)], chest: [0.05 * w * sway(t * 3), 0, 0.03 * w * sway(t * 4)], wind: 26 * w * sway(t * 3.1) }));

const lift = held(STAND, 0.26, 0.4,
  { strapL: 0, hip: [0, -0.8, -4.4], chest: [0, 0.16, 0], head: [0, 0.26, 0], footR: [3.5, 1.5, 0], handL: [-12.6, 3, -8.5], handR: [12.6, 3, -8.5], elbowL: 0.9, elbowR: 0.9, gripL: -0.9, gripR: -0.9, knees: 1.6, brow: 0.8, smile: -0.2 }, [], [],
  (p, t, w) => {
    const a = Math.sin(t * 5.2) * w;
    return plus(p, { hip: [1.1 * a, 0, 0.7 * w * Math.sin(t * 7.7)], chest: [0, 0.03 * w * Math.sin(t * 3.7), -0.11 * a], head: [0.25 * w * Math.sin(t * 1.9), 0, 0.08 * a], handL: [0, 0, 3.6 * a], handR: [0, 0, -3.6 * a] });
  });

const SEATED: Change = {
  strapL: 0, gripL: 0.2, seat: 1, umbrella: 1, hip: [0, -3.4, -14.2], pelvis: [0, -0.1, 0], chest: [0, 0.22, 0], head: [0, -0.02, 0.03], footL: [-3.3, 7.5, 0], footR: [3.3, 8.6, 0], toeL: [0, 0.35], toeR: [0, 0.35], knees: 0.8,
  handR: [2.6, 10.4, -6], handL: [1.2, 11.4, -10.6], gripR: 1, elbowR: 0.35, elbowL: 0.3, smile: 0.1,
};
const islet = held(STAND, 2, 1.25, SEATED, [
  // Off with the bag
  [0.3, { strapL: 1, bagR: 0.25, head: [-0.35, 0.3, -0.05], chest: [-0.16, 0.16, -0.06], hip: [-0.4, 0, -1.4] }],
  [0.66, { strapL: 0, bagL: 0.9, bagR: 0.7, gripL: 0.6, gripR: 0.6, seat: 0.55, hip: [0, -0.6, -6.4], chest: [-0.1, 0.62, 0], head: [-0.1, 0.1, 0] }],
  [0.9, { strapL: 0, bagL: 0.5, bagR: 0.6, gripL: 0.6, gripR: 1, seat: 1, hip: [0, -1.4, -8.5], chest: [0, 0.6, 0], head: [0, 0.1, 0], umbrella: 0.02, footL: [-3.1, 2.4, 1], footR: [3.5, 1.5, 0] }],
  // and down on it, feet out, one by one
  [1.16, { ...SEATED, umbrella: 0.15, handR: [3, 9, -7], footR: [3.4, 4.4, 1.2], footL: [-3.3, 6, 0], hip: [0, -3.2, -14.9] }],
  [1.4, { ...SEATED, umbrella: 0.15, handR: [4, 9, 1], head: [0.1, -0.3, 0], footL: [-3.3, 7.5, 0] }],
  [1.66, { ...SEATED, umbrella: 1.06, handR: [3.4, 9.4, -2.5], head: [0, -0.2, 0] }, pace.snap],
], [
  [0.24, { ...SEATED, umbrella: 0.15, handR: [4, 9, 0] }],
  [0.5, { ...SEATED, umbrella: 0.02, handR: [2, 6, -14], footL: [-3.1, 4, 1.4], chest: [0, 0.5, 0], hip: [0, -2.6, -12] }],
  [0.8, { strapL: 0, umbrella: 0, seat: 0.9, bagL: 0.8, bagR: 0.6, hip: [0, -0.8, -6], chest: [0, 0.55, 0], footR: [3.5, 3, 1.2] }],
  [1, { strapL: 0.4, seat: 0.1, bagL: 0.5, hip: [-0.3, 0, -1.5], chest: [-0.06, 0.2, 0] }],
], (p, t, w, { seed }) => {
  const at = t % 9;
  const a = during(at, 3, 3.5, 4.6, 5.1);
  const c = during(at, 6.2, 6.7, 7.6, 8.1);
  const b = breathing(t, 3.6);
  // Is it raining, at least? It is not.
  return plus(p, { head: [w * (0.7 * a - 0.8 * c), w * (0.03 * b - 0.16 * c), 0], shrug: 0.3 * b * w, chest: [0.12 * w * (a - c), -0.02 * b * w, 0.02 * w * Math.sin(t * 0.9)], handL: [-7 * c * w, 1.5 * c * w, 5.5 * c * w], gripL: -1.2 * c * w, blink: w * blinking(t, seed), toeL: [0.35 * w * Math.max(0, Math.sin(t * 4.1)) * a, 0] });
});

/** Height of the haystack that `works` draws */
export const STACK = 42;
const PERCHED: Change = {
  strapL: 0, gripL: 0.8, rise: STACK, hip: [0, -2.4, -19.6], pelvis: [0, -0.2, 0], chest: [0, 0.42, 0], head: [0, 0.24, 0], footL: [-3, 5.5, -1.5], footR: [3, 6.5, -1.5], toeL: [-0.3, 0.1], toeR: [-0.3, 0.1],
  hatR: 1, gripR: 0.3, handL: [-6.5, -1, -15], elbowL: 0.5, brow: 1, smile: -0.8, shrug: 1.4,
};
const haystack = held(STAND, 0.95, 0.8, PERCHED, [
  [0.14, { strapL: 0, hip: [0, -1, -6], chest: [0, 0.5, 0], head: [0, -0.4, 0], handL: [-5, -6, -14], handR: [5, -6, -14], gape: 0.6, brow: 1 }],
  [0.36, { strapL: 0, rise: 17, hip: [0, 0, 1], chest: [0, 0.1, 0], head: [0, -0.5, 0], footL: [-3, 5, 5], footR: [3, -5, 1], toeR: [-0.8, 0.2], handL: [-5, 7, 14], handR: [5, 7, 15], gripL: 0.8, gripR: 0.8, gape: 0.7, brow: 1 }, pace.snap],
  [0.54, { strapL: 0, rise: 31, hip: [0, 0, -2], chest: [0, 0.24, 0], head: [0, -0.3, 0], footL: [-3, -4, 0.5], footR: [3, 5, 5], toeL: [-0.8, 0.2], handL: [-5, 8, 7], handR: [5, 7, 13], gripL: 0.8, gripR: 0.8, brow: 1 }],
  [0.74, { ...PERCHED, hatR: 0.2, rise: STACK + 3, hip: [0, -1, -14], footL: [-3, 3, 1], footR: [3, 4, 2], handR: [7, 2, 2] }],
], [
  [0.16, { strapL: 0, rise: STACK, hip: [0, 1, -12], chest: [0, 0.4, 0], footL: [-3, 5.5, -1.5], footR: [3, 6.5, -1.5], handL: [-8, 0, -10], handR: [8, 0, -10] }],
  [0.4, { strapL: 0, rise: 22, hip: [0, 0, -2], footL: [-3, 3, 2], footR: [3, 1, 0], toeL: [-0.4, 0.2], toeR: [-0.4, 0.2], handL: [-13, 2, 2], handR: [13, 2, 4], gripL: -1, gripR: -1, gape: 0.4 }],
  [0.56, { strapL: 0, rise: 0, hip: [0, -1, -8], chest: [0, 0.5, 0], handL: [-11, 3, -12], handR: [11, 3, -12], elbowL: 0.7, elbowR: 0.7 }, (t) => t * t],
], (p, t, w, { seed }) => plus(p, { shake: 0.4 * w * sway(t * 16), head: [0.3 * w * Math.sin(t * 0.8), 0.05 * w * Math.sin(t * 1.7), 0], blink: w * blinking(t, seed), footL: [0, 0, 1.8 * w * during(t % 5, 2, 2.15, 2.9, 3.3)], footR: [0, 0, 1.8 * w * during(t % 5, 2.05, 2.2, 2.95, 3.3)] }));

const HUG: Change = {
  strapL: 0, hip: [0, -0.4, -2.2], chest: [0, 0.3, 0], head: [0, 0.06, 0], shrug: 2.4, footL: [-2.4, 0, 0], footR: [2.4, 0.6, 0], toeL: [0, -0.1], toeR: [0, -0.1], knees: -0.6,
  handL: [6.5, 7.4, -7.4], handR: [-6.5, 8.6, -8.6], elbowL: 0.4, elbowR: 0.4, gripL: 0.8, gripR: 0.8, brow: -0.4, smile: -0.8,
};
const shiver = held(STAND, 0.5, 0.5, HUG, [[0.25, { ...HUG, footL: [-2.6, 0, 0.9], shrug: 1.6 }]], [[0.26, { ...HUG, footR: [3, 1, 0.9], shrug: 0.8, strapL: 0.4 }]], (p, t, w) => {
  // Hugging, then hands before the mouth and a long breath into them, then hugging again
  const at = t % 4.6;
  const blow = during(at, 1.9, 2.25, 3.7, 4.05) * w;
  const puff = clamp((at - 2.5) / 1.3);
  const cold = w * (1 - 0.7 * blow);
  const bent = changed(p, { mouthL: 1, mouthR: 1, handL: [2, 9, 2], handR: [-2, 9, 2], gripL: 0.2, gripR: 0.2, head: [0, 0.22, 0], gape: 0.3 }, blow);
  return plus({ ...bent, breath: blow > 0.5 && puff > 0 && puff < 1 ? puff : 0 }, { shake: 0.5 * cold * Math.sin(t * 46), shrug: 0.4 * cold * Math.sin(t * 29), hip: [0, 0, 0.5 * w * Math.sin(t * 5.2)], footL: [0, 0, 1.3 * w * Math.max(0, Math.sin(t * 5.2)) * during(at, 0.4, 0.6, 1.5, 1.8)], footR: [0, 0, 1.3 * w * Math.max(0, -Math.sin(t * 5.2)) * during(at, 0.4, 0.6, 1.5, 1.8)] });
});

/** Four careful double steps; in the third a foot goes its own way. */
function onIce(t: number): Pose {
  const phase = t * CAREFUL.beat;
  const at = ((phase % 4) + 4) % 4;
  const slip = during(at, 2.5, 2.6, 2.7, 2.98);
  const small = during(at, 0.55, 0.62, 0.7, 0.85) * 0.4;
  const s = slip + small;
  const base = walking(phase, 0.55, CAREFUL);
  const w = Math.sin(phase * Math.PI * 2);
  const p = changed(base, { handL: [-13.5, 3, -7], handR: [13.5, 3, -7], elbowL: 0.9, elbowR: 0.9, gripL: -0.8, gripR: -0.8, chest: [0.4 * base.chest[0], 0.2, 0], head: [0, 0.2, 0], brow: 0.5, smile: -0.2 });
  return plus(p, {
    hip: [0, -1.4 * slip, -1 - 2.2 * s], chest: [0, -0.34 * s, 0.13 * s], footR: [0, 4.6 * slip + 2 * small, 0], toeR: [0.3 * slip, 0],
    handL: [0, -3 * s, 1.8 * w + 10 * s], handR: [0, 2 * s, -1.8 * w + 7 * s], knees: 1, gape: 0.7 * slip, brow: 0.5 * s,
  });
}

const POSTING: Change = { smile: 0.5 };
const post = acted(STAND, 3.3, [
  [0.26, { strapL: 0.9, bagR: 1, gripR: 0.3, head: [-0.5, 0.38, -0.06], chest: [-0.24, 0.14, -0.07], hip: [-0.5, 0, -0.7] }],
  [0.6, { strapL: 0, bagL: 1, bagR: 0.95, gripR: 0.8, gripL: 0.5, head: [-0.46, 0.42, -0.06], chest: [-0.26, 0.2, -0.07], hip: [-0.5, 0, -0.9] }],
  [0.86, { ...POSTING, strapL: 0.6, letter: 1, gripR: 0.9, handR: [0, 11, -5], elbowR: 0.4, head: [0.04, 0.3, 0.05] }, pace.snap],
  // Right address? Right address.
  [1.2, { ...POSTING, strapL: 1, letter: 1, gripR: 0.9, handR: [-0.6, 10.4, -3.4], elbowR: 0.4, head: [0.06, 0.24, 0.07] }],
  [1.5, { ...POSTING, letter: 1, gripR: 0.9, handR: [-2, 16.4, 1.4], elbowR: 0.4, hip: [-0.5, 1.2, -0.2], chest: [-0.2, 0.1, 0], head: [0.1, 0.02, 0] }],
  [1.72, { ...POSTING, letter: 0, gripR: 0.2, handR: [-2.2, 18, 1.8], elbowR: 0.4, hip: [-0.5, 1.9, -0.2], chest: [-0.24, 0.12, 0], head: [0.1, 0.02, 0] }],
  // Pat, pat.
  [2.02, { ...POSTING, gripR: -0.3, handR: [-1, 13.6, 14], elbowR: 0.6, hip: [-0.5, 1.2, 0.2], chest: [-0.14, 0.02, 0], head: [0.05, -0.06, 0], smile: 0.9 }],
  [2.16, { ...POSTING, gripR: -0.3, handR: [-1, 15, 10.6], elbowR: 0.6, hip: [-0.5, 1.2, 0], chest: [-0.14, 0.08, 0], smile: 0.9 }, (t) => t * t],
  [2.34, { ...POSTING, gripR: -0.3, handR: [-1, 14.2, 13.4], elbowR: 0.6, hip: [-0.5, 1.2, 0.2], chest: [-0.14, 0.03, 0], smile: 0.9 }],
  [2.48, { ...POSTING, gripR: -0.3, handR: [-1, 15, 10.6], elbowR: 0.6, hip: [-0.5, 1.2, 0], chest: [-0.14, 0.08, 0], smile: 0.9, blink: 1 }, (t) => t * t],
  [2.8, { ...POSTING, gripR: -0.1, handR: [0.6, 12.6, 4], elbowR: 0.5, smile: 0.9 }],
]);

const joy = acted(STAND, 1.05, [
  [0.17, { strapL: 0, hip: [0, -1.2, -6.2], chest: [0, 0.46, 0], head: [0, -0.2, 0], handL: [-5, -9, -13], handR: [5, -9, -13], elbowL: 0.95, elbowR: 0.95, smile: 1, footR: [3.3, 0.6, 0] }],
  [0.34, { strapL: 0, rise: 8.5, hip: [0, 0, 1.4], chest: [0, -0.1, 0.05], head: [0, -0.24, 0.08], handL: [-8, -4, 15.6], handR: [9, -3, 16.2], elbowL: 0.95, elbowR: 0.95, gripL: -1, gripR: -1, footL: [-3.6, -3, 2], footR: [3, -2.4, 4.6], toeL: [-0.7, 0.2], toeR: [-0.8, 0.2], smile: 1, gape: 0.7 }, pace.snap],
  [0.48, { strapL: 0, rise: 11, hip: [0, 0, 0.6], chest: [0, -0.12, 0.07], head: [0, -0.26, 0.1], handL: [-9, -5, 15], handR: [10, -4, 15.6], gripL: -1, gripR: -1, footL: [-4.4, -4, 3.4], footR: [3.6, -3.4, 6.2], toeL: [-0.7, 0.3], toeR: [-0.8, 0.3], smile: 1, gape: 0.8 }, pace.snap],
  [0.64, { strapL: 0, rise: 0, hip: [0, -0.8, -3.6], chest: [0, 0.2, 0], head: [0, 0, 0], handL: [-11, 3, 6], handR: [11, 3, 7], gripL: -1, gripR: -1, smile: 1, gape: 0.4 }, (t) => t * t],
  [0.76, { strapL: 0, hip: [0, -0.8, -5], chest: [0, 0.3, 0], handL: [-9, 4, -10], handR: [9, 4, -10], smile: 1 }],
]);

/** With the hand that is not between us and their face; `left`: always with that one, for those who have a rod in the other */
export const waving = (base: Pose, left = false): Move => {
  const [right, other] = [false, true].map((side) => wave(base, side));
  return { ...right, pose: (t, end, who) => mixed(right.pose(t, end, who), other.pose(t, end, who), left ? 1 : ease(0.15, 0.55, Math.cos(who.heading))) };
};
/** On its way up the hand goes past the ribs, not through the shoulder. */
const past = (left: boolean): Change => (left ? { handL: [-8, 7, -7], elbowL: 0.9, strapL: 0 } : { handR: [8, 7, -7], elbowR: 0.9 });
const wave = (base: Pose, left: boolean): Move => held(base, 0.32, 0.36, {
  ...(left ? { handL: [-8.4, 6.4, 12.4] as const, elbowL: 0.9, gripL: -1, strapL: 0 } : { handR: [8.4, 6.4, 12.4] as const, elbowR: 0.9, gripR: -1 }),
  hip: [left ? 0.4 : -1.2, 0, 0], chest: [0.02, -0.03, left ? 0.03 : -0.09], head: [0, -0.08, left ? -0.05 : 0.07], smile: 0.9,
}, [[0.13, past(left)]], [[0.2, past(left)]], (p, t, w) => {
  const v = Math.sin(t * 9.4) * w;
  const hand = [(left ? -4 : 4) * v, 0, -0.9 * Math.abs(v)] as const;
  return plus(p, { ...(left ? { handL: hand } : { handR: hand }), chest: [0, 0, (left ? -0.03 : 0.03) * v] });
});

const loop = (seconds: number, speed: number, pose: Move['pose'], home = 'stand'): Move => ({ kind: 'loop', seconds, speed, pose, home });

export const strolling = (spring: number): Move => loop(1 / STROLL.beat, STROLL.stride * STROLL.beat, (t) => walking(t * STROLL.beat, spring, STROLL));
export const walkingOn = (spring: number): Move => loop(1 / WALK.beat, WALK.stride * WALK.beat, (t) => walking(t * WALK.beat, spring));

export const standing = (base: Pose, bag: boolean): Move => ({ kind: 'loop', seconds: 12, home: 'stand', pose: idle(base, bag) });

export const everybody = (base: Pose, bag: boolean, spring = 1): Moves => ({
  stand: standing(base, bag), walk: walkingOn(spring), run: loop(1 / RUN.beat, RUN.stride * RUN.beat, (t) => running(t * RUN.beat)),
  start: starting(base, brisk(spring)), stop: stopping(base, brisk(spring)), turn: turning(base), wave: waving(base),
});

export const POSTIE_MOVES: Moves = {
  ...everybody(STAND, true),
  water, shrug, lookUp: gazing(STAND), holdHat, lift, islet, haystack, shiver, post, joy,
  ice: loop(4 / CAREFUL.beat, CAREFUL.stride * CAREFUL.beat, onIce),
};

/** What the arms do besides, whatever the legs are at */
export const CARRYING: Readonly<Record<string, (p: Pose, t: number) => Pose>> = {
  lantern: (p, t) => ({ ...changed(p, { handR: [3.4, 11.6, -4.6], elbowR: 0.5, gripR: 1, strapR: 0, bagR: 0 }), lantern: 1, head: [p.head[0], p.head[1] + 0.05, p.head[2]], shrug: p.shrug + 0.2 * Math.sin(t * 2) }),
  sign: (p) => ({ ...changed(p, { handR: [1.2, 9.4, -2], elbowR: 0.3, gripR: 1, handL: [-4, 6, -13.5], strapL: 0 }, 1), sign: 1, chest: [p.chest[0] * 0.4, p.chest[1] + 0.1, p.chest[2] - 0.06], head: [p.head[0], p.head[1], p.head[2] - 0.08] }),
};
