/** Both arms in one mesh and one draw call: the points stay, their joints are written anew for every picture. */
import { BufferAttribute, BufferGeometry, DataTexture, FloatType, Mesh, NearestFilter, RGBAFormat, type PerspectiveCamera, type Scene } from 'three';
import { materials as table } from '../../data/index';
import type { Ink } from '../../data/types';
import { IN_HAND } from '../finish';
import { inkNumber, NO_INK } from '../material/inks';
import type { Materials } from '../material/materials';
import { SIDES, type HandsPack, type Side } from './pack';
import type { Rig } from './rig';
import { HANDS } from './shade';

/** Skin and nails. */
export interface Tone {
  skin: Ink;
  nail: Ink;
}

export interface Drawn {
  /** Twelve numbers per joint as the eye sees them; those of the left arm in the space of the right one. */
  write(side: Side, matrices: Float64Array, eye: PerspectiveCamera, limb: { depth: number; over: number }): void;
  show(side: Side, isOn: boolean): void;
  /** Slender arms, or broad ones. */
  setBuild(isSlim: boolean): void;
  setTone(tone: Tone): void;
  readonly triangles: number;
  dispose(): void;
}

/** The sleeve: a working shirt. Sky for the ground, milk for the stripes. */
const SHIRT = { ground: 'sky', stripes: 'milk', pattern: 'cloth_stripe' } as const;
const SLEEVE = 1;
/** Numbers per joint in the texture: three rows of four. */
const ROW = 12;

/** An arm that goes over things is drawn nearer to the eye by this share, and as much smaller: one sees no difference. */
const NEARER = 0.24;

export function createDrawn({ blocks, meta }: HandsPack, { count: joints, arm }: Pick<Rig, 'count' | 'arm'>, materials: Materials, world: Scene): Drawn {
  const { position, slim, normal, uv, mat, joints: which, weights, index } = blocks as Record<string, Float32Array>;
  if (!position || !slim || !normal || !uv || !mat || !which || !weights || !index) throw new Error('The pack of the hands is not complete');
  const count = position.length / 3;
  const data = new Float32Array(joints * SIDES.length * ROW);
  const texture = new DataTexture(data, (joints * SIDES.length * ROW) / 4, 1, RGBAFormat, FloatType);
  texture.minFilter = texture.magFilter = NearestFilter;
  texture.name = 'joints of the hands';

  const inks = new BufferAttribute(new Float32Array(count * 4), 4);
  const builds = [new BufferAttribute(position, 3), new BufferAttribute(slim, 3)] as const;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', builds[0]);
  geometry.setAttribute('normal', new BufferAttribute(normal, 4, true));
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  geometry.setAttribute('mat', new BufferAttribute(mat, 4));
  geometry.setAttribute('joints', new BufferAttribute(which, 4));
  geometry.setAttribute('weights', new BufferAttribute(weights, 4, true));
  geometry.setAttribute('iInks', inks);
  geometry.setIndex(new BufferAttribute(index as unknown as Uint16Array, 1));

  const material = materials.get({ skinned: true }, { uJoints: { value: texture }, uLook: { value: [IN_HAND, 1, 1, 0] } });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'hands';
  // It is only drawn when it is in the picture, and its points are not where the geometry says.
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.visible = false;
  mesh.renderOrder = HANDS;
  world.add(mesh);
  const shown = { right: false, left: false };

  function range(): void {
    const { right, left } = meta.arms;
    const from = shown.right ? right.i[0] : left.i[0];
    const to = shown.left ? left.i[0] + left.i[1] : right.i[0] + right.i[1];
    geometry.setDrawRange(from, to - from);
    mesh.visible = shown.right || shown.left;
  }

  return {
    get triangles() {
      return mesh.visible ? geometry.drawRange.count / 3 : 0;
    },
    show(side, isOn) {
      if (shown[side] === isOn) return;
      shown[side] = isOn;
      range();
    },
    setBuild(isSlim) {
      geometry.setAttribute('position', builds[isSlim ? 1 : 0]);
    },
    setTone({ skin, nail }) {
      const shirt = [inkNumber(SHIRT.ground), inkNumber(SHIRT.stripes), NO_INK, table.get(SHIRT.pattern).number];
      const own = [NO_INK, inkNumber(nail), inkNumber(skin), 0];
      for (let i = 0; i < count; i++) inks.array.set(mat[i * 4 + 1] === SLEEVE ? shirt : own, i * 4);
      inks.needsUpdate = true;
    },
    write(side, matrices, eye, limb) {
      const e = eye.matrixWorld.elements;
      const flip = side === 'left' ? -1 : 1;
      const start = side === 'left' ? joints * ROW : 0;
      for (let k = 0; k < joints * ROW; k += ROW) {
        const depth = limb.depth * (1 - NEARER * limb.over * (arm[k / ROW] as number));
        for (let column = 0; column < 4; column++) {
          // Mirrored on both sides: the first row and the first column change their sign, and their crossing keeps it.
          const across = column === 0 ? depth : flip * depth;
          const along = column === 0 ? flip * depth : depth;
          const a = (matrices[k + column] as number) * across;
          const b = (matrices[k + 4 + column] as number) * along;
          const c = (matrices[k + 8 + column] as number) * along;
          for (let row = 0; row < 3; row++) {
            data[start + k + row * 4 + column] = (e[row] as number) * a + (e[4 + row] as number) * b + (e[8 + row] as number) * c + (column === 3 ? (e[12 + row] as number) : 0);
          }
        }
      }
      texture.needsUpdate = true;
    },
    dispose() {
      world.remove(mesh);
      geometry.dispose();
      material.dispose();
      texture.dispose();
    },
  };
}
