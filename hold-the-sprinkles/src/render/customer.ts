// The customer at Table 7 (docs/SPEC.md, "The diner": "the giant customer at
// Table 7 as a soft silhouette who sometimes lifts the mug"), and what stands on
// the table in front of them: the coffee mug the size of a silo and the napkin
// dispenser. No three.js here: the layout and the pose are numbers. person.ts
// builds the figure from them, seven.ts draws it out of focus into a picture of
// its own, the backdrop shows that picture and the glaze reflects it (glsl.ts,
// tableSeven), and tests/rules/diner.test.ts reads the same numbers.
//
// The giant sits across the room from the Pass, beyond the counter, to the left
// of the window as the Pass looks over the hole, facing the donut: a seated
// figure about a thousand times a person (its mug is the mug of the small
// moment, 40 m in radius and 92 m tall), its chest 1,180 m from the donut's
// middle, its forearms on the table, the mug in front of its right hand and the
// napkin dispenser beside that. One sees that somebody sits there, by their
// hair, their collar and their sleeves; no eyes, no mouth, and all of it as far
// out of focus as the room behind: a silhouette, not a portrait.
//
// Now and then the customer lifts the mug: slowly up to its mouth, holds it
// there, and sets it down again, once every minute and a half or two. With
// reduced motion it sits still. When the drip comes (render/moments.ts), the
// mug leaves the table (it is the mug the giant hand brings over the donut) and
// the right arm reaches out over the counter with it; both come back after the
// moment. While the giant hand takes the plate at the end (render/ending.ts),
// the customer is leaning in to take it: the figure at the table fades out and
// comes back once the hand has gone.

import { R_TUBE } from '../sim/geom.ts';

type V3 = [number, number, number];

/** The counter's top, world y (backdrop.ts COUNTER_Y). */
const TABLE_Y = -R_TUBE - 4.5;

/** Where the customer sits: the azimuth of their chest seen from the donut's middle (radians, atan2(z, x)) and how far off, metres. */
export const SEAT = { az: (160 * Math.PI) / 180, dist: 1180 } as const;

/**
 * The figure, in the giant's own frame: f toward the donut, r to the giant's right, y up from the table's
 * top (metres). Rounded parts have a centre and three half widths (f, r, y); limbs two ends and a radius.
 */
export const FIGURE = {
  torso: { c: [0, 0, 110] as V3, r: [125, 205, 270] as V3 },
  neck: { a: [0, 0, 330] as V3, b: [6, 0, 405] as V3, r: 56 },
  head: { c: [14, 0, 482] as V3, r: [96, 82, 112] as V3 },
  /** Shoulders, and the arms' lengths (shoulder to elbow, elbow to wrist) and radii. */
  shoulder: [-8, 186, 272] as V3,
  upper: 282,
  fore: 268,
  upperR: 54,
  foreR: 48,
  /** The hand: from the wrist this far along the forearm's way, radius. */
  hand: 100,
  handR: 34,
  /** Each wrist at rest on the table (right side; the left mirrors it), and the elbows' bend (out, down). */
  wristRest: [336, 214, 50] as V3,
} as const;

/** The mug: radius and height (render/moments.ts MUG_R and its height), its foot on the table in front of the right of the chest, its handle on its right (toward the right hand). */
export const MUG = { radius: 40, height: 92, at: [420, 104, 0] as V3, handleR: 5.2 } as const;

/**
 * The napkin dispenser, by the right forearm on the window's far side (so that from the donut it never
 * stands in the window): its base's middle, half its depth (toward the donut) and half its width (across),
 * its height, and how round its edges are. Chrome, with a white napkin in the face toward the donut.
 */
export const DISPENSER = { at: [352, 478, 0] as V3, half: [50, 76] as const, height: 172, round: 9 } as const;

/**
 * The lift: the first comes this long after a shift is drawn, the next after a gap drawn between these two
 * (seconds); each takes `up` seconds to bring the mug to the mouth, holds it `hold`, and `down` to set it back.
 * Where the mug goes: its foot's place at the sip (giant's frame) and how far it is tipped toward the mouth.
 */
export const SIP = { first: 40, gap: [80, 130] as const, up: 3.0, hold: 2.4, down: 3.4, at: [196, 18, 342] as V3, tip: 0.85, arc: 70 } as const;

/**
 * How long the mug takes to go from the table, or to come back to it (seconds); the right arm to reach out over
 * the counter with it, or to come back; and the customer to lean in for the plate, or back.
 */
export const FADE = { mug: 0.5, reach: 1.2, figure: 1.5 } as const;

/** The right wrist reached out toward the donut with the mug (giant's frame): the arm all but straight. */
const REACH_WRIST: V3 = [500, 150, 345];
/** ... and the way the hand points there: on toward the donut. */
const REACH_WAY: V3 = [0.96, -0.12, 0.25];

/** The giant's frame in world space: its origin (under the chest, on the table), f toward the donut, r to its right. */
export function seatFrame(): { o: V3; f: V3; r: V3 } {
  const cx = Math.cos(SEAT.az);
  const cz = Math.sin(SEAT.az);
  const f: V3 = [-cx, 0, -cz];
  // right = forward x up
  const r: V3 = [-f[2], 0, f[0]];
  return { o: [SEAT.dist * cx, TABLE_Y, SEAT.dist * cz], f, r };
}

const FRAME = seatFrame();

/** A point of the giant's frame (f, r, y) in world space; written into `w` for a caller that keeps one. */
export function worldOf(p: readonly number[], w: V3 = [0, 0, 0]): V3 {
  const { o } = FRAME;
  worldDir(p, w);
  w[0] += o[0];
  w[1] += o[1];
  w[2] += o[2];
  return w;
}

/** A direction of the giant's frame in world space; written into `w` for a caller that keeps one. */
export function worldDir(p: readonly number[], w: V3 = [0, 0, 0]): V3 {
  const { f, r } = FRAME;
  const a = p[0];
  const b = p[1];
  w[1] = p[2];
  w[0] = f[0] * a + r[0] * b;
  w[2] = f[2] * a + r[2] * b;
  return w;
}

// The sums of the pose. While the mug moves they are done in every frame, so each writes into a point that is kept
// (`o`), and none makes a new one.
/** a + b * k */
const plus = (o: V3, a: readonly number[], b: readonly number[], k = 1): V3 => {
  for (let i = 0; i < 3; i++) o[i] = a[i] + b[i] * k;
  return o;
};
/** From a (k = 0) to b (k = 1). */
const between = (o: V3, a: readonly number[], b: readonly number[], k: number): V3 => {
  for (let i = 0; i < 3; i++) o[i] = a[i] * (1 - k) + b[i] * k;
  return o;
};
const dot = (a: readonly number[], b: readonly number[]): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (o: V3): V3 => {
  const l = Math.sqrt(dot(o, o)) || 1;
  for (let i = 0; i < 3; i++) o[i] /= l;
  return o;
};
const smooth = (x: number): number => {
  const k = x < 0 ? 0 : x > 1 ? 1 : x;
  return k * k * (3 - 2 * k);
};

/**
 * The elbow for a shoulder and a wrist (two bones of lengths a and b), bent toward `pole` (a direction):
 * the arm never stretches or shrinks, whatever the wrist does.
 */
export function elbowFor(s: readonly number[], w: readonly number[], a: number, b: number, pole: readonly number[], o: V3 = [0, 0, 0]): V3 {
  const d = plus(_d, w, s, -1);
  const dl = Math.max(Math.min(Math.sqrt(dot(d, d)), (a + b) * 0.999), Math.abs(a - b) + 1e-3);
  unit(d);
  const along = (a * a - b * b + dl * dl) / (2 * dl);
  const h = Math.sqrt(Math.max(0, a * a - along * along));
  const p = unit(plus(_p, pole, d, -dot(pole, d)));
  return plus(o, plus(o, s, d, along), p, h);
}
const _d: V3 = [0, 0, 0];
const _p: V3 = [0, 0, 0];

/** How far the mug is on its way to the mouth, `s` seconds into a lift: 0 on the table, 1 at the mouth. */
export function sipLift(s: number): number {
  if (!(s > 0)) return 0;
  if (s < SIP.up) return smooth(s / SIP.up);
  if (s < SIP.up + SIP.hold) return 1;
  if (s < SIP.up + SIP.hold + SIP.down) return 1 - smooth((s - SIP.up - SIP.hold) / SIP.down);
  return 0;
}

/** Seconds a lift takes from first move to rest. */
export const SIP_LENGTH = SIP.up + SIP.hold + SIP.down;

/** The pose that is drawn (seven.ts): the right arm (elbow, wrist, the hand's end), the mug (foot, axis, the way its handle points). World space. */
export interface Pose {
  elbow: V3;
  wrist: V3;
  tip: V3;
  mugAt: V3;
  mugAxis: V3;
  mugSide: V3;
}

/** Which way the right elbow bends (giant's frame): down by the side, a little out. */
const POLE: V3 = [-0.35, 0.3, -1];

/** The right arm at rest, in the giant's frame: the wrist, the hand's end, the way the hand points. */
const REST_WAY = unit([0.97, -0.16, -0.02]);
const REST_WRIST: V3 = [...FIGURE.wristRest];
const REST_TIP = plus([0, 0, 0], REST_WRIST, REST_WAY, FIGURE.hand);
/** ... the way it points with the mug at the mouth: in toward it, and up. */
const LIFT_WAY: V3 = [0.2, -0.7, 0.68];
/** ... and the hand's end reached out over the counter. */
const REACH_TIP = plus([0, 0, 0], REACH_WRIST, unit([...REACH_WAY]), FIGURE.hand);
/** The way the mug's handle points, to the giant's right: toward its right hand. */
const SIDE: V3 = [0, 1, 0];

const blankPose = (): Pose => ({ elbow: [0, 0, 0], wrist: [0, 0, 0], tip: [0, 0, 0], mugAt: [0, 0, 0], mugAxis: [0, 0, 0], mugSide: [0, 0, 0] });
const _foot: V3 = [0, 0, 0];
const _axis: V3 = [0, 0, 0];
const _grip: V3 = [0, 0, 0];
const _way: V3 = [0, 0, 0];
const _tip: V3 = [0, 0, 0];
const _wrist: V3 = [0, 0, 0];
const _elbow: V3 = [0, 0, 0];

/**
 * The right arm and the mug for a lift of `k` (0 at rest, 1 at the mouth). The mug's foot goes from its place
 * on the table to before the mouth along an arc, tipping toward the face as it comes; the hand holds the
 * handle and the elbow follows (elbowFor). With `out` (0..1) the arm goes out toward the donut instead: the
 * mug is over the donut then, in the giant hand of the small moment. Written into `o` for a caller that keeps one.
 */
export function poseAt(k: number, out = 0, o: Pose = blankPose()): Pose {
  const e = smooth(k);
  // the foot's way: straight from the table to the sip, raised a little in the middle, in the giant's frame
  between(_foot, MUG.at, SIP.at, e);
  _foot[2] += SIP.arc * Math.sin(Math.PI * e);
  // tipped toward the mouth (the top toward the giant) once it is most of the way up
  const tip = SIP.tip * smooth((e - 0.45) / 0.55);
  _axis[0] = -Math.sin(tip);
  _axis[2] = Math.cos(tip);
  // the hand's end in the handle's loop, its wrist behind it along the way the hand points: forward on the
  // table, then in toward the mouth and up as the mug comes to it
  plus(_grip, plus(_grip, _foot, _axis, MUG.height * 0.55), SIDE, MUG.radius + 16);
  unit(between(_way, REST_WAY, LIFT_WAY, e));
  // at rest the hand lies where it lies on the table; lifting, it goes to the handle and stays on it
  const reach = smooth(k / 0.25);
  between(_tip, REST_TIP, _grip, reach);
  between(_wrist, REST_WRIST, plus(_wrist, _tip, _way, -FIGURE.hand), reach);
  // reached out over the counter
  const r = smooth(out);
  between(_wrist, _wrist, REACH_WRIST, r);
  between(_tip, _tip, REACH_TIP, r);
  worldOf(elbowFor(FIGURE.shoulder, _wrist, FIGURE.upper, FIGURE.fore, POLE, _elbow), o.elbow);
  worldOf(_wrist, o.wrist);
  worldOf(_tip, o.tip);
  worldOf(_foot, o.mugAt);
  worldDir(_axis, o.mugAxis);
  worldDir(SIDE, o.mugSide);
  return o;
}

/** The left arm at rest (fixed): shoulder, elbow, wrist, the hand's end, world space. */
export function leftArm(): { shoulder: V3; elbow: V3; wrist: V3; tip: V3 } {
  const mirror = (p: readonly number[]): V3 => [p[0], -p[1], p[2]];
  const s = mirror(FIGURE.shoulder);
  const w = mirror(REST_WRIST);
  return { shoulder: worldOf(s), elbow: worldOf(elbowFor(s, w, FIGURE.upper, FIGURE.fore, mirror(POLE))), wrist: worldOf(w), tip: worldOf(mirror(REST_TIP)) };
}

/** The right shoulder, world space. */
export function rightShoulder(): V3 {
  return worldOf(FIGURE.shoulder);
}

/** A small generator for the gaps between lifts: the same rhythm every shift. */
function gapOf(n: number): number {
  let x = (Math.imul(n + 1, 2654435761) ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 0x85ebca6b) >>> 0;
  x = (x ^ (x >>> 13)) >>> 0;
  const u = x / 4294967296;
  return SIP.gap[0] + (SIP.gap[1] - SIP.gap[0]) * u;
}

/** A steady ease toward `want`, landing on it exactly (a fade left a hair short would hold the next lift). */
function toward(now: number, want: number, step: number): number {
  if (Math.abs(want - now) <= step + 1e-9) return want;
  return want > now ? now + step : now - step;
}

/**
 * The customer's clock: when they lift the mug, whether the mug is on the table, whether they are at the
 * table at all. Runs on the world's display time (a break holds it); decides nothing in the game.
 */
export class CustomerClock {
  /** Seconds of display time since the shift was drawn. */
  private t = 0;
  /** When the next lift starts, and when the one under way started (-1: none). */
  private nextAt: number = SIP.first;
  private sipFrom = -1;
  private n = 0;
  /**
   * 0..1: the mug on the table (1) or away for the drip (0); the right arm out over the counter with it (1) or
   * not (0); the customer at the table (1) or leaning in for the plate (0).
   */
  mug = 1;
  out = 0;
  figure = 1;
  /** 0..1: how far the mug is on its way to the mouth now. */
  lift = 0;
  /** For tests: lifts begun. */
  sips = 0;

  reset(): void {
    this.t = 0;
    this.nextAt = SIP.first;
    this.sipFrom = -1;
    this.n = 0;
    this.mug = 1;
    this.out = 0;
    this.figure = 1;
    this.lift = 0;
  }

  /** Begin a lift now (staging), unless one is under way. */
  sipNow(): void {
    if (this.sipFrom < 0) this.nextAt = this.t;
  }

  /**
   * dt seconds on. `mugAway`: the small moment has the mug (it leaves the table); `leaning`: the giant hand is
   * out for the plate; `still`: reduced motion (no lift: the customer sits still, the mug on the table).
   */
  update(dt: number, mugAway: boolean, leaning: boolean, still: boolean): void {
    this.t += dt;
    this.mug = toward(this.mug, mugAway ? 0 : 1, dt / FADE.mug);
    this.out = toward(this.out, mugAway ? 1 : 0, dt / FADE.reach);
    this.figure = toward(this.figure, leaning ? 0 : 1, dt / FADE.figure);
    if (this.sipFrom >= 0 && this.t - this.sipFrom >= SIP_LENGTH) this.sipFrom = -1;
    if (this.sipFrom < 0 && this.t >= this.nextAt) {
      if (still || this.mug < 1 || this.out > 0 || this.figure < 1) {
        // not now: look again a little later
        this.nextAt = this.t + 5;
      } else {
        this.sipFrom = this.t;
        this.nextAt = this.t + SIP_LENGTH + gapOf(this.n++);
        this.sips++;
      }
    }
    this.lift = this.sipFrom >= 0 && !still ? sipLift(this.t - this.sipFrom) : 0;
  }
}
