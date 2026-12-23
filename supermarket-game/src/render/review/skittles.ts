/**
 * Turned figures that bend: the smallest thing with joints. They show the material the way people use it (skin, cloth with
 * a pattern, hair, shining eyes, spectacles), and how a batch of them is driven.
 */
import { DataTexture, FloatType, Matrix4, RGBAFormat, Vector3 } from 'three';
import { materials as specs } from '../../data/index';
import type { Ink, MaterialName } from '../../data/types';
import { inkNumber } from '../material/inks';
import type { List, Pack } from '../pack';
import { createBatch } from '../solids/batch';
import { createShapes, type SolidsMeta } from '../solids/shapes';
import { matrixOf } from '../solids/solids';
import type { View } from '../view';

const JOINTS = 6;
/** Metres from one joint to the next, upwards. */
const APART = 0.3;
const TOP = 1.5;
/** Radius at some heights. */
const OUTLINE = [[0, 0.17], [0.05, 0.2], [0.4, 0.235], [0.75, 0.215], [1, 0.125], [1.05, 0.12], [1.22, 0.175], [1.36, 0.165], [TOP, 0]] as const;

export interface SkittleSpec {
  x: number;
  z: number;
  heading: number;
  /** Jumper and the second colour of its pattern, trousers. */
  inks: readonly [Ink, Ink, Ink];
  pattern: MaterialName | null;
}

export interface Skittles {
  frame(time: number): void;
  highlight(one: number): void;
  dispose(): void;
}

export function createSkittles(all: readonly SkittleSpec[], { materials, world, casters, passes, marks }: View): Skittles {
  const shapes = createShapes(['position', 'normal', 'uv', 'mat', 'joints', 'weights']);
  shapes.add(turn());
  // Three texels per joint, the rows of its matrix, and a row for each figure.
  const poses = new Float32Array(all.length * JOINTS * 12);
  const uJoints = { value: new DataTexture(poses, JOINTS * 3, all.length, RGBAFormat, FloatType) };
  uJoints.value.name = 'joints';
  const batch = createBatch({ name: 'skittles', shapes, materials, world, casters, passes, marks, mirrored: false, variant: { skinned: true }, uniforms: { uJoints } });
  const ids = all.map(({ x, z, heading, inks: [jumper, stripe, trousers], pattern }, row) => {
    const id = batch.add(shapes.get('skittle'));
    batch.setPlace(id, matrixOf({ x, z, heading }, new Matrix4()));
    batch.setInks(id, inkNumber(jumper), inkNumber(stripe), inkNumber(trousers), pattern ? specs.get(pattern).number : 0);
    batch.setLook(id, 0, 0, 1, row);
    return id;
  });

  const skittles: Skittles = {
    frame(time) {
      ids.forEach((_, row) => bend(poses, row, time));
      uJoints.value.needsUpdate = true;
    },
    highlight(one) {
      ids.forEach((id, row) => batch.setLook(id, row === one ? 1 : 0, 0, 1, row));
    },
    dispose() {
      batch.dispose();
      shapes.dispose();
      uJoints.value.dispose();
    },
  };
  skittles.frame(0);
  return skittles;
}

const chain = new Matrix4();
const step = new Matrix4();

/** Every joint leans a little against the one below it. */
function bend(poses: Float32Array, row: number, time: number): void {
  chain.identity();
  for (let joint = 0; joint < JOINTS; joint++) {
    const height = joint * APART;
    const lean = joint === 0 ? 0 : 0.12 * Math.sin(time * 1.7 + row * 2.1 - joint * 0.6);
    chain.multiply(step.makeTranslation(0, height, 0)).multiply(step.makeRotationZ(lean)).multiply(step.makeTranslation(0, -height, 0));
    const at = (row * JOINTS + joint) * 12;
    for (let k = 0; k < 12; k++) poses[at + k] = chain.elements[(k % 4) * 4 + Math.floor(k / 4)] as number;
  }
}

function radiusAt(height: number): number {
  const next = OUTLINE.findIndex(([y]) => y >= height);
  const [from, to] = [OUTLINE[Math.max(0, next - 1)], OUTLINE[Math.max(0, next)]] as [(typeof OUTLINE)[number], (typeof OUTLINE)[number]];
  const t = to[0] === from[0] ? 0 : (height - from[0]) / (to[0] - from[0]);
  // The crown is round, all the rest swings softly from one height to the next.
  return to[0] === TOP ? from[1] * Math.sqrt(1 - t * t) : from[1] + (to[1] - from[1]) * t * t * (3 - 2 * t);
}

interface Point {
  at: Vector3;
  normal: Vector3;
  uv: readonly [number, number];
}

/** The figure in two versions, as a pack like those that come from art/kit. */
function turn(): Pack<SolidsMeta> {
  const lists = { position: [] as number[], normal: [] as number[], uv: [] as number[], mat: [] as number[], joints: [] as number[], weights: [] as number[], index: [] as number[] };
  let first = 0;

  /** A surface with these many parts each way. It looks to the side from which `a` grows to the right while `b` grows upwards. */
  function surface(columns: number, rows: number, material: MaterialName, slot: number, point: (a: number, b: number) => Point): void {
    const start = lists.position.length / 3 - first;
    const { number } = specs.get(material);
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= columns; i++) {
        const { at, normal, uv } = point(i / columns, j / rows);
        const joint = Math.min(JOINTS - 2, Math.max(0, Math.floor(at.y / APART)));
        const share = Math.min(1, Math.max(0, at.y / APART - joint));
        lists.position.push(at.x, at.y, at.z);
        lists.normal.push(...normal.normalize().toArray().map((value) => Math.round(value * 32767)), 32767);
        lists.uv.push(...uv);
        lists.mat.push(number, slot, 0, 0);
        lists.joints.push(joint, joint + 1, 0, 0);
        lists.weights.push(Math.round((1 - share) * 65535), Math.round(share * 65535), 0, 0);
        if (i === columns || j === rows) continue;
        const [a, b, c, d] = [start + j * (columns + 1) + i, start + j * (columns + 1) + i + 1, start + (j + 1) * (columns + 1) + i + 1, start + (j + 1) * (columns + 1) + i];
        lists.index.push(a, b, c, a, c, d);
      }
    }
  }

  /** A stretch of the body. Skin reads the first coordinate as how warm it is: the cheeks are. */
  function body(from: number, to: number, material: MaterialName, slot: number, columns: number): void {
    surface(columns, Math.max(2, Math.round(((to - from) * columns) / 1.1)), material, slot, (a, b) => {
      const angle = (a - 0.5) * Math.PI * 2;
      const y = from + (to - from) * b;
      const [radius, below, above] = [y, Math.max(0, y - 0.004), Math.min(TOP, y + 0.004)].map(radiusAt) as [number, number, number];
      const cheeks = 0.75 * Math.exp(-((Math.abs(angle) - 0.62) ** 2) * 9 - ((y - 1.15) / 0.05) ** 2);
      return {
        at: new Vector3(Math.sin(angle) * radius, y, Math.cos(angle) * radius),
        normal: new Vector3(Math.sin(angle), (below - above) / 0.008, Math.cos(angle)),
        uv: material.startsWith('skin') ? [cheeks, y] : [angle * 0.2, y],
      };
    });
  }

  /** Places in front of the face: this far around, up, and out of it. */
  function onFace(angle: number, y: number, out: number, right: number, up: number): Vector3 {
    const radius = radiusAt(y) + out;
    return new Vector3(Math.sin(angle) * radius + Math.cos(angle) * right, y + up, Math.cos(angle) * radius - Math.sin(angle) * right);
  }

  /** The last version throws the shadow as well: spectacles would only flicker there. */
  function lod(columns: number, eyes: readonly number[]): { v: [number, number]; i: [number, number]; glass: number } {
    first = lists.position.length / 3;
    const start = lists.index.length;
    body(0, 0.4, 'denim', 3, columns);
    body(0.4, 1.03, 'wool', 1, columns);
    body(1.03, 1.3, 'skin_sand', 0, columns);
    body(1.3, TOP, 'hair_walnut', 0, columns);
    const small = Math.round(columns / 2);
    for (const angle of eyes) {
      const forward = new Vector3(Math.sin(angle), 0, Math.cos(angle));
      surface(small, small / 2, 'enamel_ink', 0, (a, b) => {
        const [around, up] = [a * Math.PI * 2, (b - 0.5) * Math.PI];
        const middle = onFace(angle, 1.2, 0, 0, 0);
        const normal = new Vector3(Math.sin(around) * Math.cos(up), Math.sin(up), Math.cos(around) * Math.cos(up));
        return { at: middle.addScaledVector(normal, 0.021), normal, uv: [a * 0.1, b * 0.05] };
      });
      surface(columns, 6, 'brass', 0, (a, b) => {
        const [around, about] = [a * Math.PI * 2, b * Math.PI * 2];
        const middle = onFace(angle, 1.2, 0.04, 0, 0);
        const outwards = onFace(angle, 1.2, 0.04, Math.cos(around), Math.sin(around)).sub(middle);
        const normal = outwards.clone().multiplyScalar(Math.cos(about)).addScaledVector(forward, Math.sin(about));
        return { at: middle.addScaledVector(outwards, 0.05).addScaledVector(normal, 0.0055), normal, uv: [a * 0.3, b * 0.03] };
      });
    }
    const solid = lists.index.length;
    for (const angle of eyes) {
      surface(columns, 1, 'glass_clear', 0, (a, b) => {
        const [around, radius] = [a * Math.PI * 2, 0.05 * (1 - b)];
        return { at: onFace(angle, 1.2, 0.04, Math.cos(around) * radius, Math.sin(around) * radius), normal: new Vector3(Math.sin(angle), 0, Math.cos(angle)), uv: [0, 0] };
      });
    }
    return { v: [first, lists.position.length / 3 - first], i: [start, lists.index.length - start], glass: lists.index.length - solid };
  }

  const lods = [lod(48, [-0.36, 0.36]), lod(16, [])];
  const blocks: Record<string, List> = {
    position: new Float32Array(lists.position), normal: new Int16Array(lists.normal), uv: new Float32Array(lists.uv), mat: new Uint8Array(lists.mat),
    joints: new Uint8Array(lists.joints), weights: new Uint16Array(lists.weights), index: new Uint32Array(lists.index),
  };
  // They lean, so there is some room around them.
  return { kind: 'solids', name: 'skittles', blocks, meta: { meshes: { skittle: { bounds: [[-0.5, 0, -0.35], [0.5, TOP, 0.35]], lods } } } };
}
