/**
 * Whatever is tied round something: wire that is twisted, rope and tights that get a knot, a cable tie that
 * is pulled through its own head. How it sits is decided by the last pull. Loose, it is an ornament.
 */
import { Vector3 } from 'three';
import type { MaterialId } from '../../../sim/index.ts';
import { chance, clamp, mix, smooth, wander } from '../sums.ts';
import { dirtOf, lookNow, slackOf, wetOf } from './age.ts';
import { wayOf } from './bands.ts';
import type { Lies, Pinch } from './bands.ts';
import type { Clay, Look, Worn } from './clay.ts';
import { FINE, turnsOf } from './handwork.ts';
import type { Handwork } from './handwork.ts';
import { Relief } from './relief.ts';

export interface Cord {
  /** Metres from its middle to its skin. */
  readonly radius: number;
  readonly sides: number;
  readonly ends: 'twist' | 'knot' | 'head';
  /** Metres of each end that nobody has cut off. */
  readonly tail: number;
  /** 0 hangs, 1 stands where it was bent to. */
  readonly stiff: number;
  /** How far it goes into rubber, as a share of its radius. */
  readonly bites: number;
}

export const CORDS: Readonly<Record<MaterialId, Cord>> = {
  wire: { radius: 0.00095, sides: 5, ends: 'twist', tail: 0.012, stiff: 1, bites: 0.8 },
  rope: { radius: 0.0032, sides: 6, ends: 'knot', tail: 0.034, stiff: 0.15, bites: 0.35 },
  tights: { radius: 0.0044, sides: 6, ends: 'knot', tail: 0.075, stiff: 0, bites: 0.3 },
  tie: { radius: 0.0024, sides: 4, ends: 'head', tail: 0.045, stiff: 0.8, bites: 0.3 },
  tube: { radius: 0.0046, sides: 6, ends: 'knot', tail: 0.03, stiff: 0.4, bites: 0.2 },
  tape: { radius: 0.0022, sides: 5, ends: 'knot', tail: 0.03, stiff: 0.1, bites: 0.2 },
  foil: { radius: 0.0034, sides: 5, ends: 'twist', tail: 0.02, stiff: 1, bites: 0.1 },
};

const TAU = Math.PI * 2;
const [ahead, side, up, at, out, p] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];

export interface Sweep {
  readonly points: readonly Vector3[];
  /** The way its flat side looks at each, for what has one. Round things turn as they like. */
  readonly outs?: readonly Vector3[];
  readonly radius: (t: number) => number;
  readonly sides: number;
  readonly look: (t: number) => Look;
  readonly worn: Worn;
  /** How flat it is: across, and out of what it lies on, as shares of its radius. */
  readonly flat?: readonly [number, number];
}

/** Draws a cord along a line. */
export function sweep(clay: Clay, { points, outs, radius, sides, look, worn, flat = [1, 1] }: Sweep): void {
  let last: number[] | null = null;
  let length = 0;
  const n = points.length;
  // One corner more than there are sides, so that the grain has a seam and no turn back.
  up.set(0, 0, 0);
  for (let i = 0; i < n; i++) {
    const [a, b] = [points[Math.max(0, i - 1)]!, points[Math.min(n - 1, i + 1)]!];
    ahead.copy(b).sub(a);
    if (ahead.lengthSq() < 1e-14) continue;
    ahead.normalize();
    if (i > 0) length += points[i]!.distanceTo(points[i - 1]!);
    const wanted = outs?.[i];
    if (wanted !== undefined) up.copy(wanted);
    else if (up.lengthSq() === 0) up.set(Math.abs(ahead.y) < 0.8 ? 0 : 1, Math.abs(ahead.y) < 0.8 ? 1 : 0, 0);
    up.addScaledVector(ahead, -up.dot(ahead)).normalize();
    side.crossVectors(ahead, up);
    const t = n === 1 ? 0 : i / (n - 1);
    const r = radius(t);
    const row: number[] = [];
    for (let k = 0; k <= sides; k++) {
      const angle = ((k + 0.5) / sides) * TAU;
      out.copy(side).multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
      at.copy(points[i]!).addScaledVector(side, Math.cos(angle) * r * flat[0]).addScaledVector(up, Math.sin(angle) * r * flat[1]);
      row.push(clay.point(at, out, length, ((k / sides) * TAU) * r, look(t), worn));
    }
    if (last !== null) for (let k = 0; k < sides; k++) clay.quad(last[k]!, last[k + 1]!, row[k + 1]!, row[k]!);
    else for (let k = 1; k + 1 < sides; k++) clay.face(row[0]!, row[k]!, row[k + 1]!);
    last = row;
  }
  if (last !== null) for (let k = 1; k + 1 < sides; k++) clay.face(last[0]!, last[k]!, last[k + 1]!);
}

/** A line that hangs from a place: it begins that way and gives in to its weight. */
export function hangs(from: Vector3, way: Vector3, down: Vector3, long: number, stiff: number, wild: (t: number) => number, steps = 6): Vector3[] {
  const [here, going] = [from.clone(), way.clone().normalize()];
  const points = [here.clone()];
  const cross = going.clone().cross(down);
  if (cross.lengthSq() < 1e-6) cross.set(1, 0, 0);
  cross.normalize();
  for (let i = 1; i <= steps; i++) {
    going.addScaledVector(down, (1 - stiff) * 0.55).addScaledVector(cross, wild(i / steps) * 0.35).normalize();
    here.addScaledVector(going, long / steps);
    points.push(here.clone());
  }
  return points;
}

/** A knot anybody can tie: three loops through each other, pulled together. */
function knotted(clay: Clay, middle: Vector3, along: Vector3, across: Vector3, off: Vector3, size: number, cord: Omit<Sweep, 'points'>): void {
  const points: Vector3[] = [];
  const steps = 22;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * TAU;
    points.push(middle.clone()
      .addScaledVector(along, (size * (Math.sin(t) + 2 * Math.sin(2 * t))) / 3)
      .addScaledVector(across, (size * (Math.cos(t) - 2 * Math.cos(2 * t))) / 3.4)
      .addScaledVector(off, (size * (0.55 - 0.6 * Math.sin(3 * t))) / 1.6));
  }
  sweep(clay, { ...cord, points });
}

/** Where it holds down what lies under it, and how hard. */
export function pinches(work: Handwork, age: Lies['age']): Pinch[] {
  if (age.gone !== null) return [];
  const turns = Math.max(1, Math.round(turnsOf(work)));
  const pull = clamp(((work.end ?? 40) / 100) * (1 - 0.5 * slackOf(age)));
  return Array.from({ length: turns }, (_, i) => ({ u: wayOf(work, i + 0.5).u, pull }));
}

/** Anywhere but at the knot, and rather on top: there it is hottest, and there somebody finds it. */
function breaksAt(turned: (share: number) => number, bed: Lies['bed'], luck: number): number {
  let [best, least] = [0.5, Infinity];
  for (let share = 0.2; share <= 0.8; share += 0.03) {
    bed.on(0, turned(share), 0, at, out);
    const under = out.dot(bed.down) + 0.25 * wander(share * 5, 2, luck * 8);
    if (under < least) [best, least] = [share, under];
  }
  return best;
}

export function tie(clay: Clay, work: Handwork, { bed, age, under = null }: Lies): void {
  const cord = CORDS[work.stuff] ?? CORDS['rope']!;
  const name = `${work.stuff} ${work.from} ${work.marks.length}`;
  const slack = slackOf(age);
  const pull = clamp((work.end ?? 25) / 100);
  const firm = clamp(pull * (1 - 0.5 * slack));
  const { radius } = cord;
  const led = turnsOf(work);
  const turns = work.stuff === 'tie' ? 1 : Math.max(1, Math.ceil(led - 0.35));
  const [low, high] = [Math.min(...[0, 2, 4].map((i) => work.marks[i] ?? 0), ...work.marks.filter((_, i) => i % 2 === 0)), Math.max(...work.marks.filter((_, i) => i % 2 === 0), work.marks[0] ?? 0)];
  const relief = new Relief(bed, [low * FINE - 0.012, high * FINE + 0.012], Math.max(0.0012, radius));
  if (under !== null) relief.each((low + high) * FINE / 2, 0, 1, Math.PI, (cell, along, across) => { relief.high[cell] = under.at(((low + high) * FINE) / 2 + along, across); });
  const each = clamp(Math.round((TAU * bed.radius) / 0.0068), 10, 20);
  const count = turns * each;
  const [line, outs]: [Vector3[], Vector3[]] = [[], []];
  const snapped = age.gone === null ? 0 : age.gone.t;
  const turned = (share: number): number => (work.from / 360) * TAU + work.round * share * turns * TAU;
  const breaks = snapped === 0 ? 0 : breaksAt(turned, bed, chance(name, 4));
  const flat: readonly [number, number] = work.stuff === 'tie' ? [1, 0.3] : [1, 1];
  const strands: { points: Vector3[]; outs: Vector3[] }[] = [];
  const lag = Math.round(each * 0.5);
  const ahead = wayOf(work, led).u < wayOf(work, 0).u ? -1 : 1;
  const places: { u: number; v: number; h: number }[] = [];
  for (let i = 0; i <= count; i++) {
    // However far somebody went round, both ends meet at the knot.
    const share = i / count;
    const now = wayOf(work, share * led);
    const v = turned(share);
    const spread = 2.05 * radius;
    // Turns pull each other together as it gets tight, and lie side by side the way they were led.
    const mid = ((low + high) / 2) * FINE;
    const beside = mix(now.u, mid + ahead * (share - 0.5) * turns * spread, 0.85 * firm);
    // And the two ends come across the others to where the knot is.
    const u = mix(beside, mid, 0.85 * smooth(0.2, 0.02, Math.min(i, count - i) / each));
    bed.on(u, v, 0, at, out);
    const below = Math.max(0, out.dot(bed.down));
    const lies = relief.at(u, v) + radius * flat[1];
    const near = Math.abs(share - breaks) * turns;
    let h = lies - cord.bites * radius * firm + (1 - firm) ** 1.6 * (0.0012 + 0.0075 * below + 0.002 * wander(share * 9, 2, chance(name) * 8));
    // Wire springs open over half the way round, string only lets go.
    h += snapped * smooth(mix(0.42, 0.62, cord.stiff), 0.02, near) * (0.011 + 0.012 * chance(name, 9)) * (0.4 + cord.stiff);
    h += snapped * below * 0.006 * (1 - cord.stiff);
    places.push({ u, v, h });
    if (i >= lag) {
      const { u: a, v: b, h: c } = places[i - lag]!;
      relief.raise(a, b, radius * 0.9, TAU / each, c + radius * flat[1]);
    }
    bed.on(u, v, h, at, out);
    if (snapped > 0.05 && near < 0.03 * turns + 0.02) {
      if (line.length > 1) strands.push({ points: line.splice(0), outs: outs.splice(0) });
      line.length = outs.length = 0;
      continue;
    }
    line.push(at.clone());
    outs.push(out.clone());
  }
  strands.push({ points: line, outs });

  const old = (t: number): Look => lookNow(work.stuff, age, chance(name, Math.floor(t * 9)));
  const worn: Worn = { dirt: dirtOf(age, 0.6), wet: wetOf(age), open: 0.9 };
  const thick = (): number => radius * (work.stuff === 'tights' ? mix(1.15, 0.72, firm) : 1);
  for (const { points, outs: ways } of strands) if (points.length > 1) sweep(clay, { points, outs: ways, radius: thick, sides: cord.sides, look: old, worn, flat });

  // ---- Its ends
  const { u, v, h } = places[0]!;
  const [last] = places.slice(-1);
  const [here, off, along, round] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  bed.on((u + last!.u) / 2, v, Math.max(h, last!.h) + radius * 0.6, here, off);
  bed.on(u + 0.004, v, h, p, out);
  bed.on(u - 0.004, v, h, along, out);
  along.subVectors(p, along).normalize();
  round.crossVectors(off, along).normalize().multiplyScalar(work.round);
  if (cord.ends === 'twist') twist(clay, work, cord, { here, off, along, round, firm, look: old, worn, down: bed.down });
  else if (cord.ends === 'knot') {
    const look = old;
    knotted(clay, here, round, along, off, radius * mix(2.7, 2.05, firm), { radius: () => thick() * 0.92, sides: Math.max(5, cord.sides - 1), look, worn: { ...worn, open: 0.75 } });
    for (const sign of [1, -1]) {
      const long = cord.tail * (0.7 + 0.6 * chance(name, sign + 12));
      const start = here.clone().addScaledVector(round, sign * radius * 1.8).addScaledVector(off, radius);
      const way = round.clone().multiplyScalar(sign * 0.8).addScaledVector(off, 0.7).addScaledVector(along, sign * 0.5);
      const points = hangs(start, way, bed.down, long, cord.stiff, (t) => Math.sin(t * 4 + sign), work.stuff === 'tights' ? 8 : 6);
      // Its end opens: rope frays, and a stocking has a foot.
      const opens = work.stuff === 'tights' ? (t: number) => thick() * mix(0.75, 1.9, smooth(0.45, 0.85, t)) * (t > 0.97 ? 0.4 : 1) : (t: number) => thick() * (t > 0.86 ? 1.35 : 1);
      sweep(clay, { points, radius: opens, sides: cord.sides, look, worn, flat: work.stuff === 'tights' ? [1.25, 0.6] : [1, 1] });
    }
  } else head(clay, cord, { here, off, along, round, firm, look: old, worn, down: bed.down, pull });
}

interface End {
  readonly here: Vector3;
  readonly off: Vector3;
  readonly along: Vector3;
  readonly round: Vector3;
  readonly firm: number;
  readonly look: (t: number) => Look;
  readonly worn: Worn;
  readonly down: Vector3;
}

/** Two ends of a wire round each other, as often as somebody has turned the pliers, and then bent out of the way. */
function twist(clay: Clay, work: Handwork, { radius, sides, tail }: Cord, { here, off, along, round, firm, look, worn }: End): void {
  const turns = mix(0.8, 4.6, firm);
  const long = tail * mix(1.35, 0.9, firm);
  const steps = 15;
  // Whoever cares lays it down. Whoever doesn't leaves a hook for the next sleeve.
  const bent = smooth(0.35, 0.85, firm);
  for (const sign of [1, -1]) {
    const points: Vector3[] = [here.clone().addScaledVector(round, sign * radius * 4.5).addScaledVector(off, -radius * 0.8)];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const angle = sign * Math.PI * 0.5 + t * turns * TAU * work.round;
      const lean = bent * smooth(0.25, 0.7, t);
      p.copy(off).multiplyScalar(1 - 0.8 * lean).addScaledVector(along, lean * 1.1).normalize();
      const middle = here.clone().addScaledVector(off, long * (t * (1 - 0.72 * lean))).addScaledVector(along, long * t * lean * 0.9);
      const apart = radius * mix(1.05, 1.02, firm) * (1 + (1 - firm) * 1.6 * t) + (t > 0.86 ? (t - 0.86) * 0.02 : 0);
      side.crossVectors(p, round).normalize();
      middle.addScaledVector(round, Math.sin(angle) * apart).addScaledVector(side, Math.cos(angle) * apart);
      points.push(middle);
    }
    sweep(clay, { points, radius: () => radius * 0.96, sides, look, worn });
  }
}

/** The head of a cable tie, and the tail that is too long for anybody to like it. */
function head(clay: Clay, { radius, tail, stiff }: Cord, { here, off, along, round, look, worn, down, pull }: End & { readonly pull: number }): void {
  const [a, b, c] = [0.0031, 0.0029, 0.0026];
  const corners = (x: number, y: number, z: number): Vector3 => here.clone().addScaledVector(round, x * a).addScaledVector(along, y * b).addScaledVector(off, 0.0006 + z * c);
  const sides: readonly (readonly [Vector3, readonly (readonly [number, number, number])[]])[] = [
    [off, [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]], [round, [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]],
    [round.clone().negate(), [[-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1]]], [along, [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]]],
    [along.clone().negate(), [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]],
  ];
  for (const [way, four] of sides) {
    const row = four.map(([x, y, z]) => clay.point(corners(x, y, z * 0.95), way, x * a, y * b, look(0.5), worn));
    clay.quad(row[0]!, row[1]!, row[2]!, row[3]!);
  }
  // The further it was pulled through, the more of it there is on the other side.
  const long = tail * mix(0.45, 1.25, pull);
  const points = hangs(here.clone().addScaledVector(off, 0.0014), round.clone().addScaledVector(off, 0.75), down, long, stiff, () => 0.12, 7);
  sweep(clay, { points, outs: points.map(() => off.clone().addScaledVector(round, -0.75)), radius: (t) => radius * (t > 0.9 ? 0.72 : 0.92), sides: 4, look, worn, flat: [1, 0.3] });
}
