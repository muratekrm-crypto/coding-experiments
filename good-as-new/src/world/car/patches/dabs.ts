/**
 * Whatever a thumb has smeared on: soap, gum, putty, molasses, an egg that somebody meant well with. It is as thick
 * as there are dabs on dabs. In the heat it runs, always the way things fall, and in the wet some of it foams.
 */
import { Vector3 } from 'three';
import type { MaterialId } from '../../../sim/index.ts';
import { chance, clamp, mix, smooth, wander } from '../sums.ts';
import { dirtOf, lookNow, slackOf, wetOf } from './age.ts';
import type { Lies } from './bands.ts';
import { BANDS } from './bands.ts';
import type { Clay, Look } from './clay.ts';
import { FINE } from './handwork.ts';
import type { Handwork } from './handwork.ts';
import { Relief } from './relief.ts';

export interface Dab {
  /** Metres from its middle to its edge, and how thick a good one is. */
  readonly wide: number;
  readonly thick: number;
  /** Metres it runs by the time it is old, and how unevenly it lies. */
  readonly runs: number;
  readonly rough: number;
  /** 0 to 1: how much dirt stays on it. */
  readonly sticky: number;
}

export const DABS: Readonly<Record<MaterialId, Dab>> = {
  gum: { wide: 0.0085, thick: 0.0042, runs: 0.014, rough: 0.3, sticky: 1 },
  soap: { wide: 0.0078, thick: 0.0024, runs: 0.006, rough: 0.55, sticky: 0.2 },
  putty: { wide: 0.0105, thick: 0.0052, runs: 0.002, rough: 0.4, sticky: 0.3 },
  honey: { wide: 0.0115, thick: 0.0027, runs: 0.03, rough: 0.05, sticky: 0.9 },
  egg: { wide: 0.0165, thick: 0.0017, runs: 0.02, rough: 0.12, sticky: 0.3 },
};

const [at, out, p, q] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
/** Metres below which there is nothing. */
const LEAST = 0.00025;
const TAU = Math.PI * 2;
/** Faces that a smear may have. */
const FACES = 1500;

interface Place {
  readonly u: number;
  readonly v: number;
  readonly much: number;
}

/** Places of a smear in metres and radians, a stroke after the other. */
export function strokesOf({ marks }: Handwork, round: boolean): Place[][] {
  const strokes: Place[][] = [[]];
  for (let i = 0; i < marks.length; i += 3) {
    const [u, v, much] = [marks[i]! * FINE, round ? (marks[i + 1]! / 360) * TAU : marks[i + 1]! * FINE, marks[i + 2]! / 100];
    if (much <= 0) strokes.push([]);
    else strokes.at(-1)!.push({ u, v, much });
  }
  return strokes.filter(({ length }) => length > 0);
}

/** The slope of what it lies on: which way along and across things run off it. */
function runsOff({ bed }: Lies, u: number, v: number): readonly [number, number, number] {
  const step = bed.round ? 0.12 : 0.003;
  bed.on(u + 0.004, v, 0, p, out);
  bed.on(u - 0.004, v, 0, q, out);
  const along = p.sub(q).normalize().dot(bed.down);
  bed.on(u, v + step, 0, p, out);
  bed.on(u, v - step, 0, q, out);
  const across = p.sub(q).normalize().dot(bed.down);
  bed.on(u, v, 0, p, out);
  return [along, across, Math.max(0, out.dot(bed.down))];
}

export function smear(clay: Clay, work: Handwork, lies: Lies): void {
  if (BANDS[work.stuff] !== undefined) return strips(clay, work, lies);
  const { bed, age, hurt } = lies;
  const dab = DABS[work.stuff] ?? DABS['putty']!;
  const name = `${work.stuff} ${work.from} ${work.marks.length}`;
  const strokes = strokesOf(work, bed.round);
  const places = strokes.flat();
  if (places.length === 0) return;
  const slack = slackOf(age);
  const heat = age.by.heat * age.old + (age.gone?.why === 'heat' ? age.gone.t : 0);
  const runs = dab.runs * clamp(slack * 0.6 + 1.2 * heat + (work.stuff === 'honey' || work.stuff === 'egg' ? 0.3 : 0), 0, 2);
  const [low, high] = [Math.min(...places.map(({ u }) => u)), Math.max(...places.map(({ u }) => u))];
  const room = dab.wide * 1.5 + (bed.round ? 0.3 : 1) * runs;
  // What runs needs room as well, whichever way that is.
  const across = bed.round ? Math.min(TAU * bed.radius, TAU * bed.radius * 0.6 + runs) : Math.min(2 * bed.radius, 6 * dab.wide);
  const fine = Math.max(0.0017, Math.sqrt(((high - low + 2 * dab.wide + 0.6 * runs) * across * 2) / FACES));
  const relief = new Relief(bed, [Math.max(low - room, bed.round ? -Infinity : bed.low), Math.min(high + room, bed.round ? Infinity : bed.high)], fine);
  const scale = bed.round ? bed.radius : 1;

  // How much has gone over it there, and which way: once as it is, and twice round so that there and back are the same.
  const [over, ways] = [new Float64Array(relief.high.length), [new Float64Array(relief.high.length), new Float64Array(relief.high.length)] as const];
  // One thumb after the other: each leaves what it has, presses down what was there, and pushes it aside.
  for (const stroke of strokes) stroke.forEach(({ u, v, much }, i) => {
    const before = stroke[Math.max(0, i - 1)]!;
    const [du, dv] = [u - before.u, (v - before.v) * scale];
    const went = Math.hypot(du, dv);
    relief.each(u, v, dab.wide * 1.6, (dab.wide * 1.6) / scale, (cell, a, b) => {
      const [x, y] = [a, b * scale];
      const far = Math.hypot(x, y) / dab.wide;
      const edge = 1 + dab.rough * 0.55 * (wander((u + a) * 170, (v * scale + y) * 170, chance(name) * 9) - 0.5);
      const gives = much * smooth(1.32 * edge, 0.35, far);
      over[cell]! += gives;
      if (went > 1e-5) {
        ways[0][cell]! += (gives * (du * du - dv * dv)) / went ** 2;
        ways[1][cell]! += (gives * 2 * du * dv) / went ** 2;
      }
      const was = relief.high[cell]!;
      const most = dab.thick * 1.7;
      let now = was + gives * dab.thick * 0.55 * (1 - was / most);
      // The ball of the thumb itself goes into it, and a bank stands before it where it came to rest.
      if (went > 1e-5) now -= 0.24 * was * smooth(0.6, 0.1, far);
      const bank = went > 1e-5 ? clamp((x * du + y * dv) / (went * dab.wide)) : 0;
      if (i === stroke.length - 1) now += gives * dab.thick * 0.35 * bank;
      relief.high[cell] = clamp(now, 0, most);
    });
  });

  const near = widened(over, relief);
  // As thick as it is, and before that as it would be if it were smooth: its edge is found by that one.
  const [heights, smoothly] = [relief.high.slice(), relief.high.slice()];
  const gone = age.gone?.t ?? 0;
  const why = age.gone?.why;
  for (let j = 0; j < relief.wide; j++) for (let i = 0; i < relief.long; i++) {
    const cell = j * relief.long + i;
    const [u, v] = [relief.low + i * relief.du, relief.left + j * relief.dv];
    let h = relief.high[cell]!;
    if (runs > 0.0006) {
      const [along, side, below] = runsOff(lies, u, v);
      // It doesn't run in a sheet but in fingers.
      const finger = wander(u * 210 + (bed.round ? 0 : v * 60), chance(name) * 40, 2);
      const far = runs * (0.12 + 1.5 * finger ** 2.2);
      for (let k = 1; k <= 5; k++) {
        const s = (k / 5) * far;
        h = Math.max(h, relief.at(u - along * s, v - (side * s) / scale) * (1 - 0.13 * k + 0.05 * finger));
      }
      smoothly[cell] = h;
      if (h > LEAST) h += below ** 3 * Math.max(0, finger - 0.45) * 1.8 * runs;
    }
    if (h > LEAST) {
      h += dab.rough * dab.thick * 0.28 * smooth(LEAST, 0.4 * dab.thick, h) * (wander(u * 420, v * scale * 420, 1 + chance(name) * 7) - 0.35);
      h *= 1 - 0.35 * age.old * (work.stuff === 'soap' ? 1 + age.by.water : age.by.water);
      // Where a thumb has only been over it once there are lines, as a thumb draws them, and one sees what is under it.
      // The edge of something thick is no such place.
      const thin = smooth(1.9, 0.35, over[cell]!) * smooth(3.1, 1.5, near[cell]!);
      if (thin > 0 && runs < 0.004) {
        const way = Math.atan2(ways[1][cell]!, ways[0][cell]!) / 2;
        const [x, y] = [u, v * scale];
        const line = wander((y * Math.cos(way) - x * Math.sin(way)) * 260 + 30, (x * Math.cos(way) + y * Math.sin(way)) * 45, chance(name) * 17);
        h *= smooth(0.62 * thin - 0.08, 0.62 * thin + 0.1, line);
        smoothly[cell] = Math.min(smoothly[cell]!, h);
      }
    }
    if (gone > 0 && h > 0) h = ends(h, dab, { u, v, gone, why: why!, name, off: Math.hypot(u - hurt.u, Math.atan2(Math.sin(v - hurt.v), Math.cos(v - hurt.v)) * scale), stuff: work.stuff, scale });
    // Brittle stuff tears in lines, and one sees into them.
    if (work.stuff === 'putty' && age.old > 0.15) {
      const line = Math.abs(wander(u * 130 + 5, v * scale * 130, chance(name) * 11) - 0.5);
      if (line < 0.055 * age.old) h *= 0.35;
    }
    heights[cell] = Math.max(0, h);
  }
  skinOver(clay, work, relief, { heights, smoothly }, lies);
  if (work.stuff === 'putty' && age.old < 0.75) streaks(clay, strokes, lies, { relief, heights, name, mixed: (work.end ?? 40) / 100 });
  if (work.stuff === 'egg') yolk(clay, places[Math.floor(places.length * 0.4)]!, lies, relief);
  if (work.stuff === 'soap') foam(clay, name, relief, heights, lies);
}

/** The most there is of it within three cells of each. */
function widened(much: Float64Array, relief: Relief): Float64Array {
  const { long } = relief;
  const most = (from: Float64Array, of: (i: number, j: number, k: number) => number): Float64Array => from.map((_, cell) => {
    let best = 0;
    for (let k = -3; k <= 3; k++) best = Math.max(best, from[of(cell % long, Math.floor(cell / long), k)]!);
    return best;
  });
  return most(most(much, (i, j, k) => j * long + clamp(i + k, 0, long - 1)), (i, j, k) => relief.row(j + k) * long + i);
}

interface Ending {
  readonly u: number;
  readonly v: number;
  readonly gone: number;
  readonly why: string;
  readonly name: string;
  /** Metres to where it hurts. */
  readonly off: number;
  readonly stuff: MaterialId;
  readonly scale: number;
}

/** What is left of it there. */
function ends(h: number, { thick, wide }: Dab, { u, v, gone, why, name, off, stuff, scale }: Ending): number {
  const noise = wander(u * 190, v * scale * 190, chance(name) * 13);
  // Pushed out from within: a crater with a rim, and most of the rest is on the floor.
  if (why === 'pressure') return off < wide * 0.75 * gone * (0.7 + 0.6 * noise) ? 0 : h + gone * thick * 0.9 * smooth(wide * 1.7, wide * 0.7, off);
  // Run away: a film stays.
  if (why === 'heat' && stuff !== 'putty') return h * mix(1, 0.4 + 0.5 * noise, gone);
  if (why === 'water' || why === 'petrol') return noise < 0.56 * gone ? 0 : h * (1 - 0.5 * gone);
  // Crumbled: islands.
  return noise < 0.62 * gone ? 0 : h;
}

const ROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const;

function skinOver(clay: Clay, work: Handwork, relief: Relief, { heights, smoothly }: { readonly heights: Float64Array; readonly smoothly: Float64Array }, { bed, age, under = null }: Lies): void {
  const name = `${work.stuff} ${work.from}`;
  const dab = DABS[work.stuff] ?? DABS['putty']!;
  const [dirt, wet] = [dirtOf(age, dab.sticky), wetOf(age)];
  const scale = bed.round ? bed.radius : 1;
  const points = new Int32Array(heights.length).fill(-1);
  const glossy = work.stuff === 'honey' || work.stuff === 'egg';
  const point = (i: number, j: number): number => {
    const cell = relief.row(j) * relief.long + i;
    if (points[cell]! >= 0) return points[cell]!;
    const h = heights[cell]!;
    let [u, v] = [relief.low + i * relief.du, relief.left + j * relief.dv];
    if (h <= LEAST) {
      // Its edge runs between the places, not along them.
      let [x, y, n] = [0, 0, 0];
      for (const [a, b] of ROUND) {
        const next = relief.row(j + b) * relief.long + i + a;
        if (i + a < 0 || i + a >= relief.long || !((heights[next] ?? 0) > LEAST)) continue;
        const [here, there] = [smoothly[cell]!, smoothly[next]!];
        const far = here < LEAST && there > LEAST ? (LEAST - here) / (there - here) : 0.62;
        [x, y, n] = [x + a * far, y + b * far, n + 1];
      }
      if (n > 0) [u, v] = [u + (x * relief.du) / n, v + (y * relief.dv) / n];
    }
    const grain = wander(u * 240, v * scale * 240, chance(name) * 3);
    let look: Look = lookNow(work.stuff, age, clamp(0.25 + 0.5 * grain + 0.25 * smooth(0, dab.thick, h)));
    if (work.stuff === 'egg' && h < dab.thick * 0.3 && age.by.heat * age.old > 0.05) look = ['porcelain', 'brown', 100];
    bed.on(u, v, h > LEAST ? h + (under?.at(u, v) ?? 0) : -0.00005, at, out);
    return points[cell] = clay.point(at, out, u, v * scale, look, { open: mix(0.55, 1, smooth(0, dab.thick * 0.6, h)), dirt: dirt * (0.4 + grain) * smooth(dab.thick * 1.3, 0, h), wet: glossy ? 0.35 : wet });
  };
  const rows = bed.round ? relief.wide : relief.wide - 1;
  for (let j = 0; j < rows; j++) for (let i = 0; i + 1 < relief.long; i++) {
    const four = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const;
    if (!four.some(([a, b]) => heights[relief.row(b) * relief.long + a]! > LEAST)) continue;
    const [a, b, c, d] = four.map(([x, y]) => point(x, y)) as [number, number, number, number];
    clay.quad(a, b, c, d);
  }
}

/** Two colours of putty want to be kneaded longer than anybody has patience: the second is drawn out into lines, the way the thumb went. */
function streaks(clay: Clay, strokes: readonly Place[][], { bed, age }: Lies, { relief, heights, name, mixed }: { readonly relief: Relief; readonly heights: Float64Array; readonly name: string; readonly mixed: number }): void {
  const scale = bed.round ? bed.radius : 1;
  const places = strokes.flat();
  const highAt = (u: number, v: number): number => {
    const [i, j] = [Math.round((u - relief.low) / relief.du), Math.round((v - relief.left) / relief.dv)];
    return i < 0 || i >= relief.long ? 0 : heights[relief.row(j) * relief.long + i]!;
  };
  const count = Math.round(mix(9, 3, mixed));
  for (let n = 0; n < count; n++) {
    const middle = places[Math.floor(chance(name, n) * places.length)]!;
    const turn = 0.5 * (chance(name, n + 20) - 0.5) + (n % 3 === 0 ? 0.5 : 0);
    const [long, wide] = [mix(0.006, 0.016, chance(name, n + 40)), mix(0.0008, 0.0022, chance(name, n + 60)) * mix(1.2, 0.6, mixed)];
    const [off, bent] = [0.012 * (chance(name, n + 80) - 0.5), 0.008 * (chance(name, n + 100) - 0.5)];
    let last: number[] | null = null;
    for (let i = 0; i <= 7; i++) {
      const t = i / 7;
      const [x, y] = [(t - 0.5) * long, off + bent * (4 * (t - 0.5) ** 2 - 0.5)];
      const half = wide * Math.sin(Math.PI * mix(0.06, 0.94, t)) * (0.7 + 0.6 * wander(t * 5, n, 3));
      const row = [-1, 1].map((side) => {
        const [a, b] = [x, y + side * half];
        const [u, v] = [middle.u + a * Math.cos(turn) - b * Math.sin(turn), middle.v + (a * Math.sin(turn) + b * Math.cos(turn)) / scale];
        const h = highAt(u, v);
        if (h <= 2 * LEAST) return -1;
        bed.on(u, v, Math.max(h, relief.at(u, v)) + 0.00045, at, out);
        return clay.point(at, out, a, b, ['plaster', 'turquoise', 118], { dirt: 0.4 * age.old });
      });
      const whole = row.every((one) => one >= 0);
      if (whole && last !== null) clay.quad(last[0]!, last[1]!, row[1]!, row[0]!);
      last = whole ? row : null;
    }
  }
}

/** Half a ball that sits on the skin. */
function dome(clay: Clay, { u, v }: { u: number; v: number }, size: number, flat: number, look: Look, { bed }: Lies, high = 0, sides = 7, wet = 0): void {
  const rows: number[][] = [];
  const middle = new Vector3();
  const off = new Vector3();
  bed.on(u, v, high, middle, off);
  const a = Math.abs(off.x) < 0.8 ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1);
  a.addScaledVector(off, -a.dot(off)).normalize();
  const b = off.clone().cross(a);
  const rings = sides > 7 ? 4 : 2;
  for (let r = 0; r < rings; r++) {
    const lift = (r / rings) * (Math.PI / 2) - 0.15;
    rows.push(Array.from({ length: sides }, (_, k) => {
      const angle = (k / sides) * TAU;
      out.copy(a).multiplyScalar(Math.cos(angle) * Math.cos(lift)).addScaledVector(b, Math.sin(angle) * Math.cos(lift)).addScaledVector(off, Math.sin(lift));
      at.copy(middle).addScaledVector(out, size).addScaledVector(off, -size * (1 - flat) * Math.sin(lift));
      return clay.point(at, out, Math.cos(angle) * size, Math.sin(angle) * size, look, { wet });
    }));
  }
  at.copy(middle).addScaledVector(off, size * flat);
  const top = clay.point(at, off, 0, 0, look, { wet });
  rows.forEach((row, r) => row.forEach((one, k) => {
    const next = row[(k + 1) % sides]!;
    const above = rows[r + 1];
    if (above === undefined) clay.face(one, next, top);
    else clay.quad(one, next, above[(k + 1) % sides]!, above[k]!);
  }));
}

/** On the outside of a hose it is a fried egg, and there is no other word for it. */
function yolk(clay: Clay, broken: Place, lies: Lies, relief: Relief): void {
  const { age, bed } = lies;
  const name = `${broken.u} ${broken.v}`;
  const gone = age.gone?.t ?? 0;
  if (gone < 0.6) dome(clay, broken, 0.0105 * (1 - 0.25 * gone), mix(0.62, 0.34, age.old), age.old > 0.45 ? ['porcelain', 'mustard', 110] : ['lens', 'orange'], lies, relief.at(broken.u, broken.v) * 0.7, 10, 0.3);
  // And bits of its shell, because somebody was in a hurry.
  for (let i = 0; i < 4; i++) {
    const [u, v] = [broken.u + 0.02 * (chance(name, i) - 0.5), broken.v + (0.024 * (chance(name, i + 9) - 0.5)) / (bed.round ? bed.radius : 1)];
    const h = relief.at(u, v) + 0.0008;
    const three = [0, 1, 2].map((k) => {
      const angle = k * 2.1 + 6 * chance(name, i + 20);
      bed.on(u + 0.0032 * Math.cos(angle), v + (0.0032 * Math.sin(angle)) / (bed.round ? bed.radius : 1), h + 0.0016 * chance(name, i * 3 + k), at, out);
      return clay.point(at, out, 0.003 * Math.cos(angle), 0.003 * Math.sin(angle), ['porcelain', 'beige']);
    });
    clay.face(three[0]!, three[1]!, three[2]!);
  }
}

/** Soap that gets wet, which is most of what happens to it. */
function foam(clay: Clay, name: string, relief: Relief, heights: Float64Array, lies: Lies): void {
  const { age } = lies;
  const much = clamp(age.old * (0.25 + 1.2 * age.by.water) + (age.gone?.why === 'water' ? 0.5 * age.gone.t : 0));
  if (much < 0.05) return;
  const cells = [...heights.keys()].filter((cell) => heights[cell]! > LEAST);
  const count = Math.min(46, Math.round(much * 52));
  for (let k = 0; k < count && cells.length > 0; k++) {
    const cell = cells[Math.floor(chance(name, k) * cells.length)]!;
    const [i, j] = [cell % relief.long, Math.floor(cell / relief.long)];
    const place = { u: relief.low + (i + chance(name, k + 100) - 0.5) * relief.du, v: relief.left + (j + chance(name, k + 200) - 0.5) * relief.dv };
    dome(clay, place, mix(0.0011, 0.0042, chance(name, k + 300) ** 2) * (0.6 + 0.6 * much), 1, k % 3 === 0 ? ['porcelain', 'blue_pale', 170] : ['porcelain', 'white', 170], lies, heights[cell]! * 0.6, 6, 0.6);
  }
}

/** Tape over a hole is no turn but a strip, and most people take three. */
function strips(clay: Clay, work: Handwork, lies: Lies): void {
  const { bed, age, hurt } = lies;
  const band = BANDS[work.stuff]!;
  const name = `${work.stuff} ${work.from}`;
  const strokes = strokesOf(work, bed.round);
  const scale = bed.round ? bed.radius : 1;
  const all = strokes.flat();
  if (all.length === 0) return;
  const relief = new Relief(bed, [Math.min(...all.map(({ u }) => u)) - band.wide, Math.max(...all.map(({ u }) => u)) + band.wide], 0.002);
  const slack = slackOf(age);
  const burst = age.gone === null ? 0 : age.gone.t;
  const [dirt, wet] = [dirtOf(age, band.sticky), wetOf(age)];
  strokes.forEach((stroke, n) => {
    const pressed = stroke.reduce((sum, { much }) => sum + much, 0) / stroke.length;
    const [a, b] = [stroke[0]!, stroke.at(-1)!];
    const long = Math.max(0.012, Math.hypot(b.u - a.u, (b.v - a.v) * scale));
    const steps = clamp(Math.round(long / 0.004), 4, 22);
    const [du, dv] = [(b.u - a.u) / long, ((b.v - a.v) * scale) / long];
    let last: number[] | null = null;
    const raised: [number, number, number][] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const place = stroke[Math.round(t * (stroke.length - 1))]!;
      const free = (1 - pressed) * 0.5 + 0.8 * slack;
      const edge = smooth(0.24, 0, Math.min(t, 1 - t));
      const row = [-1, -0.5, 0, 0.5, 1].map((x, k) => {
        const [uu, vv] = [place.u - (dv * x * band.wide) / 2, place.v + (du * x * band.wide) / (2 * scale)];
        const off = Math.hypot(uu - hurt.u, (vv - hurt.v) * scale);
        let h = relief.at(uu, vv) + 0.0004 + band.thick + free * (0.0022 * wander(t * 7, x + n * 3, 4) ** 2 + edge * (0.003 + 0.011 * slack * chance(name, n * 2 + (t > 0.5 ? 1 : 0))));
        h += smooth(0.014, 0.002, off) * (0.0016 * age.by.pressure * age.old + 0.013 * burst);
        raised.push([uu, vv, h]);
        bed.on(uu, vv, h, at, out);
        return clay.point(at, out, t * long, (x * band.wide) / 2, lookNow(work.stuff, age, chance(name, n * 9 + i)), { dirt: dirt * (k === 0 || k === 4 ? 1.3 : 0.4), wet, open: 0.95 });
      });
      if (last !== null && !(burst > 0.5 && Math.hypot(place.u - hurt.u, (place.v - hurt.v) * scale) < 0.007)) for (let k = 0; k + 1 < row.length; k++) clay.quad(last[k]!, last[k + 1]!, row[k + 1]!, row[k]!);
      last = row;
    }
    for (const [u, v, h] of raised) relief.raise(u, v, 0.0025, 0.0025 / scale, h);
  });
}

/** What stays when somebody has pulled it off: a film of glue, crumbs of it, and the clean place where it was. */
export function stain(clay: Clay, work: Handwork, lies: Lies): void {
  const { bed } = lies;
  const scale = bed.round ? bed.radius : 1;
  const name = `rest ${work.stuff} ${work.from}`;
  const bands = BANDS[work.stuff];
  const spots: Place[] = work.way === 'smear' || work.way === 'tap'
    ? strokesOf({ ...work, marks: work.marks.map((one, i) => (i % 3 === 2 && work.way === 'tap' ? 60 : one)) }, bed.round).flat()
    : work.way === 'stuff' ? Array.from({ length: 7 }, (_, i) => ({ u: 0.007 * Math.cos(i * 2.4), v: (0.007 * Math.sin(i * 2.4)) / scale, much: 0.5 }))
      : Array.from({ length: work.marks.length / 2 }, (_, i) => ({ u: work.marks[i * 2]! * FINE, v: (work.from / 360) * TAU + (work.round * i * TAU) / 12, much: 0.6 }));
  if (spots.length === 0) return;
  const wide = work.way === 'tie' ? 0.0022 : bands === undefined ? (DABS[work.stuff]?.wide ?? 0.008) * 0.9 : bands.wide * 0.55;
  const [low, high] = [Math.min(...spots.map(({ u }) => u)) - wide * 1.4, Math.max(...spots.map(({ u }) => u)) + wide * 1.4];
  const relief = new Relief(bed, [low, high], Math.max(0.0021, Math.sqrt(((high - low) * TAU * (bed.round ? bed.radius : 0.01)) / 420)));
  for (const { u, v } of spots) relief.each(u, v, wide, wide / scale, (cell, a, b) => {
    const far = Math.hypot(a, b * scale) / wide;
    // It came off in pulls: most of it is gone, and what isn't lies in patches.
    const noise = wander((u + a) * 260, (v * scale + b * scale) * 260, chance(name) * 9);
    if (far < 1 && noise > 0.53) relief.high[cell] = Math.max(relief.high[cell]!, 0.0006 + 0.0012 * (noise - 0.53));
  });
  const look = STAINS[work.stuff] ?? (['bakelite', 'oil_old', 120] as const);
  const points = new Int32Array(relief.high.length).fill(-1);
  const point = (i: number, j: number): number => {
    const cell = relief.row(j) * relief.long + i;
    if (points[cell]! >= 0) return points[cell]!;
    const [u, v] = [relief.low + i * relief.du, relief.left + j * relief.dv];
    bed.on(u, v, relief.high[cell]! > 0 ? relief.high[cell]! : -0.0004, at, out);
    return points[cell] = clay.point(at, out, u, v * scale, look, { dirt: 0.5, open: 0.85 });
  };
  for (let j = 0; j < (bed.round ? relief.wide : relief.wide - 1); j++) for (let i = 0; i + 1 < relief.long; i++) {
    const four = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const;
    if (four.filter(([a, b]) => relief.high[relief.row(b) * relief.long + a]! > 0).length < 2) continue;
    const [a, b, c, d] = four.map(([x, y]) => point(x, y)) as [number, number, number, number];
    clay.quad(a, b, c, d);
  }
}

const STAINS: Readonly<Record<MaterialId, Look>> = {
  tape: ['bakelite', 'oil_old', 165], tube: ['rubber', 'black', 90], gum: ['bakelite', 'lip', 120], soap: ['plaster', 'chalk'], putty: ['plaster', 'grey_warm'], honey: ['lens', 'walnut'],
  egg: ['porcelain', 'paper_yellow', 100], card: ['cardboard', 'card'], rope: ['rope', 'beige'], tights: ['knit', 'brown'], wire: ['rust', 'rust_light'], tin: ['rust', 'rust'], foil: ['foil', 'grey_cool'], tie: ['rubber', 'black', 90],
};

/** Whether anything of it stays behind at all. */
export const leavesStain = (stuff: MaterialId, old: number): boolean => stuff !== 'tie' && (stuff !== 'foil') && (old > 0.25 || !['wire', 'rope', 'tights', 'tube', 'tin'].includes(stuff));
