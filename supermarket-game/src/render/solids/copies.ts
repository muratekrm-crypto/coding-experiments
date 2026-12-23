/**
 * One shape many times in one draw call, for goods. Place, turn, inks, look and label of every copy are attributes of
 * their own, so whoever keeps the rows changes only those that change.
 */
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Sphere, type RawShaderMaterial } from 'three';
import { NO_INK } from '../material/inks';
import type { Range, Shapes } from './shapes';

/** One row per copy. After writing: `needsUpdate`, and `addUpdateRange()` if it was only a part. */
export interface Rows {
  /** x, y, z of its origin, and its size (1). */
  readonly iPlace: InstancedBufferAttribute;
  /** Its turn as a quaternion. */
  readonly iTurn: InstancedBufferAttribute;
  /** Numbers of the inks of colour slots 1 to 3, −1 for the material's own; number of a material whose pattern covers slot 1, or 0. */
  readonly iInks: InstancedBufferAttribute;
  /** Highlight, glow, openness (1 as baked, less deep inside a shelf), layer of the label. */
  readonly iLook: InstancedBufferAttribute;
  /**
   * What keeps the light from it, for the variant with labels: metres from its middle to the front edge of the board, from
   * its foot up to the board above (more than 5: none), from its foot to the top of what stands before it, and besideOf().
   */
  readonly iShelf: InstancedBufferAttribute;
  /** Metres from its middle forward to what stands before it, and the share of its height by which it gives way. */
  readonly iBody: InstancedBufferAttribute;
}

/** In the open: nothing around it takes any light away. */
export const IN_THE_OPEN = [0, 9, -9, 0] as const;

/**
 * What stands to the left and right of it and on top of it as one number. 0 is nothing, 1 something as high and close by.
 * A corner is free if nothing stands in front of what is on that side.
 */
export function besideOf(left: number, right: number, isUnder = false, isLeftCornerFree = false, isRightCornerFree = false): number {
  return Math.round(left * 15) + 16 * Math.round(right * 15) + (isUnder ? 256 : 0) + (isLeftCornerFree ? 512 : 0) + (isRightCornerFree ? 1024 : 0);
}

export function createRows(room: number): Rows {
  const row = (start: readonly number[], isWhole = false) => {
    const size = start.length;
    const list = isWhole ? new Int16Array(room * size) : new Float32Array(room * size);
    for (let i = 0; i < room; i++) list.set(start, i * size);
    return new InstancedBufferAttribute(list, size).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
  };
  return {
    iPlace: row([0, 0, 0, 1]), iTurn: row([0, 0, 0, 1]), iInks: row([NO_INK, NO_INK, NO_INK, 0], true), iLook: row([0, 0, 1, 0]),
    iShelf: row(IN_THE_OPEN), iBody: row([0.5, 0]),
  };
}

export type Copies = Mesh<InstancedBufferGeometry, RawShaderMaterial>;

/**
 * Draws a part of a shape, one of its `lods[n].solid` or `.glass`, once for each of the first `geometry.instanceCount` rows.
 * Several of them can share their rows: the glass of a jar, and its shadow. The material is
 * `materials.get({ instanced: true, labels: true }, { uLabels })`, for glass with `glass: true` as well.
 * If a pack is added to `shapes` later, they have to be made again.
 */
export function createCopies(name: string, shapes: Shapes, { first, count }: Range, rows: Rows, material: RawShaderMaterial): Copies {
  const geometry = new InstancedBufferGeometry();
  const { attributes, index } = shapes.geometry;
  for (const [key, attribute] of [...Object.entries(attributes), ...Object.entries(rows)]) geometry.setAttribute(key, attribute as InstancedBufferAttribute);
  geometry.setIndex(index);
  geometry.setDrawRange(first, count);
  geometry.instanceCount = 0;
  // Whoever keeps the rows knows which of them can be seen.
  geometry.boundingSphere = new Sphere();
  const mesh = new Mesh(geometry, material);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

/**
 * Gives them other rows, longer ones for example, or none if they are not needed any more. The old rows leave the graphics
 * card. The corners of the shape stay there: `geometry.dispose()` alone would take them away from everybody who draws them.
 */
export function changeRows({ geometry }: Copies, rows: Rows | null): void {
  const { index, attributes } = geometry;
  const shared = Object.entries(attributes).filter(([, attribute]) => !(attribute instanceof InstancedBufferAttribute));
  for (const [key] of shared) geometry.deleteAttribute(key);
  geometry.setIndex(null);
  geometry.dispose();
  if (!rows) return;
  for (const [key, attribute] of [...shared, ...Object.entries(rows)]) geometry.setAttribute(key, attribute as InstancedBufferAttribute);
  geometry.setIndex(index);
}
