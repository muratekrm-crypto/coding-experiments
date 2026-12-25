/** The cat as one mesh and one draw call: near the whole of it, from eight metres on the outline that is enough there. */
import { BufferAttribute, BufferGeometry, DataTexture, DynamicDrawUsage, FloatType, Mesh, NearestFilter, RGBAFormat, Sphere, type Scene } from 'three';
import { materials as table } from '../../data/index';
import type { Ink, MaterialName } from '../../data/types';
import { inkNumber, NO_INK } from '../material/inks';
import type { Materials } from '../material/materials';
import type { CatPack } from './pack';
import { createSkin, type Limits, type Pressure, type Skin } from './skin';
import type { Skeleton } from './stand';

export interface Drawn {
  /** Bends it anew. `isNear`: with eyes, lids and every tuft. `pupils`: 0 a slit, 1 round. `lids`: 0 shut, 1 open. `away`: metres to the eye, for the whiskers. */
  draw(at: { place: Parameters<Skin['bend']>[0]; shape: ArrayLike<number>; swell: number; limits: Limits | null; press: Pressure | null; isNear: boolean; pupils: number; lids: number; away: number }): void;
  show(isShown: boolean): void;
  highlight(isMarked: boolean): void;
  readonly mesh: Mesh<BufferGeometry>;
  /** Points of the world, three numbers each: first those of the near mesh, then those of the far one. */
  readonly points: Float32Array;
  /** And the way out of the skin at each of them, four whole numbers each, of which the last says nothing. */
  readonly normals: Int16Array;
  readonly triangles: number;
  dispose(): void;
}

/** Metres around the middle of the cat that it never leaves, at the longest of its leaps. */
const REACH = 1.1;
/** Fur gets its second ink from the picture; everything else mixes its two by itself: "worn" in shaders/vertex.ts. */
const MIXED = 16;

export function createDrawn(pack: CatPack, skeleton: Skeleton, materials: Materials, world: Scene): Drawn {
  const { blocks, meta } = pack;
  const total = meta.near.points + meta.far.points;
  const position = new Float32Array(total * 3);
  const normal = new Int16Array(total * 4);
  const uv = new Uint16Array(total * 2);
  const mat = new Uint8Array(total * 4);
  const inks = new Int8Array(total * 4);
  const skins = { near: createSkin(pack, 'near', skeleton, 0, position, normal), far: createSkin(pack, 'far', skeleton, meta.near.points, position, normal) };
  const index = new Uint16Array((meta.near.triangles + meta.far.triangles) * 3);
  let first = 0;
  for (const [name, corner] of [['near', 0], ['far', meta.near.triangles * 3]] as const) {
    const [own, dress, edge] = [blocks[`${name}_index`], blocks[`${name}_dress`], blocks[`${name}_edge`]] as [Uint16Array, Uint8Array, Uint8Array];
    own.forEach((point, i) => (index[corner + i] = first + point));
    uv.set(blocks[`${name}_uv`] as Uint16Array, first * 2);
    dress.forEach((kind, i) => {
      const [material, ink, second] = meta.dress[kind] as [MaterialName, Ink, Ink];
      const isPainted = material === 'fur_cat';
      mat.set([table.get(material).number, 1, isPainted ? 0 : (edge[i] as number), isPainted ? 0 : MIXED], (first + i) * 4);
      inks.set([inkNumber(ink), inkNumber(second), NO_INK, 0], (first + i) * 4);
    });
    first += meta[name].points;
  }

  // The shaders of people bend with joints. This skin is bent already, so there is one that does nothing.
  const still = new DataTexture(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]), 3, 1, RGBAFormat, FloatType);
  still.minFilter = still.magFilter = NearestFilter;
  still.needsUpdate = true;
  still.name = 'the one joint of the cat';
  const geometry = new BufferGeometry();
  const [points, faces] = [new BufferAttribute(position, 3), new BufferAttribute(normal, 4, true)];
  points.setUsage(DynamicDrawUsage);
  faces.setUsage(DynamicDrawUsage);
  geometry.setAttribute('position', points);
  geometry.setAttribute('normal', faces);
  geometry.setAttribute('uv', new BufferAttribute(uv, 2, true));
  geometry.setAttribute('mat', new BufferAttribute(mat, 4));
  geometry.setAttribute('iInks', new BufferAttribute(inks, 4));
  geometry.setAttribute('joints', new BufferAttribute(new Uint8Array(total * 4), 4));
  geometry.setAttribute('weights', new BufferAttribute(new Uint8Array(total * 4).map((_, i) => (i % 4 === 0 ? 255 : 0)), 4, true));
  geometry.setIndex(new BufferAttribute(index, 1));

  const look = { value: [0, 0, 1, 0] };
  const material = materials.get({ skinned: true }, { uJoints: { value: still }, uLook: look });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'cat';
  // It is bent in the world, so where it is follows from its points.
  const ball = new Sphere();
  geometry.boundingSphere = ball;
  mesh.matrixAutoUpdate = false;
  mesh.visible = false;
  world.add(mesh);
  const dilate = createPupils(pack, skeleton);
  const shut = createLids(pack, skeleton);
  const bristle = createWhiskers(pack);

  return {
    mesh,
    points: position,
    normals: normal,
    get triangles() {
      return mesh.visible ? geometry.drawRange.count / 3 : 0;
    },
    draw({ place, shape, swell, limits, press, isNear, pupils, lids, away }) {
      const name = isNear ? 'near' : 'far';
      skins[name].bend(place, shape, swell, limits, press, isNear ? (rest) => (dilate(rest, pupils), bristle(rest, away)) : (rest) => shut(rest, lids));
      const from = isNear ? 0 : meta.near.points;
      for (const [attribute, wide] of [[points, 3], [faces, 4]] as const) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(from * wide, meta[name].points * wide);
        attribute.needsUpdate = true;
      }
      ball.center.set(place.x, place.y + 0.16, place.z);
      ball.radius = REACH;
      geometry.setDrawRange(isNear ? 0 : meta.near.triangles * 3, meta[name].triangles * 3);
    },
    show(isShown) {
      mesh.visible = isShown;
    },
    highlight(isMarked) {
      look.value[0] = isMarked ? 1 : 0;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
      still.dispose();
    },
  };
}

/** Half the width and half the height of a pupil at noon and at dusk. */
const SLIT = [0.0026, 0.0126] as const;
const ROUND = [0.0132, 0.0136] as const;

/** A pupil is a lens that lies on the eye: a point in the middle and a ring around it. */
function createPupils({ meta: { eye, pupils } }: CatPack, skeleton: Skeleton): (rest: Float32Array, open: number) => void {
  const middles = ['eye_l', 'eye_r'].map((name) => skeleton.rest[skeleton.index(name)] as readonly number[]);
  let written = -1;
  return (rest, open) => {
    if (written === open) return;
    written = open;
    const [wide, high] = [SLIT[0] + (ROUND[0] - SLIT[0]) * open, SLIT[1] + (ROUND[1] - SLIT[1]) * open];
    pupils.forEach((first, side) => {
      const [frame, middle] = [eye.frames[side] as number[], middles[side] as readonly number[]];
      for (let i = 0; i < eye.around; i++) {
        const angle = (i / eye.around) * 2 * Math.PI;
        const x = wide * Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** (1.15 - 0.15 * open);
        const y = high * Math.sin(angle);
        const z = Math.sqrt(eye.radius ** 2 - x * x - y * y);
        for (let k = 0; k < 3; k++) rest[(first + 1 + i) * 3 + k] = (middle[k] as number) + (frame[k * 3] as number) * x + (frame[k * 3 + 1] as number) * y + (frame[k * 3 + 2] as number) * z;
      }
    });
  };
}

/** From afar an eye is a flat disc without lids: what is left of it while the cat shuts it is a line, and then nothing. */
const DISC = 10;
function createLids({ blocks, meta: { step, eye, far } }: CatPack, skeleton: Skeleton): (rest: Float32Array, open: number) => void {
  const stored = blocks.far_position as Int16Array;
  let written = -1;
  return (rest, open) => {
    if (written === open) return;
    written = open;
    ['eye_l', 'eye_r'].forEach((name, side) => {
      const [middle, frame] = [skeleton.rest[skeleton.index(name)] as readonly number[], eye.frames[side] as number[]];
      for (let i = far.follows + side * DISC; i < far.follows + (side + 1) * DISC; i++) {
        const away = [0, 1, 2].map((k) => (stored[i * 3 + k] as number) * step - (middle[k] as number));
        const high = [0, 1, 2].reduce((sum, k) => sum + (away[k] as number) * (frame[k * 3 + 1] as number), 0);
        for (let k = 0; k < 3; k++) rest[i * 3 + k] = (middle[k] as number) + (away[k] as number) + high * (open - 1) * (frame[k * 3 + 1] as number) - (open < 0.12 ? 0.012 : 0) * (frame[k * 3 + 2] as number);
      }
    });
  };
}

/** Metres from which its whiskers are as long as they are, and from which nothing is left of them: a hair thinner than a pixel crawls. */
const HAIRS = { whole: 0.95, none: 1.55 } as const;
function createWhiskers({ blocks, meta: { step, whiskers: { first, count, points } } }: CatPack): (rest: Float32Array, away: number) => void {
  const stored = blocks.near_position as Int16Array;
  let written = 1;
  return (rest, away) => {
    const long = Math.min(1, Math.max(0, (HAIRS.none - away) / (HAIRS.none - HAIRS.whole)));
    if (written === long) return;
    written = long;
    for (let i = 0; i < count * points; i++) {
      const root = first + i - (i % points);
      for (let k = 0; k < 3; k++) {
        const from = ((stored[root * 3 + k] as number) + (stored[root * 3 + 3 + k] as number) + (stored[root * 3 + 6 + k] as number)) / 3;
        rest[(first + i) * 3 + k] = step * (from + ((stored[(first + i) * 3 + k] as number) - from) * long);
      }
    }
  };
}
