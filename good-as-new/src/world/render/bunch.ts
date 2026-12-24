/**
 * Many parts drawn as one mesh, each only as fine as it has to be. All copies of all parts lie in one
 * set of vertices, and the index says which of them are drawn: an engine of two hundred parts stays
 * one call, and one part that has to be fine doesn't make the others fine.
 */
import { Box3, BufferAttribute, BufferGeometry, Matrix4, Mesh } from 'three';
import type { Book } from './book.ts';
import type { Copy, Sight } from './detail.ts';
import type { SceneMaterial } from './materials.ts';
import { mergeStill } from './merge.ts';
import type { Slots } from './palette.ts';
import { Thrower } from './thrower.ts';

export interface BunchPart {
  /** From fine to coarse. The first is the thing itself. */
  levels: readonly Copy[];
  matrix?: Matrix4;
  slots?: Slots;
}

interface Part {
  box: Box3;
  errors: readonly number[];
  /** The corners of every copy among the merged vertices. */
  corners: readonly (Uint16Array | Uint32Array)[];
  level: number;
  shown: boolean;
}

const cornersOf = ({ geometry }: Copy): number => geometry.index?.count ?? geometry.getAttribute('position').count;

export class Bunch extends Mesh<BufferGeometry, SceneMaterial> {
  readonly #parts: readonly Part[];
  readonly #thrower: Thrower | null = null;

  constructor(parts: readonly BunchPart[], book: Book, material: SceneMaterial) {
    const merged = mergeStill(parts.flatMap(({ levels, ...rest }) => levels.map(({ geometry }) => ({ geometry, ...rest }))), book);
    super(merged, material);
    const all = (merged.index as BufferAttribute).array as Uint16Array | Uint32Array;
    let from = 0;
    this.#parts = parts.map(({ levels, matrix = new Matrix4() }) => {
      const { geometry } = levels[0] as Copy;
      if (geometry.boundingBox === null) geometry.computeBoundingBox();
      return {
        box: (geometry.boundingBox as Box3).clone().applyMatrix4(matrix),
        errors: levels.map(({ error }) => error),
        corners: levels.map((copy) => all.subarray(from, from += cornersOf(copy))),
        level: 0, shown: true,
      };
    });
    this.#makeRoom(merged);
    this.#write(merged, ({ level }) => level);
    if (parts.every(({ levels }) => levels.length < 2)) return;
    const thrown = new BufferGeometry().setAttribute('position', merged.getAttribute('position'));
    thrown.boundingSphere = merged.boundingSphere;
    this.#makeRoom(thrown);
    this.#thrower = new Thrower((off) => {
      this.#write(thrown, ({ errors }) => errors.findLastIndex((error) => error <= off));
      return thrown;
    }, material);
    this.add(this.#thrower);
  }

  /** An index with room for the finest copy of everything. */
  #makeRoom(geometry: BufferGeometry): void {
    const most = this.#parts.reduce((sum, { corners }) => sum + (corners[0] as Uint16Array).length, 0);
    geometry.setIndex(new BufferAttribute(geometry.getAttribute('position').count > 65535 ? new Uint32Array(most) : new Uint16Array(most), 1));
  }

  #write(geometry: BufferGeometry, levelOf: (part: Part) => number): void {
    const index = geometry.index as BufferAttribute;
    let count = 0;
    for (const part of this.#parts) {
      if (!part.shown) continue;
      const corners = part.corners[levelOf(part)] as Uint16Array;
      (index.array as Uint16Array).set(corners, count);
      count += corners.length;
    }
    index.clearUpdateRanges();
    index.addUpdateRange(0, count);
    index.needsUpdate = true;
    geometry.setDrawRange(0, count);
  }

  /** Leaves some parts out, by their places in the list, or draws them again. */
  show(parts: readonly number[], shown: boolean): void {
    for (const i of parts) (this.#parts[i] as Part).shown = shown;
    this.#write(this.geometry, ({ level }) => level);
    this.#thrower?.renew();
  }

  /** Makes every part as coarse as it may be from here. Call it after the camera moved. */
  refine(sight: Sight): void {
    if (this.#thrower === null) return;
    const eye = sight.from(this);
    let [late, now, then] = [false, 0, 0];
    const wanted = this.#parts.map(({ box, errors, corners, level, shown }) => {
      const choice = sight.choose(eye, box, errors, level);
      if (shown) {
        late ||= choice.late;
        now += (corners[level] as Uint16Array).length;
        then += (corners[choice.level] as Uint16Array).length;
      }
      return choice.level;
    });
    // A new index is half a megabyte: worth it if something is too coarse, or if it saves an eighth.
    if (!late && now - then <= now / 8) return;
    this.#parts.forEach((part, i) => { part.level = wanted[i] as number; });
    this.#write(this.geometry, ({ level }) => level);
  }

  get triangles(): number {
    return this.geometry.drawRange.count / 3;
  }

  override dispose(): void {
    super.dispose();
    this.geometry.dispose();
    this.#thrower?.geometry.dispose();
  }
}
