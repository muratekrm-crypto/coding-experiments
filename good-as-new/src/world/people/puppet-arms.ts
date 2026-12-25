/** Turns "the hand lies on the hip" into turns of upper arm, forearm and hand. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Girth } from './puppet-mesh.ts';
import { GRIPS } from './puppet-poses.ts';
import type { ArmGoal, Grip, GripName } from './puppet-poses.ts';
import { way } from './puppet-rig.ts';
import type { Joint, Rig, Side } from './puppet-rig.ts';

const FINGERS = ['thumb', 'index', 'middle', 'ring'] as const;
const NONE = new Quaternion();
/** Half as thick as a hand is, metres, and the most degrees that arms are pushed aside by a coat. */
const PALM = 0.022;
const WIDEST = 17;

export class Arm {
  readonly side: Side;
  readonly #rig: Rig;
  readonly #girth: Girth;
  readonly #legs: Girth;
  readonly #joints: Record<'arm' | 'fore' | 'hand', Joint>;
  readonly #restPole = new Vector3();
  readonly #fingers: readonly { joints: readonly [Joint, Joint]; hinge: readonly [Vector3, Vector3] }[];
  /** How far the arm is from the body as it was modelled, degrees. */
  readonly spread: number;

  /** `legs`: how thick trunk and legs are, each with what they wear. */
  constructor(rig: Rig, girth: Girth, legs: Girth, side: Side) {
    this.side = side;
    this.#rig = rig;
    this.#girth = girth;
    this.#legs = legs;
    const joint = (name: string) => rig.joint(`${name}_${side}`);
    this.#joints = { arm: joint('arm'), fore: joint('fore'), hand: joint('hand') };
    const [shoulder, elbow, wrist] = [this.#joints.arm.rest.at, this.#joints.fore.rest.at, this.#joints.hand.rest.at];
    this.#restPole.copy(elbow).sub(shoulder.clone().add(wrist).multiplyScalar(0.5));
    this.spread = Math.atan2(Math.abs(elbow.x - shoulder.x), shoulder.y - elbow.y) * (180 / Math.PI);
    this.#fingers = FINGERS.map((name) => {
      const joints = [joint(`${name}1`), joint(`${name}2`)] as const;
      const hinge = (j: Joint) => new Vector3(1, 0, 0).applyQuaternion(j.rest.turn);
      return { joints, hinge: [hinge(joints[0]), hinge(joints[1])] };
    });
  }

  /** Curls the fingers; several grips are mixed by their weights. */
  grip(shares: ReadonlyMap<GripName | Grip, number>): void {
    const mixed = [...shares].map(([grip, share]) => [typeof grip === 'string' ? GRIPS[grip] as Grip : grip, share] as const);
    this.#fingers.forEach(({ joints, hinge }, f) => {
      for (const k of [0, 1] as const) {
        let angle = 0;
        for (const [grip, share] of mixed) angle += (grip[f] as readonly [number, number])[k] * share;
        joints[k].turn.setFromAxisAngle(hinge[k], (angle * Math.PI) / 180);
      }
      let spread = 0;
      for (const [grip, share] of mixed) spread += (grip[4] ?? 0) * share;
      if (spread !== 0 && f > 0) joints[0].turn.multiply(q1.setFromAxisAngle(v1.set(0, 0, 1).applyQuaternion(joints[0].rest.turn), (way(this.side) * (f - 2) * spread * Math.PI) / 180));
    });
  }

  /** Where the palm has to be for a pose, in the space of the puppet. `t` counts poses. */
  place(goal: ArmGoal, t: number, to: Vector3): Vector3 {
    const rig = this.#rig;
    const w = way(this.side);
    const [out, up, front] = goal.at;
    let [x, y, z] = [out, up, front];
    if (goal.to !== undefined) {
      const s = 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / (goal.every ?? 12));
      [x, y, z] = [x + (goal.to[0] - x) * s, y + (goal.to[1] - y) * s, z + (goal.to[2] - z) * s];
    }
    const { from } = goal;
    const base = rig.joint(from === 'side' || from === 'back' ? 'hips' : from === 'knee' ? `shin_${this.side}` : from);
    to.set(w * x, y, -z).multiplyScalar(0.01);
    if (from !== 'head' && from !== 'neck' && from !== 'knee') {
      const high = base.rest.at.y + y * 0.01;
      if (from === 'side') to.x += w * this.#girth.side(high);
      else if (from === 'back') to.set(w * x * 0.01, y * 0.01, this.#girth.back(high) - base.rest.at.z + z * 0.01);
      else to.z -= this.#girth.front(high) + base.rest.at.z;
    } else if (from === 'head') to.z -= 0.11 * base.size;
    // What is the front of a leg while he stands is what a hand lies on when he sits.
    else if (from === 'knee') to.y += this.#legs.front(base.rest.at.y + 0.1) + base.rest.at.z;
    // Knees point wherever the legs do, everything else lies on the body and leans with it.
    if (from !== 'knee') to.applyQuaternion(base.world);
    return to.add(base.at);
  }

  /** Bends the arm so that the palm is at `at`, and mixes that with what the arm did before. */
  reach(at: Vector3, { fingers, palm, elbow }: Pick<ArmGoal, 'fingers' | 'palm' | 'elbow'>, share: number, along: Quaternion): void {
    const { arm, fore, hand } = this.#joints;
    if (share <= 0) return;
    const w = way(this.side);
    const before = [arm.turn, fore.turn, hand.turn].map((turn, i) => was[i]?.copy(turn)) as [Quaternion, Quaternion, Quaternion];
    const into = ([out, up, front]: ArmGoal['at'], to: Vector3) => to.set(w * out, up, -front).applyQuaternion(along).normalize();
    const [f, p, pole] = [into(fingers, v1), into(palm, v2), into(elbow, v3)];
    p.addScaledVector(f, -p.dot(f)).normalize();
    const wrist = v4.copy(at).addScaledVector(f, -0.075 * hand.size).addScaledVector(p, -0.018 * hand.size);
    // Fingers first, back of the hand away from the palm: that is how the bone lies in it.
    const frame = q1.setFromRotationMatrix(m1.makeBasis(v5.crossVectors(f, p), f, p)).multiply(q2.copy(hand.rest.turn).invert());
    this.#rig.bend(arm, fore, hand, wrist, pole, this.#restPole);
    this.#rig.follow(this.#rig.joint(`roll_${this.side}`));
    this.#rig.aim(hand, frame);
    if (share < 1) {
      for (const [joint, old] of [[arm, before[0]], [fore, before[1]], [hand, before[2]]] as const) {
        joint.turn.copy(q3.copy(old).slerp(joint.turn, share));
      }
    }
  }

  /** How far the arm has to hang from the body, degrees, so that the hand is beside what he wears and not in it. */
  clear(least: number): number {
    const { arm, fore, hand } = this.#joints;
    const hips = this.#rig.joint('hips');
    for (let from = least; from < WIDEST; from++) {
      this.hang(from, 0, 0);
      this.#rig.followAll();
      const high = hips.rest.at.y + hand.at.y - hips.at.y - 0.05;
      if (Math.abs(hand.at.x) - PALM * hand.size > this.#girth.side(high)) return from;
    }
    arm.turn.identity();
    fore.turn.identity();
    return Math.max(least, WIDEST);
  }

  /** The arm hangs down and swings a little. */
  hang(from: number, swing: number, bend: number): void {
    const w = way(this.side);
    const { arm, fore, hand } = this.#joints;
    const rad = Math.PI / 180;
    arm.turn.setFromAxisAngle(v1.set(1, 0, 0), swing * rad).multiply(q1.setFromAxisAngle(v2.set(0, 0, 1), -w * (this.spread - from) * rad));
    // An elbow bends to the front and a little inwards. As modelled the forearm hangs steeper than the arm above it:
    // turned with that alone, it would lie across the thigh.
    fore.turn.setFromAxisAngle(v1.set(1, -w * 0.12, -w * 0.18).normalize(), (bend - 1) * rad)
      .premultiply(q1.setFromAxisAngle(v2.set(0, 0, 1), w * (this.spread * 0.28 - 2) * rad));
    // Modelled with the back of the hand to the front; at rest the thumb is there, and the palm on the thigh.
    hand.turn.copy(NONE).multiply(q1.setFromAxisAngle(v2.set(0, 0, 1), -w * 4 * rad)).multiply(q2.setFromAxisAngle(v1.set(1, 0, 0), swing * 0.25 * rad))
      .multiply(q1.setFromAxisAngle(v2.set(0, 1, 0), -w * 52 * rad));
  }
}

const was = [new Quaternion(), new Quaternion(), new Quaternion()] as const;
const [q1, q2, q3] = [new Quaternion(), new Quaternion(), new Quaternion()] as const;
const m1 = new Matrix4();
const [v1, v2, v3, v4, v5] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()] as const;
