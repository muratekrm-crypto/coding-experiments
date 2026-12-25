/** Collects the corners and faces of something that hands have made, and turns every face to where one sees it from. */
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { colourIndex, craftIndex } from '../../render/vertex.ts';
import type { ColourName, CraftName } from '../../render/vertex.ts';
import { clamp } from '../sums.ts';

/** What it is made of. Shine is 128 as usual, less is duller. */
export type Look = readonly [craft: CraftName, colour: ColourName, shine?: number];

/** 0 to 1 each: how open to the light, how full of dirt in its hollows, how wet. */
export interface Worn {
  readonly open?: number;
  readonly dirt?: number;
  readonly wet?: number;
}

const [ab, ac, n, m] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];

export class Clay {
  readonly #at: number[] = [];
  readonly #out: number[] = [];
  readonly #uv: number[] = [];
  readonly #mat: number[] = [];
  readonly #mask: number[] = [];
  readonly #index: number[] = [];

  /** `out`: roughly the way it looks. `along` and `across` in metres, for the grain. */
  point(at: Vector3, out: Vector3, along: number, across: number, [craft, colour, shine = 128]: Look, { open = 1, dirt = 0, wet = 0 }: Worn = {}): number {
    this.#at.push(at.x, at.y, at.z);
    this.#out.push(out.x, out.y, out.z);
    this.#uv.push(across, along);
    this.#mat.push(craftIndex(craft), colourIndex(colour), clamp(Math.round(shine), 0, 255), 0);
    this.#mask.push(Math.round(clamp(open) * 255), 0, Math.round(clamp(dirt) * 255), Math.round(clamp(wet) * 255));
    return this.#at.length / 3 - 1;
  }

  get points(): number {
    return this.#at.length / 3;
  }

  get faces(): number {
    return this.#index.length / 3;
  }

  /** Turned to where its corners look. The last of them says what the face is made of. */
  face(a: number, b: number, c: number): void {
    this.#read(a, n).negate();
    this.#read(b, ab).add(n);
    this.#read(c, ac).add(n);
    n.crossVectors(ab, ac);
    if (n.lengthSq() < 1e-18) return;
    m.set(0, 0, 0);
    for (const i of [a, b, c]) for (const [k, axis] of (['x', 'y', 'z'] as const).entries()) m[axis] += this.#out[i * 3 + k]!;
    if (n.dot(m) >= 0) this.#index.push(a, b, c);
    else this.#index.push(b, a, c);
  }

  quad(a: number, b: number, c: number, d: number): void {
    this.face(a, b, d);
    this.face(b, c, d);
  }

  #read(i: number, into: Vector3): Vector3 {
    return into.fromArray(this.#at, i * 3);
  }

  /**
   * The mesh, with light that goes softly round wherever faces share a corner. `again`: one it made before.
   * If nothing but places has changed since, its memory is used again.
   */
  done(again: BufferGeometry | null = null): BufferGeometry {
    const count = this.points;
    const normals = new Float32Array(count * 3);
    const index = this.#index;
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [index[i]!, index[i + 1]!, index[i + 2]!];
      this.#read(a, n).negate();
      this.#read(b, ab).add(n);
      this.#read(c, ac).add(n);
      n.crossVectors(ab, ac);
      for (const one of [a, b, c]) {
        normals[one * 3]! += n.x;
        normals[one * 3 + 1]! += n.y;
        normals[one * 3 + 2]! += n.z;
      }
    }
    const normal = new Int8Array(count * 4);
    for (let i = 0; i < count; i++) {
      n.fromArray(normals, i * 3);
      if (n.lengthSq() < 1e-24) n.fromArray(this.#out, i * 3);
      n.normalize();
      normal[i * 4] = Math.round(n.x * 127);
      normal[i * 4 + 1] = Math.round(n.y * 127);
      normal[i * 4 + 2] = Math.round(n.z * 127);
    }
    const all = { position: this.#at, normal, uv: this.#uv, mat: this.#mat, mask: this.#mask };
    const same = again !== null && again.index!.count === index.length && again.getAttribute('position').count === count;
    if (again !== null && !same) again.dispose();
    const geometry = same ? again : new BufferGeometry();
    if (same) {
      for (const [name, numbers] of Object.entries(all)) {
        const attribute = geometry.getAttribute(name) as BufferAttribute;
        attribute.array.set(numbers);
        attribute.needsUpdate = true;
      }
      geometry.index!.array.set(index);
      geometry.index!.needsUpdate = true;
    } else {
      geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.#at), 3));
      geometry.setAttribute('normal', new BufferAttribute(normal, 4, true));
      geometry.setAttribute('uv', new BufferAttribute(new Float32Array(this.#uv), 2));
      geometry.setAttribute('mat', new BufferAttribute(new Uint8Array(this.#mat), 4));
      geometry.setAttribute('mask', new BufferAttribute(new Uint8Array(this.#mask), 4, true));
      geometry.setIndex(new BufferAttribute(new Uint16Array(index), 1));
    }
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    return geometry;
  }
}
