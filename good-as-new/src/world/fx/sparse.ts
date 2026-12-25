/**
 * Coarser copies of small things for the simplest quality, which has few triangles for a whole shop.
 * A copy keeps every outline to a few millimetres, forgets screws, and leaves out what lies under the
 * thing. Only the biggest part throws a shadow. Worked out when it is first asked for, once for a mesh.
 *
 *   const sparse = new Sparse(root, { off: 0.003, under: 0.026 });
 *   sparse.on = stage.quality === 'low';        // in any frame, costs nothing while nothing changes
 */
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { BufferAttribute, BufferGeometry, Mesh, Vector3 } from 'three';
import type { Material, Object3D } from 'three';
import { CASTS } from '../render/shadows.ts';
import { craftIndex } from '../render/vertex.ts';
import { Thrower } from '../render/thrower.ts';

let able = false;
/** Without it things are whole, and dearer. */
export const sparing: Promise<void> = MeshoptSimplifier.supported ? MeshoptSimplifier.ready.then(() => { able = true; }) : Promise.resolve();

/** Few triangles are few as they are. */
const LEAST = 60;
/** A corner may be shaded as before if that is no further from its new face than this (cosine). */
const LIKE = 0.55;

/** Metres off that nobody sees in a shadow. */
const SHADE = 0.005;

const known = new WeakMap<BufferGeometry, Map<string, BufferGeometry>>();

/** The same thing, at most `off` metres away from itself. `under`: what ends below this height is left out. */
export function sparser(geometry: BufferGeometry, off: number, under = -Infinity): BufferGeometry {
  const { index } = geometry;
  if (!able || index === null || index.count < LEAST * 3) return geometry;
  const all = known.get(geometry) ?? new Map<string, BufferGeometry>();
  known.set(geometry, all);
  const name = `${off} ${under}`;
  const made = all.get(name) ?? simplified(geometry, index, off, under);
  all.set(name, made);
  return made;
}

function simplified(geometry: BufferGeometry, index: BufferAttribute, off: number, under: number): BufferGeometry {
  const [position, normal, mat] = [geometry.getAttribute('position'), geometry.getAttribute('normal'), geometry.getAttribute('mat')];
  // Corners that lie on each other are one, or no edge between two faces could ever go away.
  const places = new Map<string, number>();
  const corners: number[][] = [];
  const one = Uint32Array.from({ length: position.count }, (_, i) => {
    const key = `${[position.getX(i), position.getY(i), position.getZ(i)].map((x) => Math.round(x * 2e4)).join()} ${mat.getX(i)} ${mat.getY(i)}`;
    const at = places.get(key) ?? corners.length;
    places.set(key, at);
    (corners[at] ??= []).push(i);
    return at;
  });
  const spots = new Float32Array(corners.length * 3);
  corners.forEach(([i], at) => a.fromBufferAttribute(position, i as number).toArray(spots, at * 3));
  // What is painted on is there to be read.
  const paint = craftIndex('paint');
  const locked = Uint8Array.from(corners, ([i]) => Number(off < SHADE && mat.getX(i as number) === paint));
  const [simpler] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(index.array, (i) => one[i] as number), spots, 3, spots, 3, [0, 0, 0], locked, 0, off, ['ErrorAbsolute', 'Prune']);

  const chosen: number[] = [];
  const own: (Vector3 | null)[] = [];
  const parts = highest(simpler, spots);
  for (let t = 0; t < simpler.length; t += 3) {
    if ((parts[t / 3] as number) < under) continue;
    [a, b, c].forEach((p, k) => p.fromArray(spots, (simpler[t + k] as number) * 3));
    face.crossVectors(b.sub(a), c.sub(a)).normalize();
    for (let k = 0; k < 3; k++) {
      let [best, most] = [-1, -2];
      for (const i of corners[simpler[t + k] as number] as number[]) {
        const like = a.fromBufferAttribute(normal, i).normalize().dot(face);
        if (like > most) [best, most] = [i, like];
      }
      chosen.push(best);
      own.push(most < LIKE ? face.clone() : null);
    }
  }
  const copy = new BufferGeometry();
  for (const [name, { array, itemSize, normalized }] of Object.entries(geometry.attributes) as [string, BufferAttribute][]) {
    const to = new (array.constructor as new (size: number) => Float32Array)(chosen.length * itemSize);
    chosen.forEach((i, at) => to.set(array.subarray(i * itemSize, (i + 1) * itemSize) as Float32Array, at * itemSize));
    copy.setAttribute(name, new BufferAttribute(to, itemSize, normalized));
  }
  own.forEach((way, at) => { if (way !== null) copy.getAttribute('normal').setXYZ(at, way.x, way.y, way.z); });
  copy.setIndex(chosen.map((_, i) => i));
  copy.computeBoundingBox();
  copy.computeBoundingSphere();
  return copy;
}

/** For every triangle the height of the topmost corner of all that hangs together with it. */
function highest(index: ArrayLike<number>, spots: Float32Array): number[] {
  const to = Array.from({ length: spots.length / 3 }, (_, i) => i);
  const root = (i: number): number => {
    while (to[i] !== i) i = to[i] = to[to[i] as number] as number;
    return i;
  };
  for (let t = 0; t < index.length; t += 3) for (const k of [1, 2]) to[root(index[t + k] as number)] = root(index[t] as number);
  const top = new Map<number, number>();
  for (let i = 0; i < index.length; i++) {
    const at = root(index[i] as number);
    top.set(at, Math.max(top.get(at) ?? -Infinity, spots[(index[i] as number) * 3 + 1] as number));
  }
  return Array.from({ length: index.length / 3 }, (_, t) => top.get(root(index[t * 3] as number)) as number);
}
const [a, b, c, face] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];

/**
 * For a mesh that is laid anew in every picture: the same corners, of which only these rows and columns
 * are used. Columns that lie side by side in a pair are joined, so [0, 3, 4, 5] is `[[0, 3], [4, 5]]`.
 */
export function fewer(geometry: BufferGeometry, wide: number, rows: readonly number[], pairs: readonly (readonly [number, number])[], flip = false): void {
  const index: number[] = [];
  rows.slice(1).forEach((to, i) => {
    const from = rows[i] as number;
    for (const [left, right] of pairs) {
      const [p, q, r, s] = [from * wide + left, from * wide + right, to * wide + left, to * wide + right];
      if (flip) index.push(p, s, q, p, r, s);
      else index.push(p, q, s, p, s, r);
    }
  });
  geometry.userData.few = new BufferAttribute(Uint16Array.from(index), 1);
}
/** Every so many-th from 0 on, and the last. */
export const every = (step: number, last: number): number[] => [...Array.from({ length: Math.ceil(last / step) }, (_, i) => i * step), last];

interface Fine { geometry: BufferGeometry; lean: BufferGeometry; index: BufferAttribute | null; throwers: Thrower[] }

export class Sparse {
  readonly #root: Object3D;
  readonly #off: number;
  readonly #under: number;
  readonly #shadow: Mesh<BufferGeometry> | null;
  readonly #fine = new Map<Mesh<BufferGeometry>, Fine>();
  #thrower: Thrower | null = null;
  #on = false;

  /** `off`: metres. `shadow`: the mesh whose shadow does for all of them. */
  constructor(root: Object3D, { off, under = -Infinity, shadow }: { off: number; under?: number; shadow: Mesh<BufferGeometry> }) {
    this.#root = root;
    this.#off = off;
    this.#under = under;
    this.#shadow = shadow;
  }

  get on(): boolean {
    return this.#on;
  }

  set on(on: boolean) {
    if (!on && !this.#on) return;
    this.#on = on;
    if (on) {
      const meshes: Mesh<BufferGeometry>[] = [];
      this.#root.traverseVisible((child) => { if (child instanceof Mesh && !(child instanceof Thrower)) meshes.push(child); });
      for (const mesh of meshes) this.#lean(mesh);
      return;
    }
    this.#thrower?.removeFromParent();
    this.#thrower = null;
    for (const [mesh, { geometry, index, throwers }] of this.#fine) {
      mesh.geometry = geometry;
      if (geometry.userData.few !== undefined) geometry.setIndex(index);
      for (const thrower of throwers) mesh.add(thrower);
      if (throwers.length === 0) mesh.layers.enable(CASTS);
    }
    this.#fine.clear();
  }

  #lean(mesh: Mesh<BufferGeometry>): void {
    const fine = this.#fine.get(mesh);
    if (fine === undefined) {
      const { geometry } = mesh;
      const throwers = mesh.children.filter((child) => child instanceof Thrower);
      const { index } = geometry;
      if (geometry.userData.few !== undefined) geometry.setIndex(geometry.userData.few as BufferAttribute);
      else mesh.geometry = sparser(geometry, this.#off, mesh === this.#shadow ? this.#under : undefined);
      this.#fine.set(mesh, { geometry, lean: mesh.geometry, index, throwers });
      for (const thrower of throwers) thrower.removeFromParent();
      if (mesh === this.#shadow) mesh.add(this.#thrower = new Thrower(() => sparser(geometry, SHADE, this.#under), mesh.material as Material));
    } else if (mesh.geometry !== fine.lean) {
      // `Model.refine` has chosen another copy for the distance.
      fine.geometry = mesh.geometry;
      mesh.geometry = fine.lean;
    }
    // Whoever puts the thing somewhere else joins it to the stage anew, and then all of it would throw shadows.
    mesh.layers.disable(CASTS);
    if (mesh === this.#shadow) this.#thrower?.layers.enable(CASTS);
  }
}
