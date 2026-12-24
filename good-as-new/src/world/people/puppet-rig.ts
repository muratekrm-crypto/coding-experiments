/**
 * The bones of a puppet. Everybody has the same ones (assets-src/people/kit/frame.py), so a movement
 * fits everybody and still looks like them.
 *
 * A turn is told about the axes of the room and against the bone above: x to his right, y up, z
 * behind him. Plus about x looks up, about y turns to his left, about z leans to his left. Nobody has
 * to know which way a bone lies. `solve` works down the tree in that way of speaking, and legs and
 * arms that have to be somewhere are bent until they are.
 */
import { Euler, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import type { Bone } from 'three';
import type { Pack, PackNode } from '../render/pack.ts';

export type Side = 'r' | 'l';
export const SIDES: readonly Side[] = ['r', 'l'];
/** +1 for his right, which is where x points. */
export const way = (side: Side): 1 | -1 => (side === 'r' ? 1 : -1);

export type Turn = readonly [x: number, y: number, z: number];
const RAD = Math.PI / 180;

/** Chance that comes out the same every time: numbers 0..1. */
export function chance(seed: number): () => number {
  let a = Math.imul(seed + 1, 0x9e3779b1) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const euler = new Euler(0, 0, 0, 'ZYX');
export const turned = (x: number, y: number, z: number, to = new Quaternion()): Quaternion =>
  to.setFromEuler(euler.set(x * RAD, y * RAD, z * RAD, 'ZYX'));

/** A turn as axis times angle, the short way round: such vectors can be weighted and added. */
export function asVector(q: Quaternion, to = new Vector3()): Vector3 {
  const sign = q.w < 0 ? -1 : 1;
  const sine = Math.hypot(q.x, q.y, q.z);
  return to.set(q.x, q.y, q.z).multiplyScalar(sine < 1e-9 ? 2 * sign : (sign * 2 * Math.atan2(sine, sign * q.w)) / sine);
}

export function fromVector(v: Vector3, to = new Quaternion()): Quaternion {
  const angle = v.length();
  return angle < 1e-9 ? to.identity() : to.setFromAxisAngle(axis.copy(v).divideScalar(angle), angle);
}
const axis = new Vector3();

export const partOf = (q: Quaternion, share: number, to = new Quaternion()): Quaternion => fromVector(asVector(q, part).multiplyScalar(share), to);
const part = new Vector3();

/** How somebody differs from the person that was modelled. 1 is as modelled. */
export interface Build {
  legs?: number;
  trunk?: number;
  arms?: number;
  shoulders?: number;
  head?: number;
  hands?: number;
  feet?: number;
  neck?: number;
}

/** One bone: `turn` is what is asked of it, `world` and `at` are where that leads. */
export interface Joint {
  readonly name: string;
  readonly node: number;
  readonly parent: Joint | null;
  readonly bone: Bone;
  /** As modelled, in the space of the puppet. */
  readonly rest: { readonly at: Vector3; readonly turn: Quaternion };
  /** From the bone above to this one, as modelled and with the build of this person. */
  readonly offset: Vector3;
  readonly turn: Quaternion;
  readonly world: Quaternion;
  readonly at: Vector3;
  size: number;
}

export class Rig {
  readonly joints: readonly Joint[];
  readonly #byName = new Map<string, Joint>();
  /** Metres that the whole body is moved from where it was modelled. */
  readonly shift = new Vector3();

  /** `bones` are the nodes of the pack as objects, in its order. */
  constructor(pack: Pack, places: readonly Matrix4[], bones: readonly Object3D[]) {
    const joints: Joint[] = [];
    const byNode = new Map<number, Joint>();
    pack.nodes.forEach((node: PackNode, i) => {
      if (!node.name.startsWith('bone:')) return;
      const at = new Vector3();
      const turn = new Quaternion();
      (places[i] as Matrix4).decompose(at, turn, new Vector3());
      const parent = byNode.get(node.parent) ?? null;
      const joint: Joint = {
        name: node.name.slice(5), node: i, parent, bone: bones[i] as Bone, rest: { at, turn },
        offset: parent === null ? at.clone() : at.clone().sub(parent.rest.at),
        turn: new Quaternion(), world: new Quaternion(), at: at.clone(), size: 1,
      };
      joints.push(joint);
      byNode.set(i, joint);
      this.#byName.set(joint.name, joint);
    });
    this.joints = joints;
  }

  joint(name: string): Joint {
    const joint = this.#byName.get(name);
    if (joint === undefined) throw new Error(`A puppet has no bone "${name}"`);
    return joint;
  }

  /** Some have a bone that others don't. */
  find(name: string): Joint | null {
    return this.#byName.get(name) ?? null;
  }

  /** Many heads share one skeleton, but nobody's eyes are where another one has them: the bones that turn them go
   * there. In the space of the puppet, before `build`. */
  eyes(places: Readonly<Record<Side, Vector3>>): void {
    for (const side of SIDES) for (const name of ['eye', 'lid', 'under']) this.joint(`${name}_${side}`).rest.at.copy(places[side]);
  }

  /** From where something was modelled into the space of a bone. */
  unmoved(node: number): Matrix4 {
    const joint = this.joints.find((one) => one.node === node);
    if (joint === undefined) throw new Error(`Node ${node} is no bone of a puppet`);
    return new Matrix4().compose(joint.rest.at, joint.rest.turn, ONE).invert();
  }

  /** Longer legs, a bigger head. The clothes stretch with them. */
  build({ legs = 1, trunk = 1, arms = 1, shoulders = 1, head = 1, hands = 1, feet = 1, neck = 1 }: Build): void {
    for (const joint of this.joints) if (joint.parent !== null) joint.offset.subVectors(joint.rest.at, joint.parent.rest.at);
    const longer = (names: readonly string[], by: number) => names.forEach((name) => this.joint(name).offset.multiplyScalar(by));
    const both = (...names: string[]) => names.flatMap((name) => SIDES.map((side) => `${name}_${side}`));
    longer(both('shin', 'knee', 'foot'), legs);
    longer(['waist', 'chest', 'neck'], trunk);
    longer(both('elbow', 'fore', 'roll', 'hand'), arms);
    longer(['head'], neck);
    for (const name of both('shoulder', 'arm')) this.joint(name).offset.x *= shoulders;
    for (const name of both('elbow')) this.joint(name).offset.copy(this.joint(name.replace('elbow', 'fore')).offset);
    for (const name of both('knee')) this.joint(name).offset.copy(this.joint(name.replace('knee', 'shin')).offset);
    this.joint('head').size = head;
    for (const name of both('hand')) this.joint(name).size = hands;
    for (const name of both('foot')) this.joint(name).size = feet;
  }

  /** Forgets all turns. */
  rest(): void {
    for (const { turn } of this.joints) turn.identity();
  }

  /** Works out where a joint is from the one above, and from its own turn. */
  follow(joint: Joint): Joint {
    const { parent, offset, turn, world, at } = joint;
    if (parent === null) {
      world.copy(turn);
      at.copy(offset).add(this.shift);
    } else {
      world.copy(parent.world).multiply(turn);
      at.copy(offset).multiplyScalar(this.#sizeOf(parent)).applyQuaternion(parent.world).add(parent.at);
    }
    return joint;
  }

  followAll(): void {
    for (const joint of this.joints) this.follow(joint);
  }

  #sizeOf(joint: Joint | null): number {
    let size = 1;
    for (let j = joint; j !== null; j = j.parent) size *= j.size;
    return size;
  }

  /** Turns a bone so that in the space of the puppet it has the turn `world`. */
  aim(joint: Joint, world: Quaternion): void {
    joint.turn.copy(joint.parent?.world ?? NONE).invert().multiply(world);
    this.follow(joint);
  }

  /**
   * Bends two bones until the end of the second is at `goal`. `pole` is where the joint between them
   * points, `restPole` where it did when modelled. Returns how much of the way was too far.
   */
  bend(first: Joint, second: Joint, end: Joint, goal: Vector3, pole: Vector3, restPole: Vector3): number {
    this.follow(first);
    const [d1, d2] = [v1.copy(second.offset), v2.copy(end.offset).add(this.#between(second, end, v3))];
    const [l1, l2] = [d1.length(), d2.length()];
    const u = v4.subVectors(goal, first.at);
    const far = u.length();
    const reach = Math.min(Math.max(far, Math.abs(l1 - l2) + 1e-3), (l1 + l2) * 0.9995);
    u.divideScalar(Math.max(far, 1e-6));
    const out = v5.copy(pole).addScaledVector(u, -pole.dot(u)).normalize();
    const hinge = v6.crossVectors(u, out);
    const along = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach);
    const high = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    const one = v7.copy(u).multiplyScalar(along).addScaledVector(out, high);
    const two = v8.copy(u).multiplyScalar(reach).sub(one);
    // As modelled: which axis the joint turned about.
    const flat = v9.copy(d1).add(d2).normalize();
    const restHinge = v10.crossVectors(flat, v11.copy(restPole).addScaledVector(flat, -restPole.dot(flat))).normalize();
    this.aim(first, frame(d1, restHinge, one, hinge));
    this.aim(second, frame(d2, restHinge, two, hinge));
    return far - reach;
  }

  /** What lies between a bone and the end of the limb, if the end hangs on a third one (the forearm that rolls). */
  #between(second: Joint, end: Joint, to: Vector3): Vector3 {
    to.set(0, 0, 0);
    for (let j = end.parent; j !== null && j !== second; j = j.parent) to.add(j.offset);
    return to;
  }

  /** The bones in the middle of a joint turn half as far as the joint; the forearm takes over half of what the hand is twisted. */
  soften(): void {
    for (const side of SIDES) {
      for (const [half, whole] of [['knee', 'shin'], ['elbow', 'fore'], ['seat', 'thigh']] as const) {
        partOf(this.joint(`${whole}_${side}`).turn, 0.5, this.joint(`${half}_${side}`).turn);
      }
      const [roll, hand, fore] = [this.joint(`roll_${side}`), this.joint(`hand_${side}`), this.joint(`fore_${side}`)];
      const along = v1.copy(hand.offset).normalize();
      q1.copy(roll.turn).multiply(hand.turn);
      const twist = 2 * Math.atan2(q1.x * along.x + q1.y * along.y + q1.z * along.z, q1.w);
      const short = Math.atan2(Math.sin(twist), Math.cos(twist));
      roll.turn.setFromAxisAngle(along, short * 0.62);
      hand.turn.copy(roll.turn).invert().multiply(q1);
      this.follow(fore);
    }
  }

  /** Hands everything to the bones that are drawn. */
  write(): void {
    for (const { parent, bone, offset, turn, rest, size } of this.joints) {
      const above = parent?.rest.turn ?? NONE;
      back.copy(above).invert();
      bone.quaternion.copy(back).multiply(turn).multiply(rest.turn);
      bone.position.copy(offset);
      if (parent === null) bone.position.add(this.shift);
      bone.position.applyQuaternion(back);
      bone.scale.setScalar(size);
    }
  }
}

const ONE = new Vector3(1, 1, 1);
const NONE = new Quaternion();
const back = new Quaternion();
const q1 = new Quaternion();
const [v1, v2, v3, v4, v5, v6, v7, v8, v9, v10, v11] = Array.from({ length: 11 }, () => new Vector3()) as [
  Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];

/** The turn that brings a bone and the axis of its joint from one direction to another. */
function frame(bone: Vector3, hinge: Vector3, bone2: Vector3, hinge2: Vector3): Quaternion {
  const make = (a: Vector3, b: Vector3, to: Matrix4) => {
    const x = new Vector3().copy(a).normalize();
    const z = new Vector3().crossVectors(x, b).normalize();
    return to.makeBasis(x, new Vector3().crossVectors(z, x), z);
  };
  const from = make(bone, hinge, new Matrix4());
  const to = make(bone2, hinge2, new Matrix4());
  return new Quaternion().setFromRotationMatrix(to.multiply(from.transpose()));
}
