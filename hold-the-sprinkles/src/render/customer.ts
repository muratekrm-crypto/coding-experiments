// The customer at Table 7 (docs/SPEC.md, "The diner": "the giant customer at
// Table 7 as a soft silhouette who sometimes lifts the mug"), and what stands on
// the table in front of them: the coffee mug the size of a silo and the napkin
// dispenser. No three.js here: the layout and the pose are numbers, the
// backdrop draws them (glsl.ts, tableSeven; backdrop.ts) and the glaze reflects
// the same (envColor), and tests/rules/diner.test.ts reads the same numbers.
//
// The giant sits across the room from the Pass, beyond the counter, to the left
// of the window as the Pass looks over the hole, facing the donut: a seated
// figure about a thousand times a person (its mug is the mug of the small
// moment, 40 m in radius and 92 m tall), its chest 1,180 m from the donut's
// middle, its forearms on the table, the mug in front of its right hand and the
// napkin dispenser beside that. It is drawn as soft shapes (capsules and
// ellipsoids, a cylinder for the mug, a box for the dispenser) with blurred
// edges, in the room's light and haze: a shape, not a portrait.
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
 * top (metres). Ellipsoids have a centre and three radii (f, r, y); capsules two ends and a radius.
 */
export const FIGURE = {
  torso: { c: [0, 0, 110] as V3, r: [125, 205, 270] as V3 },
  neck: { a: [0, 0, 330] as V3, b: [6, 0, 405] as V3, r: 56 },
  head: { c: [14, 0, 482] as V3, r: [96, 82, 112] as V3 },
  /** Shoulders, and the arms' lengths (shoulder to elbow, elbow to wrist) and radii. */
  shoulder: [-10, 205, 312] as V3,
  upper: 282,
  fore: 268,
  upperR: 60,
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

/** The edges' blur, as an angle (radians): the figure, and the things on the table. Out of focus, never sharp. */
export const BLUR = { figure: 0.007, things: 0.004 } as const;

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

/** A point of the giant's frame (f, r, y) in world space. */
export function worldOf(p: readonly number[]): V3 {
  const { o, f, r } = FRAME;
  return [o[0] + f[0] * p[0] + r[0] * p[1], o[1] + p[2], o[2] + f[2] * p[0] + r[2] * p[1]];
}

/** A direction of the giant's frame in world space. */
export function worldDir(p: readonly number[]): V3 {
  const { f, r } = FRAME;
  return [f[0] * p[0] + r[0] * p[1], p[2], f[2] * p[0] + r[2] * p[1]];
}

const sub = (a: readonly number[], b: readonly number[]): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: readonly number[], b: readonly number[]): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: readonly number[], k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: readonly number[], b: readonly number[]): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: readonly number[]): number => Math.hypot(a[0], a[1], a[2]);
const norm = (a: readonly number[]): V3 => scale(a, 1 / (len(a) || 1));
const smooth = (x: number): number => {
  const k = x < 0 ? 0 : x > 1 ? 1 : x;
  return k * k * (3 - 2 * k);
};

/**
 * The elbow for a shoulder and a wrist (two bones of lengths a and b), bent toward `pole` (a direction):
 * the arm never stretches or shrinks, whatever the wrist does.
 */
export function elbowFor(s: readonly number[], w: readonly number[], a: number, b: number, pole: readonly number[]): V3 {
  let d = sub(w, s);
  let dl = len(d);
  const most = (a + b) * 0.999;
  if (dl > most) dl = most;
  if (dl < Math.abs(a - b) + 1e-3) dl = Math.abs(a - b) + 1e-3;
  d = norm(d);
  const along = (a * a - b * b + dl * dl) / (2 * dl);
  const h = Math.sqrt(Math.max(0, a * a - along * along));
  const p = norm(sub(pole, scale(d, dot(pole, d))));
  return add(add(s, scale(d, along)), scale(p, h));
}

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

/** The pose the backdrop draws: the right arm (elbow, wrist, the hand's end), the mug (foot, axis, the way its handle points). World space. */
export interface Pose {
  elbow: V3;
  wrist: V3;
  tip: V3;
  mugAt: V3;
  mugAxis: V3;
  mugSide: V3;
}

/**
 * The right arm and the mug for a lift of `k` (0 at rest, 1 at the mouth). The mug's foot goes from its place
 * on the table to before the mouth along an arc, tipping toward the face as it comes; the hand holds the
 * handle and the elbow follows (elbowFor). With `out` (0..1) the arm goes out toward the donut instead: the
 * mug is over the donut then, in the giant hand of the small moment.
 */
export function poseAt(k: number, out = 0): Pose {
  const e = smooth(k);
  // the foot's way: straight from the table to the sip, raised a little in the middle, in the giant's frame
  const foot: V3 = [
    MUG.at[0] + (SIP.at[0] - MUG.at[0]) * e,
    MUG.at[1] + (SIP.at[1] - MUG.at[1]) * e,
    MUG.at[2] + (SIP.at[2] - MUG.at[2]) * e + SIP.arc * Math.sin(Math.PI * e),
  ];
  // tipped toward the mouth (the top toward the giant) once it is most of the way up
  const tip = SIP.tip * smooth((e - 0.45) / 0.55);
  const axisL: V3 = [-Math.sin(tip), 0, Math.cos(tip)];
  // the handle points to the giant's right (toward its right hand) throughout
  const sideL: V3 = [0, 1, 0];
  // the hand's end in the handle's loop, its wrist behind it along the way the hand points: forward on the
  // table, then in toward the mouth and up as the mug comes to it
  const grip = add(add(foot, scale(axisL, MUG.height * 0.55)), scale(sideL, MUG.radius + 16));
  const rest = poseRest();
  const handWay = norm(add(scale(rest.way, 1 - e), scale([0.2, -0.7, 0.68], e)));
  // at rest the hand lies where it lies on the table; lifting, it goes to the handle and stays on it
  const reach = smooth(k / 0.25);
  const tipL = add(scale(rest.tipL, 1 - reach), scale(grip, reach));
  const wristL = sub(tipL, scale(handWay, FIGURE.hand * reach + rest.handLen * (1 - reach)));
  const wristRest = rest.wristL;
  const wristLift = add(scale(wristRest, 1 - reach), scale(wristL, reach));
  // reached out over the counter
  const r = smooth(out);
  const wristOut = add(scale(wristLift, 1 - r), scale(REACH_WRIST, r));
  const tipOut = add(scale(tipL, 1 - r), scale(add(REACH_WRIST, scale(norm(REACH_WAY), FIGURE.hand)), r));
  const sh = FIGURE.shoulder;
  const pole = norm(POLE);
  const elbowL = elbowFor(sh, wristOut, FIGURE.upper, FIGURE.fore, pole);
  return {
    elbow: worldOf(elbowL),
    wrist: worldOf(wristOut),
    tip: worldOf(tipOut),
    mugAt: worldOf(foot),
    mugAxis: worldDir(axisL),
    mugSide: worldDir(sideL),
  };
}

/** Which way the right elbow bends (giant's frame): out to the right and down. */
const POLE: V3 = [-0.2, 0.75, -0.62];

/** The right arm at rest, in the giant's frame: wrist, the hand's end, the way the hand points, its length. */
function poseRest(): { wristL: V3; tipL: V3; way: V3; handLen: number } {
  const w = FIGURE.wristRest;
  const way = norm([0.97, -0.16, -0.02]);
  return { wristL: [w[0], w[1], w[2]], tipL: add(w, scale(way, FIGURE.hand)), way, handLen: FIGURE.hand };
}

/** The left arm at rest (fixed): shoulder, elbow, wrist, the hand's end, world space. */
export function leftArm(): { shoulder: V3; elbow: V3; wrist: V3; tip: V3 } {
  const mirror = (p: readonly number[]): V3 => [p[0], -p[1], p[2]];
  const rest = poseRest();
  const s = mirror(FIGURE.shoulder);
  const w = mirror(rest.wristL);
  const t = mirror(rest.tipL);
  const e = elbowFor(s, w, FIGURE.upper, FIGURE.fore, norm(mirror(POLE)));
  return { shoulder: worldOf(s), elbow: worldOf(e), wrist: worldOf(w), tip: worldOf(t) };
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
    // a steady ease toward `want`, landing on it exactly (a fade left a hair short would hold the next lift)
    const step = (now: number, want: number, secs: number): number => {
      const d = dt / secs;
      if (Math.abs(want - now) <= d + 1e-9) return want;
      return want > now ? now + d : now - d;
    };
    this.mug = step(this.mug, mugAway ? 0 : 1, FADE.mug);
    this.out = step(this.out, mugAway ? 1 : 0, FADE.reach);
    this.figure = step(this.figure, leaning ? 0 : 1, FADE.figure);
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
