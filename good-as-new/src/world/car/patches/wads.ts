/**
 * Whatever is stuffed into a hole or a gap. What went in nobody sees; what sticks out everybody does: corners
 * of cardboard, a loop of tights, the end of a wire. Every push takes it further in, and whoever tucks in
 * the rest leaves something that could almost have been meant.
 */
import { Vector3 } from 'three';
import type { MaterialId } from '../../../sim/index.ts';
import { chance, clamp, mix, smooth, wander } from '../sums.ts';
import { dirtOf, lookNow, slackOf, wetOf } from './age.ts';
import type { Lies } from './bands.ts';
import type { Clay, Look, Worn } from './clay.ts';
import { sweep } from './cords.ts';
import type { Handwork } from './handwork.ts';

interface Wad {
  /** Tongues that stick out of it, and how long and how wide each is, in metres. */
  readonly tongues: number;
  readonly long: number;
  readonly wide: number;
  /** 0 hangs, 1 stands. */
  readonly stiff: number;
  readonly crumpled: number;
  /** It comes out as loops, not as corners. */
  readonly loops?: number;
}

const WADS: Readonly<Record<MaterialId, Wad>> = {
  card: { tongues: 5, long: 0.016, wide: 0.017, stiff: 1, crumpled: 0.25 },
  foil: { tongues: 6, long: 0.012, wide: 0.014, stiff: 0.8, crumpled: 1 },
  tights: { tongues: 2, long: 0.036, wide: 0.012, stiff: 0, crumpled: 0.7, loops: 0.0044 },
  tube: { tongues: 3, long: 0.02, wide: 0.02, stiff: 0.6, crumpled: 0.5 },
  tape: { tongues: 5, long: 0.012, wide: 0.012, stiff: 0.3, crumpled: 0.9 },
  rope: { tongues: 2, long: 0.03, wide: 0.007, stiff: 0.2, crumpled: 0.6, loops: 0.0032 },
  wire: { tongues: 2, long: 0.022, wide: 0.002, stiff: 1, crumpled: 0.4, loops: 0.00095 },
  tie: { tongues: 1, long: 0.045, wide: 0.005, stiff: 0.9, crumpled: 0, loops: 0.0021 },
};

const TAU = Math.PI * 2;
const [at, out, p, q] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];

/** How far it went in, 0 to 1, and how well what stuck out was tucked away from each of the sides. */
export function stuffed({ marks }: Handwork): { readonly deep: number; tucked(angle: number): number } {
  let deep = 0;
  const tucks: [number, number][] = [];
  for (let i = 0; i < marks.length; i += 3) {
    if (marks[i + 2]! > 50) tucks.push([(marks[i]! / 360) * TAU, marks[i + 1]! / 100]);
    else deep = Math.max(deep, marks[i + 1]! / 100);
  }
  return {
    deep,
    tucked: (angle) => tucks.reduce((most, [side, much]) => Math.max(most, much * smooth(1.05, 0.35, Math.abs(Math.atan2(Math.sin(angle - side), Math.cos(angle - side))))), 0),
  };
}

export function stuff(clay: Clay, work: Handwork, lies: Lies): void {
  const { bed, age } = lies;
  const wad = WADS[work.stuff] ?? WADS['card']!;
  const { deep, tucked } = stuffed(work);
  const name = `${work.stuff} ${work.from} ${work.marks.length}`;
  const worn: Worn = { dirt: dirtOf(age, 0.5), wet: wetOf(age) };
  const slack = slackOf(age);
  const gone = age.gone?.t ?? 0;
  const why = age.gone?.why;
  const look = (n: number): Look => lookNow(work.stuff, age, chance(name, n));
  if (bed.outline !== null) return between(clay, work, lies, { deep, tucked, worn, look, name });
  const hole = clamp(bed.radius * 0.42, 0.006, 0.016);
  const scale = bed.round ? bed.radius : 1;

  // ---- What one sees of the wad itself. The further in, the flatter.
  const [rings, sides] = [5, 14];
  const pushed = mix(0.012, -0.0015, deep) + slack * 0.004 + (why === 'pressure' ? 0.02 * gone : 0);
  const swells = 1 + 0.25 * age.old * (age.by.water + age.by.oil);
  const rows: number[][] = [];
  if (!(why === 'pressure' && gone > 0.7)) {
    for (let r = 0; r <= rings; r++) {
      const far = r / rings;
      rows.push(Array.from({ length: r === 0 ? 1 : sides }, (_, k) => {
        const angle = (k / sides) * TAU;
        const crease = wander(Math.cos(angle) * far * 2.6 + chance(name) * 7, Math.sin(angle) * far * 2.6, 2);
        const size = hole * swells * (1.12 + 0.5 * (1 - deep) * crease) * far;
        const h = (1 - far ** 2.4) * (pushed + 0.004) + wad.crumpled * 0.0065 * (Math.abs(crease - 0.5) * 2 - 0.3) * (1 - far ** 6) - (far === 1 ? 0.002 : 0) + 0.0006;
        bed.on(size * Math.cos(angle), (size * Math.sin(angle)) / scale, h, at, out);
        return clay.point(at, out, size * Math.cos(angle), size * Math.sin(angle), look(Math.floor(k / 3) + r * 5), { ...worn, open: mix(0.6, 1, smooth(0, 0.005, h)) });
      }));
    }
    for (let k = 0; k < sides; k++) clay.face(rows[0]![0]!, rows[1]![k]!, rows[1]![(k + 1) % sides]!);
    for (let r = 1; r < rings; r++) for (let k = 0; k < sides; k++) clay.quad(rows[r]![k]!, rows[r]![(k + 1) % sides]!, rows[r + 1]![(k + 1) % sides]!, rows[r + 1]![k]!);
  }

  // ---- And what stuck out
  for (let i = 0; i < wad.tongues; i++) {
    const angle = (i / wad.tongues) * TAU + 1.1 * (chance(name, i) - 0.5) + chance(name, 90) * TAU;
    const free = clamp(1 - 0.9 * tucked(angle) + 0.35 * slack);
    const long = wad.long * mix(1.5, 0.75, deep) * (0.6 + 0.8 * chance(name, i + 10)) * free;
    if (long < 0.0025 || (gone > 0.5 && why === 'pressure' && i % 2 === 0 && wad.tongues > 1)) continue;
    const start = hole * 0.75;
    bed.on(start * Math.cos(angle), (start * Math.sin(angle)) / scale, pushed * 0.5 + 0.0012, p, out);
    const off = out.clone();
    bed.on((start + 0.004) * Math.cos(angle), ((start + 0.004) * Math.sin(angle)) / scale, pushed * 0.5 + 0.0012, q, out);
    const outwards = q.clone().sub(p).normalize();
    const across = off.clone().cross(outwards).normalize();
    const way = outwards.clone().multiplyScalar(0.8).addScaledVector(off, mix(1.1, 0.35, deep) + 0.5 * chance(name, i + 30)).normalize();
    if (wad.loops !== undefined) loop(clay, p.clone(), { way, across, down: bed.down, long, wide: wad.wide, stiff: wad.stiff }, wad.loops, look(i), worn, name + i);
    else tongue(clay, p.clone(), { way, across, down: bed.down, long, wide: wad.wide * (0.6 + 0.7 * chance(name, i + 50)), stiff: wad.stiff * (1 - 0.7 * age.old * (age.by.water + age.by.oil)) }, wad.crumpled, look(i + 40), worn, name + i);
  }
}

interface Out {
  readonly way: Vector3;
  readonly across: Vector3;
  readonly down: Vector3;
  readonly long: number;
  readonly wide: number;
  readonly stiff: number;
}

/** A corner of something flat. Both sides of it can be seen, and its edge. */
function tongue(clay: Clay, from: Vector3, { way, across, down, long, wide, stiff }: Out, crumpled: number, look: Look, worn: Worn, name: string): void {
  const [here, ahead] = [from.clone(), way.clone()];
  const steps = crumpled > 0.4 ? 4 : 3;
  const slant = (chance(name, 1) - 0.5) * 0.9;
  let last: number[][] | null = null;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const off = ahead.clone().cross(across).normalize();
    const width = wide * mix(1, 0.75, t);
    const rows = [1, -1].map((face) => [-1, -0.35, 0.35, 1].map((x, k) => {
      const bend = crumpled * 0.004 * (wander(t * 3 + k, chance(name, 2) * 9, 1) - 0.5) * 2;
      at.copy(here).addScaledVector(across, (x * width) / 2).addScaledVector(ahead, slant * x * width * 0.5 * t).addScaledVector(off, bend + face * 0.0007);
      out.copy(off).multiplyScalar(face);
      return clay.point(at, out, t * long, (x * width) / 2, look, { ...worn, open: mix(0.6, 1, t) });
    }));
    if (last !== null) rows.forEach((row, f) => { for (let k = 0; k + 1 < row.length; k++) clay.quad(last![f]![k]!, last![f]![k + 1]!, row[k + 1]!, row[k]!); });
    if (last !== null) for (const k of [0, 3]) clay.quad(last[0]![k]!, last[1]![k]!, rows[1]![k]!, rows[0]![k]!);
    if (i === steps) for (let k = 0; k < 3; k++) clay.quad(rows[0]![k]!, rows[0]![k + 1]!, rows[1]![k + 1]!, rows[1]![k]!);
    last = rows;
    here.addScaledVector(ahead, long / steps);
    ahead.addScaledVector(down, (1 - stiff) * 0.5).normalize();
  }
}

/** Something long that comes out, thinks better of it and goes in again, or doesn't. */
function loop(clay: Clay, from: Vector3, { way, across, down, long, wide, stiff }: Out, radius: number, look: Look, worn: Worn, name: string): void {
  const points: Vector3[] = [];
  const back = chance(name, 3) < 0.55;
  for (let i = 0; i <= 9; i++) {
    const t = i / 9;
    const lift = back ? Math.sin(t * Math.PI) : t;
    points.push(from.clone().addScaledVector(way, long * lift).addScaledVector(across, wide * (back ? 2.2 * t - 1.1 : 1.6 * Math.sin(t * 3))).addScaledVector(down, long * (1 - stiff) * 0.7 * lift * lift));
  }
  sweep(clay, { points, radius: (t) => radius * (0.9 + 0.2 * wander(t * 8, chance(name) * 5, 1)), sides: 5, look: () => look, worn });
}

interface Between {
  readonly deep: number;
  tucked(angle: number): number;
  readonly worn: Worn;
  look(n: number): Look;
  readonly name: string;
}

/** A gasket that was a cereal box: all round between two parts, further out here and further in there. */
function between(clay: Clay, work: Handwork, { bed, age }: Lies, { deep, tucked, worn, look, name }: Between): void {
  const [a, b, square] = bed.outline!;
  const slack = slackOf(age);
  const gone = age.gone?.t ?? 0;
  const count = 40;
  const thick = work.stuff === 'card' ? 0.0024 : 0.0016;
  const rows: (number[] | null)[] = [];
  // Cut with a knife, by eye: it is a rectangle, and no one could say of what.
  const skew = 0.05 * (1 - deep) * (chance(name, 2) - 0.5);
  const middle = new Vector3();
  const [x, z, up] = [new Vector3(), new Vector3(), new Vector3()];
  bed.on(0, 0, 0, middle, up);
  bed.on(0.01, 0, 0, x, out);
  bed.on(0, 0.01, 0, z, out);
  x.sub(middle);
  x.addScaledVector(up, -x.dot(up)).normalize();
  z.sub(middle);
  z.addScaledVector(up, -z.dot(up)).addScaledVector(x, -z.dot(x)).normalize();
  for (let i = 0; i <= count; i++) {
    const angle = ((i % count) / count) * TAU;
    const [c, s] = [Math.cos(angle + skew), Math.sin(angle + skew)];
    const reach = (Math.abs(c / a) ** square + Math.abs(s / b) ** square) ** (-1 / square);
    const free = clamp(1 - 0.85 * tucked(angle) + 0.4 * slack);
    // Where nobody tucked it in it sticks out, and there it gets soft and dark first.
    const sticks = (0.0015 + free * mix(0.017, 0.004, deep) * (0.35 + wander(c * 2.2 + 5, s * 2.2, chance(name) * 9))) * (1 + 0.3 * age.old * (age.by.oil + age.by.water));
    const eaten = gone > 0 && wander(c * 3, s * 3, 7 + chance(name)) < 0.62 * gone && i % 9 > 1;
    if (eaten) { rows.push(null); continue; }
    const droops = sticks * 0.9 * (0.15 * free + age.old * (age.by.water + 0.6 * age.by.oil));
    const points = [[-0.004, 0.5, 0.6], [sticks, 0.5, 1], [sticks, -0.5, 0.9], [-0.004, -0.5, 0.4]] as const;
    rows.push(points.map(([far, side, open], k) => {
      at.copy(middle).addScaledVector(x, c * (reach + far)).addScaledVector(z, s * (reach + far)).addScaledVector(up, side * thick).addScaledVector(bed.down, far > 0 ? droops : 0);
      out.copy(up).multiplyScalar(side * 2).addScaledVector(x, k === 1 || k === 2 ? 0.8 * c : 0).addScaledVector(z, k === 1 || k === 2 ? 0.8 * s : 0);
      return clay.point(at, out, angle * reach, far, k === 2 && work.stuff === 'card' ? ['cardboard', 'walnut'] : look(Math.floor(i / 3)), { ...worn, open });
    }));
  }
  for (let i = 0; i < count; i++) {
    const [one, two] = [rows[i], rows[i + 1]];
    if (one === null || two === null || one === undefined || two === undefined) continue;
    for (let k = 0; k < 3; k++) clay.quad(one[k]!, one[k + 1]!, two[k + 1]!, two[k]!);
  }
}
