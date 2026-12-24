/** Shops that nobody has: next door it was done in a hurry with what lay about, at the corner by a firm that sends a bill. */
import { write, type Surface } from '../writing/onsurface';
import type { Alphabet } from '../writing/alphabet';
import type { Gap } from './house';
import type { MeshBuilder, Paint, Vec3 } from './mesh';
import { profile, pull, type Course } from './moulding';
import { buildHead as buildNail } from './plates';
import { FRONT_OF_SHOP } from './shopfront';

const [RIGHT, STREET, UP]: Vec3[] = [[1, 0, 0], [0, 0, 1], [0, 1, 0]] as Vec3[];
const IRON: Paint = { material: 'iron_old' };
/** In front of the frame of the window. */
const OUT = FRONT_OF_SHOP + 0.053;

export function boardUp(solid: MeshBuilder, gap: Gap, alphabet: Alphabet | null): void {
  if (gap.opening.id.startsWith('corner')) sheets(solid, gap, alphabet);
  else planks(solid, gap);
}

/** Planks of three widths, one of them short, one that has let go at one end. A year of salt has taken their colour. */
function planks(solid: MeshBuilder, { span: [from, to], opening: { sill, top } }: Gap): void {
  const wide = [0.09, 0.066, 0.078, 0.09, 0.07, 0.084, 0.066, 0.09];
  const free = top - sill - 2 * wide.reduce((sum, half) => sum + half, 0);
  let y = sill + 0.01;
  for (const [i, half] of wide.entries()) {
    y += half;
    const hangs = i === 5;
    const tilt = hangs ? -0.085 : (((i * 37 + 11) % 17) / 17 - 0.5) * 0.045;
    const line: Vec3 = [Math.cos(tilt), Math.sin(tilt), 0];
    const course: Course = { at: [(from + to) / 2 + ((i % 3) - 1) * 0.04 - (i === 2 ? 0.5 : 0), y - (hangs ? 0.05 : 0), OUT + (hangs ? 0.026 : 0) + (i % 2) * 0.001], along: line, out: STREET as Vec3, up: [-line[1], line[0], 0] };
    const long = (to - from) / 2 + 0.05 + ((i * 5) % 3) * 0.03 - (i === 2 ? 0.45 : 0);
    const edge = half - 0.004;
    const board = profile([[0, -half], [0.02, -half], [0.024, -edge], [0.024, edge], [0.02, half], [0, half]]);
    const ink = (['sand', 'oat', 'sand', 'clay', 'oat', 'sand', 'oat', 'sand'] as const)[i] ?? 'sand';
    pull(solid, board, { course, cuts: [-long, long], paint: { material: 'wood_pine', ink, second: 'steel', mix: 0.34 + 0.14 * Math.sin(i * 2.7) }, capped: true });
    for (const side of hangs ? [-1] : [-1, 1]) for (const by of [-half * 0.5, half * 0.45]) buildNail(solid, course, [side * (long - 0.05), by], 0.006, 0.0252, IRON);
    y += half + free / (wide.length + 0.5);
  }
}

/** Three sheets of plywood with screws in a row, and what the firm out on the ring road thought of that. */
function sheets(solid: MeshBuilder, { span: [from, to], opening: { sill, top } }: Gap, alphabet: Alphabet | null): void {
  const count = 3;
  const wide = (to - from + 0.12) / count;
  for (let i = 0; i < count; i++) {
    const x = from - 0.06 + wide * i;
    solid.bar({ x: [x + 0.004, x + wide - 0.004], y: [sill - 0.02 + (i === 1 ? 0.012 : 0), top + 0.03 + (i === 1 ? 0.012 : 0)], z: [OUT, OUT + 0.018], paint: { material: 'plywood', ink: 'pine', second: 'steel', mix: 0.22 + 0.1 * i }, bevel: 0.002 });
    const at: Course = { at: [x + wide / 2, (sill + top) / 2, OUT], along: RIGHT as Vec3, out: STREET as Vec3, up: UP as Vec3 };
    for (const side of [-1, 1]) for (let k = 0; k < 5; k++) buildNail(solid, at, [side * (wide / 2 - 0.05), ((top - sill) / 2 - 0.06) * (k / 2 - 1)], 0.008, 0.0186, IRON);
  }
  // Two of the same, because the first came off at a corner.
  poster(solid, [from + wide * 0.98, (sill + top) / 2 + 0.06], 0.012, alphabet, true);
  poster(solid, [from + wide * 1.98, (sill + top) / 2 + 0.02], -0.02, alphabet, false);
}

/** Captain Bulk: a porthole with rivets and a smile. One of them has been given a moustache. */
function poster(solid: MeshBuilder, [x, y]: readonly [number, number], turn: number, alphabet: Alphabet | null, isFinished: boolean): void {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const [halfWide, halfHigh] = [0.44, 0.66];
  let layer = 0;
  const base = OUT + 0.0195;
  const place = (a: number, b: number, lift: number): Vec3 => [x + a * cos - b * sin, y + a * sin + b * cos, base + lift];
  const shape = (points: readonly (readonly [number, number])[], paint: Paint) => {
    layer += 0.0007;
    const ids = points.map(([a, b]) => solid.vertex(place(a, b, layer), STREET as Vec3, 1, [a, b], paint));
    for (let i = 2; i < ids.length; i++) solid.triangle(ids[0] as number, ids[i - 1] as number, ids[i] as number);
  };
  const disc = (a: number, b: number, radius: number, paint: Paint, sides = 28) => shape(Array.from({ length: sides }, (_, i) => [a + radius * Math.cos((i / sides) * 2 * Math.PI), b + radius * Math.sin((i / sides) * 2 * Math.PI)] as const), paint);
  const paper = (ink: Paint['ink'], mix = 0): Paint => ({ material: 'paper', ink, second: 'milk', mix });
  // Paste has bleached it a little, and the lower corner of one is gone.
  const torn: (readonly [number, number])[] = isFinished ? [[halfWide, -halfHigh]] : [[halfWide - 0.2, -halfHigh], [halfWide - 0.13, -halfHigh + 0.09], [halfWide - 0.05, -halfHigh + 0.1], [halfWide, -halfHigh + 0.2]];
  shape([[-halfWide, -halfHigh], ...torn, [halfWide, halfHigh], [-halfWide, halfHigh]], paper('mustard', 0.22));
  const eye = 0.17;
  disc(0, eye, 0.33, paper('steel', 0.1));
  disc(0, eye, 0.25, paper('navy', 0.12));
  disc(0, eye, 0.225, paper('ice'));
  layer += 0.0007;
  for (let i = 0; i < 10; i++) {
    layer -= 0.0007;
    const angle = (i / 10) * 2 * Math.PI + 0.31;
    disc(0.29 * Math.cos(angle), eye + 0.29 * Math.sin(angle), 0.02, paper('navy', 0.12), 8);
  }
  for (const side of [-1, 1]) {
    disc(side * 0.08, eye + 0.055, 0.026, paper('navy'), 10);
    layer -= 0.0007;
  }
  layer += 0.0007;
  const smile = (low: number) => Array.from({ length: 9 }, (_, i) => [0.13 * Math.cos(Math.PI + (i / 8) * Math.PI), eye - 0.035 + low * Math.sin(Math.PI + (i / 8) * Math.PI)] as const);
  shape(smile(0.1), paper('navy'));
  shape(smile(0.045).map(([a, b]) => [a * 0.92, b - 0.002] as const), paper('milk'));
  if (isFinished) {
    const soot: Paint = { material: 'slate', ink: 'soot' };
    for (const side of [1, -1]) {
      const half: (readonly [number, number])[] = [[0, eye - 0.004], [0.06, eye + 0.022], [0.13, eye + 0.002], [0.2, eye + 0.062], [0.178, eye - 0.022], [0.1, eye - 0.048], [0.02, eye - 0.034]];
      shape(side === 1 ? half.toReversed() : half.map(([a, b]) => [-a, b] as const), soot);
    }
  }
  if (!alphabet) return;
  const surface = (b: number): Surface => ({ at: place(0, b, 0), along: [cos, sin, 0], up: [-sin, cos, 0] });
  write(solid, alphabet, surface(-0.34), { text: 'BULKHEAD', face: 'grotesk', height: 0.12, most: 0.78, track: 0.02, paint: paper('navy'), lift: 0.0025 });
  write(solid, alphabet, surface(-0.45), { text: 'EVERYTHING. CHEAPER. BYE.', face: 'grotesk', height: 0.05, most: 0.74, track: 0.04, paint: paper('navy'), lift: 0.0025 });
}
