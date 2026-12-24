/**
 * The yard as it is until it is ours: flagstones, walls that Dot whitewashed because the sun never gets down here, the shut
 * gate of the loading bay with a wicket chalked on it, and over the walls what belongs to other people. It is seen from
 * the back room, through the door and the small window, so nothing here looks to the lane or has a back.
 */
import { rooms, walls } from '../../data/index';
import type { Opening } from '../../data/types';
import type { Shell } from './front';
import type { MeshBuilder, Paint, Range, Shade, Vec3, Wear } from './mesh';
import { profile, pull } from './moulding';
import { FLAGS, LINE } from './yardthings';

/** Heights of its walls. */
const LEFT = 2.05;
const REAR = 2.72;
const RIGHT = 3.1;
const LOFT = 5.6;
/** The net loft begins this far down the yard. */
const LOFT_FROM = -12;
/** Up to here the whitewash goes: as far as one gets with a brush from a crate. */
const LIME = 2.16;
/** The roof of the loading bay rises away from us, up to its ridge. */
const RIDGE = { y: 4.75, away: 3.7 } as const;

const { x: [x0, x1], z: [z0, z1] } = rooms.get('yard');
/** The gate stands where one will walk through to the loading bay one day. */
const GATE = walls.get('yard_rear').openings.find(({ id }) => id === 'yard_bay') as Opening;

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** Even noise for paint that somebody put on by hand. */
const uneven = (a: number, b: number) => 0.5 + 0.25 * Math.sin(a * 2.7 + 1.3 * Math.sin(b * 1.9)) + 0.25 * Math.sin(b * 4.1 + a * 1.3);
const steps = ([from, to]: Range, count: number) => Array.from({ length: count - 1 }, (_, i) => from + ((to - from) * (i + 1)) / count);

const LIMED: Paint = { material: 'brick', ink: 'paper', second: 'clay', isWorn: true };
const BRICK: Paint = { material: 'brick', ink: 'clay', second: 'soot', isWorn: true };
const STONE: Paint = { material: 'stone', ink: 'sand', second: 'moss', isWorn: true };
const TILES: Paint = { material: 'roof_tile', ink: 'clay', second: 'moss', isWorn: true };
const TAR: Paint = { material: 'clapboard', ink: 'soot' };
const IRON: Paint = { material: 'iron_old' };

export function buildYard({ solid }: Shell): void {
  layFlags(solid);
  buildLeft(solid);
  buildRear(solid);
  buildGate(solid);
  buildRight(solid);
  tieLine(solid);
}

/** Dark along the walls and green where nobody treads; pale on the way from the door to the gate. */
function layFlags(mesh: MeshBuilder): void {
  const beside = (x: number, z: number) => Math.min(x - x0, x1 - x, z - z0, z1 - z);
  const path = (x: number, z: number) => {
    const t = Math.min(1, Math.max(0, (z1 - z) / (z1 - z0)));
    return Math.abs(x - (1 + 3 * smooth(0.1, 0.9, t)));
  };
  const wear: Wear = (x, _y, z) => 0.08 + 0.72 * (1 - smooth(0, 0.45, beside(x, z))) * (0.6 + 0.4 * uneven(x * 2, z * 2)) + 0.24 * smooth(0.4, 1.3, path(x, z)) * uneven(x, z);
  mesh.face({
    axis: 1, sign: 1, at: FLAGS, x: [x0 - 0.02, x1 + 0.02], z: [z0 - 0.02, z1 + 0.4], paint: { material: 'paving', ink: 'sand', second: 'moss', isWorn: true },
    cuts: { x: [0.12, 0.3, ...steps([x0, x1], 14), 7.7, 7.88], z: [-14.88, -14.7, ...steps([z0, z1], 9)] }, wear, shade: (x, _y, z) => 0.5 + 0.5 * smooth(0, 1.1, beside(x, z)),
  });
  // The gully: everything runs down to it, also the football.
  const [x, z] = [4.3, -12.3];
  mesh.bar({ x: [x - 0.2, x + 0.2], y: [FLAGS - 0.02, FLAGS + 0.006], z: [z - 0.2, z + 0.2], paint: { material: 'stone', ink: 'steel' }, bevel: 0.006, shade: () => 0.7 });
  for (let i = 0; i < 6; i++) mesh.bar({ x: [x - 0.145, x + 0.145], y: [FLAGS, FLAGS + 0.011], z: [z - 0.135 + i * 0.048, z - 0.115 + i * 0.048], paint: { ...IRON, ink: 'ink' }, bevel: 0.003 });
}

/** Darker at the foot and in the corners. */
const wallShade = (along: (x: number, z: number) => number): Shade => (x, y, z) => (0.55 + 0.45 * smooth(0, 1.3, y)) * (0.6 + 0.4 * smooth(0, 1.2, along(x, z)));
/** Whitewash: gone at the foot where rain splashes, thin where the brush came to its end, and in flakes between. */
const limeWear: Wear = (x, y, z) => {
  const along = x + z;
  const foot = 0.75 * (1 - smooth(0.05, 0.5 + 0.18 * uneven(along * 1.4, 2), y));
  const upper = smooth(LIME - 0.12 - 0.1 * uneven(along * 2.2, 5), LIME + 0.04, y);
  return Math.min(1, Math.max(foot, upper, 0.2 * uneven(along * 1.7, y * 2.3) ** 3));
};
const courses = [0.12, 0.3, 0.45, 0.6, 0.9, 1.3, 1.7, 1.95, LIME - 0.1, LIME - 0.04, LIME + 0.02, 2.4];

/** A row of stones on top of a wall, each a little out of line. */
function buildCoping(mesh: MeshBuilder, axis: 0 | 2, [from, to]: Range, across: Range, y: number, long = 0.62): void {
  const count = Math.round((to - from) / long);
  const each = (to - from) / count;
  for (let i = 0; i < count; i++) {
    const lift = 0.006 * Math.sin(i * 2.4);
    const line: Range = [from + i * each + 0.004, from + (i + 1) * each - 0.004];
    const aside = 0.006 * Math.sin(i * 1.7 + 1);
    const deep: Range = [across[0] + aside, across[1] + aside];
    mesh.bar({ ...(axis === 0 ? { x: line, z: deep } : { x: deep, z: line }), y: [y + lift, y + 0.075 + lift], paint: STONE, bevel: 0.014, wear: (x, _y, z) => 0.2 + 0.5 * uneven(x * 3 + i, z * 3) });
  }
}

/** The wall to the neighbour, and what looks over it: the end of his wash-house, and its chimney. */
function buildLeft(mesh: MeshBuilder): void {
  mesh.face({ axis: 0, sign: 1, at: x0, grain: 2, y: [FLAGS, LEFT], z: [z0 - 0.02, z1 + 0.02], paint: LIMED, cuts: { y: courses, z: steps([z0, z1], 10) }, wear: limeWear, shade: wallShade((_x, z) => Math.min(z - z0, z1 - z)) });
  buildCoping(mesh, 2, [z0, z1], [x0 - 0.3, x0 + 0.05], LEFT);
  // Beyond the wall.
  const plaster: Paint = { material: 'plaster', ink: 'sand', second: 'cocoa', isWorn: true };
  const [near, far, eaves, ridge] = [-10.2, -14.2, 2.9, 4.5];
  const middle = (near + far) / 2;
  const at = -1.4;
  const wall = [[near, 1.6], [near, eaves], [middle, ridge], [far, eaves], [far, 1.6]] as const;
  const points = wall.map(([z, y]) => mesh.vertex([at, y, z], [1, 0, 0], 0.9, [-z, y], plaster, 0.1 + 0.5 * smooth(0.6, 0, Math.min(ridge - y, 0.6))));
  for (let i = 2; i < points.length; i++) mesh.triangle(points[0] as number, points[i] as number, points[i - 1] as number);
  const verge = 0.12;
  for (const [end, way] of [[near, 1], [far, -1]] as const) {
    const [dz, dy] = [end + way * verge - middle, eaves - verge * 0.8 - ridge];
    const length = Math.hypot(dz, dy);
    const v: Vec3 = [0, dy / length, dz / length];
    // Down the slope, and as wide as it takes to leave the picture.
    mesh.panel({ at: [way === 1 ? at + verge : at + verge - 3, ridge + 0.05, middle], u: [-way, 0, 0], v, size: [3, length], paint: TILES, cuts: [steps([0, 3], 3), steps([0, length], 4)], wear: (x, y, z) => 0.15 + 0.4 * uneven(x * 2, y * 2 + z) });
    mesh.panel({ at: way === 1 ? [at + verge, ridge + 0.05, middle] : [at + verge, eaves - verge * 0.8 + 0.05, end - verge], u: way === 1 ? v : [0, -v[1], -v[2]], v: way === 1 ? [0, -v[2], v[1]] : [0, v[2], -v[1]], size: [length, 0.09], paint: { material: 'wood_paint_milk' }, shade: () => 0.8 });
  }
  buildChimney(mesh, [at - 1, -11.2], 5.35, 2);
}

function buildChimney(mesh: MeshBuilder, [x, z]: readonly [number, number], top: number, pots: number): void {
  mesh.bar({ x: [x - 0.34, x + 0.34], y: [2.6, top - 0.12], z: [z - 0.24, z + 0.24], paint: BRICK, bevel: 0.01, wear: (_x, y) => 0.2 + 0.4 * smooth(top - 1, top, y) });
  mesh.bar({ x: [x - 0.4, x + 0.4], y: [top - 0.12, top], z: [z - 0.3, z + 0.3], paint: BRICK, bevel: 0.015, wear: () => 0.6 });
  const pot = profile([[0.1, 0], [0.105, 0.05], [0.085, 0.07], [0.078, 0.34], [0.094, 0.36], [0.094, 0.4], [0.05, 0.4]]);
  for (let i = 0; i < pots; i++) buildRound(mesh, pot, [x + (i - (pots - 1) / 2) * 0.32, top, z], { material: 'brick', ink: 'apricot' });
}

/** A profile turned round an upright line. */
function buildRound(mesh: MeshBuilder, { parts }: ReturnType<typeof profile>, [x, y, z]: Vec3, paint: Paint, sides = 10): void {
  for (const [a, b] of parts) {
    const rows = Array.from({ length: sides + 1 }, (_, i) => {
      const turn = (i / sides) * 2 * Math.PI;
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      return [a, b].map(({ out, up, normal }) => mesh.vertex([x + c * out, y + up, z + s * out], [c * normal[0], normal[1], s * normal[0]], 0.9, [turn * out, up], paint)) as [number, number];
    });
    for (let i = 1; i < rows.length; i++) {
      const [[low, high], [nextLow, nextHigh]] = [rows[i - 1], rows[i]] as [[number, number], [number, number]];
      mesh.quad(low, high, nextHigh, nextLow);
    }
  }
}

/** The back of the loading bay: whitewash, a gutter, tiles. */
function buildRear(mesh: MeshBuilder): void {
  const { from, to, top } = GATE;
  mesh.face({
    axis: 2, sign: 1, at: z0, x: [x0 - 0.02, x1 + 0.02], y: [FLAGS, REAR], paint: LIMED, holes: [{ x: [from, to], y: [FLAGS, top] }],
    cuts: { x: steps([x0, x1], 16), y: courses }, wear: limeWear, shade: wallShade((x) => Math.min(x - x0, x1 - x)),
  });
  // Under the eaves: a board, and the gutter that fills the butt.
  mesh.bar({ x: [x0 - 0.3, x1], y: [REAR - 0.14, REAR + 0.04], z: [z0, z0 + 0.03], paint: { material: 'wood_paint_milk', ink: 'bottle' }, bevel: 0.004, shade: () => 0.7 });
  const half = profile(Array.from({ length: 8 }, (_, i): [number, number] => [0.055 * Math.cos((i / 7) * Math.PI - Math.PI) * -1, 0.055 * Math.sin((i / 7) * Math.PI - Math.PI)]).toReversed());
  pull(mesh, half, { course: { at: [x0 - 0.3, REAR + 0.03, z0 + 0.09], along: [1, 0, 0], out: [0, 0, 1], up: [0, 1, 0] }, cuts: [0, x1 - x0 + 0.3], paint: { ...IRON, ink: 'bottle' } });
  mesh.bar({ x: [x0 - 0.3, x1], y: [REAR + 0.022, REAR + 0.036], z: [z0 + 0.14, z0 + 0.152], paint: { ...IRON, ink: 'bottle' }, bevel: 0.003 });
  const slope = Math.hypot(RIDGE.y - REAR, RIDGE.away);
  const v: Vec3 = [0, (RIDGE.y - REAR) / slope, -RIDGE.away / slope];
  mesh.panel({
    at: [x0 - 1, REAR + 0.045, z0 + 0.1], u: [1, 0, 0], v, size: [x1 - x0 + 2, slope], paint: TILES, cuts: [steps([0, x1 - x0 + 2], 12), steps([0, slope], 6)],
    wear: (x, y) => 0.12 + 0.45 * (1 - smooth(0, 0.7, y - REAR)) * uneven(x * 2, y) + 0.22 * uneven(x * 1.3, y * 3) ** 2,
  });
  mesh.bar({ x: [x0 - 1, x1 + 1], y: [RIDGE.y, RIDGE.y + 0.13], z: [z0 - RIDGE.away - 0.05, z0 - RIDGE.away + 0.18], paint: { ...TILES, ink: 'cocoa' }, bevel: 0.05, wear: (x) => 0.3 * uneven(x * 3, 1) });
  buildChimney(mesh, [6.15, z0 - RIDGE.away - 0.35], 5.9, 1);
}

/** Two leaves of boards that nobody has opened since the ferry stopped, and three stumps in chalk: a small goal for a long summer. */
function buildGate(mesh: MeshBuilder): void {
  const { from, to, top } = GATE;
  const teal: Paint = { material: 'wood_paint_milk', ink: 'teal', second: 'oak', isWorn: true };
  const deep = z0 - 0.09;
  // The hole: its sides, and a beam over it.
  for (const [at, sign] of [[from, 1], [to, -1]] as const) mesh.face({ axis: 0, sign, at, grain: 2, y: [FLAGS, top], z: [deep - 0.05, z0], paint: LIMED, wear: limeWear, cuts: { y: courses }, shade: () => 0.62 });
  mesh.bar({ x: [from - 0.16, to + 0.16], y: [top - 0.01, top + 0.17], z: [z0 - 0.12, z0 + 0.018], paint: { material: 'wood_beam', ink: 'walnut' }, bevel: 0.01 });
  mesh.bar({ x: [from - 0.02, to + 0.02], y: [FLAGS - 0.02, FLAGS + 0.05], z: [deep - 0.05, z0 + 0.06], paint: STONE, bevel: 0.012, wear: () => 0.3 });
  const middle = (from + to) / 2;
  const wear: Wear = (x, y) => 0.05 + 0.6 * (1 - smooth(0.05, 0.4 + 0.12 * uneven(x * 5, 1), y)) + 0.4 * Math.exp(-(((x - middle - 0.08) / 0.16) ** 2) - ((y - 1.06) / 0.14) ** 2) + 0.1 * uneven(x * 7, y);
  // Dark behind the joints of the boards.
  mesh.face({ axis: 2, sign: 1, at: deep - 0.032, x: [from, to], y: [FLAGS, top], paint: { material: 'wood_paint_milk', ink: 'ink' }, shade: () => 0.3 });
  const boards = 11;
  for (const [a, b] of [[from + 0.012, middle - 0.004], [middle + 0.004, to - 0.012]] as const) {
    const wide = (b - a) / boards;
    for (let i = 0; i < boards; i++) mesh.bar({ x: [a + i * wide + 0.001, a + (i + 1) * wide - 0.001], y: [FLAGS + 0.06, top - 0.015 + 0.004 * Math.sin(i * 2.1)], z: [deep - 0.03, deep], paint: teal, bevel: 0.005, along: 1, wear, shade: (_x, y) => 0.6 + 0.4 * smooth(top, top - 0.4, y) });
    const outer = a < middle - 1 ? a : b;
    const way = outer === a ? 1 : -1;
    for (const y of [0.42, 1.86]) {
      mesh.bar({ x: way === 1 ? [a, a + 0.92] : [b - 0.92, b], y: [y - 0.026, y + 0.026], z: [deep - 0.002, deep + 0.008], paint: IRON, bevel: 0.003 });
      mesh.bar({ x: way === 1 ? [a - 0.012, a + 0.02] : [b - 0.02, b + 0.012], y: [y - 0.045, y + 0.045], z: [deep - 0.002, deep + 0.026], paint: IRON, bevel: 0.006 });
      for (const share of [0.25, 0.55, 0.85]) {
        const x = outer + way * 0.92 * share;
        mesh.bar({ x: [x - 0.009, x + 0.009], y: [y - 0.009, y + 0.009], z: [deep + 0.006, deep + 0.013], paint: IRON, bevel: 0.003 });
      }
    }
  }
  // A hasp and a padlock.
  mesh.bar({ x: [middle - 0.09, middle + 0.09], y: [1.135, 1.17], z: [deep, deep + 0.012], paint: IRON, bevel: 0.004 });
  mesh.bar({ x: [middle - 0.028, middle + 0.028], y: [1.045, 1.11], z: [deep + 0.012, deep + 0.032], paint: { material: 'brass' }, bevel: 0.006 });
  // The wicket, and how it stood when somebody was called in for tea.
  const chalk: Paint = { material: 'chalk' };
  const stroke = (a: readonly [number, number], b: readonly [number, number], wide = 0.012) => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const length = Math.hypot(dx, dy);
    const [nx, ny] = [(-dy / length) * (wide / 2), (dx / length) * (wide / 2)];
    const corner = (x: number, y: number) => mesh.vertex([x, y, deep + 0.0016], [0, 0, 1], 0.9, [x, y], chalk);
    mesh.quad(corner(a[0] - nx, a[1] - ny), corner(b[0] - nx, b[1] - ny), corner(b[0] + nx, b[1] + ny), corner(a[0] + nx, a[1] + ny));
  };
  const x = from + 0.76;
  for (const [i, lean] of [[-1, 0.012], [0, -0.006], [1, 0.004]] as const) stroke([x + i * 0.095, 0.08], [x + i * 0.095 + lean, 0.745 + 0.012 * i], 0.015);
  stroke([x - 0.125, 0.765], [x - 0.004, 0.772], 0.015);
  stroke([x + 0.012, 0.768], [x + 0.135, 0.777], 0.015);
  for (let i = 0; i < 9; i++) {
    const [group, at] = [Math.floor(i / 5), i % 5];
    const start = x + 0.3 + group * 0.2;
    if (at < 4) stroke([start + at * 0.034, 1.42], [start + at * 0.034 + 0.008, 1.53], 0.009);
    else stroke([start - 0.02, 1.44], [start + 0.13, 1.515], 0.009);
  }
}

/** The back of the tailor's workroom, and the net loft: tarred boards, a hatch high up, and a beam to pull the nets in on. */
function buildRight(mesh: MeshBuilder): void {
  mesh.face({ axis: 0, sign: -1, at: x1, grain: 2, y: [FLAGS, RIGHT], z: [LOFT_FROM, z1 + 0.02], paint: LIMED, cuts: { y: courses, z: steps([LOFT_FROM, z1], 4) }, wear: limeWear, shade: wallShade((_x, z) => z1 - z) });
  buildCoping(mesh, 2, [LOFT_FROM, z1], [x1 - 0.05, x1 + 0.3], RIGHT, 0.66);
  const wide = 0.17;
  const rows = Math.round(LOFT / wide);
  const [from, to] = [z0 - 3, LOFT_FROM];
  const hatch = { z: [-14.1, -13.1] as Range, y: [3.25, 4.75] as Range };
  // Weatherboard: every board stands out over the one below it.
  const lap = profile(Array.from({ length: rows }, (_, i): [number, number][] => [[0.026, FLAGS + i * wide], [0.008, FLAGS + (i + 1) * wide]]).flat());
  pull(mesh, lap, {
    course: { at: [x1, 0, 0], along: [0, 0, 1], out: [-1, 0, 0], up: [0, 1, 0] }, cuts: [from, z0, z0 + 0.5, -13.6, -12.6, to], paint: TAR,
    shade: (_x, y, z) => (0.5 + 0.5 * smooth(0, 1.2, y)) * (0.62 + 0.38 * smooth(z0, z0 + 1, z)) * (((y - FLAGS) / wide) % 1 > 0.5 ? 0.7 : 1),
  });
  mesh.bar({ x: [x1 - 0.045, x1 + 0.1], y: [FLAGS, LOFT + 0.05], z: [to - 0.02, to + 0.1], paint: { ...TAR, ink: 'walnut' }, bevel: 0.008 });
  mesh.bar({ x: [x1 - 0.2, x1 + 0.1], y: [LOFT, LOFT + 0.12], z: [from, to + 0.2], paint: { material: 'wood_paint_milk', ink: 'oat' }, bevel: 0.012 });
  const [a, b] = hatch.z;
  const [low, high] = hatch.y;
  const trim: Paint = { material: 'wood_paint_milk', ink: 'oat', second: 'oak', isWorn: true };
  const out = (deep: number): Range => [x1 - deep, x1];
  for (let i = 0; i < 6; i++) mesh.bar({ x: out(0.05), y: [low, high], z: [a + ((b - a) * i) / 6 + 0.001, a + ((b - a) * (i + 1)) / 6 - 0.001], paint: { ...trim, ink: 'mustard' }, bevel: 0.005, wear: (_x, y) => 0.15 + 0.35 * (1 - smooth(low, low + 0.5, y)) });
  for (const [z, y] of [[[a - 0.09, a], [low - 0.09, high + 0.09]], [[b, b + 0.09], [low - 0.09, high + 0.09]], [[a, b], [high, high + 0.09]], [[a - 0.12, b + 0.12], [low - 0.1, low]]] as [Range, Range][]) {
    mesh.bar({ x: out(0.07), y, z, paint: trim, bevel: 0.008, wear: () => 0.12 });
  }
  const middle = (a + b) / 2;
  mesh.bar({ x: [x1 - 1.05, x1], y: [high + 0.18, high + 0.32], z: [middle - 0.06, middle + 0.06], paint: { material: 'wood_beam', ink: 'cocoa' }, bevel: 0.012 });
  mesh.bar({ x: [x1 - 0.93, x1 - 0.83], y: [high + 0.03, high + 0.2], z: [middle - 0.022, middle + 0.022], paint: IRON, bevel: 0.015 });
  // The rope is tied up where no child reaches it.
  mesh.bar({ x: [x1 - 0.888, x1 - 0.872], y: [low - 0.55, high + 0.06], z: [middle - 0.008, middle + 0.008], paint: { material: 'canvas', ink: 'sand' }, bevel: 0.006 });
  mesh.bar({ x: [x1 - 0.905, x1 - 0.855], y: [low - 0.64, low - 0.54], z: [middle - 0.014, middle + 0.014], paint: IRON, bevel: 0.012 });
}

/** The washing line goes on from the piece to a hook in each wall. */
function tieLine(mesh: MeshBuilder): void {
  const z = z0 + LINE.fromRear - 0.014;
  const rope = profile(Array.from({ length: 6 }, (_, i): [number, number] => [0.0042 * Math.cos((i / 5) * 2 * Math.PI - Math.PI), 0.0042 * Math.sin((i / 5) * 2 * Math.PI - Math.PI)]));
  const [from, to] = LINE.x;
  for (const [a, b] of [[[x0, 2.02], [from, LINE.y[0]]], [[to, LINE.y[1]], [x1 - 0.03, 2.14]]] as const) {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const length = Math.hypot(dx, dy);
    pull(mesh, rope, { course: { at: [a[0], a[1], z], along: [dx / length, dy / length, 0], out: [0, 0, 1], up: [-dy / length, dx / length, 0] }, cuts: [0, length], paint: { material: 'canvas' } });
  }
}
