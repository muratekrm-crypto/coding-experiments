/**
 * Where a sound comes out of the metal. A place in `metal.ts` is a point somewhere in a thing, often
 * deep inside or on its far side. Paper has to be born on a surface that one sees. So the car is cut
 * into small cubes once, each remembering the skin that runs through it, and the nearest piece of
 * skin that the eye can see is where that sound shows itself. It works for every model.
 */
import { Matrix3, Matrix4, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { SHOWN_LATER } from '../render/model.ts';
import type { Mould } from '../render/model.ts';

/** Metres. Fine enough to look between hoses, coarse enough to be asked in every frame. */
const CELL = 0.025;
/** How far beside its place a sound may come out, and how many looks it takes to find out where. */
const ASIDE = 0.55;
const LOOKS = 220;
const HIDDEN = 0.85;

export interface Skin { geometry: BufferGeometry; matrix: Matrix4 }

export interface Exit {
  at: Vector3;
  /** Away from the metal. */
  way: Vector3;
}

export class Hull {
  readonly #low = new Vector3(Infinity, Infinity, Infinity);
  readonly #size: [number, number, number] = [0, 0, 0];
  /** Bits: 1 metal, 2 the bonnet when it is shut, 4 when it is up. */
  readonly #solid: Uint8Array;
  /** Which piece of skin runs through a cell, 0 none. */
  readonly #skin: Int32Array;
  /** Per piece: middle, normal, how much of it there is. */
  #pieces: Float32Array = new Float32Array(7 * 4096);
  #count = 1;

  constructor(still: readonly Skin[], shut: readonly Skin[] = [], open: readonly Skin[] = []) {
    const high = new Vector3(-Infinity, -Infinity, -Infinity);
    const p = new Vector3();
    for (const { geometry, matrix } of [...still, ...shut, ...open]) {
      geometry.computeBoundingBox();
      const box = geometry.boundingBox?.clone().applyMatrix4(matrix);
      if (box === undefined) continue;
      this.#low.min(box.min);
      high.max(box.max);
    }
    // Air all round, so that nothing has to ask where the car ends.
    this.#low.addScalar(-3 * CELL);
    high.addScalar(3 * CELL).sub(this.#low);
    this.#size = [Math.ceil(high.x / CELL), Math.ceil(high.y / CELL), Math.ceil(high.z / CELL)];
    const cells = this.#size[0] * this.#size[1] * this.#size[2];
    this.#solid = new Uint8Array(cells);
    this.#skin = new Int32Array(cells);
    for (const one of still) this.#cut(one, 1, p);
    for (const one of shut) this.#cut(one, 2, p);
    for (const one of open) this.#cut(one, 4, p);
  }

  #cell(x: number, y: number, z: number): number {
    const [w, h, d] = this.#size;
    return x < 0 || y < 0 || z < 0 || x >= w || y >= h || z >= d ? -1 : (z * h + y) * w + x;
  }

  #cut({ geometry, matrix }: Skin, bit: number, p: Vector3): void {
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const index = geometry.index;
    const [a, b, c, n, m] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    const turn = new Matrix3().getNormalMatrix(matrix);
    const many = index?.count ?? position.count;
    for (let i = 0; i < many; i += 3) {
      const [i0, i1, i2] = [0, 1, 2].map((k) => (index === null ? i + k : index.getX(i + k))) as [number, number, number];
      a.fromBufferAttribute(position, i0).applyMatrix4(matrix);
      b.fromBufferAttribute(position, i1).applyMatrix4(matrix).sub(a);
      c.fromBufferAttribute(position, i2).applyMatrix4(matrix).sub(a);
      n.fromBufferAttribute(normal, i0).add(m.fromBufferAttribute(normal, i1)).add(m.fromBufferAttribute(normal, i2)).applyMatrix3(turn).normalize();
      const area = m.crossVectors(b, c).length() / 2;
      const wide = Math.sqrt(Math.max(b.lengthSq(), c.lengthSq(), m.copy(b).sub(c).lengthSq()));
      // Most triangles are smaller than a cell.
      if (wide < CELL * 0.7) {
        this.#mark(p.copy(a).addScaledVector(b, 1 / 3).addScaledVector(c, 1 / 3), n, area, bit);
        continue;
      }
      const steps = Math.ceil(wide / (CELL * 0.7));
      const share = area / (((steps + 1) * (steps + 2)) / 2);
      for (let u = 0; u <= steps; u++) for (let v = 0; v <= steps - u; v++) {
        p.copy(a).addScaledVector(b, u / steps).addScaledVector(c, v / steps);
        this.#mark(p, n, share, bit);
      }
    }
  }

  #mark(p: Vector3, n: Vector3, share: number, bit: number): void {
    const cell = this.#cell(Math.floor((p.x - this.#low.x) / CELL), Math.floor((p.y - this.#low.y) / CELL), Math.floor((p.z - this.#low.z) / CELL));
    this.#solid[cell] = (this.#solid[cell] as number) | bit;
    let piece = this.#skin[cell] as number;
    if (piece === 0) {
      piece = this.#skin[cell] = this.#count++;
      if (this.#count * 7 > this.#pieces.length) {
        const more = new Float32Array(this.#pieces.length * 2);
        more.set(this.#pieces);
        this.#pieces = more;
      }
    }
    const row = [p.x, p.y, p.z, n.x, n.y, n.z];
    for (let k = 0; k < 6; k++) this.#pieces[piece * 7 + k] = (this.#pieces[piece * 7 + k] as number) + (row[k] as number) * share;
    this.#pieces[piece * 7 + 6] = (this.#pieces[piece * 7 + 6] as number) + share;
  }

  /**
   * Where a sound at `from` comes out for somebody whose eye is at `eye`, both in the car's own
   * space. The eye looks at the place and all round it, and of all the skin it meets the nearest to
   * the place wins. What is too far from any of it stays hidden: it is behind the car.
   */
  exit(from: Vector3, eye: Vector3, shut: boolean, out: Exit = { at: new Vector3(), way: new Vector3() }): Exit {
    const mask = shut ? 3 : 5;
    const look = new Vector3().subVectors(from, eye);
    const far = look.length();
    look.divideScalar(far || 1);
    const side = new Vector3(look.z, 0, -look.x).normalize();
    const up = new Vector3().crossVectors(look, side);
    let best = Infinity;
    out.at.copy(from);
    out.way.copy(look).negate();
    for (let i = 0; i < LOOKS; i++) {
      // A spiral, closest in the middle.
      const [turn, wide] = [i * 2.39996, ASIDE * (i / LOOKS)];
      const [u, v] = [Math.cos(turn) * wide, Math.sin(turn) * wide];
      const cell = this.#meets(eye, look.x * far + side.x * u + up.x * v, look.y * far + side.y * u + up.y * v, look.z * far + side.z * u + up.z * v, mask);
      const piece = cell < 0 ? 0 : (this.#skin[cell] as number);
      const share = this.#pieces[piece * 7 + 6] as number;
      if (piece === 0 || share <= 0) continue;
      const read = (k: number): number => (this.#pieces[piece * 7 + k] as number) / share;
      const [x, y, z, nx, ny, nz] = [read(0), read(1), read(2), read(3), read(4), read(5)];
      const cost = Math.hypot(x - from.x, y - from.y, z - from.z) + 0.03 * (1 - ny);
      if (cost >= best || cost > HIDDEN) continue;
      best = cost;
      out.at.set(x, y, z);
      // Thin sheets and edges have skin to both sides, and then the normal says nothing.
      const sure = Math.hypot(nx, ny, nz);
      out.way.copy(look).negate();
      if (sure > 0.3) out.way.multiplyScalar(0.35).addScaledVector(new Vector3(nx, ny, nz), Math.sign(-(nx * look.x + ny * look.y + nz * look.z)) / sure).normalize();
    }
    return out;
  }

  /** The first cell of metal on the way from the eye through a place, and a little beyond it. −1: none. */
  #meets(eye: Vector3, dx: number, dy: number, dz: number, mask: number): number {
    const [w, h, d] = this.#size;
    const [x, y, z] = [(eye.x - this.#low.x) / CELL, (eye.y - this.#low.y) / CELL, (eye.z - this.#low.z) / CELL];
    // Only the part of the way that lies within the box round the car, in shares of it.
    let [first, last] = [0, 1.6];
    for (const [at, by, size] of [[x, dx / CELL, w], [y, dy / CELL, h], [z, dz / CELL, d]] as const) {
      if (Math.abs(by) < 1e-6) continue;
      const [a, b] = [-at / by, (size - at) / by];
      first = Math.max(first, Math.min(a, b));
      last = Math.min(last, Math.max(a, b));
    }
    const step = CELL / Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) * 0.8;
    for (let t = first; t < last; t += step) {
      const cell = this.#cell(Math.floor(x + (dx * t) / CELL), Math.floor(y + (dy * t) / CELL), Math.floor(z + (dz * t) / CELL));
      if (cell >= 0 && ((this.#solid[cell] as number) & mask) !== 0) return cell;
    }
    return -1;
  }
}

/** The hull of a car as it stands there whole, with its bonnet as a lid. */
export function hullOf({ body, bay }: { body: Mould; bay: Mould }): Hull {
  const lid = (name: string, above: readonly string[]) => name === 'door:bonnet' || above.includes('door:bonnet');
  const shown = (name: string) => !SHOWN_LATER.test(name);
  const bonnet = body.still((name, above) => shown(name) && lid(name, above));
  return new Hull([...body.still((name, above) => shown(name) && !lid(name, above)), ...bay.still(shown)], shut(body, 'door:bonnet', bonnet), bonnet);
}

/** Models come with their bonnet up. */
function shut(mould: Mould, door: string, open: readonly Skin[]): Skin[] {
  const i = mould.pack.nodes.findIndex(({ name }) => name === door);
  const place = mould.places()[i];
  const { axis, open: wide } = (mould.pack.nodes[i]?.props ?? {}) as { axis?: [number, number, number]; open?: number };
  if (place === undefined || axis === undefined || wide === undefined) return [...open];
  const back = new Matrix4().makeRotationAxis(new Vector3(...axis), (-wide * Math.PI) / 180);
  const swing = place.clone().multiply(back).multiply(place.clone().invert());
  return open.map(({ geometry, matrix }) => ({ geometry, matrix: swing.clone().multiply(matrix) }));
}
