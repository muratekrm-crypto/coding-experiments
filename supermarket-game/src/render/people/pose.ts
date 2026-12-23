/**
 * Puts a person into a moment of a clip, the way art/people/strip.py does it for the pictures of the workshop:
 * the clip, the posture of the person, feet that stand, hands that stay with the own body or go to a place in the room.
 * Works with what it has made at the start and leaves nothing behind for the garbage collector.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Cast, Clip, Figure, Side } from './cast';

export interface Poser {
  /** Joints, helpers included: so many rows of matrices has a person. */
  readonly joints: number;
  /**
   * Writes twelve numbers per joint into `target`, from `at` on: what the shader wants (7.8). `shift` says how far the
   * place that a hand reaches for lies from the one the clip was made for.
   */
  pose(figure: Figure, clip: Clip, seconds: number, target: Float32Array, at: number, shift?: Vector3): void;
  /** Where a socket of the person posed last is now, in the space of the person, with the axes of its joint. */
  socket(name: string, target: Matrix4): Matrix4;
}

const SIDES: readonly Side[] = ['l', 'r'];
/** Frames in which a hand finds the place on the body that it stays with. */
const SOFT = 6;
/** So much of the turn of a hand is shared by the forearm. */
const SHARED = 0.55;
/** Where the heel touches the floor, seen from the ankle: so far behind it, so far above the soles (metres). */
const HEEL = { behind: 0.052, above: 0.004 };
/** So far a body rises over its toes when an arm is too short. */
const TIPTOE = 0.06;
const UP = new Vector3(0, 1, 0);

export function createPoser({ rig: { joints, parents, at: rest, frames, helpers, sockets }, turns: keys, hips, fps }: Cast): Poser {
  const list = <T>(count: number, make: () => T) => Array.from({ length: count }, make);
  const indexOf = Object.fromEntries(joints.map((name, joint) => [name, joint]));
  const armOf = (side: Side) => {
    const [upper, lower, hand] = [`upperarm_${side}`, `lowerarm_${side}`, `hand_${side}`].map((name) => indexOf[name]) as [number, number, number];
    const fingers = [`fingers_01_${side}`, `fingers_02_${side}`, `thumb_${side}`].map((name) => indexOf[name] as number);
    return { upper, lower, hand, fingers, grip: new Vector3(...(sockets[`grip_${side}`] as { at: [number, number, number] }).at) };
  };
  const arms = Object.fromEntries(SIDES.map((side) => [side, armOf(side)])) as Record<Side, ReturnType<typeof armOf>>;
  const axes = frames.map((frame) => new Quaternion(...frame));
  const unturned = axes.map((axis) => axis.clone().invert());
  /** From joint to joint on the average body. */
  const bones = parents.map((parent, joint) =>
    parent < 0 ? new Vector3() : new Vector3(...(rest[joint] as [number, number, number])).sub(new Vector3(...(rest[parent] as [number, number, number]))).applyQuaternion(unturned[parent] as Quaternion));
  const legs = SIDES.map((side) => {
    const [upper, lower, end, toes] = ['thigh', 'calf', 'foot', 'ball'].map((name) => indexOf[`${name}_${side}`]) as [number, number, number, number];
    return { upper, lower, end, toes, goal: new Vector3() };
  });
  const [pelvis, thigh, foot] = [0, indexOf.thigh_l as number, indexOf.foot_l as number];
  const ankle = (rest[foot] as number[])[1] as number;
  const hip = (bones[thigh] as Vector3).y;

  /** The clip on the average body, and the person: turns and places of all joints. */
  const plain = { turns: list(joints.length, () => new Quaternion()), places: list(joints.length, () => new Vector3()) };
  const body = { turns: list(joints.length, () => new Quaternion()), places: list(joints.length, () => new Vector3()) };
  let shown: Figure | null = null;

  const next = new Quaternion();
  /** Shared by all that bends: the place a limb has to reach, and where its middle joint points. */
  const [goal, elbow, offset, grown, pivot, side, ahead] = list(7, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
  const [turn, hand] = list(2, () => new Quaternion()) as [Quaternion, Quaternion];

  function sample({ tracks, frames: count, loop }: Clip, frame: number): void {
    const from = Math.floor(frame);
    const to = loop ? (from + 1) % count : Math.min(from + 1, count - 1);
    const part = frame - from;
    for (let joint = 0; joint < parents.length; joint++) {
      const track = tracks[joint] as number;
      const now = plain.turns[joint] as Quaternion;
      if (track < 0) now.fromArray(keys, (-1 - track) * 4).normalize();
      else {
        now.fromArray(keys, (track + from) * 4);
        next.fromArray(keys, (track + to) * 4);
        mix(now, next, 1 - part, part);
      }
      if (joint > 0) now.premultiply(plain.turns[parents[joint] as number] as Quaternion);
    }
  }

  /** Walks down the bones from the pelvis. */
  function place({ turns, places }: typeof body, limbs: readonly Vector3[]): void {
    for (let joint = 1; joint < parents.length; joint++) {
      const parent = parents[joint] as number;
      (places[joint] as Vector3).copy(limbs[joint] as Vector3).applyQuaternion(turns[parent] as Quaternion).add(places[parent] as Vector3);
    }
  }

  /** Between the two hands of a clip lie other shoulders than ours: where the elbow points comes from the clip. */
  function elbowOf({ upper, lower, hand: wrist }: (typeof arms)[Side]): Vector3 {
    const [a, b, c] = [plain.places[upper], plain.places[lower], plain.places[wrist]] as [Vector3, Vector3, Vector3];
    return elbow.copy(b).addScaledVector(a, -0.5).addScaledVector(c, -0.5);
  }

  /**
   * Feet go where those of the average go, as far as the legs are long, and the legs follow: what stands still for one body
   * stands still for all. A foot that rolls over its heel or the joint of its toes does so by its own size, and broad hips
   * set the feet apart, to the side of each foot.
   */
  function keepFeet(figure: Figure): void {
    const { legs: long, scale } = figure;
    const { x, y, z } = scale[foot] as Vector3;
    for (const leg of legs) {
      const turned = plain.turns[leg.end] as Quaternion;
      leg.goal.copy(plain.places[leg.end] as Vector3).multiplyScalar(long);
      leg.goal.y += ankle * (y - long) - figure.floor;
      const rises = offset.set(0, 0, 1).applyQuaternion(turned).y >= 0;
      if (rises) pivot.set(0, HEEL.above - ankle, -HEEL.behind);
      else pivot.copy(bones[leg.toes] as Vector3);
      pivot.set(pivot.x * (x - long), pivot.y * (y - long), pivot.z * (z - long));
      leg.goal.sub(offset.copy(pivot).applyQuaternion(turned));
      side.set(1, 0, 0).applyQuaternion(turned);
      ahead.crossVectors(side, UP);
      leg.goal.addScaledVector(side, pivot.x + (bones[leg.upper] as Vector3).x * ((scale[pelvis] as Vector3).x - long)).addScaledVector(ahead, pivot.z);
      leg.goal.y += pivot.y;
      stepTo(figure, leg);
    }
    place(body, figure.limbs);
  }

  /** The ankle goes to its goal, the knee keeps to its side. */
  function stepTo(figure: Figure, { upper, lower, end, goal: to }: (typeof legs)[number]): void {
    const { turns, places } = body;
    const [from, knee, now] = [places[upper], places[lower], places[end]] as [Vector3, Vector3, Vector3];
    side.set(1, 0, 0).applyQuaternion(turns[end] as Quaternion);
    elbow.copy(knee).addScaledVector(from, -0.5).addScaledVector(now, -0.5).addScaledVector(ahead.crossVectors(side, UP), 0.01);
    twoBones((figure.limbs[lower] as Vector3).length(), (figure.limbs[end] as Vector3).length(), from, to, elbow);
    (turns[upper] as Quaternion).premultiply(next.setFromUnitVectors(offset.copy(knee).sub(from).normalize(), first));
    (turns[lower] as Quaternion).premultiply(next.setFromUnitVectors(offset.copy(now).sub(knee).normalize(), second));
  }

  /** The body rises by `lift` metres over the joints of its toes, which stay where they are. */
  function tiptoe(figure: Figure, lift: number): void {
    const middle = body.places[pelvis] as Vector3;
    for (const { end, toes, goal: to } of legs) {
      const now = body.places[end] as Vector3;
      side.set(1, 0, 0).applyQuaternion(body.turns[end] as Quaternion);
      ahead.crossVectors(side, UP);
      offset.copy(now).sub(body.places[toes] as Vector3);
      const [up, behind] = [offset.y, -offset.dot(ahead)];
      const angle = Math.asin(Math.min(1, (up + lift) / Math.hypot(up, behind))) - Math.atan2(up, behind);
      offset.copy(ahead).multiplyScalar(up * Math.sin(angle) + behind * (1 - Math.cos(angle))).addScaledVector(UP, lift);
      to.copy(now).add(offset);
      middle.addScaledVector(offset, 0.5);
      (body.turns[end] as Quaternion).premultiply(next.setFromAxisAngle(side, angle));
    }
    place(body, figure.limbs);
    for (const leg of legs) stepTo(figure, leg);
    place(body, figure.limbs);
  }

  /** Hands that rest on the own body, or carry something with both arms, go where that place is on this body. */
  function keepTouch(figure: Figure, { touch = [], frames: count, loop }: Clip, frame: number): void {
    for (const { hand: which, joint: name, first: start, last, grow } of touch) {
      const joint = indexOf[name] as number;
      const arm = arms[which];
      const amount = loop && start === 0 && last === count - 1 ? 1 : soft(Math.min(frame - start + SOFT, last - frame + SOFT) / SOFT);
      if (amount <= 0) continue;
      const { x, y, z } = figure.scale[joint] as Vector3;
      grown.set(grow.includes('x') ? x : 1, grow.includes('y') ? y : 1, grow.includes('z') ? z : 1);
      turn.copy(plain.turns[joint] as Quaternion).invert();
      goal.copy(plain.places[arm.hand] as Vector3).sub(plain.places[joint] as Vector3).applyQuaternion(turn).multiply(grown);
      goal.applyQuaternion(body.turns[joint] as Quaternion).add(body.places[joint] as Vector3);
      turn.premultiply(body.turns[joint] as Quaternion);
      bend(figure, which, elbowOf(arm).applyQuaternion(turn), hand.multiplyQuaternions(turn, plain.turns[arm.hand] as Quaternion), amount);
    }
  }

  /** Hands that take or set down something go to its place in the room, whoever does it. Who is too short for it goes on tiptoe. */
  function keepGoals(figure: Figure, { goals = [] }: Clip, frame: number, shift: Vector3 | undefined): void {
    let lift = 0;
    for (const { hand: which, frames: span } of goals) {
      const amount = share(span, frame);
      if (amount <= 0) continue;
      const { upper, lower, hand: end } = arms[which];
      const long = (figure.limbs[lower] as Vector3).length() + (figure.limbs[end] as Vector3).length();
      reachFor(figure, arms[which], shift).sub(body.places[upper] as Vector3);
      const short = goal.y - Math.sqrt(Math.max(long * long - goal.x * goal.x - goal.z * goal.z, 0.1 * long * long));
      lift = Math.max(lift, amount * Math.min(short, TIPTOE * (figure.scale[foot] as Vector3).z));
    }
    if (lift > 0) tiptoe(figure, lift);
    for (const { hand: which, frames: span } of goals) {
      const amount = share(span, frame);
      if (amount <= 0) continue;
      reachFor(figure, arms[which], shift);
      bend(figure, which, elbowOf(arms[which]), hand, amount);
    }
  }

  /** The wrist, for a hand that holds what the clip holds, moved by `shift`: into `goal`, and its turn into `hand`. */
  function reachFor({ scale }: Figure, { hand: end, grip }: (typeof arms)[Side], shift: Vector3 | undefined): Vector3 {
    hand.copy(plain.turns[end] as Quaternion);
    goal.copy(plain.places[end] as Vector3).add(offset.copy(grip).applyQuaternion(hand));
    if (shift) goal.add(shift);
    return goal.sub(offset.copy(grip).multiply(scale[end] as Vector3).applyQuaternion(hand));
  }

  const [way, aside, first, second, hinge, x, z] = list(7, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
  const [upperTurn, lowerTurn, before] = list(3, () => new Quaternion()) as [Quaternion, Quaternion, Quaternion];
  const basis = new Matrix4();

  /** Directions of two bones, `a` and `b` long, from `from` to `to`, with the joint between them towards `towards`: into `first` and `second`. */
  function twoBones(a: number, b: number, from: Vector3, to: Vector3, towards: Vector3): void {
    way.copy(to).sub(from);
    const long = way.length();
    const far = Math.min(Math.max(long, Math.abs(a - b) + 1e-4), (a + b) * 0.9985);
    way.divideScalar(Math.max(long, 1e-9));
    aside.copy(towards).addScaledVector(way, -towards.dot(way)).normalize();
    const cos = Math.min(1, Math.max(-1, (a * a + far * far - b * b) / (2 * a * far)));
    first.copy(way).multiplyScalar(cos).addScaledVector(aside, Math.sqrt(1 - cos * cos));
    second.copy(way).multiplyScalar(far).addScaledVector(first, -a).normalize();
  }

  /** The turn of a bone that runs along `down` and bends about `about`. */
  function limb(down: Vector3, about: Vector3, target: Quaternion): Quaternion {
    way.copy(down).negate();
    x.copy(about).addScaledVector(way, -about.dot(way)).normalize();
    return target.setFromRotationMatrix(basis.makeBasis(x, way, z.crossVectors(x, way)));
  }

  /** Brings the wrist to `goal`, turned like `wrist`, with the elbow towards `towards`; `amount` of it. */
  function bend(figure: Figure, which: Side, towards: Vector3, wrist: Quaternion, amount: number): void {
    const { upper, lower, hand: end, fingers } = arms[which];
    twoBones((figure.limbs[lower] as Vector3).length(), (figure.limbs[end] as Vector3).length(), body.places[upper] as Vector3, goal, towards);
    hinge.crossVectors(second, first);
    limb(first, hinge, upperTurn);
    limb(second, hinge, lowerTurn);
    // The forearm carries a part of the turn of the hand.
    before.copy(lowerTurn).invert().multiply(wrist);
    let twist = 2 * Math.atan2(before.y, before.w);
    if (Math.abs(twist) > Math.PI) twist -= Math.sign(twist) * 2 * Math.PI;
    lowerTurn.multiply(next.setFromAxisAngle(UP, twist * SHARED));

    const { turns } = body;
    before.copy(turns[end] as Quaternion).invert();
    (turns[upper] as Quaternion).slerp(upperTurn, amount);
    (turns[lower] as Quaternion).slerp(lowerTurn, amount);
    (turns[end] as Quaternion).slerp(wrist, amount);
    next.multiplyQuaternions(turns[end] as Quaternion, before);
    for (const finger of fingers) (turns[finger] as Quaternion).premultiply(next);
    place(body, figure.limbs);
  }

  /** Halfway between what two joints have turned away from the rest pose. */
  function turnHelpers(): void {
    for (let k = 0; k < helpers.length; k++) {
      const [a, b] = helpers[k] as [number, number];
      const half = (body.turns[parents.length + k] as Quaternion).multiplyQuaternions(body.turns[a] as Quaternion, unturned[a] as Quaternion);
      next.multiplyQuaternions(body.turns[b] as Quaternion, unturned[b] as Quaternion);
      mix(half, next, 1, 1).multiply(axes[b] as Quaternion);
      (body.places[parents.length + k] as Vector3).copy(body.places[b] as Vector3);
    }
  }

  return {
    joints: joints.length,
    pose(figure, clip, seconds, target, at, shift) {
      const frame = clip.loop ? (((seconds * fps) % clip.frames) + clip.frames) % clip.frames : Math.min(Math.max(seconds * fps, 0), clip.frames - 1);
      sample(clip, frame);
      const from = Math.floor(frame);
      const to = clip.loop ? (from + 1) % clip.frames : Math.min(from + 1, clip.frames - 1);
      const middle = plain.places[pelvis] as Vector3;
      middle.fromArray(hips, (clip.hips + from) * 3).lerp(offset.fromArray(hips, (clip.hips + to) * 3), frame - from);
      place(plain, bones);

      // Its height comes from below: soles, legs, hips.
      const { legs: leg, scale } = figure;
      (body.places[pelvis] as Vector3).set(middle.x * leg, ankle * (scale[foot] as Vector3).y + (middle.y + hip - ankle) * leg - hip * (scale[pelvis] as Vector3).y - figure.floor, middle.z * leg);
      for (let joint = 0; joint < parents.length; joint++) {
        (body.turns[joint] as Quaternion).multiplyQuaternions(figure.lean[joint] as Quaternion, plain.turns[joint] as Quaternion).multiply(figure.own[joint] as Quaternion);
      }
      place(body, figure.limbs);
      keepFeet(figure);
      keepTouch(figure, clip, frame);
      keepGoals(figure, clip, frame, shift);
      turnHelpers();
      for (let joint = 0; joint < joints.length; joint++) writeMatrix(body.turns[joint] as Quaternion, body.places[joint] as Vector3, figure.bind, joint * 12, target, at + joint * 12);
      shown = figure;
    },
    socket(name, target) {
      const { joint, at } = sockets[name] as { joint: number; at: [number, number, number] };
      if (!shown) return target.identity();
      const axis = body.turns[joint] as Quaternion;
      offset.set(...at).multiply(shown.scale[joint] as Vector3).applyQuaternion(axis).add(body.places[joint] as Vector3);
      return target.makeRotationFromQuaternion(axis).setPosition(offset);
    },
  };
}

/** So much of `a` and so much of `b`, the short way round. */
function mix(a: Quaternion, b: Quaternion, ofA: number, ofB: number): Quaternion {
  const k = a.dot(b) < 0 ? -ofB : ofB;
  return a.set(a.x * ofA + b.x * k, a.y * ofA + b.y * k, a.z * ofA + b.z * k, a.w * ofA + b.w * k).normalize();
}

/** Slow at both ends. */
function soft(part: number): number {
  const t = Math.min(1, Math.max(0, part));
  return t * t * (3 - 2 * t);
}

/** How much of a hand belongs to its goal: all between the second and the third frame. */
function share([from, there, until, back]: readonly number[], frame: number): number {
  return soft(Math.min((frame - (from as number)) / Math.max((there as number) - (from as number), 1), ((back as number) - frame) / Math.max((back as number) - (until as number), 1)));
}

/** The turn and place of a joint after its bind matrix, as the first three rows of a matrix. */
function writeMatrix({ x, y, z, w }: Quaternion, { x: px, y: py, z: pz }: Vector3, bind: Float32Array, from: number, target: Float32Array, to: number): void {
  const [xx, yy, zz, xy, xz, yz, wx, wy, wz] = [2 * x * x, 2 * y * y, 2 * z * z, 2 * x * y, 2 * x * z, 2 * y * z, 2 * w * x, 2 * w * y, 2 * w * z];
  for (let column = 0; column < 4; column++) {
    const [a, b, c] = [bind[from + column] as number, bind[from + 4 + column] as number, bind[from + 8 + column] as number];
    target[to + column] = (1 - yy - zz) * a + (xy - wz) * b + (xz + wy) * c;
    target[to + 4 + column] = (xy + wz) * a + (1 - xx - zz) * b + (yz - wx) * c;
    target[to + 8 + column] = (xz - wy) * a + (yz + wx) * b + (1 - xx - yy) * c;
  }
  target[to + 3] = (target[to + 3] as number) + px;
  target[to + 7] = (target[to + 7] as number) + py;
  target[to + 11] = (target[to + 11] as number) + pz;
}
