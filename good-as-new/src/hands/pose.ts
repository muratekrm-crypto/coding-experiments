/**
 * How a hand is bent, in the angles a person would use, and the bones that come of it.
 *
 * Everything is said about a right hand lying palm down in front of you: fingers towards −z, the
 * back up, the thumb at −x. A left hand is the same sums in a mirror, so a grip is written once.
 * Where the knuckles are and how long the bones are comes with the pack (`assets-src/hands/`).
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Model } from './model.ts';

export const FINGERS = ['thumb', 'index', 'middle', 'ring', 'little'] as const;
export type Finger = (typeof FINGERS)[number];
export type Side = 'r' | 'l';
type Triple = readonly [number, number, number];

/** Degrees: bent at the knuckle, in the middle, at the last joint, and then sideways towards the little finger. */
export type Bend = readonly [knuckle: number, middle: number, tip: number, aside: number];

/** Where its first bone points and its back looks, then how far the two other joints are bent. */
export interface Thumb {
  readonly to: Triple;
  readonly back: Triple;
  readonly middle: number;
  readonly tip: number;
}

export interface Pose {
  readonly thumb: Thumb;
  readonly index: Bend;
  readonly middle: Bend;
  readonly ring: Bend;
  readonly little: Bend;
}

/** The numbers of all joints in a row: a thumb has eight, the others four each. Springs and mixing work on these. */
export const JOINTS = 24;
const FIRST: Readonly<Record<Finger, number>> = { thumb: 0, index: 8, middle: 12, ring: 16, little: 20 };
/** The numbers of one finger. Of a thumb the first six are its two directions. */
export const jointsOf = (finger: Finger): readonly [from: number, to: number] => [FIRST[finger], FIRST[finger] + (finger === 'thumb' ? 8 : 4)];

export function flat({ thumb, index, middle, ring, little }: Pose): Float64Array {
  return Float64Array.of(...thumb.to, ...thumb.back, thumb.middle, thumb.tip, ...index, ...middle, ...ring, ...little);
}

/** Fingers taken from another pose, the rest as it was. */
export function withFingers(pose: Pose, other: Partial<Pose>): Pose {
  return { ...pose, ...other };
}

const DEG = Math.PI / 180;
const [x, y, z] = [new Vector3(), new Vector3(), new Vector3()];
const m = new Matrix4();

/** Turns +y along a bone and −z towards its back, like `aiming` in `assets-src/lib/shape.py`. */
export function aimed(along: Vector3, back: Vector3, into: Quaternion): Quaternion {
  y.copy(along).normalize();
  z.copy(back).addScaledVector(y, -back.dot(y)).normalize().negate();
  x.crossVectors(y, z);
  return into.setFromRotationMatrix(m.makeBasis(x, y, z));
}

/** One finger of the model: where it starts, how long its bones are, how thick it is. */
interface Chain {
  readonly root: Vector3;
  readonly long: readonly [number, number, number];
  readonly thick: readonly number[];
  readonly arch: number;
}

/** A bone as it lies in the space of the hand, whose origin is the wrist. */
export interface Lying {
  readonly at: Vector3;
  readonly turned: Quaternion;
}

const numbers = (value: unknown): number[] => (value as number[]).map(Number);

/** What a hand of the pack is made of, and where its fifteen finger bones go in any pose. */
export class Fingers {
  readonly side: Side;
  readonly #mirror: number;
  readonly #chains: Readonly<Record<Finger, Chain>>;
  /** The pose the model was made in. */
  readonly rest: Pose;

  constructor(model: Model, side: Side) {
    this.side = side;
    this.#mirror = side === 'l' ? -1 : 1;
    const props = model.props(`${side}_skin`) as { rest: Record<Finger, unknown[]>; arch: Record<string, number>; radii: Record<Finger, number[]> };
    const place = (name: string) => {
      const at = new Vector3().setFromMatrixPosition(model.node(`bone:${side}_${name}`).matrixWorld);
      at.x *= this.#mirror;
      return at;
    };
    const chain = (finger: Finger): Chain => ({
      root: place(`${finger}1`), thick: numbers(props.radii[finger]).map((r) => r / 100), arch: (props.arch[finger] ?? 0) * DEG,
      long: [1, 2, 3].map((n) => Number(model.props(`bone:${side}_${finger}${n}`)['length'])) as [number, number, number],
    });
    this.#chains = Object.fromEntries(FINGERS.map((finger) => [finger, chain(finger)])) as Record<Finger, Chain>;
    const [to, back, middle, tip] = props.rest.thumb as [Triple, Triple, number, number];
    const bend = (finger: Finger) => numbers(props.rest[finger]) as unknown as Bend;
    this.rest = { thumb: { to, back, middle, tip }, index: bend('index'), middle: bend('middle'), ring: bend('ring'), little: bend('little') };
  }

  /** Radius of a finger at the root of a bone, metres. */
  thick(finger: Finger, bone: 0 | 1 | 2 | 3): number {
    return this.#chains[finger].thick[bone]!;
  }

  long(finger: Finger, bone: 0 | 1 | 2): number {
    return this.#chains[finger].long[bone];
  }

  /** The three bones of a finger for the numbers in `joints` (see `flat`). */
  bend(finger: Finger, joints: ArrayLike<number>, into: readonly [Lying, Lying, Lying]): void {
    const { root, long, arch } = this.#chains[finger];
    const o = FIRST[finger];
    const [d, up, d2] = [new Vector3(), new Vector3(), new Vector3()];
    let bends: readonly [number, number, number];
    if (finger === 'thumb') {
      d.set(joints[o]!, joints[o + 1]!, joints[o + 2]!).normalize();
      up.set(joints[o + 3]!, joints[o + 4]!, joints[o + 5]!);
      bends = [0, joints[o + 6]!, joints[o + 7]!];
    } else {
      const aside = joints[o + 3]! * DEG;
      d.set(Math.sin(aside), 0, -Math.cos(aside));
      up.set(-Math.sin(arch), Math.cos(arch), 0);
      bends = [joints[o]!, joints[o + 1]!, joints[o + 2]!];
    }
    up.addScaledVector(d, -up.dot(d)).normalize();
    const at = new Vector3().copy(root);
    const side = this.#mirror;
    for (let i = 0; i < 3; i++) {
      const [c, s] = [Math.cos(bends[i]! * DEG), Math.sin(bends[i]! * DEG)];
      d2.copy(d).multiplyScalar(c).addScaledVector(up, -s);
      up.multiplyScalar(c).addScaledVector(d, s);
      d.copy(d2);
      const bone = into[i]!;
      bone.at.set(at.x * side, at.y, at.z);
      aimed(new Vector3(d.x * side, d.y, d.z), new Vector3(up.x * side, up.y, up.z), bone.turned);
      at.addScaledVector(d, long[i]!);
    }
  }
}

export const lying = (): Lying => ({ at: new Vector3(), turned: new Quaternion() });
export const threeLying = (): readonly [Lying, Lying, Lying] => [lying(), lying(), lying()];
