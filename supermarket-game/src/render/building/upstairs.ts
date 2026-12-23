/**
 * Our own house above the shop, up to the eaves: Aunt Dot's flat with its curtains, a band of stone under it, the drain
 * pipe, and what forty winters by the sea have done to the plaster.
 */
import type { Span } from '../../shared/grid';
import type { MeshBuilder, Paint, Shade, Vec3, Wear } from './mesh';
import { profile, pull, type Course } from './moulding';

/** The outer face of the wall. */
const OUTER = 0.5;
const STONE: Paint = { material: 'stone', ink: 'oat', second: 'steel', mix: 0.25 };
const WOOD: Paint = { material: 'wood_paint_milk' };
const IRON: Paint = { material: 'iron_old', ink: 'bottle' };
/** Depths behind the wall: the sashes, the curtains, and the end of what one sees of the room. */
const SASH = 0.11;
const CURTAIN = 0.2;
const ROOM = 0.46;

const [RIGHT, STREET, UP]: [Vec3, Vec3, Vec3] = [[1, 0, 0], [0, 0, 1], [0, 1, 0]];

export interface Flat {
  /** From one party wall to the other. */
  x: Span;
  top: number;
  /** Middles of its windows. */
  windows: readonly number[];
  sill: number;
  high: number;
}

const WIDE = 0.96;
const BAND = 3.86;

export const holesOf = ({ windows, sill, high }: Flat): { x: Span; y: Span }[] =>
  windows.map((middle) => ({ x: [middle - WIDE / 2, middle + WIDE / 2], y: [sill, sill + high] }));

/** Salt and rain: streaks under the sills and the band, dark near the ground and under the eaves. 0 for clean plaster. */
export function weatherOf({ x: [from, to], top, windows, sill }: Flat): { wear: Wear; cuts: { x: number[]; y: number[] } } {
  const streaks = windows.flatMap((middle, i) => [
    { x: middle - WIDE / 2 - 0.05, y: sill - 0.06, long: 0.3 + 0.12 * i, wide: 0.05 },
    { x: middle + WIDE / 2 + 0.05, y: sill - 0.06, long: 0.42 - 0.1 * i, wide: 0.05 },
  ]);
  // The gutter leaks where it meets the pipe.
  streaks.push({ x: to - 0.42, y: top, long: 1.7, wide: 0.13 }, { x: from + 0.9, y: top, long: 0.7, wide: 0.1 });
  const wear: Wear = (x, y) => {
    let dirt = 0.3 * Math.max(0, 1 - y / 0.7) ** 1.5 + 0.2 * Math.max(0, 1 - (top - y) / 0.5) + 0.05 * (1 + Math.sin(x * 2.3 + y * 1.7)) * (1 + Math.sin(y * 3.1 - x));
    for (const { x: at, y: high, long, wide } of streaks) {
      const down = high - y;
      if (down < 0 || down > long) continue;
      dirt += 0.4 * (1 - down / long) * Math.max(0, 1 - Math.abs(x - at) / wide);
    }
    return Math.min(0.7, dirt);
  };
  const cuts = {
    x: [...streaks.flatMap(({ x: at, wide }) => [at - wide, at, at + wide]), ...Array.from({ length: 11 }, (_, i) => from + ((to - from) * (i + 1)) / 12)],
    y: [0.1, 0.3, 0.7, 1.5, 3.2, ...streaks.flatMap(({ y, long }) => [y - long, y - long / 2, y]), top - 0.5, top - 0.2],
  };
  return { wear, cuts: { x: cuts.x.filter((at) => at > from && at < to), y: cuts.y.filter((at) => at > 0 && at < top) } };
}

const band = profile([[-0.01, 0], [0.03, 0.004], [0.034, 0.02], [0.026, 0.03], [0.044, 0.04], [0.052, 0.056], [0.052, 0.1], [0.044, 0.112], [-0.01, 0.13]]);
const surround = profile([[-0.004, -0.012], [0.022, -0.012], [0.028, -0.004], [0.028, 0.05], [0.036, 0.058], [0.036, 0.094], [0.028, 0.102], [-0.004, 0.102]]);
const sillStone = profile([[-0.14, -0.085], [0.06, -0.085], [0.064, -0.075], [0.09, -0.07], [0.096, -0.06], [0.096, -0.016], [0.086, -0.004], [-0.14, 0.02]]);
const hood = profile([[-0.004, 0], [0.034, 0.002], [0.042, 0.012], [0.07, 0.03], [0.086, 0.036], [0.086, 0.056], [0.078, 0.064], [-0.004, 0.09]]);
const eaves = profile([[-0.01, -0.3], [0.03, -0.296], [0.036, -0.27], [0.026, -0.25], [0.04, -0.2], [0.08, -0.14], [0.13, -0.105], [0.16, -0.098], [0.16, -0.07], [0.2, -0.062], [0.2, 0.02], [-0.01, 0.02]]);

const round = (radius: number, sides: number): [number, number][] =>
  Array.from({ length: sides + 1 }, (_, i) => [radius * Math.cos((i / sides) * 2 * Math.PI - Math.PI / 2), radius * Math.sin((i / sides) * 2 * Math.PI - Math.PI / 2)]);

const along = (x: number, y: number, z = OUTER): Course => ({ at: [x, y, z], along: RIGHT, out: STREET, up: UP });

export function buildUpstairs(solid: MeshBuilder, glass: MeshBuilder, flat: Flat): void {
  const { x: [from, to], top, windows, sill, high } = flat;
  const middle = (from + to) / 2;
  const half = (to - from) / 2;
  const steps = Array.from({ length: 9 }, (_, i) => -half + (2 * half * i) / 8);
  pull(solid, band, { course: along(middle, BAND), cuts: steps, paint: STONE, shade: (_x, y) => (y < BAND + 0.03 ? 0.6 : 1), capped: true });
  pull(solid, eaves, { course: along(middle, top), cuts: steps, paint: WOOD, shade: (_x, y) => 0.55 + 0.45 * Math.min(1, Math.max(0, (y - top + 0.3) / 0.3)), capped: true });
  gutter(solid, [from + 0.02, to - 0.02], top);
  drain(solid, to - 0.34, top);
  for (const [i, at] of windows.entries()) window(solid, glass, at, [sill, sill + high], i);
}

/** Half a pipe on hooks. */
function gutter(solid: MeshBuilder, [from, to]: Span, top: number): void {
  const z = OUTER + 0.262;
  const y = top + 0.03;
  const bowl = (radius: number): [number, number][] => Array.from({ length: 8 }, (_, i) => [radius * Math.cos(Math.PI + (i / 7) * Math.PI), radius * Math.sin(Math.PI + (i / 7) * Math.PI)]);
  const outer = bowl(0.062);
  const inner = bowl(0.056).toReversed();
  pull(solid, profile([...outer, ...inner, outer[0] as [number, number]]), { course: along((from + to) / 2, y, z), cuts: [-(to - from) / 2, 0, (to - from) / 2], paint: IRON, capped: true });
  const count = Math.round((to - from) / 0.9);
  for (let i = 0; i < count; i++) {
    const x = from + ((to - from) * (i + 0.5)) / count;
    solid.bar({ x: [x - 0.012, x + 0.012], y: [y - 0.07, y - 0.058], z: [OUTER + 0.19, z + 0.03], paint: IRON, bevel: 0.002 });
  }
}

/** It comes out of the gutter, bends to the wall, and runs down in a groove, so that crates can stand before it. */
function drain(solid: MeshBuilder, x: number, top: number): void {
  const radius = 0.042;
  const line = (at: Vec3, to: Vec3, size = radius) => {
    const way: Vec3 = [to[0] - at[0], to[1] - at[1], to[2] - at[2]];
    const long = Math.hypot(...way);
    const unit: Vec3 = [way[0] / long, way[1] / long, way[2] / long];
    // Across the line: sideways, and at a right angle to both.
    const out: Vec3 = [1, 0, 0];
    const up: Vec3 = [unit[1] * out[2] - unit[2] * out[1], unit[2] * out[0] - unit[0] * out[2], unit[0] * out[1] - unit[1] * out[0]];
    pull(solid, profile(round(size, 10)), { course: { at, along: unit, out, up }, cuts: [0, long], paint: IRON, shade: (_x, y) => 0.6 + 0.4 * Math.min(1, y / 0.6) });
  };
  const [far, near] = [OUTER + 0.262, OUTER + 0.052];
  const deep = OUTER - GROOVE.deep + radius + 0.006;
  line([x, top - 0.02, far], [x, top - 0.16, far], 0.05);
  line([x, top - 0.14, far], [x, top - 0.52, near]);
  line([x, top - 0.5, near], [x, GROOVE.top + 0.22, near]);
  line([x, GROOVE.top + 0.24, near], [x, GROOVE.top - 0.06, deep]);
  line([x, GROOVE.top - 0.04, deep], [x, 0.14, deep]);
  line([x, 0.17, deep], [x, 0.035, deep + 0.06]);
  for (const [y, z] of [[top - 0.75, near], [5, near], [GROOVE.top + 0.34, near], [GROOVE.top - 0.4, deep], [1.9, deep], [0.7, deep]] as const) {
    line([x, y - 0.024, z], [x, y + 0.024, z], radius + 0.007);
    if (z === near) solid.bar({ x: [x - 0.085, x + 0.085], y: [y - 0.012, y + 0.012], z: [OUTER - 0.004, OUTER + 0.012], paint: IRON, bevel: 0.002 });
  }
}

/** The groove in the wall for the lower half of the drain pipe. */
const GROOVE = { wide: 0.13, deep: 0.1, top: BAND - 0.28 } as const;

export function grooveOf({ x: [, to] }: Flat): { x: Span; y: Span } {
  const x = to - 0.34;
  return { x: [x - GROOVE.wide / 2, x + GROOVE.wide / 2], y: [0, GROOVE.top] };
}

export function buildGroove(solid: MeshBuilder, flat: Flat, paint: Paint): void {
  const { x, y } = grooveOf(flat);
  const back = OUTER - GROOVE.deep;
  const shade: Shade = (_x, high, z) => (0.4 + 0.6 * Math.min(1, high / 0.7)) * (0.45 + 0.55 * ((z - back) / GROOVE.deep));
  solid.face({ axis: 2, sign: 1, at: back, x, y, paint, shade, cuts: { y: [0.3, 0.7] } });
  solid.face({ axis: 0, sign: 1, at: x[0], y, z: [back, OUTER], paint, shade, cuts: { y: [0.3, 0.7] } });
  solid.face({ axis: 0, sign: -1, at: x[1], y, z: [back, OUTER], paint, shade, cuts: { y: [0.3, 0.7] } });
  // Its upper end slopes, so that the water runs out.
  solid.face({ axis: 1, sign: -1, at: y[1], x, z: [back, OUTER], paint, shade: () => 0.5 });
  solid.face({ axis: 1, sign: 1, at: 0.001, x, z: [back, OUTER + 0.01], paint: STONE, shade: () => 0.5 });
}

const CURTAINS: readonly { paint: Paint; open: readonly [left: number, right: number] }[] = [
  { paint: { material: 'cloth_check', ink: 'paper', second: 'coral' }, open: [0.26, 0.3] },
  // The room in which somebody sits in the evening: curtains nearly drawn.
  { paint: { material: 'cloth_flower', ink: 'butter', second: 'coral' }, open: [0.36, 0.33] },
  { paint: { material: 'cloth_stripe', ink: 'milk', second: 'sky' }, open: [0.24, 0.24] },
];
/** Behind this one there is light. */
const LIT = 1;

function window(solid: MeshBuilder, glass: MeshBuilder, middle: number, [low, top]: Span, number: number): void {
  const x: Span = [middle - WIDE / 2, middle + WIDE / 2];
  const high = top - low;
  const half = WIDE / 2;
  // Stone around it, a sill, and a hood that keeps the rain off.
  for (const [edge, way] of [[x[0], -1], [x[1], 1]] as const) {
    pull(solid, surround, { course: { at: [edge, low, OUTER], along: UP, out: STREET, up: [way, 0, 0] }, cuts: [0, 0.5, (_o, away) => high + away], paint: STONE });
  }
  pull(solid, surround, { course: along(middle, top), cuts: [(_o, away) => -half - away, 0, (_o, away) => half + away], paint: STONE });
  pull(solid, hood, { course: along(middle, top + 0.1), cuts: [(out) => -half - 0.13 - out, 0, (out) => half + 0.13 + out], paint: STONE, shade: (_x, y) => (y < top + 0.14 ? 0.62 : 1), capped: true });
  pull(solid, sillStone, { course: along(middle, low), cuts: [-half - 0.14, 0, half + 0.14], paint: STONE, shade: (_x, y) => (y < low - 0.05 ? 0.6 : 1), capped: true });
  const inside: Shade = (_x, _y, z) => 0.85 - 0.7 * Math.min(1, (OUTER - z) / ROOM);
  const back = OUTER - ROOM;
  const wall: Paint = { material: 'plaster', ink: 'milk' };
  solid.face({ axis: 0, sign: 1, at: x[0], y: [low, top], z: [back, OUTER], paint: wall, cuts: { z: [OUTER - SASH] }, shade: inside });
  solid.face({ axis: 0, sign: -1, at: x[1], y: [low, top], z: [back, OUTER], paint: wall, cuts: { z: [OUTER - SASH] }, shade: inside });
  solid.face({ axis: 1, sign: -1, at: top, x, z: [back, OUTER], paint: wall, cuts: { z: [OUTER - SASH] }, shade: inside });
  solid.face({ axis: 1, sign: 1, at: low, x, z: [back, OUTER], paint: wall, cuts: { z: [OUTER - SASH] }, shade: inside });
  solid.face({ axis: 2, sign: 1, at: back, x, y: [low, top], paint: { material: 'wall_paint', ink: number === LIT ? 'apricot' : 'clay', isLit: number === LIT }, shade: () => 0.22 });

  // Two sashes that slide past each other, two panes wide. In summer the lower one of the first window stands open a little.
  const bar = (across: Span, up: Span, deep: number, thick = 0.034) => solid.bar({ x: across, y: up, z: [OUTER - deep - thick, OUTER - deep], paint: WOOD, bevel: 0.005, shade: () => 0.9 });
  const split = low + high * 0.53;
  const lift = number === 0 ? 0.13 : 0;
  const post = 0.048;
  for (const [bottom, end, deep] of [[low + lift, split + 0.026 + lift, SASH + 0.036], [split - 0.026, top, SASH]] as const) {
    bar([x[0], x[0] + post], [bottom, end], deep);
    bar([x[1] - post, x[1]], [bottom, end], deep);
    bar([x[0] + post, x[1] - post], [bottom, bottom + (deep > SASH ? 0.07 : 0.046)], deep);
    bar([x[0] + post, x[1] - post], [end - 0.046, end], deep);
    bar([middle - 0.011, middle + 0.011], [bottom + 0.05, end - 0.046], deep + 0.006, 0.022);
    glass.face({ axis: 2, sign: 1, at: OUTER - deep - 0.018, x: [x[0] + post, x[1] - post], y: [bottom + 0.04, end - 0.046], paint: { material: 'glass_clear' } });
  }
  const { paint, open } = CURTAINS[number % CURTAINS.length] as (typeof CURTAINS)[number];
  const shines = number === LIT;
  drape(solid, [x[0] + 0.004, x[0] + WIDE * open[0]], [low + 0.03, top - 0.05], paint, shines);
  drape(solid, [x[1] - WIDE * open[1], x[1] - 0.004], [low + 0.03, top - 0.05], paint, shines);
  // A valance across the top.
  drape(solid, [x[0] + 0.004, x[1] - 0.004], [top - 0.3, top - 0.02], paint, shines, OUTER - CURTAIN + 0.03);
}

/** Cloth in folds. With a lamp behind it, it shines through, more where it is thin. */
function drape(solid: MeshBuilder, [from, to]: Span, [low, top]: Span, paint: Paint, shines: boolean, z = OUTER - CURTAIN): void {
  const count = Math.max(8, Math.round((to - from) / 0.022));
  const how: Paint = shines ? { ...paint, isLamplit: true } : paint;
  const fold = (t: number) => Math.sin(t * ((to - from) / 0.085) * 2 * Math.PI);
  const columns = Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count;
    const deep = fold(t);
    const lean = Math.cos(t * ((to - from) / 0.085) * 2 * Math.PI) * 0.6;
    const long = Math.hypot(lean, 1);
    const normal: Vec3 = [-lean / long, 0, 1 / long];
    return ([low + 0.006 * deep, top] as const).map((y) =>
      solid.vertex([from + (to - from) * t, y, z + 0.011 * deep], normal, 0.46 + 0.2 * deep, [from + (to - from) * t * 1.35, y], how, shines ? 0.42 - 0.16 * deep : 0));
  });
  for (let i = 1; i < columns.length; i++) {
    const [a, b] = [columns[i - 1], columns[i]] as [[number, number], [number, number]];
    solid.quad(a[0], b[0], b[1], a[1]);
  }
}
