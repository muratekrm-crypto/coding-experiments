// What the Supply Locker sells and the game never shows in the round: the shoes, the apron, the tip jar and the rest,
// made for their product pictures only (photoshots.ts poses them, photos.ts photographs them). Every one is seen at
// the size of a stamp, so each is one clear shape in the diner's colours, with the few details that say what it is.
//
// x is ahead (toward the camera at turn 0), y to the thing's left, z up; it stands on z = 0. Sizes are roughly those of
// the things themselves in the game's metres, so that the grain of what they are made of (surface.ts) sits right.

import { PLATE_DONUT } from '../content/plates.ts';
import { laid, served } from './bits.ts';
import { MeshBuilder, circle, curve, profile, rect, shape } from './build.ts';
import { jimmy, seeded } from './glaziermodel.ts';

const TAU = Math.PI * 2;
const TEAL = '#1F7A78';
const MINT = '#8FD8C4';
const AQUA = '#3FE0D0';
const CREAM = '#F7EBD2';
const CHROME = '#C3CBD5';
const STEEL = '#C9CED6';
const BRASS = '#DDB866';
const GOLD = '#EDBB45';
const CHERRY = '#D7263D';
const BUTTER = '#FFD25A';
const PINK = '#FF7FB2';
const RUBBER = '#2F3238';
const INK = '#2B2220';
const PAPER = '#FFF9EA';
const LINEN = '#FBF8F0';
const WOOD = '#B5713C';
const LEAF = '#3FA45F';
export const JIMMIES = ['#E8364F', '#FF8A2B', '#FFD23F', '#3DBE6C', '#3D8BFF', '#9B5DE5', '#FF7FB2', '#FFF4E0'] as const;

type Build = (b: MeshBuilder) => void;

/** A model and how open each corner of it is, worked out in cubes `cell` metres a side; `floor`: whether it stands on the counter. */
export function made(cell: number, build: Build, floor = true): MeshBuilder {
  const b = new MeshBuilder();
  build(b);
  return b.occlude(cell, floor ? { floor: 0 } : {});
}

/** `n` sprinkles, each put where `at` says: x, y, z, turned about the upright, tipped up. */
function strew(b: MeshBuilder, n: number, seed: number, at: (rnd: () => number, i: number) => readonly [number, number, number, number, number], len = 0.055, r = 0.0125): void {
  const rnd = seeded(seed);
  for (let i = 0; i < n; i++) {
    const [x, y, z, yaw, tip] = at(rnd, i);
    const k = (i * 5 + Math.floor(rnd() * 3)) % JIMMIES.length;
    b.mat('plastic', JIMMIES[k], 0.62).push().translate(x, y, z).rotate(2, yaw).rotate(1, tip);
    if (!laid(b, k, len, r)) jimmy(b, len, r, 6);
    b.pop();
  }
}

/** A heap of sprinkles over an ellipse rx by ry, h high in the middle, its foot at z. */
function heap(b: MeshBuilder, z: number, rx: number, ry: number, h: number, n: number, seed: number, len = 0.055, r = 0.0125): void {
  // (something dark under them, where they leave a gap)
  b.mat('plastic', served.plate === PLATE_DONUT ? '#8E3F55' : '#7A5430', 0.3).shade(0.5).sheet(18, 5, (p, q) => [Math.cos(p * TAU) * rx * (1 - q), Math.sin(p * TAU) * ry * (1 - q), z - r + h * (1 - (1 - q) ** 2)], { size: [1, 0.3] }).shade();
  strew(b, n, seed, (rnd, i) => {
    // evenly over the heap, from the rim in
    const d = Math.sqrt((i + 0.5) / n) * 0.95;
    const a = i * 2.39996 + rnd() * 0.5;
    return [Math.cos(a) * rx * d, Math.sin(a) * ry * d, z + h * (1 - d * d) + rnd() * r * 0.8, rnd() * TAU, (rnd() - 0.5) * 0.7];
  }, len, r);
}

/** Small print, too small to read: words along y from y0 to y1 at height z, h tall, on paper that lies flat and is read from +x looking back. */
export function words(b: MeshBuilder, x: number, y0: number, y1: number, z: number, h: number, seed: number): void {
  const rnd = seeded(seed);
  for (let y = y0; y < y1 - h; ) {
    const long = Math.min(y1 - y, h * (1.5 + rnd() * 3));
    b.quad([x + h / 2, y, z], [x + h / 2, y + long, z], [x - h / 2, y + long, z], [x - h / 2, y, z]);
    y += long + h * 0.9;
  }
}

/** A flat print on the counter-facing up side of something: a rectangle about (x, y), dx by dy. */
export function patch(b: MeshBuilder, x: number, y: number, z: number, dx: number, dy: number): MeshBuilder {
  return b.quad([x - dx / 2, y - dy / 2, z], [x + dx / 2, y - dy / 2, z], [x + dx / 2, y + dy / 2, z], [x - dx / 2, y + dy / 2, z]);
}

/** A star of five points, r out to its tips, as an outline. */
export const star = (r: number): ReturnType<typeof shape> => shape(Array.from({ length: 10 }, (_, i) => [Math.cos((i / 10) * TAU) * r * (i % 2 ? 0.46 : 1), Math.sin((i / 10) * TAU) * r * (i % 2 ? 0.46 : 1), r * 0.04]), 1);

/** A coin lying at (x, y, z), its radius r. */
export function coin(b: MeshBuilder, x: number, y: number, z: number, r: number, hex = GOLD): void {
  const t = r * 0.2;
  b.push().translate(x, y, z).mat('brass', hex, 0.9);
  b.turn([[r * 0.94, 0], [r, t * 0.2], [r, t * 0.8], [r * 0.93, t], [r * 0.84, t], [r * 0.8, t * 0.72], [0, t * 0.72]], 28);
  b.mat('brass', '#B98A2A', 0.9).push().translate(0, 0, t * 0.72).slab(star(r * 0.5), 0, t * 0.16, t * 0.06, { concave: true, open: 'back' }).pop();
  b.pop();
}

// ---- hands ----

/** Three peas, one of them at (x, y): what quick fingers are practised on. */
export function peas(places: readonly (readonly [number, number, number])[], r: number): MeshBuilder {
  const b = new MeshBuilder();
  for (const [x, y, z] of places) b.mat('plastic', '#6FBF45', 0.66).ball(x, y, z, r, 18, 12);
  return b;
}

/** A cuff of soft red rubber over the tip of a tweezers' arm, whose tip is at x (its middle at y, z 0). */
export function softTip(b: MeshBuilder, x: number, y: number, side: 1 | -1): void {
  b.push().translate(x - 0.034, y + side * 0.0042, 0).rotate(2, -side * 0.12).rotate(1, Math.PI / 2);
  b.mat('rubber', CHERRY, 0.45).turn([[0.0046, 0], [0.0056, 0.002, 0.001], [0.0056, 0.004], [0.0049, 0.006], [0.0052, 0.03], [0.0044, 0.0385, 0.003], [0, 0.0405]], 16);
  b.pop();
}

/** A terry sweatband, its middle at the origin round the x axis, r inside. */
export function sweatband(r: number, long: number): MeshBuilder {
  const b = new MeshBuilder();
  b.push().rotate(1, Math.PI / 2);
  const t = r * 0.42;
  const ring = (z0: number, z1: number, hex: string, over: number): void => void b.mat('cloth', hex).turn([[r + t + over, z0], [r + t + over + 0.0008, (z0 + z1) / 2], [r + t + over, z1]], 28);
  b.mat('cloth', LINEN).turn([[r, -long / 2], [r + t * 0.6, -long / 2 - t * 0.2], [r + t, -long / 2 + t * 0.5], [r + t * 1.06, 0], [r + t, long / 2 - t * 0.5], [r + t * 0.6, long / 2 + t * 0.2], [r, long / 2]], 28);
  ring(-long * 0.22, -long * 0.06, CHERRY, 0.0012);
  ring(long * 0.06, long * 0.22, TEAL, 0.0012);
  b.pop();
  return b;
}

/** A tape measure, its tape out along -y for `out` metres. */
export function tapeMeasure(out: number): MeshBuilder {
  return made(0.004, (b) => {
    const w = 0.05;
    b.push().translate(0, 0, 0.062).rotate(1, Math.PI / 2).translate(0, 0, -w / 2);
    // (seen from its side: x is down, y along)
    const body = shape([[0.062, -0.066, 0.012], [0.062, 0.05, 0.03], [-0.02, 0.066, 0.036], [-0.06, 0.02, 0.04], [-0.05, -0.05, 0.034]], 4);
    b.mat('enamel', BUTTER).slab(body, 0, w, 0.007, { steps: 3 });
    for (const z of [-0.0004, w + 0.0004]) b.push().translate(-0.002, 0.002, z).rotate(0, z < 0 ? Math.PI : 0).mat('chrome', CHROME).turn([[0.041, 0], [0.041, 0.0022, 0.0015], [0.034, 0.0022], [0.032, 0.0008]], 26).mat('enamel', CHERRY).turn([[0.032, 0.0008], [0, 0.0012]], 26).pop();
    b.pop();
    // the tape: a little hollow across, ticks on it, a hook at its end
    const z = 0.009;
    b.mat('enamel', '#FFE48A').sheet([0, 0.25, 0.5, 0.75, 1], 1, (p, q) => [(0.5 - p) * 0.034, -0.05 - out * (1 - q), z + 0.0045 * (2 * p - 1) ** 2], { size: [0.034, out], both: true });
    b.color(INK, 0.3);
    for (let i = 1; i < out / 0.02; i++) {
      const y = -0.05 - i * 0.02;
      const l = i % 5 === 0 ? 0.026 : 0.012;
      b.quad([0.0165, y - 0.0016, z + 0.0053], [0.0165, y + 0.0016, z + 0.0053], [0.0165 - l, y + 0.0016, z + 0.0012], [0.0165 - l, y - 0.0016, z + 0.0012]);
    }
    b.mat('steel', STEEL).block(0, -0.05 - out, 0.007, 0.034, 0.004, 0.02, 0.001);
  });
}

/** A round tin of floor wax, its lid leaning on it, a swipe taken out. */
export function waxTin(): MeshBuilder {
  return made(0.005, (b) => {
    b.mat('enamel', TEAL).turn([[0.08, 0], [0.088, 0.002, 0.003], [0.088, 0.044, 0.003], [0.083, 0.0455], [0.082, 0.04]], 40);
    b.mat('enamel', CREAM).turn([[0.0885, 0.012], [0.0885, 0.034]], 40);
    b.mat('enamel', CHERRY).turn([[0.089, 0.021], [0.089, 0.025]], 40);
    // the wax, and what two fingers took of it
    b.mat('plastic', '#F6C65B', 0.72).turn([[0.082, 0.037], [0.066, 0.0385], [0.0, 0.0385]], 40);
    const dent = Array.from({ length: 13 }, (_, i) => [Math.cos(0.6 + i * 0.16) * 0.048, Math.sin(0.6 + i * 0.16) * 0.048, 0.0392]);
    for (const [r, hex] of [[1.22, '#DFA63A'], [0.86, '#DFA63A']] as const) b.mat('plastic', hex, 0.75).tube(dent.map(([x, y, z]) => [x * r, y * r, z - 0.003]), 0.0072, 8, { ends: 'round', size: (t) => 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 1.2 + 0.05)) });
    // the lid stands behind, its label showing
    b.push().translate(-0.105, 0.045, 0.004).rotate(2, 0.35).rotate(1, 1.17).translate(-0.088, 0, 0);
    b.mat('enamel', TEAL).turn([[0.0905, -0.016], [0.0915, -0.002, 0.003], [0.086, 0]], 40);
    b.mat('enamel', CREAM).turn([[0.086, 0], [0.066, 0.0008]], 40);
    b.mat('enamel', BUTTER).turn([[0.066, 0.0008], [0, 0.0012]], 40);
    b.mat('enamel', PINK).turn([[0.046, 0.0014], [0.042, 0.004], [0.031, 0.0055], [0.02, 0.004], [0.016, 0.0014]], 30);
    strew(b, 9, 3, (rnd, i) => [Math.cos((i / 9) * TAU) * 0.031, Math.sin((i / 9) * TAU) * 0.031, 0.0056, rnd() * TAU, 0], 0.011, 0.0018);
    b.pop();
  });
}

/** What makes the vac's nozzle longer: a chrome tube with a joint in it and a slanted mouth, from x = 0 along x. */
export function longNozzle(long: number, r: number): MeshBuilder {
  const b = new MeshBuilder();
  b.push().rotate(1, Math.PI / 2);
  b.mat('rubber', RUBBER).turn([[r * 1.02, -0.012], [r * 1.42, -0.01, 0.002], [r * 1.42, 0.016, 0.002], [r * 1.1, 0.02]], 24);
  b.mat('chrome', CHROME).turn([[r, 0.016], [r, long * 0.52]], 24);
  b.turn([[r * 1.28, long * 0.44], [r * 1.36, long * 0.445, 0.002], [r * 1.36, long * 0.5, 0.002], [r * 1.18, long * 0.52], [r * 1.18, long * 0.8]], 24);
  b.pop();
  const row = (x: number, w: number, h: number, lean: number): Parameters<MeshBuilder['loft']>[0][number] => ({ at: [x, 0, 0], u: [lean, 1, 0], v: [0, 0, 1], line: rect(w, h, Math.min(w, h) * 0.49, 5) });
  b.mat('plastic', CHERRY, 0.75).loft([row(long * 0.78, r * 2.7, r * 2.7, 0), row(long * 0.81, r * 2.7, r * 2.7, 0), row(long * 0.86, r * 2.3, r * 2.3, 0), row(long * 0.95, r * 2.9, r * 1.35, 0.15), row(long, r * 3, r * 1.2, 0.3)]);
  b.color('#160C0D', 0.1).shade(0.1).loft([row(long, r * 2.6, r * 0.85, 0.3), row(long + 0.0006, r * 2.6, r * 0.85, 0.3)]).shade();
  return b;
}

/** A wide mouth for the vac: round at x = 0, wide and flat at its lip, rubber along it. */
export function wideMouth(r: number): MeshBuilder {
  const b = new MeshBuilder();
  const row = (x: number, w: number, h: number): Parameters<MeshBuilder['loft']>[0][number] => ({ at: [x, 0, 0], u: [0, 1, 0], v: [0, 0, 1], line: rect(w, h, Math.min(w, h) * 0.49, 5) });
  b.push().rotate(1, Math.PI / 2).mat('chrome', CHROME).turn([[r, -0.012], [r * 1.35, -0.01, 0.002], [r * 1.35, 0.012, 0.002], [r, 0.014]], 24).pop();
  b.mat('plastic', CHERRY, 0.78).loft([row(0.008, r * 2.2, r * 2.2), row(0.03, r * 2.5, r * 2.2), row(0.06, r * 5, r * 2), row(0.09, r * 9.4, r * 1.9), row(0.115, r * 12.4, r * 1.9), row(0.128, r * 13, r * 1.9)]);
  b.mat('rubber', RUBBER).loft([row(0.127, r * 13.3, r * 2.2), row(0.139, r * 13.3, r * 2.2)]);
  b.color('#160C0D', 0.1).shade(0.1).loft([row(0.139, r * 12.5, r * 1.3), row(0.1396, r * 12.5, r * 1.3)]).shade();
  return b;
}

/** An electric motor on its feet, its shaft along x with a fan on it: ribs, a copper winding, a lead. */
export function motor(): MeshBuilder {
  return made(0.008, (b) => {
    const z = 0.13;
    b.push().translate(0, 0, z).rotate(1, Math.PI / 2);
    b.mat('steel', STEEL).turn([[0.02, -0.142], [0.06, -0.14, 0.01], [0.086, -0.122, 0.01], [0.092, -0.108], [0.092, -0.098]], 36);
    // the ribbed housing
    const ribs: number[][] = [[0.092, -0.1]];
    for (let i = 0; i < 9; i++) ribs.push([0.104, -0.097 + i * 0.0155, 0.002], [0.104, -0.0895 + i * 0.0155, 0.002], [0.093, -0.0875 + i * 0.0155], [0.093, -0.0835 + i * 0.0155]);
    b.mat('enamel', CHERRY).turn(ribs, 40);
    // the winding shows at the front
    b.mat('brass', '#D07A3A', 0.9);
    for (let i = 0; i < 12; i++) b.push().rotate(2, (i / 12) * TAU).translate(0.066, 0, 0.052).ball(0, 0, 0, 0.019, 10, 6, 0.0165, 0.026).pop();
    b.mat('steel', '#7E8792').turn([[0.093, 0.036], [0.05, 0.04], [0.045, 0.06]], 30);
    b.mat('chrome', CHROME).turn([[0.03, 0.03], [0.03, 0.08, 0.004], [0.014, 0.084], [0.014, 0.135], [0.01, 0.139]], 22);
    // the fan
    b.mat('steel', '#E2E7ED').turn([[0.026, 0.1], [0.028, 0.104, 0.002], [0.028, 0.12, 0.004], [0.0145, 0.126]], 20);
    for (let i = 0; i < 5; i++) {
      b.push().rotate(2, (i / 5) * TAU).sheet(5, 5, (p, q) => {
        const rr = 0.02 + q * 0.085;
        const a = (p - 0.5) * (0.75 + 0.35 * q);
        return [Math.cos(a) * rr, Math.sin(a) * rr, 0.112 + (p - 0.5) * 0.032];
      }, { size: [0.08, 0.09], both: true });
      b.pop();
    }
    b.pop();
    // feet, the box its lead goes into, and the lead
    b.mat('enamel', INK);
    for (const s of [-1, 1]) b.block(-0.03, s * 0.066, 0.014, 0.14, 0.042, 0.028, 0.006);
    b.block(-0.03, 0, 0.03, 0.12, 0.1, 0.04, 0.006);
    b.mat('steel', STEEL).block(-0.04, 0, z + 0.115, 0.075, 0.062, 0.04, 0.006);
    b.mat('rubber', RUBBER).tube(curve([[-0.06, -0.028, z + 0.115], [-0.075, -0.06, z + 0.118], [-0.11, -0.1, z + 0.05], [-0.13, -0.125, 0.03], [-0.09, -0.17, 0.009], [0.0, -0.19, 0.009]], 5), 0.0085, 8, { ends: 'round' });
  });
}

/** A small vee of an engine: two finned cylinders, a chrome air cleaner between them, exhausts, a belt and its pulleys at the front. */
export function engine(): MeshBuilder {
  return made(0.014, (b) => {
    // the crankcase and its sump
    b.mat('hammered', '#8C96A3', 0.7).block(-0.02, 0, 0.19, 0.42, 0.24, 0.22, 0.03);
    b.mat('enamel', INK).block(-0.02, 0, 0.06, 0.36, 0.19, 0.12, 0.03);
    for (const s of [-1, 1] as const) {
      for (const x of [-0.13, 0.085]) {
        b.push().translate(x, 0, 0.21).rotate(0, -s * 0.72).translate(0, 0, 0.09);
        const fins: number[][] = [[0.068, 0]];
        for (let i = 0; i < 6; i++) fins.push([0.098, 0.018 + i * 0.026, 0.002], [0.098, 0.026 + i * 0.026, 0.002], [0.07, 0.028 + i * 0.026], [0.07, 0.036 + i * 0.026]);
        b.mat('steel', STEEL).turn(fins, 26);
        b.pop();
      }
      // the cover over the valves of a side
      b.push().translate(-0.022, 0, 0.21).rotate(0, -s * 0.72).translate(0, 0, 0.282);
      b.mat('enamel', CHERRY).block(0, 0, 0.022, 0.42, 0.17, 0.068, 0.026, { seg: 3 });
      b.mat('chrome', CHROME);
      for (let k = -1; k <= 1; k++) b.block(0, k * 0.032, 0.058, 0.32, 0.012, 0.012, 0.005);
      b.pop();
      // exhausts, sweeping back
      b.mat('chrome', CHROME);
      for (const x of [-0.1, 0.12]) b.tube(curve([[x, s * 0.2, 0.3], [x, s * 0.29, 0.26], [x - 0.04, s * 0.32, 0.17], [x - 0.13, s * 0.32, 0.1], [-0.36, s * 0.32, 0.075]], 5), 0.026, 12, { ends: 'flat' });
    }
    // the air cleaner
    b.push().translate(-0.02, 0, 0.44);
    b.mat('steel', '#7E8792').turn([[0.05, -0.12], [0.05, 0.0]], 18);
    b.mat('chrome', CHROME).turn([[0.12, 0], [0.142, 0.004, 0.006], [0.142, 0.016]], 36);
    b.mat('paper', '#F2D9A0').turn([[0.131, 0.016], [0.131, 0.05]], 36);
    b.mat('chrome', CHROME).turn([[0.142, 0.05], [0.142, 0.062, 0.008], [0.09, 0.079, 0.02], [0.02, 0.083], [0.018, 0.097], [0, 0.1]], 36);
    b.pop();
    // pulleys and the belt
    const wheel = (y: number, z: number, r: number): void => {
      b.push().translate(0.2, y, z).rotate(1, Math.PI / 2);
      b.mat('steel', STEEL).turn([[r * 0.9, 0], [r, 0.004, 0.002], [r * 0.93, 0.016], [r, 0.028, 0.002], [r * 0.9, 0.032], [r * 0.7, 0.026], [r * 0.3, 0.03], [r * 0.25, 0.044], [0, 0.046]], 30);
      b.pop();
    };
    wheel(0, 0.14, 0.085);
    wheel(0.1, 0.33, 0.05);
    wheel(-0.1, 0.33, 0.05);
    const belt = [[0, 0.055, 0], [-0.072, 0.1], [-0.147, 0.31], [-0.135, 0.367], [-0.1, 0.38], [0.1, 0.38], [0.135, 0.367], [0.147, 0.31], [0.072, 0.1]].map(([y, z]) => [0.216, y, z]);
    b.mat('rubber', RUBBER).sweep(curve(belt, 3, true), rect(0.02, 0.012, 0.002), { closed: true, up: [1, 0, 0] });
  });
}

/** A desk fan with its ribbons standing out in the wind: base, cage, blades; it blows along x. */
export function deskFan(): MeshBuilder {
  return made(0.012, (b) => {
    b.mat('enamel', MINT).turn([[0.15, 0], [0.155, 0.012, 0.006], [0.14, 0.034, 0.02], [0.05, 0.05, 0.02], [0.03, 0.09], [0.028, 0.2]], 36);
    b.mat('chrome', CHROME).turn([[0.157, 0.006], [0.159, 0.012], [0.157, 0.018]], 36);
    for (let i = 0; i < 3; i++) b.push().translate(0.105, (i - 1) * 0.036, 0.034).rotate(1, 0.25).mat('plastic', i === 1 ? CHERRY : CREAM, 0.7).turn([[0.012, 0], [0.012, 0.012, 0.003], [0, 0.013]], 14).pop();
    const z = 0.36;
    b.push().translate(0, 0, z).rotate(1, Math.PI / 2);
    // the motor behind, the cage's rings and spokes, the hub in front
    b.mat('enamel', MINT).turn([[0.02, -0.17], [0.055, -0.16, 0.02], [0.07, -0.12, 0.02], [0.07, -0.05, 0.01], [0.03, -0.04]], 26);
    const R = 0.2;
    b.mat('chrome', CHROME);
    for (const [r, zz, t] of [[R, 0, 0.0085], [R * 0.93, 0.045, 0.004], [R * 0.66, 0.068, 0.0035], [R * 0.38, 0.076, 0.0035], [R * 0.93, -0.045, 0.004]] as const) b.turn([[r - t, zz], [r, zz - t], [r + t, zz], [r, zz + t], [r - t, zz]], 40);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU;
      const at = (r: number, h: number): number[] => [Math.cos(a) * r, Math.sin(a) * r, h];
      b.tube([at(0.03, 0.078), at(R * 0.6, 0.07), at(R * 0.93, 0.045), at(R, 0)], 0.0026, 5, { ends: 'open' });
      if (i % 2 === 0) b.tube([at(0.06, -0.06), at(R * 0.7, -0.062), at(R * 0.93, -0.045), at(R, 0)], 0.0026, 5, { ends: 'open' });
    }
    b.mat('enamel', CHERRY).turn([[0.042, 0.07], [0.042, 0.082, 0.004], [0.02, 0.088], [0, 0.0885]], 24);
    b.mat('enamel', '#E9F2EE').shade(0.92);
    for (let i = 0; i < 4; i++) {
      b.push().rotate(2, (i / 4) * TAU + 0.4).sheet(6, 6, (p, q) => {
        const rr = 0.03 + q * 0.145;
        const a = (p - 0.5) * (0.6 + 0.75 * Math.sin(q * 2.4));
        return [Math.cos(a) * rr, Math.sin(a) * rr, 0.012 - (p - 0.5) * 0.05];
      }, { size: [0.12, 0.14], both: true });
      b.pop();
    }
    b.shade().pop();
    // the ribbons
    for (const [k, hex] of [CHERRY, BUTTER, AQUA].entries()) {
      const a = 0.5 + k * 2.1;
      const [y0, z0] = [Math.cos(a) * 0.12, z + Math.sin(a) * 0.12];
      b.mat('cloth', hex, 0.3).sheet(24, 1, (p, q) => [0.075 + p * (0.5 - k * 0.05), y0 + Math.sin(p * 9 + k * 2) * 0.03 * p + (q - 0.5) * 0.012, z0 + Math.sin(p * 7.5 + k * 1.7) * 0.034 * p + (q - 0.5) * 0.03 - p * p * 0.03], { size: [0.5, 0.03], both: true });
    }
  });
}

/** A ceiling fan hanging by its rod, its four wooden blades broad and bent at their ends. */
export function ceilingFan(): MeshBuilder {
  return made(0.014, (b) => {
    b.mat('brass', BRASS).turn([[0.02, 0.27], [0.075, 0.275, 0.01], [0.085, 0.31, 0.02], [0.05, 0.335], [0, 0.335]], 28);
    b.turn([[0.014, 0.06], [0.014, 0.28]], 14);
    b.mat('enamel', CREAM).turn([[0.03, -0.055], [0.09, -0.045, 0.02], [0.115, 0, 0.03], [0.1, 0.05, 0.02], [0.03, 0.075, 0.01]], 36);
    b.mat('brass', BRASS).turn([[0.114, -0.012], [0.12, 0], [0.114, 0.012]], 36);
    b.turn([[0, -0.085], [0.02, -0.08, 0.01], [0.03, -0.055]], 20);
    for (let i = 0; i < 4; i++) {
      b.push().rotate(2, (i / 4) * TAU + 0.5);
      b.mat('brass', BRASS).tube([[0.1, -0.02, -0.005], [0.16, -0.045, 0], [0.21, -0.04, 0.004]], 0.008, 8);
      b.tube([[0.1, 0.02, -0.005], [0.16, 0.045, 0], [0.21, 0.04, 0.004]], 0.008, 8);
      const blade = (lift: number, side: number): ((p: number, q: number) => readonly number[]) => (p, q) => {
        const x = 0.18 + p * 0.42;
        const w = 0.075 + 0.05 * Math.sin(Math.min(1, p * 1.25) * 1.4) - 0.05 * Math.max(0, p - 0.86) ** 2 * 40;
        // bent up at the end, on purpose, by hand
        const bend = 0.17 * Math.max(0, p - 0.45) ** 2;
        return [x - bend * 0.35, (q - 0.5) * 2 * w * side, 0.008 + lift + bend + (q - 0.5) * side * 0.05];
      };
      b.mat('wood', WOOD, 0.6).sheet(14, 4, blade(0.006, 1), { size: [0.42, 0.2] });
      b.mat('wood', '#8A5128', 0.5).sheet(14, 4, blade(-0.004, -1), { size: [0.42, 0.2] });
      b.pop();
    }
  }, false);
}

/** An oil can with a long spout, a drop at the end of it. */
export function oilCan(): MeshBuilder {
  return made(0.005, (b) => {
    b.mat('enamel', CHERRY).turn([[0.074, 0], [0.08, 0.004, 0.004], [0.08, 0.012, 0.004], [0.072, 0.03], [0.05, 0.075], [0.026, 0.105], [0.02, 0.118]], 40);
    b.mat('brass', BRASS).turn([[0.0205, 0.113], [0.026, 0.116, 0.002], [0.026, 0.13, 0.002], [0.016, 0.137], [0.012, 0.147]], 26);
    b.turn([[0.0802, 0.003], [0.0826, 0.007], [0.0802, 0.011]], 40);
    const spout = curve([[0, 0, 0.142], [0.006, 0, 0.172], [0.05, 0, 0.222], [0.12, 0, 0.262], [0.182, 0, 0.27]], 6);
    b.tube(spout, 0.0085, 12, { size: (t) => 1 - 0.62 * t, ends: 'flat' });
    // the handle behind, and the ball the thumb presses
    b.mat('enamel', CHERRY).sweep(curve([[-0.068, 0, 0.036], [-0.11, 0, 0.06], [-0.118, 0, 0.1], [-0.085, 0, 0.128], [-0.022, 0, 0.124]], 6), rect(0.006, 0.02, 0.003), { up: [0, 0, 1] });
    b.mat('glass', '#E39A1E', 1.0).push().translate(0.189, 0, 0.247).ball(0, 0, 0, 0.0085, 14, 10, 0.0085, 0.0105).turn([[0.0066, 0.006], [0.0035, 0.0125], [0, 0.019]], 14).pop();
    // the label
    b.mat('enamel', CREAM).turn([[0.0725, 0.0302], [0.0545, 0.0672]], 20, { from: -0.62, to: 0.62 });
  });
}

/** A brass pocket compass, open: a white dial, its marks, a needle red at one end. */
export function compass(): MeshBuilder {
  return made(0.004, (b) => {
    b.mat('brass', BRASS).turn([[0.076, 0], [0.086, 0.004, 0.005], [0.086, 0.024, 0.004], [0.08, 0.027], [0.0765, 0.026], [0.0755, 0.017]], 44);
    b.mat('knurl', BRASS).turn([[0.0867, 0.008], [0.0867, 0.02]], 44);
    // (a dial has too few corners for the shade of what stands on it)
    b.mat('paper', PAPER).bare().turn([[0.0757, 0.0165], [0, 0.0165]], 44).bare(false);
    b.color(INK, 0.2);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      const big = i % 6 === 0;
      const w = big ? 0.0034 : 0.0014;
      const [r0, r1] = [big ? 0.052 : 0.06, 0.0685];
      const [c, s] = [Math.cos(a), Math.sin(a)];
      b.quad([c * r0 + s * w, s * r0 - c * w, 0.0169], [c * r1 + s * w, s * r1 - c * w, 0.0169], [c * r1 - s * w, s * r1 + c * w, 0.0169], [c * r0 - s * w, s * r0 + c * w, 0.0169]);
    }
    // the rose
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const l = i % 2 ? 0.026 : 0.044;
      const w = 0.4;
      const at = (r: number, d: number): [number, number, number] => [Math.cos(a + d) * r, Math.sin(a + d) * r, 0.0171];
      b.color(i % 2 ? '#9FB6B4' : TEAL, 0.2).tri(0, 0, 0.0171, ...at(0.012, -w), ...at(l, 0));
      b.color(i % 2 ? '#C4D3D1' : '#5AA6A2', 0.2).tri(0, 0, 0.0171, ...at(l, 0), ...at(0.012, w));
    }
    b.push().translate(0, 0, 0.0215).rotate(2, -0.75);
    for (const s of [1, -1]) {
      b.mat('enamel', s > 0 ? CHERRY : '#E8EDF2');
      b.tri(s * 0.056, 0, 0.0004, 0, s * 0.0095, 0.002, 0, 0, 0.0046).tri(s * 0.056, 0, 0.0004, 0, 0, 0.0046, 0, -s * 0.0095, 0.002);
    }
    b.mat('brass', GOLD).turn([[0.0075, 0.001], [0.0065, 0.0065], [0, 0.0085]], 16);
    b.pop();
    // the ring it hangs by
    b.mat('brass', BRASS).push().translate(-0.084, 0, 0.014).rotate(1, -Math.PI / 2).turn([[0.012, 0], [0.01, 0.006], [0.007, 0.016]], 14).pop();
    b.tube(Array.from({ length: 24 }, (_, i) => [-0.116 + Math.cos((i / 24) * TAU) * 0.019, Math.sin((i / 24) * TAU) * 0.019, 0.013]), 0.0036, 8, { closed: true });
  });
}

/** The segments of the figures 0 to 9 (top, right high, right low, foot, left low, left high, middle). */
const SEGMENTS = ['1111110', '0110000', '1101101', '1111001', '0110011', '1011011', '1011111', '1110000', '1111111', '1111011'];

/** A figure in seven lit bars, h high and half as wide, its foot at the origin, x across and y up. */
function figure(b: MeshBuilder, n: number, h: number): MeshBuilder {
  const w = h * 0.52;
  const t = h * 0.115;
  const bars: [number, number, boolean][] = [[w / 2, h - t / 2, true], [w - t / 2, h * 0.75, false], [w - t / 2, h * 0.25, false], [w / 2, t / 2, true], [t / 2, h * 0.25, false], [t / 2, h * 0.75, false], [w / 2, h / 2, true]];
  for (const [i, [x, y, flat]] of bars.entries()) if (SEGMENTS[n][i] === '1') patch(b, x, y, 0, flat ? w - t * 2.1 : t, flat ? t : h / 2 - t * 1.5);
  return b;
}

/** A small meter with figures alight, a knob and two prongs like a fork's: 12.5. */
export function meter(): MeshBuilder {
  return made(0.006, (b) => {
    // it leans back on its foot; its face looks along x
    b.push().rotate(1, -0.32).translate(0, 0, 0.012);
    b.mat('enamel', CREAM).block(0, 0, 0.075, 0.06, 0.2, 0.15, 0.016, { seg: 4 });
    b.push().translate(0.0302, 0, 0.09).face();
    b.mat('chrome', CHROME).plate(rect(0.164, 0.078, 0.01, 4), [[0, 0], [0, 0.003, 0.0015], [-0.005, 0.0035], [-0.006, 0.0012]], { open: 'both' });
    b.mat('glass', '#12302E', 0.95).cap(rect(0.154, 0.068, 0.007, 4), 0, 0.0012, 1);
    b.mat('glass', AQUA, 2.4);
    for (const [k, n] of [1, 2, 5].entries()) figure(b.push().translate(-0.069 + k * 0.034 + (k === 2 ? 0.01 : 0), -0.023, 0.0018), n, 0.046).pop();
    patch(b, -0.0035, -0.02, 0.0018, 0.006, 0.006);
    // m
    b.push().translate(0.043, -0.023, 0.0018);
    for (const x of [0.0015, 0.0115, 0.0215]) patch(b, x, 0.0095, 0, 0.0032, 0.019);
    patch(b, 0.0115, 0.0205, 0, 0.0232, 0.0032);
    b.pop();
    b.pop();
    b.push().translate(0.03, 0, 0.026).rotate(1, Math.PI / 2);
    for (const [y, hex, r] of [[-0.062, CHERRY, 0.0125], [-0.03, TEAL, 0.0085], [-0.007, TEAL, 0.0085]] as const) b.push().translate(0, y, 0).mat('chrome', CHROME).turn([[r + 0.0035, 0], [r + 0.0035, 0.002, 0.001], [r, 0.003]], 18).mat('plastic', hex, 0.72).turn([[r, 0], [r, 0.008, 0.003], [0, 0.009]], 18).pop();
    b.push().translate(0, 0.062, 0).mat('knurl', '#5A626C').turn([[0.017, 0], [0.017, 0.013, 0.002], [0.012, 0.0145], [0, 0.0145]], 24).color(BUTTER, 0.4);
    patch(b, -0.0085, 0, 0.0149, 0.011, 0.0028).pop();
    b.pop();
    // the two prongs on top
    b.mat('steel', STEEL);
    for (const s of [-1, 1]) b.tube(curve([[0, s * 0.012, 0.146], [0, s * 0.016, 0.168], [0, s * 0.026, 0.186], [0, s * 0.026, 0.236]], 4), 0.0055, 10, { size: (t) => 1 - 0.35 * t * t, ends: 'round' });
    b.mat('brass', BRASS).push().translate(0, 0, 0.147).turn([[0.024, 0], [0.024, 0.007, 0.002], [0.017, 0.013]], 20).pop();
    b.pop();
  });
}

// ---- carry ----

/** An apron as it is worn, seen from the front: bib, skirt, strings, and a pocket with more in it than it was sewn for. It looks along x. */
export function apron(): MeshBuilder {
  return made(0.012, (b) => {
    const H = 0.62;
    /** Half its width at a height (0 its hem, 1 the top of the bib). */
    const half = (q: number): number => (q < 0.56 ? 0.23 - 0.02 * q : q < 0.7 ? 0.2188 - (0.2188 - 0.118) * Math.sin(((q - 0.56) / 0.14) * (Math.PI / 2)) : 0.118 - 0.012 * (q - 0.7) / 0.3);
    const fold = (y: number, q: number): number => 0.014 * Math.cos(y * 33) * (1 - q) ** 1.3 - y * y * 0.5;
    const cloth = (p: number, q: number): readonly number[] => {
      const y = (p - 0.5) * 2 * half(q);
      return [fold(y, q), y, q * H];
    };
    const rows = [0, 0.03, 0.15, 0.3, 0.45, 0.56, 0.6, 0.64, 0.68, 0.72, 0.85, 0.97, 1];
    b.mat('cloth', CHERRY).sheet(30, rows, cloth, { size: [0.46, H], both: true });
    // stripes of linen, the hems, and the band round the waist
    b.mat('cloth', LINEN);
    const on = (over: number, y0: number, y1: number, q0: number, q1: number, n = 1, m = 8): void => void b.sheet(n, m, (p, q) => {
      const y = y0 + (y1 - y0) * p;
      const qq = q0 + (q1 - q0) * q;
      return [fold(y, qq) + over, y, qq * H];
    }, { size: [Math.abs(y1 - y0), Math.abs(q1 - q0) * H] });
    /** A band from edge to edge. */
    const band = (over: number, q0: number, q1: number, n: number): void => void b.sheet(n, 1, (p, q) => {
      const qq = q0 + (q1 - q0) * q;
      const y = (p - 0.5) * 2 * half(qq);
      return [fold(y, qq) + over, y, qq * H];
    }, { size: [2 * half(q0), (q1 - q0) * H] });
    for (let i = -3; i <= 3; i++) on(0.0015, i * 0.064 - 0.011, i * 0.064 + 0.011, 0.035, Math.abs(i) > 1 ? 0.56 : 0.97, 2, 10);
    band(0.003, 0, 0.035, 26);
    band(0.004, 0.955, 1, 12);
    b.mat('cloth', BUTTER);
    band(0.0045, 0.545, 0.595, 26);
    // the pocket, and what is in it
    b.mat('cloth', LINEN).sheet(16, 8, (p, q) => {
      const y = (p - 0.5) * 0.27;
      const qq = 0.2 + q * 0.27;
      return [fold(y, qq) + 0.004 + 0.045 * Math.sin(Math.PI * p) ** 0.7 * (0.35 + 0.65 * q) , y, qq * H];
    }, { size: [0.27, 0.17] });
    b.mat('cloth', CHERRY).sheet(16, 1, (p, q) => {
      const y = (p - 0.5) * 0.27;
      const qq = 0.435 + q * 0.037;
      return [fold(y, qq) + 0.0065 + 0.0452 * Math.sin(Math.PI * p) ** 0.7, y, qq * H];
    }, { size: [0.27, 0.02] });
    strew(b, 46, 11, (rnd, i) => {
      const p = (i % 23) / 22;
      const k = Math.sin(Math.PI * (0.06 + 0.88 * p));
      return [0.006 + 0.036 * k * (i < 23 ? 1 : 0.4), (p - 0.5) * 0.24, 0.29 + 0.028 * k * rnd() + (i < 23 ? 0 : 0.022 * k), rnd() * TAU, (rnd() - 0.5) * 2.2];
    }, 0.045, 0.0105);
    // the loop for the neck and the strings
    b.mat('cloth', BUTTER).sweep(curve([[-0.002, 0.098, 0.6], [-0.02, 0.088, 0.68], [-0.06, 0.05, 0.75], [-0.075, 0, 0.77], [-0.06, -0.05, 0.75], [-0.02, -0.088, 0.68], [-0.002, -0.098, 0.6]], 6), rect(0.022, 0.004, 0.0018), { up: [0, 1, 0.4] });
    for (const s of [-1, 1]) b.sweep(curve([[-0.024, s * 0.215, 0.352], [-0.04, s * 0.25, 0.345], [-0.05, s * 0.285, 0.29], [-0.045, s * 0.292, 0.21], [-0.05, s * 0.315, 0.14]], 6), rect(0.018, 0.004, 0.0018), { up: [0, 0.3, 1] });
  }, false);
}

/** A grey bus tub with its two handles, full of sprinkles. */
export function busTub(): MeshBuilder {
  return made(0.012, (b) => {
    const line = rect(0.36, 0.52, 0.07, 5);
    b.mat('plastic', '#8E99A6', 0.55).plate(line, [[-0.05, 0], [-0.03, 0, 0.02], [0.0, 0.17], [0.012, 0.182, 0.003], [0.032, 0.184, 0.004], [0.034, 0.166, 0.003], [0.03, 0.166], [0.036, 0.19, 0.006], [0.0, 0.196, 0.006], [-0.01, 0.18], [-0.034, 0.03]], { open: 'front' });
    b.mat('plastic', '#6D7885', 0.4).cap(line, -0.034, 0.03, 1);
    // a rib round it, and the hand holds at its ends
    b.mat('plastic', '#7E8996', 0.55).plate(line, [[-0.0085, 0.118], [0.002, 0.122, 0.002], [0.003, 0.132, 0.002], [-0.005, 0.136]], { open: 'both' });
    for (const s of [-1, 1]) b.mat('rubber', '#3A4048').block(0, s * 0.302, 0.188, 0.15, 0.03, 0.018, 0.007);
    b.push().scale(1, 1, 1);
    heap(b, 0.155, 0.17, 0.25, 0.075, 210, 21, 0.06, 0.0135);
    b.pop();
  });
}

/** A hopper to carry on the back: a tub with a glass front full of candy, a lid, two padded straps. Its straps look along -x. */
export function backpack(): MeshBuilder {
  return made(0.014, (b) => {
    const line = rect(0.24, 0.36, 0.08, 5);
    // it narrows to a chute at its foot
    b.mat('steel', STEEL).turn([[0.045, 0], [0.05, 0.004, 0.003], [0.05, 0.05], [0.06, 0.062]], 24);
    b.mat('enamel', TEAL).plate(line, [[-0.09, 0.055], [-0.07, 0.062], [-0.004, 0.17, 0.02], [0, 0.18], [0, 0.46], [-0.006, 0.468]], { open: 'both' });
    b.mat('enamel', CHERRY).plate(line, [[-0.012, 0.462], [0.012, 0.464, 0.004], [0.012, 0.49, 0.008], [-0.02, 0.515, 0.02], [-0.07, 0.522]], { open: 'back' });
    b.mat('chrome', CHROME).tube(curve([[0, -0.06, 0.52], [0, -0.05, 0.555], [0, 0, 0.566], [0, 0.05, 0.555], [0, 0.06, 0.52]], 5), 0.009, 10);
    // the window
    b.push().translate(0.1205, 0, 0.32).face();
    b.mat('chrome', CHROME).plate(rect(0.2, 0.22, 0.04, 5), [[0.004, 0], [0.004, 0.008, 0.003], [-0.012, 0.009, 0.003], [-0.013, 0]], { open: 'both' });
    b.mat('plastic', '#6A2F41', 0.3).cap(rect(0.2, 0.22, 0.04, 5), -0.012, 0.0008, 1);
    strew(b, 78, 5, (rnd, i) => [((i % 9) / 8 - 0.5) * 0.152 + (rnd() - 0.5) * 0.012, (Math.floor(i / 9) / 8 - 0.5) * 0.172 + (rnd() - 0.5) * 0.012, 0.003, rnd() * TAU, 0], 0.036, 0.0075);
    b.pop();
    b.mat('enamel', BUTTER).plate(line, [[0.0015, 0.185], [0.0025, 0.187], [0.0025, 0.199], [0.0015, 0.201]], { open: 'both' });
    // the straps
    for (const s of [-1, 1]) {
      b.mat('cloth', CHERRY).sweep(curve([[-0.12, s * 0.08, 0.44], [-0.19, s * 0.088, 0.46], [-0.25, s * 0.098, 0.4], [-0.262, s * 0.108, 0.3], [-0.22, s * 0.118, 0.19], [-0.115, s * 0.115, 0.15]], 6), rect(0.024, 0.05, 0.011, 3), { up: [1, 0, 0.3] });
      b.mat('chrome', CHROME).push().translate(-0.258, s * 0.108, 0.27).block(0, 0, 0, 0.034, 0.062, 0.03, 0.005).pop();
    }
  });
}

/** A wide enamel funnel on its stem, candy going round in it. */
export function funnel(): MeshBuilder {
  return made(0.012, (b) => {
    b.mat('enamel', TEAL).turn([[0.036, 0], [0.04, 0.12], [0.052, 0.15, 0.02], [0.27, 0.32, 0.02], [0.285, 0.345]], 48);
    b.mat('brass', BRASS).turn([[0.283, 0.34], [0.297, 0.346, 0.006], [0.297, 0.362, 0.006], [0.28, 0.362]], 48);
    b.mat('enamel', CREAM).turn([[0.28, 0.36], [0.262, 0.32, 0.02], [0.03, 0.14]], 48);
    b.mat('brass', BRASS).turn([[0.0405, 0.112], [0.051, 0.118, 0.004], [0.053, 0.146, 0.004]], 28);
    b.shade(0.06).color('#120C0B', 0.1).turn([[0.05, 0.158], [0, 0.156]], 24).shade();
    b.mat('enamel', TEAL).sweep(curve([[0, 0.27, 0.32], [0, 0.35, 0.33], [0, 0.372, 0.28], [0, 0.33, 0.22], [0, 0.17, 0.225]], 6), rect(0.008, 0.026, 0.004), { up: [0, 0, 1] });
    strew(b, 54, 9, (rnd, i) => {
      const k = i / 54;
      const a = k * 13 + rnd() * 0.3;
      const r = 0.075 + 0.165 * k + rnd() * 0.012;
      return [Math.cos(a) * r, Math.sin(a) * r, 0.158 + ((r - 0.05) / 0.215) * 0.165 + 0.01, a + Math.PI / 2, 0];
    }, 0.05, 0.0115);
  });
}

/** A sprinkle shaker tipped over, and what came out of it. `glass`: its glass alone. */
export function shaker(glass = false): MeshBuilder {
  const jar = (b: MeshBuilder): MeshBuilder => b.push().translate(-0.15, 0, 0.074).rotate(1, Math.PI / 2 + 0.06);
  if (glass) {
    const b = new MeshBuilder();
    jar(b).mat('glass', '#E4F2F2').turn([[0.066, 0.004], [0.072, 0.02], [0.072, 0.16], [0.058, 0.176]], 36);
    for (const a of [1.2, 4.2]) b.mat('glass', '#FFFFFF', 1.0).turn([[0.0726, 0.03], [0.0726, 0.14]], 4, { from: a, to: a + 0.22 });
    return b.pop();
  }
  return made(0.007, (b) => {
    jar(b);
    b.mat('glass', '#BFDAD8').turn([[0, 0], [0.06, 0, 0.012], [0.07, 0.012]], 36);
    strew(b, 74, 6, (rnd, i) => {
      // lying in the lower half of the jar
      const z = 0.02 + (i / 74) * 0.14;
      const a = Math.PI * (0.0 + (rnd() - 0.5) * 0.9);
      const r = 0.03 + rnd() * 0.03;
      return [Math.cos(a) * r, Math.sin(a) * r, z, rnd() * TAU, (rnd() - 0.5) * 2.4];
    }, 0.036, 0.0082);
    b.mat('chrome', CHROME).turn([[0.058, 0.17], [0.0665, 0.172, 0.002], [0.0665, 0.2, 0.004], [0.052, 0.216, 0.01], [0.022, 0.224], [0, 0.2245]], 36);
    b.color('#241A18', 0.1);
    for (let i = 0; i < 9; i++) {
      const [a, r] = i === 0 ? [0, 0] : [(i / 8) * TAU, 0.026];
      b.push().translate(Math.cos(a) * r, Math.sin(a) * r, 0.2252 - r * 0.075).cap(circle(0.0062, 10), 0, 0, 1).pop();
    }
    b.pop();
    strew(b, 64, 14, (rnd, i) => {
      const d = Math.sqrt((i + 0.5) / 64);
      const a = i * 2.4;
      return [0.135 + Math.cos(a) * 0.082 * d, Math.sin(a) * 0.1 * d, 0.009 + 0.03 * (1 - d) ** 1.2 + rnd() * 0.004, rnd() * TAU, (rnd() - 0.5) * 0.4 * (1 - d)];
    }, 0.036, 0.0082);
  });
}

/** Ribs round a hose's section, for its look: the path's tube with a ring every `every` metres is drawn by the size along it. */
const ribbed = (long: number, every: number) => (t: number): number => 1 + 0.075 * Math.cos((t * long * TAU) / every);

/** A length of hose with a clamp round it, screwed tight, and a brass coupling at its end. */
export function clampedHose(): MeshBuilder {
  return made(0.008, (b) => {
    const r = 0.05;
    const path = curve([[-0.1, -0.3, r], [-0.2, -0.17, r], [-0.15, -0.04, r], [-0.02, -0.005, r + 0.006], [0.1, 0, r + 0.012]], 26);
    b.mat('rubber', LEAF, 0.4).tube(path, r * 0.93, 26, { ends: 'flat', size: ribbed(0.5, 0.02) });
    b.push().translate(path[0][0], path[0][1], path[0][2]).rotate(2, Math.atan2(path[0][1] - path[1][1], path[0][0] - path[1][0])).face();
    b.bare().mat('rubber', '#C9E4C6', 0.3).cap(circle(r * 0.9, 26), 0, 0.0006, 1).color('#1B1412', 0.1).cap(circle(r * 0.7, 26), 0, 0.0012, 1).bare(false).pop();
    b.push().translate(0.09, 0, r + 0.0118).rotate(1, Math.PI / 2 - 0.05);
    b.mat('brass', BRASS).turn([[r * 1.0, -0.004], [r * 1.12, 0, 0.003], [r * 1.12, 0.02, 0.003], [r * 0.9, 0.026], [r * 0.9, 0.034], [r * 1.24, 0.038, 0.003], [r * 1.24, 0.082, 0.004], [r * 0.98, 0.086], [r * 0.94, 0.076], [r * 0.7, 0.03]], 8);
    b.shade(0.1).color('#160F0C', 0.1).turn([[r * 0.72, 0.034], [0, 0.034]], 16).shade();
    b.pop();
    // the clamp: a steel band, its screw standing off on top
    b.push().translate(0.015, -0.002, r + 0.0085).rotate(1, Math.PI / 2 - 0.05);
    b.mat('steel', '#DDE2E8').turn([[r * 1.02, -0.018], [r * 1.09, -0.017, 0.002], [r * 1.09, 0.017, 0.002], [r * 1.02, 0.018]], 40);
    b.color('#5C6670', 0.4);
    for (let i = 0; i < 13; i++) patch(b.push().rotate(2, Math.PI + (i - 3) * 0.13).translate(r * 1.093, 0, 0).face(), 0, 0, 0, 0.0022, 0.02).pop();
    b.mat('steel', STEEL).push().translate(-r * 1.2, 0.012, 0).block(0, 0, 0, 0.022, 0.05, 0.034, 0.005).rotate(0, Math.PI / 2).mat('chrome', CHROME).turn([[0.0105, -0.062], [0.0125, -0.06, 0.002], [0.0125, -0.04, 0.002], [0.008, -0.038], [0.008, 0.04]], 6).pop();
    b.pop();
  });
}

/** A garden hose coiled neatly, once: brass at both ends. */
export function hoseCoil(): MeshBuilder {
  return made(0.012, (b) => {
    const r = 0.026;
    const path: number[][] = [];
    const turns = 4.6;
    for (let i = 0; i <= 230; i++) {
      const k = i / 230;
      const a = k * turns * TAU;
      const layer = Math.floor(k * turns);
      const f = k * turns - layer;
      const up = r + (layer + Math.min(1, Math.max(0, (f - 0.75) * 4))) * r * 1.72;
      const rad = 0.2 + (layer % 2 ? 0.012 : -0.008) + 0.006 * Math.sin(a * 1.3);
      path.push([Math.cos(a) * rad, Math.sin(a) * rad, Math.min(up, r + 3.9 * r * 1.72)]);
    }
    const [ex, ey, ez] = path[path.length - 1];
    const lead = curve([[ex, ey, ez], [ex - 0.09, ey + 0.05, ez + 0.01], [0.0, 0.0, ez + 0.012], [0.1, -0.12, ez + 0.012], [0.2, -0.2, ez * 0.75], [0.29, -0.23, 0.045]], 9);
    b.mat('rubber', LEAF, 0.45).tube([...path, ...lead.slice(1)], r, 14, { ends: 'flat' });
    b.mat('plastic', BUTTER, 0.5).tube([...path, ...lead.slice(1)].map(([x, y, z]) => {
      const l = Math.hypot(x, y) || 1;
      return [x + (x / l) * r * 0.72, y + (y / l) * r * 0.72, z + r * 0.45];
    }), r * 0.3, 6, { ends: 'open' });
    b.push().translate(0.283, -0.227, 0.0455).rotate(2, -0.35).rotate(1, Math.PI / 2 + 0.42);
    b.mat('brass', BRASS).turn([[r * 1.05, -0.012], [r * 1.25, -0.008, 0.003], [r * 1.25, 0.01, 0.003], [r * 0.9, 0.014], [r * 1.45, 0.02, 0.003], [r * 1.45, 0.05, 0.004], [r * 1.1, 0.054], [r * 0.8, 0.03]], 10);
    b.pop();
  });
}

/** A cement mixer's drum, washed, mostly: tilted on its cradle, candy at its mouth. */
export function mixer(): MeshBuilder {
  return made(0.018, (b) => {
    // the cradle and its two wheels
    b.mat('enamel', INK);
    for (const s of [-1, 1]) b.tube([[-0.16, s * 0.2, 0.05], [0.02, s * 0.235, 0.36], [0.2, s * 0.2, 0.012]], 0.018, 10, { ends: 'round' });
    b.tube([[-0.16, -0.22, 0.075], [-0.16, 0.22, 0.075]], 0.015, 10);
    for (const s of [-1, 1]) b.push().translate(-0.16, s * 0.25, 0.085).rotate(0, Math.PI / 2).mat('rubber', RUBBER).turn([[0.06, -0.022], [0.085, -0.018, 0.008], [0.085, 0.018, 0.008], [0.06, 0.022]], 28).mat('enamel', CHERRY).turn([[0.0, -0.014], [0.062, -0.012]], 24).turn([[0.062, 0.012], [0.02, 0.016], [0, 0.024]], 24).pop();
    b.push().translate(0.01, 0, 0.37).rotate(1, 0.72);
    b.mat('enamel', TEAL).turn([[0, -0.24], [0.08, -0.235, 0.02], [0.2, -0.13, 0.04], [0.222, -0.02]], 40);
    b.mat('enamel', CREAM).turn([[0.222, -0.02], [0.223, 0.03]], 40);
    b.mat('enamel', CHERRY).turn([[0.226, -0.004], [0.2275, 0.005], [0.226, 0.014]], 40);
    b.mat('enamel', TEAL).turn([[0.223, 0.03], [0.21, 0.08, 0.03], [0.13, 0.215], [0.127, 0.24]], 40);
    b.mat('chrome', CHROME).turn([[0.126, 0.236], [0.138, 0.242, 0.006], [0.134, 0.256, 0.006], [0.12, 0.25]], 40);
    b.mat('steel', '#8C96A3').shade(0.7).turn([[0.12, 0.25], [0.12, 0.2]], 30).shade();
    heap(b, 0.196, 0.12, 0.12, 0.055, 58, 31, 0.055, 0.0125);
    b.pop();
  });
}

// ---- legs ----

/** The outline of a shoe's sole, its toe toward +x: for the left foot, or mirrored. */
const sole = (side: 1 | -1, out: number): ReturnType<typeof shape> =>
  shape(curve([[0.148, 0.004], [0.13, 0.042], [0.07, 0.052], [0, 0.038], [-0.06, 0.036], [-0.118, 0.034], [-0.142, 0], [-0.118, -0.034], [-0.06, -0.036], [0, -0.042], [0.07, -0.05], [0.126, -0.04]], 4, true).slice(0, -1).map(([x, y]) => [x * (1 + out / 0.14), y * side * (1 + out / 0.05)]), 1, 2);

/** The upper of a shoe or a boot: skins over its sections from heel to toe; `tall`: how high its shaft goes. */
function upper(b: MeshBuilder, z: number, hex: string, tall: number): void {
  const row = (x: number, w: number, h: number, y = 0): Parameters<MeshBuilder['loft']>[0][number] => ({ at: [x, y, z + h / 2], u: [0, 1, 0], v: [0, 0, 1], line: rect(w, h, Math.min(w, h) * 0.46, 5) });
  b.mat('plastic', hex, 0.62);
  b.loft([row(-0.134, 0.03, 0.05), row(-0.13, 0.052, 0.08), row(-0.112, 0.068, 0.092), row(-0.08, 0.074, 0.094), row(-0.03, 0.074, 0.09), row(0.0, 0.077, 0.082), row(0.03, 0.084, 0.07), row(0.065, 0.092, 0.058), row(0.1, 0.09, 0.05), row(0.124, 0.076, 0.044), row(0.14, 0.05, 0.034), row(0.146, 0.024, 0.02)]);
  // the shaft, open at the top
  const ring = (x: number, h: number, wx: number, wy: number, r = 0.9): Parameters<MeshBuilder['loft']>[0][number] => ({ at: [x, 0, z + h], u: [1, 0, 0], v: [0, 1, 0], line: rect(wx, wy, Math.min(wx, wy) * 0.5 * r, 5) });
  const top = 0.1 + tall;
  b.loft([ring(-0.066, 0.05, 0.12, 0.072), ring(-0.07, 0.085, 0.108, 0.074), ring(-0.076, 0.1 + tall * 0.4, 0.096, 0.072), ring(-0.078, top, 0.1, 0.076)], { open: true });
  b.mat('cloth', CREAM).loft([ring(-0.078, top - 0.006, 0.104, 0.08), ring(-0.078, top + 0.002, 0.107, 0.083), ring(-0.078, top + 0.007, 0.1, 0.076), ring(-0.078, top + 0.004, 0.09, 0.066), ring(-0.078, top - 0.02, 0.086, 0.062)], { open: true });
  b.shade(0.25).mat('cloth', '#6A4A3A').loft([ring(-0.078, top - 0.021, 0.088, 0.064), ring(-0.078, top - 0.02, 0.088, 0.064)]).shade();
}

/** Laces over the instep of a shoe on a sole z high, `n` rows from the shaft forward, with a bow. */
function laces(b: MeshBuilder, z: number, hex: string, tall: number): void {
  b.mat('cloth', hex, 0.2);
  for (let i = 0; i < 4; i++) {
    const x = -0.012 + i * 0.019;
    const h = 0.0865 - i * 0.0088;
    b.tube(curve([[x, -0.026, z + h - 0.004], [x + 0.003, 0, z + h + 0.003], [x, 0.026, z + h - 0.004]], 3), 0.0034, 6);
  }
  for (let i = 0; i < (tall > 0.05 ? 4 : 0); i++) {
    const h = 0.108 + i * (tall / 4.4);
    b.tube(curve([[-0.034 - i * 0.001, -0.026, z + h], [-0.0235 - i * 0.001, 0, z + h + 0.002], [-0.034 - i * 0.001, 0.026, z + h]], 3), 0.0034, 6);
  }
  const [bx, bz] = tall > 0.05 ? [-0.022, z + 0.098 + tall] : [-0.018, z + 0.095];
  for (const s of [-1, 1]) b.tube(curve([[bx, 0, bz], [bx + 0.012, s * 0.018, bz + 0.012], [bx + 0.018, s * 0.034, bz + 0.002], [bx + 0.012, s * 0.02, bz - 0.006], [bx, 0, bz]], 4), 0.0031, 6);
}

/** A pair of kitchen shoes with thick soles that grip. */
export function shoes(): MeshBuilder {
  return made(0.007, (b) => {
    for (const [side, x, y, turn] of [[1, 0, 0.075, 0.1], [-1, 0.03, -0.075, -0.14]] as const) {
      b.push().translate(x, y, 0).rotate(2, turn);
      b.mat('rubber', CREAM, 0.35).slab(sole(side, 0.004), 0.004, 0.03, 0.005, { steps: 2 });
      // the grip: ribs along the foot of the sole
      b.mat('rubber', CHERRY, 0.3).slab(sole(side, 0.001), 0, 0.008, 0.002, { steps: 1 });
      upper(b, 0.027, '#30343C', 0);
      laces(b, 0.027, CREAM, 0);
      b.mat('plastic', CHERRY, 0.6).push().translate(-0.136, 0, 0.088).block(0, 0, 0, 0.01, 0.02, 0.05, 0.004).pop();
      b.pop();
    }
  });
}

/** A roller skate: a white boot, pink wheels, a stop at its toe. */
export function skate(): MeshBuilder {
  return made(0.007, (b) => {
    const z = 0.085;
    upper(b, z + 0.012, '#F6F1E8', 0.09);
    laces(b, z + 0.012, PINK, 0.09);
    b.mat('plastic', TEAL, 0.6).slab(sole(1, 0.003), z, z + 0.014, 0.003);
    b.block(-0.1, 0, z - 0.008, 0.07, 0.058, 0.022, 0.004);
    // a stripe round the heel and a star at the ankle
    b.mat('plastic', PINK, 0.6);
    for (const s of [-1, 1]) b.push().translate(-0.078, s * 0.0375, z + 0.112).rotate(2, (s * Math.PI) / 2).face().rotate(2, 0.3).slab(star(0.019), 0, 0.003, 0.001, { concave: true, open: 'back' }).pop();
    // the plate, the trucks, the wheels
    b.mat('steel', STEEL).block(-0.005, 0, z - 0.012, 0.21, 0.034, 0.012, 0.003);
    for (const x of [-0.088, 0.075]) {
      b.mat('steel', STEEL).push().translate(x, 0, z - 0.02).turn([[0.012, -0.022], [0.02, 0.006]], 12).pop();
      b.push().translate(x, 0, 0.037).rotate(0, Math.PI / 2).turn([[0.006, -0.066], [0.006, 0.066]], 10);
      for (const s of [-1, 1]) {
        b.push().translate(0, 0, s * 0.046);
        b.mat('plastic', PINK, 0.68).turn([[0.024, -0.02], [0.036, -0.017, 0.006], [0.037, 0], [0.036, 0.017, 0.006], [0.024, 0.02]], 30);
        b.mat('plastic', CREAM, 0.6).turn([[0.0, -0.0185], [0.0245, -0.019]], 20).turn([[0.0245, 0.019], [0, 0.0185]], 20);
        b.mat('chrome', CHROME).turn([[0, -0.0235], [0.008, -0.022, 0.002], [0.008, -0.018]], 6).turn([[0.008, 0.018], [0.008, 0.022, 0.002], [0, 0.0235]], 6);
        b.pop();
      }
      b.pop();
    }
    b.mat('steel', STEEL).tube([[0.1, 0, z - 0.012], [0.135, 0, z - 0.024], [0.145, 0, z - 0.034]], 0.006, 8);
    b.mat('rubber', CHERRY, 0.4).push().translate(0.147, 0, z - 0.034).rotate(1, -0.5).turn([[0.018, -0.032], [0.024, -0.026, 0.004], [0.02, -0.002, 0.004], [0, 0]], 20).pop();
  });
}

/** A permit in triplicate: three sheets, a round red stamp on the top one, and the stamp that made it. */
export function permit(): MeshBuilder {
  return made(0.007, (b) => {
    const sheet = (z: number, hex: string, turn: number, curl: number): void => {
      b.push().rotate(2, turn).mat('paper', hex).sheet(8, 8, (p, q) => {
        const [x, y] = [(0.5 - q) * 0.4, (p - 0.5) * 0.3];
        return [x, y, z + curl * Math.max(0, x / 0.2 + y / 0.15 - 1.1) ** 2];
      }, { size: [0.3, 0.4], both: true });
      b.pop();
    };
    // (across is y from left to right as it is read from +x)
    sheet(0.002, PINK, 0.16, 0);
    sheet(0.005, '#FFE08A', -0.09, 0);
    sheet(0.008, PAPER, 0.02, 0.03);
    b.push().rotate(2, 0.02);
    b.color(TEAL, 0.2);
    patch(b, -0.168, 0, 0.0092, 0.034, 0.26);
    b.color(LINEN, 0.2);
    words(b, -0.168, -0.115, 0.115, 0.0098, 0.013, 4);
    b.color('#6A5A52', 0.2);
    for (let i = 0; i < 6; i++) words(b, -0.12 + i * 0.026, -0.125, i % 3 === 2 ? 0.02 : 0.125, 0.0092, 0.0065, 7 + i);
    // the picture of what it is for: a tube
    b.color(TEAL, 0.2).push().translate(0.1, -0.075, 0.0092);
    b.turn([[0.04, 0], [0.03, 0.0001]], 30);
    b.turn([[0.014, 0], [0, 0.0001]], 20).pop();
    // the stamp's print
    b.color('#D7263D', 0.25).push().translate(0.08, 0.06, 0.0099).rotate(2, 0.3);
    b.turn([[0.056, 0], [0.049, 0.0001]], 36).turn([[0.043, 0], [0.04, 0.0001]], 36).slab(star(0.03), 0, 0.0004, 0.0001, { concave: true, open: 'back' }).pop();
    b.pop();
    // the stamp itself
    b.push().translate(0.19, 0.2, 0);
    b.mat('rubber', CHERRY).turn([[0.05, 0], [0.05, 0.008]], 30);
    b.mat('wood', WOOD, 0.65).turn([[0.053, 0.008], [0.055, 0.012, 0.003], [0.052, 0.026, 0.006], [0.02, 0.036, 0.01], [0.0155, 0.06], [0.0175, 0.085], [0.028, 0.105], [0.03, 0.122], [0.021, 0.142], [0, 0.149]], 28, { grain: 'along' });
    b.mat('brass', BRASS).turn([[0.0165, 0.056], [0.019, 0.06], [0.0165, 0.064]], 24);
    b.pop();
  });
}

/** A pass on its ribbon, as it hangs on a chest: a face, a tube, a stripe. It looks along x. */
export function tubePass(): MeshBuilder {
  return made(0.007, (b) => {
    b.push().rotate(2, 0.0).translate(0, 0, 0.18).face();
    const card = rect(0.26, 0.34, 0.022, 4);
    b.mat('plastic', PAPER, 0.7).slab(card, -0.004, 0.004, 0.0028);
    b.push().translate(0, 0, 0.0046);
    b.color(TEAL, 0.5).push().translate(0, 0.12, 0).cap(rect(0.236, 0.075, 0.01), 0, 0, 1).pop();
    b.color(LINEN, 0.5);
    b.push().translate(0, 0.122, 0.0004);
    for (const [x, w] of [[-0.06, 0.07], [0.034, 0.09]]) patch(b, x, 0, 0, w, 0.02);
    b.pop();
    // the picture: a head in a paper hat
    b.color('#F6C9A6', 0.4).push().translate(-0.055, 0.01, 0).color(MINT, 0.5).cap(rect(0.1, 0.12, 0.008), 0, 0, 1);
    b.color('#E9B58F', 0.4).push().translate(0, -0.002, 0.0004).cap(circle(0.027, 20), 0, 0, 1).pop();
    b.color(CHERRY, 0.4).quad([-0.042, -0.058, 0.0004], [0.042, -0.058, 0.0004], [0.026, -0.032, 0.0004], [-0.026, -0.032, 0.0004]);
    b.color(LINEN, 0.4).quad([-0.03, 0.014, 0.0008], [0.03, 0.014, 0.0008], [0.022, 0.043, 0.0008], [-0.022, 0.043, 0.0008]);
    b.color(INK, 0.4);
    for (const s of [-1, 1]) patch(b, s * 0.01, 0.001, 0.0008, 0.005, 0.007);
    b.pop();
    // the tube: rings going away
    b.push().translate(0.062, 0.01, 0);
    for (const [k, hex] of [TEAL, AQUA, TEAL, BUTTER].entries()) b.color(hex, 0.5).push().translate(0, k * 0.002, k * 0.0005).cap(circle(0.047 - k * 0.012, 26), 0, 0, 1).pop();
    b.pop();
    b.color('#6A5A52', 0.3);
    for (const [y, w] of [[-0.072, 0.2], [-0.09, 0.14]]) patch(b, (w - 0.2) / 2, y, 0, w, 0.008);
    patch(b.color(CHERRY, 0.4), 0, -0.135, 0, 0.24, 0.026);
    patch(b.color(BUTTER, 0.4), 0, -0.112, 0, 0.24, 0.007);
    b.pop();
    // the slot it hangs by, the clip and the ribbon
    b.mat('chrome', CHROME).block(0, 0.166, 0.004, 0.05, 0.03, 0.02, 0.005).tube(Array.from({ length: 18 }, (_, i) => [Math.cos((i / 18) * TAU) * 0.017, 0.198 + Math.sin((i / 18) * TAU) * 0.017, 0.004]), 0.0042, 8, { closed: true });
    b.mat('cloth', CHERRY);
    for (const s of [-1, 1]) b.sweep(curve([[0, 0.212, 0.006 + s * 0.003], [s * 0.022, 0.255, 0.003], [s * 0.07, 0.34, -0.01], [s * 0.088, 0.41, -0.03], [s * 0.05, 0.47, -0.045], [0, 0.488, -0.05]], 6), rect(0.004, 0.024, 0.0018), { up: [0, 0, 1] });
    b.pop();
  }, false);
}

/** A pager: a small dark case with a green window, a light and three buttons. It lies on its back, its foot toward +x. */
export function pager(): MeshBuilder {
  return made(0.0035, (b) => {
    b.mat('plastic', '#33373F', 0.62).block(0, 0, 0.021, 0.106, 0.16, 0.042, 0.011, { seg: 4 });
    b.mat('plastic', '#22252B', 0.5).block(-0.0535, 0, 0.021, 0.014, 0.12, 0.026, 0.005);
    b.push().translate(-0.014, 0, 0.042).rotate(2, Math.PI / 2);
    // (across is x, up is y: read from +x)
    b.mat('chrome', CHROME).plate(rect(0.128, 0.047, 0.006, 3), [[0.002, -0.0005], [0.002, 0.0015, 0.0008], [-0.002, 0.0015, 0.0008], [-0.003, -0.0003]], { open: 'both' });
    b.mat('glass', '#A6D977', 1.0).cap(rect(0.128, 0.047, 0.006, 3), -0.002, 0.0003, 1);
    b.color('#23331B', 0.3);
    // a donut and a row of figures on it
    b.push().translate(-0.045, 0, 0.0009).turn([[0.0155, 0], [0.0065, 0.0001]], 22).pop();
    for (let k = 0; k < 3; k++) figure(b.push().translate(-0.019 + k * 0.0205, -0.0125, 0.0009), 7, 0.025).pop();
    b.pop();
    for (const [k, hex] of [CREAM, CREAM, CHERRY].entries()) b.push().translate(0.033, -0.045 + k * 0.034, 0.0415).mat('plastic', hex, 0.6).slab(rect(0.016, 0.025, 0.007, 3), 0, 0.0045, 0.0018).pop();
    b.push().translate(0.033, 0.06, 0.0415).mat('chrome', CHROME).turn([[0.0085, 0], [0.0085, 0.002, 0.001], [0.0062, 0.0024]], 18).mat('glass', '#FF5A4A', 2.6).ball(0, 0, 0.0018, 0.0062, 14, 8).pop();
    // a chain, for the belt
    b.mat('chrome', CHROME);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.33;
      b.push().translate(-0.068 - Math.sin(a) * 0.045, -0.02 - i * 0.0125, 0.0055).rotate(2, 0.9 + a * 0.35).rotate(0, i % 2 ? 1.1 : 0.15);
      b.tube(Array.from({ length: 12 }, (_, k) => [Math.cos((k / 12) * TAU) * 0.0095, Math.sin((k / 12) * TAU) * 0.006, 0]), 0.0019, 6, { closed: true }).pop();
    }
  });
}

/** The zipline's trolley on a length of its cable: two wheels between plates, a bar to hang from. The cable runs along y. */
export function trolley(): MeshBuilder {
  return made(0.012, (b) => {
    const z = 0.42;
    b.mat('steel', '#8C96A3').push().rotate(0, Math.PI / 2 - 0.12).translate(0, z, 0);
    b.pop();
    b.push().translate(0, 0, z).rotate(0, 0.12);
    // the cable: six strands laid round
    b.mat('steel', '#AEB7C0').tube([[0, -0.42, 0], [0, 0.42, 0]], 0.014, 12);
    for (let s = 0; s < 6; s++) b.tube(Array.from({ length: 43 }, (_, i) => [Math.cos((s / 6) * TAU + i * 0.45) * 0.0135, -0.42 + i * 0.02, Math.sin((s / 6) * TAU + i * 0.45) * 0.0135]), 0.0062, 5, { ends: 'open' });
    // the wheels on it, between two cherry plates
    for (const y of [-0.09, 0.09]) {
      b.push().translate(0, y, 0.062).rotate(1, Math.PI / 2);
      b.mat('chrome', CHROME).turn([[0.03, -0.02], [0.062, -0.018, 0.004], [0.048, 0], [0.062, 0.018, 0.004], [0.03, 0.02]], 30);
      b.mat('brass', BRASS).turn([[0, -0.042], [0.014, -0.04, 0.003], [0.014, 0.04, 0.003], [0, 0.042]], 6);
      b.pop();
    }
    for (const s of [-1, 1]) {
      b.push().translate(s * 0.028, 0, 0).rotate(2, s > 0 ? 0 : Math.PI).face();
      b.mat('enamel', CHERRY).slab(shape([[-0.15, 0.1, 0.05], [-0.13, -0.02, 0.04], [-0.035, -0.13, 0.03], [0.035, -0.13, 0.03], [0.13, -0.02, 0.04], [0.15, 0.1, 0.05]], 4), 0, 0.012, 0.004);
      b.pop();
    }
    // the hanger and the bar with two rubber grips
    b.mat('chrome', CHROME).tube([[0, 0, -0.1], [0, 0, -0.25]], 0.014, 12);
    b.push().translate(0, 0, -0.25).rotate(1, Math.PI / 2);
    b.turn([[0.012, -0.2], [0.016, -0.196], [0.016, 0.196], [0.012, 0.2]], 16);
    for (const s of [-1, 1]) {
      const grip: number[][] = [[0.018, 0]];
      for (let i = 0; i <= 8; i++) grip.push([i % 2 ? 0.026 : 0.0235, 0.008 + i * 0.0145]);
      grip.push([0.018, 0.135]);
      b.push().translate(0, 0, s > 0 ? 0.062 : -0.197).mat('rubber', TEAL).turn(profile(grip, { crease: 1.4 }), 20).pop();
    }
    b.mat('brass', BRASS).ball(0, 0, 0, 0.026, 18, 12);
    b.pop();
    b.pop();
  }, false);
}

// ---- crew ----

/** A red lunch pail with a round lid, a handle and two catches: small. */
export function lunchPail(): MeshBuilder {
  return made(0.0025, (b) => {
    b.mat('enamel', CHERRY).block(0, 0, 0.018, 0.046, 0.082, 0.036, 0.005, { seg: 3 });
    b.push().translate(0, 0, 0.036).rotate(0, Math.PI / 2);
    // (a half drum along y for the lid)
    b.mat('enamel', CHERRY).turn([[0, -0.041], [0.021, -0.041, 0.002], [0.023, -0.039], [0.023, 0.039], [0.021, 0.041, 0.002], [0, 0.041]], 24);
    b.pop();
    b.mat('enamel', BUTTER).block(0, 0, 0.0365, 0.0472, 0.0832, 0.0035, 0.0012);
    b.mat('chrome', CHROME);
    for (const s of [-1, 1]) b.block(0.0238, s * 0.022, 0.034, 0.003, 0.0085, 0.0135, 0.001);
    b.tube(curve([[0, -0.02, 0.058], [0, -0.018, 0.069], [0, 0, 0.0735], [0, 0.018, 0.069], [0, 0.02, 0.058]], 5), 0.0024, 8);
  });
}

/** A brass key to wind something up with: it goes in along +x at the origin, its two wings standing. */
export function windUpKey(): MeshBuilder {
  const b = new MeshBuilder();
  b.push().rotate(1, -Math.PI / 2);
  b.mat('brass', GOLD).turn([[0.034, 0], [0.034, 0.012, 0.004], [0.017, 0.018], [0.016, 0.1]], 20).turn([[0.024, 0.04], [0.027, 0.045], [0.024, 0.05]], 20);
  b.pop();
  const wing: number[][] = [];
  for (let i = 0; i < 40; i++) {
    // a figure of eight lying on its side, its loops wide
    const a = (i / 40) * TAU;
    wing.push([-0.125 - Math.abs(Math.sin(a)) ** 0.9 * 0.012, Math.cos(a) * 0.115, Math.sin(2 * a) * 0.062]);
  }
  b.tube(wing, 0.017, 10, { closed: true });
  return b.ball(-0.118, 0, 0, 0.032, 18, 10);
}

/** A map folded out of its folds, a route drawn on it from pin to pin across a donut. Read from +x. */
export function routeMap(): MeshBuilder {
  return made(0.009, (b) => {
    const [W, D] = [0.54, 0.38];
    const folds = 6;
    /** Its height over the counter at y: up and down with the folds. */
    const up = (y: number): number => {
      const k = (y / W + 0.5) * folds;
      const f = Math.abs(((k + 1) % 2) - 1);
      return 0.006 + 0.034 * f;
    };
    for (let i = 0; i < folds; i++) {
      const [y0, y1] = [-W / 2 + (i * W) / folds, -W / 2 + ((i + 1) * W) / folds];
      const [z0, z1] = [up(y0 + 1e-6), up(y1 - 1e-6)];
      b.mat('paper', i % 2 ? '#FFF6DF' : PAPER).sheet(2, 2, (p, q) => [(0.5 - q) * D, y0 + (y1 - y0) * p, z0 + (z1 - z0) * p], { size: [W / folds, D], both: true });
    }
    /** A stroke on the map: a flat ribbon through points (x, y), w wide, laid over the folds. */
    const stroke = (pts: readonly (readonly number[])[], w: number, over: number): void => {
      for (let i = 0; i + 1 < pts.length; i++) {
        const [p, q] = [pts[i], pts[i + 1]];
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        const [nx, ny] = [((q[1] - p[1]) / l) * w * 0.5, (-(q[0] - p[0]) / l) * w * 0.5];
        const c = (x: number, y: number): number[] => [x, y, up(y) + over];
        b.quad(c(p[0] + nx, p[1] + ny), c(q[0] + nx, q[1] + ny), c(q[0] - nx, q[1] - ny), c(p[0] - nx, p[1] - ny));
      }
    };
    const ring = (r: number, n = 48): number[][] => Array.from({ length: n + 1 }, (_, i) => [Math.cos((i / n) * TAU) * r, Math.sin((i / n) * TAU) * r * 1.12]);
    // (in lanes, so that it goes up and down with the folds)
    b.color('#F0A9C2', 0.2);
    for (let k = 0; k < 6; k++) stroke(ring(0.081 + k * 0.0125), 0.0128, 0.002);
    b.color(TEAL, 0.2);
    stroke(ring(0.152), 0.005, 0.003);
    stroke(ring(0.073), 0.005, 0.003);
    b.color('#B9C9BF', 0.2);
    for (const x of [-0.165, 0.165]) stroke([[x, -W / 2 + 0.015], [x, -0.09], [x, 0], [x, 0.09], [x, W / 2 - 0.015]], 0.004, 0.0012);
    // the route
    const route = curve([[0.12, -0.2], [0.1, -0.06], [0.02, -0.12], [-0.08, -0.06], [-0.1, 0.05], [-0.02, 0.13], [0.08, 0.08], [0.09, 0.19]], 14);
    b.color(INK, 0.3);
    for (let i = 0; i + 1 < route.length; i++) stroke([route[i], route[i + 1]], 0.009, 0.0055);
    const pin = (x: number, y: number, hex: string): void => {
      b.push().translate(x, y, up(y)).rotate(0, 0.12);
      b.mat('steel', STEEL).turn([[0.002, 0], [0.004, 0.01], [0.004, 0.062]], 8);
      b.mat('plastic', hex, 0.75).ball(0, 0, 0.08, 0.029, 20, 14);
      b.pop();
    };
    pin(0.12, -0.2, TEAL);
    pin(0.09, 0.19, CHERRY);
  });
}

/** A horseshoe magnet, its poles down, with what it has hold of. It looks along x. */
export function magnet(): MeshBuilder {
  return made(0.012, (b) => {
    const [R, w] = [0.12, 0.085];
    const line = rect(0.06, w, 0.012, 3);
    const arc = Array.from({ length: 21 }, (_, i) => [0, Math.cos((i / 20) * Math.PI) * R, 0.33 + Math.sin((i / 20) * Math.PI) * R]);
    b.mat('enamel', CHERRY).sweep([[0, R, 0.2], [0, R, 0.26], ...arc, [0, -R, 0.26], [0, -R, 0.2]], line, { up: [1, 0, 0] });
    b.mat('steel', '#E3E8EE');
    for (const s of [-1, 1]) b.sweep([[0, s * R, 0.2005], [0, s * R, 0.125]], line, { up: [1, 0, 0] });
    // a stripe and a bolt of light painted on
    b.mat('enamel', CREAM);
    for (const s of [-1, 1]) b.block(0, s * R, 0.212, 0.0615, w + 0.0015, 0.01, 0.002);
    strew(b, 52, 17, (rnd, i) => {
      const s = i % 2 ? 1 : -1;
      const a = rnd() * TAU;
      const d = Math.sqrt(rnd());
      // standing off the poles as filings do, and a few still on their way
      return [Math.cos(a) * 0.045 * d, s * R + Math.sin(a) * 0.058 * d, 0.104 - rnd() * 0.022 - 0.012 * d, a, 1.05 + rnd() * 0.5];
    }, 0.05, 0.0115);
    strew(b, 12, 19, (rnd, i) => [(rnd() - 0.5) * 0.1, (i / 11 - 0.5) * 0.36, 0.018 + rnd() * 0.045, rnd() * TAU, (rnd() - 0.5) * 1.6], 0.05, 0.0115);
  });
}

/** A ring to fly through, on its stand: candy stripes round it. It is flown through along x. */
export function hoop(): MeshBuilder {
  return made(0.006, (b) => {
    b.mat('enamel', TEAL).turn([[0.07, 0], [0.074, 0.006, 0.004], [0.06, 0.018, 0.008], [0.018, 0.026, 0.006], [0.009, 0.036], [0.009, 0.082]], 28);
    b.mat('brass', BRASS).turn([[0.0095, 0.072], [0.0165, 0.077, 0.003], [0.0165, 0.088, 0.003], [0.01, 0.094]], 20);
    const [R, z] = [0.105, 0.196];
    for (let i = 0; i < 16; i++) {
      const arc = Array.from({ length: 5 }, (_, k) => {
        const a = ((i + k / 4) / 16) * TAU;
        return [0, Math.cos(a) * R, z + Math.sin(a) * R];
      });
      b.mat('plastic', i % 2 ? CHERRY : LINEN, 0.72).tube(arc, 0.0115, 12, { ends: 'open' });
    }
  });
}

// ---- paperwork ----

/** A certificate with a gold seal and two ribbons. Read from +x. */
export function certificate(): MeshBuilder {
  return made(0.008, (b) => {
    const [W, D] = [0.44, 0.32];
    /** Its height over the counter: the two short ends curl up. */
    const up = (y: number): number => 0.004 + 0.045 * Math.max(0, Math.abs(y) / (W / 2) - 0.55) ** 2 * 4.4;
    b.mat('paper', PAPER).sheet(20, 6, (p, q) => [(0.5 - q) * D, (p - 0.5) * W, up((p - 0.5) * W)], { size: [W, D], both: true });
    /** A frame d in from the edge, w wide. */
    const frame = (d: number, w: number, hex: string): void => {
      b.color(hex, 0.3);
      const n = 20;
      const [hx, hy] = [D / 2 - d, W / 2 - d];
      for (let i = 0; i < n; i++) {
        const [y0, y1] = [-hy + (2 * hy * i) / n, -hy + (2 * hy * (i + 1)) / n];
        for (const x of [-hx, hx - w]) b.quad([x + w, y0, up(y0) + 0.0012], [x + w, y1, up(y1) + 0.0012], [x, y1, up(y1) + 0.0012], [x, y0, up(y0) + 0.0012]);
      }
      for (const s of [-1, 1]) {
        const [y0, y1] = s < 0 ? [-hy, -hy + w] : [hy - w, hy];
        b.quad([hx, y0, up(y0) + 0.0012], [hx, y1, up(y1) + 0.0012], [-hx, y1, up(y1) + 0.0012], [-hx, y0, up(y0) + 0.0012]);
      }
    };
    frame(0.014, 0.011, TEAL);
    frame(0.031, 0.004, GOLD);
    b.color(CHERRY, 0.3);
    words(b, -0.088, -0.12, 0.13, 0.0062, 0.026, 3);
    b.color('#6A5A52', 0.2);
    for (const [k, w] of [0.1, 0.13, 0.085].entries()) words(b, -0.04 + k * 0.026, -w, w, 0.0062, 0.009, 9 + k);
    // a signature
    b.color(INK, 0.3);
    const ink = curve([[0.092, -0.13], [0.07, -0.11], [0.098, -0.1], [0.078, -0.08], [0.094, -0.065], [0.082, -0.04], [0.088, -0.02]], 5);
    for (let i = 0; i + 1 < ink.length; i++) {
      const [p, q] = [ink[i], ink[i + 1]];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const [nx, ny] = [((q[1] - p[1]) / l) * 0.0022, (-(q[0] - p[0]) / l) * 0.0022];
      b.quad([p[0] + nx, p[1] + ny, 0.0064], [q[0] + nx, q[1] + ny, 0.0064], [q[0] - nx, q[1] - ny, 0.0064], [p[0] - nx, p[1] - ny, 0.0064]);
    }
    // the seal
    b.push().translate(0.075, 0.105, 0.006);
    for (const [s, turn] of [[-1, -0.32], [1, 0.32]]) b.push().rotate(2, turn).mat('cloth', CHERRY, 0.3).slab(shape([[0, -0.02], [0.125, -0.021], [0.105, 0], [0.125, 0.021], [0, 0.02]], 1), s * 0.0004 + 0.001, s * 0.0004 + 0.0035, 0.0008, { concave: true }).pop();
    b.mat('brass', GOLD, 0.9).slab(shape(Array.from({ length: 32 }, (_, i) => [Math.cos((i / 32) * TAU) * (i % 2 ? 0.052 : 0.059), Math.sin((i / 32) * TAU) * (i % 2 ? 0.052 : 0.059)]), 1), 0.003, 0.0085, 0.0015, { concave: true });
    b.turn([[0.043, 0.0085], [0.041, 0.0115, 0.0015], [0.036, 0.0115], [0.034, 0.0095], [0, 0.0095]], 32);
    b.mat('brass', '#B98A2A', 0.9).push().translate(0, 0, 0.0094).slab(star(0.025), 0, 0.0025, 0.0008, { concave: true, open: 'back' }).pop();
    b.pop();
  });
}

/** A pay envelope, open, with notes looking out of it and coins beside it. Read from +x. */
export function payPacket(): MeshBuilder {
  return made(0.007, (b) => {
    // it leans back on nothing in particular: raised at its far end
    b.push().rotate(1, 0.0);
    const [W, D] = [0.36, 0.23];
    b.mat('paper', '#D9B27C').sheet(8, 6, (p, q) => [(0.5 - q) * D, (p - 0.5) * W, 0.003], { size: [W, D], both: true });
    for (const [k, hex] of ['#8CC3A0', '#A5D3B4', '#8CC3A0'].entries()) {
      b.push().translate(-0.085 - k * 0.022, (k - 1) * 0.022, 0.008 + k * 0.004).rotate(2, (k - 1) * 0.12);
      b.mat('paper', hex).sheet(6, 4, (p, q) => [(0.5 - q) * 0.15, (p - 0.5) * 0.29, 0.006 * Math.sin(p * 5 + k)], { size: [0.29, 0.15], both: true });
      b.color('#3E8A63', 0.2);
      for (const x of [-0.066, 0.066]) patch(b, x, 0, 0.0075, 0.005, 0.27);
      for (const y of [-0.133, 0.133]) patch(b, 0, y, 0.0075, 0.137, 0.005);
      b.push().translate(-0.045, 0, 0.0078).turn([[0.022, 0], [0.012, 0.0001]], 22).pop();
      b.pop();
    }
    // the front of it, its flap open behind, its window
    b.mat('paper', '#E6C48F').sheet([0, 0.1, 0.3, 0.5, 0.7, 0.9, 1], 5, (p, q) => [D / 2 - q * 0.17, (p - 0.5) * W, 0.004 + 0.034 * Math.sin(Math.PI * p) ** 0.6 * Math.min(1, q * 1.8)], { size: [W, 0.17], both: true });
    b.color('#F9F3E3', 0.3);
    b.quad([0.068, -0.115, 0.039], [0.068, 0.035, 0.0415], [0.018, 0.035, 0.0435], [0.018, -0.115, 0.0415]);
    b.color('#6A5A52', 0.2);
    for (let i = 0; i < 3; i++) b.quad([0.063 - i * 0.015, -0.105, 0.0405 + i * 0.0006], [0.063 - i * 0.015, 0.005 - i * 0.03, 0.0422 + i * 0.0006], [0.056 - i * 0.015, 0.005 - i * 0.03, 0.0425 + i * 0.0006], [0.056 - i * 0.015, -0.105, 0.0408 + i * 0.0006]);
    b.pop();
    for (const [x, y, z] of [[0.15, 0.1, 0], [0.152, 0.104, 0.0084], [0.149, 0.098, 0.0168], [0.153, 0.103, 0.0252], [0.185, 0.02, 0]]) coin(b, x, y, z, 0.042);
  });
}

/** A gold pocket watch, open, on its chain, with sprinkles where the hours are. Read from +x. */
export function pocketWatch(): MeshBuilder {
  return made(0.005, (b) => {
    b.mat('brass', GOLD, 0.92).turn([[0.085, 0], [0.105, 0.006, 0.008], [0.11, 0.019, 0.006], [0.104, 0.032, 0.006], [0.094, 0.035], [0.09, 0.0305]], 48);
    b.mat('paper', '#FFFDF4', 0.5).bare().turn([[0.0905, 0.0295], [0, 0.0305]], 48).bare(false);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      b.mat('plastic', JIMMIES[(i * 3) % 7], 0.65).push().rotate(2, a).translate(0.0705, 0, 0.0325);
      if (!laid(b, i % 3 === 0 ? 1 : 0, i % 3 === 0 ? 0.027 : 0.018, 0.004)) jimmy(b, i % 3 === 0 ? 0.027 : 0.018, i % 3 === 0 ? 0.0052 : 0.004, 8);
      b.pop();
    }
    b.mat('enamel', INK, 0.7);
    for (const [a, l, w] of [[Math.PI - 1.05, 0.042, 0.0042], [Math.PI + 0.9, 0.061, 0.0032]]) b.push().translate(0, 0, 0.0345).rotate(2, a).slab(shape([[-0.012, -w], [l * 0.7, -w * 1.3], [l, 0], [l * 0.7, w * 1.3], [-0.012, w]], 1), 0, 0.0016, 0.0005).pop();
    b.mat('brass', GOLD, 0.92).push().translate(0, 0, 0.0345).turn([[0.007, 0], [0.0055, 0.0045], [0, 0.0055]], 16).pop();
    // the crown, the bow and the chain
    b.push().translate(-0.105, 0, 0.018).rotate(1, -Math.PI / 2).turn([[0.011, 0], [0.011, 0.012]], 16).mat('knurl', GOLD, 0.8).turn([[0.016, 0.012], [0.018, 0.015, 0.002], [0.018, 0.028, 0.003], [0.01, 0.031], [0, 0.031]], 20).pop();
    b.mat('brass', GOLD, 0.92).tube(Array.from({ length: 24 }, (_, i) => [-0.141 + Math.cos((i / 24) * TAU) * 0.027, Math.sin((i / 24) * TAU) * 0.027, 0.016]), 0.0045, 8, { closed: true });
    const way = curve([[-0.172, 0.0, 0.006], [-0.17, 0.05, 0.006], [-0.12, 0.115, 0.006], [-0.03, 0.15, 0.006], [0.06, 0.14, 0.006], [0.12, 0.1, 0.006], [0.15, 0.03, 0.006]], 5);
    for (let i = 0; i + 1 < way.length; i++) {
      const [p, q] = [way[i], way[i + 1]];
      b.push().translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0.0075).rotate(2, Math.atan2(q[1] - p[1], q[0] - p[0])).rotate(0, i % 2 ? 1.15 : 0.2);
      b.tube(Array.from({ length: 12 }, (_, k) => [Math.cos((k / 12) * TAU) * 0.0115, Math.sin((k / 12) * TAU) * 0.0062, 0]), 0.0024, 6, { closed: true }).pop();
    }
  });
}

/** A floor tile, clean, with a smile on it, and a coin for the trouble. Read from +x. */
export function happyTile(): MeshBuilder {
  return made(0.008, (b) => {
    b.mat('enamel', AQUA, 0.95).block(0, 0, 0.02, 0.3, 0.3, 0.04, 0.012, { seg: 3 });
    b.mat('enamel', '#7CF0E4', 0.95).push().translate(0, 0, 0.0402).cap(rect(0.264, 0.264, 0.016, 4), 0, 0, 1).pop();
    b.mat('enamel', TEAL, 0.9);
    for (const s of [-1, 1]) b.push().translate(-0.045, s * 0.048, 0.0402).scale(1.35, 1, 1).turn([[0.0185, 0], [0.015, 0.003], [0, 0.0045]], 22).pop();
    b.tube(curve([[0.012, -0.082, 0.0405], [0.056, -0.052, 0.0405], [0.072, 0, 0.0405], [0.056, 0.052, 0.0405], [0.012, 0.082, 0.0405]], 6), 0.0085, 8, { ends: 'round' });
    // light on it, as a sign painter would put it
    b.color('#F4FFFD', 0.9);
    b.push().translate(-0.1, -0.095, 0.0406).rotate(2, 0.78);
    patch(patch(b, 0, 0, 0, 0.012, 0.055), 0.022, 0.004, 0, 0.007, 0.032).pop();
    coin(b, 0.155, 0.13, 0, 0.055);
    b.push().translate(0.125, 0.165, 0.036).rotate(0, 0.25).rotate(1, 0.16);
    coin(b, 0, 0, 0, 0.055);
    b.pop();
  });
}

/** A gold cup with two handles on a wooden foot, filled to the brim. */
export function trophy(): MeshBuilder {
  return made(0.012, (b) => {
    b.mat('wood', '#6B3B22', 0.6).block(0, 0, 0.035, 0.2, 0.2, 0.07, 0.01);
    b.mat('brass', GOLD, 0.9).push().translate(0.1012, 0, 0.036).face().slab(rect(0.12, 0.034, 0.004), 0, 0.003, 0.001, { open: 'back' }).pop();
    b.mat('brass', GOLD, 0.92).turn([[0.082, 0.07], [0.082, 0.078, 0.004], [0.05, 0.092, 0.012], [0.02, 0.115, 0.01], [0.018, 0.15], [0.034, 0.162, 0.008], [0.034, 0.172, 0.006], [0.022, 0.182], [0.07, 0.205, 0.03], [0.116, 0.26, 0.05], [0.126, 0.33], [0.132, 0.382], [0.142, 0.388, 0.004], [0.142, 0.398, 0.004], [0.128, 0.398], [0.12, 0.36]], 44);
    b.mat('brass', '#C4942F', 0.9).turn([[0.1275, 0.318], [0.1315, 0.325], [0.1295, 0.334]], 44);
    b.mat('brass', GOLD, 0.92);
    for (const s of [-1, 1]) b.tube(curve([[0, s * 0.124, 0.352], [0, s * 0.18, 0.37], [0, s * 0.206, 0.33], [0, s * 0.186, 0.27], [0, s * 0.12, 0.236], [0, s * 0.084, 0.222]], 6), 0.0125, 12, { size: (t) => 0.75 + 0.4 * Math.sin(Math.PI * t) });
    b.push().translate(0.117, 0, 0.29).rotate(1, -0.17).face().mat('brass', '#B98A2A', 0.9).slab(star(0.034), 0, 0.006, 0.002, { concave: true, open: 'back' }).pop();
    heap(b, 0.376, 0.122, 0.122, 0.05, 62, 41, 0.05, 0.0115);
  });
}

/** The tip jar with its label, coins and notes in it. `glass`: its glass alone. */
export function tipJar(glass = false): MeshBuilder {
  if (glass) {
    const b = new MeshBuilder();
    b.mat('glass', '#DDEFEF').turn([[0.098, 0.006], [0.112, 0.024, 0.014], [0.114, 0.19], [0.108, 0.222, 0.03], [0.092, 0.24]], 40);
    for (const a of [-1.1, 1.5]) b.mat('glass', '#FFFFFF', 1.0).turn([[0.1146, 0.04], [0.1146, 0.185]], 4, { from: a, to: a + 0.16 });
    return b;
  }
  return made(0.01, (b) => {
    b.mat('glass', '#BFD9D8').turn([[0, 0], [0.09, 0, 0.012], [0.106, 0.012]], 40);
    b.mat('chrome', CHROME).turn([[0.09, 0.236], [0.101, 0.24, 0.005], [0.101, 0.258, 0.005], [0.088, 0.26], [0.086, 0.24]], 40);
    // coins, heaped as they fell
    const rnd = seeded(12);
    for (let i = 0; i < 46; i++) {
      const d = Math.sqrt(rnd()) * 0.075;
      const a = i * 2.4;
      b.push().translate(Math.cos(a) * d, Math.sin(a) * d, 0.012 + (i / 46) * 0.105).rotate(2, a).rotate(1, (rnd() - 0.5) * 1.1);
      b.mat('brass', i % 4 === 0 ? '#C8CDD4' : i % 3 === 0 ? '#D08B4E' : GOLD, 0.9).turn([[0, -0.003], [0.027, -0.003, 0.001], [0.027, 0.003, 0.001], [0, 0.003]], 16);
      b.pop();
    }
    // two notes stuffed in, one of them looking out
    for (const [y, turn, h] of [[-0.02, 0.4, 0.1], [0.028, -0.5, 0.06]]) {
      b.push().translate(-0.01, y, 0.1 + h).rotate(2, turn);
      b.mat('paper', '#8CC3A0').sheet(8, 6, (p, q) => [Math.sin(p * 5.5) * 0.013, (p - 0.5) * 0.105, q * 0.13 + Math.sin(p * 3) * 0.01], { size: [0.1, 0.13], both: true });
      b.color('#3E8A63', 0.2).sheet(8, 1, (p, q) => [Math.sin(p * 5.5) * 0.013 + 0.0012, (p - 0.5) * 0.09, 0.108 + q * 0.008 + Math.sin(p * 3) * 0.01], { both: true });
      b.pop();
    }
    // the label it has now: a heart
    b.mat('paper', PAPER).turn([[0.1165, 0.07], [0.1165, 0.155]], 22, { from: -0.62, to: 0.62 });
    b.mat('paper', CHERRY);
    for (const z of [0.074, 0.146]) b.turn([[0.117, z], [0.117, z + 0.005]], 22, { from: -0.62, to: 0.62 });
    b.push().translate(0.1175, 0, 0.108).face().mat('paper', CHERRY).slab(shape(Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * TAU;
      return [0.0019 * 16 * Math.sin(a) ** 3 * 0.92, 0.0019 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))];
    }), 1, 1.2), 0, 0.003, 0.001, { concave: true, open: 'back' }).pop();
  });
}

/** One sprinkle under a glass bell on a wooden stand. `glass`: the bell alone. */
export function cloche(glass = false): MeshBuilder {
  if (glass) {
    const b = new MeshBuilder();
    b.mat('glass', '#DDEFEF').turn([[0.108, 0.034], [0.108, 0.13], [0.1, 0.175, 0.04], [0.06, 0.22, 0.05], [0.014, 0.236]], 40);
    for (const a of [-1.0, 1.7]) b.mat('glass', '#FFFFFF', 1.0).turn([[0.1088, 0.05], [0.1088, 0.13], [0.1008, 0.174]], 4, { from: a, to: a + 0.17 });
    return b;
  }
  return made(0.008, (b) => {
    b.mat('wood', '#7A4526', 0.65).turn([[0.12, 0], [0.128, 0.005, 0.005], [0.128, 0.022, 0.006], [0.116, 0.032, 0.004], [0, 0.032]], 44);
    b.mat('brass', BRASS).turn([[0.105, 0.032], [0.1125, 0.034, 0.002], [0.1125, 0.041, 0.002], [0.105, 0.042]], 44);
    b.mat('brass', GOLD).push().translate(0, 0, 0.236).turn([[0.016, 0], [0.01, 0.006], [0.009, 0.014], [0.0175, 0.026], [0.0155, 0.038], [0, 0.044]], 22).pop();
    // a cushion of velvet with gold at its corners, and the sprinkle
    b.mat('cloth', TEAL).sheet(18, 18, (p, q) => {
      const [x, y] = [(0.5 - q) * 2, (p - 0.5) * 2];
      const puff = (1 - x ** 4) * (1 - y ** 4);
      const pinch = 1 - 0.08 * (1 - x * x) - 0.08 * (1 - y * y);
      return [x * 0.066 * pinch, y * 0.066 * pinch, 0.052 + 0.03 * Math.max(0, puff) ** 0.5 - 0.012 * Math.exp(-(x * x + y * y) * 9)];
    }, { size: [0.13, 0.13] });
    b.sheet(18, 3, (p, q) => {
      const side = Math.min(3, Math.floor(p * 4));
      const f = p * 4 - side;
      const [x, y] = [[1, f * 2 - 1], [1 - f * 2, 1], [-1, 1 - f * 2], [f * 2 - 1, -1]][side];
      const pinch = 1 - 0.08 * (1 - x * x) - 0.08 * (1 - y * y);
      return [x * 0.066 * pinch * (0.86 + 0.14 * Math.sin(q * Math.PI * 0.5)), y * 0.066 * pinch * (0.86 + 0.14 * Math.sin(q * Math.PI * 0.5)), 0.034 + q * 0.018];
    }, { size: [0.5, 0.02] });
    b.mat('brass', GOLD);
    for (const x of [-1, 1]) for (const y of [-1, 1]) b.ball(x * 0.068, y * 0.068, 0.05, 0.0075, 12, 8);
    b.mat('plastic', CHERRY, 0.7).push().translate(0, 0, 0.084).rotate(2, 0.5).rotate(1, -0.16);
    if (!laid(b, 4, 0.085, 0.0175)) jimmy(b, 0.085, 0.0175, 16);
    b.pop();
  });
}
