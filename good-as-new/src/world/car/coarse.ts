/**
 * Simpler copies of a part for when it is further away. A model may bring its own; for one that
 * doesn't they are worked out while the car loads. They use the corners of the finest copy, only
 * fewer of them, so whatever paints or bends a part has nothing more to do for them.
 */
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import type { Matrix4 } from 'three';

/** Metres each copy may be off, and the part of that which is shape: the rest is how much its shading has turned. */
const OFF = [0.0004, 0.0009, 0.002, 0.005];
const SHAPE = 0.6;
/** A copy has to save this share of the one before it, and there is no point in simplifying a nut. */
const WORTH = 0.86;
const LEAST = 140;
/** What a corner that points elsewhere counts, in metres for a whole turn round: shading is seen before shape is. */
const NORMALS = [0.004, 0.004, 0.004];

let able = false;
/** Wait for this once before the first car is built. Without it cars are whole, and dearer. */
export const simplifying: Promise<void> = MeshoptSimplifier.supported ? MeshoptSimplifier.ready.then(() => { able = true; }) : Promise.resolve();

/** `index` counts from the first corner of the geometry. `cut` is a slice, whose edges have to go on fitting the next one. */
export function coarser(geometry: BufferGeometry, cut: boolean): { index: Uint32Array; error: number }[] {
  const { index } = geometry;
  if (!able || index === null || index.count < LEAST * 3) return [];
  const [position, normal] = [geometry.getAttribute('position'), geometry.getAttribute('normal')];
  const places = new Float32Array(position.count * 3);
  const ways = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    places.set([position.getX(i), position.getY(i), position.getZ(i)], i * 3);
    ways.set([normal.getX(i), normal.getY(i), normal.getZ(i)], i * 3);
  }
  const made: { index: Uint32Array; error: number }[] = [];
  let last = Uint32Array.from(index.array);
  for (const off of OFF) {
    const [simpler, error] = MeshoptSimplifier.simplifyWithAttributes(last, places, 3, ways, 3, NORMALS, null, 0, off, cut ? ['ErrorAbsolute', 'LockBorder'] : ['ErrorAbsolute']);
    if (simpler.length > last.length * WORTH || simpler.length === 0) continue;
    last = simpler.slice();
    made.push({ index: last, error: error * SHAPE });
  }
  return made;
}

/**
 * Slices something as long as the car at these places along it, so that what is behind the bulkhead
 * can be left out by itself. `place` is where it stands on the car.
 */
export function slices(geometry: BufferGeometry, place: Matrix4, at: readonly number[]): BufferGeometry[] {
  const { index } = geometry;
  if (index === null) return [geometry];
  const position = geometry.getAttribute('position');
  const lists: number[][] = [[], ...at.map(() => [])];
  for (let k = 0; k < index.count; k += 3) {
    let z = 0;
    for (let c = 0; c < 3; c++) z += corner.fromBufferAttribute(position, index.getX(k + c)).applyMatrix4(place).z / 3;
    (lists[at.filter((one) => z > one).length] as number[]).push(index.getX(k), index.getX(k + 1), index.getX(k + 2));
  }
  return lists.filter(({ length }) => length > 0).map((list) => only(geometry, list));
}

/** These triangles of it, with the corners they need and no others. */
export function only(geometry: BufferGeometry, list: ArrayLike<number>): BufferGeometry {
  const old = [...new Set(Array.from(list))].sort((a, b) => a - b);
  const now = new Map(old.map((v, i) => [v, i]));
  const some = new BufferGeometry();
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    const { array, itemSize, normalized } = attribute as BufferAttribute;
    const copy = array.slice(0, old.length * itemSize);
    old.forEach((v, i) => copy.set(array.subarray(v * itemSize, (v + 1) * itemSize), i * itemSize));
    some.setAttribute(name, new BufferAttribute(copy, itemSize, normalized));
  }
  some.setIndex(new BufferAttribute(Uint32Array.from(list, (v) => now.get(v) as number), 1));
  some.computeBoundingBox();
  some.computeBoundingSphere();
  return some;
}
const corner = new Vector3();
