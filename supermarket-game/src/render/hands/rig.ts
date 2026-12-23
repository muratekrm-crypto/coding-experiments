/**
 * From angles to matrices: the skeleton of one arm, the way art/hands/pose.py does it for the pictures of the workshop.
 * Everything here happens in the space of the right arm. Works with what it made at the start and leaves nothing behind.
 */
import { MathUtils, Quaternion, Vector3 } from 'three';
import { FINGERS, type Finger, type HandsMeta, type RigMeta } from './pack';
import { AT, type Shape } from './shape';

/** Where the four big bones are. The wrist need not be as far from the elbow as in the pack: the arm is then stretched. */
export interface ArmBones {
  shoulder: Vector3;
  upper: Quaternion;
  elbow: Vector3;
  fore: Quaternion;
  /** Radians by which the wrist end of the forearm is turned against its elbow. */
  roll: number;
  wrist: Vector3;
  hand: Quaternion;
}

export interface Rig {
  /** Joints and helpers. */
  readonly count: number;
  readonly fore: number;
  readonly upper: number;
  /** For each of them how much it belongs to the arm and not to the hand: 1 from the elbow up. */
  readonly arm: Float64Array;
  /** Twelve numbers per joint, three rows of four: from the modelled pose to this one. */
  readonly matrices: Float64Array;
  /** `watch`: radians of the two hands of the watch. */
  pose(bones: ArmBones, shape: Shape, watch?: { hour: number; minute: number }): void;
  /** One finger alone, in the space of its hand; `placeOf` then knows where its bones are. */
  bend(finger: Finger, shape: Shape): void;
  /** A point of the last bone, second or first bone of the finger bent last, given in the space of that bone. */
  placeOf(finger: Finger, bone: 0 | 1 | 2, point: Vector3, into: Vector3): Vector3;
  /** Points on the inside of every bone, in the space of the bone: what touches things. */
  readonly pads: Record<Finger, readonly [Vector3[], Vector3[], Vector3[]]>;
  /** The middle of each finger tip, in the space of its last bone. */
  readonly tips: Record<Finger, Vector3>;
  /** Points of the palm that touch things, in the space of the hand. */
  readonly palm: readonly Vector3[];
}

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const ZERO = new Vector3();

export function createRig({ rig, touch }: HandsMeta, positions: ArrayLike<number>): Rig {
  const { joints, parents, at: rest, turns, lengths, helpers } = rig as RigMeta;
  const indexOf = Object.fromEntries(joints.map((name, i) => [name, i])) as Record<string, number>;
  const vector = (v: readonly number[]) => new Vector3(...(v as [number, number, number]));
  const restAt = rest.map(vector);
  const restTurn = turns.map((q) => new Quaternion(...(q as [number, number, number, number])));
  const unturned = restTurn.map((q) => q.clone().invert());
  /** From a joint to its parent, in the space of the parent. */
  const offsets = parents.map((parent, i) => (parent < 0 ? new Vector3() : (restAt[i] as Vector3).clone().sub(restAt[parent] as Vector3).applyQuaternion(unturned[parent] as Quaternion)));
  const locals = parents.map((parent, i) => (parent < 0 ? new Quaternion() : (unturned[parent] as Quaternion).clone().multiply(restTurn[i] as Quaternion)));
  const count = joints.length + helpers.length;
  const world = joints.map(() => new Quaternion());
  const places = joints.map(() => new Vector3());
  const matrices = new Float64Array(count * 12);
  const j = (name: string) => indexOf[name] as number;
  const chains = Object.fromEntries(FINGERS.map((name) => [name, [j(`${name}_1`), j(`${name}_2`), j(`${name}_3`)]])) as Record<Finger, [number, number, number]>;
  const [upper, fore, foreMid, foreEnd, hand, palmRing, palmLittle, hourHand, minuteHand] = ['upper', 'fore', 'fore_mid', 'fore_end', 'hand', 'palm_ring', 'palm_little', 'watch_hour', 'watch_minute'].map(j) as [number, number, number, number, number, number, number, number, number];

  const [q, half, before] = [new Quaternion(), new Quaternion(), new Quaternion()];
  const [v, w] = [new Vector3(), new Vector3()];
  const rad = MathUtils.DEG2RAD;

  /** The place of a joint follows from its parent. */
  function hang(i: number, turn: Quaternion): void {
    const parent = parents[i] as number;
    (world[i] as Quaternion).multiplyQuaternions(world[parent] as Quaternion, turn);
    (places[i] as Vector3).copy(offsets[i] as Vector3).applyQuaternion(world[parent] as Quaternion).add(places[parent] as Vector3);
  }

  const turnX = (angle: number, into: Quaternion) => into.setFromAxisAngle(X, angle);

  function bendFinger(name: Finger, shape: Shape): void {
    const [a, b, c] = chains[name];
    const from = AT[name];
    const angle = (k: number) => (shape[from + k] as number) * rad;
    if (name === 'thumb') {
      q.copy(locals[a] as Quaternion).multiply(half.setFromAxisAngle(Z, angle(2))).multiply(half.setFromAxisAngle(Y, -angle(1))).multiply(turnX(-angle(0), half));
      hang(a, q);
      hang(b, q.copy(locals[b] as Quaternion).multiply(turnX(-angle(3), half)));
      hang(c, q.copy(locals[c] as Quaternion).multiply(turnX(-angle(4), half)));
      return;
    }
    hang(a, q.setFromAxisAngle(Y, -angle(0)).multiply(turnX(-angle(1), half)));
    hang(b, turnX(-angle(2), q));
    hang(c, turnX(-angle(3), q));
  }

  function hollow(shape: Shape): void {
    const cup = (shape[AT.cup] as number) * rad;
    hang(palmRing, turnX(-cup * 0.45, q));
    hang(palmLittle, turnX(-cup * 0.75, q).multiply(half.setFromAxisAngle(Z, -cup * 0.5)));
  }

  /** Turn and place as they are, seen from the modelled pose. `long`: stretched so much along the bone. */
  function write(i: number, turn: Quaternion, place: Vector3, from: Vector3, long = 1): void {
    const { x, y, z, w: s } = turn;
    const m = matrices;
    const at = i * 12;
    const [xx, yy, zz] = [2 * x * x, 2 * y * y, 2 * z * z];
    const [xy, xz, yz] = [2 * x * y, 2 * x * z, 2 * y * z];
    const [sx, sy, sz] = [2 * s * x, 2 * s * y, 2 * s * z];
    m[at] = 1 - yy - zz; m[at + 1] = xy - sz; m[at + 2] = (xz + sy) * long;
    m[at + 4] = xy + sz; m[at + 5] = 1 - xx - zz; m[at + 6] = (yz - sx) * long;
    m[at + 8] = xz - sy; m[at + 9] = yz + sx; m[at + 10] = (1 - xx - yy) * long;
    for (let row = 0; row < 3; row++) {
      const k = at + row * 4;
      m[k + 3] = place.getComponent(row) - (m[k] as number) * from.x - (m[k + 1] as number) * from.y - (m[k + 2] as number) * from.z;
    }
  }

  function writeAll(stretch: number): void {
    for (let i = 0; i < joints.length; i++) write(i, q.multiplyQuaternions(world[i] as Quaternion, unturned[i] as Quaternion), places[i] as Vector3, restAt[i] as Vector3, i === upper ? stretch : 1);
    helpers.forEach(({ between: [one, two], push }, k) => {
      half.multiplyQuaternions(world[one] as Quaternion, unturned[one] as Quaternion);
      before.multiplyQuaternions(world[two] as Quaternion, unturned[two] as Quaternion);
      const angle = Math.min(half.angleTo(before), Math.PI / 2);
      half.slerp(before, 0.5);
      // A bent knuckle comes out.
      v.set(0, push * Math.sin(angle), 0).applyQuaternion(restTurn[two] as Quaternion).applyQuaternion(half).add(places[two] as Vector3);
      write(joints.length + k, half, v, restAt[two] as Vector3);
    });
  }

  const pads = Object.fromEntries(FINGERS.map((name) => [name, chains[name].map((joint, bone) => (touch[name][bone] as number[]).map((point) => {
    v.set(positions[point * 3] as number, positions[point * 3 + 1] as number, positions[point * 3 + 2] as number);
    return v.clone().sub(restAt[joint] as Vector3).applyQuaternion(unturned[joint] as Quaternion);
  }))])) as unknown as Rig['pads'];

  /** As long as the bone, less what the flesh of the tip is thick. */
  const tips = Object.fromEntries(FINGERS.map((name) => [name, new Vector3(0, 0, 0.007 - (lengths[chains[name][2]] as number))])) as Rig['tips'];

  const arm = new Float64Array(count);
  for (const [joint, share] of [[upper, 1], [fore, 1], [foreMid, 0.7], [foreEnd, 0.2]] as const) arm[joint] = share;
  helpers.forEach(({ between: [one, two] }, k) => (arm[joints.length + k] = ((arm[one] as number) + (arm[two] as number)) / 2));

  return {
    count, matrices, pads, tips, arm,
    palm: touch.palm.map((point) => new Vector3(positions[point * 3], positions[point * 3 + 1], positions[point * 3 + 2])),
    fore: lengths[fore] as number,
    upper: lengths[upper] as number,
    pose(bones, shape, watch) {
      (world[upper] as Quaternion).copy(bones.upper);
      (places[upper] as Vector3).copy(bones.shoulder);
      (world[fore] as Quaternion).copy(bones.fore);
      (places[fore] as Vector3).copy(bones.elbow);
      const stretch = bones.shoulder.distanceTo(bones.elbow) / (lengths[upper] as number);
      // Between elbow and wrist the skin is turned step by step.
      for (const [joint, share] of [[foreMid, 0.5], [foreEnd, 1]] as const) {
        (world[joint] as Quaternion).copy(bones.fore).multiply(q.setFromAxisAngle(Z, bones.roll * share));
        w.subVectors(bones.wrist, bones.elbow);
        (places[joint] as Vector3).copy(bones.wrist).addScaledVector(w, (restAt[joint] as Vector3).z / -(lengths[fore] as number));
      }
      (world[hand] as Quaternion).copy(bones.hand);
      (places[hand] as Vector3).copy(bones.wrist);
      hollow(shape);
      for (const name of FINGERS) bendFinger(name, shape);
      hang(hourHand, q.setFromAxisAngle(Y, watch?.hour ?? 0));
      hang(minuteHand, q.setFromAxisAngle(Y, watch?.minute ?? 0));
      writeAll(stretch);
    },
    bend(finger, shape) {
      (world[hand] as Quaternion).identity();
      (places[hand] as Vector3).copy(ZERO);
      if (finger === 'ring' || finger === 'little') hollow(shape);
      bendFinger(finger, shape);
    },
    placeOf(finger, bone, point, into) {
      const joint = chains[finger][bone];
      return into.copy(point).applyQuaternion(world[joint] as Quaternion).add(places[joint] as Vector3);
    },
  };
}
