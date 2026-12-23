/** What the street runs down to: the quay with its crane rails, the pier of the ferry, the lighthouse on its rock, and the land across the bay. */
import type { PlaceId } from '../../data/types';
import { SEA } from '../sky/sea';
import { along, floor, WORLD } from './ground';
import { levelAt, LOW, QUAY, WATER } from './lie';
import { dice } from './parts';
import type { Paint, Point, Range, Writer } from './writer';
import { nth } from './nth';

const DEEP = SEA - 0.8;
const lerp = (from: number, to: number, share: number) => from + (to - from) * share;

export function buildHarbour(w: Writer, awake: ReadonlySet<PlaceId>): void {
  w.on(WORLD, () => {
    buildQuay(w);
    buildPier(w);
    buildLighthouse(w, awake.has('lighthouse'));
    buildCoast(w);
  });
}

function buildQuay(w: Writer): void {
  const setts: Paint = { material: 'cobble', ink: 'steel', second: 'soot', faded: (x, _y, z) => 0.2 + 0.3 * dice(Math.round(x / 3) + Math.round(z / 3) * 3), open: 1 };
  const xs = along([QUAY, WATER + 0.7], 3);
  floor(w, xs, along([-34, 46], 4), () => LOW, setts);
  // Beside the last houses the ground follows the street.
  const yard: Paint = { ...setts, material: 'asphalt', ink: 'steel' };
  floor(w, along([QUAY, -36.5], 2), along([12, 46], 4), (x) => levelAt(x) - 0.02, yard);
  floor(w, along([QUAY, -31], 2), along([-34, 0.5], 4), (x) => levelAt(x) - 0.02, yard);

  const edge: Paint = { material: 'stone', ink: 'sand', second: 'soot', faded: 0.2 };
  for (const [from, to] of pairs(along([-34, 46], 2.4))) {
    const own = { ...edge, faded: 0.15 + 0.25 * dice(from) };
    w.box([WATER, WATER + 0.8], [LOW - 0.35, LOW + 0.06], [from + 0.01, to - 0.01], own, { chamfer: 0.04, back: true, bottom: false });
  }
  // The wall stands in the water: green up to the line of the tide.
  const wall: Paint = { material: 'ashlar', ink: 'steel', second: 'bottle', faded: (_x, y) => (y < SEA + 0.4 ? 0.85 : 0.15), open: 0.8 };
  w.surface(20, 4, (i, j) => [WATER + 0.12, nth([DEEP, SEA + 0.35, SEA + 0.6, LOW - 0.3], j), lerp(-34, 46, i / 19)], wall, { normal: () => [-1, 0, 0], uv: ([, y, z]) => [z, y] });
  // Two rails for the crane.
  for (const x of [WATER + 2.1, WATER + 6.3]) w.box([x - 0.05, x + 0.05], [LOW - 0.02, LOW + 0.03], [-20, 40], { material: 'steel', second: 'clay', faded: 0.6 });
}

const pairs = (places: readonly number[]): [number, number][] => places.slice(1).map((place, i) => [nth(places, i), place]);

/** A deck of planks on piles, and on it the house where one waited for the ferry. */
function buildPier(w: Writer): void {
  const [x0, x1]: Range = [-104, WATER];
  const [z0, z1]: Range = [17, 23.5];
  const deck = LOW + 0.05;
  const planks: Paint = { material: 'wood_pine', ink: 'sand', second: 'steel', faded: (x) => 0.45 + 0.3 * dice(Math.round(x)), grain: 'd' };
  floor(w, along([x0, x1], 4), [z0, 19, 21.5, z1], () => deck, planks);
  const beam: Paint = { material: 'wood_pine', ink: 'walnut', second: 'soot', faded: 0.4 };
  w.shape([[x0, deck - 0.45, z0], [x0, deck, z0], [x1, deck, z0], [x1, deck - 0.45, z0]], beam);
  for (let x = x0 + 0.6; x < x1; x += 5) {
    for (const z of [z0 + 0.2, z1 - 0.2]) w.tube([[x, DEEP, z], [x, deck + (z < 20 ? 0.9 : 0), z]], 0.17, 6, { ...beam, faded: (_x, y) => (y < SEA + 0.5 ? 0.9 : 0.35) }, true);
    w.tube([[x, SEA + 0.2, z0 + 0.2], [x + 4.6, deck - 0.4, z0 + 0.2]], 0.07, 4, beam);
  }
  // White with a flat roof and one long window: the year it was built people still believed in the crossing.
  const plaster: Paint = { material: 'plaster', ink: 'milk', second: 'steel', faded: (x, y) => 0.12 + 0.3 * Math.max(0, 1 - (y - deck) / 1.4) + 0.1 * dice(Math.round(x)) };
  const house: [Range, Range] = [[-97, -80], [19.4, 23.2]];
  const roof = deck + 3.3;
  w.box(house[0], [deck, roof], house[1], plaster, { back: true });
  w.box([house[0][0] - 0.7, house[0][1] + 1.6], [roof, roof + 0.28], [house[1][0] - 1.4, house[1][1] + 0.2], { material: 'plaster', ink: 'sky', second: 'steel', faded: 0.3 }, { back: true });
  const front = house[1][0] - 0.03;
  const facing = (x: Range, y: Range, paint: Paint, d = front): void => w.shape([[x[1], y[0], d], [x[0], y[0], d], [x[0], y[1], d], [x[1], y[1], d]], paint);
  facing([-95.8, -86.5], [deck + 1.0, deck + 2.4], { material: 'pane', ink: 'navy', second: 'sky', faded: 0.35 });
  for (let x = -95.8; x < -86; x += 1.55) facing([x - 0.05, x + 0.05], [deck + 1, deck + 2.4], { material: 'wood_paint_milk', ink: 'milk' }, front - 0.02);
  facing([-85.4, -83.6], [deck, deck + 2.3], { material: 'wood_paint_milk', ink: 'sea' });
  for (const x of [-79, -98.2]) w.tube([[x, deck, 18.2], [x, roof, 18.2]], 0.07, 5, { material: 'steel_dark' });
  // The end wall looks to the town.
  w.shape([[house[0][1] + 0.02, deck + 1, 22.4], [house[0][1] + 0.02, deck + 1, 20.2], [house[0][1] + 0.02, deck + 2.4, 20.2], [house[0][1] + 0.02, deck + 2.4, 22.4]], { material: 'pane', ink: 'navy', second: 'sky', faded: 0.35 });
  w.tube([[-82, roof, 21.5], [-82, roof + 5.5, 21.5]], [0.07, 0.03], 5, { material: 'wood_paint_milk', ink: 'milk' }, true);
  // Its ramp hangs from two posts, pulled up for good.
  for (const z of [18.2, 22.4]) w.tube([[x0 + 1.4, DEEP, z], [x0 + 1.4, deck + 5, z]], 0.2, 6, { material: 'rust', ink: 'steel', second: 'clay', faded: 0.55 }, true);
  w.block([x0 - 1.6, deck + 1.7, 20.3], [6, 0.25, 3.8], [0, 0, -34], { material: 'rust', ink: 'steel', second: 'clay', faded: 0.6 });
}

/** Where the lighthouse stands. */
export const LIGHTHOUSE = { x: -168, z: 21.5, foot: SEA + 3.2, lamp: SEA + 23.5 } as const;

function buildLighthouse(w: Writer, isAwake: boolean): void {
  const { x, z, foot, lamp } = LIGHTHOUSE;
  // Rock: rings that grow narrower, each point pushed in and out.
  const rings: [radius: number, y: number][] = [[13, DEEP], [12, SEA + 0.5], [10.4, SEA + 1.6], [8.2, SEA + 2.6], [5.4, foot], [0.1, foot + 0.05]];
  const around = 14;
  w.surface(around + 1, rings.length, (i, j) => {
    const [radius, y] = nth(rings, j);
    const k = i % around;
    const angle = (k / around) * 2 * Math.PI;
    const far = radius * (0.72 + 0.5 * dice(k * 3.7 + j * 1.3)) * (1 + 0.45 * Math.abs(Math.sin(angle)));
    return [x + Math.cos(angle) * far, y + (j > 0 && j < 4 ? 0.7 * (dice(k * 5 + j) - 0.5) : 0), z - Math.sin(angle) * far];
  }, { material: 'stone', ink: 'clay', second: 'soot', faded: (_x, y) => (y < SEA + 0.9 ? 0.8 : 0.25), open: 0.95 });

  const tower: [radius: number, share: number][] = [[2.55, 0], [2.3, 0.08], [2.05, 0.3], [1.85, 0.55], [1.7, 0.8], [1.68, 0.88]];
  const top = lamp - foot;
  const band = (share: number): Paint => ({ material: 'plaster', ink: share > 0.28 && share < 0.56 ? 'tomato' : 'milk', second: 'soot', faded: (_x, y) => 0.12 + 0.25 * Math.max(0, 1 - (y - foot) / 5) });
  for (const [[r0, s0], [r1, s1]] of tower.slice(1).map((ring, i) => [nth(tower, i), ring] as const)) w.tube([[x, foot + s0 * top, z], [x, foot + s1 * top, z]], [r0, r1], 14, band((s0 + s1) / 2));
  const gallery = foot + 0.88 * top;
  w.tube([[x, gallery - 0.5, z], [x, gallery, z], [x, gallery + 0.2, z]], [1.7, 2.5, 2.5], 14, { material: 'stone', ink: 'steel' }, true);
  w.tube(circle(x, gallery + 1.1, z, 2.4, 14), 0.05, 4, { material: 'steel_dark' });
  for (const [a, , b] of circle(x, 0, z, 2.4, 14)) w.tube([[a, gallery + 0.2, b], [a, gallery + 1.1, b]], 0.04, 3, { material: 'steel_dark' });
  w.tube([[x, gallery + 0.2, z], [x, gallery + 0.9, z]], 1.35, 12, { material: 'wood_paint_milk', ink: 'tomato' });
  w.tube([[x, gallery + 0.9, z], [x, gallery + 3.0, z]], 1.25, 12, { material: 'pane', ink: isAwake ? 'lamp' : 'navy', second: 'ice', faded: 0.4, isLit: isAwake });
  w.tube([[x, gallery + 3.0, z], [x, gallery + 3.2, z], [x, gallery + 4.2, z], [x, gallery + 4.7, z]], [1.65, 1.55, 0.35, 0.12], 12, { material: 'wood_paint_milk', ink: 'tomato', second: 'soot', faded: 0.2 }, true);
  for (const share of [0.2, 0.45, 0.7]) w.box([x + 1.7 + (1 - share) * 0.3, x + 1.98 + (1 - share) * 0.3], [foot + share * top, foot + share * top + 1.1], [z - 0.3, z + 0.3], { material: 'pane', ink: 'navy' }, { back: true });
  // The keeper's house beside it.
  const [h0, h1]: Range = [z - 9.6, z - 4.4];
  const white: Paint = { material: 'plaster', ink: 'milk', second: 'steel', faded: 0.25 };
  w.box([x - 2, x + 2.4], [foot - 1.4, foot + 2.4], [h0, h1], white, { back: true, top: false });
  gableRoof(w, [x - 2.3, x + 2.7], [h0 - 0.2, h1 + 0.2], foot + 2.4, 1.7, { material: 'roof_slate', ink: 'steel' }, white);
  for (const at of [h0 + 1.2, h1 - 1.4]) w.box([x + 2.4, x + 2.43], [foot + 0.7, foot + 1.7], [at - 0.4, at + 0.4], { material: 'pane', ink: 'navy' }, { back: true });
}

const circle = (x: number, y: number, z: number, radius: number, count: number): Point[] => Array.from({ length: count + 1 }, (_, i) => [x + Math.cos((i / count) * 2 * Math.PI) * radius, y, z + Math.sin((i / count) * 2 * Math.PI) * radius]);

/** A plain roof whose ridge runs along z (or along x), with its two gables: for what stands far away. */
export function gableRoof(w: Writer, x: Range, z: Range, y: number, rise: number, cover: Paint, wall: Paint, isAlongX = false): void {
  if (isAlongX) {
    const middle = (z[0] + z[1]) / 2;
    w.shape([[x[0], y, z[1]], [x[1], y, z[1]], [x[1], y + rise, middle], [x[0], y + rise, middle]], cover);
    w.shape([[x[1], y, z[0]], [x[0], y, z[0]], [x[0], y + rise, middle], [x[1], y + rise, middle]], cover);
    w.shape([[x[1], y, z[1]], [x[1], y, z[0]], [x[1], y + rise, middle]], wall);
    w.shape([[x[0], y, z[0]], [x[0], y, z[1]], [x[0], y + rise, middle]], wall);
    return;
  }
  const middle = (x[0] + x[1]) / 2;
  w.shape([[x[1], y, z[1]], [x[1], y, z[0]], [middle, y + rise, z[0]], [middle, y + rise, z[1]]], cover);
  w.shape([[x[0], y, z[0]], [x[0], y, z[1]], [middle, y + rise, z[1]], [middle, y + rise, z[0]]], cover);
  w.shape([[x[0], y, z[1]], [x[1], y, z[1]], [middle, y + rise, z[1]]], wall);
  w.shape([[x[1], y, z[0]], [x[0], y, z[0]], [middle, y + rise, z[0]]], wall);
}

/** The other side of the bay. It never comes near, so it is an outline with a little light on it. */
function buildCoast(w: Writer): void {
  const ridge = (from: Point, to: Point, heights: readonly number[], depth: number, paint: Paint): void => {
    const count = heights.length;
    const at = (i: number, share: number): Point => {
      const t = i / (count - 1);
      const y = nth(heights, i);
      const back = depth * share;
      return [lerp(from[0], to[0], t) - back, SEA - 0.5 + (y + 0.5) * Math.sin((share * Math.PI) / 2) ** 0.8, lerp(from[2], to[2], t) + 12 * (dice(i * 3 + share * 5) - 0.5)];
    };
    // Seen from the town, its left end has the larger z.
    w.surface(count, 4, (i, j) => at(count - 1 - i, j / 3), paint);
  };
  ridge([-430, 0, 30], [-330, 0, 330], [0, 3, 7, 8, 13, 19, 24, 22, 30, 38, 41, 36, 44, 52, 50], 90, { material: 'grass', ink: 'moss', second: 'steel', faded: (x, y, z) => 0.35 + 0.3 * dice(Math.round(x / 9) + Math.round(z / 13) + Math.round(y / 5)) });
  ridge([-300, 0, 62], [-250, 0, 210], [0, 2.5, 6, 11, 14, 13, 19, 25, 27], 50, { material: 'grass', ink: 'moss', second: 'sand', faded: (x, y, z) => 0.15 + 0.4 * dice(Math.round(x / 7) + Math.round(z / 9) + Math.round(y / 4)) });
}
