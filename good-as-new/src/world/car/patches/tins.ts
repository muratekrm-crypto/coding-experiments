/** A sheet cut out of a tin, bent round a hose and held by two clips, and every dent the hammer has left in it. One can still read what was in it. */
import { Vector3 } from 'three';
import { chance, clamp, mix, smooth, wander } from '../sums.ts';
import { dirtOf, lookNow, slackOf, wetOf } from './age.ts';
import type { Lies } from './bands.ts';
import type { Clay, Look } from './clay.ts';
import { sweep } from './cords.ts';
import { FINE } from './handwork.ts';
import type { Handwork } from './handwork.ts';

const TAU = Math.PI * 2;
/** Metres it is long, and across where there is nothing to go round. */
const [LONG, WIDE] = [0.056, 0.044];
/** Radians that it leaves open round a hose. */
const OPEN = 0.5;
const [at, out] = [new Vector3(), new Vector3()];

export function tap(clay: Clay, work: Handwork, { bed, age, hurt }: Lies): void {
  const name = `${work.stuff} ${work.from} ${work.marks.length}`;
  const { marks } = work;
  const count = marks.length / 3;
  const scale = bed.round ? bed.radius : 1;
  const blows = Array.from({ length: count }, (_, i) => ({ u: marks[i * 3]! * FINE, v: bed.round ? (marks[i * 3 + 1]! / 360) * TAU : marks[i * 3 + 1]! * FINE, hard: marks[i * 3 + 2]! / 100 }));
  const middle = blows.length === 0 ? hurt.u : clamp(blows.reduce((sum, { u }) => sum + u, 0) / blows.length, hurt.u - 0.02, hurt.u + 0.02);
  const from = (work.from / 360) * TAU;
  const slack = slackOf(age);
  const gone = age.gone?.t ?? 0;
  const turn = 0.05 * (chance(name, 1) - 0.5) + 0.35 * gone * (chance(name, 2) - 0.3);
  const [rows, columns] = [11, bed.round ? 21 : 13];
  const clipped = clamp((work.end ?? 0) / 100) * (1 - 0.7 * gone);
  /** How near it lies: a blow flattens what is round it. */
  const lies = (u: number, v: number): number => {
    let high = 0.0062 * (1 - 0.55 * clipped) + 0.004 * slack;
    for (const { u: a, v: b, hard } of blows) {
      const off = Math.hypot(u - a, bed.round ? Math.atan2(Math.sin(v - b), Math.cos(v - b)) * scale : v - b);
      high *= 1 - 0.62 * hard * smooth(0.017, 0.003, off);
    }
    return high;
  };
  const dent = (u: number, v: number): number => blows.reduce((sum, { u: a, v: b, hard }) => sum + hard * smooth(0.0062, 0.0008, Math.hypot(u - a, bed.round ? Math.atan2(Math.sin(v - b), Math.cos(v - b)) * scale : v - b)), 0);
  const [dirt, wet] = [dirtOf(age, 0.25), wetOf(age)];
  const grid: number[][][] = [[], []];
  for (let j = 0; j <= columns; j++) {
    const y = (j / columns) * 2 - 1;
    const rowsNow: number[][] = [[], []];
    for (let i = 0; i <= rows; i++) {
      const x = (i / rows) * 2 - 1;
      const u = middle + (x * LONG) / 2 + turn * y * 0.02;
      const v = bed.round ? from + y * (Math.PI - OPEN) + turn * x * 0.4 : (y * WIDE) / 2 + turn * x * 0.02;
      // Its long edges stand off where no clip and no hammer has been.
      const edge = smooth(0.72, 1, Math.abs(y));
      let h = 0.0011 + lies(u, v) * (0.35 + 0.9 * edge) + 0.0008 * wander(x * 4, y * 5, chance(name) * 9);
      h -= Math.min(h - 0.0004, 0.0011 * dent(u, v));
      h -= Math.min(h - 0.0004, clipped * h * 0.7 * smooth(0.011, 0.004, Math.abs(Math.abs(u - middle) - 0.0185)));
      h += gone * edge * 0.016 * (0.5 + chance(name, y > 0 ? 3 : 4));
      const rust = lookNow('tin', age, wander(u * 160, v * scale * 160, 4));
      // It said what was in it all the way round. Its rolled edges are bare.
      const look: Look = rust[0] === 'rust' || i === 0 || i >= rows - 1 ? rust : ['paper', i === 2 || (i > 3 && i < 7) ? 'green_dark' : 'cream', 150];
      for (const [f, face] of [1, -1].entries()) {
        bed.on(u, v, h + (f === 0 ? 0.0005 : 0), at, out);
        if (face < 0) out.negate();
        rowsNow[f]!.push(clay.point(at, out, u, v * scale, f === 0 ? look : ['sheet', 'zinc'], { dirt: dirt * (0.4 + wander(u * 200, v * scale * 200, 1)), wet, open: f === 0 ? 1 : 0.4 }));
      }
    }
    grid[0]!.push(rowsNow[0]!);
    grid[1]!.push(rowsNow[1]!);
  }
  for (let j = 0; j < columns; j++) for (let i = 0; i < rows; i++) {
    clay.quad(grid[0]![j]![i]!, grid[0]![j]![i + 1]!, grid[0]![j + 1]![i + 1]!, grid[0]![j + 1]![i]!);
    if (j === 0 || j === columns - 1 || i === 0 || i === rows - 1) clay.quad(grid[1]![j]![i]!, grid[1]![j]![i + 1]!, grid[1]![j + 1]![i + 1]!, grid[1]![j + 1]![i]!);
  }

  // ---- Its clips: a band that goes all round, and the screw that pulls it together.
  if (work.end === null) return;
  for (const [n, sign] of [-1, 1].entries()) {
    if (n === 1 && work.end < 35) continue;
    const u = middle + sign * 0.0185 + 0.004 * (chance(name, n + 30) - 0.5) + gone * sign * 0.012;
    const loose = (1 - clipped) * 0.002 + gone * 0.005;
    const [points, outs]: [Vector3[], Vector3[]] = [[], []];
    const steps = bed.round ? 22 : 8;
    for (let i = 0; i <= steps; i++) {
      const v = bed.round ? from + Math.PI + (i / steps) * TAU : ((i / steps) * 2 - 1) * WIDE * 0.62;
      const under = bed.round ? Math.abs(Math.atan2(Math.sin(v - from), Math.cos(v - from))) < Math.PI - OPEN : Math.abs(v) < WIDE / 2;
      bed.on(u + 0.0015 * Math.sin(v * 2 + n), v, (under ? 0.0026 + lies(u, v) * 0.3 : 0.0014) + loose, at, out);
      points.push(at.clone());
      outs.push(out.clone());
    }
    const metal: Look = lookNow('tin', { ...age, old: age.old * 0.7 }, 0.6);
    const zinc: Look = metal[0] === 'rust' ? metal : ['steel', 'zinc'];
    sweep(clay, { points, outs, radius: () => 0.0041, sides: 4, look: () => zinc, worn: { dirt, wet }, flat: [1, 0.22] });
    const [here, off] = [points[Math.floor(steps * 0.06)]!, outs[Math.floor(steps * 0.06)]!];
    const round = points[Math.floor(steps * 0.06) + 1]!.clone().sub(here).normalize();
    const start = here.clone().addScaledVector(off, 0.0032).addScaledVector(round, -0.007);
    sweep(clay, { points: [start, start.clone().addScaledVector(round, 0.011), start.clone().addScaledVector(round, 0.0112), start.clone().addScaledVector(round, 0.0145)], radius: (t) => (t < 0.5 ? 0.0021 : mix(0.0032, 0.003, t)), sides: 7, look: () => zinc, worn: { dirt: dirt + 0.2, wet } });
  }
}
