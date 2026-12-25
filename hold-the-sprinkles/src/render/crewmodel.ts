// The crew and what it lives in, made in code: the busbot, the tube inlet, the suction post, the ants' takeaway box and
// an ant, the flies' flag, the zipline's tower. Each stands in its own frame, z up the normal, the origin on the glaze.
//
// What moves on them or lies behind glass is a model of its own (the candy in a tube or a dome, the glass over it) and
// is drawn for the nearest inlet and the nearest post only (placed.ts); the others have it painted on, and fewer
// triangles besides (`fine` false).

import type { BufferAttribute, BufferGeometry } from 'three';
import { PLATES, PLATE_DONUT } from '../content/plates.ts';
import { addBit, against, bitColours, bitSize, deepColours, fills, kindOf, tint } from './bits.ts';
import { MeshBuilder, curve, linearRgb, rect, shape } from './build.ts';
import { jimmy, seeded } from './glaziermodel.ts';

const TEAL = '#1F7A78';
const MINT = '#8FD8C4';
const CREAM = '#F7EBD2';
const CHROME = '#B4BFCC';
const TIN = '#B9C4CE';
const BRASS = '#DDB866';
const CHERRY = '#D7263D';
const BUTTER = '#FFD25A';
const RUBBER = '#2A2A2E';
const INK = '#2B2220';
const AQUA = '#3FE0D0';
const KRAFT = '#C99E6E';
const KRAFT_IN = '#8F6A45';
const LINEN = '#FBF8F0';
const PICK = '#E3BE86';
/** What a plate's crumbs have the colours of: the first four kinds of piece on it, from the Pass outward. */
export const crumbsOn = (plate: number): string[] => PLATES[plate].toppings.slice(0, 4).flatMap((t) => t.variants.map((v) => v.color));
const JIMMIES = ['#E8364F', '#FF8A2B', '#FFD23F', '#3DBE6C', '#3D8BFF', '#9B5DE5', '#FF7FB2', '#FFF4E0'];

type Row = readonly number[];
const TAU = Math.PI * 2;

// ---- the busbot ---------------------------------------------------------------------------------------------------

/**
 * A busbot: a tin helper on four small wheels, a brush in front as wide as it sweeps. A mint enamel body with an apron
 * round it, a tin head with two eyes of light behind dark glass, a cherry bow tie, one arm up with a tray of glasses
 * (a busser's), the other with a cloth over it.
 */
export function botModel(width: number, fine = true): MeshBuilder {
  const b = new MeshBuilder();
  const w = Math.max(0.45, width);
  const seg = fine ? 14 : 8;
  // the floor of it and its wheels
  const plan = rect(0.5, 0.4, 0.15, fine ? 7 : 2);
  b.push().translate(-0.08, 0, 0);
  b.mat('rubber', RUBBER).plate(plan, [[-0.03, 0.05], [0, 0.06], [0.004, 0.09], [-0.012, 0.11]], { open: 'both' });
  for (const [x, y] of [[0.17, 0.185], [0.17, -0.185], [-0.17, 0.185], [-0.17, -0.185]] as const) {
    const s = Math.sign(y);
    b.push().translate(x, y, 0.052).rotate(0, (-Math.PI / 2) * s);
    b.mat('rubber', RUBBER).turn([[0.04, -0.02], [0.052, -0.012], [0.052, 0.012], [0.04, 0.02], [0, 0.021]], fine ? 12 : 7);
    if (fine) b.mat('chrome', CHROME).turn([[0.024, 0.02], [0.018, 0.029], [0, 0.031]], 9);
    b.pop();
  }
  // the body: enamel, shouldered like a bread bin, a chrome foot and a butter-yellow line
  b.mat('chrome', CHROME).plate(plan, [[-0.004, 0.095], [0.012, 0.1], [0.012, 0.118], [-0.004, 0.122]], { open: 'both' });
  b.mat('enamel', MINT).plate(plan, fine ? [[0, 0.118], [0.004, 0.22], [-0.006, 0.3], [-0.045, 0.352, 0.05], [-0.13, 0.372]] : [[0, 0.118], [0, 0.28], [-0.05, 0.352], [-0.13, 0.372]], { open: 'back' });
  if (fine) b.mat('enamel', BUTTER).plate(plan, [[0.0058, 0.262], [0.0035, 0.274]], { open: 'both' });
  // the apron, tied round it: a band, and a skirt in front with a pocket
  b.mat('cloth', LINEN, 0.12).plate(plan, [[0.0075, 0.212], [0.0085, 0.244]], { open: 'both' });
  if (fine) {
    b.sheet(6, 1, (a, q) => [0.262 - 0.003 * q + 0.004 * Math.sin(a * 19) * (1 - q), (a - 0.5) * (0.24 - 0.03 * q), 0.128 + 0.1 * q], { size: [0.22, 0.1] });
    // the bow at its back
    for (const s of [-1, 1]) b.push().translate(-0.266, 0.036 * s, 0.232).rotate(0, 0.35 * s).ball(0, 0, 0, 0.012, 7, 4, 0.034, 0.02).pop();
    b.ball(-0.272, 0, 0.228, 0.012, 6, 4, 0.012, 0.013);
  }
  b.pop();
  // the neck, a cherry bow tie under the chin
  b.push().translate(0.045, 0, 0);
  if (fine) b.mat('chrome', CHROME).turn([[0.05, 0.352], [0.04, 0.368], [0.05, 0.384], [0.04, 0.4]], 10);
  b.mat('cloth', CHERRY, 0.25);
  for (const s of [-1, 1]) b.push().translate(0.105, 0.043 * s, 0.366).rotate(0, 0.14 * s).ball(0, 0, 0, 0.02, fine ? 8 : 5, fine ? 5 : 3, 0.042, 0.03).pop();
  if (fine) b.ball(0.117, 0, 0.366, 0.017, 7, 5, 0.015, 0.018);
  // the head: tin, round-cornered as a wireless set; a dark glass in front, and behind it two eyes and a smile
  const face = rect(0.31, 0.2, 0.075, fine ? 4 : 2);
  b.push().translate(0, 0, 0.49).face();
  b.mat('steel', TIN).plate(face, fine ? [[-0.06, -0.125], [-0.014, -0.112, 0.03], [0, -0.05], [0, 0.07], [-0.012, 0.098, 0.02], [-0.024, 0.1]] : [[-0.06, -0.125], [0, -0.09], [0, 0.085], [-0.022, 0.1]], {});
  b.mat('glass', '#16242B').plate(face, [[-0.024, 0.099], [-0.03, 0.104], [-0.055, 0.108]], { open: 'back' });
  if (fine) b.mat('chrome', CHROME).plate(face, [[-0.018, 0.099], [-0.014, 0.106], [-0.024, 0.107]], { open: 'both' });
  for (const s of [-1, 1]) {
    b.push().translate(0.062 * s, 0.012, 0.108);
    b.mat('glass', '#8FFFF0', 2.95).turn([[0.0275, 0], [0.024, 0.006], [0, 0.009]], fine ? 14 : 8).pop();
  }
  if (fine) {
    b.mat('glass', '#8FFFF0', 2.6).tube(curve([[-0.036, -0.044, 0.109], [-0.018, -0.054, 0.11], [0.018, -0.054, 0.11], [0.036, -0.044, 0.109]], 2), 0.0042, 4, { ends: 'open' });
    // a pair of knobs for ears
    for (const s of [-1, 1]) b.push().translate(0.155 * s, 0.004, -0.01).rotate(1, (Math.PI / 2) * s).mat('chrome', CHROME).turn([[0.036, -0.004], [0.036, 0.008], [0.022, 0.018], [0.018, 0.032], [0, 0.035]], 12).pop();
  }
  b.pop();
  // an aqua lamp on a wire, that nods as it goes
  b.mat('chrome', CHROME).tube([[-0.02, 0.05, 0.58], [-0.03, 0.062, 0.65], [-0.05, 0.07, 0.69]], 0.006, 4, { ends: 'open' });
  b.mat('glass', AQUA, 2.7).ball(-0.053, 0.071, 0.705, 0.022, fine ? 10 : 6, fine ? 6 : 4);
  b.pop();
  // the arm with the tray: up from the right shoulder; the tray, two glasses and a plate on it
  const arm: Row[] = curve([[-0.06, -0.195, 0.285], [-0.06, -0.275, 0.33], [-0.09, -0.3, 0.42], [-0.11, -0.262, 0.545]], fine ? 3 : 1);
  b.mat('steel', TIN).tube(arm, 0.021, fine ? 8 : 5, { ends: 'open' });
  if (fine) {
    b.mat('rubber', RUBBER).push().translate(-0.06, -0.19, 0.285).ball(0, 0, 0, 0.036, 9, 6).pop();
    b.mat('chrome', CHROME).push().translate(-0.111, -0.262, 0.55).turn([[0.02, -0.02], [0.034, -0.004], [0.04, 0.012], [0.03, 0.02]], 10).pop();
  }
  b.push().translate(-0.115, -0.24, 0.578);
  b.mat('chrome', CHROME).turn([[0.0, -0.007], [0.15, -0.006], [0.172, 0.014], [0.165, 0.016], [0.148, 0.002], [0, 0.002]], fine ? 20 : 10);
  sundae(b, 0.05, 0.02, seg);
  if (fine) {
    // a stack of three plates with crumbs of candy on it, and a tumbler with its straw
    b.push().translate(-0.065, -0.035, 0.004).mat('enamel', CREAM);
    b.turn([[0.03, 0], [0.068, 0.012], [0.03, 0.01], [0.068, 0.021], [0.03, 0.019], [0.07, 0.031], [0.066, 0.033], [0.034, 0.024], [0, 0.024]], 14);
    const rnd = seeded(5);
    for (let i = 0; i < 5; i++) {
      b.mat('plastic', JIMMIES[i]).push().translate((rnd() - 0.5) * 0.06, (rnd() - 0.5) * 0.06, 0.032).rotate(2, rnd() * TAU);
      jimmy(b, 0.045, 0.006);
      b.pop();
    }
    b.pop();
  }
  b.pop();
  // the other arm, bent across, with a cloth over it
  b.mat('steel', TIN).tube(curve([[-0.06, 0.195, 0.285], [-0.045, 0.265, 0.27], [0.035, 0.282, 0.252], [0.12, 0.262, 0.262]], fine ? 3 : 1), 0.021, fine ? 8 : 5, { ends: 'round' });
  b.mat('cloth', LINEN, 0.12);
  b.sheet(3, fine ? 8 : 3, (a, q) => {
    const t = (q - 0.5) * 2;
    const x = 0.0 + a * 0.095;
    const y = 0.277 + 0.027 * Math.sin(t * 1.5) + 0.005 * Math.sin(a * 9) * Math.abs(t);
    return [x, y, 0.281 - 0.128 * Math.abs(t) ** 1.7];
  }, { size: [0.1, 0.25], both: true });
  if (fine) {
    b.mat('cloth', CHERRY, 0.12);
    for (const t0 of [0.72, 0.8]) b.sheet(3, 1, (a, q) => {
      const t = (t0 + q * 0.035 - 0.5) * 2;
      return [0.0 + a * 0.095, 0.2785 + 0.029 * Math.sin(t * 1.5) + 0.005 * Math.sin(a * 9) * Math.abs(t), 0.282 - 0.128 * Math.abs(t) ** 1.7];
    }, { size: [0.1, 0.01] });
  }
  hood(b, w, fine);
  if (!fine) b.push().translate(BOT_BRUSH.x, 0, BOT_BRUSH.z).append(botBrush(width, false)).pop();
  return b.occlude(fine ? 0.012 : 0.02, { floor: 0, strength: 0.85 });
}

/** A tall glass of something pink, a cherry on it. */
function sundae(b: MeshBuilder, x: number, y: number, seg: number): void {
  b.push().translate(x, y, 0.002);
  b.mat('glass', '#F3A6BE').turn([[0.034, 0], [0.034, 0.006], [0.01, 0.014], [0.012, 0.03], [0.04, 0.07], [0.047, 0.118]], seg);
  b.mat('cloth', '#FFF6EA', 0.3).turn([[0.049, 0.114], [0.046, 0.136], [0.03, 0.152], [0.026, 0.168], [0, 0.18]], seg);
  b.mat('enamel', CHERRY).ball(0.004, 0, 0.19, 0.0165, Math.max(6, seg - 6), 5);
  b.pop();
}

/** Where the brush turns, on the bot. */
export const BOT_BRUSH = { x: 0.33, z: 0.062, r: 0.06 } as const;

/** The brush across the front, as wide as the strip the bot sweeps, in a spiral of butter and cream; it lies along y at the origin. */
export function botBrush(width: number, fine = true): MeshBuilder {
  const b = new MeshBuilder().grain(1);
  const w = Math.max(0.45, width);
  const half = w / 2;
  // (a stripe goes round once in 0.42 m: a cell may not turn half round from corner to corner, or it cuts through the roller)
  const rows = Math.ceil(w / (fine ? 0.07 : 0.1));
  for (let k = 0; k < 4; k++) {
    b.mat('bristle', k % 2 === 0 ? BUTTER : LINEN, 0.35);
    b.sheet(fine ? 3 : 2, rows, (a, q) => {
      const t = ((k + a) / 4 + (q * w) / 0.42) * TAU;
      return [Math.sin(t) * BOT_BRUSH.r, (q - 0.5) * w, Math.cos(t) * BOT_BRUSH.r];
    }, { size: [0.09, w], upright: true });
  }
  b.grain();
  for (const s of [-1, 1]) {
    b.push().translate(0, half * s, 0).rotate(0, (-Math.PI / 2) * s);
    b.mat('chrome', CHROME).turn([[0.062, -0.014], [0.064, 0.001], [0.05, 0.006], [0.018, 0.012], [0, 0.013]], fine ? 14 : 7).pop();
  }
  return b;
}

/** Short, over the brush, in the bot's own colours; and the arms the brush hangs on. */
function hood(b: MeshBuilder, w: number, fine: boolean): void {
  const half = w / 2;
  const line = curve([[0.262, 0.142], [0.31, 0.148], [0.36, 0.135], [0.396, 0.105]], fine ? 2 : 1);
  const wide = Math.min(half - 0.02, 0.27);
  b.mat('enamel', MINT).sheet(fine ? 6 : 2, line.length - 1, (a, q) => {
    const at = q * (line.length - 1);
    const i = Math.min(line.length - 2, Math.floor(at));
    const f = at - i;
    return [line[i][0] + (line[i + 1][0] - line[i][0]) * f, (a - 0.5) * 2 * wide, line[i][1] + (line[i + 1][1] - line[i][1]) * f];
  }, { size: [wide * 2, 0.15] });
  b.mat('chrome', CHROME).tube([[0.397, -wide, 0.104], [0.397, wide, 0.104]], 0.007, fine ? 6 : 4, { ends: 'round' });
  for (const s of [-1, 1]) b.tube([[0.16, 0.15 * s, 0.1], [0.27, Math.min(half - 0.04, 0.2) * s, 0.115], [0.33, Math.min(half - 0.012, 0.24) * s, 0.066]], 0.0125, fine ? 6 : 4, { ends: 'open' });
}

// ---- the inlet and the post ---------------------------------------------------------------------------------------

/** Where a suction post's mouth is: the pour aims there, and what it pulls in flies there. */
export const POST_MOUTH = 0.92;
/** The clear tube of an inlet and the dome of a post, where the candy goes by: from and to (z), and how wide. */
const TUBE = { from: 0.075, to: 0.602, r: 0.075 } as const;
const DOME = { z: 0.295, r: 0.182, foot: 0.115, top: 0.475 } as const;

/** The candy as painted on a thing seen from afar: a colour a patch, a little dark. */
function mottled(b: MeshBuilder, seg: number, rows: number, at: (a: number, q: number) => readonly number[], seed: number): void {
  const rnd = seeded(seed);
  for (let i = 0; i < seg; i++) for (let k = 0; k < rows; k++) {
    b.mat('glass', JIMMIES[Math.floor(rnd() * JIMMIES.length)], 0.8).shade(0.8);
    b.quad([...at(i / seg, k / rows)], [...at((i + 1) / seg, k / rows)], [...at((i + 1) / seg, (k + 1) / rows)], [...at(i / seg, (k + 1) / rows)]);
  }
  b.shade(1);
}

/** A funnel of enamel with a rolled brass rim, cream inside: from the pipe at z0 to the mouth at z1, r wide. */
function funnel(b: MeshBuilder, z0: number, z1: number, neck: number, r: number, hex: string, fine: boolean): void {
  const seg = fine ? 40 : 14;
  const h = z1 - z0;
  // a horn's curve
  const line = (k: number): number[] => [neck + (r - neck) * k ** 1.7, z0 + h * k];
  const outer: number[][] = [];
  const inner: number[][] = [];
  const n = fine ? 7 : 4;
  for (let i = 0; i <= n; i++) outer.push(line(i / n));
  for (let i = n; i >= 0; i--) {
    const [x, z] = line(i / n);
    inner.push([Math.max(0.001, x - 0.008), z + 0.004]);
  }
  b.mat('enamel', hex).turn(outer, seg);
  b.mat('enamel', CREAM);
  // darker down the neck, where the light does not reach
  b.turn(inner.map(([x, z], i) => [x, z, 0, 1 - 0.72 * (i / n) ** 1.6]), seg);
  b.shade(0.1).mat('rubber', INK).turn([[neck, z0 + 0.008], [0, z0 + 0.009]], Math.min(seg, 14)).shade(1);
  // the rim rolled over a wire
  b.mat('brass', BRASS).turn([[r - 0.012, z1 + 0.003], [r - 0.003, z1 + 0.014], [r + 0.012, z1 + 0.011], [r + 0.016, z1 - 0.002], [r + 0.004, z1 - 0.01]].reverse(), seg);
  if (fine) b.mat('enamel', BUTTER).turn([[line(0.8)[0] + 0.0016, line(0.8)[1]], [line(0.845)[0] + 0.0016, line(0.845)[1]]], seg);
}

/** The collar the tally of drums swivels on (counters.ts), its middle at z. */
function collar(b: MeshBuilder, z: number, r: number, hex: string, fine: boolean): void {
  const seg = fine ? 20 : 10;
  b.mat('enamel', hex).turn([[r * 0.8, z - 0.056], [r, z - 0.05], [r, z + 0.05], [r * 0.8, z + 0.056]], seg);
  b.mat('brass', BRASS);
  for (const s of fine ? [-1, 1] : []) b.turn([[r * 0.98, z + s * 0.05 - 0.008], [r + 0.007, z + s * 0.05], [r * 0.98, z + s * 0.05 + 0.008]], seg);
}

/** A tube inlet: a brass foot bolted to the glaze, a clear tube in brass bands, an enamel funnel; the pour aims at 0.8 m, just inside. */
export function inletModel(fine = true): MeshBuilder {
  const b = new MeshBuilder();
  const seg = fine ? 26 : 12;
  b.mat('brass', BRASS).turn([[0.175, -0.05], [0.178, 0.014], [0.168, 0.026], [0.118, 0.034], [0.098, 0.05], [0.094, 0.082], [0.082, 0.088]], seg);
  if (fine) for (let k = 0; k < 6; k++) b.push().rotate(2, (k / 6) * TAU).translate(0.145, 0, 0.0305).rotate(1, 0.13).mat('chrome', CHROME).turn([[0.0135, 0], [0.0135, 0.008], [0.009, 0.013], [0, 0.014]], 6).pop();
  if (!fine) mottled(b, 9, 4, (a, q) => [Math.cos(a * TAU) * TUBE.r, Math.sin(a * TAU) * TUBE.r, TUBE.from + (TUBE.to - TUBE.from) * q], 3);
  b.mat('brass', BRASS);
  for (const z of fine ? [0.2, 0.31] : [0.25]) b.turn([[TUBE.r, z - 0.012], [TUBE.r + 0.0075, z - 0.008], [TUBE.r + 0.0075, z + 0.008], [TUBE.r, z + 0.012]], seg);
  collar(b, 0.42, 0.108, TEAL, fine);
  // two brass stays from the collar to the funnel
  b.mat('brass', BRASS).turn([[0.08, 0.56], [0.094, 0.57], [0.094, 0.6], [0.082, 0.612]], seg);
  funnel(b, 0.6, 0.875, 0.08, 0.345, TEAL, fine);
  return b.occlude(fine ? 0.014 : 0.024, { floor: 0 });
}

/** A suction post: a cherry skirt flat on the glaze over a dark intake, a dome where the candy whirls, a column of soda-fountain chrome and, being an inlet too, a funnel. */
export function postModel(fine = true): MeshBuilder {
  const b = new MeshBuilder();
  const seg = fine ? 44 : 14;
  // the intake: dark, all the way round, just above the glaze, behind chrome teeth
  b.mat('rubber', INK).shade(0.4).turn([[0.425, -0.04], [0.425, 0.02]], seg).shade(1);
  if (fine) for (let k = 0; k < 18; k++) b.push().rotate(2, (k / 18) * TAU).translate(0.432, 0, 0.004).mat('chrome', CHROME).box(0, 0, 0, 0.01, 0.022, 0.036).pop();
  b.mat('enamel', CHERRY).turn(fine ? [[0.448, 0.016], [0.452, 0.026], [0.44, 0.04], [0.36, 0.07], [0.255, 0.092], [0.206, 0.108]] : [[0.448, 0.018], [0.44, 0.04], [0.33, 0.077], [0.206, 0.108]], seg);
  if (fine) b.mat('enamel', CREAM).turn([[0.405, 0.0553], [0.385, 0.0628]], seg);
  // the dome's brass foot and its cap
  b.mat('chrome', CHROME).turn([[0.21, 0.096], [0.208, 0.118], [0.176, 0.132]], seg);
  // the floor under the candy
  b.mat('steel', TIN).shade(0.55).turn([[0.18, 0.126], [0.02, 0.121], [0, 0.121]], Math.min(seg, 20)).shade(1);
  if (!fine) {
    const rows = 5;
    mottled(b, 11, rows, (a, q) => {
      const h = -0.92 + 1.84 * q;
      const c = Math.sqrt(1 - h * h) * DOME.r;
      return [Math.cos(a * TAU) * c, Math.sin(a * TAU) * c, DOME.z + h * DOME.r];
    }, 9);
  }
  b.mat('chrome', CHROME).turn([[0.1, 0.442], [0.11, 0.456], [0.094, 0.482], [0.066, 0.494], [0.064, 0.51]], Math.min(seg, 20));
  collar(b, 0.56, 0.112, CHERRY, fine);
  b.mat('chrome', CHROME).turn(fine ? [[0.066, 0.6], [0.06, 0.625], [0.078, 0.636], [0.078, 0.65], [0.06, 0.662], [0.062, 0.7]] : [[0.066, 0.6], [0.062, 0.7]], Math.min(seg, 16));
  funnel(b, 0.69, 0.945, 0.064, 0.315, CHERRY, fine);
  return b.occlude(fine ? 0.014 : 0.024, { floor: 0 });
}

/** The candy going down an inlet's tube, of a topping (`safe`: in its colour-blind colours): a loose spiral, so that turning it about its axis lets it run down. */
export function streamModel(topping = 0, safe = false): MeshBuilder {
  const b = new MeshBuilder();
  const rnd = seeded(12);
  const h = TUBE.to - TUBE.from;
  const n = fills(topping, 54);
  const cols = bitColours(topping, safe);
  // a core that nothing shows through
  b.mat('plastic', '#FFFFFF', 0.3).shade(0.75).turn([[TUBE.r * 0.42, TUBE.from], [TUBE.r * 0.42, TUBE.to]], 8).shade(1);
  tint(b, 0, deepColours(topping, safe)[0]);
  for (let i = 0; i < n; i++) {
    const q = (i + 0.5) / n;
    const a = q * TAU * 3.2 + (i % 2) * Math.PI + (rnd() - 0.5) * 0.5;
    const r = TUBE.r * (0.56 + 0.24 * rnd());
    b.push().translate(Math.cos(a) * r, Math.sin(a) * r, TUBE.from + 0.03 + (h - 0.06) * q);
    against(b, topping, a, 0.75 + (rnd() - 0.5) * 0.5, 0.5, rnd);
    const variant = Math.floor(rnd() * cols.length);
    addBit(b, topping, cols[variant], 0.82, { variant });
    b.pop();
  }
  return b;
}

/** Which of the painted patches each corner of a far tube's or dome's candy belongs to (-1: the rest of the model), by its colour as it was made. */
export function candyCorners(geo: BufferGeometry): Int8Array {
  const col = geo.getAttribute('color').array;
  const out = new Int8Array(col.length / 4).fill(-1);
  const of = JIMMIES.map((h) => linearRgb(h));
  for (let i = 0; i < out.length; i++) {
    for (let k = 0; k < of.length; k++) if (Math.abs(col[i * 4] - of[k][0]) + Math.abs(col[i * 4 + 1] - of[k][1]) + Math.abs(col[i * 4 + 2] - of[k][2]) < 1e-4) out[i] = k;
  }
  return out;
}

/** Those patches in the colours of a topping, in the copy of the model whose corners begin at `start`: what goes down a tube is what was taken. */
export function dressCandy(col: BufferAttribute, start: number, corners: Int8Array, topping: number, safe: boolean): void {
  const of = bitColours(topping, safe);
  for (let i = 0; i < corners.length; i++) {
    if (corners[i] < 0) continue;
    const c = of[corners[i] % of.length];
    col.setXYZ(start + i, c[0], c[1], c[2]);
  }
}

/** The candy whirling in a post's dome, of a topping: a twister, wide at the top and narrow at the foot, some on the floor. */
export function whirlModel(topping = 0, safe = false): MeshBuilder {
  const b = new MeshBuilder();
  const rnd = seeded(41);
  const n = fills(topping, 64);
  const cols = bitColours(topping, safe);
  for (let i = 0; i < n; i++) {
    const q = (i + rnd()) / n;
    const h = -0.82 + 1.56 * q;
    const wall = Math.sqrt(1 - h * h) * DOME.r - 0.018;
    const a = q * TAU * 6.18 + rnd() * 0.6;
    const r = wall * (i % 4 === 0 ? 0.42 + 0.3 * rnd() : 0.8 + 0.18 * rnd());
    b.push().translate(Math.cos(a) * r, Math.sin(a) * r, DOME.z + h * DOME.r);
    against(b, topping, a, 0.24 + (rnd() - 0.5) * 0.4, 1.1, rnd);
    const variant = Math.floor(rnd() * cols.length);
    addBit(b, topping, cols[variant], 0.9, { whole: true, variant });
    b.pop();
  }
  // the draught pipe up the middle
  b.mat('chrome', CHROME).turn([[0.05, DOME.foot + 0.004], [0.022, DOME.foot + 0.05], [0.018, DOME.top]], 10);
  return b;
}

/** Their glass (clear: solid.ts), a gleam down one side and the other. */
export function tubeGlass(): MeshBuilder {
  const b = new MeshBuilder().mat('glass', '#E6F5F2').turn([[TUBE.r, TUBE.from], [TUBE.r, TUBE.to]], 22);
  b.shade(0);
  for (const a of [0.5, 0.5 + Math.PI]) b.turn([[TUBE.r + 0.0012, TUBE.from + 0.03], [TUBE.r + 0.0012, TUBE.to - 0.04]], 1, { from: a, to: a + 0.3 });
  return b.shade(1);
}
export function domeGlass(): MeshBuilder {
  const b = new MeshBuilder().mat('glass', '#E6F5F2');
  const line = (from: number, to: number, n: number, r: number): number[][] => Array.from({ length: n + 1 }, (_, i) => {
    const t = from + ((to - from) * i) / n;
    return [Math.cos(t) * r, DOME.z + Math.sin(t) * r];
  });
  b.turn(line(-1.12, 1.2, 10, DOME.r), 28);
  b.shade(0);
  for (const a of [0.55, 0.55 + Math.PI]) b.turn(line(0.1, 0.95, 5, DOME.r + 0.001), 3, { from: a, to: a + 0.42 });
  return b.shade(1);
}

// ---- the ants' box ------------------------------------------------------------------------------------------------

/** Half the box's width at its foot. */
const BOX = 0.2;

/** An ant colony: a kraft takeaway box, its lid not quite shut, a door cut in the foot of each side under a striped awning, a hill of crumbs at its corner (with bits in it of what lies on this plate), a cherry pennant on a pick. */
export function colonyModel(fine = true, plate: number = PLATE_DONUT): MeshBuilder {
  const b = new MeshBuilder();
  const candy = plate === PLATE_DONUT ? JIMMIES : crumbsOn(plate);
  const h = 0.29;
  // wider at the top, as such boxes are; dark inside where the lid gapes
  const sec = (z: number, w: number, r: number): { at: number[]; u: number[]; v: number[]; line: ReturnType<typeof rect> } => ({ at: [0, 0, z], u: [1, 0, 0], v: [0, 1, 0], line: rect(w * 2, w * 2, r, 1) });
  b.mat('paper', KRAFT).loft([sec(0.004, BOX, 0.012), sec(h * 0.5, BOX + 0.012, 0.013), sec(h, BOX + 0.024, 0.014)]);
  b.mat('paper', KRAFT_IN).shade(0.4).cap(rect(BOX * 2 + 0.046, BOX * 2 + 0.046, 0.012, 1), 0, h - 0.004, 1).shade(1);
  // the lid: hinged at the back, a hand's breadth open at the front, its rim turned down
  b.push().translate(-BOX - 0.026, 0, h + 0.004).rotate(1, -0.085);
  b.push().translate(BOX + 0.026, 0, 0);
  const lid = rect(BOX * 2 + 0.07, BOX * 2 + 0.07, 0.016, fine ? 2 : 1);
  b.mat('paper', KRAFT).plate(lid, [[0.004, -0.032], [0, 0.022], [-0.006, 0.03]], { open: 'back' });
  if (fine) {
    // what the takeaway prints on its lids: a ring in cherry, and the fold that holds the lid shut
    b.mat('paper', '#B3402F', 0.12);
    b.turn([[0.118, 0.0312], [0.092, 0.0312]], 26);
    b.turn([[0.05, 0.0312], [0.034, 0.0312]], 18);
    const rnd = seeded(3);
    for (let k = 0; k < 9; k++) b.push().rotate(2, (k / 9) * TAU + rnd() * 0.4).translate(0.071, 0, 0.0312).rotate(2, rnd() * 3).quad([-0.012, -0.0035, 0], [0.012, -0.0035, 0], [0.012, 0.0035, 0], [-0.012, 0.0035, 0]).pop();
    b.mat('paper', KRAFT_IN).box(0, BOX - 0.012, 0.03, BOX * 1.5, 0.003, 0.003).box(0, -BOX + 0.012, 0.03, BOX * 1.5, 0.003, 0.003);
  }
  b.pop();
  // the tongue of the lid, sticking out in front
  b.mat('paper', KRAFT).push().translate(BOX * 2 + 0.066, 0, -0.012).rotate(1, 1.1).slab(shape([[-0.004, -0.09], [0.05, -0.07, 0.02], [0.05, 0.07, 0.02], [-0.004, 0.09]], 2), -0.002, 0.002, 0.0008).pop();
  b.pop();
  // a door at the foot of each side, cut out and folded up into an awning
  for (let k = 0; k < 4; k++) {
    b.push().rotate(2, (k * Math.PI) / 2).translate(BOX + 0.0035, 0, 0.004).rotate(1, 0.042).face();
    const arch = shape([[-0.062, 0], [0.062, 0], [0.062, 0.08, 0.055], [-0.062, 0.08, 0.055]], fine ? 4 : 2);
    b.mat('paper', '#241712', 0.05).shade(0.5).cap(arch, 0, 0.0012, 1).shade(1);
    if (fine) b.mat('paper', KRAFT_IN).plate(arch, [[0, 0.0015], [0.004, 0.003], [0.008, 0.0012]], { open: 'both' });
    const n = 7;
    for (let i = 0; i < n; i++) {
      const y0 = -0.082 + (i * 0.164) / n;
      const y1 = y0 + 0.164 / n;
      b.mat('cloth', i % 2 === 0 ? CHERRY : LINEN, 0.12);
      b.sheet(1, fine ? 3 : 1, (a, q) => {
        const y = y0 + (y1 - y0) * a;
        const down = Math.max(0, 0.3 - q) / 0.3;
        return [y, 0.128 - 0.04 * (1 - q) ** 1.4 - 0.014 * down * (fine ? Math.sin(a * Math.PI) : 0.6), 0.003 + 0.062 * Math.min(1, (1 - q) * 1.35) ** 0.9];
      }, { size: [0.03, 0.07], both: true });
    }
    b.pop();
  }
  // crumbs, swept into a hill at one corner by whoever sweeps in there
  const rnd = seeded(77);
  const [hx, hy] = [BOX + 0.035, BOX + 0.035];
  const lump = (a: number, r: number): number => 0.052 * (1 - r) * (0.8 + 0.2 * Math.sin(a * 3 + 1)) + 0.006 * Math.sin(a * 5 + r * 7) * r * (1 - r) * 4;
  b.mat('paper', '#C68E4E', 0.1).sheet([0.03, 0.4, 0.75, 1], fine ? 11 : 6, (r, q) => {
    const a = q * TAU;
    const out = 0.088 * r * (1 + 0.16 * Math.sin(a * 2 + 0.6) + 0.07 * Math.sin(a * 5));
    return [hx + Math.cos(a) * out, hy + Math.sin(a) * out, lump(a, r)];
  }, { size: [0.1, 0.3] });
  for (let i = 0; i < (fine ? 44 : 8); i++) {
    const a = rnd() * TAU;
    const r = rnd() ** 0.6 * 1.3;
    b.mat(i % 3 === 0 ? 'plastic' : 'paper', i % 3 === 0 ? candy[Math.floor(rnd() * candy.length)] : ['#EBC38A', '#D49A58', '#F2DFC2'][i % 5 % 3], 0.3);
    b.push().translate(hx + Math.cos(a) * r * 0.088, hy + Math.sin(a) * r * 0.088, Math.max(0.003, lump(a, Math.min(1, r)) + 0.003)).rotate(2, rnd() * TAU).rotate(1, rnd() - 0.5);
    const big = 0.0075 + rnd() * 0.009;
    b.scale(big, big * 0.85, big * 0.75).turn([[0, -1], [1, 0], [0, 1]], 4).pop();
  }
  // the pick with its pennant, through the lid's far corner
  b.mat('wood', PICK).tube([[-0.13, 0.13, h - 0.03], [-0.135, 0.135, h + 0.36]], 0.0065, fine ? 7 : 4, { ends: 'round' });
  b.mat('cloth', CHERRY, 0.15);
  pennant(b, -0.135, 0.135, h + 0.24, h + 0.355, -0.18, fine ? 6 : 2, 0.012);
  return b.occlude(fine ? 0.013 : 0.022, { floor: 0 });
}

/** A three-cornered pennant from a pick at (x, y), `len` along y (or along x when `alongX`), rippling. */
function pennant(b: MeshBuilder, x: number, y: number, z0: number, z1: number, len: number, n: number, wave: number, alongX = false): void {
  const zm = (z0 + z1) / 2;
  const hh = (z1 - z0) / 2;
  b.sheet(n, 2, (a, q) => {
    const k = 1 - a * 0.985;
    const off = wave * Math.sin(a * 5.2) * a ** 0.7;
    const z = zm + (q - 0.5) * 2 * hh * k - Math.abs(len) * 0.04 * a * a;
    return alongX ? [x + len * a, y + off, z] : [x + off, y + len * a, z];
  }, { size: [Math.abs(len), z1 - z0], both: true });
}

// ---- the flies' flag, the zipline's tower -------------------------------------------------------------------------

/** The flag's pennant flies this high, metres (the swarm hovers about it when it has nothing to do). */
export const FLAG_TOP = 1.75;

/** The flies' flag: a tall cocktail pick standing in a sugar cube, a cherry on it, an aqua pennant with a fly sewn on. */
export function flagModel(): MeshBuilder {
  const b = new MeshBuilder();
  const cube = 0.24;
  // pressed sugar: its corners rubbed round
  b.mat('hammered', '#FFFDF6', 0.35).push().rotate(2, 0.2).block(0, 0, cube / 2, cube, cube, cube, 0.022, { seg: 2, no: '-z' }).pop();
  const rnd = seeded(8);
  for (let i = 0; i < 12; i++) b.push().translate((rnd() - 0.5) * 0.42, (rnd() - 0.5) * 0.42, 0.005).rotate(2, rnd() * 3).box(0, 0, 0, 0.018, 0.014, 0.012).pop();
  b.mat('wood', PICK).tube([[0, 0, cube - 0.03], [0, 0, FLAG_TOP + 0.1]], 0.0165, 9, { ends: 'open' });
  b.mat('enamel', CHERRY).push().translate(0, 0, FLAG_TOP + 0.13).turn([[0, -0.046], [0.026, -0.04], [0.045, -0.012], [0.046, 0.012], [0.03, 0.035], [0.01, 0.04], [0, 0.034]], 14).pop();
  b.mat('wood', '#6E8F3C').tube(curve([[0, 0, FLAG_TOP + 0.165], [0.014, 0, FLAG_TOP + 0.2], [0.045, 0, FLAG_TOP + 0.225]], 3), 0.0045, 5);
  // two brass rings hold the pennant
  b.mat('brass', BRASS);
  const z0 = FLAG_TOP - 0.42;
  const z1 = FLAG_TOP + 0.06;
  for (const z of [z0 + 0.03, z1 - 0.03]) b.push().translate(0, 0, z).turn([[0.017, -0.012], [0.024, 0], [0.017, 0.012]], 10).pop();
  const len = 0.62;
  b.mat('cloth', MINT, 0.15);
  pennant(b, 0.012, 0, z0, z1, len, 10, 0.03, true);
  // the hem, and the fly: a cherry disc with a fly of four strokes, on both faces, following the ripple
  const zm = (z0 + z1) / 2;
  const hh = (z1 - z0) / 2;
  const on = (a: number, z: number, out: number): number[] => [0.012 + len * a, 0.03 * Math.sin(a * 5.2) * a ** 0.7 + out, zm + z - len * 0.04 * a * a];
  for (const s of [-1, 1]) {
    const patch = (cx: number, cz: number, rx: number, rz: number, tilt: number, hex: string, out: number): void => {
      b.mat('cloth', hex, 0.12).sheet(rx > 0.1 ? [0.02, 0.4, 0.75, 1] : [0.02, 1], rx > 0.1 ? 28 : 14, (r, q) => {
        const t = q * TAU * s;
        const x = Math.cos(t) * rx * r;
        const z = Math.sin(t) * rz * r;
        const c = Math.cos(tilt);
        const d = Math.sin(tilt);
        return on(cx + (x * c - z * d) / len, cz + x * d + z * c, out * -s);
      }, { size: [0.1, 0.1] });
    };
    patch(0.25, 0, 0.125, 0.125, 0, CHERRY, 0.004);
    patch(0.25, -0.02, 0.022, 0.055, 0, INK, 0.0115);
    patch(0.25, 0.052, 0.026, 0.024, 0, INK, 0.0115);
    patch(0.25 + 0.075, 0.0, 0.026, 0.062, 0.75, LINEN, 0.0085);
    patch(0.25 - 0.075, 0.0, 0.026, 0.062, -0.75, LINEN, 0.0085);
    b.mat('cloth', LINEN, 0.12);
    for (const e of [-1, 1]) b.sheet(10, 1, (a, q) => on(a * 0.93, e * hh * (1 - a * 0.93 * 0.985) * (0.93 - 0.1 * (s * e > 0 ? 1 - q : q)), 0.003 * -s), { size: [len, 0.02] });
  }
  return b.occlude(0.02, { floor: 0 });
}

/** A zipline tower: a striped mast up the normal on a weighted foot, braced, a cherry wheel at the top that the cable runs over. `top`: the cable's height. */
export function towerModel(top: number): MeshBuilder {
  const b = new MeshBuilder();
  b.mat('rubber', RUBBER).turn([[0.46, -0.05], [0.47, 0.05], [0.44, 0.085], [0.3, 0.1]], 22);
  b.mat('enamel', CHERRY).turn([[0.36, 0.09], [0.35, 0.115], [0.16, 0.15], [0.12, 0.2]], 20);
  for (let k = 0; k < 6; k++) b.push().rotate(2, (k / 6) * TAU).translate(0.29, 0, 0.122).mat('chrome', CHROME).turn([[0.026, 0], [0.026, 0.014], [0, 0.02]], 6).pop();
  // a mast like a candy stick
  const seg = 14;
  for (let i = 0; i < 9; i++) {
    const z = 0.16 + ((top - 0.05) * i) / 9;
    b.mat('enamel', i % 2 === 0 ? CREAM : TEAL).turn([[0.082, z], [0.082, z + (top - 0.05) / 9]], seg);
  }
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU;
    b.mat('steel', TIN).tube([[Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.09], [Math.cos(a) * 0.07, Math.sin(a) * 0.07, 1.6]], 0.02, 7, { ends: 'open' });
  }
  b.mat('chrome', CHROME).turn([[0.083, 1.55], [0.11, 1.57], [0.11, 1.63], [0.083, 1.65]], seg);
  // the wheel, in a chrome fork, and a lamp on top
  b.mat('chrome', CHROME).turn([[0.1, top - 0.21], [0.13, top - 0.19], [0.13, top - 0.15], [0.1, top - 0.13]], seg);
  b.mat('enamel', CHERRY).turn([[0.17, top - 0.11], [0.24, top - 0.1], [0.245, top - 0.07], [0.19, top - 0.035], [0.19, top + 0.035], [0.245, top + 0.07], [0.24, top + 0.1], [0.17, top + 0.11]], 24);
  b.mat('enamel', CREAM).turn([[0.17, top + 0.112], [0.1, top + 0.125], [0.09, top + 0.17]], 20);
  b.mat('chrome', CHROME).turn([[0.092, top + 0.17], [0.1, top + 0.2], [0.075, top + 0.25]], seg);
  b.mat('glass', BUTTER, 2.6).turn([[0.075, top + 0.25], [0.085, top + 0.3], [0.06, top + 0.365], [0, top + 0.385]], seg);
  return b.occlude(0.03, { floor: 0 });
}

// ---- an ant -------------------------------------------------------------------------------------------------------

/** An ant's size, against the figures below: some six centimetres without its feelers. */
const ANT = 0.76;

/**
 * An ant, walking along x at the origin: a head with two feelers, a waist, a round back end, six bent legs. `fine`: seen
 * from two steps away; otherwise from four and more. With it what moves on it, per corner: how far on in its step a leg is
 * and how much of the leg's swing the corner has (0 on the body). What it carries is a model of its own (`antPiece`).
 */
export function antModel(fine: boolean): { b: MeshBuilder; move: Float32Array } {
  const b = new MeshBuilder().push().scale(ANT, ANT, ANT);
  const move: number[] = [];
  const mark = (step: number, swing: (y: number) => number): void => {
    for (let i = move.length / 2; i < b.pos.length / 3; i++) move.push(step, swing(Math.abs(b.pos[i * 3 + 1]) / ANT));
  };
  const seg = fine ? 7 : 4;
  const rings = fine ? 4 : 2;
  const z = 0.0155;
  b.mat('plastic', '#54301F', 0.75);
  b.push().translate(-0.0215, 0, z + 0.003).rotate(1, 0.16).ball(0, 0, 0, 0.0175, seg, rings, 0.0132, 0.0125).pop();
  b.ball(0.0035, 0, z, 0.0115, seg, rings, 0.0072, 0.0072);
  b.push().translate(0.0225, 0, z + 0.0035).rotate(1, 0.22).ball(0, 0, 0, 0.0098, seg, rings, 0.0098, 0.0084).pop();
  mark(0, () => 0);
  b.mat('plastic', '#3A2018', 0.5);
  const leg = (path: Row[], r: number): void => {
    if (fine) return void b.tube(path, r, 3, { ends: 'open' });
    // a flat strip that is seen from above
    for (let i = 0; i + 1 < path.length; i++) {
      const [p, q] = [path[i], path[i + 1]];
      const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
      const l = Math.hypot(dx, dy);
      const [nx, ny] = [(-dy / l) * r * 1.4, (dx / l) * r * 1.4];
      b.quad([p[0] - nx, p[1] - ny, p[2]], [q[0] - nx, q[1] - ny, q[2]], [q[0] + nx, q[1] + ny, q[2]], [p[0] + nx, p[1] + ny, p[2]]);
    }
  };
  const legs = [[0.0085, 0.0235, 0.0235], [0.003, 0.0035, 0.0285], [-0.0025, -0.0205, 0.0255]];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const [x0, x1, y1] = legs[i];
      const knee = [x0 + (x1 - x0) * 0.45, 0.0155 * s, z + 0.0095];
      const foot = [x1, y1 * s, 0.0005];
      leg(fine ? [[x0, 0.005 * s, z], knee, foot] : [[x0, 0.005 * s, z + 0.003], foot], 0.0017);
      // legs go in threes: the front and hind one of a side with the middle one of the other
      mark((i + (s > 0 ? 0 : 1)) % 2 === 0 ? 0.25 : 0.75, (y) => Math.min(1, Math.max(0, (y - 0.006) / 0.02)));
    }
    if (fine) leg([[0.0285, 0.0035 * s, z + 0.007], [0.037, 0.0095 * s, z + 0.0125], [0.0435, 0.0125 * s, z + 0.007]], 0.0011);
    mark(0, () => 0);
  }
  return { b: b.pop(), move: new Float32Array(move) };
}

/**
 * An ant from across the glaze, where it is a few pixels long: a body of eight faces, and from corner `piece` on what it
 * carries, white: a ball of as many, one metre in radius, which is drawn out to the size of its zone's pieces and put in
 * place there (ants.ts).
 */
export function antFar(): { b: MeshBuilder; piece: number } {
  const b = new MeshBuilder().push().scale(ANT, ANT, ANT).mat('plastic', '#472719', 0.6);
  b.ball(-0.004, 0, 0.0175, 0.036, 4, 2, 0.0135, 0.0135).pop();
  const piece = b.pos.length / 3;
  return { b: b.mat('plastic', '#FFFFFF', 0.6).ball(0, 0, 0, 1, 4, 2), piece };
}

/** How large a piece is that an ant carries, against the same piece on the glaze. */
const HELD = 0.85;

/** What of a piece of this topping an ant shows: half its length, its thickness and its height as it is held (metres), how it is tipped (radians), and where its middle is. */
export function antHolds(topping: number): { half: [number, number, number]; tip: number; at: [number, number, number]; upright: boolean } {
  const { shape, length } = kindOf(topping);
  const [x, y, z] = bitSize(topping).map((c) => (c / 2) * HELD);
  // a rod is held up over the head, as leafcutters do, so that the ant is seen behind it; a flat piece like a sail
  if (shape === 'jimmy' || shape === 'curl' || shape === 'drop' || shape === 'crescent') return { half: [x, y, z], tip: 0.5, at: [0.026, 0, 0.043], upright: false };
  if (shape === 'quin' || shape === 'star' || shape === 'leaf' || shape === 'ring' || shape === 'scale' || shape === 'slice') return { half: [x, z, y], tip: 0.12, at: [0.014, 0, 0.019 + y], upright: true };
  return { half: [x, y, z], tip: 0, at: [0.35 * Math.min(0.03, length / 2), 0, 0.021 + z], upright: false };
}

/** What an ant carries: a piece of this topping, white (it takes its colour from where it was picked up), or of the colour `c` (linear); `variant`: of a kind that has a model a colour. */
export function antPiece(topping: number, fine: boolean, variant = 0, c: readonly number[] = [1, 1, 1]): MeshBuilder {
  const { tip, at, upright } = antHolds(topping);
  const b = new MeshBuilder().push().translate(at[0], at[1], at[2]).rotate(1, -tip);
  if (upright) b.rotate(0, Math.PI / 2);
  addBit(b, topping, c, HELD, { whole: true, far: !fine, variant });
  return b.pop();
}

// ---- a trained fly ------------------------------------------------------------------------------------------------

/** How long a fly is, nose to tail, metres: about a sprinkle. */
export const FLY_LONG = 0.11;

/**
 * A trained fly in its cap, about its middle: x the way it flies, y to its left, z up. The wings come last and carry
 * how much they show, as less than nothing, where the rest carries its gloss (swarm.ts).
 */
export function flyModel(): MeshBuilder {
  const b = new MeshBuilder();
  // a banded back end, the chest, the head between two red eyes
  b.color('#8C7B5A', 0.5).ball(-0.03, 0, -0.003, 0.0265, 7, 4, 0.0168, 0.0158);
  b.color('#3D3C40', 0.6);
  for (const [x, r] of [[-0.041, 0.0163], [-0.027, 0.0174]] as const) b.push().translate(x, 0, -0.003).rotate(1, Math.PI / 2).turn([[r, -0.0036], [r, 0.0036]], 7).pop();
  b.color('#4A494F', 0.55).ball(0.003, 0, 0.002, 0.0195, 7, 4, 0.0168, 0.0168);
  b.color('#3D3C40', 0.5).ball(0.0275, 0, 0.001, 0.0105, 6, 3, 0.0115, 0.0115);
  for (const s of [-1, 1]) b.color('#B02418', 0.9).ball(0.0305, 0.0088 * s, 0.002, 0.0085, 6, 3, 0.0068, 0.009);
  // the cap: a red crown, its peak over the eyes, a white button
  b.push().translate(0.0255, 0, 0.0088).rotate(1, -0.12);
  b.color('#D2202B', 0.4).turn([[0.0135, -0.002], [0.0128, 0.0045], [0.008, 0.0098], [0, 0.011]], 7);
  b.color('#A8141F', 0.4).sheet(3, 1, (a, q) => {
    const t = (a - 0.5) * 2.1;
    const r = 0.0126 + 0.0125 * q * Math.cos(t * 0.9);
    return [Math.cos(t) * r, Math.sin(t) * (0.0126 + 0.001 * q), 0.0002 - 0.0022 * q];
  }, { both: true });
  b.color('#FBF6EA', 0.4).ball(0, 0, 0.0112, 0.0027, 4, 2).pop();
  // legs, hanging
  b.color('#26252A', 0.3);
  for (const s of [-1, 1]) for (const x of [0.012, -0.006]) b.tube([[x, 0.009 * s, -0.009], [x - 0.004, 0.016 * s, -0.024]], 0.0013, 3, { ends: 'open' });
  // the wings, a blur of their sweep: clearer at the root than at the edge
  for (const s of [-1, 1]) {
    const at = (a: number, q: number): number[] => {
      const t = 1.75 + 1.25 * a;
      const r = 0.004 + 0.052 * q * (0.72 + 0.28 * Math.sin(a * Math.PI));
      return [0.004 + Math.cos(t) * r, (0.008 + Math.sin(t) * r) * s, 0.0165 + 0.012 * q];
    };
    b.sheet(5, [0, 0.55, 1], at, { paint: (_a, q) => void b.color('#E9E6DE', q > 0.9 ? -0.12 : q > 0.3 ? -0.42 : -0.6) });
  }
  return b;
}
