/** The same thing many times in one call: nuts, bricks, bottles. Each may have colours of its own. */
import { BufferGeometry, InstancedBufferAttribute, InstancedMesh } from 'three';
import type { Matrix4 } from 'three';
import type { Book } from './book.ts';
import type { SceneMaterial } from './materials.ts';
import type { Slots } from './palette.ts';

export class Many extends InstancedMesh<BufferGeometry, SceneMaterial> {
  readonly #book: Book;
  readonly #schemes = new Map<string, number>();
  readonly #scheme: InstancedBufferAttribute;

  /** `room` is the most there can ever be; `count` says how many are drawn. The geometry stays yours. */
  constructor(geometry: BufferGeometry, material: SceneMaterial, room: number, book: Book) {
    // A geometry of its own around the same data, because the colours are an attribute too.
    const shared = new BufferGeometry();
    for (const [name, attribute] of Object.entries(geometry.attributes)) shared.setAttribute(name, attribute);
    shared.setIndex(geometry.index);
    const scheme = new InstancedBufferAttribute(new Float32Array(room), 1);
    shared.setAttribute('scheme', scheme);
    super(shared, material, room);
    this.#book = book;
    this.#scheme = scheme;
    this.count = 0;
  }

  /** For what comes and goes, such as drops: only the first so many are there now. None of them costs nothing. */
  set shown(count: number) {
    this.count = count;
    this.visible = count > 0;
  }

  /** Puts one more down and returns its number. */
  put(matrix: Matrix4, slots?: Slots): number {
    const at = this.count;
    if (at >= this.#scheme.count) throw new Error(`There is only room for ${this.#scheme.count} of these`);
    this.count = at + 1;
    this.move(at, matrix);
    this.colour(at, slots);
    return at;
  }

  move(at: number, matrix: Matrix4): void {
    this.setMatrixAt(at, matrix);
    this.instanceMatrix.needsUpdate = true;
    this.boundingSphere = null; // Worked out again when it is next needed.
  }

  colour(at: number, slots: Slots = {}): void {
    const key = JSON.stringify(slots);
    let scheme = this.#schemes.get(key);
    if (scheme === undefined) {
      scheme = key === '{}' ? 0 : this.#book.addScheme(slots);
      this.#schemes.set(key, scheme);
    }
    this.#scheme.setX(at, scheme);
    this.#scheme.needsUpdate = true;
  }

  override dispose(): this {
    for (const scheme of this.#schemes.values()) this.#book.removeScheme(scheme);
    this.#schemes.clear();
    this.geometry.dispose();
    super.dispose();
    return this;
  }
}
