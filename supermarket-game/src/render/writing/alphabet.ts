/**
 * Writing at run time. Letters are shapes from public/packs/letters.wasm (art/letters.py), so they stay sharp however near
 * one comes, need no texture, and can be painted, moved and outlined like everything else. This part knows the letters
 * and sets lines; onsurface.ts draws lines into a mesh that is built once, lines.ts keeps lines that change.
 */
import type { Pack } from '../pack';
import type { SolidsMeta } from '../solids/shapes';

export type FaceName = 'caprasimo' | 'grotesk' | 'hand' | 'courier';

interface FaceMeta {
  advance: Record<string, number>;
  kern: Record<string, number>;
  low: number;
}

export type LettersMeta = SolidsMeta & { faces: Record<FaceName, FaceMeta> };

/** A letter as triangles, in heights of the capitals, its line at y = 0. */
export interface Glyph {
  points: readonly (readonly [x: number, y: number])[];
  /** Three per triangle, counter-clockwise. */
  corners: readonly number[];
  /** Its outline, piece by piece, with the ink on the left. */
  rim: readonly (readonly [from: number, to: number])[];
}

export interface Line {
  text: string;
  face: FaceName;
  /** Of the capitals, in metres. */
  height: number;
  /** Space between letters in addition to that of the typeface, in heights of the capitals. */
  track?: number;
  /** A longer line is made smaller until it fits. */
  most?: number;
  /** The middle of an arched line stands so many metres higher than its ends. */
  rise?: number;
  /** Which part of the line stands at its place. */
  align?: 'left' | 'middle' | 'right';
}

/** Where a letter goes: metres from the place of the line, how far it is turned, and how large it is. */
export interface Letter {
  char: string;
  x: number;
  y: number;
  /** Radians, counter-clockwise. */
  turn: number;
  size: number;
}

export interface SetLine {
  letters: Letter[];
  width: number;
  /** Of the capitals, after it was made to fit. */
  height: number;
}

export interface Alphabet {
  set(line: Line): SetLine;
  /** null for a space and for letters that the typeface does not have. */
  glyph(face: FaceName, char: string, isFar?: boolean): Glyph | null;
  /** The shape of a letter in the solids. */
  shapeOf(face: FaceName, char: string): string;
}

export function createAlphabet({ blocks, meta: { faces, meshes } }: Pack<LettersMeta>): Alphabet {
  const known = new Map<string, Glyph | null>();
  const shapeOf = (face: FaceName, char: string) => `${face} ${char}`;

  /** The letter itself, or the plain one under its accent, or nothing. */
  function charOf(face: FaceName, char: string): string {
    if (char in faces[face].advance) return char;
    const plain = char === '·' ? '•' : char.normalize('NFD').charAt(0);
    return plain in faces[face].advance ? plain : ' ';
  }

  function read(name: string, level: number): Glyph | null {
    const lods = meshes[name]?.lods;
    const lod = lods?.[level] ?? lods?.[0];
    if (!lod) return null;
    const { position, index } = blocks;
    if (!position || !index) return null;
    const points = Array.from({ length: lod.v[1] }, (_, k) => [position[(lod.v[0] + k) * 3] as number, position[(lod.v[0] + k) * 3 + 1] as number] as const);
    const corners = Array.from(index.subarray(lod.i[0], lod.i[0] + lod.i[1]));
    // An edge that only one triangle has lies on the outline.
    const inner = new Set<string>();
    const edges: [number, number][] = [];
    for (let k = 0; k < corners.length; k++) {
      const [from, to] = [corners[k] as number, corners[k % 3 === 2 ? k - 2 : k + 1] as number];
      edges.push([from, to]);
      inner.add(`${to} ${from}`);
    }
    return { points, corners, rim: edges.filter(([from, to]) => !inner.has(`${from} ${to}`)) };
  }

  return {
    shapeOf,
    glyph(face, char, isFar = false) {
      const name = shapeOf(face, char);
      const key = isFar ? `${name} far` : name;
      let glyph = known.get(key);
      if (glyph === undefined) known.set(key, (glyph = read(name, isFar ? 1 : 0)));
      return glyph;
    },
    set({ text, face, height, track = 0, most = Infinity, rise = 0, align = 'middle' }) {
      const { advance, kern } = faces[face];
      const chars = [...text].map((char) => charOf(face, char));
      let long = 0;
      const starts = chars.map((char, i) => {
        long += i === 0 ? 0 : track + (kern[(chars[i - 1] as string) + char] ?? 0);
        const start = long;
        long += advance[char] ?? 0;
        return start;
      });
      const size = long * height > most ? most / long : height;
      const width = long * size;
      const from = align === 'left' ? 0 : align === 'right' ? -width : -width / 2;
      // An arch is part of a circle: this is its radius, and letters lean with it.
      const radius = rise > 0 ? (width * width) / (8 * rise) + rise / 2 : 0;
      const letters = chars.flatMap((char, i): Letter[] => {
        if (char === ' ') return [];
        const half = ((advance[char] ?? 0) * size) / 2;
        const middle = from + (starts[i] as number) * size + half;
        if (radius === 0) return [{ char, x: middle - half, y: 0, turn: 0, size }];
        const turn = -middle / radius;
        const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
        return [{ char, x: -sin * radius - cos * half, y: cos * radius - radius + rise - sin * half, turn, size }];
      });
      return { letters, width, height: size };
    },
  };
}
