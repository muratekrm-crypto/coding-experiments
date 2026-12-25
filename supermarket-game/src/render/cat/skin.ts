/**
 * Bends the skin of the cat. It is done here and not by the graphics card, for one animal of three thousand points costs a
 * fraction of a millisecond, and so its paws can be kept on the board, its tail out of the glass, and its fur under a hand.
 */
import type { CatPack } from './pack';
import type { Skeleton } from './stand';
import type { V3 } from './turns';

/** Keeps a point out of what is solid: gets x, y, z at `i` in a list and may move them. */
export type Limits = (points: Float32Array, i: number) => void;

export interface Pressure {
  /** Where a hand lies on the fur, in the world, and how far in. */
  at: V3;
  deep: number;
  /** Metres around it that give way. */
  around: number;
}

export interface Skin {
  readonly count: number;
  /** Joints and shapes of this moment into points of the world. `own` may still move points at rest that do not belong to the fur. */
  bend(place: { x: number; y: number; z: number; heading: number }, shape: ArrayLike<number>, swell: number, limits: Limits | null, press: Pressure | null, own?: (rest: Float32Array) => void): void;
}

/** Steps of a stored turn. */
const TURN = 1 / 63;
const NUMBERS = 12;

/** `first`: the number of its first point in the lists that are written, three numbers and four per point. */
export function createSkin({ blocks, meta }: CatPack, name: 'near' | 'far', skeleton: Skeleton, first: number, position: Float32Array, normal: Int16Array): Skin {
  const get = <L>(key: string): L => {
    const block = blocks[`${name}_${key}`];
    if (!block) throw new Error(`The pack of the cat has no ${name}_${key}`);
    return block as L;
  };
  const [stored, away, joints, shares] = [get<Int16Array>('position'), get<Int8Array>('normal'), get<Uint8Array>('joints'), get<Uint8Array>('shares')];
  const [ways, turns, open] = [get<Int8Array>('ways'), get<Int8Array>('turns'), get<Uint8Array>('open')];
  const { points: count, follows } = meta[name];
  /** Places and normals before the joints move them, for the shapes of `known`. The fourth number of a normal is how open it is. */
  const rest = new Float32Array(count * 3);
  const face = new Float32Array(count * 4);
  const known = new Float32Array(meta.shapes.length).fill(-1);
  for (let i = 0; i < count * 3; i++) rest[i] = (stored[i] as number) * meta.step;
  const matrices = new Float32Array(skeleton.names.length * NUMBERS);
  const breathing = new Set(['spine_1', 'spine_2', 'chest'].map((joint) => skeleton.index(joint)));

  function mix(shape: ArrayLike<number>): void {
    if (known.every((value, i) => Math.abs(value - (shape[i] as number)) < 0.002)) return;
    const list = Array.from(known, (_, i) => Math.min(1, Math.max(0, shape[i] as number)));
    known.set(list);
    const plain = Math.max(0, 1 - list.reduce((sum, value) => sum + value, 0));
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 3; k++) {
        // Eyes and lids keep their shape, and whoever has moved a point of theirs finds it there again.
        if (i < follows) rest[i * 3 + k] = (stored[i * 3 + k] as number) * meta.step;
        face[i * 4 + k] = (away[i * 3 + k] as number) / 127;
      }
      face[i * 4 + 3] = plain * (open[i] as number);
    }
    list.forEach((share, s) => {
      if (share <= 0) return;
      const from = s * follows * 3;
      for (let i = 0; i < follows; i++) {
        for (let k = 0; k < 3; k++) {
          rest[i * 3 + k] = (rest[i * 3 + k] as number) + share * (ways[from + i * 3 + k] as number) * meta.fine;
          face[i * 4 + k] = (face[i * 4 + k] as number) + share * (turns[from + i * 3 + k] as number) * TURN;
        }
      }
      for (let i = 0; i < count; i++) face[i * 4 + 3] = (face[i * 4 + 3] as number) + share * (open[(s + 1) * count + i] as number);
    });
  }

  return {
    count,
    bend(place, shape, swell, limits, press, own) {
      mix(shape);
      own?.(rest);
      const [c, s] = [Math.cos(place.heading), Math.sin(place.heading)];
      for (let j = 0; j < skeleton.names.length; j++) {
        const [m, p, r] = [skeleton.turns[j] as readonly number[], skeleton.places[j] as V3, skeleton.rest[j] as V3];
        const wide = breathing.has(j) ? 1 + swell : 1;
        const high = breathing.has(j) ? 1 + 0.6 * swell : 1;
        const o = j * NUMBERS;
        for (let k = 0; k < 3; k++) {
          const size = k === 0 ? wide : k === 1 ? high : 1;
          const [x, y, z] = [(m[k] as number) * size, (m[3 + k] as number) * size, (m[6 + k] as number) * size];
          matrices[o + k] = c * x + s * z;
          matrices[o + 4 + k] = y;
          matrices[o + 8 + k] = c * z - s * x;
        }
        const at = [c * p[0] + s * p[2] + place.x, p[1] + place.y, c * p[2] - s * p[0] + place.z] as const;
        for (let row = 0; row < 3; row++) {
          const q = o + row * 4;
          matrices[q + 3] = (at[row] as number) - (matrices[q] as number) * r[0] - (matrices[q + 1] as number) * r[1] - (matrices[q + 2] as number) * r[2];
        }
      }
      const m = matrices;
      for (let i = 0; i < count; i++) {
        let m0 = 0, m1 = 0, m2 = 0, m3 = 0, m4 = 0, m5 = 0, m6 = 0, m7 = 0, m8 = 0, m9 = 0, m10 = 0, m11 = 0;
        for (let k = i * 4; k < i * 4 + 4; k++) {
          const share = (shares[k] as number) / 255;
          if (share === 0) continue;
          const o = (joints[k] as number) * NUMBERS;
          m0 += share * (m[o] as number); m1 += share * (m[o + 1] as number); m2 += share * (m[o + 2] as number); m3 += share * (m[o + 3] as number);
          m4 += share * (m[o + 4] as number); m5 += share * (m[o + 5] as number); m6 += share * (m[o + 6] as number); m7 += share * (m[o + 7] as number);
          m8 += share * (m[o + 8] as number); m9 += share * (m[o + 9] as number); m10 += share * (m[o + 10] as number); m11 += share * (m[o + 11] as number);
        }
        const [x, y, z] = [rest[i * 3] as number, rest[i * 3 + 1] as number, rest[i * 3 + 2] as number];
        const [a, b, d] = [face[i * 4] as number, face[i * 4 + 1] as number, face[i * 4 + 2] as number];
        const [nx, ny, nz] = [m0 * a + m1 * b + m2 * d, m4 * a + m5 * b + m6 * d, m8 * a + m9 * b + m10 * d];
        const size = 32767 / Math.max(Math.hypot(nx, ny, nz), 1e-6);
        const p = (first + i) * 3;
        const n = (first + i) * 4;
        position[p] = m0 * x + m1 * y + m2 * z + m3;
        position[p + 1] = m4 * x + m5 * y + m6 * z + m7;
        position[p + 2] = m8 * x + m9 * y + m10 * z + m11;
        normal[n] = nx * size;
        normal[n + 1] = ny * size;
        normal[n + 2] = nz * size;
        normal[n + 3] = Math.min(255, face[i * 4 + 3] as number) * 128;
        if (press) {
          const near = 1 - Math.hypot((position[p] as number) - press.at[0], (position[p + 1] as number) - press.at[1], (position[p + 2] as number) - press.at[2]) / press.around;
          if (near > 0) {
            const deep = (press.deep * near * near * (3 - 2 * near) * size) / 32767;
            position[p] = (position[p] as number) - nx * deep;
            position[p + 1] = (position[p + 1] as number) - ny * deep;
            position[p + 2] = (position[p + 2] as number) - nz * deep;
          }
        }
        if (limits) limits(position, p);
      }
    },
  };
}
