/**
 * The woodwork of a shop towards the street, laid around whatever openings its room has: pilasters on plinths, a board
 * for the name between two brackets, a cornice with the box of the awning in it, panels under the windows, a doorstep.
 * A shop that is not ours yet has the same bones, dull paint and boards in front of its glass.
 */
import type { Ink } from '../../data/types';
import type { Span } from '../../shared/grid';
import { write, type Surface } from '../writing/onsurface';
import type { Shell } from './front';
import type { Gap } from './house';
import type { MeshBuilder, Paint, Shade, Vec3, Wear } from './mesh';
import { profile, pull, type Course } from './moulding';
import { buildEnamelSigns } from './enamel';
import { buildHead as buildNail, buildPlate, buildRing } from './plates';

/** The outer face of the wall. The woodwork stands in a recess of it: crates and tables can be pushed right up to a front. */
const OUTER = 0.5;
/** What everything else is nailed onto, and how far it lies behind the wall. */
export const RECESS = 0.074;
const GROUND = OUTER - RECESS;
/** Somewhere behind all that. */
const BACK = GROUND - 0.03;
const PILASTER = 0.3;
/** From the edge of an opening to the pilaster beside it. */
const BESIDE = 0.12;
const BOARD: Span = [2.79, 3.2];
const HEAD = 3.2;
/** Height of the base: plinths and the panels under the windows end here. */
const BASE = 0.4;

const [RIGHT, STREET, UP]: Vec3[] = [[1, 0, 0], [0, 0, 1], [0, 1, 0]] as Vec3[];
const GOLD: Paint = { material: 'paint_gold', ink: 'mustard' };
const UMBER: Paint = { material: 'paint_umber' };
const IRON: Paint = { material: 'iron_old' };

/** The boards around an opening, seen across: away from its edge, and out of the house. */
const architrave = profile([
  [-0.004, -0.006], [0.03, -0.006], [0.036, 0.001], [0.041, 0.01], [0.041, 0.016], [0.034, 0.022], [0.041, 0.028], [0.041, 0.07], [0.052, 0.078], [0.052, 0.092], [0.044, 0.1], [0.02, 0.1],
]);
const sillBoard = profile([[0, -0.07], [0.05, -0.07], [0.052, -0.05], [0.086, -0.044], [0.098, -0.034], [0.1, -0.02], [0.094, -0.006], [0.082, 0.002], [-0.11, 0.016]]);
const plinthTop = profile([[0, -0.02], [0.022, -0.02], [0.026, -0.012], [0.02, 0], [0.008, 0.014], [0, 0.018]]);
const cap = profile([[0, -0.06], [0.012, -0.056], [0.012, -0.04], [0.02, -0.032], [0.036, -0.02], [0.042, -0.012], [0.042, 0.004], [0, 0.012]]);
const cornice = profile([
  [-0.01, -0.02], [0.05, -0.02], [0.05, 0], [0.066, 0.008], [0.09, 0.03], [0.128, 0.046], [0.17, 0.052], [0.17, 0.066], [0.214, 0.072], [0.214, 0.176], [0.232, 0.182], [0.244, 0.194], [0.246, 0.208], [0.238, 0.218], [-0.02, 0.252],
]);
/** A bracket from the side: a scroll that carries the end of the cornice. */
const bracket = profile([
  [0, 0], [0.03, 0.004], [0.052, 0.022], [0.056, 0.048], [0.044, 0.07], [0.036, 0.1], [0.044, 0.15], [0.066, 0.21], [0.1, 0.262], [0.13, 0.3], [0.148, 0.344], [0.144, 0.39], [0.124, 0.418], [0.16, 0.424], [0.176, 0.436], [0.176, 0.5], [0, 0.5],
]);
const bead = profile([[0, 0], [0.01, 0.002], [0.015, 0.01], [0.011, 0.02], [0.002, 0.026]]);

const near: Shade = (_x, y) => 0.42 + 0.58 * Math.min(1, y / 0.5) ** 0.6;

/** Upper edge of the recess, hidden behind the cornice. */
const TOP = HEAD + 0.1;

/** The part of the wall that the woodwork takes. */
export function recessOf(gaps: readonly Gap[]): { x: Span; y: Span } | null {
  if (gaps.length === 0) return null;
  const beside = BESIDE + PILASTER;
  return { x: [Math.min(...gaps.map(({ span }) => span[0])) - beside, Math.max(...gaps.map(({ span }) => span[1])) + beside], y: [0, TOP] };
}

export interface Front {
  isOurs: boolean;
  /** Paint of the house around it. */
  wall: Ink;
  paint: Paint;
  /** What is written over it. null for a board that has been painted over. */
  name: string | null;
  number: string;
}

export function buildShopfront(shell: Shell, gaps: readonly Gap[], front: Front): void {
  const recess = recessOf(gaps);
  if (!recess) return;
  const { solid } = shell;
  const { paint } = front;
  const inOrder = gaps.toSorted((a, b) => a.span[0] - b.span[0]);
  const [from, to] = recess.x;
  const holes = inOrder.map(({ span, opening: { sill, top } }) => ({ x: span, y: [sill, top] as Span }));
  const edges = inOrder.flatMap(({ span }) => span);
  solid.face({ axis: 2, sign: 1, at: GROUND, x: [from, to], y: [0, BOARD[0] + 0.02], paint, holes, grain: 1, cuts: { x: edges, y: [0.12, 0.3, 0.6, 1.2] }, shade: near });
  // The edge of the recess, and the pavement in it.
  const plaster: Paint = { material: 'plaster', ink: front.wall };
  for (const x of [from, to]) solid.face({ axis: 0, sign: x === from ? 1 : -1, at: x, y: [0, TOP], z: [BACK, OUTER], paint: plaster, shade: near });
  solid.face({ axis: 1, sign: 1, at: 0, x: [from, to], z: [BACK, OUTER + 0.002], paint: { material: 'paving' }, grain: 0, shade: () => 0.55 });

  for (const gap of inOrder) surround(shell, gap, paint, front);
  const pilasters = [from, to - PILASTER];
  for (const x of pilasters) buildPilaster(solid, x, PILASTER, paint, front.isOurs);
  // Between two openings there is a narrower one, or a panel if there is room for more.
  for (let i = 1; i < inOrder.length; i++) {
    const [a, b] = [(inOrder[i - 1] as Gap).span[1] + 0.105, (inOrder[i] as Gap).span[0] - 0.105];
    if (b - a > 0.12) buildPier(solid, [a, b], paint);
    if (front.isOurs && b - a > 0.55) buildEnamelSigns(solid, shell.alphabet, (a + b) / 2, UPPER, GROUND, near);
  }
  buildHead(shell, [from, to], front);
}

/** A course along the front, reading to the right. */
const along = (x: number, y: number, z = GROUND): Course => ({ at: [x, y, z], along: RIGHT as Vec3, out: STREET as Vec3, up: UP as Vec3 });

/** Everything around one opening, its sill, and what lies in front of it. */
function surround(shell: Shell, { span: [from, to], opening: { sill, top } }: Gap, paint: Paint, { isOurs, number }: Front): void {
  const { solid } = shell;
  const foot = sill === 0 ? 0.2 : 0;
  for (const [edge, way] of [[from, -1], [to, 1]] as const) {
    pull(solid, architrave, {
      course: { at: [edge, sill, GROUND], along: UP as Vec3, out: STREET as Vec3, up: [way, 0, 0] }, paint, shade: near,
      cuts: [foot, foot + 0.25, 1.3, (_out, away) => top - sill + away],
    });
    if (foot > 0) solid.bar({ x: way === 1 ? [edge - 0.006, edge + 0.108] : [edge - 0.108, edge + 0.006], y: [0, foot], z: [BACK, GROUND + 0.062], paint, bevel: 0.008, shade: near });
  }
  const half = (to - from) / 2;
  pull(solid, architrave, { course: along((from + to) / 2, top), cuts: [(_out, away) => -half - away, 0, (_out, away) => half + away], paint });
  if (sill === 0) {
    buildStep(solid, [from, to], isOurs);
    if (isOurs) buildNumber(shell, (from + to) / 2, top + 0.2, number);
    return;
  }
  pull(solid, sillBoard, { course: along((from + to) / 2, sill), cuts: [-half - 0.11, -half, 0, half, half + 0.11], paint, capped: true, shade: (_x, y) => (y < sill - 0.05 ? 0.6 : 1) });
  buildBase(solid, [from - 0.105, to + 0.105], sill - 0.07, paint);
}

/** Panels under a window, one for each light. */
function buildBase(solid: MeshBuilder, [from, to]: Span, top: number, paint: Paint): void {
  solid.bar({ x: [from, to], y: [0, 0.11], z: [BACK, GROUND + 0.04], paint, bevel: 0.01, shade: near });
  const count = Math.max(1, Math.round((to - from) / 0.72));
  const wide = (to - from) / count;
  for (let i = 0; i < count; i++) panel(solid, [from + i * wide + 0.04, from + (i + 1) * wide - 0.04], [0.15, top - 0.035], paint, true);
}

/** A raised field with a moulding around it. */
function panel(solid: MeshBuilder, x: Span, y: Span, paint: Paint, isRaised = false, z = GROUND): void {
  const [wide, high] = [x[1] - x[0], y[1] - y[0]];
  const mitre = (long: number) => [(_o: number, u: number) => u, (_o: number, u: number) => long - u];
  const side = (at: Vec3, line: Vec3, up: Vec3, long: number) => pull(solid, bead, { course: { at, along: line, out: STREET as Vec3, up }, cuts: mitre(long), paint, shade: near });
  side([x[0], y[0], z], RIGHT as Vec3, UP as Vec3, wide);
  side([x[0], y[1], z], RIGHT as Vec3, [0, -1, 0], wide);
  side([x[0], y[0], z], UP as Vec3, RIGHT as Vec3, high);
  side([x[1], y[0], z], UP as Vec3, [-1, 0, 0], high);
  if (isRaised) solid.bar({ x: [x[0] + 0.045, x[1] - 0.045], y: [y[0] + 0.045, y[1] - 0.045], z: [z - 0.01, z + 0.012], paint, bevel: 0.01, shade: near });
}

function buildPilaster(solid: MeshBuilder, x: number, wide: number, paint: Paint, isOurs: boolean): void {
  const middle = x + wide / 2;
  const z = GROUND + 0.05;
  solid.bar({ x: [x, x + wide], y: [0, 2.66], z: [BACK, z], paint, bevel: 0.008, shade: near });
  // The plinth, with a moulding around its top.
  const deep = z + 0.032;
  solid.bar({ x: [x - 0.03, x + wide + 0.03], y: [0, BASE], z: [BACK, deep], paint, bevel: 0.008, shade: near });
  around(solid, plinthTop, middle, wide / 2, BASE, z, paint);
  panel(solid, [x + 0.05, x + wide - 0.05], [BASE + 0.1, 2.36], paint, false, z);
  around(solid, cap, middle, wide / 2, 2.5, z, paint);
  // A gilded disc between the two mouldings of its head.
  if (isOurs) {
    const centre: Surface = { at: [middle, 2.435, z], along: RIGHT as Vec3, up: UP as Vec3 };
    buildPlate(solid, centre, { size: [0.066, 0.066], round: 0.0329, thick: 0.01, paint: GOLD });
  }
  // Bracket on both sides of the board with the name.
  const slim = wide - 0.07;
  const course: Course = { at: [middle, HEAD - 0.5 + 0.0, z - 0.012], along: RIGHT as Vec3, out: STREET as Vec3, up: UP as Vec3 };
  pull(solid, bracket, { course, cuts: [-slim / 2, slim / 2], paint, capped: true, shade: (_x, y) => 0.72 + 0.28 * Math.min(1, Math.max(0, HEAD - y) / 0.2) });
  solid.bar({ x: [x, x + wide], y: [2.6, HEAD + 0.02], z: [BACK, z - 0.006], paint, bevel: 0.006 });
}

/** A moulding on three sides of something that stands out of the front. */
function around(solid: MeshBuilder, shape: ReturnType<typeof profile>, middle: number, half: number, y: number, z: number, paint: Paint): void {
  pull(solid, shape, { course: along(middle, y, z), cuts: [(out) => -half - out, (out) => half + out], paint });
  for (const way of [-1, 1] as const) {
    pull(solid, shape, { course: { at: [middle + way * half, y, BACK], along: STREET as Vec3, out: [way, 0, 0], up: UP as Vec3 }, cuts: [0, (out) => z - BACK + out], paint });
  }
}

/** Its upper panel is flat: signs can be screwed to it. */
const UPPER: Span = [0.9, 2.46];

/** The broad post between window and door. */
function buildPier(solid: MeshBuilder, [from, to]: Span, paint: Paint): void {
  solid.bar({ x: [from, to], y: [0, 0.11], z: [BACK, GROUND + 0.04], paint, bevel: 0.01, shade: near });
  if (to - from < 0.4) return;
  panel(solid, [from + 0.05, to - 0.05], [0.15, 0.82], paint, true);
  panel(solid, [from + 0.05, to - 0.05], UPPER, paint);
}

/** Board with the name, brackets, cornice. The box of the awning is part of the cornice. */
function buildHead(shell: Shell, [from, to]: Span, { paint, name, isOurs }: Front): void {
  const { solid, casters, alphabet } = shell;
  const middle = (from + to) / 2;
  const [left, right] = [from + PILASTER, to - PILASTER];
  // It leans forward a little, so that one can read it from the pavement.
  const lean = 0.07;
  const high = BOARD[1] - BOARD[0];
  const board: Surface = { at: [middle, BOARD[0], GROUND + 0.012], along: RIGHT as Vec3, up: [0, Math.cos(Math.asin(lean / high)), lean / high] };
  const lamps = isOurs ? lampsOver([from, to]) : [];
  const light: Wear = (x, y) => {
    const bright = lamps.reduce((sum, at) => sum + 1 / (1 + ((x - at) / 0.62) ** 2), 0);
    return Math.min(1, bright * (0.3 + 0.7 * Math.max(0, (y - BOARD[0]) / high)));
  };
  const lit = (how: Paint): Paint => ({ ...how, isLamplit: true });
  const [wide, tall] = [right - left, Math.hypot(high, lean)];
  const columns = Array.from({ length: 18 }, (_, i) => (wide * (i + 1)) / 19);
  solid.panel({
    at: [left, BOARD[0], GROUND + 0.012], u: RIGHT as Vec3, v: board.up, size: [wide, tall], paint: lit(paint), wear: light,
    cuts: [columns, [0.1, 0.2, 0.3]], shade: (_x, y) => 0.7 + 0.3 * Math.min(1, (HEAD - y) / 0.16),
  });
  pull(solid, bead, { course: { ...along(middle, BOARD[0] - 0.012, GROUND) }, cuts: [-wide / 2, wide / 2], paint });
  pull(solid, cornice, {
    course: along(middle, HEAD, GROUND), paint, capped: true,
    cuts: [from - middle - 0.06, ...columns.map((x) => x - wide / 2), to - middle + 0.06], shade: (_x, y) => (y < HEAD + 0.06 ? 0.72 : 1),
  });
  casters.bar({ x: [from - 0.06, to + 0.06], y: [HEAD, HEAD + 0.22], z: [BACK, GROUND + 0.22], paint });
  // Lead keeps the rain off it.
  solid.panel({ at: [from - 0.07, HEAD + 0.216, GROUND + 0.25], u: RIGHT as Vec3, v: [0, 0.14, -0.99], size: [to - from + 0.14, 0.27], paint: { material: 'stone', ink: 'steel' } });
  if (isOurs) buildAwning(solid, [from + 0.05, to - 0.05]);
  if (!alphabet || !name) return;
  const centre = (y: number): Surface => ({ ...board, at: [middle, BOARD[0] + board.up[1] * y, GROUND + 0.012 + board.up[2] * y] });
  buildRing(solid, centre(tall / 2 - 0.004), [wide - 0.1, tall - 0.085], 0.03, 0.007, 0.0012, lit(GOLD));
  const height = 0.2;
  write(solid, alphabet, centre(tall / 2 - 0.004 - height / 2 + 0.004), {
    text: name, face: 'caprasimo', height, track: 0.07, most: wide - 0.32, paint: lit(GOLD), drop: { paint: lit(UMBER), by: [0.1, -0.1] }, lift: 0.002, wear: light,
  });
}

/** Where the lamps over the name hang: one for every two and a half metres. fittings.ts puts them there. */
export function lampsOver([from, to]: Span): number[] {
  const count = Math.max(1, Math.round((to - from) / 2.6));
  return Array.from({ length: count }, (_, i) => from + ((to - from) * (i + 0.5)) / count);
}

/** Wound up in its box: what one sees is the lath with its striped edge. */
function buildAwning(solid: MeshBuilder, [from, to]: Span): void {
  const light: Paint = { material: 'fabric_oat', ink: 'paper' };
  const dark: Paint = { material: 'fabric_oat', ink: 'teal' };
  const z = GROUND + 0.196;
  const y = HEAD + 0.068;
  const scallop = 0.147;
  const count = Math.round((to - from) / scallop);
  const wide = (to - from) / count;
  for (let i = 0; i < count; i++) {
    const start = from + i * wide;
    for (const way of [1, -1] as const) {
      const point = (x: number, high: number) => solid.vertex([x, high, z + way * 0.0008], [0, 0, way], way === 1 ? 1 : 0.6, [x, high], i % 2 === 0 ? light : dark);
      const top = [point(start, y), point(start + wide, y)] as const;
      const low = Array.from({ length: 7 }, (_, k) => {
        const t = k / 6;
        return point(start + wide * t, y - 0.03 - 0.034 * Math.sin(Math.PI * t) ** 0.7);
      });
      for (let k = 1; k < low.length; k++) {
        const [a, b] = [low[k - 1] as number, low[k] as number];
        if (way === 1) solid.triangle(top[0], a, b);
        else solid.triangle(top[0], b, a);
      }
      const last = low.at(-1) as number;
      if (way === 1) solid.triangle(top[0], last, top[1]);
      else solid.triangle(top[0], top[1], last);
    }
  }
  solid.bar({ x: [from, to], y: [y - 0.006, y + 0.018], z: [z - 0.014, z + 0.012], paint: { material: 'wood_oak' }, bevel: 0.005 });
}

/** A slab that two hundred thousand feet have hollowed, and before it a mat of tiles in the pavement. */
function buildStep(solid: MeshBuilder, [from, to]: Span, isOurs: boolean): void {
  const [left, right] = [from - 0.14, to + 0.14];
  const [middle, half] = [(from + to) / 2, (right - left) / 2];
  const z = OUTER + 0.3;
  const hollow = (x: number) => 0.009 * Math.max(0, 1 - ((x - middle) / (half * 0.72)) ** 2);
  const stone: Paint = { material: 'stone', ink: 'sand' };
  const columns = Array.from({ length: 13 }, (_, i) => left + ((right - left) * i) / 12);
  const rows = [[BACK, 0, 1], [z - 0.02, 0, 1], [z - 0.004, -0.004, 0.7], [z, -0.013, 0]] as const;
  const numbers = rows.map(([deep, down, up]) => columns.map((x) => solid.vertex([x, 0.013 + down - hollow(x) * (deep > z - 0.03 ? 1 : 0.7), deep], [0, up, Math.sqrt(1 - up * up)], deep < OUTER ? 0.6 : 1, [x, deep], stone)));
  for (let r = 1; r < numbers.length; r++) {
    for (let i = 1; i < columns.length; i++) {
      const [a, b] = [numbers[r - 1] as number[], numbers[r] as number[]];
      solid.quad(b[i - 1] as number, b[i] as number, a[i] as number, a[i - 1] as number);
    }
  }
  if (!isOurs) return;
  // Tiles let into the pavement, held by a rim of stone: level with it, so that nobody stumbles.
  const [x, deep]: [Span, Span] = [[from - 0.06, to + 0.06], [z + 0.012, z + 0.8]];
  const rim = 0.085;
  const inner: [Span, Span] = [[x[0] + rim, x[1] - rim], [deep[0] + rim, deep[1] - rim]];
  const level = (a: Span, b: Span, paint: Paint, y: number, shade?: Shade) => solid.face({ axis: 1, sign: 1, at: y, x: a, z: b, paint, grain: a[1] - a[0] > b[1] - b[0] ? 0 : 2, shade });
  // The joint around the stones, filled with forty years of street.
  level([x[0] - 0.007, x[1] + 0.007], [deep[0] - 0.005, deep[1] + 0.007], { material: 'stone', ink: 'cocoa' }, 0.0012, () => 0.6);
  const block = (a: Span, b: Span, tone: number) => level(a, b, { material: 'stone', ink: 'sand', second: 'steel', mix: tone }, 0.0024);
  const third = (inner[0][1] - inner[0][0]) / 3;
  for (const [k, end] of [[deep[0], inner[1][0]], [inner[1][1], deep[1]]].entries()) {
    for (let i = 0; i < 3; i++) block([inner[0][0] + i * third + 0.002, inner[0][0] + (i + 1) * third - 0.002], end as Span, 0.2 + 0.12 * ((i + k) % 3));
  }
  for (const side of [[x[0], inner[0][0]], [inner[0][1], x[1]]] as Span[]) {
    block(side, [deep[0], (deep[0] + deep[1]) / 2 - 0.002], 0.3);
    block(side, [(deep[0] + deep[1]) / 2 + 0.002, deep[1]], 0.22);
  }
  level(inner[0], inner[1], { material: 'tile', ink: 'bottle' }, 0.0024);
  const field: [Span, Span] = [[inner[0][0] + 0.045, inner[0][1] - 0.045], [inner[1][0] + 0.045, inner[1][1] - 0.045]];
  // Whole tiles only, each a little apart from the next.
  const [across, down] = [5, 3];
  const [wide, long] = [(field[0][1] - field[0][0]) / across, (field[1][1] - field[1][0]) / down];
  for (let i = 0; i < across * down; i++) {
    const [column, row] = [i % across, Math.floor(i / across)];
    const [a, b] = [field[0][0] + column * wide, field[1][0] + row * long];
    // One was replaced, and nobody had quite the same white.
    const paint: Paint = { material: 'ceramic', ink: i % 2 === 1 ? 'teal' : i === 12 ? 'milk' : 'paper' };
    level([a + 0.0015, a + wide - 0.0015], [b + 0.0015, b + long - 0.0015], paint, 0.0036);
  }
}

/** Enamel over the door. */
function buildNumber({ solid, alphabet }: Shell, x: number, y: number, number: string): void {
  const plate: Surface = { at: [x, y, GROUND + 0.002], along: RIGHT as Vec3, up: UP as Vec3 };
  buildPlate(solid, plate, { size: [0.2, 0.15], round: 0.03, thick: 0.007, paint: { material: 'enamel_sign' }, line: { paint: { material: 'enamel_paper' }, inset: 0.01, wide: 0.004 } });
  if (alphabet) write(solid, alphabet, { ...plate, at: [x, y - 0.037, GROUND + 0.009] }, { text: number, face: 'caprasimo', height: 0.074, paint: { material: 'enamel_paper' } });
}

/** Boards that somebody nailed across a window in a hurry. */
export function boardUp(solid: MeshBuilder, { span: [from, to], opening: { sill, top } }: Gap): void {
  const count = Math.round((top - sill) / 0.24);
  const board = profile([[0, -0.08], [0.02, -0.08], [0.024, -0.076], [0.024, 0.076], [0.02, 0.08], [0, 0.08]]);
  for (let i = 0; i < count; i++) {
    const tilt = (((i * 37 + 11) % 17) / 17 - 0.5) * 0.05;
    const y = sill + ((top - sill) * (i + 0.5)) / count;
    const line: Vec3 = [Math.cos(tilt), Math.sin(tilt), 0];
    const course: Course = { at: [(from + to) / 2 + ((i % 3) - 1) * 0.03, y, GROUND + 0.053 + (i % 2) * 0.001], along: line, out: STREET as Vec3, up: [-line[1], line[0], 0] };
    const half = (to - from) / 2 + 0.07 + ((i * 5) % 3) * 0.02;
    pull(solid, board, { course, cuts: [-half, half], paint: { material: 'wood_pine', ink: i % 3 === 1 ? 'clay' : 'sand' }, capped: true });
    for (const side of [-1, 1]) {
      for (const by of [-0.04, 0.035]) {
        buildNail(solid, course, [side * (half - 0.05), by], 0.006, 0.0252, IRON);
      }
    }
  }
}
