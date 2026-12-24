/**
 * One body that is put into its pose again and again, for one person after the other. Whoever pulls the strings goes
 * through the same steps every time: begin with a figure, play moments of clips over each other, bend joints, settle,
 * plant the feet, turn the head, put the hands where they belong, finish. Leaves nothing for the garbage collector.
 *
 * All places are metres in the space of the person: +z is ahead, +x to the left, the floor is y = 0.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Cast, Clip, Figure, Side } from './cast';

export interface Pose {
  turns: Quaternion[];
  places: Vector3[];
}

/** A foot on or above the floor: where its ankle would be if it stood flat, and how it is lifted from there. */
export interface Footing {
  x: number;
  z: number;
  /** Radians, like a heading: where the toes point. */
  turn: number;
  /** Radians: above 0 the heel is up and the foot rolls over the joint of the toes, below 0 it stands on its heel. */
  pitch: number;
  /** The same for the toes, against the floor. */
  toes: number;
  /** Metres from the floor to the lowest point of the sole. */
  lift: number;
}

/** How much of a clip each joint takes, 0 to 1. */
export type Mask = Float32Array;

export const SIDES: readonly Side[] = ['l', 'r'];
export const otherSide = (side: Side): Side => (side === 'l' ? 'r' : 'l');
/** Frames in which a hand finds the place on the body that it stays with. */
const SOFT = 6;
/** So much of the turn of a hand is shared by the forearm. */
const SHARED = 0.55;
/** Where the heel touches the floor, seen from the ankle: so far behind it, so far above the soles (metres). */
const HEEL = { behind: 0.052, above: 0.004 };
/** So far a body rises over its toes when an arm is too short. */
const TIPTOE = 0.06;
/** The sine of the angle from the floor to the ankle, seen from the toes, when a foot stands on them as high as it can. */
const STEEP = 0.96;
/** Limbs are never stretched further than this part of their length. */
const STRAIGHT = 0.9985;
const UP = new Vector3(0, 1, 0);
const LEFT = new Vector3(1, 0, 0);
const AHEAD = new Vector3(0, 0, 1);
const NOTHING = new Vector3();
/** Radians by which closed fingers and thumbs bend: art/people/clips/act.py. */
const CURL = { first: 1.361, second: 1.466, thumb: 0.768, thumbOut: 0.07, thumbIn: 0.454 };
/**
 * Radians from an open lid to a closed one, as clips have it. Lids that only sink a little do so on every face alike; from
 * a share of `SINKS` on they go down all the way, which is farther for wide eyes. `shut` in art/people/person.py does the same.
 */
const LID = 1.082;
const SINKS = 0.55;

const list = <T>(count: number, make: () => T) => Array.from({ length: count }, make);

interface Arm {
  upper: number;
  lower: number;
  hand: number;
  fingers: [number, number, number];
  grip: Vector3;
}

interface Leg {
  /** +1 left, −1 right. */
  way: number;
  upper: number;
  lower: number;
  end: number;
  toes: number;
  goal: Vector3;
  /** Turns from a bone that runs straight down to the bone as it lies in the rest pose. */
  upperRest: Quaternion;
  lowerRest: Quaternion;
}

interface Play {
  clip: Clip;
  frame: number;
  share: number;
  mask: Mask | null;
  mirrored: boolean;
  /** How far the place its hands reach for lies from the one it was made for. */
  shift: Vector3;
  /** Its hands are led by somebody else. */
  isLed: boolean;
}

export class Puppet {
  /** Rows of matrices: joints, helpers, the two eyes, and what somebody always has with them. */
  readonly rows: number;
  /** The clips on the average body, and the person. */
  readonly plain: Pose;
  readonly body: Pose;
  /** How much of a tiptoe is allowed, 0 to 1. */
  rises = 1;
  /** Where that thing has its grip, and how it is turned: belongings.ts says it, or else it goes with the left hand. */
  readonly held = { at: new Vector3(), turn: new Quaternion(), isSet: false };
  figure: Figure;
  readonly index: Readonly<Record<string, number>>;
  readonly arms: Readonly<Record<Side, Arm>>;
  readonly legs: Readonly<Record<Side, Leg>>;

  private readonly cast: Cast;
  /** Joints without helpers. */
  private readonly count: number;
  /** Height of the ankle of the average person, and from the pelvis to the hip joint. */
  private readonly ankle: number;
  private readonly hip: number;
  private readonly rest: Quaternion[];
  private readonly unrest: Quaternion[];
  /** From joint to joint on the average body. */
  private readonly bones: Vector3[];
  /** The joint on the other side; itself for those in the middle. */
  private readonly twin: number[];
  /** Everything that hangs on a joint, parents first. */
  private readonly below: number[][];
  private readonly local: Quaternion[];
  private readonly hips = new Vector3();
  private readonly plays: Play[];
  private played = 0;
  /** Where each eye has slid to on the face, in metres: to its left, up. */
  private readonly eyes: Record<Side, Vector3> = { l: new Vector3(), r: new Vector3() };
  /** From the rest pose to the axes of what hangs from the grip of the left hand. */
  private readonly heldBind: Float32Array;

  constructor(cast: Cast) {
    this.cast = cast;
    const { rig: { joints, parents, at, frames, sockets } } = cast;
    this.count = parents.length;
    this.rows = joints.length + 3;
    this.index = Object.fromEntries(joints.map((name, joint) => [name, joint]));
    this.rest = frames.map((frame) => new Quaternion(...frame));
    this.unrest = this.rest.map((axis) => axis.clone().invert());
    this.bones = parents.map((parent, joint) =>
      parent < 0 ? new Vector3() : new Vector3(...(at[joint] as [number, number, number])).sub(new Vector3(...(at[parent] as [number, number, number]))).applyQuaternion(this.unrest[parent] as Quaternion));
    this.twin = joints.slice(0, this.count).map((name) => this.index[name.replace(/_[lr]$/, (end) => (end === '_l' ? '_r' : '_l'))] as number);
    this.below = parents.map((_, top) => {
      const found: number[] = [];
      parents.forEach((parent, joint) => {
        if (parent === top || found.includes(parent)) found.push(joint);
      });
      return found;
    });
    this.local = list(this.count, () => new Quaternion());
    this.plain = { turns: list(this.count, () => new Quaternion()), places: list(this.count, () => new Vector3()) };
    this.body = { turns: list(joints.length, () => new Quaternion()), places: list(joints.length, () => new Vector3()) };
    this.figure = Object.values(cast.figures)[0] as Figure;
    this.plays = list(12, () => ({ clip: Object.values(cast.clips)[0] as Clip, frame: 0, share: 0, mask: null, mirrored: false, shift: new Vector3(), isLed: false }));

    const jointOf = (name: string) => this.index[name] as number;
    const armOf = (side: Side): Arm => ({
      upper: jointOf(`upperarm_${side}`), lower: jointOf(`lowerarm_${side}`), hand: jointOf(`hand_${side}`),
      fingers: [jointOf(`fingers_01_${side}`), jointOf(`fingers_02_${side}`), jointOf(`thumb_${side}`)],
      grip: new Vector3(...(sockets[`grip_${side}`] as { at: [number, number, number] }).at),
    });
    const legOf = (side: Side): Leg => {
      const [upper, lower, end, toes] = ['thigh', 'calf', 'foot', 'ball'].map((name) => jointOf(`${name}_${side}`)) as [number, number, number, number];
      const restOf = (bone: Vector3) => limb(v1.copy(bone).normalize(), LEFT, new Quaternion()).invert();
      return { way: side === 'l' ? 1 : -1, upper, lower, end, toes, goal: new Vector3(), upperRest: restOf(this.bones[lower] as Vector3), lowerRest: restOf(this.bones[end] as Vector3) };
    };
    this.arms = { l: armOf('l'), r: armOf('r') };
    this.legs = { l: legOf('l'), r: legOf('r') };
    this.ankle = (at[this.legs.l.end] as number[])[1] as number;
    this.hip = (this.bones[this.legs.l.upper] as Vector3).y;
    const { hand, grip } = this.arms.l;
    const axes = this.rest[hand] as Quaternion;
    v2.copy(grip).applyQuaternion(axes).add(v3.fromArray(at[hand] as number[]));
    this.heldBind = Float32Array.from([LEFT, UP, AHEAD].flatMap((axis) => {
      const { x, y, z } = v1.copy(axis).applyQuaternion(axes);
      return [x, y, z, -v1.dot(v2)];
    }));
  }

  /* ------------------------------------------------------------------ clips */

  begin(figure: Figure): void {
    this.figure = figure;
    this.played = 0;
    this.eyes.l.set(0, 0, 0);
    this.eyes.r.set(0, 0, 0);
    this.held.isSet = false;
  }

  /** The frame of a clip at this time, for clips that loop and those that end. */
  frameAt({ loop, frames }: Clip, seconds: number): number {
    const frame = seconds * this.cast.fps;
    return loop ? ((frame % frames) + frames) % frames : Math.min(Math.max(frame, 0), frames - 1);
  }

  /**
   * Mixes a moment of a clip in: `share` of it, for each joint times what the mask says. The first one is taken whole.
   * `shift` says how far the place that its hands reach for lies from the one the clip was made for; null leaves them
   * to whoever calls this.
   */
  play(clip: Clip, frame: number, share = 1, mask: Mask | null = null, mirrored = false, shift: Vector3 | null = NOTHING): void {
    const isFirst = this.played === 0;
    if (!isFirst && share <= 0.001) return;
    const play = this.plays[this.played];
    if (!play) return;
    this.played++;
    play.clip = clip;
    play.frame = frame;
    play.share = isFirst ? 1 : share;
    play.mask = isFirst ? null : mask;
    play.mirrored = mirrored;
    play.shift.copy(shift ?? NOTHING);
    play.isLed = shift === null;

    const { frames: count, loop, tracks } = clip;
    const { turns: keys, hips } = this.cast;
    const from = Math.floor(frame);
    const to = loop ? (from + 1) % count : Math.min(from + 1, count - 1);
    const part = frame - from;
    for (let joint = 0; joint < this.count; joint++) {
      const much = isFirst ? 1 : share * (mask ? (mask[joint] as number) : 1);
      if (much <= 0) continue;
      const track = tracks[mirrored ? (this.twin[joint] as number) : joint] as number;
      if (track < 0) q1.fromArray(keys, (-1 - track) * 4).normalize();
      else {
        q1.fromArray(keys, (track + from) * 4);
        q2.fromArray(keys, (track + to) * 4);
        mix(q1, q2, 1 - part, part);
      }
      if (mirrored) q1.set(q1.x, -q1.y, -q1.z, q1.w);
      const now = this.local[joint] as Quaternion;
      if (much >= 1) now.copy(q1);
      else mix(now, q1, 1 - much, much);
    }
    const much = isFirst ? 1 : share * (mask ? (mask[0] as number) : 1);
    if (much <= 0) return;
    v1.fromArray(hips, (clip.hips + from) * 3).lerp(v2.fromArray(hips, (clip.hips + to) * 3), part);
    if (mirrored) v1.x = -v1.x;
    if (isFirst) this.hips.copy(v1);
    else this.hips.lerp(v1, much);
  }

  /** Bends a joint a little further: radians about the axes of its parent. x bends forwards, y turns to the left, z tips to the right. */
  bend(joint: number, x: number, y = 0, z = 0): void {
    const now = this.local[joint] as Quaternion;
    now.premultiply(q1.set(Math.sin(x / 2), 0, 0, Math.cos(x / 2)));
    if (y !== 0) now.premultiply(q1.set(0, Math.sin(y / 2), 0, Math.cos(y / 2)));
    if (z !== 0) now.premultiply(q1.set(0, 0, Math.sin(z / 2), Math.cos(z / 2)));
  }

  /** Lets a joint go towards the turn it has when nothing pulls at it: 0 not at all, 1 altogether. */
  loosen(joint: number, much: number): void {
    const parent = this.cast.rig.parents[joint] as number;
    q1.multiplyQuaternions(this.unrest[parent] as Quaternion, this.rest[joint] as Quaternion);
    mix(this.local[joint] as Quaternion, q1, 1 - much, much);
  }

  /** From the turns against the parents to the pose: first of the average body, then of the person. */
  settle(): void {
    const { cast: { rig: { parents } }, figure: { lean, own, limbs, scale, legs: long, floor }, plain, body, local, ankle, hip, hips: middle } = this;
    for (let joint = 0; joint < this.count; joint++) {
      const turn = (plain.turns[joint] as Quaternion).copy(local[joint] as Quaternion);
      if (joint > 0) turn.premultiply(plain.turns[parents[joint] as number] as Quaternion);
    }
    (plain.places[0] as Vector3).copy(middle);
    for (let joint = 1; joint < this.count; joint++) hang(plain, joint, parents[joint] as number, this.bones);

    // Its height comes from below: soles, legs, hips.
    (body.places[0] as Vector3).set(middle.x * long, ankle * (scale[this.legs.l.end] as Vector3).y + (middle.y + hip - ankle) * long - hip * (scale[0] as Vector3).y - floor, middle.z * long);
    for (let joint = 0; joint < this.count; joint++) {
      (body.turns[joint] as Quaternion).multiplyQuaternions(lean[joint] as Quaternion, plain.turns[joint] as Quaternion).multiply(own[joint] as Quaternion);
    }
    for (let joint = 1; joint < this.count; joint++) hang(body, joint, parents[joint] as number, limbs);
  }

  /** Moves the whole body, feet and all. Plant them again afterwards. */
  shift(x: number, y: number, z: number): void {
    for (let joint = 0; joint < this.count; joint++) {
      const place = this.body.places[joint] as Vector3;
      place.x += x;
      place.y += y;
      place.z += z;
    }
  }

  /** Puts everything that hangs on a joint to where it belongs again. */
  private follow(top: number): void {
    const { cast: { rig: { parents } }, body, figure: { limbs } } = this;
    for (const joint of this.below[top] as number[]) hang(body, joint, parents[joint] as number, limbs);
  }

  /** Turns a joint and everything on it, about the axes of the person. */
  turnAll(top: number, turn: Quaternion): void {
    (this.body.turns[top] as Quaternion).premultiply(turn);
    for (const joint of this.below[top] as number[]) (this.body.turns[joint] as Quaternion).premultiply(turn);
    this.follow(top);
  }

  /** Where the axes of a joint look, against the rest pose: what was ahead, and what was to the left. */
  facing(joint: number, ahead: Vector3, left: Vector3): void {
    q1.multiplyQuaternions(this.body.turns[joint] as Quaternion, this.unrest[joint] as Quaternion);
    ahead.set(0, 0, 1).applyQuaternion(q1);
    left.set(1, 0, 0).applyQuaternion(q1);
  }

  /* ------------------------------------------------------------------ feet */

  /** Where the clips put a foot, for this person: what stands still for the average body stands still for all. */
  readFoot(side: Side, target: Footing): Footing {
    const { plain, bones, ankle, figure: { legs: long, scale } } = this;
    const { end, toes, upper } = this.legs[side];
    const place = plain.places[end] as Vector3;
    readTurn(plain.turns[toes] as Quaternion, target);
    target.toes = target.pitch;
    readTurn(plain.turns[end] as Quaternion, target);
    roll(target.pitch, bones[toes] as Vector3, HEEL.above - ankle, -HEEL.behind, v1);
    // Broad hips set the feet apart, to the side of each foot.
    const out = (bones[upper] as Vector3).x * ((scale[0] as Vector3).x - long);
    const sin = Math.sin(target.turn);
    const cos = Math.cos(target.turn);
    target.x = (place.x - sin * v1.z) * long + cos * out;
    target.z = (place.z - cos * v1.z) * long - sin * out;
    target.lift = (place.y - ankle - v1.y) * long;
    return target;
  }

  /** Where the ankle of a foot has to be. Heels and toes roll by their own size. */
  private ankleOf(side: Side, { x, z, turn, pitch, lift }: Footing): Vector3 {
    const { bones, ankle, figure: { scale, floor } } = this;
    const { end, toes, goal: to } = this.legs[side];
    const size = scale[end] as Vector3;
    v2.copy(bones[toes] as Vector3).multiply(size);
    roll(pitch, v2, (HEEL.above - ankle) * size.y, -HEEL.behind * size.z, v1);
    return to.set(x + Math.sin(turn) * v1.z, ankle * size.y - floor + v1.y + lift, z + Math.cos(turn) * v1.z);
  }

  /**
   * Metres by which the hips have to come down so that a leg reaches its foot without being quite straight; below 0 there
   * is room. `most` is the part of its length a leg may have.
   */
  tooHigh(side: Side, foot: Footing, most: number): number {
    const { body, figure: { limbs } } = this;
    const { upper, lower, end } = this.legs[side];
    const to = this.ankleOf(side, foot);
    const from = body.places[upper] as Vector3;
    const long = ((limbs[lower] as Vector3).length() + (limbs[end] as Vector3).length()) * most;
    const flat = (to.x - from.x) ** 2 + (to.z - from.z) ** 2;
    return from.y - to.y - Math.sqrt(Math.max(long * long - flat, 0.04 * long * long));
  }

  /** Feet go where those of the clips go, and the legs follow, with the knees on the side where they are. */
  keepFeet(): void {
    for (const side of SIDES) {
      this.ankleOf(side, this.readFoot(side, read));
      this.bendLeg(side);
    }
  }

  /** The ankle goes to its goal, the knee keeps to its side. */
  private bendLeg(side: Side): void {
    const { body: { turns, places }, figure: { limbs } } = this;
    const { upper, lower, end, goal: to } = this.legs[side];
    const from = places[upper] as Vector3;
    const knee = places[lower] as Vector3;
    const now = places[end] as Vector3;
    v5.set(1, 0, 0).applyQuaternion(turns[end] as Quaternion);
    v3.copy(knee).addScaledVector(from, -0.5).addScaledVector(now, -0.5).addScaledVector(v6.crossVectors(v5, UP), 0.01);
    twoBones((limbs[lower] as Vector3).length(), (limbs[end] as Vector3).length(), from, to, v3);
    (turns[upper] as Quaternion).premultiply(q1.setFromUnitVectors(v5.copy(knee).sub(from).normalize(), first));
    (turns[lower] as Quaternion).premultiply(q1.setFromUnitVectors(v5.copy(now).sub(knee).normalize(), second));
    this.follow(upper);
  }

  /** Puts a foot anywhere, and the leg follows: the knee points where foot and hips point, more to the foot. */
  plant(side: Side, foot: Footing): void {
    const { body: { turns, places }, figure: { limbs, lean } } = this;
    const { upper, lower, end, toes, way: out, goal: to, upperRest, lowerRest } = this.legs[side];
    q1.setFromAxisAngle(UP, foot.turn);
    (turns[end] as Quaternion).setFromAxisAngle(LEFT, foot.pitch).premultiply(q1).premultiply(lean[end] as Quaternion);
    (turns[toes] as Quaternion).setFromAxisAngle(LEFT, foot.toes).premultiply(q1).premultiply(lean[toes] as Quaternion);
    this.ankleOf(side, foot);

    const facing = this.hipsFace();
    const knee = facing + Math.atan2(Math.sin(foot.turn - facing), Math.cos(foot.turn - facing)) * 0.65;
    v3.set(0.05 * out * Math.cos(knee) + Math.sin(knee), 0.06, Math.cos(knee) - 0.05 * out * Math.sin(knee));
    twoBones((limbs[lower] as Vector3).length(), (limbs[end] as Vector3).length(), places[upper] as Vector3, to, v3);
    v4.crossVectors(first, second);
    if (v4.lengthSq() < 1e-10) v4.crossVectors(first, v3);
    limb(first, v4, turns[upper] as Quaternion).multiply(upperRest).premultiply(lean[upper] as Quaternion);
    limb(second, v4, turns[lower] as Quaternion).multiply(lowerRest).premultiply(lean[lower] as Quaternion);
    this.follow(upper);
  }

  /** How far a thigh is forwards from straight down and how far outwards, as the hips face, in radians: x and y of the result. */
  thigh(side: Side, target: Vector3): Vector3 {
    const { upper, way: out } = this.legs[side];
    const [sin, cos] = [Math.sin(this.hipsFace()), Math.cos(this.hipsFace())];
    const { x, y, z } = v1.set(0, -1, 0).applyQuaternion(this.body.turns[upper] as Quaternion);
    const ahead = x * sin + z * cos;
    return target.set(Math.atan2(ahead, -y), Math.atan2((x * cos - z * sin) * out, Math.hypot(y, ahead)), 0);
  }

  /** Cloth in front of a thigh and behind it: radians from straight down, forwards, backwards and outwards. */
  drape(side: Side, front: number, back: number, aside: number): void {
    const { index, body: { turns } } = this;
    q1.setFromAxisAngle(UP, this.hipsFace());
    q2.setFromAxisAngle(AHEAD, this.legs[side].way * aside);
    (turns[index[`skirt_front_${side}`] as number] as Quaternion).setFromAxisAngle(LEFT, -front).premultiply(q1).multiply(q2);
    (turns[index[`skirt_back_${side}`] as number] as Quaternion).setFromAxisAngle(LEFT, back).premultiply(q1).multiply(q2);
  }

  private hipsFace(): number {
    const { x, y, z, w } = this.body.turns[0] as Quaternion;
    return Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y));
  }

  /** The body rises by `lift` metres over the joints of its toes, which stay where they are. */
  tiptoe(wanted: number): void {
    const { body } = this;
    const middle = body.places[0] as Vector3;
    let lift = wanted * this.rises;
    for (const side of SIDES) {
      // No further than feet can stand on their toes.
      const { end, toes } = this.legs[side];
      v1.copy(body.places[end] as Vector3).sub(body.places[toes] as Vector3);
      lift = Math.min(lift, v1.length() * STEEP - v1.y);
    }
    if (lift <= 0) return;
    for (const side of SIDES) {
      const { end, toes, goal: to } = this.legs[side];
      const now = body.places[end] as Vector3;
      v5.set(1, 0, 0).applyQuaternion(body.turns[end] as Quaternion);
      v6.crossVectors(v5, UP);
      v1.copy(now).sub(body.places[toes] as Vector3);
      const up = v1.y;
      const behind = -v1.dot(v6);
      const angle = Math.asin(Math.min(1, (up + lift) / Math.hypot(up, behind))) - Math.atan2(up, behind);
      v1.copy(v6).multiplyScalar(up * Math.sin(angle) + behind * (1 - Math.cos(angle))).addScaledVector(UP, lift);
      to.copy(now).add(v1);
      middle.addScaledVector(v1, 0.5);
      (body.turns[end] as Quaternion).premultiply(q1.setFromAxisAngle(v5, angle));
    }
    this.follow(0);
    for (const side of SIDES) this.bendLeg(side);
  }

  /** Moves the hips over feet that stay where they are; only the right one may take a step, by `foot`. */
  leanOver(x: number, y: number, z: number, foot: Vector3 = NOTHING): void {
    const { body } = this;
    for (const side of SIDES) this.legs[side].goal.copy(body.places[this.legs[side].end] as Vector3);
    this.legs.r.goal.addScaledVector(foot, this.rises);
    const middle = body.places[0] as Vector3;
    middle.x += x * this.rises;
    middle.y += y * this.rises;
    middle.z += z * this.rises;
    this.follow(0);
    // No leg gets longer by that.
    let down = 0;
    for (const side of SIDES) {
      const { upper, lower, end, goal: to } = this.legs[side];
      const from = body.places[upper] as Vector3;
      const long = ((this.figure.limbs[lower] as Vector3).length() + (this.figure.limbs[end] as Vector3).length()) * 0.998;
      down = Math.max(down, from.y - to.y - Math.sqrt(Math.max(0, long * long - (to.x - from.x) ** 2 - (to.z - from.z) ** 2)));
    }
    if (down > 0) {
      middle.y -= down;
      this.follow(0);
    }
    for (const side of SIDES) this.bendLeg(side);
  }

  /* ------------------------------------------------------------------ hands */

  /** Between the two hands of a clip lie other shoulders than ours: where the elbow points comes from the clip. */
  private elbowOf({ upper, lower, hand }: Arm): Vector3 {
    const { places } = this.plain;
    return elbow.copy(places[lower] as Vector3).addScaledVector(places[upper] as Vector3, -0.5).addScaledVector(places[hand] as Vector3, -0.5);
  }

  /** Hands that rest on the own body in a clip, or carry something with both arms, go where that place is on this body. */
  keepTouch(): void {
    const { plain, body, figure: { scale } } = this;
    for (let k = 0; k < this.played; k++) {
      const { clip: { touch, frames: count, loop }, frame, share, mask, mirrored } = this.plays[k] as Play;
      if (!touch) continue;
      for (const { hand: which, joint: name, first: start, last, grow } of touch) {
        const arm = this.arms[mirrored ? otherSide(which) : which];
        const joint = mirrored ? (this.twin[this.index[name] as number] as number) : (this.index[name] as number);
        const holds = loop && start === 0 && last === count - 1 ? 1 : soft(Math.min(frame - start + SOFT, last - frame + SOFT) / SOFT);
        const amount = holds * share * (mask ? (mask[arm.hand] as number) : 1) * this.leftOver(k, arm.hand);
        if (amount <= 0.001) continue;
        const { x, y, z } = scale[joint] as Vector3;
        v5.set(grow.includes('x') ? x : 1, grow.includes('y') ? y : 1, grow.includes('z') ? z : 1);
        q3.copy(plain.turns[joint] as Quaternion).invert();
        goal.copy(plain.places[arm.hand] as Vector3).sub(plain.places[joint] as Vector3).applyQuaternion(q3).multiply(v5);
        goal.applyQuaternion(body.turns[joint] as Quaternion).add(body.places[joint] as Vector3);
        q3.premultiply(body.turns[joint] as Quaternion);
        this.elbowOf(arm).applyQuaternion(q3);
        q4.multiplyQuaternions(q3, plain.turns[arm.hand] as Quaternion);
        this.bendArm(arm, amount);
      }
    }
  }

  /** What part of a clip is still to be seen under those that were played after it. */
  private leftOver(k: number, joint: number): number {
    let left = 1;
    for (let i = k + 1; i < this.played; i++) {
      const { share, mask } = this.plays[i] as Play;
      left *= 1 - share * (mask ? (mask[joint] as number) : 1);
    }
    return left;
  }

  /** Hands that take or set down something in a clip go to its place in the room, whoever does it. Who is too short for it goes on tiptoe. */
  keepGoals(): void {
    const { body, figure: { limbs, scale } } = this;
    let lift = 0;
    for (let k = 0; k < this.played; k++) {
      const { clip: { goals }, frame, share, shift, isLed } = this.plays[k] as Play;
      if (!goals || isLed) continue;
      for (const { hand: which, frames } of goals) {
        const amount = goalShare(frames, frame) * share;
        if (amount <= 0) continue;
        const arm = this.arms[which];
        const long = (limbs[arm.lower] as Vector3).length() + (limbs[arm.hand] as Vector3).length();
        this.wristFor(arm, shift).sub(body.places[arm.upper] as Vector3);
        const short = goal.y - Math.sqrt(Math.max(long * long - goal.x * goal.x - goal.z * goal.z, 0.1 * long * long));
        lift = Math.max(lift, amount * Math.min(short, TIPTOE * (scale[this.legs.l.end] as Vector3).z));
      }
    }
    if (lift > 0) this.tiptoe(lift);
    for (let k = 0; k < this.played; k++) {
      const { clip: { goals }, frame, share, shift, isLed } = this.plays[k] as Play;
      if (!goals || isLed) continue;
      for (const { hand: which, frames } of goals) {
        const amount = goalShare(frames, frame) * share;
        if (amount <= 0) continue;
        const arm = this.arms[which];
        this.wristFor(arm, shift);
        this.elbowOf(arm);
        this.bendArm(arm, amount);
      }
    }
  }

  /** The wrist, for a hand that holds what the clip holds, moved by `shift`: into `goal`, and its turn into `q4`. */
  private wristFor({ hand, grip }: Arm, shift: Vector3): Vector3 {
    q4.copy(this.plain.turns[hand] as Quaternion);
    goal.copy(this.plain.places[hand] as Vector3).add(v1.copy(grip).applyQuaternion(q4)).add(shift);
    return goal.sub(v1.copy(grip).multiply(this.figure.scale[hand] as Vector3).applyQuaternion(q4));
  }

  /** Where the middle of a held thing is in this hand. */
  gripOf(side: Side, target: Vector3): Vector3 {
    const { hand, grip } = this.arms[side];
    return target.copy(grip).multiply(this.figure.scale[hand] as Vector3).applyQuaternion(this.body.turns[hand] as Quaternion).add(this.body.places[hand] as Vector3);
  }

  /** How much wider, higher and deeper than usual the hips are. */
  get wide(): Vector3 {
    return this.figure.scale[0] as Vector3;
  }

  /** Metres that are missing from the shoulder to a thing at `at`, held by a hand that is turned like `turn`. Below 0 the arm is long enough. */
  missing(side: Side, at: Vector3, turn: Quaternion): number {
    const { figure: { limbs, scale }, body } = this;
    const { upper, lower, hand, grip } = this.arms[side];
    v1.copy(grip).multiply(scale[hand] as Vector3).applyQuaternion(turn);
    return v1.negate().add(at).distanceTo(body.places[upper] as Vector3) - ((limbs[lower] as Vector3).length() + (limbs[hand] as Vector3).length()) * 0.985;
  }

  /** Brings the middle of what a hand holds to `at`, the hand turned like `turn`, the elbow towards `out`; `amount` of it. */
  reach(side: Side, at: Vector3, turn: Quaternion, out: Vector3, amount: number): void {
    if (amount <= 0.001) return;
    const arm = this.arms[side];
    q4.copy(turn);
    goal.copy(at).sub(v1.copy(arm.grip).multiply(this.figure.scale[arm.hand] as Vector3).applyQuaternion(q4));
    elbow.copy(out);
    this.bendArm(arm, amount);
  }

  /** Brings the wrist to `goal`, turned like `q4`, with the elbow towards `elbow`; `amount` of it. */
  private bendArm({ upper, lower, hand, fingers }: Arm, amount: number): void {
    const { body: { turns, places }, figure: { limbs } } = this;
    twoBones((limbs[lower] as Vector3).length(), (limbs[hand] as Vector3).length(), places[upper] as Vector3, goal, elbow);
    v4.crossVectors(second, first);
    limb(first, v4, q5);
    limb(second, v4, q6);
    // The forearm carries a part of the turn of the hand.
    q1.copy(q6).invert().multiply(q4);
    let twist = 2 * Math.atan2(q1.y, q1.w);
    if (Math.abs(twist) > Math.PI) twist -= Math.sign(twist) * 2 * Math.PI;
    q6.multiply(q2.setFromAxisAngle(UP, twist * SHARED));

    q1.copy(turns[hand] as Quaternion).invert();
    (turns[upper] as Quaternion).slerp(q5, amount);
    (turns[lower] as Quaternion).slerp(q6, amount);
    (turns[hand] as Quaternion).slerp(q4, amount);
    q1.premultiply(turns[hand] as Quaternion);
    for (const finger of fingers) (turns[finger] as Quaternion).premultiply(q1);
    this.follow(upper);
  }

  /** The turn of a hand whose fingers point along `fingers` and whose palm looks to `palm`. */
  handTurn(side: Side, fingers: Vector3, palm: Vector3, target: Quaternion): Quaternion {
    return limb(way.copy(fingers), v1.copy(palm).multiplyScalar(side === 'l' ? -1 : 1), target);
  }

  /** Closes a hand: 0 is flat, 1 a fist, for the fingers and for the thumb; `amount` of it. */
  curl(side: Side, closed: number, thumb: number, amount: number): void {
    if (amount <= 0.001) return;
    const { turns } = this.body;
    const { hand, fingers } = this.arms[side];
    const out = side === 'l' ? -0.5 : 0.5;
    const palm = turns[hand] as Quaternion;
    const one = turns[fingers[0]] as Quaternion;
    q1.set(0, 0, Math.sin(out * closed * CURL.first), Math.cos(out * closed * CURL.first)).premultiply(palm);
    one.slerp(q1, amount);
    q1.set(0, 0, Math.sin(out * closed * CURL.second), Math.cos(out * closed * CURL.second)).premultiply(one);
    (turns[fingers[1]] as Quaternion).slerp(q1, amount);
    const aside = out * (CURL.thumbOut + CURL.thumb * thumb);
    q2.setFromAxisAngle(LEFT, CURL.thumbIn * thumb);
    q1.set(0, 0, Math.sin(aside), Math.cos(aside)).multiply(q2).premultiply(palm);
    (turns[fingers[2]] as Quaternion).slerp(q1, amount);
    this.follow(hand);
  }

  /* ------------------------------------------------------------------ face */

  /** Slides the eyes over the face: metres to the left and up. The lids go along. */
  slideEyes(x: number, y: number): void {
    // On a round face the outer one also goes back a little.
    this.eyes.l.set(x, y, -Math.max(0, x) * 0.35 - Math.abs(y) * 0.12);
    this.eyes.r.set(x, y, -Math.max(0, -x) * 0.35 - Math.abs(y) * 0.12);
  }

  /** Lids: 0 as they rest, 1 closed, below 0 wide. Brows: radians up, and drawn together. Jaw: radians open. */
  moveFace(lidLeft: number, lidRight: number, upLeft: number, upRight: number, frown: number, jaw: number): void {
    const { index, body: { turns } } = this;
    (turns[index.jaw as number] as Quaternion).multiply(q1.setFromAxisAngle(LEFT, jaw));
    this.closeLid(index.lid_l as number, lidLeft);
    this.closeLid(index.lid_r as number, lidRight);
    q1.set(0, 0, Math.sin(-frown / 2), Math.cos(frown / 2)).multiply(q2.setFromAxisAngle(LEFT, -upLeft));
    (turns[index.brow_l as number] as Quaternion).multiply(q1);
    q1.set(0, 0, Math.sin(frown / 2), Math.cos(frown / 2)).multiply(q2.setFromAxisAngle(LEFT, -upRight));
    (turns[index.brow_r as number] as Quaternion).multiply(q1);
  }

  /** Adds to what the clip does with a lid, which turns about one axis of the head. */
  private closeLid(lid: number, more: number): void {
    const { index, body: { turns }, figure: { own, shut } } = this;
    const head = turns[index.head as number] as Quaternion;
    const { x, w } = q1.copy(head).conjugate().multiply(turns[lid] as Quaternion);
    const { x: hangX, w: hangW } = own[lid] as Quaternion;
    const hangs = 2 * Math.atan2(hangX, hangW);
    const part = (2 * Math.atan2(x, w) - hangs) / LID + Math.max(-0.5, more);
    const down = Math.min(1, Math.max(0, (part - SINKS) / (1 - SINKS)));
    const all = hangs + Math.min(1, part) * LID + (shut - hangs - LID) * down * down * (3 - 2 * down);
    (turns[lid] as Quaternion).copy(head).multiply(q1.setFromAxisAngle(LEFT, all));
  }

  /* ------------------------------------------------------------------ result */

  /** Halfway between what two joints have turned away from the rest pose. */
  private turnHelpers(): void {
    const { cast: { rig: { helpers } }, body, unrest, rest } = this;
    for (let k = 0; k < helpers.length; k++) {
      const [a, b] = helpers[k] as [number, number];
      const half = (body.turns[this.count + k] as Quaternion).multiplyQuaternions(body.turns[a] as Quaternion, unrest[a] as Quaternion);
      q1.multiplyQuaternions(body.turns[b] as Quaternion, unrest[b] as Quaternion);
      mix(half, q1, 1, 1).multiply(rest[b] as Quaternion);
      (body.places[this.count + k] as Vector3).copy(body.places[b] as Vector3);
    }
  }

  /** Writes twelve numbers per row into `target`, from `at` on: what the shader wants (docs/architecture.md, 7.8). */
  finish(target: Float32Array, at: number): void {
    const { index, body: { turns, places }, figure: { bind }, eyes } = this;
    this.turnHelpers();
    const face = index.head as number;
    const head = turns[face] as Quaternion;
    for (const side of SIDES) (places[side === 'l' ? (index.lid_l as number) : (index.lid_r as number)] as Vector3).add(v1.copy(eyes[side]).applyQuaternion(head));
    const own = turns.length;
    for (let joint = 0; joint < own; joint++) writeMatrix(turns[joint] as Quaternion, places[joint] as Vector3, bind, joint * 12, target, at + joint * 12);
    for (let k = 0; k < 2; k++) {
      v1.copy(eyes[k === 0 ? 'l' : 'r']).applyQuaternion(head).add(places[face] as Vector3);
      writeMatrix(head, v1, bind, face * 12, target, at + (own + k) * 12);
    }
    const { held, heldBind } = this;
    if (!held.isSet) {
      this.gripOf('l', held.at);
      held.turn.copy(turns[this.arms.l.hand] as Quaternion);
    }
    writeMatrix(held.turn, held.at, heldBind, 0, target, at + (own + 2) * 12);
  }

  /** Where a socket is now, in the space of the person, with the axes of its joint. */
  socket(name: string, target: Matrix4): Matrix4 {
    const { joint, at: [x, y, z] } = this.cast.rig.sockets[name] as { joint: number; at: [number, number, number] };
    const axis = this.body.turns[joint] as Quaternion;
    v1.set(x, y, z).multiply(this.figure.scale[joint] as Vector3).applyQuaternion(axis).add(this.body.places[joint] as Vector3);
    return target.makeRotationFromQuaternion(axis).setPosition(v1);
  }
}

/* ------------------------------------------------------------------ arithmetic */

const [v1, v2, v3, v4, v5, v6, goal, elbow] = list(8, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
const [q1, q2, q3, q4, q5, q6] = list(6, () => new Quaternion()) as [Quaternion, Quaternion, Quaternion, Quaternion, Quaternion, Quaternion];
const [way, beside, first, second, x1, z1] = list(6, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
const basis = new Matrix4();
const read: Footing = { x: 0, z: 0, turn: 0, pitch: 0, toes: 0, lift: 0 };

function hang({ turns, places }: Pose, joint: number, parent: number, limbs: readonly Vector3[]): void {
  (places[joint] as Vector3).copy(limbs[joint] as Vector3).applyQuaternion(turns[parent] as Quaternion).add(places[parent] as Vector3);
}

/** How a foot is turned, and how far it is tilted: into `turn` and `pitch`. */
function readTurn({ x, y, z, w }: Quaternion, target: Footing): void {
  target.turn = Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y));
  target.pitch = Math.asin(Math.min(1, Math.max(-1, 2 * (w * x - y * z))));
}

/**
 * How far the ankle moves up (y) and ahead (z) when a foot that stood flat rolls over the joint of its toes (`ball`, seen
 * from the ankle) or, with a pitch below 0, over its heel.
 */
function roll(pitch: number, ball: Vector3, heelY: number, heelZ: number, target: Vector3): Vector3 {
  const y = pitch > 0 ? ball.y : heelY;
  const z = pitch > 0 ? ball.z : heelZ;
  const sin = Math.sin(pitch);
  const cos = Math.cos(pitch);
  return target.set(0, y - (y * cos - z * sin), z - (y * sin + z * cos));
}

/** Directions of two bones, `a` and `b` long, from `from` to `to`, with the joint between them towards `towards`: into `first` and `second`. */
function twoBones(a: number, b: number, from: Vector3, to: Vector3, towards: Vector3): void {
  way.copy(to).sub(from);
  const long = way.length();
  const far = Math.min(Math.max(long, Math.abs(a - b) + 1e-4), (a + b) * STRAIGHT);
  way.divideScalar(Math.max(long, 1e-9));
  beside.copy(towards).addScaledVector(way, -towards.dot(way)).normalize();
  const cos = Math.min(1, Math.max(-1, (a * a + far * far - b * b) / (2 * a * far)));
  first.copy(way).multiplyScalar(cos).addScaledVector(beside, Math.sqrt(1 - cos * cos));
  second.copy(way).multiplyScalar(far).addScaledVector(first, -a).normalize();
}

/** The turn of a bone that runs along `down` and bends about `about`. */
function limb(down: Vector3, about: Vector3, target: Quaternion): Quaternion {
  way.copy(down).negate();
  x1.copy(about).addScaledVector(way, -about.dot(way)).normalize();
  return target.setFromRotationMatrix(basis.makeBasis(x1, way, z1.crossVectors(x1, way)));
}

/** So much of `a` and so much of `b`, the short way round. */
export function mix(a: Quaternion, b: Quaternion, ofA: number, ofB: number): Quaternion {
  const k = a.dot(b) < 0 ? -ofB : ofB;
  return a.set(a.x * ofA + b.x * k, a.y * ofA + b.y * k, a.z * ofA + b.z * k, a.w * ofA + b.w * k).normalize();
}

/** From 0 to 1, slow at both ends. */
export function soft(part: number): number {
  const t = Math.min(1, Math.max(0, part));
  return t * t * (3 - 2 * t);
}

/** How much of a hand belongs to its goal: all between the second and the third frame. */
function goalShare([from, there, until, back]: readonly number[], frame: number): number {
  return soft(Math.min((frame - (from as number)) / Math.max((there as number) - (from as number), 1), ((back as number) - frame) / Math.max((back as number) - (until as number), 1)));
}

/** The turn and place of a joint after its bind matrix, as the first three rows of a matrix. */
function writeMatrix({ x, y, z, w }: Quaternion, { x: px, y: py, z: pz }: Vector3, bind: Float32Array, from: number, target: Float32Array, to: number): void {
  const xx = 2 * x * x;
  const yy = 2 * y * y;
  const zz = 2 * z * z;
  const xy = 2 * x * y;
  const xz = 2 * x * z;
  const yz = 2 * y * z;
  const wx = 2 * w * x;
  const wy = 2 * w * y;
  const wz = 2 * w * z;
  for (let column = 0; column < 4; column++) {
    const a = bind[from + column] as number;
    const b = bind[from + 4 + column] as number;
    const c = bind[from + 8 + column] as number;
    target[to + column] = (1 - yy - zz) * a + (xy - wz) * b + (xz + wy) * c;
    target[to + 4 + column] = (xy + wz) * a + (1 - xx - zz) * b + (yz - wx) * c;
    target[to + 8 + column] = (xz - wy) * a + (yz + wx) * b + (1 - xx - yy) * c;
  }
  target[to + 3] = (target[to + 3] as number) + px;
  target[to + 7] = (target[to + 7] as number) + py;
  target[to + 11] = (target[to + 11] as number) + pz;
}
