/**
 * The arm that holds the spanner: given where the handle is, where wrist, elbow and shoulder go.
 * Plain sums without a scene, so that a test can look for places where the hand would go through
 * metal.
 */
import { Quaternion, Vector3 } from 'three';
import { RIGHT } from './stand.ts';

/** Metres. */
export const FOREARM = 0.27;
/** Longer than anybody's, because the shoulder has to stay out of the picture. */
export const UPPER = 0.42;
/** The middle of the fist, in the space of the hand: its origin is the wrist, +z the forearm, −x the thumb, +y the back. As the grip `spanner` has it. */
export const FIST = new Vector3(-0.0064, -0.0317, -0.089);
/** The way the handle runs through the fist, from the thumb to the little finger. */
export const HANDLE = new Vector3(0.9333, 0, 0.3593).normalize();
const FORE = new Vector3(0, 0, 1);

export interface ArmPose {
  /** Wrist and way of the hand. */
  readonly wrist: Vector3;
  readonly hand: Quaternion;
  readonly elbow: Vector3;
  readonly shoulder: Vector3;
}

export function armPose(): ArmPose {
  return { wrist: new Vector3(), hand: new Quaternion(), elbow: new Vector3(), shoulder: new Vector3() };
}

const [u, v, w, d] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const q = new Quaternion();

/**
 * The elbow, on the circle where both bones reach, as near as it can be to where the hand points
 * it, with the weight of the arm pulling it `down`.
 */
export function elbowOf(shoulder: Vector3, wrist: Vector3, fore: Vector3, down: Vector3, into: Vector3): Vector3 {
  u.copy(wrist).sub(shoulder);
  const far = Math.max(1e-4, u.length());
  u.divideScalar(far);
  const reach = Math.min(far, (UPPER + FOREARM) * 0.999);
  const along = (UPPER * UPPER - FOREARM * FOREARM + reach * reach) / (2 * reach);
  const out = Math.sqrt(Math.max(0, UPPER * UPPER - along * along));
  v.copy(wrist).addScaledVector(fore, FOREARM).sub(shoulder).addScaledVector(down, 0.12);
  v.addScaledVector(u, -v.dot(u));
  if (v.lengthSq() < 1e-8) v.copy(down).addScaledVector(u, -down.dot(u));
  v.normalize();
  // An arm that is too short stretches a little at the shoulder instead of letting go.
  return into.copy(shoulder).addScaledVector(u, along + (far - reach)).addScaledVector(v, out);
}

/**
 * Where the elbow of a right arm goes, in degrees: 0 out to its own side, 90 straight up, −90 down. It
 * weighs more than the way the hand points: an elbow that goes wherever the hand likes belongs to
 * somebody who stands somewhere else.
 */
export function elbowTo(degrees: number, into = new Vector3()): Vector3 {
  const a = (degrees * Math.PI) / 180;
  return into.copy(RIGHT).multiplyScalar(Math.cos(a) * WEIGHT).setY(Math.sin(a) * WEIGHT);
}
const WEIGHT = 7;

/** How far the fist would have to roll round the handle for the straightest wrist. */
function rollFor(grip: Quaternion, fore: Vector3): number {
  d.copy(fore).applyQuaternion(q.copy(grip).invert());
  v.copy(d).addScaledVector(HANDLE, -d.dot(HANDLE));
  w.copy(FORE).addScaledVector(HANDLE, -FORE.dot(HANDLE));
  return Math.atan2(u.copy(w).cross(v).dot(HANDLE), w.dot(v));
}

/** The arm for a handle at `at`, turned like `grip` (both from `gripOf`), with the fist rolled by `roll`. */
export function reachWith(at: Vector3, grip: Quaternion, roll: number, shoulder: Vector3, down: Vector3, pose: ArmPose): void {
  pose.shoulder.copy(shoulder);
  pose.hand.copy(grip).multiply(q.setFromAxisAngle(HANDLE, roll));
  pose.wrist.copy(FIST).applyQuaternion(pose.hand).negate().add(at);
  elbowOf(shoulder, pose.wrist, w.copy(FORE).applyQuaternion(pose.hand), down, pose.elbow);
}

/**
 * The most comfortable roll for a handle there. A fist keeps it while it works, so ask once for the
 * middle of a stroke and not in every frame.
 */
export function rollAt(at: Vector3, grip: Quaternion, shoulder: Vector3, down: Vector3): number {
  const pose = armPose();
  const fore = new Vector3().copy(shoulder).sub(at).normalize();
  let roll = 0;
  for (let i = 0; i < 4; i++) {
    roll = rollFor(grip, fore);
    reachWith(at, grip, roll, shoulder, down, pose);
    fore.copy(pose.elbow).sub(pose.wrist).normalize();
  }
  return roll;
}

/** Radians the wrist is bent: up and down, and to the sides. */
export function wristBend({ wrist, hand, elbow }: ArmPose): { up: number; side: number } {
  d.copy(elbow).sub(wrist).normalize().applyQuaternion(q.copy(hand).invert());
  return { up: Math.atan2(d.y, d.z), side: Math.atan2(d.x, Math.hypot(d.y, d.z)) };
}

/**
 * A bare hand whose `part` (seen from the wrist) is at `at`, its back facing `back` and its arm going
 * off towards `fore`. `side` is 1 for a right hand and -1 for a left one, which is the same in a mirror.
 */
export function palmAt(at: Vector3, part: Vector3, back: Vector3, fore: Vector3, into: { at: Vector3; out: Vector3; along: Vector3 }, side: 1 | -1 = 1): void {
  into.out.copy(back).normalize();
  w.copy(fore).addScaledVector(into.out, -fore.dot(into.out)).normalize();
  into.along.copy(into.out).cross(w).multiplyScalar(side);
  into.at.copy(at).addScaledVector(into.along, -part.x).addScaledVector(into.out, -part.y).addScaledVector(w, -part.z);
}

/** The arm for a bare hand: the wrist at `wrist`, turned like `hand`. */
export function reachBare(wrist: Vector3, hand: Quaternion, shoulder: Vector3, down: Vector3, pose: ArmPose): void {
  pose.shoulder.copy(shoulder);
  pose.hand.copy(hand);
  pose.wrist.copy(wrist);
  elbowOf(shoulder, wrist, w.copy(FORE).applyQuaternion(hand), down, pose.elbow);
}

/** Undoes `reachWith`: where a hand like that would hold a handle. */
export function handleIn(pose: ArmPose, roll: number, at: Vector3, grip: Quaternion): void {
  at.copy(FIST).applyQuaternion(pose.hand).add(pose.wrist);
  grip.copy(pose.hand).multiply(q.setFromAxisAngle(HANDLE, -roll));
}
