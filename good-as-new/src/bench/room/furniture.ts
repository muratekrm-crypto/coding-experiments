/** The dark room of the bench page and the street before its door. Metres; the door is towards +Z. */
import { GLOWS } from '../../world/render/craft.ts';
import type { CraftName } from '../../world/render/craft.ts';
import type { ColourName } from '../../world/render/palette.ts';
import type { Piece, Sheet } from './atlas.ts';
import { all, ball, block, cut, dice, patch, ring, tube, turned, wobble } from '../../world/corner/shape.ts';
import type { P2, P3, Shape } from '../../world/corner/shape.ts';
import { Shape as Made } from '../../world/corner/shape.ts';

export const ROOM = { x: 3, z: 2.5, height: 3.25, wall: 0.28, tiles: 1.32 };
export const DOOR = { left: -0.9, right: 2.3, height: 2.62 };
export const WINDOW = { left: -1.95, right: -1.0, low: 1.42, high: 2.2 };
/** The lights that are baked, where the baker finds them. */
export const TUBE_LAMP = { from: [-2.0, 2.52, -1.35] as P3, to: [-2.0, 2.52, 0.05] as P3, radius: 0.019 };
export const BULB = { at: [0.75, 2.12, -1.15] as P3, radius: 0.034 };
export const STOVE = { at: [2.5, 0, -0.15] as P3, mouth: [2.262, 0.46, -0.15] as P3, half: [0.1, 0.062] as P2 };
/** The steps on the workbench the samples stand on. */
export const RACK = { x: -2.42, y: 0.875, z: -0.55, steps: 4, rise: 0.115, depth: 0.155, length: 2.5 };

const ease = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const spread = (from: number, to: number, step: number): number[] => {
  const n = Math.max(1, Math.round((to - from) / step));
  return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
};
const lines = (from: number, to: number, step: number, cuts: readonly number[]): number[] => {
  const marks = [from, ...cuts.filter((c) => c > from && c < to), to].sort((a, b) => a - b);
  return marks.slice(1).flatMap((end, i) => spread(marks[i] as number, end, step).slice(i === 0 ? 0 : 1));
};

interface Hole { left: number; right: number; low: number; high: number }
const inHole = (holes: readonly Hole[], u: number, v: number, by = 0) =>
  holes.some((h) => u > h.left - by && u < h.right + by && v > h.low - by && v < h.high + by);

/** A flat skin on a sheet, with holes. `lift` is the height above the sheet. */
function skin(sheet: Sheet, us: number[], vs: number[], holes: readonly Hole[], lift: (u: number, v: number) => number): Shape {
  const [r, t] = [sheet.right, sheet.up];
  const n: P3 = [r[1] * t[2] - r[2] * t[1], r[2] * t[0] - r[0] * t[2], r[0] * t[1] - r[1] * t[0]];
  const shape = new Made();
  const at = (u: number, v: number): P3 => {
    const h = lift(u, v);
    return [0, 1, 2].map((k) => (sheet.origin[k] as number) + (r[k] as number) * u + (t[k] as number) * v + (n[k] as number) * h) as unknown as P3;
  };
  for (const v of vs) {
    for (const u of us) {
      const e = 0.001;
      const [dx, dy] = [(lift(u + e, v) - lift(u - e, v)) / (2 * e), (lift(u, v + e) - lift(u, v - e)) / (2 * e)];
      const l = Math.hypot(dx, dy, 1);
      shape.vertex(at(u, v), [0, 1, 2].map((k) => ((n[k] as number) - (r[k] as number) * dx - (t[k] as number) * dy) / l) as unknown as P3, [u, v]);
    }
  }
  const w = us.length;
  for (let j = 0; j < vs.length - 1; j++) {
    for (let i = 0; i < w - 1; i++) {
      if (inHole(holes, ((us[i] as number) + (us[i + 1] as number)) / 2, ((vs[j] as number) + (vs[j + 1] as number)) / 2)) continue;
      const a = j * w + i;
      shape.index.push(a, a + 1, a + w + 1, a, a + w + 1, a + w);
    }
  }
  return shape;
}

/** Where the marks lie in `marks.webp`, four to a row (assets-src/textures/decals.py). */
const MARKS = ['oil', 'drops', 'tyre', 'damp', 'soot', 'runs', 'scuffs', 'tally'] as const;

export interface Mark { shape: Shape; sheet: Sheet; ink: number[] }

/** A stain or drawing on a sheet: middle, size, turn in degrees. It follows the bumps of what it lies on. */
function mark(sheet: Sheet, name: (typeof MARKS)[number], [u, v, w, h, turn]: readonly [number, number, number, number, number], lift: (u: number, v: number) => number): Mark {
  const [r, t] = [sheet.right, sheet.up];
  const n: P3 = [r[1] * t[2] - r[2] * t[1], r[2] * t[0] - r[0] * t[2], r[0] * t[1] - r[1] * t[0]];
  const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  const cell = MARKS.indexOf(name);
  const shape = new Made();
  const ink: number[] = [];
  const steps = 7;
  for (let j = 0; j <= steps; j++) {
    for (let i = 0; i <= steps; i++) {
      const [a, b] = [(i / steps - 0.5) * w, (j / steps - 0.5) * h];
      const [x, y] = [u + a * c - b * s, v + a * s + b * c];
      const up = lift(x, y) + 0.0015;
      shape.vertex([0, 1, 2].map((k) => (sheet.origin[k] as number) + (r[k] as number) * x + (t[k] as number) * y + (n[k] as number) * up) as unknown as P3, n, [a + u, b + v]);
      // The first row of the picture is its top.
      ink.push(((cell % 4) + 0.004 + (i / steps) * 0.992) / 4, (Math.floor(cell / 4) + 0.996 - (j / steps) * 0.992) / 2);
    }
  }
  for (let j = 0; j < steps; j++) {
    for (let i = 0; i < steps; i++) {
      const o = j * (steps + 1) + i;
      shape.index.push(o, o + 1, o + steps + 2, o, o + steps + 2, o + steps + 1);
    }
  }
  return { shape, sheet, ink };
}

/** A flat dish and one of the nuts that lie in it (room.ts puts them there). */
export const DISH = { x: -0.62, z: 0.38, radius: 0.135 };
export function nut(): Shape {
  return turned([[0.0062, -0.0045], [0.0105, -0.0045], [0.0115, -0.003], [0.0115, 0.003], [0.0105, 0.0045], [0.0062, 0.0045], [0.0062, -0.0045]], { segments: 6, round: 0 }).of('steel', 'paint_a');
}

const plasterLift = (seed: number) => (u: number, v: number) => 0.012 + 0.006 * wobble(u * 1.3 + seed, v * 1.6, seed)[0];
const floorLift = (u: number, v: number) => 0.004 * wobble(u * 0.8, v * 0.9, 4)[1];

/** Tiles below, plaster above. Tiles are set by hand: none sits quite like its neighbour, a few are gone. */
function wall(sheet: Sheet, holes: readonly Hole[], seed: number): Shape {
  const r = dice(seed);
  const { width, height } = sheet;
  const us = lines(0, width, 0.22, holes.flatMap((h) => [h.left, h.right]));
  const vs = lines(0, height, 0.22, [ROOM.tiles, ...holes.flatMap((h) => [h.low, h.high])]);
  const upper = vs.filter((v) => v >= ROOM.tiles - 1e-6);
  const lower = vs.filter((v) => v <= ROOM.tiles + 1e-6);
  const plaster = skin(sheet, us, upper, holes, plasterLift(seed)).of('plaster', 'cream');
  plaster.wear((p, _n, m) => {
    m[2] = 0.34 * ease(ROOM.tiles + 0.5, ROOM.tiles, p[1]) + 0.3 * ease(ROOM.height - 0.5, ROOM.height, p[1]);
    m[1] = Math.max(0, wobble(p[0] * 0.9 + p[2], p[1] * 1.3, seed)[1] - 0.45) * 0.9;
  });
  const bed = skin(sheet, us, lower, holes, () => 0.001).of('plaster', 'grey_warm').wear((_p, _n, m) => { m[0] = 0.4; m[2] = 0.35; });
  const out = all(plaster, bed);

  const size = 0.162;
  const step = size + 0.006;
  const columns = Math.floor(width / step);
  const start = (width - columns * step) / 2;
  for (let row = 0; row < 8; row++) {
    const border = row === 7;
    const [low, tall] = [0.008 + row * step, border ? 0.075 : size];
    const wide = size;
    for (let c = 0; c < columns; c++) {
      const [u, v] = [start + c * step + step / 2, low + tall / 2];
      if (inHole(holes, u, v, wide * 0.42)) continue;
      if (!border && r() < 0.018) continue;
      const [tx, ty, lift, slip] = [(r() - 0.5) * 0.02, (r() - 0.5) * 0.02, 0.0075 + r() * 0.0025, (r() - 0.5) * 0.0025];
      const shift = [r() * 3, r() * 3] as const;
      const edge = [-1, -0.92, 0.92, 1];
      const tile = skin(sheet, edge.map((k) => u + slip + (k * wide) / 2), edge.map((k) => v + (k * tall) / 2), [], (a, b) => {
        const [x, y] = [(a - u - slip) / (wide / 2), (b - v) / (tall / 2)];
        const rim = Math.max(Math.abs(x), Math.abs(y));
        return lift + x * tx * 0.08 + y * ty * 0.08 - 0.0035 * (Math.max(0, rim - 0.92) / 0.08) ** 2;
      });
      tile.uv = tile.uv.map((k, i) => k + (shift[i % 2] as number));
      const odd = r();
      tile.of('tile', border ? 'cream' : odd < 0.05 ? 'cream' : odd < 0.16 ? 'turquoise' : 'tile_blue', (r() - 0.5) * 0.25);
      tile.wear((p, _n, m) => {
        m[2] = 0.42 * ease(0.5, 0.02, p[1]) * (0.6 + 0.4 * wobble(p[0] * 2, p[1], p[2] * 2)[0]) + 0.1;
        m[1] = r() < 0.035 ? 0.7 : 0;
      });
      out.add(tile);
    }
  }
  return out;
}

const can = (radius: number, height: number, craft: CraftName, colour: ColourName) => all(
  turned([[radius - 0.003, 0], [radius, 0.003], [radius - 0.0015, 0.007], [radius - 0.0015, height - 0.007], [radius, height - 0.003], [radius - 0.004, height], [radius - 0.006, height - 0.005], [0, height - 0.005]], { round: 0.0012, segments: 20, worn: 0.8 }),
).of(craft, colour);

const carton = (x: number, y: number, z: number, colour: ColourName = 'card') => all(
  block(x, y, z, { round: 0.004, worn: 0.5, bow: 0.006, cells: 0.09 }).of('cardboard', colour),
  block(x * 1.002, 0.0015, 0.05, { round: 0.0006, bow: 0, cells: 0.1 }).at(0, y / 2 + 0.001, 0).of('paper', 'beige'),
  block(0.0015, y * 0.3, 0.05, { round: 0.0006, bow: 0 }).at(x / 2 + 0.001, y * 0.36, 0).of('paper', 'beige'),
).at(0, y / 2, 0);

function spanner(length: number): Shape {
  const s = length / 0.2;
  return all(
    cut(ring(0.0165 * s, 20), 0.009 * s, { round: 0.0018, worn: 0.6, holes: [ring(0.0095 * s, 6)] }).at(0, length / 2 - 0.0165 * s, 0),
    cut([[-0.0065, -0.07], [0.0065, -0.07], [0.0062, 0.07], [-0.0062, 0.07]].map(([x, y]) => [(x as number) * s, (y as number) * s] as const), 0.0055 * s, { round: 0.0015, worn: 0.5 }),
    cut([[-0.0075, 0.018], [-0.019, 0.004], [-0.0195, -0.012], [-0.0125, -0.0225], [-0.0085, -0.02], [-0.0088, -0.004], [0, 0.0015], [0.0088, -0.004], [0.0085, -0.02], [0.0125, -0.0225], [0.0195, -0.012], [0.019, 0.004], [0.0075, 0.018]].map(([x, y]) => [(x as number) * s, (y as number) * s] as const), 0.0088 * s, { round: 0.0016, corner: 0.003 * s, worn: 0.6 }).at(0, -length / 2 + 0.024 * s, 0, 0, 0, 14),
  ).of('steel', 'steel');
}

const tyre = (radius = 0.29, width = 0.16) => all(
  turned([[radius * 0.58, -width * 0.42], [radius * 0.88, -width * 0.52], [radius * 0.98, -width * 0.42], [radius, 0], [radius * 0.98, width * 0.42], [radius * 0.88, width * 0.52], [radius * 0.58, width * 0.42], [radius * 0.56, 0], [radius * 0.58, -width * 0.42]], { round: 0.025, segments: 32 }),
  ...Array.from({ length: 26 }, (_, i) => block(0.024, width * 0.84, 0.016, { round: 0, bow: 0, cells: 1 }).at(0, 0, radius - 0.003, 0, 0, i % 2 ? 10 : -10).at(0, 0, 0, 0, (i / 26) * 360)),
).of('rubber', 'rubber').wear((_p, n, m) => { m[2] = n[1] > 0.5 ? 0.5 : 0.25; });

export interface Furniture {
  /** Still things in the room, with their places in the picture of baked light. */
  inside: Piece[];
  /** Stains, chalk and tyre tracks on floor and walls. */
  marks: Mark[];
  outside: Shape;
  /** Clear things: the window pane, a jar, a tea glass. */
  panes: Shape;
  tea: Shape;
  /** What gives off light itself: the tube and the bulb, and the coals. */
  tubes: Shape;
  coals: Shape;
}

export function furniture(): Furniture {
  const r = dice(7);
  const { x: X, z: Z, height: H, wall: T } = ROOM;
  const inside: Piece[] = [];
  const put = (shape: Shape, texel?: number) => { inside.push(texel === undefined ? { shape } : { shape, texel }); };

  // ---- Walls, floor, ceiling ----
  const doorHole: Hole = { left: DOOR.left + X, right: DOOR.right + X, low: -1, high: DOOR.height };
  const windowHole: Hole = { left: -WINDOW.right + X, right: -WINDOW.left + X, low: WINDOW.low, high: WINDOW.high };
  const walls: [Sheet, Hole[]][] = [
    [{ origin: [-X, 0, -Z], right: [1, 0, 0], up: [0, 1, 0], width: 2 * X, height: H }, [{ ...windowHole, left: WINDOW.left + X, right: WINDOW.right + X }]],
    [{ origin: [X, 0, Z], right: [-1, 0, 0], up: [0, 1, 0], width: 2 * X, height: H }, [{ ...doorHole, left: X - DOOR.right, right: X - DOOR.left }]],
    [{ origin: [-X, 0, Z], right: [0, 0, -1], up: [0, 1, 0], width: 2 * Z, height: H }, []],
    [{ origin: [X, 0, -Z], right: [0, 0, 1], up: [0, 1, 0], width: 2 * Z, height: H }, []],
  ];
  walls.forEach(([sheet, holes], i) => inside.push({ shape: wall(sheet, holes, i * 17 + 3), sheet, texel: 0.025 }));

  const ground: Sheet = { origin: [-X, 0, Z + T + 0.1], right: [1, 0, 0], up: [0, 0, -1], width: 2 * X, height: 2 * Z + T + 0.1 };
  const floor = skin(ground, spread(0, 2 * X, 0.2), spread(0, ground.height, 0.2), [], floorLift).of('concrete', 'concrete');
  floor.wear((p, _n, m) => {
    const wallward = Math.min(X - Math.abs(p[0]), p[2] + Z);
    m[2] = 0.55 * ease(0.45, 0.02, wallward) + 0.18 * Math.max(0, wobble(p[0] * 0.8, 2, p[2] * 0.7)[0]);
    m[3] = Math.max(0, wobble(p[0] * 1.1 + 2, 5, p[2] * 1.4)[2] - 0.35) * 0.55 * ease(2.4, 0.6, Math.abs(p[0] - 0.7));
  });
  // Its rim goes on below the walls, so that no daylight shines through between them.
  floor.bend(([x, y, z]) => [Math.abs(x) > X - 1e-6 ? x + Math.sign(x) * 0.02 : x, y, z < -Z + 1e-6 ? z - 0.02 : z]);
  inside.push({ shape: floor, sheet: ground, texel: 0.02 });
  // Joints in the slab, filled with tar, and the rail the shutter comes down on.
  inside.push({ texel: 0.08, flush: true, shape: all(
    tube([[-0.42, 0.001, -Z], [-0.415, 0.001, 0], [-0.425, 0.001, Z]], 0.007, { segments: 8, flat: 0.45 }),
    tube([[-X, 0.001, -0.31], [0, 0.001, -0.3], [X, 0.001, -0.315]], 0.007, { segments: 8, flat: 0.45 }),
  ).of('asphalt', 'oil_black') });
  inside.push({ texel: 0.06, flush: true, shape: block(DOOR.right - DOOR.left, 0.012, 0.055, { round: 0.004, cells: 0.4 }).at((DOOR.left + DOOR.right) / 2, 0.004, Z + 0.13).of('steel', 'steel') });

  const roof: Sheet = { origin: [-X, H, -Z], right: [1, 0, 0], up: [0, 0, 1], width: 2 * X, height: 2 * Z };
  const boards = new Made();
  for (let z = -Z, i = 0; z < Z; i++) {
    const w = Math.min(Z - z, 0.16 + r() * 0.07);
    boards.add(block(2 * X, 0.024, w - 0.006, { round: 0.004, bow: 0.0012, cells: 1.5 }).at(0, H + 0.01 + r() * 0.006, z + w / 2)
      .of('wood', i % 5 === 2 ? 'oak' : 'walnut').wear((_p, _n, m) => { m[2] = 0.28; }));
    z += w;
  }
  inside.push({ shape: boards, sheet: roof, texel: 0.05 });
  for (const [z, turn] of [[-1.72, 0.3], [-0.32, -0.4], [1.18, 0.2]] as const) {
    put(block(2 * X - 0.02, 0.2, 0.13, { round: 0.012, worn: 0.35, bow: 0.0016, cells: 0.5 }).at(0, H - 0.1, z, 0, 0, turn).of('wood', 'walnut').wear((_p, n, m) => { m[2] = n[1] < -0.5 ? 0.12 : 0.3; }), 0.05);
  }

  // ---- What the walls are made of, as seen in the reveals ----
  const mass = (x: number, y: number, z: number, w: number, h: number, d: number) => {
    const foot = y - h / 2 < 1e-6 ? 0.04 : 0; // Stands in the ground, not on it.
    return block(w, h + foot, d, { round: 0.012, worn: 0.35, bow: 0.0008, cells: 0.6 }).at(x, y - foot / 2, z).of('plaster', 'plaster_old');
  };
  // A little behind the plaster, or its unevenness would come through between the tiles.
  const front = Z + T / 2 + 0.008;
  const flank = X + T / 2 + 0.008;
  put(all(
    mass((DOOR.left - X) / 2 - 0.15, H / 2, front, DOOR.left + X + 0.3, H, T),
    mass((DOOR.right + X) / 2 + 0.15, H / 2, front, X - DOOR.right + 0.3, H, T),
    mass((DOOR.left + DOOR.right) / 2, (H + DOOR.height) / 2, front, DOOR.right - DOOR.left + 0.02, H - DOOR.height, T),
    mass(-flank, H / 2, 0, T, H + 0.3, 2 * Z + 2 * T), mass(flank, H / 2, 0, T, H + 0.3, 2 * Z + 2 * T),
    mass((WINDOW.left - X) / 2 - 0.1, H / 2, -front, WINDOW.left + X + 0.2, H, T), mass((WINDOW.right + X) / 2 + 0.1, H / 2, -front, X - WINDOW.right + 0.2, H, T),
    mass((WINDOW.left + WINDOW.right) / 2, WINDOW.low / 2, -front, WINDOW.right - WINDOW.left + 0.02, WINDOW.low, T),
    mass((WINDOW.left + WINDOW.right) / 2, (H + WINDOW.high) / 2, -front, WINDOW.right - WINDOW.left + 0.02, H - WINDOW.high, T),
    block(2 * X + 1.2, 0.2, 2 * Z + 1.3, { round: 0.02, cells: 1 }).at(0, H + 0.16, 0.1).of('concrete', 'concrete_dark'),
  ), 0.06);

  // Door frame of angle iron, and the shutter rolled up in its box.
  const middle = (DOOR.left + DOOR.right) / 2;
  const span = DOOR.right - DOOR.left;
  put(all(
    ...[DOOR.left + 0.022, DOOR.right - 0.022].map((x) => block(0.05, DOOR.height - 0.02, 0.09, { round: 0.005, worn: 0.8, cells: 0.3 }).at(x, DOOR.height / 2, Z + 0.09).of('paint', 'sanayi_blue').wear((p, _n, m) => { m[1] = Math.max(m[1] as number, 0.55 * ease(1.1, 0.2, p[1]) * Math.max(0, wobble(p[0], p[1] * 4, 2)[1])); m[2] = 0.4 * ease(0.5, 0, p[1]); })),
    block(span, 0.3, 0.27, { round: 0.02, worn: 0.6, cells: 0.4 }).at(middle, DOOR.height - 0.02, Z - 0.05).of('paint', 'sanayi_blue').wear((_p, n, m) => { m[2] = n[1] > 0.5 ? 0.8 : 0.15; }),
  ), 0.045);
  const slats = patch(30, 6, (v, u) => {
    const a = v * 36 * 0.9;
    return [middle + (u - 0.5) * (span - 0.09), DOOR.height - 0.15 - v * 0.22, Z + 0.1 + 0.009 * Math.sin(a * 0.9)] as const;
  });
  put(all(slats.of('sheet', 'zinc').wear((_p, _n, m) => { m[2] = 0.3; }), block(span - 0.08, 0.05, 0.035, { round: 0.006, worn: 0.8 }).at(middle, DOOR.height - 0.39, Z + 0.1).of('paint', 'mustard')), 0.05);

  // Window: painted wood, one bar, a sill with things on it.
  const [wx, wy, ww, wh] = [(WINDOW.left + WINDOW.right) / 2, (WINDOW.low + WINDOW.high) / 2, WINDOW.right - WINDOW.left, WINDOW.high - WINDOW.low];
  const bar = (x: number, y: number, w: number, h: number, d = 0.05) => block(w, h, d, { round: 0.006, worn: 0.7, cells: 0.1 }).at(x, y, -Z - 0.14).of('wood_painted', 'cream');
  put(all(bar(wx, WINDOW.low + 0.03, ww, 0.06), bar(wx, WINDOW.high - 0.03, ww, 0.06), bar(WINDOW.left + 0.03, wy, 0.06, wh), bar(WINDOW.right - 0.03, wy, 0.06, wh),
    bar(wx + 0.004, wy, 0.034, wh, 0.036), bar(wx, wy + 0.09, ww, 0.03, 0.034)), 0.04);
  put(block(ww + 0.1, 0.035, 0.2, { round: 0.008, worn: 0.6, cells: 0.1 }).at(wx, WINDOW.low - 0.004, -Z + 0.03).of('wood_painted', 'cream').wear((_p, n, m) => { if (n[1] > 0.5) m[2] = 0.25; }), 0.03);
  put(can(0.045, 0.1, 'enamel', 'mustard').at(wx - 0.25, WINDOW.low + 0.014, -Z + 0.045), 0.03);
  put(all(...[0, 1, 2].map((i) => tube([[0, 0, 0], [0.012 * (i - 1), 0.09, 0.006 * i], [0.035 * (i - 1), 0.2 - i * 0.02, 0.012]], 0.0045, { segments: 8 }).at(wx - 0.25, WINDOW.low + 0.06, -Z + 0.045).of('wood', i === 1 ? 'red' : 'pine'))), 0.05);

  // ---- Workbench ----
  const bench = { x: -2.6, z: -0.5, w: 0.78, l: 3.0, y: 0.84 };
  for (let i = 0; i < 4; i++) {
    put(block(bench.w / 4 - 0.004, 0.058, bench.l + (r() - 0.5) * 0.03, { round: 0.007, worn: 0.75, bow: 0.0012, cells: 0.25 }).at(bench.x - bench.w / 2 + (i + 0.5) * (bench.w / 4), bench.y - 0.029 + r() * 0.003, bench.z, 0, 0, 0)
      .of('wood', i === 2 ? 'pine' : 'oak').wear((p, n, m) => { if (n[1] > 0.5) { m[3] = Math.max(0, wobble(p[0] * 5, 1, p[2] * 2.1)[0] - 0.35) * 0.8; m[2] = 0.18; } }), 0.025);
  }
  const leg = (x: number, z: number) => block(0.085, bench.y - 0.06, 0.085, { round: 0.008, worn: 0.6, cells: 0.2 }).at(x, (bench.y - 0.06) / 2, z).of('wood_painted', 'green');
  put(all(...[-1.9, -0.45, 0.9].flatMap((z) => [leg(bench.x + 0.3, z), leg(bench.x - 0.3, z)]),
    block(0.05, 0.12, bench.l - 0.12, { round: 0.006, worn: 0.6, cells: 0.25 }).at(bench.x + 0.3, bench.y - 0.125, bench.z).of('wood_painted', 'green'),
    block(0.62, 0.03, bench.l - 0.15, { round: 0.005, cells: 0.3 }).at(bench.x, 0.24, bench.z).of('wood', 'oak').wear((_p, n, m) => { if (n[1] > 0.5) m[2] = 0.45; })), 0.035);
  // Below it: tins, cartons, a crate.
  put(all(
    carton(0.36, 0.26, 0.42).at(bench.x + 0.05, 0.257, -1.5, 0, 6), carton(0.3, 0.2, 0.3, 'beige').at(bench.x + 0.02, 0.257, -1.02, 0, -9),
    ...[[-0.6, 0.075, 0.17, 'mustard'], [-0.42, 0.075, 0.17, 'tomato'], [-0.26, 0.055, 0.12, 'cream'], [-0.09, 0.09, 0.23, 'sanayi_blue']].map(([z, radius, h, c]) => can(radius as number, h as number, 'enamel', c as ColourName).at(bench.x + 0.12 + r() * 0.06, 0.257, z as number, 0, r() * 360)),
    can(0.14, 0.34, 'sheet', 'zinc').at(bench.x + 0.04, 0.257, 0.3), carton(0.42, 0.18, 0.3).at(bench.x + 0.02, 0.257, 0.72, 0, 11),
  ), 0.035);
  // Steps for the samples.
  for (let i = 0; i < RACK.steps; i++) {
    const h = 0.028;
    const y = RACK.y - (0.875 - bench.y) + i * RACK.rise;
    put(all(
      block(RACK.depth - 0.004, h, RACK.length, { round: 0.004, worn: 0.6, bow: 0.0008, cells: 0.12 }).at(RACK.x - i * RACK.depth, y + h / 2 + 0.003, RACK.z).of('wood', 'pine'),
      ...(i === 0 ? [] : [block(0.018, RACK.rise * i, RACK.length - 0.03, { round: 0.003, cells: 0.2 }).at(RACK.x - i * RACK.depth + RACK.depth / 2 - 0.016, bench.y + (RACK.rise * i) / 2, RACK.z).of('wood', 'pine')]),
    ), 0.016);
  }

  // Board with tools above it.
  const board = (y: number, z: number): P3 => [-X + 0.055, y, z];
  put(block(0.022, 0.78, 2.5, { round: 0.005, worn: 0.7, bow: 0.001, cells: 0.25 }).at(-X + 0.03, 2.06, -0.52).of('wood_painted', 'plaster_green'), 0.03);
  const hang = (shape: Shape, y: number, z: number, tilt = 0) => put(all(shape.at(0, 0, 0, 0, 90).at(0, 0, 0, tilt), tube([[-0.02, 0.0, 0], [0.012, 0, 0], [0.018, 0.012, 0]], 0.0028, { segments: 6 }).at(0, 0.012, 0).of('steel', 'steel')).at(...board(y, z)), 0.03);
  [0.15, 0.175, 0.2, 0.225, 0.25, 0.28, 0.31].forEach((l, i) => hang(spanner(l).at(0, -l / 2 + 0.018, 0), 2.36 - i * 0.004, -1.62 + i * 0.078, (r() - 0.5) * 5));
  hang(all( // hammer
    block(0.026, 0.3, 0.018, { round: 0.008, worn: 0.4 }).at(0, -0.12, 0).of('wood', 'pine'),
    turned([[0, -0.06], [0.016, -0.06], [0.017, -0.035], [0.011, -0.028], [0.013, 0.01], [0.006, 0.055], [0, 0.056]], { round: 0.003, worn: 0.6 }).at(0, 0, 0, 0, 0, 90).at(0, 0.02, 0).of('cast', 'iron'),
  ), 2.34, -0.92, 3);
  hang(all( // saw
    cut([[-0.21, -0.02], [0.17, -0.055], [0.17, 0.06], [-0.21, 0.018]], 0.0022, { round: 0.0006, corner: 0.004 }).of('steel', 'steel'),
    cut([[0.16, -0.07], [0.25, -0.075], [0.262, -0.02], [0.25, 0.055], [0.16, 0.065]], 0.02, { round: 0.007, corner: 0.02, holes: [ring(0.028, 18).map(([a, b]) => [a * 0.75 + 0.212, b * 1.25 - 0.006] as const)] }).of('wood', 'walnut'),
  ), 2.3, -0.5, -4);
  ([['red', 0.2], ['mustard', 0.17], ['red', 0.23], ['green', 0.15], ['bakelite_brown', 0.21]] as const).forEach(([c, l], i) => hang(all(
    turned([[0, 0], [0.008, 0], [0.013, 0.02], [0.0145, 0.05], [0.011, 0.078], [0.013, 0.088], [0.008, 0.095], [0, 0.095]], { round: 0.004, segments: 14 }).of(c === 'bakelite_brown' ? 'bakelite' : 'resin', c),
    turned([[0, -l], [0.0028, -l], [0.0034, -0.002], [0, 0]], { round: 0.0005, segments: 10 }).of('steel', 'steel'),
  ).at(0, -0.03, 0), 2.33 + (i % 2) * 0.006, -0.12 + i * 0.062, (r() - 0.5) * 4));
  hang(tube([...Array.from({ length: 26 }, (_, i): P3 => [Math.sin(i * 0.785) * (0.1 + (i % 5) * 0.003), Math.cos(i * 0.785) * (0.125 + (i % 3) * 0.004) - 0.12, (i / 26) * 0.045]), [0.06, -0.33, 0.04]], 0.0065, { segments: 6, steps: 2 }).of('rubber', 'wire_red'), 2.34, 0.42);
  put(all(
    block(0.0015, 0.26, 0.19, { round: 0.0005, bow: 0.012, cells: 0.03 }).of('paper', 'paper'), block(0.003, 0.05, 0.195, { round: 0.001 }).at(0.001, 0.115, 0).of('cardboard', 'tomato'),
    ...Array.from({ length: 5 }, (_, k) => block(0.001, 0.005, 0.15 - (k % 2) * 0.02, { round: 0.0004, bow: 0 }).at(0.0016, 0.05 - k * 0.032, 0).of('paper', 'ink')),
  ).at(-X + 0.045, 1.9, 0.51, 0, 0, 1.5), 0.02);
  put(all(...[[1.78, -1.42, 'paper_yellow', 4], [1.83, -1.28, 'paper', -6], [1.76, -0.2, 'pink', 3]].map(([y, z, c, a]) => block(0.0012, 0.095, 0.075, { round: 0.0004, bow: 0.02, cells: 0.02 }).at(0, 0, 0, a as number).at(-X + 0.045, y as number, z as number).of('paper', c as ColourName))), 0.02);

  // On the bench, beside the steps: a vice, a rag, an oil can, a tray with nuts.
  put(all(
    block(0.1, 0.03, 0.14, { round: 0.006 }).at(0, 0.015, 0), block(0.07, 0.07, 0.09, { round: 0.012 }).at(0, 0.06, 0),
    block(0.055, 0.075, 0.13, { round: 0.006, worn: 0.8 }).at(-0.045, 0.12, 0), block(0.03, 0.075, 0.13, { round: 0.006, worn: 0.8 }).at(0.055, 0.12, 0),
    turned([[0, 0], [0.014, 0], [0.014, 0.14], [0, 0.14]], { round: 0.002, segments: 14 }).at(0.05, 0.07, 0, 0, 0, -90),
  ).of('paint', 'sanayi_blue').wear((p, n, m) => { if (Math.abs(n[0]) > 0.6 && p[1] > 0.09) m[1] = 0.9; }).add(
    tube([[0.2, 0.0, 0.0], [0.2, 0.07, 0.0], [0.2, 0.15, 0.0]], 0.0065, { segments: 12 }).of('steel', 'steel'), ball(0.011, 14).at(0.2, 0, 0).of('steel', 'steel'), ball(0.011, 14).at(0.2, 0.15, 0).of('steel', 'steel'),
  ).at(-2.36, bench.y + 0.002, 0.88, 0, 4), 0.02);
  const rag = patch(30, 34, (v, u) => {
    const [a, b] = [(u - 0.5) * 0.3, (v - 0.5) * 0.34];
    const over = Math.max(0, a - 0.06);
    const fold = 0.011 * Math.sin(b * 46 + a * 21) * ease(0.0, 0.17, Math.abs(a) + Math.abs(b) * 0.4) + 0.006 * Math.sin(a * 61 - b * 17);
    const bent = Math.min(over, 0.03);
    return [a - over + bent * 0.7 + fold * (over > 0 ? 0.6 : 0.1), 0.012 + Math.abs(fold) * (over > 0 ? 0.2 : 1) - over + bent * 0.4, b * (1 - over * 0.8)] as const;
  }).flipped();
  put(rag.at(-2.275, bench.y + 0.002, 0.63, 0, 3).of('weave', 'rag_red').wear((p, _n, m) => { m[3] = Math.max(0, wobble(p[0] * 9, p[1] * 5, p[2] * 9)[0] - 0.2) * 0.7; }), 0.02);
  put(all(
    turned([[0, 0], [0.052, 0], [0.054, 0.012], [0.05, 0.05], [0.022, 0.095], [0.01, 0.108], [0, 0.108]], { round: 0.004, segments: 26, worn: 0.7 }).of('enamel', 'mustard'),
    tube([[0, 0.1, 0], [0.012, 0.15, 0.004], [0.05, 0.215, 0.01], [0.09, 0.24, 0.012]], (t) => 0.0065 - t * 0.004, { segments: 12 }).of('brass', 'brass'),
  ).at(-2.72, bench.y + 0.002, 0.94, 0, 40), 0.02);

  // ---- Lamps ----
  const [a, b] = [TUBE_LAMP.from, TUBE_LAMP.to];
  const lampMiddle = (a[2] + b[2]) / 2;
  put(all(
    block(0.13, 0.045, b[2] - a[2] + 0.12, { round: 0.012, worn: 0.5, cells: 0.2 }).at(a[0], a[1] + 0.055, lampMiddle, 0, 0, 1).of('enamel', 'white'),
    ...[a[2] - 0.02, b[2] + 0.02].map((z) => block(0.035, 0.07, 0.028, { round: 0.005 }).at(a[0], a[1] + 0.012, z).of('bakelite', 'white')),
    ...[a[2] + 0.18, b[2] - 0.2].map((z) => tube([[a[0], a[1] + 0.07, z], [a[0] + 0.006, a[1] + 0.35, z + 0.01], [a[0], H - 0.0, z]], 0.0035, { segments: 6 }).of('steel', 'iron')),
  ), 0.04);
  const [bx, by, bz] = BULB.at;
  put(all(
    turned([[0.181, 0.0], [0.162, 0.027], [0.085, 0.096], [0.026, 0.115], [0, 0.155]], { round: 0.004, segments: 32 }).at(bx, by - 0.01, bz).of('enamel', 'white').flipped(),
    turned([[0.182, -0.002], [0.186, 0.0], [0.17, 0.03], [0.09, 0.105], [0.04, 0.125], [0.034, 0.16], [0, 0.165]], { round: 0.004, segments: 32, worn: 0.7 }).at(bx, by - 0.01, bz).of('enamel', 'green_dark'),
    turned([[0, 0.05], [0.014, 0.05], [0.016, 0.11], [0, 0.11]], { segments: 12 }).at(bx, by, bz).of('brass', 'brass'),
    tube([[bx, by + 0.15, bz], [bx + 0.012, by + 0.6, bz + 0.004], [bx, H - 0.02, bz]], 0.0042, { segments: 8 }).of('rubber', 'bakelite_black'),
  ), 0.03);

  // ---- Stove ----
  const [sx, , sz] = STOVE.at;
  const pot = turned([[0, 0.12], [0.17, 0.12], [0.2, 0.135], [0.2, 0.155], [0.18, 0.17], [0.205, 0.3], [0.215, 0.42], [0.205, 0.55], [0.175, 0.68], [0.2, 0.69], [0.21, 0.71], [0.2, 0.725], [0.12, 0.735], [0, 0.735]], { round: 0.008, segments: 32, worn: 0.35 }).of('cast', 'iron');
  pot.wear((_p, n, m) => { m[2] = n[1] > 0.4 ? 0.5 : 0.2; });
  put(all(pot, ...[0, 1, 2, 3].map((i) => tube([[0.13, 0.14, 0], [0.19, 0.09, 0], [0.18, 0.03, 0], [0.215, 0.004, 0]], (t) => 0.02 - t * 0.006, { segments: 12 }).at(0, 0, 0, 0, i * 90 + 40).of('cast', 'iron')),
    ...[0.27, 0.6].map((y) => turned([[0.2, -0.008], [0.222, -0.006], [0.222, 0.006], [0.2, 0.008]], { segments: 32 }).at(0, y, 0).of('cast', 'iron')),
    block(0.024, 0.2, 0.26, { round: 0.008, worn: 0.6 }).at(-0.218, 0.46, 0).of('cast', 'iron'),
    ...[-0.075, -0.045, -0.015, 0.015, 0.045, 0.075].map((z) => block(0.012, 0.118, 0.009, { round: 0.003, bow: 0 }).at(-0.236, 0.46, z).of('cast', 'soot')),
    tube([[-0.235, 0.46, 0.112], [-0.262, 0.46, 0.112], [-0.268, 0.42, 0.112]], 0.007, { segments: 10 }).of('brass', 'brass'),
    tube([[0, 0.72, 0], [0, 1.2, 0], [0.002, 1.9, 0], [0.03, 2.12, 0], [0.2, 2.2, 0], [0.56, 2.2, 0]], 0.058, { segments: 17, steps: 6 }).of('sheet', 'soot'),
    ...[1.0, 1.55].map((y) => turned([[0.057, -0.012], [0.063, -0.01], [0.063, 0.01], [0.057, 0.012]], { segments: 17 }).at(0, y, 0).of('sheet', 'zinc')),
  ).at(sx, 0, sz), 0.03);
  put(block(0.95, 0.012, 0.8, { round: 0.004, worn: 0.6 }).at(sx - 0.1, 0.007, sz, 0, 1.5).of('sheet', 'zinc').wear((_p, n, m) => { if (n[1] > 0.5) m[2] = 0.42; }), 0.03);
  const log = (l: number, k: number) => turned([[0, -l / 2], [k * 0.93, -l / 2], [k, -l / 2 + 0.012], [k * 1.04, 0], [k, l / 2 - 0.012], [k * 0.93, l / 2], [0, l / 2]], { segments: 12, round: 0.004 })
    .bend(([x, y, z]) => [x * (1 + 0.1 * Math.sin(y * 21 + 1)), y, z * (1 + 0.12 * Math.sin(y * 16))]).at(0, 0, 0, 0, r() * 360).at(0, 0, 0, 90);
  put(all(...[[-0.12, 0.055], [0, 0.05], [0.115, 0.058], [-0.06, 0.145], [0.055, 0.15], [0.0, 0.235]].map(([z, y]) => log(0.38 + r() * 0.05, 0.05 + r() * 0.008).at(0, 0, 0, 0, 90 + (r() - 0.5) * 8).at(r() * 0.04, y as number, z as number).of('wood', r() < 0.5 ? 'walnut' : 'oak'))).at(2.62, 0, 0.62), 0.035);
  put(tube([[2.2, 0.02, -0.52], [2.3, 0.35, -0.5], [2.42, 0.7, -0.47]], (t) => (t > 0.9 ? 0.013 : 0.006), { segments: 10 }).of('cast', 'iron'), 0.05);

  // ---- Corners ----
  put(all(tyre().at(0, 0.085, 0, 0, 10), tyre(0.285).at(0.02, 0.245, 0.012, 0, 50), tyre(0.3, 0.175).at(-0.012, 0.415, 0.0, 1.5, 100), tyre(0.27, 0.15).at(0.03, 0.578, -0.01, -1, 80)).at(2.62, 0, -2.08), 0.045);
  put(all( // a drum by the door
    turned([[0, 0.02], [0.27, 0.02], [0.285, 0], [0.288, 0.02], [0.28, 0.035], [0.28, 0.28], [0.29, 0.295], [0.28, 0.31], [0.28, 0.56], [0.29, 0.575], [0.28, 0.59], [0.28, 0.83], [0.288, 0.845], [0.285, 0.862], [0.272, 0.86], [0.27, 0.845], [0, 0.845]], { round: 0.005, segments: 35, worn: 0.75 }).of('paint', 'tomato'),
    turned([[0.03, 0], [0.03, 0.012], [0.02, 0.016], [0, 0.016]], { segments: 14 }).at(0.16, 0.845, 0.05).of('steel', 'steel'),
  ).wear((p, n, m) => { m[2] = Math.max(m[2] as number, 0.35 * ease(0.35, 0, p[1])); if (n[1] > 0.7) m[3] = 0.4 * Math.max(0, wobble(p[0] * 8, 1, p[2] * 8)[1]); }).at(-2.6, 0, 2.05), 0.03);
  put(can(0.1, 0.23, 'enamel', 'sanayi_blue').at(-2.66, 0.862, 1.98, 0, 30), 0.03);
  put(turned([[0, 0], [DISH.radius - 0.016, 0], [DISH.radius + 0.008, 0.022], [DISH.radius + 0.01, 0.026], [DISH.radius + 0.004, 0.026], [DISH.radius - 0.02, 0.004], [0, 0.004]], { round: 0.0015, segments: 36 })
    .at(DISH.x, 0.002, DISH.z).of('enamel', 'white'), 0.02);
  put(all( // broom
    tube([[0, 0.12, 0], [0.004, 0.8, 0.003], [0, 1.42, 0]], 0.0125, { segments: 12 }).of('wood', 'pine'),
    block(0.32, 0.045, 0.06, { round: 0.012, worn: 0.6 }).at(0, 0.12, 0).of('wood_painted', 'red'),
    ...Array.from({ length: 18 }, (_, i) => tube([[(i / 17 - 0.5) * 0.29, 0.11, 0], [(i / 17 - 0.5) * 0.31, 0.06, 0.006 * Math.sin(i)], [(i / 17 - 0.5) * 0.34, 0.002, 0.014 * Math.sin(i * 1.7)]], 0.0085, { segments: 6, steps: 2, flat: 2.2 }).of('rope', 'beige')),
  ).at(0, 0, 0, 0, 0, 0).at(0, 0, 0, 0, 0, 7).at(-2.05, 0, 2.38, -4), 0.05);
  const stool = { x: -1.62, z: 0.95 };
  put(all(
    turned([[0, 0.45], [0.165, 0.45], [0.172, 0.462], [0.17, 0.48], [0.15, 0.486], [0, 0.483]], { round: 0.006, segments: 29, worn: 0.7 }).of('wood', 'oak'),
    ...[20, 142, 258].map((k) => tube([[0.1, 0.455, 0], [0.15, 0.2, 0], [0.185, 0.004, 0]], (t) => 0.017 - 0.004 * Math.abs(t - 0.4), { segments: 12 }).at(0, 0, 0, 0, k).of('wood', 'oak')),
    tube(ring(0.148, 14).map(([p, q]) => [p, 0.21, q] as const), 0.0075, { loop: true, segments: 8, steps: 2 }).of('steel', 'iron'),
    turned([[0, 0.0], [0.13, 0.0], [0.165, 0.022], [0.14, 0.05], [0.07, 0.054], [0, 0.044]], { round: 0.02, segments: 29 }).at(0.006, 0.484, 0.002, 2).of('knit', 'mustard'),
  ).at(stool.x, 0, stool.z), 0.025);
  put(all( // enamel bucket with a rag over its rim
    turned([[0, 0.01], [0.1, 0.01], [0.105, 0], [0.108, 0.012], [0.142, 0.25], [0.15, 0.256], [0.147, 0.263], [0.138, 0.258], [0.103, 0.02], [0, 0.018]], { round: 0.003, segments: 29, worn: 0.9 }).of('enamel', 'white'),
    tube(Array.from({ length: 9 }, (_, i): P3 => [Math.cos((i / 8) * Math.PI) * 0.146, 0.235 - Math.sin((i / 8) * Math.PI) * 0.1, 0.02 + Math.sin((i / 8) * Math.PI) * 0.125]), 0.0032, { segments: 6 }).of('steel', 'steel'),
  ).at(-1.38, 0, -1.9, 0, 40), 0.025);

  // Shelf on the wall by the stove, sagging under tins and cartons.
  const shelf = (y: number, z: number, l: number) => all(
    block(0.26, 0.03, l, { round: 0.005, worn: 0.7, cells: 0.15 }).bend(([p, q, s]) => [p, q - 0.012 * (1 - (2 * s / l) ** 2), s]).at(X - 0.15, y, z).of('wood', 'pine'),
    ...[z - l * 0.36, z + l * 0.36].map((k) => cut([[0, 0], [0.018, 0], [0.018, 0.17], [0.21, 0.19], [0.21, 0.205], [0, 0.205]], 0.02, { round: 0.004, corner: 0.01 }).at(0, 0, 0, 0, 180).at(X - 0.012, y - 0.225, k).of('paint', 'black')));
  put(all(shelf(1.72, 1.35, 1.5), shelf(2.14, 1.3, 1.4)), 0.03);
  const goods: ColourName[] = ['tomato', 'cream', 'mustard', 'sanayi_blue', 'green', 'white', 'orange', 'turquoise'];
  [[1.735, 0.72, 1.98], [2.155, 0.7, 1.85]].forEach(([y, from, to]) => {
    for (let z = from as number; z < (to as number);) {
      const kind = r();
      if (kind < 0.62) {
        const [radius, h] = [0.036 + r() * 0.026, 0.09 + r() * 0.09];
        put(can(radius, h, r() < 0.75 ? 'enamel' : 'sheet', r() < 0.75 ? goods[Math.floor(r() * goods.length)] as ColourName : 'zinc').at(X - 0.14 - r() * 0.05, (y as number) - 0.008, z + radius, 0, r() * 360), 0.03);
        z += radius * 2 + 0.008 + r() * r() * 0.12;
      } else {
        const l = 0.13 + r() * 0.1;
        put(carton(0.17, 0.09 + r() * 0.08, l, r() < 0.4 ? 'beige' : 'card').at(X - 0.14, (y as number) - 0.007, z + l / 2, 0, (r() - 0.5) * 10), 0.03);
        z += l + 0.015 + r() * 0.05;
      }
    }
  });
  // Wiring: tube along the wall, a switch, a socket.
  put(all(
    tube([[-X + 0.02, 1.62, 1.35], [-X + 0.02, 2.5, 1.352], [-X + 0.022, 2.98, 1.35], [-X + 0.06, 3.02, 1.3], [-X + 0.03, 3.03, 0.6], [-X + 0.03, 3.02, -2.3]], 0.0095, { segments: 10, steps: 6 }).of('paint', 'grey_warm'),
    ...[1.85, 2.4, 2.8].map((y) => block(0.014, 0.012, 0.045, { round: 0.003 }).at(-X + 0.024, y, 1.351).of('steel', 'zinc')),
    turned([[0.045, 0], [0.046, 0.012], [0.036, 0.028], [0, 0.03]], { round: 0.005 }).at(0, 0, 0, 0, 0, -90).at(-X + 0.014, 1.58, 1.35).of('bakelite', 'bakelite_brown'),
    block(0.03, 0.012, 0.008, { round: 0.003 }).at(-X + 0.05, 1.583, 1.35, 0, 0, 25).of('bakelite', 'white'),
  ), 0.05);

  // ---- Clear things ----
  const panes = all(
    cut([[WINDOW.left + 0.05, WINDOW.low + 0.05], [WINDOW.right - 0.05, WINDOW.low + 0.05], [WINDOW.right - 0.05, WINDOW.high - 0.05], [WINDOW.left + 0.05, WINDOW.high - 0.05]], 0.003, { round: 0.0005 }).at(0, 0, -Z - 0.14).of('lens', 'white'),
    teaGlass().at(...TEA).of('lens', 'white'),
    turned([[0, 0.003], [0.045, 0.0], [0.052, 0.012], [0.052, 0.12], [0.042, 0.142], [0.042, 0.155]], { round: 0.008, segments: 23 }).at(...JAR).of('lens', 'tile_blue'),
  );
  put(all(
    turned([[0.0, 0.003], [0.03, 0.002], [0.034, 0.004], [0.052, 0.011], [0.0525, 0.0125], [0.034, 0.007], [0, 0.0055]], { round: 0.002, segments: 29 }).at(TEA[0], TEA[1] - 0.006, TEA[2]).of('porcelain', 'white'),
    tube([[0.0, 0.0125, 0.01], [0.012, 0.0125, 0.045], [0.02, 0.0135, 0.07]], (t) => 0.0018 + (t < 0.2 ? 0.0035 * (1 - t * 5) : 0), { segments: 8, flat: 0.5 }).at(TEA[0] + 0.022, TEA[1] - 0.006, TEA[2] - 0.028).of('steel', 'steel'),
    turned([[0.0455, 0.152], [0.0465, 0.154], [0.0465, 0.172], [0.043, 0.176], [0, 0.177]], { round: 0.002, segments: 23 }).at(...JAR).of('brass', 'brass'),
    ...Array.from({ length: 24 }, (_, i) => turned([[0.0045, -0.0035], [0.0085, -0.0035], [0.0085, 0.0035], [0.0045, 0.0035], [0.0045, -0.0035]], { segments: 6, round: 0.0008 }).at(0, 0, 0, r() * 180, r() * 180).at(JAR[0] + (r() - 0.5) * 0.06, JAR[1] + 0.012 + (i / 24) * 0.058, JAR[2] + (r() - 0.5) * 0.06).of(i % 4 === 0 ? 'brass' : 'steel', i % 4 === 0 ? 'brass' : 'steel')),
  ), 0.03);
  const tea = patch(6, 32, (v, u) => {
    const [ang, k] = [u * Math.PI * 2, 0.0232 * (1 - v)];
    return [Math.sin(ang) * k, 0.079, Math.cos(ang) * k] as const;
  }).of('resin', 'tea').at(...TEA);

  // ---- What years of work left behind ----
  const [back, front2, left, right] = walls.map(([sheet]) => sheet) as [Sheet, Sheet, Sheet, Sheet];
  const seed = (i: number) => i * 17 + 3;
  // On the floor `u` is x + 3 and `v` runs from the door inwards.
  type OnFloor = readonly [x: number, z: number, w: number, h: number, turn: number];
  const onFloor = (name: (typeof MARKS)[number], ...[x, z, w, h, turn]: OnFloor) => mark(ground, name, [x + X, Z + T + 0.1 - z, w, h, turn], floorLift);
  const track = (x: number, z: number, h: number, turn: number) => { const m = onFloor('tyre', x, z, 0.17, h, turn); m.shape.of('rubber', 'black'); return m; };
  const marks: Mark[] = [
    track(0.12, 1.15, 1.9, 3), track(1.38, 0.7, 2.4, 4), track(1.2, -0.35, 1.5, -8),
    ...([[-0.55, 0.45, 0.62, 0.55, 20], [0.95, -0.75, 0.8, 0.7, 130], [-1.35, 0.15, 0.3, 0.32, 70]] as OnFloor[]).map((at) => { const m = onFloor('oil', ...at); m.shape.of('resin', 'oil_old', 0.3); return m; }),
    ...([[-1.75, -0.35, 0.55, 0.6, 0, 'cream'], [-1.55, 0.6, 0.4, 0.4, 80, 'sanayi_blue'], [1.9, 1.7, 0.4, 0.5, 40, 'mustard']] as const).map(([x, z, w, h, turn, c]) => { const m = onFloor('drops', x, z, w, h, turn); m.shape.of('paint', c); return m; }),
    ...([[-0.9, -1.2, 0.9, 0.8, 15], [0.3, -0.2, 0.8, 0.8, 100], [-1.2, 1.5, 0.7, 0.7, 200]] as OnFloor[]).map((at) => { const m = onFloor('scuffs', ...at); m.shape.of('rubber', 'black'); return m; }),
    (() => { const m = mark(front2, 'tally', [4.52, 1.72, 0.5, 0.42, -2], plasterLift(seed(1))); m.shape.of('plaster', 'white'); return m; })(),
    (() => { const m = mark(front2, 'damp', [5.2, 2.7, 1.25, 0.95, 10], plasterLift(seed(1))); m.shape.of('plaster', 'walnut'); return m; })(),
    (() => { const m = mark(back, 'damp', [4.3, 2.55, 1.6, 1.1, 0], plasterLift(seed(0))); m.shape.of('plaster', 'brown'); return m; })(),
    (() => { const m = mark(right, 'soot', [STOVE.at[2] + Z, 2.72, 0.8, 1.0, 0], plasterLift(seed(3))); m.shape.of('plaster', 'soot'); return m; })(),
    (() => { const m = mark(right, 'runs', [1.35 + Z + 0.2, 1.5, 0.5, 0.42, 0], plasterLift(seed(3))); m.shape.of('enamel', 'tomato'); return m; })(),
    (() => { const m = mark(left, 'damp', [0.75, 2.9, 0.9, 0.7, 0], plasterLift(seed(2))); m.shape.of('plaster', 'brown'); return m; })(),
  ];

  const tubes = all(
    tube([a, [a[0], a[1], (a[2] + b[2]) / 2], b], TUBE_LAMP.radius, { segments: 12, steps: 1 }).of('glow', 'glow_cool', 0, 1),
    ball(BULB.radius, 20).bend(([x, y, z]) => [x, y + Math.max(0, y) * 0.5, z]).at(bx, by, bz).of('glow', 'glow_warm', 0, 1),
  );
  const coals = block(0.006, 0.12, 0.196, { round: 0.002, bow: 0, cells: 0.02 }).at(sx - 0.231, 0.46, sz).of('glow', 'glow_orange', 0, 1);
  return { inside, marks, outside: street(), panes, tea, tubes, coals };
}

const TEA: P3 = [-2.33, 0.848, 0.44];
const JAR: P3 = [-2.62, 0.842, 0.66];

/** The tulip glass, thick at the foot. */
const teaGlass = () => turned([[0, 0.002], [0.019, 0.0], [0.021, 0.006], [0.0215, 0.02], [0.0185, 0.05], [0.0215, 0.074], [0.0265, 0.094], [0.0255, 0.0945], [0.02, 0.074], [0.017, 0.05], [0.019, 0.02], [0.014, 0.008], [0, 0.007]], { round: 0.003, segments: 26 });

/** Just enough of a street to give the door something to be bright about. */
function street(): Shape {
  const r = dice(23);
  const out = new Made();
  const flat = (x0: number, x1: number, z0: number, z1: number, step: number, lift: (x: number, z: number) => number) => skin(
    { origin: [x0, 0, z1], right: [1, 0, 0], up: [0, 0, -1], width: x1 - x0, height: z1 - z0 }, spread(0, x1 - x0, step), spread(0, z1 - z0, step), [], (u, v) => lift(x0 + u, z1 - v));
  // Pavement slabs, kerb, road, the same again on the other side.
  for (let i = 0; i < 22; i++) {
    for (let k = 0; k < 2; k++) {
      const w = 0.72;
      const x = (i - 11) * (w + 0.012) + 0.4 + k * 0.33;
      out.add(block(w, 0.08, 0.62, { round: 0.01, worn: 0.4, cells: 0.8 }).at(x, -0.052 + r() * 0.008, 3.2 + k * 0.632, (r() - 0.5) * 0.8, 0, (r() - 0.5) * 0.8).of('concrete', r() < 0.25 ? 'grey_warm' : 'concrete'));
    }
  }
  for (const z of [4.24, 9.55]) for (let i = 0; i < 17; i++) out.add(block(0.98, 0.2, 0.15, { round: 0.018, worn: 0.5, cells: 1 }).at((i - 8) * 0.99, -0.1, z, 0, 0, (r() - 0.5) * 0.5).of('concrete', 'chalk'));
  out.add(flat(-9, 9, 4.2, 9.6, 0.45, (x, z) => -0.13 + 0.05 * (1 - ((z - 6.9) / 2.8) ** 2) + 0.008 * wobble(x, z, 2)[0]).of('asphalt', 'asphalt').wear((p, _n, m) => {
    m[3] = Math.max(0, wobble(p[0] * 0.7, 3, p[2] * 1.3)[0] - 0.5) * 0.5; m[2] = 0.25 * ease(0.8, 0.1, Math.min(p[2] - 4.2, 9.6 - p[2]));
  }));
  out.add(flat(-9, 9, 9.5, 11.2, 0.6, () => 0).of('concrete', 'concrete'));

  // Houses: each a little different, none quite upright.
  // A curtain is drawn where somebody is at home, and glows in the evening.
  const lived = (house: number, column: number) => (house === 1 && column === 2) || (house === 2 && column === 0);
  const plaster: ColourName[] = ['mustard', 'plaster_blue', 'cream', 'pink'];
  const trim: ColourName[] = ['cream', 'white', 'green_dark', 'walnut'];
  [[-6.9, 4.4, 4.6], [-2.6, 4.1, 5.5], [1.75, 4.3, 4.3], [6.4, 4.7, 5.9]].forEach(([x, w, h], k) => {
    const [cx, wide, tall] = [x as number, w as number, h as number];
    const face = 11.2;
    const house = new Made();
    house.add(block(wide, tall, 3, { round: 0.04, worn: 0.3, bow: 0.001, cells: 0.9 }).at(0, tall / 2, 1.5).of('plaster', plaster[k] as ColourName).wear((p, _n, m) => {
      m[2] = 0.4 * ease(1.0, 0, p[1]); m[1] = Math.max(0, wobble(p[0] * 1.2 + k, p[1] * 1.4, 1)[0] - 0.55) * 1.2;
    }));
    house.add(block(wide + 0.3, 0.12, 3.3, { round: 0.03, cells: 0.8 }).at(0, tall + 0.05, 1.45, 0, 0, 0.4).of('sheet', 'tin_roof'), block(wide - 0.02, 0.34, 0.06, { round: 0.015 }).at(0, 0.17, 0).of('concrete', 'concrete_dark'));
    const colour = trim[k] as ColourName;
    const columns = 3;
    for (let row = 1; row < 2; row++) {
      for (let c = 0; c < columns; c++) {
        const [u, v] = [(c - 1) * (wide / 3.2), 2.55 + 0.72];
        house.add(
          block(0.82, 1.28, 0.05, { round: 0, bow: 0 }).at(u, v, -0.005).of(lived(k, c) ? 'weave' : 'lens', lived(k, c) ? 'paper_yellow' : 'navy', 0, lived(k, c) ? GLOWS : 0),
          ...[-0.42, 0.42].map((o) => block(0.07, 1.36, 0.09, { round: 0, bow: 0.002 }).at(u + o, v, -0.03).of('paint', colour)),
          ...[-0.66, 0.2, 0.66].map((o) => block(0.86, 0.065, 0.085, { round: 0, bow: 0.002 }).at(u, v + o, -0.03).of('paint', colour)),
          block(0.045, 1.3, 0.06, { round: 0, bow: 0.002 }).at(u, v, -0.03).of('paint', colour),
          block(1.02, 0.06, 0.2, { round: 0 }).at(u, v - 0.72, -0.07).of('concrete', 'chalk'));
        if ((c + k) % 2 === 0) {
          for (const o of [-1, 1]) house.add(block(0.4, 1.3, 0.04, { round: 0, bow: 0.003 }).at(0.2 * o, 0, 0).at(u + o * 0.47, v, -0.05, 0, o * (8 + r() * 14)).of('paint', k % 2 ? 'green' : 'blue'));
        } else for (let j = 0; j < 3; j++) house.add(ball(0.13, 10).bend(([p, q, s]) => [p * (1 + 0.2 * Math.sin(q * 60 + j)), q, s * (1 + 0.2 * Math.sin(p * 50))]).at(u - 0.3 + j * 0.28, v - 0.56, -0.13).of('sponge', j === 1 ? 'tomato' : 'green'));
      }
    }
    // Ground floor: a shutter, a shop window, or a door.
    const base = 0.02;
    if (k % 2 === 0) {
      const w2 = wide * 0.5;
      house.add(patch(48, 3, (v, u) => [(0.5 - u) * w2, base + v * 2.2, -0.03 - 0.016 * Math.sin(v * 100)] as const).at(-wide * 0.14, 0, 0).of('sheet', k === 0 ? 'zinc' : 'plaster_green').wear((p, _n, m) => { m[2] = 0.35 * ease(0.7, 0, p[1]); m[1] = 0.2; }));
      house.add(block(w2 + 0.16, 0.3, 0.2, { round: 0.02 }).at(-wide * 0.14, 2.36, -0.06).of('paint', 'sanayi_blue'));
    } else {
      house.add(block(1.05, 1.5, 0.05, { round: 0.01 }).at(-1.05, 1.35, -0.005).of('weave', 'paper_yellow', 0, GLOWS), block(1.05, 1.5, 0.05, { round: 0.01 }).at(0.05, 1.35, -0.005).of('lens', 'charcoal'), ...[-1.6, -0.5, 0.6].map((o) => block(0.08, 1.62, 0.1, { round: 0.012, worn: 0.5 }).at(o, 1.35, -0.03).of('paint', colour)), ...[0.56, 2.14].map((o) => block(2.3, 0.1, 0.12, { round: 0.012, worn: 0.5 }).at(-0.5, o, -0.03).of('paint', colour)));
      // Cloth in lengths of two colours, each sagging a little between the bars.
      const lengths = 9;
      const stripes = all(...Array.from({ length: lengths }, (_, i) => patch(5, 3, (v, u) => {
        const across = (i + u) / lengths;
        return [(0.5 - across) * 2.7, 2.62 - v * 0.62 - 0.035 * Math.sin(u * Math.PI) * v, -0.04 - v * 1.05];
      }).of('weave', i % 2 ? 'cream' : 'tomato')));
      house.add(stripes.at(-0.5, 0, 0));
      house.add(stripes.copy().flipped().at(0, -0.004, 0));
    }
    house.add(block(0.92, 2.1, 0.07, { round: 0.015, worn: 0.6 }).at(wide * 0.36, 1.06, -0.01).of('wood_painted', k === 2 ? 'sour_cherry' : 'green_dark'), ball(0.03, 8).at(wide * 0.36 - 0.34, 1.02, -0.07).of('brass', 'brass'));
    house.add(tube([[wide / 2 - 0.12, 0.05, -0.09], [wide / 2 - 0.115, tall * 0.5, -0.085], [wide / 2 - 0.12, tall, -0.09]], 0.045, { segments: 12 }).of('sheet', 'zinc'));
    out.add(house.at(0, 0, 0, 0, (r() - 0.5) * 1.2, (r() - 0.5) * 0.7).at(cx, 0, face + (r() - 0.5) * 0.3));
  });
  // Pole, wires, a tree, a bench of crates.
  out.add(
    tube([[-1.35, -0.1, 9.9], [-1.33, 2.8, 9.9], [-1.3, 5.6, 9.88]], (t) => 0.085 - t * 0.03, { segments: 12 }).of('wood', 'walnut'),
    block(1.1, 0.09, 0.09, { round: 0.012 }).at(-1.3, 5.25, 9.82, 0, 8).of('wood', 'walnut'),
    ...[-0.45, 0, 0.45].flatMap((o, i) => [
      tube([[-9, 5.7 - i * 0.05, 9.5], [-5, 5.02, 9.6], [-1.3 + o, 5.36, 9.8], [4, 4.95 - i * 0.04, 9.7], [9, 5.6, 9.6]], 0.011, { segments: 4, steps: 6 }).of('rubber', 'black'),
      turned([[0.02, 0], [0.032, 0.02], [0.022, 0.045], [0.03, 0.06], [0.016, 0.085], [0, 0.09]], { segments: 12, round: 0.006 }).at(-1.3 + o, 5.29, 9.82 - o * 0.14).of('porcelain', 'white')]),
    tube([[3.6, -0.1, 9.95], [3.66, 1.2, 9.95], [3.55, 2.3, 9.9], [3.62, 3.1, 9.95]], (t) => 0.13 - t * 0.06, { segments: 12 }).of('wood', 'walnut'),
    ...Array.from({ length: 11 }, (_, i) => {
      const [t, k] = [i * 2.4, 0.42 + r() * 0.3];
      return ball(k, 16).bend(([p, q, s]) => {
        const w = wobble(p * 9 + i, q * 9, s * 9);
        return [p * (1 + w[0] * 0.16), q * (0.85 + w[1] * 0.14), s * (1 + w[2] * 0.16)];
      }).at(3.6 + Math.sin(t) * 0.75 * (0.4 + r()), 3.3 + r() * 1.35, 9.9 + Math.cos(t) * 0.6 * (0.4 + r())).of('sponge', i % 3 === 0 ? 'olive' : 'green');
    }),
    carton(0.6, 0.4, 0.45).at(-3.4, 0, 10.6, 0, 12), carton(0.45, 0.32, 0.4, 'beige').at(-3.35, 0.4, 10.62, 0, -7),
  );
  return out;
}
