/** What lies where one goes in and out: worn oak between two rooms, and the mat behind the door to the street. */
import type { Span } from '../../shared/grid';
import type { Alphabet } from '../writing/alphabet';
import { write, type Surface } from '../writing/onsurface';
import { outwards, type Gap } from './house';
import type { MeshBuilder, Paint, Shade, Vec3 } from './mesh';
import { profile, pull } from './moulding';

/** Doors clear 14 mm: nothing in their way is higher than this. */
const HIGH = 0.0085;

/** A board in every opening one walks through, right through the wall, with sloping edges, and hollowed by feet in the middle. */
export function buildThreshold(mesh: MeshBuilder, { span: [from, to], wall, along }: Gap): void {
  const middle = (wall[0] + wall[1]) / 2;
  const half = (wall[1] - wall[0]) / 2 + 0.018;
  const wide = to - from;
  const steps = Math.max(8, Math.round(wide / 0.14));
  const across: Vec3 = along === 0 ? [0, 0, 1] : [1, 0, 0];
  const oak: Paint = { material: 'wood_boards', ink: 'oak', second: 'oat', isWorn: true };
  const line = [[-half, 0.0004], [-half + 0.014, HIGH], [-half * 0.4, HIGH], [half * 0.4, HIGH], [half - 0.014, HIGH], [half, 0.0004]] as const;
  // People keep to the middle, or a little left of it.
  const trodden = (a: number) => Math.max(0, 1 - ((a - 0.46 * wide) / (Math.min(wide, 1.5) * 0.36)) ** 2);
  const rows = Array.from({ length: steps + 1 }, (_, i) => {
    const a = (wide * i) / steps;
    return line.map(([out, up], k) => {
      const deep = middle + out;
      const at: Vec3 = along === 0 ? [from + a, Math.max(0.0004, up - (k > 0 && k < 5 ? 0.0045 * trodden(a) : 0)), deep] : [deep, Math.max(0.0004, up - (k > 0 && k < 5 ? 0.0045 * trodden(a) : 0)), from + a];
      const lean = k === 0 ? -0.5 : k === 5 ? 0.5 : 0;
      const normal: Vec3 = [across[0] * lean, Math.sqrt(1 - lean * lean), across[2] * lean];
      const near = Math.min(a, wide - a);
      return mesh.vertex(at, normal, 0.62 + 0.38 * Math.min(1, near / 0.2), [a, out], oak, 0.05 + 0.4 * trodden(a));
    });
  });
  for (let i = 1; i < rows.length; i++) {
    const [a, b] = [rows[i - 1], rows[i]] as [number[], number[]];
    for (let k = 1; k < line.length; k++) {
      const [p, q, r, s] = [a[k - 1], a[k], b[k], b[k - 1]] as [number, number, number, number];
      if (along === 0) mesh.quad(p, q, r, s);
      else mesh.quad(p, s, r, q);
    }
  }
}

const COIR: Paint = { material: 'straw', ink: 'oak', second: 'clay', mix: 0.35 };
const EDGE: Paint = { material: 'rubber', ink: 'soot' };
const DARK: Paint = { material: 'straw', ink: 'ink' };

/** Coir, with an answer to the sign that says "Mind your head". One reads it as one comes in. */
export function buildMat(mesh: MeshBuilder, alphabet: Alphabet | null | undefined, gap: Gap, shade: Shade): void {
  const { span: [from, to], wall } = gap;
  const { axis, sign } = outwards(gap);
  const inner = sign === 1 ? wall[0] : wall[1];
  const [wide, deep] = [Math.min(0.98, to - from - 0.2), 0.56];
  const middle: Vec3 = axis === 2 ? [(from + to) / 2, 0, inner - sign * (0.07 + deep / 2)] : [inner - sign * (0.07 + deep / 2), 0, (from + to) / 2];
  // Whoever enters looks away from the street.
  const up: Vec3 = axis === 2 ? [0, 0, -sign] : [-sign, 0, 0];
  const line: Vec3 = axis === 2 ? [sign, 0, 0] : [0, 0, -sign];
  const at = (a: number, b: number, y: number): Vec3 => [middle[0] + line[0] * a + up[0] * b, y, middle[2] + line[2] * a + up[2] * b];
  const point = (a: number, b: number, y: number, how: Paint, open = 1) => {
    const place = at(a, b, y);
    return mesh.vertex(place, [0, 1, 0], shade(...place) * open, [a, b], how);
  };
  const plate = (a: Span, b: Span, y: number, how: Paint) => mesh.quad(point(a[0], b[0], y, how), point(a[1], b[0], y, how), point(a[1], b[1], y, how), point(a[0], b[1], y, how));
  const [w, d] = [wide / 2, deep / 2];
  // A soft edge all the way round, bound with rubber.
  const lip = profile([[0, 0.0004], [-0.003, 0.005], [-0.008, HIGH - 0.0012]]);
  const sides: [Vec3, Vec3, Vec3, number][] = [
    [at(0, -d, 0), line, [-up[0], 0, -up[2]], w], [at(0, d, 0), line, up, w], [at(-w, 0, 0), up, [-line[0], 0, -line[2]], d], [at(w, 0, 0), up, line, d],
  ];
  for (const [start, along, out, half] of sides) pull(mesh, lip, { course: { at: start, along, out, up: [0, 1, 0] }, cuts: [(o) => -half - o, (o) => half + o], paint: EDGE, shade });
  plate([-w + 0.007, w - 0.007], [-d + 0.007, d - 0.007], HIGH - 0.0012, EDGE);
  // Strips of coir: brushed one way and the other, as it is woven.
  const count = 14;
  for (let i = 0; i < count; i++) {
    const long = (2 * w - 0.044) / count;
    const start = -w + 0.022 + i * long;
    plate([start, start + long], [-d + 0.022, d - 0.022], HIGH - 0.0004, i % 2 ? { ...COIR, mix: 0.2 } : COIR);
  }
  if (!alphabet) return;
  const words = (b: number): Surface => ({ at: at(0, b, HIGH - 0.0004), along: line, up });
  write(mesh, alphabet, words(-0.045), { text: 'AND YOUR FEET', face: 'caprasimo', height: 0.092, track: 0.05, most: wide - 0.16, paint: DARK, lift: 0.0006, shade });
}
