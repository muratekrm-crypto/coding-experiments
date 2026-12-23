/** Lines painted on something that is built in code: into the same mesh, a hair above the surface. */
import type { MeshBuilder, Paint, Shade, Vec3, Wear } from '../building/mesh';
import { cross } from '../building/mesh';
import type { Alphabet, FaceName, Line } from './alphabet';

export interface Surface {
  /** Where the line stands: its middle, or the end it is aligned to, at the foot of the capitals. */
  at: Vec3;
  /** The way one reads, and up. Both of length 1. The surface looks towards along × up. */
  along: Vec3;
  up: Vec3;
}

export interface Lettering extends Line {
  paint: Paint;
  /** The painted shadow, as deep as a letter is thrown aside and down, in heights of the capitals. */
  drop?: { paint: Paint; by: readonly [aside: number, up: number] };
  /** Metres between the surface and the letters. */
  lift?: number;
  /** The coarse letters are enough. */
  isPlain?: boolean;
  /** Seen from behind, the wrong way round: what is painted on glass. */
  isBack?: boolean;
  shade?: Shade;
  wear?: Wear;
}

const LIFT = 0.0008;

/** Writes a line and says how long it has become. */
export function write(mesh: MeshBuilder, alphabet: Alphabet, { at, along, up }: Surface, lettering: Lettering): number {
  const { face, paint, drop, lift = LIFT, isPlain = false, isBack = false, shade, wear } = lettering;
  const { letters, width, height } = alphabet.set(lettering);
  const front = cross(along, up);
  const out = isBack ? ([-front[0], -front[1], -front[2]] as const) : front;
  const place = (x: number, y: number, high: number): Vec3 => {
    const coordinate = (i: 0 | 1 | 2) => at[i] + along[i] * x + up[i] * y + out[i] * high;
    return [coordinate(0), coordinate(1), coordinate(2)];
  };
  const point = (x: number, y: number, high: number, how: Paint) => {
    const where = place(x, y, high);
    return mesh.vertex(where, out, shade?.(...where) ?? 1, [x, y], how, wear?.(...where));
  };
  for (const { char, x, y, turn, size } of letters) {
    const glyph = alphabet.glyph(face, char, isPlain);
    if (!glyph) continue;
    const [cos, sin] = [Math.cos(turn) * size, Math.sin(turn) * size];
    const points = glyph.points.map(([a, b]) => [x + a * cos - b * sin, y + a * sin + b * cos] as const);
    if (drop) {
      const [dx, dy] = [drop.by[0] * height, drop.by[1] * height];
      // The letter once more where its shadow ends, and what its outline has swept on the way there.
      const there = points.map(([a, b]) => point(a + dx, b + dy, lift / 2, drop.paint));
      fill(mesh, there, glyph.corners);
      const here = points.map(([a, b]) => point(a, b, lift / 2, drop.paint));
      for (const [from, to] of glyph.rim) {
        const [a, b] = [points[from], points[to]] as [readonly [number, number], readonly [number, number]];
        const isForward = (b[0] - a[0]) * dy - (b[1] - a[1]) * dx > 0;
        // Only the side that looks towards the shadow sweeps anything new.
        if (isForward) continue;
        mesh.quad(here[to] as number, here[from] as number, there[from] as number, there[to] as number);
      }
    }
    fill(mesh, points.map(([a, b]) => point(a, b, lift, paint)), isBack ? glyph.corners.toReversed() : glyph.corners);
  }
  return width;
}

function fill(mesh: MeshBuilder, points: readonly number[], corners: readonly number[]): void {
  for (let k = 0; k < corners.length; k += 3) {
    mesh.triangle(points[corners[k] as number] as number, points[corners[k + 1] as number] as number, points[corners[k + 2] as number] as number);
  }
}

/** Lines under each other, the first at the top. Widths beyond `most` make a line smaller. */
export function writeLines(mesh: MeshBuilder, alphabet: Alphabet, surface: Surface, lines: readonly (Omit<Lettering, 'face'> & { face?: FaceName; gap: number })[]): void {
  let down = 0;
  for (const { gap, face = 'grotesk', ...line } of lines) {
    down += gap;
    const at = surface.at.map((value, i) => value - (surface.up[i] as number) * down) as unknown as Vec3;
    write(mesh, alphabet, { ...surface, at }, { ...line, face });
  }
}
