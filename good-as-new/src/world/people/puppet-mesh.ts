/**
 * Sews a person together: everything somebody wears becomes one mesh with one set of bones, so a
 * person is one call. The ten mouths lie behind it in the same buffers, and the last triangles of
 * the index say which of them is drawn.
 */
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import type { Mould } from '../render/model.ts';
import type { PackNode } from '../render/pack.ts';
import { grained } from './puppet-wool.ts';

export const MOUTHS = ['closed', 'small', 'open', 'wide', 'round', 'smile', 'half', 'pressed', 'teeth', 'ciyk', 'tucked'] as const;
export type Mouth = (typeof MOUTHS)[number];
/** People in the crowd have six mouths; these come nearest to the others. */
const NEAREST: Readonly<Partial<Record<Mouth, Mouth>>> = { round: 'small', half: 'smile', teeth: 'wide', ciyk: 'wide', tucked: 'closed' };

const TAKEN = [['position', Float32Array, 3], ['normal', Int8Array, 4], ['uv', Float32Array, 2], ['mat', Uint8Array, 4], ['mask', Uint8Array, 4],
  ['skinIndex', Uint8Array, 4], ['skinWeight', Uint8Array, 4]] as const;
const WHOLE = new Set(['mat', 'skinIndex']);

export interface Sewn {
  /** From fine to coarse, with how far each is off in metres. */
  readonly levels: readonly { geometry: BufferGeometry; error: number; triangles: number }[];
  /** The bones it follows, as nodes of the pack. */
  readonly joints: readonly number[];
  show(mouth: Mouth): void;
}

interface Piece {
  geometry: BufferGeometry;
  bones: readonly number[];
  mouth: Mouth | null;
}

const mouthOf = (name: string): Mouth | null => (/(^|\.)mouth\./.test(name) ? name.slice(name.lastIndexOf('.') + 1) as Mouth : null);

/** `worn` are the nodes of the pack that this person has on, mouths included. */
export function sew(mould: Mould, worn: readonly PackNode[]): Sewn {
  const { pack } = mould;
  const joints: number[] = [];
  const numberOf = new Map<number, number>();
  const skins = worn.map(({ name, skin }) => {
    const { joints: own } = pack.skins[skin ?? -1] ?? {};
    if (own === undefined) throw new Error(`${name} in ${pack.name} hangs on no bones`);
    return own.map((joint) => {
      let number = numberOf.get(joint);
      if (number === undefined) {
        number = joints.push(joint) - 1;
        numberOf.set(joint, number);
      }
      return number;
    });
  });
  const choices = worn.map((node) => mould.levels(node));
  const depth = Math.max(...choices.map((levels) => levels.length));
  const levels = Array.from({ length: depth }, (_, k) => {
    let error = 0;
    const pieces = worn.map((node, i): Piece => {
      const own = choices[i] as (typeof choices)[number];
      const mouth = mouthOf(node.name);
      // A simplified mouth no longer meets the ring in the face, so it is kept for the street.
      const level = own[mouth !== null && k < depth - 1 ? 0 : Math.min(k, own.length - 1)] as (typeof own)[number];
      if (mouth === null) error = Math.max(error, level.error);
      return { geometry: level.geometry, bones: skins[i] as number[], mouth };
    });
    return { ...join(pieces), error };
  });
  return {
    levels, joints,
    show(mouth) {
      for (const level of levels) level.show(mouth);
    },
  };
}

function join(pieces: readonly Piece[]): { geometry: BufferGeometry; triangles: number; show(mouth: Mouth): void } {
  const count = pieces.reduce((sum, { geometry }) => sum + geometry.getAttribute('position').count, 0);
  const geometry = new BufferGeometry();
  const mouths = new Map<Mouth, number[]>();
  const body: number[] = [];
  let at = 0;
  const arrays = TAKEN.map(([name, Kind, size]) => {
    const array = new Kind(count * size);
    geometry.setAttribute(name, new BufferAttribute(array, size, !WHOLE.has(name) && Kind !== Float32Array));
    return { name, size, array };
  });
  for (const { geometry: own, bones, mouth } of pieces) {
    for (const { name, size, array } of arrays) {
      const from = own.getAttribute(name) as BufferAttribute;
      if (from === undefined) throw new Error(`A piece of clothing has no "${name}"`);
      if (name === 'skinIndex') for (let i = 0; i < from.count * 4; i++) array[at * 4 + i] = bones[from.array[i] as number] ?? 0;
      else array.set(from.array, at * size);
    }
    const corners = Array.from((own.index as BufferAttribute).array, (corner) => corner + at);
    if (mouth === null) body.push(...corners);
    else mouths.set(mouth, corners);
    at += own.getAttribute('position').count;
  }
  grained(geometry, 0.02);
  const most = Math.max(0, ...[...mouths.values()].map(({ length }) => length));
  const index = new BufferAttribute(new (count > 65535 ? Uint32Array : Uint16Array)(body.length + most), 1);
  index.array.set(body);
  geometry.setIndex(index);
  const show = (mouth: Mouth): void => {
    if (mouths.size === 0) return;
    const corners = mouths.get(mouth) ?? mouths.get(NEAREST[mouth] ?? 'closed');
    if (corners === undefined) throw new Error(`There is no mouth "${mouth}"`);
    // Triangles with three equal corners draw nothing.
    index.array.fill(0, body.length);
    index.array.set(corners, body.length);
    index.addUpdateRange(body.length, most);
    index.needsUpdate = true;
  };
  show('closed');
  return { geometry, triangles: (body.length + most) / 3, show };
}

/** How far somebody stands out in front at a height, and to the side: hands lie on it. Metres. */
export class Girth {
  readonly #front: number[] = [];
  readonly #side: number[] = [];
  readonly #back: number[] = [];
  static readonly #STEP = 0.05;

  /** Measured on the points that hang on trunk and hips; `bones` are the numbers of those. */
  constructor({ levels, joints }: Sewn, bones: ReadonlySet<number>) {
    const { geometry } = levels[0] as Sewn['levels'][number];
    const [position, index, weight] = ['position', 'skinIndex', 'skinWeight'].map((name) => geometry.getAttribute(name)) as [BufferAttribute, BufferAttribute, BufferAttribute];
    const p = new Vector3();
    for (let i = 0; i < position.count; i++) {
      let mine = 0;
      for (let k = 0; k < 4; k++) if (bones.has(joints[index.getComponent(i, k)] as number)) mine += weight.getComponent(i, k);
      if (mine < 0.7) continue;
      p.fromBufferAttribute(position, i);
      const row = Math.max(0, Math.floor(p.y / Girth.#STEP));
      this.#front[row] = Math.max(this.#front[row] ?? 0, -p.z);
      this.#side[row] = Math.max(this.#side[row] ?? 0, Math.abs(p.x));
      this.#back[row] = Math.max(this.#back[row] ?? 0, p.z);
    }
  }

  static #at(rows: readonly number[], y: number): number {
    const row = Math.floor(y / Girth.#STEP);
    return Math.max(rows[row - 1] ?? 0, rows[row] ?? 0, rows[row + 1] ?? 0, 0.06);
  }

  front(y: number): number {
    return Girth.#at(this.#front, y);
  }

  back(y: number): number {
    return Girth.#at(this.#back, y);
  }

  side(y: number): number {
    return Girth.#at(this.#side, y);
  }
}
