/**
 * What is made out of the same parts twice is made once: whoever comes back to the car, and every test after the
 * first, finds it ready. It is kept for as long as the pack is that its parts came out of.
 */
import type { BufferGeometry } from 'three';
import type { StillPart } from '../world/render/merge.ts';

interface Made<T> {
  readonly parts: readonly StillPart[];
  readonly by: unknown;
  readonly it: T;
}

export class Once<T> {
  readonly #made = new WeakMap<BufferGeometry, Made<T>[]>();

  /** `by`: whatever else it depends on. */
  get(parts: readonly StillPart[], by: unknown, make: () => T): T {
    const [first] = parts;
    if (first === undefined) return make();
    const known = this.#made.get(first.geometry) ?? [];
    let made = known.find((one) => one.by === by && same(one.parts, parts));
    if (made === undefined) this.#made.set(first.geometry, [...known, (made = { parts, by, it: make() })]);
    return made.it;
  }
}

function same(some: readonly StillPart[], others: readonly StillPart[]): boolean {
  return some.length === others.length && some.every(({ geometry, matrix, slots }, i) => {
    const other = others[i]!;
    return other.geometry === geometry && other.slots === slots && (matrix === other.matrix || (matrix !== undefined && other.matrix?.equals(matrix) === true));
  });
}
