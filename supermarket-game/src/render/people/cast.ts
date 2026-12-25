/**
 * What the pack `people` holds: one skeleton, all clips, and everybody with a recipe in src/data/specs/people.
 * art/people/build.py makes it; docs/architecture.md, 7.3, explains it.
 */
import { Quaternion, Vector3 } from 'three';
import type { KindId } from '../../data/kinds';
import type { Ink, MaterialName } from '../../data/types';
import type { Pack } from '../pack';
import type { SolidsMeta } from '../solids/shapes';
import { hasCrook, type Held } from './belongings';
import { readCoat, type Coat } from './coat';

type Triple = [x: number, y: number, z: number];
export type Side = 'l' | 'r';
/** First and last frame. */
type Span = [first: number, last: number];

export interface Clip {
  /** What it is for. */
  about: string;
  frames: number;
  loop?: boolean;
  /** Per joint: where its turns begin in the block `turns`, one per frame. Below 0 it keeps still and has a single one, at −1 minus this. */
  tracks: number[];
  /** Where the places of the pelvis begin in the block `hips`. */
  hips: number;
  /** Only if the body goes somewhere meanwhile: where its way begins in the block `roots`. */
  root?: number;
  /** Moments that the game has to act on: a grab, a coin on the tray. */
  marks?: [frame: number, name: string][];
  /** From which frame on the mouth looks like this. `rest` is the usual mouth of the person. */
  mouth?: [frame: number, mouth: string][];
  /** Walks: metres per loop and metres per second, for a person with legs of usual length. */
  stride?: number;
  speed?: number;
  /** Walks: when each foot carries weight. Frames beyond the end belong to the next round. */
  contacts?: Record<Side, Span[]>;
  /** A hand that stays with the own body, on every body: hip pocket, folded arms, a carton held before the belly. */
  touch?: { hand: Side; joint: string; first: number; last: number; grow: string }[];
  /** A hand that goes to a place in the room: gets there from the first to the second frame, stays to the third, is back at the fourth. */
  goals?: { hand: Side; frames: [from: number, there: number, until: number, back: number] }[];
}

export interface PersonPart {
  part: string;
  shape: string;
  /** Of the colour slots, in their order. */
  inks: (Ink | null)[];
  pattern?: MaterialName;
  /** In the wardrobe: only a choice of `vary` puts it on. */
  off?: true;
}

export interface Person {
  name: string;
  /** Number of the body in the block `bodies`. */
  row: number;
  /** How far the soles are below the floor of the skeleton. */
  floor: number;
  /** Metres, standing in the usual posture. */
  height: number;
  eyes: number;
  /** Radians by which the lids turn until they cover the whole eye. */
  shut: number;
  /** Usual mouth, idle clip and walk. */
  mouth: string;
  idle: string;
  walk: string;
  parts: PersonPart[];
  /** Strangers: among which people of the town they belong, and what differs from one to the next who has this look. */
  kind?: KindId;
  /**
   * One of each row is chosen: parts by their number, with other inks and perhaps another cloth, with null if they are left
   * out, or with true if they are put on. Only one row says whether a part is worn. The row that changes most comes first.
   */
  vary?: [part: number, how: (Ink | null)[] | true | null, pattern?: MaterialName | null][][][];
  /** What the left hand holds whenever it is free, and how far that reaches from the grip (metres). */
  held?: { part: Held; long: number };
}

export interface PeopleMeta extends SolidsMeta {
  rig: {
    /** Names of all joints, the helpers behind the others. */
    joints: string[];
    /** Without the helpers. −1 for the pelvis; parents come before their children. */
    parents: number[];
    /** Places and axes in the rest pose. */
    at: Triple[];
    frames: [number, number, number, number][];
    /** Between which two joints each helper turns. It sits where the second one sits. */
    helpers: [number, number][];
    /** So many joints are enough for people far away. */
    core: number;
    /** Named places in the axes of a joint, before the scale of a body. */
    sockets: Record<string, { joint: number; at: Triple }>;
  };
  fps: number;
  /** Fields of the picture `mouth`, in their order. */
  mouths: string[];
  clips: Record<string, Clip>;
  people: Record<string, Person>;
}

/** The body of one person: what the average skeleton has to be multiplied with. */
export interface Figure {
  /** Length of the legs against the average: strides, speeds and ways are longer or shorter by this. */
  legs: number;
  /** From the parent to this joint, in the axes of the parent. */
  limbs: Vector3[];
  /** Per joint and axis, never inherited. */
  scale: Vector3[];
  /** Habitual posture, before the turn of the clip, and the resting face, after it. */
  lean: Quaternion[];
  own: Quaternion[];
  /** Twelve numbers per joint, helpers included: from the rest pose to the axes of the joint. */
  bind: Float32Array;
  floor: number;
  /** Radians by which the lids turn until they are closed. */
  shut: number;
  /** How far what it wears goes. */
  coat: Coat;
}

/** What is not in the way of something that hangs on an arm: that arm, and the other one. */
const ARM = /^(clavicle|upperarm|lowerarm|elbow|hand|fingers_\d+|thumb)_/;

/** Joints of the head and the neck, face included: ears, beards and hats hang on them, and so do collars, more or less. */
const HEAD = /^(neck|head|jaw|lid|brow)/;
/** What hangs on them with at least this share of its weight goes with the head. */
const WITH_HEAD = 0.2;

export interface Cast extends Omit<PeopleMeta, 'meshes'> {
  /** The shapes that nobody sees of themselves: their own head, and what is worn on it and round the neck. */
  onHead: ReadonlySet<string>;
  /** Turns against the parent, four whole numbers each. */
  turns: Int16Array;
  hips: Float32Array;
  /** Three numbers per frame, counted from the first: metres to the left and forwards, both times the length of the legs, and radians. */
  roots: Float32Array;
  figures: Record<string, Figure>;
}

const PER_JOINT = 14;

export function createCast({ blocks, meta }: Pack<PeopleMeta>): Cast {
  const { hips, roots, bodies } = blocks as { hips: Float32Array; roots: Float32Array; bodies: Float32Array };
  const turns = addUp(blocks.turns as Int16Array, meta.clips);
  const mesh = blocks as { position: Float32Array; joints: Uint8Array; weights: Uint8Array };
  const isBody = meta.rig.joints.map((name) => !ARM.test(name));
  // What is tucked under the arm meanwhile, behind the two joints of the eyes. What hangs over the arm goes where that goes: belongings.ts.
  const own = meta.rig.joints.length + 2;
  const figures = Object.fromEntries(Object.entries(meta.people).map(([id, person]) => {
    const worn = person.parts.flatMap(({ shape }) => meta.meshes[shape]?.lods[0]?.v ?? []);
    const spans = Array.from({ length: worn.length / 2 }, (_, k) => [worn[k * 2], worn[k * 2 + 1]] as [number, number]);
    return [id, { ...readFigure(meta.rig, bodies, person), coat: readCoat(mesh, spans, (joint) => (joint === own ? !hasCrook(person.held?.part) : isBody[joint] === true)) }];
  }));
  return { ...meta, onHead: readHeads(mesh, meta), turns, hips, roots, figures };
}

function readHeads({ joints, weights }: { joints: Uint8Array; weights: Uint8Array }, { meshes, rig, people }: PeopleMeta): Set<string> {
  // Behind the joints of the rig come those of the two eyes, and one for what is tucked under the arm.
  const isHead = [...rig.joints.map((name) => HEAD.test(name)), true, true];
  const found = new Set<string>();
  for (const shape of new Set(Object.values(people).flatMap(({ parts }) => parts.map((part) => part.shape)))) {
    const [first = 0, count = 0] = meshes[shape]?.lods.at(-1)?.v ?? [];
    let [on, all] = [0, 0];
    for (let at = first * 4; at < (first + count) * 4; at++) {
      const weight = weights[at] as number;
      all += weight;
      if (isHead[joints[at] as number]) on += weight;
    }
    if (on > all * WITH_HEAD) found.add(shape);
  }
  return found;
}

/** In the file every turn is the difference from the frame before. */
function addUp(steps: Int16Array, clips: Record<string, Clip>): Int16Array {
  const turns = steps.slice();
  for (const { tracks, frames } of Object.values(clips)) {
    for (const track of tracks.filter((row) => row >= 0)) {
      for (let k = track * 4 + 4; k < (track + frames) * 4; k++) turns[k] = (turns[k] as number) + (turns[k - 4] as number);
    }
  }
  return turns;
}

function readFigure({ joints, parents, frames, helpers }: PeopleMeta['rig'], bodies: Float32Array, { row, floor, shut }: Person): Omit<Figure, 'coat'> {
  const start = (joint: number) => (row * parents.length + joint) * PER_JOINT;
  const vectors = (from: number) => parents.map((_, joint) => new Vector3().fromArray(bodies, start(joint) + from));
  const quaternions = (from: number) => parents.map((_, joint) => new Quaternion().fromArray(bodies, start(joint) + from));
  const [scale, at, lean, own] = [vectors(0), vectors(3), quaternions(6), quaternions(10)];
  const axes = frames.map((frame) => new Quaternion(...frame));
  const limbs = parents.map((parent, joint) => {
    if (parent < 0) return new Vector3();
    const limb = (at[joint] as Vector3).clone().sub(at[parent] as Vector3);
    return limb.applyQuaternion((axes[parent] as Quaternion).clone().invert()).multiply(scale[parent] as Vector3);
  });

  const bind = new Float32Array((parents.length + helpers.length) * 12);
  const write = (to: number, joint: number, size: Vector3) => {
    // Row by row: the axes of the joint in the rest pose, each as long as the scale says, and what brings the joint to zero.
    [new Vector3(size.x, 0, 0), new Vector3(0, size.y, 0), new Vector3(0, 0, size.z)].forEach((axis, k) => {
      axis.applyQuaternion(axes[joint] as Quaternion);
      bind.set([axis.x, axis.y, axis.z, -axis.dot(at[joint] as Vector3)], (to * 3 + k) * 4);
    });
  };
  parents.forEach((_, joint) => write(joint, joint, scale[joint] as Vector3));
  helpers.forEach(([a, b], k) => write(parents.length + k, b, (scale[a] as Vector3).clone().add(scale[b] as Vector3).multiplyScalar(0.5)));
  return { legs: (scale[joints.indexOf('thigh_l')] as Vector3).y, limbs, scale, lean, own, bind, floor, shut };
}

/**
 * Gives each eyeball a joint of its own, behind all the others: first the left one, then the right one. `eyeball`:
 * the numbers of the materials it is made of, the light in it included; nothing else of a head has them.
 */
export function loosenEyes({ blocks, meta }: Pack<PeopleMeta>, eyeball: readonly number[]): void {
  const { mat, joints, weights, position } = blocks as { mat: Uint8Array; joints: Uint8Array; weights: Uint8Array; position: Float32Array };
  const row = meta.rig.joints.length;
  for (const { parts } of Object.values(meta.people)) {
    for (const { v: [first, count] } of parts.filter(({ part }) => part === 'head').flatMap(({ shape }) => meta.meshes[shape]?.lods ?? [])) {
      for (let at = first * 4; at < (first + count) * 4; at += 4) {
        if (!eyeball.includes(mat[at] as number)) continue;
        joints[at] = row + ((position[(at / 4) * 3] as number) > 0 ? 0 : 1);
        weights.set([255, 0, 0, 0], at);
      }
    }
  }
}
