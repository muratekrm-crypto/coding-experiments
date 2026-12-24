/**
 * What an old man says with one hand. No pose of the pack can do any of it, so the hand is brought up
 * by its bones, on top of whatever the poses do: a key that is turned in the air, a flat hand that
 * shuts a lid or tips from side to side, the same hand on an ear when something screams, and two
 * fingers for somebody who has found one of two.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Object3D } from 'three';
import { Reach } from '../../looks/motion/reach.ts';
import type { Model } from '../../render/model.ts';

type P3 = readonly [number, number, number];
/** How much further each finger is bent than on the knee, joint by joint, from the index finger to the little one. */
type Fingers = readonly (readonly [number, number, number])[];
type Thumb = readonly (readonly [bent: number, across: number])[];

interface Shape {
  /** Where the first knuckle of the index finger comes to, in his own space. */
  readonly at: P3;
  readonly fingers: Fingers;
  /** The same for the thumb: how far each of its joints bends, and how far it goes across the palm. */
  readonly thumb?: Thumb;
  /** Where the fingers point and where the palm looks, in his own space. Left out: as on the knee. */
  readonly way?: P3;
  readonly palm?: P3;
}

/** Out towards the car, beside him, where the back of the shop sees it against the tiles. */
const AIR: P3 = [-0.3, 1.0, -0.42];
/** How far a flat hand goes down when it shuts a lid. */
const LID = 0.17;
const SHAPES = {
  /** A fist round something flat, with the thumb on it. */
  key: { at: AIR, fingers: [[1.05, 1.1, 0.5], [1.2, 1.2, 0.6], [1.3, 1.2, 0.6], [1.3, 1.2, 0.6]] },
  flat: { at: [-0.27, 1.12, -0.4], fingers: [[-0.22, -0.2, -0.1], [-0.22, -0.25, -0.15], [-0.22, -0.2, -0.15], [-0.2, -0.1, -0.1]], way: [0.1, 0.16, -1], palm: [0, -1, -0.16] },
  /** Two, and not three: the thumb lies over the ring finger. */
  two: { at: [-0.3, 1.1, -0.36], fingers: [[-0.2, -0.22, -0.12], [-0.2, -0.22, -0.12], [1.35, 1.3, 0.7], [1.35, 1.3, 0.7]], thumb: [[0.52, -0.38], [0.16, -0.85], [1.04, -0.75]], way: [-0.08, 1, -0.1], palm: [0.35, 0.1, -1] },
  ear: { at: [-0.112, 1.075, -0.105], fingers: [[-0.05, 0.1, 0.1], [-0.05, 0.1, 0.1], [0, 0.1, 0.1], [0.05, 0.15, 0.1]], way: [0.22, 1, 0.12], palm: [1, -0.2, 0.1] },
} as const satisfies Readonly<Record<string, Shape>>;

export type ShapeName = keyof typeof SHAPES;
/** The four hands and how far down the flat one is go from 0 to 1. `twist` turns the key, `rock` tips the flat hand and the two fingers, `head` goes towards the car and `nod` down, in radians. */
export type Part = ShapeName | 'down' | 'twist' | 'rock' | 'head' | 'nod';

const ALONG = new Vector3(0, 1, 0);
const ACROSS = new Vector3(1, 0, 0);
const OVER = new Vector3(0, 0, 1);
const NAMES = ['index', 'middle', 'ring', 'little'] as const;
const SHAPE_NAMES = Object.keys(SHAPES) as ShapeName[];

/** A turn that brings one pair of directions, not quite square to each other, onto another. */
function between([way, palm]: readonly [Vector3, Vector3], [toWay, toPalm]: readonly [Vector3, Vector3]): Quaternion {
  const frame = (a: Vector3, b: Vector3): Matrix4 => {
    const x = a.clone().normalize();
    const z = x.clone().cross(b).normalize();
    return new Matrix4().makeBasis(x, z.clone().cross(x), z);
  };
  return new Quaternion().setFromRotationMatrix(frame(toWay, toPalm).multiply(frame(way, palm).transpose()));
}

export class Sign {
  readonly #model: Model;
  readonly #reach: Reach;
  readonly #hand: Object3D;
  readonly #head: Object3D;
  readonly #fingers: readonly (readonly Object3D[])[];
  readonly #thumb: readonly Object3D[];
  /** From the hand on the knee to the hand of each shape, in his own space. */
  readonly #turns: Readonly<Record<ShapeName, Quaternion>>;
  readonly #going: Record<Part, { from: number; to: number; since: number; over: number; now: number }>;
  readonly #before = new Map<Object3D, Quaternion>();
  #step = 0;

  constructor(model: Model) {
    this.#model = model;
    this.#reach = new Reach(model, 'l', 'bone:index1_l');
    [this.#hand, this.#head] = [model.find('bone:hand_l'), model.find('bone:head')];
    this.#fingers = NAMES.map((name) => [1, 2, 3].map((joint) => model.find(`bone:${name}${joint}_l`)));
    this.#thumb = [1, 2, 3].map((joint) => model.find(`bone:thumb${joint}_l`));
    model.updateWorldMatrix(true, true);
    const own = (object: Object3D): Vector3 => model.worldToLocal(object.getWorldPosition(new Vector3()));
    const [wrist, first, last] = [own(this.#hand), own(this.#fingers[0]![0]!), own(this.#fingers[3]![0]!)];
    const lies = [first.clone().add(last).multiplyScalar(0.5).sub(wrist), new Vector3(0, -1, 0)] as const;
    const turn = ({ way, palm }: Shape): Quaternion =>
      (way === undefined || palm === undefined ? new Quaternion() : between(lies, [new Vector3(...way), new Vector3(...palm)]));
    this.#turns = { key: turn(SHAPES.key), flat: turn(SHAPES.flat), two: turn(SHAPES.two), ear: turn(SHAPES.ear) };
    const still = () => ({ from: 0, to: 0, since: 0, over: 1, now: 0 });
    this.#going = { key: still(), flat: still(), two: still(), ear: still(), down: still(), twist: still(), rock: still(), head: still(), nod: still() };
  }

  cue(part: Part, to: number, over: number): void {
    const way = this.#going[part];
    Object.assign(way, { from: way.now, to, since: this.#step, over: Math.max(1, over) });
  }

  /** All of it back to where it was, over so many poses. */
  rest(over: number): void {
    for (const part of Object.keys(this.#going) as Part[]) if (part !== 'twist') this.cue(part, 0, over);
  }

  /** Before the poses: they start from bones that nobody has touched. */
  relax(): void {
    this.#reach.relax();
    for (const [bone, turn] of this.#before) bone.quaternion.copy(turn);
    this.#before.clear();
  }

  /** After the poses, once for every new one. */
  pose(step: number): void {
    this.#step = step;
    for (const way of Object.values(this.#going)) {
      const t = Math.min(1, (step - way.since) / way.over);
      way.now = way.from + (way.to - way.from) * t * t * (3 - 2 * t);
    }
    this.#lift();
    const { head, nod } = this.#going;
    if (Math.abs(head.now) > 0.001) this.#turn(this.#head, ALONG, head.now);
    if (Math.abs(nod.now) > 0.001) this.#turn(this.#head, ACROSS, nod.now);
  }

  /** Between two shapes the hand is on its way from one to the other, and never jumps. */
  #lift(): void {
    const going = this.#going;
    const all = SHAPE_NAMES.reduce((sum, name) => sum + going[name].now, 0);
    if (all < 0.001) return;
    const much = Math.min(1, all);
    this.#keep(this.#hand);
    const goal = new Vector3();
    const turn = new Quaternion();
    let mixed = 0;
    for (const name of SHAPE_NAMES) {
      const share = going[name].now / all;
      if (share === 0) continue;
      goal.addScaledVector(new Vector3(...SHAPES[name].at), share);
      if (name === 'flat') goal.y -= LID * going.down.now * share;
      mixed += share;
      turn.slerp(this.#turns[name], share / mixed);
    }
    this.#model.updateWorldMatrix(true, true);
    const place = this.#model.getWorldQuaternion(new Quaternion());
    const inWorld = place.clone().multiply(new Quaternion().slerp(turn, much)).multiply(place.clone().invert());
    const parent = this.#hand.parent!.getWorldQuaternion(new Quaternion());
    this.#hand.quaternion.premultiply(parent.clone().invert().multiply(inWorld).multiply(parent));
    this.#reach.goal.copy(this.#model.localToWorld(goal));
    this.#reach.bend(much);
    this.#fingers.forEach((joints, i) => joints.forEach((bone, k) => {
      const bent = SHAPE_NAMES.reduce((sum, name) => sum + SHAPES[name].fingers[i]![k]! * going[name].now, 0) / all;
      this.#turn(bone, ACROSS, bent * Math.min(1, much * 1.6));
    }));
    this.#thumb.forEach((bone, k) => {
      const of = (way: 0 | 1): number => SHAPE_NAMES.reduce((sum, name) => sum + ((SHAPES[name] as Shape).thumb?.[k]?.[way] ?? 0) * going[name].now, 0) / all;
      this.#turn(bone, OVER, of(1) * much);
      this.#turn(bone, ACROSS, of(0) * much);
    });
    this.#turn(this.#hand, ALONG, (going.twist.now * going.key.now + going.rock.now * (going.flat.now + going.two.now)) / all);
  }

  #keep(bone: Object3D): void {
    if (!this.#before.has(bone)) this.#before.set(bone, bone.quaternion.clone());
  }

  #turn(bone: Object3D, axis: Vector3, angle: number): void {
    this.#keep(bone);
    bone.quaternion.multiply(new Quaternion().setFromAxisAngle(axis, angle));
  }
}
