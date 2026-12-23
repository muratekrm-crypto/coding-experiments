// Joss. He has been sitting there for forty years and sees no reason to hurry now.
import { clamp, ease, mix } from '../curve.ts';
import { sway } from '../random.ts';
import { STROLL, WALK, walking } from './gait.ts';
import type { Actor, Move, Moves } from './move.ts';
import { changed, keyed, pace, plus, REST, type Change, type Key, type Pose } from './pose.ts';
import { blinking, breathing, IDLE, waving } from './postie.ts';
import { during, starting, stopping } from './setoff.ts';

const SIT: Pose = {
  ...REST,
  stool: 1, hip: [0, -1.4, -8], pelvis: [0, -0.08, 0], chest: [0, 0.14, 0], head: [0, 0.1, 0], footL: [-4.6, 9.4, 0], footR: [5, 11.6, 0], toeL: [0, 0.3], toeR: [0.12, 0.4], knees: 1.8,
  handR: [-3.4, 11, -10.4], handL: [3, 13.4, -9.4], elbowL: 0.5, elbowR: 0.45, gripL: 1, gripR: 1, rod: [-0.06, 0.42], bow: 0.12, smile: 0,
};

/** Two hours of this and he calls it a morning. */
function calm(t: number, seed: number): Change {
  const at = ((t % 10) + 10) % 10;
  const b = breathing(at, 5);
  const toes = during(at, 3, 3.4, 4.6, 5);
  const look = during(at, 6.4, 7, 8.2, 8.8);
  return {
    shrug: 0.3 * b, chest: [0, -0.02 * b, 0], head: [0.2 * look, 0.02 * b - 0.05 * look, 0], rod: [0, 0.012 * Math.sin(at * 1.2566)], toes: toes * (0.6 + 0.4 * Math.sin(at * 11)),
    blink: at > 0.2 && at < 9.8 ? blinking(t, seed) : 0, handR: [0, 0, 0.2 * b], handL: [0, 0, 0.2 * b],
  };
}

const fishing: Move = { kind: 'loop', seconds: 10, home: 'fish', pose: (t, _e, { seed }) => plus(SIT, calm(t, seed)) };

const scene = (seconds: number, keys: readonly Key[], more: (p: Pose, t: number, who: Actor) => Pose = (p) => p): Move => ({
  kind: 'once', seconds, home: 'fish', pose: (t, _e, who) => more(keyed(SIT, clamp(t, 0, seconds), [[0, {}], ...keys, [seconds, {}]]), clamp(t, 0, seconds), who),
});
const holding = (seconds: number, leave: number, there: Change, enter: readonly Key[], live: (p: Pose, t: number, w: number, who: Actor) => Pose): Move => ({
  kind: 'hold', seconds, leave, home: 'fish',
  pose: (t, end, who) => {
    const from = Math.max(seconds, end);
    if (t >= from) return live(keyed(SIT, clamp(t - from, 0, leave), [[0, there], [leave, {}]]), t, 1 - ease(0, leave * 0.7, t - from), who);
    return live(keyed(SIT, Math.max(0, t), [[0, {}], ...enter, [seconds, there]]), t, ease(seconds * 0.5, seconds, t), who);
  },
});

const PULL: Change = { hip: [0, -2, -8], chest: [-0.1, -0.2, 0], head: [0, 0.16, 0], handR: [-2.4, 10, -4], handL: [3.4, 12, -6.4], rod: [0, 1.05], bow: 0.95, brow: 0.7, toes: 1, footL: [-4.6, 9.4, 0] };
const HOLD: Change = { hip: [0, -1.6, -8], chest: [-0.05, -0.02, 0], rod: [0.1, 1], bow: 0.34, line: 0.12, handR: [-1.4, 10.4, -7], handL: [2, 13, -5], toes: 0.3 };

/** A bite, a strike, the reel, and something out of the water. What it is decides his face. */
const haul = (catchKey: 'fish' | 'boot'): Move => {
  const there = { [catchKey]: 1 } as Change;
  const glad = catchKey === 'fish';
  return scene(8, [
    [0.5, { dip: 3, head: [0, 0.16, 0], brow: 0.5 }],
    [0.7, { dip: 0.4, head: [0, 0.18, 0], brow: 0.8 }],
    [1.02, { dip: 5, head: [0, 0.2, 0], brow: 1, toes: 1, chest: [0, 0.24, 0], hip: [0, -0.8, -8] }],
    [1.2, { ...PULL, dip: 4 }, pace.snap],
    [2, { ...PULL, line: 0.8, dip: 2, chest: [-0.06, -0.08, 0], rod: [0, 0.86], bow: 0.8 }],
    [2.5, { ...PULL, line: 0.62, ...(glad ? {} : { bow: 1.05 }) }],
    [3.1, { ...PULL, line: 0.4, chest: [-0.05, -0.05, 0], rod: [0.02, 0.92], bow: 0.7, ...there }],
    [3.7, { ...HOLD, ...there, head: [0, -0.06, 0], brow: glad ? 0.8 : 0.4 }, pace.over],
    // He looks at it. It looks at him.
    [5.3, { ...HOLD, ...there, head: [0, glad ? -0.1 : 0.02, glad ? 0.1 : 0], brow: glad ? 0.6 : -0.9, smile: glad ? 1 : -1, toes: glad ? 1 : 0 }],
    [5.7, { ...HOLD, ...there, handL: [4, 16, -3], chest: [0.05, 0.12, 0], head: [0, 0.06, 0] }],
    [6.1, { ...HOLD, handL: [-2, 7, -13], chest: [-0.14, 0.2, -0.04], head: [-0.3, 0.3, 0] }],
    // and out again
    [6.6, { line: 0.16, rod: [0.12, 1.5], chest: [0.06, -0.12, 0], handR: [-1, 8.6, -4], handL: [2, 10.5, -4], bow: 0.05 }],
    [7, { line: 1, rod: [-0.05, 0.3], chest: [-0.02, 0.24, 0], bow: 0.22 }, pace.snap],
  ], (p, t) => {
    // The left hand winds the reel.
    const w = during(t, 1.6, 1.8, 3.3, 3.6);
    return plus(p, { handL: [0, 1.4 * w * Math.cos(t * 15), 1.4 * w * Math.sin(t * 15)], bow: 0.12 * w * sway(t * 6), rod: [0.05 * w * sway(t * 4), 0], fish: 0, toes: 0.3 * w * Math.abs(Math.sin(t * 8)) });
  });
};

/** The lake is gone. The float lies in the grass. */
const dry = scene(5.2, [
  [0.4, { brow: 0.8, head: [0, 0.2, 0], gaze: [0, -0.5] }],
  [0.9, { hip: [0, -0.6, -8], chest: [0, 0.4, 0], head: [0, 0.16, 0], brow: 0.8 }],
  [1.9, { hip: [0, -0.6, -8], chest: [0.05, 0.42, 0], head: [0.3, 0.14, 0], brow: 0.6 }],
  [2.4, { rod: [-0.05, 0.62], bow: 0.02, head: [0, 0.2, 0], line: 0.86, brow: 0.2 }],
  [2.6, { rod: [-0.06, 0.46], bow: 0.2, head: [0, 0.2, 0], brow: 0.2 }],
  [2.8, { rod: [-0.05, 0.6], bow: 0.02, head: [0, 0.2, 0], line: 0.88, brow: 0 }],
  // It has come back before.
  [3.4, { shrug: 1.6, chest: [0, 0.06, 0], head: [0, 0.02, 0.1], brow: 0.5, smile: -0.5 }],
  [4.2, { chest: [0, 0.12, 0] }],
]);

const tree = scene(5.4, [
  [0.5, { head: [0.75, 0.05, 0], gaze: [1, 0], brow: 0.4 }],
  [1.3, { head: [0.85, 0.05, 0], brow: 0.6, chest: [0.14, 0.12, 0] }],
  // Up, and up
  [2.2, { head: [0.85, -0.5, 0.06], brow: 1, chest: [0.16, 0, -0.05], gape: 0.35 }],
  [3, { head: [0.8, -0.62, 0.06], brow: 1, chest: [0.16, -0.04, -0.05], gape: 0.35 }],
  [3.5, { head: [0.6, 0.05, 0], brow: 0 }],
  [4.2, { shrug: 1, head: [0.05, 0.08, -0.06] }],
]);

const LOFTY: Change = { hip: [0, -1.6, -8], chest: [0, 0.02, 0], head: [0, 0.3, 0], handL: [-3.4, 1, -14], gripL: 1, elbowL: 0.5, rod: [-0.02, 0.7], bow: 0.05, toes: 1, footL: [-4.6, 7.6, 0.6], footR: [5, 9, 0.6], toeL: [-0.35, 0.2], toeR: [-0.35, 0.2], brow: 0.9, shrug: 1 };
const lifted = holding(0.4, 0.6, LOFTY, [[0.16, { chest: [0, 0.26, 0], brow: 1, shrug: -0.5 }]], (p, t, w) =>
  plus(p, { chest: [0, 0, 0.06 * w * Math.sin(t * 3.4)], hip: [0.5 * w * Math.sin(t * 3.4), 0, 0], rod: [0.06 * w * Math.sin(t * 2.6), 0.08 * w * Math.sin(t * 4.1)], head: [0.3 * w * Math.sin(t * 1.4), 0, 0] }));

const SLEEP: Change = { chest: [0, 0.34, 0.05], head: [0.1, 0.42, 0.14], blink: 1, rod: [-0.1, 0.16], bow: 0.16, handR: [-3, 10, -13], handL: [2.4, 12.4, -11.6], gape: 0.2, smile: 0.2, zed: 1, brow: 0.3 };
const asleep = holding(2.2, 0.9, SLEEP, [
  [0.6, { blink: 0.5, head: [0, 0.2, 0.03] }], [1.2, { ...SLEEP, zed: 0, blink: 1, chest: [0, 0.28, 0], head: [0.05, 0.36, 0.08], gape: 0 }], [1.45, { ...SLEEP, zed: 0, blink: 0.2, head: [0, 0.12, 0], chest: [0, 0.18, 0], gape: 0 }, pace.snap],
], (p, t, w) => {
  const b = breathing(t, 4.4);
  return plus(p, { shrug: 1.1 * b * w, chest: [0, -0.06 * b * w, 0], head: [0, -0.06 * b * w, 0], rod: [0, 0.03 * b * w], gape: 0.22 * b * w });
});

/** He turns his head and looks at whoever is looking at him. Then he goes on fishing. */
const lookOver = scene(3.6, [], (p, t, { heading }) => {
  const turn = Math.atan2(Math.sin(Math.PI / 2 - heading), Math.cos(Math.PI / 2 - heading));
  const most = clamp(turn, -1.35, 1.35);
  const w = during(t, 0.3, 0.75, 2.6, 3.1);
  const nod = during(t, 1.7, 1.85, 1.95, 2.15);
  return plus(p, { gaze: [Math.sign(most) * during(t, 0.1, 0.25, 0.5, 0.8), 0], chest: [most * 0.2 * w, -0.02 * w, 0], head: [most * 0.8 * w, -0.1 * w + 0.16 * nod, 0], brow: 0.5 * w + 0.4 * nod, blink: during(t, 2.3, 2.34, 2.42, 2.46) });
});

// ---------------------------------------------------------------- at the end of the game

const UP: Pose = { ...IDLE, shouldered: 1, line: 0, handR: [-0.6, 9.6, -5], gripR: 1, elbowR: 0.4, stool: 0, smile: 0.6, footL: [-2.9, 0, 0], footR: [3.9, 1.6, 0] };

/** For the first time in forty years. It takes a while. */
const rising: Move = {
  kind: 'once', seconds: 4.6, home: 'fish', next: ['up', 0],
  pose: (t) => {
    const p = keyed(SIT, clamp(t, 0, 4.6), [
      [0, {}],
      [0.8, { line: 0.1, rod: [0, 1.2], bow: 0.05, chest: [0, 0.06, 0], head: [0, -0.04, 0], brow: 0.6 }],
      [1.4, { line: 0, rod: [0, 1.25], bow: 0, footL: [-2.9, 3.4, 0], footR: [4.6, 11.6, 0], chest: [0, 0.3, 0], handL: [-1.4, 13, -12] }],
      // Hands on knees, and one, and two
      [2, { line: 0, rod: [0, 1.25], bow: 0, footL: [-2.9, 3.4, 0], footR: [4.4, 4.6, 0], hip: [0, 0.4, -8], chest: [0, 0.66, 0], head: [0, -0.2, 0], handL: [-1.4, 12, -13.4] }],
      [2.25, { line: 0, rod: [0, 1.25], bow: 0, footL: [-2.9, 3.4, 0], footR: [4.4, 4.6, 0], hip: [0, 1, -7.4], chest: [0, 0.6, 0], head: [0, -0.2, 0], handL: [-1.4, 12, -13.4], brow: -0.8 }],
      [2.5, { line: 0, rod: [0, 1.25], bow: 0, footL: [-2.9, 3.4, 0], footR: [4.4, 4.6, 0], hip: [0, 0.6, -8], chest: [0, 0.7, 0], head: [0, -0.2, 0], handL: [-1.4, 12, -13.4], brow: -0.8 }],
      [3.2, { line: 0, rod: [0, 1.2], bow: 0, footL: [-2.9, 3.4, 0], footR: [4.4, 4.6, 0], hip: [0, 3.6, -2.4], chest: [0, 0.5, 0], head: [0, -0.24, 0], handL: [-3, 7, -16], brow: 0.4, toes: 1 }, pace.heavy],
      // A hand in the small of the back
      [3.8, { line: 0, rod: [0, 1.2], bow: 0, footL: [-2.9, 3.4, 0], footR: [4.4, 4.6, 0], hip: [0, 4.4, 0], chest: [0, -0.26, 0], head: [0, -0.16, 0], handL: [-1, -6.4, -13], elbowL: 1, blink: 1 }],
      [4.6, BEFORE],
    ]);
    return p;
  },
};
/** He stands where he got up, a step before the stool. */
const BEFORE: Pose = { ...UP, stool: 1, footL: [-2.9, 3.4, 0], footR: [4.4, 4.6, 0], hip: [-0.4, 4, 0] };
const idling = (base: Pose, home: string): Move => ({ kind: 'loop', seconds: 10, home, pose: (t, _e, { seed }) => plus(base, { ...calm(t, seed), rod: [0, 0], handL: [0, 0, 0] }) });

const stepping = (phase: number, gait: typeof WALK, spring: number, stiff: number): Pose => {
  const w = walking(phase, spring, gait);
  return { ...changed(w, { handR: [-0.6, 9.6, -5], gripR: 1, elbowR: 0.4 }), chest: [w.chest[0] * 0.5, w.chest[1] + 0.06 * stiff, w.chest[2] - 0.1 * stiff * Math.cos(phase * 6.2832)], shouldered: 1, line: 0, stool: 0, smile: mix(0.8, 0.3, stiff) };
};
const OLD = { ...WALK, beat: WALK.beat / 1.15 };
/** Slowly at first: hips that have forgotten how */
const ambling = (phase: number) => stepping(phase, STROLL, 0.7, 1);
/** and then quite like anybody */
const going = (phase: number) => stepping(phase, OLD, 1, 0.2);
const slow = { step: ambling, gait: STROLL, walk: 'amble', home: 'stand', ramp: 0.74 };
const spry = { step: going, gait: OLD, walk: 'walk', home: 'stand', ramp: 0.38 };
const by = ({ step, gait: { stride, beat } }: typeof slow): Move => ({ kind: 'loop', seconds: 1 / beat, home: 'stand', speed: stride * beat, pose: (t) => step(t * beat) });

/** From `leave` on the stool is no longer his: it stays where it is, and `drawStool` draws it. */
export const ANGLER_MOVES: Moves = {
  fish: fishing, catch: haul('fish'), boot: haul('boot'), dry, tree, lifted, asleep, lookOver, rise: rising, up: idling(BEFORE, 'up'),
  leave: starting(BEFORE, { ...slow, home: 'up', lead: 0.5 }), amble: by(slow), halt: stopping(UP, slow),
  stand: idling(UP, 'stand'), start: starting(UP, spry), walk: by(spry), stop: stopping(UP, spry), wave: { ...waving(UP, true), home: 'stand' },
};
