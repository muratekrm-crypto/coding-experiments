/**
 * The long side of the corner house, towards the side street. Whoever comes from the station sees it first, so the shop had its name
 * painted on it the year it opened, with a hand that points round the corner. Nobody has painted over it since, only rain and sun have.
 */
import type { Span } from '../../shared/grid';
import type { Gap } from './house';
import type { MeshBuilder, Paint, Shade, Vec3, Wear } from './mesh';
import { profile, pull, type Course } from './moulding';
import { besides } from './rooms';
import { write, type Surface } from '../writing/onsurface';
import type { Alphabet } from '../writing/alphabet';

const SIDE = 21.5;
const TOP = 7.3;
const BACK = -22;
const STREET_SIDE = 0.5;
/** Where one stands before it, left is the street and right the lane behind the houses. */
const RIGHT: Vec3 = [0, 0, -1];
const UP: Vec3 = [0, 1, 0];
const OUT: Vec3 = [1, 0, 0];
const course = (z: number, y: number, up: Vec3 = UP, along: Vec3 = RIGHT): Course => ({ at: [SIDE, y, z], along, out: OUT, up });

const PLINTH = 0.46;
const STONE: Paint = { material: 'stone', ink: 'oat' };
const IRON: Paint = { material: 'enamel_bottle' };
const plinth = profile([[-0.01, 0], [0.045, 0], [0.045, PLINTH - 0.035], [0.02, PLINTH], [-0.01, PLINTH + 0.004]]);
const coping = profile([[-0.01, -0.02], [0.05, -0.012], [0.06, 0.02], [0.1, 0.05], [0.1, 0.17], [0.09, 0.2], [-0.3, 0.22]]);
const sillStone = profile([[-0.14, -0.085], [0.07, -0.085], [0.08, -0.07], [0.08, -0.016], [0.07, -0.004], [-0.14, 0.02]]);

/** Upstairs: two windows, and one that was walled up when glass was taxed, or so it is said. */
const WINDOWS: readonly { z: Span; y: Span; isBlind: boolean }[] = [
  { z: [-2.5, -1.54], y: [4.35, 5.85], isBlind: false },
  { z: [-5.08, -4.12], y: [4.35, 5.85], isBlind: false },
  { z: [-18.1, -17.14], y: [4.35, 5.85], isBlind: true },
];
const SIGN = { z: [-14.7, -7] as Span, y: [2.85, 6.45] as Span };
/** So far its ground goes on behind the wall around it, and no sky shines through between them. */
const LAP = 0.015;
/** The pipe comes down between the house and the rooms behind it. */
const PIPE = -6;
/** Where the plaster has come down: its middle, and how large. */
const FALLEN: readonly (readonly [z: number, y: number, size: number])[] = [[-15.9, 1.05, 0.52], [-6.55, 6.35, 0.4], [-20.2, 3.1, 0.62], [-9.1, 1.5, 0.2]];

const waves = (z: number, y: number) => 0.5 + 0.2 * Math.sin(z * 1.7 + y * 2.3) + 0.17 * Math.sin(z * 4.1 - y * 1.3 + 1) + 0.13 * Math.sin(z * 0.9 - y * 5.2 + 2);

export function buildCornerSide(solid: MeshBuilder, gaps: readonly Gap[], alphabet: Alphabet | null, holeOf: (gap: Gap) => { along: Span; y: Span }): void {
  const wall: Paint = { material: 'plaster', ink: 'butter' };
  const near = (y: number) => 0.4 + 0.6 * besides(y, 1.2);
  const under = (y: number) => 0.62 + 0.38 * besides(TOP - y, 0.5);
  const doors = gaps.map(holeOf);
  const sills = [...WINDOWS.map(({ z, y }) => ({ z, y: y[0] - 0.08 })), ...gaps.filter(({ opening }) => opening.kind === 'window').map(({ span, opening }) => ({ z: span, y: opening.sill }))];
  const streaks = [...sills.flatMap(({ z: [a, b], y }, i) => [[a - 0.05, y, 1.1 - 0.2 * (i % 3), 0.07], [b + 0.05, y, 0.7 + 0.25 * (i % 2), 0.07]]), [PIPE + 0.12, TOP, 2.6, 0.16], [-12.2, TOP, 1.1, 0.2], [-19.4, TOP, 2, 0.24], [-16.3, TOP, 1.5, 0.18]] as [number, number, number, number][];
  const wear: Wear = (_x, y, z) => {
    let dirt = 0.42 * Math.max(0, 1 - y / 1.1) ** 1.4 + 0.24 * Math.max(0, 1 - (TOP - y) / 0.7) + 0.16 * Math.max(0, waves(z * 0.7, y * 0.8) - 0.45);
    for (const [at, high, long, wide] of streaks) {
      const down = high - y;
      if (down >= 0 && down <= long) dirt += 0.42 * (1 - down / long) * Math.max(0, 1 - Math.abs(z - at) / wide);
    }
    return Math.min(0.72, dirt);
  };
  const inside = (value: number, [from, to]: Span) => value > from + 0.02 && value < to - 0.02;
  const cuts = {
    z: [...streaks.flatMap(([at, , , wide]) => [at - wide, at, at + wide]), ...Array.from({ length: 21 }, (_, i) => BACK + i * 1.07)].filter((z) => inside(z, [BACK, STREET_SIDE])),
    y: [...new Set([0.1, 0.3, 0.7, 1.1, 1.9, 3.3, 5.1, ...streaks.flatMap(([, y, long]) => [y - long, y - long / 2, y]), TOP - 0.7, TOP - 0.3])].filter((y) => inside(y, [0, TOP])),
  };
  const shade: Shade = (_x, y) => near(y) * under(y);
  solid.face({
    axis: 0, sign: 1, at: SIDE, z: [BACK, STREET_SIDE], y: [0, TOP], paint: { ...wall, second: 'clay', isWorn: true }, wear, cuts, shade,
    holes: [...doors.map(({ along, y }) => ({ z: along, y })), ...WINDOWS.map(({ z, y }) => ({ z, y })), { z: [SIGN.z[0] + LAP, SIGN.z[1] - LAP], y: [SIGN.y[0] + LAP, SIGN.y[1] - LAP] }],
  });
  for (const { z, y, isBlind } of WINDOWS) window(solid, z, y, isBlind, wall);
  sign(solid, alphabet);

  // A foot of stone, except before the door, and lower than the window.
  const open = gaps.filter(({ opening }) => opening.sill < PLINTH).map(({ span }) => span).toSorted((a, b) => b[0] - a[0]);
  let left = STREET_SIDE - 0.01;
  for (const [from, to] of [...open.map(([a, b]): Span => [a - 0.014, b + 0.014]), [BACK, BACK] as Span]) {
    const half = (left - to) / 2;
    pull(solid, plinth, { course: course((left + to) / 2, 0), cuts: Array.from({ length: Math.ceil(half) + 1 }, (_, i) => -half + (2 * half * i) / Math.ceil(half)), paint: { ...STONE, ink: 'sand' }, shade: (_x, y) => 0.35 + 0.65 * Math.min(1, y / 0.3), capped: true });
    left = from;
  }
  // Stones at the corner, long and short by turns, seen from both streets.
  solid.bar({ x: [SIDE - 0.06, SIDE + 0.006], y: [0, TOP], z: [STREET_SIDE - 0.06, STREET_SIDE + 0.006], paint: wall });
  const high = 0.38;
  for (let i = 0; PLINTH + (i + 1) * high < TOP; i++) {
    const long = i % 2 ? 0.3 : 0.46;
    solid.bar({ x: [SIDE - (i % 2 ? 0.46 : 0.3), SIDE + 0.03], y: [PLINTH + i * high + 0.006, PLINTH + (i + 1) * high - 0.006], z: [STREET_SIDE - long, STREET_SIDE + 0.03], paint: { ...STONE, ink: i % 5 === 2 ? 'sand' : 'oat' }, bevel: 0.014 });
  }
  const long = (STREET_SIDE - BACK) / 2;
  pull(solid, coping, { course: course((STREET_SIDE + BACK) / 2 + 0.05, TOP), cuts: Array.from({ length: 9 }, (_, i) => -long + (long * i) / 4), paint: { material: 'plaster', ink: 'milk' }, shade: (_x, y) => (y < TOP + 0.03 ? 0.6 : 1), capped: true });
  pipe(solid);
  for (const [z, y, size] of FALLEN) fallen(solid, z, y, size);
}

function window(solid: MeshBuilder, z: Span, y: Span, isBlind: boolean, wall: Paint): void {
  const deep = isBlind ? 0.07 : 0.13;
  const back = SIDE - deep;
  const plain: Paint = { material: 'plaster', ink: isBlind ? 'butter' : 'milk' };
  solid.face({ axis: 2, sign: 1, at: z[0], y, x: [back, SIDE], paint: plain, shade: () => 0.75 });
  solid.face({ axis: 2, sign: -1, at: z[1], y, x: [back, SIDE], paint: plain, shade: () => 0.75 });
  solid.face({ axis: 1, sign: -1, at: y[1], z, x: [back, SIDE], paint: plain, shade: () => 0.6 });
  const middle = (z[0] + z[1]) / 2;
  const half = (z[1] - z[0]) / 2;
  pull(solid, sillStone, { course: course(middle, y[0]), cuts: [-half - 0.07, half + 0.07], paint: STONE, shade: (_x, at) => (at < y[0] - 0.06 ? 0.6 : 1), capped: true });
  if (isBlind) {
    solid.face({ axis: 0, sign: 1, at: back, z, y, paint: { ...wall, second: 'clay', mix: 0.3 }, rings: [0.06, 0.2], shade: (_x, at) => 0.6 + 0.4 * besides(y[1] - at, 0.4) });
    return;
  }
  solid.face({ axis: 0, sign: 1, at: back + 0.01, z, y, paint: { material: 'enamel_navy' }, shade: () => 0.7 });
  const milk: Paint = { material: 'wood_paint_milk' };
  const bar = (along: Span, up: Span) => solid.bar({ x: [back, back + 0.05], z: along, y: up, paint: milk });
  bar([z[0], z[0] + 0.06], y);
  bar([z[1] - 0.06, z[1]], y);
  for (const at of [y[0], (y[0] + y[1]) / 2, y[1] - 0.06]) bar(z, [at, at + 0.06]);
}

/** What is left of paint after forty years, in patches as large as a hand is wide seen from here. */
const gone: Wear = (_x, y, z) => Math.min(0.94, Math.max(0.24, 0.12 + 0.85 * waves(z * 1.3, y * 1.6) + 0.22 * Math.max(0, 1 - (y - SIGN.y[0]) / 0.8)));

function sign(solid: MeshBuilder, alphabet: Alphabet | null): void {
  const { z, y } = SIGN;
  const steps = ([from, to]: Span, step: number) => Array.from({ length: Math.round((to - from) / step) - 1 }, (_, i) => from + (i + 1) * step);
  // The ground of it was cream. At its edges it has let go first.
  const edge = (at: number, up: number) => Math.max(0, 1 - Math.min(at - z[0], z[1] - at, up - y[0], y[1] - up) / 0.28);
  solid.face({ axis: 0, sign: 1, at: SIDE - 0.003, z, y, paint: { material: 'plaster', ink: 'oat', second: 'butter', isWorn: true }, cuts: { z: steps(z, 0.35), y: steps(y, 0.3) }, wear: (_x, up, at) => Math.min(1, 0.8 * gone(0, up, at) + edge(at, up)) });
  if (!alphabet) return;
  const middle = (z[0] + z[1]) / 2;
  const paint = (ink: 'bottle' | 'tomato'): Paint => ({ material: 'plaster', ink, second: 'oat', isWorn: true });
  const surface = (at: number, up: number): Surface => ({ at: [SIDE, up, at], along: RIGHT, up: UP });
  const line = (text: string, up: number, height: number, face: 'caprasimo' | 'grotesk', ink: 'bottle' | 'tomato', at = middle, most = 6.9) =>
    write(solid, alphabet, surface(at, up), { text, face, height, most, track: 0.05, paint: paint(ink), lift: 0.004, wear: (x, a, b) => 0.72 * gone(x, a + 0.4, b) });
  line('E. QUILL', 5.42, 0.66, 'caprasimo', 'bottle');
  line('& DAUGHTER', 4.56, 0.58, 'caprasimo', 'bottle');
  line('TEA · TWINE · TINNED PEACHES', 4.02, 0.24, 'grotesk', 'tomato');
  line('ROUND THE CORNER', 3.22, 0.36, 'caprasimo', 'bottle', middle - 0.55, 5.2);
  hand(solid, middle + 2.72, 3.4, paint('bottle'), paint('tomato'));
}

/** A hand in a cuff that points to the street. z and y: the middle of its cuff. */
function hand(solid: MeshBuilder, z: number, y: number, ink: Paint, red: Paint): void {
  const shape = (points: readonly (readonly [number, number])[], paint: Paint) => {
    const area = points.reduce((sum, [a, b], i) => sum + (points.at(i - 1) as readonly [number, number])[0] * b - a * (points.at(i - 1) as readonly [number, number])[1], 0);
    // z runs to the left here.
    const ids = (area > 0 ? points.toReversed() : points).map(([a, b]) => solid.vertex([SIDE + 0.004, y + b, z + a], OUT, 1, [a, b], paint, 0.6 * gone(0, y + b, z + a)));
    for (let i = 2; i < ids.length; i++) solid.triangle(ids[0] as number, ids[i - 1] as number, ids[i] as number);
  };
  shape([[-0.42, -0.2], [-0.42, 0.2], [-0.2, 0.17], [-0.2, -0.17]], red);
  shape([[-0.17, -0.15], [-0.17, 0.15], [0.06, 0.17], [0.2, 0.12], [0.2, -0.16], [0.04, -0.18]], ink);
  shape([[0.2, 0.03], [0.2, 0.12], [0.62, 0.105], [0.66, 0.075], [0.62, 0.045]], ink);
  shape([[0.0, 0.17], [0.05, 0.24], [0.13, 0.27], [0.17, 0.23], [0.12, 0.155]], ink);
}

function pipe(solid: MeshBuilder): void {
  const radius = 0.045;
  const ring = Array.from({ length: 9 }, (_, i): [number, number] => [radius * Math.cos((i / 8) * 2 * Math.PI), radius * Math.sin((i / 8) * 2 * Math.PI)]);
  const line = (from: number, to: number, more = 0) => pull(solid, profile(ring.map(([a, b]) => [a * (1 + more / radius) + 0.075, b * (1 + more / radius)])), { course: { at: [SIDE, to, PIPE], along: [0, -1, 0], out: OUT, up: [0, 0, -1] }, cuts: [0, to - from], paint: IRON, shade: (_x, y) => 0.6 + 0.4 * Math.min(1, y / 0.6), capped: more > 0 });
  line(0.1, TOP - 0.24);
  for (const y of [1.1, 3, 4.9, 6.5]) line(y, y + 0.07, 0.009);
  // The box under the coping in which the water collects.
  solid.bar({ x: [SIDE + 0.004, SIDE + 0.17], y: [TOP - 0.3, TOP - 0.04], z: [PIPE - 0.12, PIPE + 0.12], paint: IRON, bevel: 0.012 });
}

/** The plaster came down in one piece, and the bricks have been looking out since. */
function fallen(solid: MeshBuilder, z: number, y: number, size: number): void {
  const count = 13;
  const rim = (more: number, out: number, paint: Paint, open: number) => Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * 2 * Math.PI;
    const wide = size * (1 + 0.22 * Math.sin(i * 2.4 + z) + 0.14 * Math.sin(i * 5.1 + y)) + more;
    const [a, b] = [Math.cos(angle) * wide * 1.15, Math.sin(angle) * wide * 0.85];
    return solid.vertex([SIDE + out, y + b, z - a], OUT, open * (b > 0 && more <= 0 ? 0.7 : 1), [z - a, y + b], paint);
  });
  const fan = (ids: readonly number[], paint: Paint, out: number) => {
    const middle = solid.vertex([SIDE + out, y, z], OUT, 0.95, [z, y], paint);
    for (let i = 0; i < count; i++) solid.triangle(middle, ids[i] as number, ids[(i + 1) % count] as number);
  };
  const coat: Paint = { material: 'plaster', ink: 'sand' };
  fan(rim(0.05, 0.003, coat, 1), coat, 0.003);
  const bricks: Paint = { material: 'brick', ink: 'clay' };
  fan(rim(0, 0.006, bricks, 0.9), bricks, 0.006);
}
