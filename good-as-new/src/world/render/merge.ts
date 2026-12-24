/**
 * Many still things as one mesh: a shelf of cans costs as much as one can. Merge per region
 * (regions.ts), so a room that can't be seen isn't drawn.
 */
import { Box3, BufferAttribute, BufferGeometry, Matrix3, Matrix4, Sphere, Vector3 } from 'three';
import type { Book } from './book.ts';
import { FIRST_SLOT, SLOTS, SLOT_DEFAULTS } from './palette.ts';
import type { Slots } from './palette.ts';

export interface StillPart {
  geometry: BufferGeometry;
  /** Where it stands. Left out: where its vertices say. */
  matrix?: Matrix4;
  /** Its own colours. They become ordinary palette numbers, so parts of one mesh can differ. */
  slots?: Slots;
}

/** Either all parts have `uv1` or it is dropped: half a lightmap is of no use. */
export function mergeStill(parts: readonly StillPart[], book: Book): BufferGeometry {
  let vertices = 0;
  let corners = 0;
  for (const { geometry } of parts) {
    const count = geometry.getAttribute('position').count;
    vertices += count;
    corners += geometry.index?.count ?? count;
  }
  const lit = parts.every(({ geometry }) => geometry.hasAttribute('uv1'));
  const position = new Float32Array(vertices * 3);
  const normal = new Int8Array(vertices * 4);
  const uv = new Float32Array(vertices * 2);
  const uv1 = new Float32Array(lit ? vertices * 2 : 0);
  const mat = new Uint8Array(vertices * 4);
  const mask = new Uint8Array(vertices * 4);
  const index = vertices > 65535 ? new Uint32Array(corners) : new Uint16Array(corners);

  const v = new Vector3();
  const still = new Matrix4();
  const turn = new Matrix3();
  let at = 0;
  let corner = 0;
  for (const { geometry, matrix = still, slots } of parts) {
    const read = (name: string) => {
      const attribute = geometry.getAttribute(name);
      if (attribute === undefined) throw new Error(`A still part has no attribute "${name}"`);
      return attribute;
    };
    const [p, n, t, m, k] = [read('position'), read('normal'), read('uv'), read('mat'), read('mask')];
    const light = lit ? read('uv1') : null;
    const own = SLOTS.map((slot) => book.numberOf(slots?.[slot] ?? SLOT_DEFAULTS[slot]));
    turn.getNormalMatrix(matrix);
    for (let i = 0; i < p.count; i++) {
      const o = at + i;
      v.fromBufferAttribute(p, i).applyMatrix4(matrix).toArray(position, o * 3);
      v.fromBufferAttribute(n, i).applyMatrix3(turn).normalize();
      normal.set([Math.round(v.x * 127), Math.round(v.y * 127), Math.round(v.z * 127)], o * 4);
      uv[o * 2] = t.getX(i);
      uv[o * 2 + 1] = t.getY(i);
      if (light !== null) {
        uv1[o * 2] = light.getX(i);
        uv1[o * 2 + 1] = light.getY(i);
      }
      const colour = m.getY(i);
      mat[o * 4] = m.getX(i);
      mat[o * 4 + 1] = colour >= FIRST_SLOT ? (own[colour - FIRST_SLOT] as number) : colour;
      mat[o * 4 + 2] = m.getZ(i);
      mat[o * 4 + 3] = m.getW(i);
      // Read as 0..1, because this attribute is normalised.
      mask.set([k.getX(i) * 255, k.getY(i) * 255, k.getZ(i) * 255, k.getW(i) * 255], o * 4);
    }
    const mirrored = matrix.determinant() < 0;
    const count = geometry.index?.count ?? p.count;
    for (let i = 0; i < count; i++) {
      // A mirrored part would show its inside, so its triangles are turned round.
      const j = mirrored ? i - (i % 3) + (2 - (i % 3)) : i;
      index[corner + i] = at + (geometry.index?.getX(j) ?? j);
    }
    corner += count;
    at += p.count;
  }

  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(position, 3));
  out.setAttribute('normal', new BufferAttribute(normal, 4, true));
  out.setAttribute('uv', new BufferAttribute(uv, 2));
  if (lit) out.setAttribute('uv1', new BufferAttribute(uv1, 2));
  out.setAttribute('mat', new BufferAttribute(mat, 4));
  out.setAttribute('mask', new BufferAttribute(mask, 4, true));
  out.setIndex(new BufferAttribute(index, 1));
  out.computeBoundingSphere();
  return out;
}

/**
 * The same triangles in cells of `side` metres. They share the vertices and only have an index of
 * their own, so a shadow map can draw the few cells in a beam instead of the whole room.
 */
export function cells(geometry: BufferGeometry, side: number): BufferGeometry[] {
  const position = geometry.getAttribute('position');
  const { index } = geometry;
  const corners = Math.min(index?.count ?? position.count, geometry.drawRange.count);
  const found = new Map<number, number[]>();
  // Room for 2048 cells each way, which no place comes near.
  const cellOf = (sum: number) => Math.floor(sum / 3 / side) + 1024;
  for (let i = 0; i < corners; i += 3) {
    const [a, b, c] = [index?.getX(i) ?? i, index?.getX(i + 1) ?? i + 1, index?.getX(i + 2) ?? i + 2];
    const x = cellOf(position.getX(a) + position.getX(b) + position.getX(c));
    const y = cellOf(position.getY(a) + position.getY(b) + position.getY(c));
    const z = cellOf(position.getZ(a) + position.getZ(b) + position.getZ(c));
    const key = (x * 2048 + y) * 2048 + z;
    const list = found.get(key);
    if (list === undefined) found.set(key, [a, b, c]);
    else list.push(a, b, c);
  }
  const point = new Vector3();
  return [...found.values()].map((list) => {
    const cell = new BufferGeometry();
    cell.setAttribute('position', position);
    cell.setIndex(new BufferAttribute(position.count > 65535 ? Uint32Array.from(list) : Uint16Array.from(list), 1));
    // From its own corners only: three.js would take all the vertices, and never leave a cell out.
    const box = new Box3();
    for (const i of list) box.expandByPoint(point.fromBufferAttribute(position, i));
    cell.boundingBox = box;
    cell.boundingSphere = box.getBoundingSphere(new Sphere());
    return cell;
  });
}
