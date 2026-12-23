/** Where something is and how it is turned, and ways through the air. Plain numbers, so that tests can walk along them. */
import { arrive, held } from './ease';
import { PUSH } from './pace';

export interface Pose {
  x: number;
  y: number;
  z: number;
  /** A quaternion. */
  qx: number;
  qy: number;
  qz: number;
  qw: number;
}

export const createPose = (): Pose => ({ x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1 });

export function copyPose(from: Pose, target: Pose): Pose {
  return Object.assign(target, from);
}

/** Upright, turned by `heading`, and leaning back by `lean` radians. */
export function standAt(target: Pose, x: number, y: number, z: number, heading: number, lean = 0): Pose {
  const [s, c] = [Math.sin(heading / 2), Math.cos(heading / 2)];
  const [a, b] = [-Math.sin(lean / 2), Math.cos(lean / 2)];
  target.x = x;
  target.y = y;
  target.z = z;
  target.qx = c * a;
  target.qy = s * b;
  target.qz = -s * a;
  target.qw = c * b;
  return target;
}

/** From a rigid or evenly stretched matrix, in the order of three.js: columns one after the other. */
export function poseOf(m: ArrayLike<number>, target: Pose): Pose {
  const at = (i: number) => m[i] as number;
  const [sx, sy, sz] = [Math.hypot(at(0), at(1), at(2)) || 1, Math.hypot(at(4), at(5), at(6)) || 1, Math.hypot(at(8), at(9), at(10)) || 1];
  const [xx, xy, xz, yx, yy, yz, zx, zy, zz] = [at(0) / sx, at(1) / sx, at(2) / sx, at(4) / sy, at(5) / sy, at(6) / sy, at(8) / sz, at(9) / sz, at(10) / sz];
  target.x = at(12);
  target.y = at(13);
  target.z = at(14);
  const trace = xx + yy + zz;
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1);
    target.qw = 0.25 / s;
    target.qx = (yz - zy) * s;
    target.qy = (zx - xz) * s;
    target.qz = (xy - yx) * s;
  } else if (xx > yy && xx > zz) {
    const s = 2 * Math.sqrt(1 + xx - yy - zz);
    target.qw = (yz - zy) / s;
    target.qx = 0.25 * s;
    target.qy = (yx + xy) / s;
    target.qz = (zx + xz) / s;
  } else if (yy > zz) {
    const s = 2 * Math.sqrt(1 + yy - xx - zz);
    target.qw = (zx - xz) / s;
    target.qx = (yx + xy) / s;
    target.qy = 0.25 * s;
    target.qz = (zy + yz) / s;
  } else {
    const s = 2 * Math.sqrt(1 + zz - xx - yy);
    target.qw = (xy - yx) / s;
    target.qx = (zx + xz) / s;
    target.qy = (zy + yz) / s;
    target.qz = 0.25 * s;
  }
  return target;
}

/** Part of the turn from one to the other, the short way. */
export function mixTurn(from: Pose, to: Pose, t: number, target: Pose): void {
  const sign = from.qx * to.qx + from.qy * to.qy + from.qz * to.qz + from.qw * to.qw < 0 ? -1 : 1;
  const x = from.qx + (sign * to.qx - from.qx) * t;
  const y = from.qy + (sign * to.qy - from.qy) * t;
  const z = from.qz + (sign * to.qz - from.qz) * t;
  const w = from.qw + (sign * to.qw - from.qw) * t;
  const size = Math.hypot(x, y, z, w) || 1;
  target.qx = x / size;
  target.qy = y / size;
  target.qz = z / size;
  target.qw = w / size;
}

/** `place` is measured in the frame of `frame`. */
export function within(frame: Pose, place: Pose, target: Pose): Pose {
  const { qx: x, qy: y, qz: z, qw: w } = frame;
  const { x: px, y: py, z: pz, qx, qy, qz, qw } = place;
  const [tx, ty, tz] = [2 * (y * pz - z * py), 2 * (z * px - x * pz), 2 * (x * py - y * px)];
  target.x = frame.x + px + w * tx + y * tz - z * ty;
  target.y = frame.y + py + w * ty + z * tx - x * tz;
  target.z = frame.z + pz + w * tz + x * ty - y * tx;
  target.qx = w * qx + x * qw + y * qz - z * qy;
  target.qy = w * qy + y * qw + z * qx - x * qz;
  target.qz = w * qz + z * qw + x * qy - y * qx;
  target.qw = w * qw - x * qx - y * qy - z * qz;
  return target;
}

/** Writes where something is. If it stands in an open carton: returns the height above which it can go to the side. */
export type Place = (target: Pose) => number | void;

/**
 * A curve that leaves `from` upwards by `rise` metres and comes to `to` from the side the numbers `outX` and `outZ` name:
 * the direction out of the shelf, so that nothing is carried through a board. Out of a carton it goes up along its walls to
 * `over` first, even if that leans, and to a low board it goes across and then dives in front of the shelf. `t` goes from
 * 0 to 1.
 */
export function fly(from: Pose, to: Pose, t: number, rise: number, outX: number, outZ: number, target: Pose, over = -Infinity): Pose {
  const { qx, qy, qz, qw } = from;
  // What stands upright in the carton points the way the walls do.
  const upright = Math.max(0.5, 1 - 2 * (qx * qx + qz * qz));
  const lift = Math.max(0, over - from.y) / upright;
  const [x, top, z] = [from.x + 2 * (qx * qy - qw * qz) * lift, from.y + upright * lift, from.z + 2 * (qy * qz + qw * qx) * lift];
  const up = lift === 0 ? 0 : lift / (lift + Math.hypot(to.x - x, to.y - top, to.z - z));
  if (t < up) {
    const share = t / up;
    copyPose(from, target);
    return Object.assign(target, { x: from.x + (x - from.x) * share, y: from.y + (top - from.y) * share, z: from.z + (z - from.z) * share });
  }
  const u = (t - up) / (1 - up);
  const s = 1 - u;
  mixTurn(from, to, u * u * (3 - 2 * u), target);
  if (over > to.y) {
    const across = 1 - s * s;
    target.x = x + (to.x - x) * across;
    target.y = top + 4 * s * u * HOP - (top - to.y) * u ** DIVE;
    target.z = z + (to.z - z) * across;
    return target;
  }
  const [a, b, c, d] = [s * s * s, 3 * s * s * u, 3 * s * u * u, u * u * u];
  target.x = (a + b) * x + c * (to.x + outX * OUT) + d * to.x;
  target.y = a * top + b * (top + rise) + c * (to.y + 0.3 * rise) + d * to.y;
  target.z = (a + b) * z + c * (to.z + outZ * OUT) + d * to.z;
  return target;
}
const OUT = 0.14;
/** Metres above the edge of the carton on the way across, and how late it goes down: a higher number is later. */
const HOP = 0.06;
const DIVE = 6;

/** Metres by which goods pass over the edge of a carton. */
const EDGE = 0.012;

/** The height at which something passes over all four edges of a carton, however that leans. */
export function overEdges({ y, qx, qy, qz, qw }: Pose, { w, h, d }: { w: number; h: number; d: number }): number {
  const [right, up, ahead] = [2 * (qx * qy + qw * qz), 1 - 2 * (qx * qx + qz * qz), 2 * (qy * qz - qw * qx)];
  return y + h * up + (w * Math.abs(right) + d * Math.abs(ahead)) / 2 + EDGE;
}

/** Metres between something and the edge of a board before it slides in, or after it has come out. */
export const BEFORE = 0.012;

/** Metres above the board while something slides in, so that nothing scrapes, and how high it flies. */
const HOVER = 0.004;
const RISE = 0.14;
const entry = createPose();

/**
 * Onto a board, `seconds` after it has left `from`: through the air to the front of its place, then in, together with
 * those it pushes. `out`: metres from its place to where it can stand before the edge. `time`: seconds for all of it.
 * `over`: as for `fly`.
 */
export function flyIn(from: Pose, to: Pose, seconds: number, time: number, out: number, outX: number, outZ: number, target: Pose, over?: number): Pose {
  copyPose(to, entry);
  entry.x += outX * out;
  entry.y += HOVER;
  entry.z += outZ * out;
  const slides = time - PUSH;
  if (seconds <= 0) return copyPose(from, target);
  if (seconds < slides) return fly(from, entry, held(seconds / Math.max(0.01, slides)) ** 1.2, RISE, outX, outZ, target, over);
  const t = arrive((seconds - slides) / PUSH);
  const [x, y, z] = [entry.x + (to.x - entry.x) * t, entry.y + (to.y - entry.y) * t, entry.z + (to.z - entry.z) * t];
  copyPose(to, target);
  return Object.assign(target, { x, y, z });
}

/**
 * Straight out of the shelf first, `out` metres until it is in front of the edge, then in an arc: the way in, walked
 * backwards. `t` from 0 to 1.
 */
export function flyOut(from: Pose, to: Pose, t: number, out: number, outX: number, outZ: number, target: Pose, over?: number): Pose {
  copyPose(from, entry);
  entry.x += outX * out;
  entry.y += out > 0 ? HOVER : 0;
  entry.z += outZ * out;
  const pulled = out > 0 ? PULLED : 0;
  if (t >= pulled) {
    // Not at once as quick as it gets: right in front of the shelf it may have to go up a long way.
    return fly(to, entry, 1 - held((t - pulled) / (1 - pulled)) ** 1.5, 0.06, outX, outZ, target, over);
  }
  const share = Math.max(0, t / pulled) ** 1.5;
  copyPose(from, target);
  return Object.assign(target, { x: from.x + (entry.x - from.x) * share, y: from.y + (entry.y - from.y) * share, z: from.z + (entry.z - from.z) * share });
}
/** The part of the time on the way out in which something is still between two boards. */
const PULLED = 0.36;
