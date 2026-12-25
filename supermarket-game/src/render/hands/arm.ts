/**
 * From a hand to its shoulder: where the elbow is and how the forearm turns. Of the arm one sees the forearm, seldom
 * the elbow, so the forearm goes the way that is good for the wrist, and the upper arm makes up for the rest.
 */
import { Matrix4, Quaternion, Vector3, type PerspectiveCamera } from 'three';
import type { Rig, ArmBones } from './rig';

/** Metres from the eye to the right shoulder: to the side, down, back. */
const SHOULDER = { side: 0.2, down: 0.31, back: 0.06 };
/** For what is further away one leans in: the shoulder goes with the hand from so many metres on, by these shares of the rest. */
const LEANS = { from: 0.5, ahead: 0.85, down: 0.34, side: 0.06 };
/** The same for what is far out on the side of the arm: metres from the shoulder on, and the share. Otherwise the sleeve would lie across the picture. */
const OUT = { from: 0.25, share: 0.6 };
/** So far below the edge of the picture the shoulder stays. */
const HIDDEN = 0.075;
/** The upper arm is drawn longer by so many metres. */
const BEYOND = 0.16;
/** Radians a wrist bends easily: down and up, and to the sides. */
const BENDS = { flat: 0.95, side: 0.62 };
/**
 * With something in both hands that is lifted high they bend far less, and the forearms come up behind it: radians, and
 * the metres below the eye from which on, and at which all of it.
 */
const HIGH = { flat: 0.3, side: 0.36, from: 0.42, all: 0.22 };
/** Where elbows go when they may choose: outwards, down, back. */
const POLE = new Vector3(0.62, -1, 0.42);

export interface Arm extends ArmBones {
  /**
   * `wrist` and `hand` have been set. `eye` tells what is up and what is in the picture. `rise`: the most the forearm may
   * go up from the hand to the elbow, as a sine. `carries`: 1 with something in both hands.
   */
  follow(eye: PerspectiveCamera, rise: number, carries?: number): void;
}

export function createArm(rig: Rig): Arm {
  const arm: Arm = {
    shoulder: new Vector3(), upper: new Quaternion(), elbow: new Vector3(), fore: new Quaternion(), roll: 0, wrist: new Vector3(), hand: new Quaternion(),
    follow,
  };
  const [up, back, pole, way, side, hinge, x, y, z] = Array.from({ length: 9 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
  const [q, unturned] = [new Quaternion(), new Quaternion()];
  const basis = new Matrix4();

  /** Under the head, and never in the picture. */
  function findShoulder(eye: PerspectiveCamera): void {
    up.set(0, 1, 0).applyQuaternion(q.copy(eye.quaternion).invert());
    back.set(0, -up.z, up.y).normalize();
    const { shoulder } = arm;
    shoulder.set(SHOULDER.side, 0, 0).addScaledVector(up, -SHOULDER.down).addScaledVector(back, SHOULDER.back);
    // Looking down, the head goes forward over the shoulders.
    if (shoulder.z < 0) shoulder.z *= 0.5;
    const leans = Math.max(0, arm.wrist.length() - LEANS.from);
    shoulder.addScaledVector(back, -LEANS.ahead * leans).addScaledVector(up, -LEANS.down * leans);
    shoulder.x += LEANS.side * leans;
    shoulder.x += OUT.share * Math.max(0, arm.wrist.x - shoulder.x - OUT.from);
    const edge = Math.min(0, shoulder.z) * Math.tan((eye.fov * Math.PI) / 360) - HIDDEN;
    shoulder.y = Math.min(shoulder.y, edge);
  }

  function findElbow(rise: number, carries: number): void {
    const { shoulder, elbow, wrist, hand } = arm;
    const t = Math.max(0, Math.min(1, (wrist.dot(up) + HIGH.from) / (HIGH.from - HIGH.all)));
    const high = carries * t * t * (3 - 2 * t);
    const { fore, upper } = rig;
    way.subVectors(wrist, shoulder);
    const far = Math.max(way.length(), 0.08);
    way.divideScalar(far);
    // With both bones as long as they are, or as near to that as the way allows.
    const reach = Math.min(far, (fore + upper) * 0.985);
    const along = (upper * upper - fore * fore + reach * reach) / (2 * reach);
    const off = Math.sqrt(Math.max(upper * upper - along * along, 1e-4));
    pole.copy(POLE).addScaledVector(way, -POLE.dot(way)).normalize();
    elbow.copy(shoulder).addScaledVector(way, (along * far) / reach).addScaledVector(pole, off);

    // Seen from the hand: a wrist does not bend any further than it can.
    z.subVectors(elbow, wrist).normalize().applyQuaternion(unturned.copy(hand).invert());
    const flat = Math.hypot(z.y, z.z);
    const bend = within(Math.atan2(z.y, z.z), BENDS.flat + (HIGH.flat - BENDS.flat) * high);
    const aside = within(Math.atan2(z.x, flat), BENDS.side + (HIGH.side - BENDS.side) * high);
    z.set(Math.sin(aside), Math.cos(aside) * Math.sin(bend), Math.cos(aside) * Math.cos(bend)).applyQuaternion(hand);
    const lifted = z.dot(up) - rise;
    if (lifted > 0) z.addScaledVector(up, -lifted).normalize();
    elbow.copy(wrist).addScaledVector(z, fore);
    // The sleeve ends before the shoulder, and nobody shall see where.
    shoulder.sub(elbow);
    shoulder.multiplyScalar(1 + BEYOND / Math.max(shoulder.length(), 0.1)).add(elbow);
  }

  function turnBones(): void {
    const { shoulder, elbow, wrist, hand, upper, fore } = arm;
    // Both bones share the axis of the elbow; when the arm is straight it lies across the pole.
    x.subVectors(elbow, shoulder).normalize();
    y.subVectors(wrist, elbow).normalize();
    side.crossVectors(y, POLE).normalize();
    hinge.crossVectors(x, y);
    const bent = Math.min(1, hinge.length() / 0.35);
    if (hinge.dot(side) < 0) hinge.negate();
    hinge.normalize().multiplyScalar(bent).addScaledVector(side, 1 - bent + 1e-3).normalize();
    turnTo(x, hinge, upper);
    turnTo(y, hinge, fore);
    // What the hand is turned against the forearm, around it.
    q.copy(fore).invert().multiply(hand);
    let roll = 2 * Math.atan2(q.z, q.w);
    while (roll - arm.roll > Math.PI) roll -= 2 * Math.PI;
    while (roll - arm.roll < -Math.PI) roll += 2 * Math.PI;
    if (Math.abs(roll) > 1.5 * Math.PI) roll -= Math.sign(roll) * 2 * Math.PI;
    // A part of it comes from further up, where the sleeve hides it.
    const above = roll * 0.45;
    fore.multiply(q.setFromAxisAngle(z.set(0, 0, 1), above));
    arm.roll = roll - above;
  }

  /** The bone lies along −z, the axis of its joint is x. */
  function turnTo(bone: Vector3, axis: Vector3, into: Quaternion): void {
    z.copy(bone).negate();
    side.copy(axis).addScaledVector(z, -axis.dot(z)).normalize();
    into.setFromRotationMatrix(basis.makeBasis(side, pole.crossVectors(z, side), z));
  }

  function follow(eye: PerspectiveCamera, rise: number, carries = 0): void {
    findShoulder(eye);
    findElbow(rise, carries);
    turnBones();
  }

  return arm;
}

/** Free in the middle, and slower and slower towards the limit. */
function within(angle: number, most: number): number {
  const free = most * 0.6;
  const size = Math.abs(angle);
  if (size <= free) return angle;
  return Math.sign(angle) * (free + (most - free) * Math.tanh((size - free) / (most - free)));
}
