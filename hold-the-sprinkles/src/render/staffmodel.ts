// The staff member at the Glazier's wheel (docs/SPEC.md, "In the hand": "a plain staff figure (apron, paper hat)"),
// made in code like everything else, and round like a good toy: a big head with a face of a few strokes, hair under a
// folded paper hat, a butter-yellow shirt, a white apron tied cross-back (the default camera sees the driver from
// behind, D284), and two hands that hold the wheel.
//
// The figure and the wheel are one mesh in the machine's frame (vehicles.ts: x forward, y left, z up, the origin on
// the glaze under the seat). It is bent in the vertex shader, by where each corner lies (solid.ts, `uPose`): the
// shoulders turn over the hips, the wheel turns with the hands on it and the arms follow, the head looks where the
// machine is going. So it moves softly, and is still one draw.
//
// It is built from the inside out and drawn from the outside in (build.ts `join`): where the figure gives way round
// the point the Fan Remote is aimed at (vehicles.ts, STAFF_SEE), what is drawn first and nearer hides what lies
// behind it, so seen from behind there is one layer of it over the glaze, not three.

import { MeshBuilder, circle, curve, shape } from './build.ts';
import { FLAT } from './glaziermodel.ts';

const SHIRT = '#F6BE3C';
const TROUSERS = '#4A2F27';
const APRON = '#FBF8F0';
const CHERRY = '#D7263D';
const HAIR = '#6B3B22';
const SKIN = '#D8976C';
const BLUSH = '#E0805F';
const LIPS = '#8E3B34';
const EYE = '#241A18';
const SOLE = '#F3ECDD';
const IVORY = '#F4E6C8';
const CHROME = '#A9B6C6';

/** Where the figure bends: over the hips, at the neck, and round the steering wheel's middle, whose axis leans back by `lean`. */
export const STAFF_AT = { hipX: -0.2, hipZ: 0.78, neckZ: 1.375, wheelX: 0.31, wheelZ: 1.04, lean: 0.56, rim: 0.165 } as const;

/** The skin of the figure takes the light as skin does (glsl.ts skinLight): a gloss below zero. */
const SKIN_GLOSS = -0.3;

/** Half the shirt's depth and width at height z, and where its middle stands (x). */
const TORSO: readonly (readonly [number, number, number, number])[] = [
  [0.7, 0.135, 0.175, -0.2],
  [0.82, 0.138, 0.178, -0.2],
  [0.95, 0.126, 0.165, -0.2],
  [1.08, 0.13, 0.182, -0.205],
  [1.19, 0.128, 0.198, -0.21],
  [1.265, 0.112, 0.19, -0.213],
  [1.318, 0.084, 0.142, -0.212],
  [1.35, 0.058, 0.078, -0.208],
];

/** A point on the shirt at height z and `a` round it (0 the front, positive to the left), `out` metres off it, and the way out there. */
function onShirt(a: number, z: number, out: number): { p: number[]; n: number[] } {
  let i = 0;
  while (i < TORSO.length - 2 && z > TORSO[i + 1][0]) i++;
  const [p, q] = [TORSO[i], TORSO[i + 1]];
  const f = Math.max(0, Math.min(1, (z - p[0]) / (q[0] - p[0])));
  const rx = p[1] + (q[1] - p[1]) * f;
  const ry = p[2] + (q[2] - p[2]) * f;
  const x = p[3] + (q[3] - p[3]) * f;
  const c = Math.cos(a);
  const d = Math.sin(a);
  // how fast it narrows toward the neck tips the way out upward
  const up = -((q[2] - p[2]) / (q[0] - p[0])) * 0.8;
  const n = [c / rx, d / ry, 0];
  const l = Math.hypot(n[0], n[1]);
  n[0] /= l;
  n[1] /= l;
  n[2] = Math.max(0, up);
  const k = Math.hypot(1, n[2]);
  for (let j = 0; j < 3; j++) n[j] /= k;
  return { p: [x + rx * c + n[0] * out, ry * d + n[1] * out, z + n[2] * out], n };
}

/** A flat band of cloth `w` wide along a line on the shirt: `at` gives how far round and how high, for t from 0 to 1. */
function band(b: MeshBuilder, w: number, steps: number, out: number, at: (t: number) => readonly [number, number], closed = false): void {
  const rows = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const e = 0.01;
    const { p, n } = onShirt(...at(t), out);
    const a = onShirt(...at(closed ? t - e : Math.max(0, t - e)), out).p;
    const c = onShirt(...at(closed ? t + e : Math.min(1, t + e)), out).p;
    const g = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const v = [n[1] * g[2] - n[2] * g[1], n[2] * g[0] - n[0] * g[2], n[0] * g[1] - n[1] * g[0]];
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    rows.push({ at: p, u: n, v: [v[0] / l, v[1] / l, v[2] / l], line: FLAT(0.005, w / 2) });
  }
  b.loft(rows, { open: true });
}

/**
 * The steering wheel: an ivory rim on three chrome spokes, a cherry button in the middle. Standing at the origin, its
 * axis along z. By itself it is seen from the seat, large and in the middle: rounder than in the driver's hands (`near`).
 */
export function wheelModel(b = new MeshBuilder(), near = true): MeshBuilder {
  const r = STAFF_AT.rim;
  for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI]) {
    b.push().rotate(2, a).mat('chrome', CHROME).tube([[0.02, 0, 0], [r * 0.6, 0, -0.006], [r - 0.004, 0, 0]], 0.0075, near ? 8 : 5, { ends: 'open' }).pop();
  }
  b.mat('chrome', CHROME).turn([[0.034, -0.022], [0.04, -0.004], [0.026, 0.015]], near ? 28 : 11);
  b.mat('plastic', CHERRY, 0.8).turn(near ? [[0.026, 0.012], [0.024, 0.0175], [0.0175, 0.0218], [0.009, 0.0243], [0, 0.025]] : [[0.026, 0.012], [0.02, 0.021], [0, 0.025]], near ? 24 : 9);
  const ring: number[][] = [];
  const n = near ? 56 : 22;
  for (let k = 0; k <= n; k++) ring.push([Math.cos((k / n) * Math.PI * 2) * r, Math.sin((k / n) * Math.PI * 2) * r, 0]);
  b.mat('plastic', IVORY, 0.75).tube(ring, 0.0135, near ? 10 : 6, { closed: true });
  return b;
}

/** Put what is drawn next into the steering wheel's frame. */
function atWheel(b: MeshBuilder): MeshBuilder {
  return b.push().translate(STAFF_AT.wheelX, 0, STAFF_AT.wheelZ).rotate(1, -STAFF_AT.lean);
}

/** Trousers, shoes, the shirt, and the apron over them. */
function clothes(b: MeshBuilder): void {
  for (const s of [-1, 1]) {
    // trousers with a turned-up hem, and a cherry canvas shoe on a white sole
    b.mat('cloth', TROUSERS).tube(curve([[-0.23, 0.078 * s, 0.79], [-0.02, 0.1 * s, 0.805], [0.15, 0.108 * s, 0.81], [0.235, 0.11 * s, 0.765], [0.262, 0.112 * s, 0.7], [0.272, 0.114 * s, 0.632]], 2), 0.078, 9, { size: (t) => 1.02 - 0.3 * t, ends: 'open' });
    b.push().translate(0.271, 0.114 * s, 0.628).turn([[0.052, -0.02], [0.066, -0.012], [0.066, 0.012], [0.054, 0.018]], 9).pop();
    b.mat('rubber', SOLE, 0.4).push().translate(0.325, 0.116 * s, 0.57);
    const last = shape([[-0.075, -0.034, 0.03], [0.02, -0.04, 0.05], [0.1, -0.03, 0.05], [0.1, 0.03, 0.05], [0.02, 0.04, 0.05], [-0.075, 0.034, 0.03]], 1);
    b.plate(last, [[0, 0], [0, 0.02], [-0.006, 0.022]], { open: 'both' });
    b.mat('cloth', CHERRY, 0.25);
    b.plate(last, [[-0.004, 0.021], [-0.005, 0.038], [-0.018, 0.06], [-0.029, 0.068]], { open: 'back' });
    b.pop();
  }
  // the shirt
  b.mat('cloth', SHIRT, 0.18).loft(TORSO.map(([z, rx, ry, x]) => ({ at: [x, 0, z], u: [1, 0, 0], v: [0, 1, 0], line: circle(rx, 14, ry) })));
  // the apron's bib, over the chest, a cherry pocket with a pencil on it
  b.mat('cloth', APRON, 0.12);
  b.sheet(6, 4, (a, q) => onShirt(((a - 0.5) * 2) * (0.98 - 0.32 * q), 0.9 + 0.31 * q, 0.012).p, { size: [0.3, 0.32] });
  b.mat('cloth', CHERRY, 0.15);
  b.sheet(3, 1, (a, q) => onShirt((a - 0.5) * 0.86, 1.0 + 0.105 * q, 0.017).p, { size: [0.13, 0.1] });
  b.mat('cloth', APRON, 0.12);
  // its skirt: over the lap, a little sunk between the legs, and down over the knees
  const fall = curve([[-0.085, 0.94], [-0.03, 0.905], [0.07, 0.893], [0.19, 0.893], [0.288, 0.842], [0.318, 0.75], [0.326, 0.715]], 2);
  b.sheet(8, fall.length - 1, (a, q) => {
    const at = q * (fall.length - 1);
    const i = Math.min(fall.length - 2, Math.floor(at));
    const f = at - i;
    const y = (a - 0.5) * 2;
    const lap = Math.min(1, q * 2.4);
    const sag = Math.cos(y * Math.PI * 1.15) * 0.5 + 0.5;
    const fold = Math.sin(a * 23) * 0.006 * Math.max(0, q - 0.55) * 2.2;
    const x = fall[i][0] + (fall[i + 1][0] - fall[i][0]) * f;
    const z = fall[i][1] + (fall[i + 1][1] - fall[i][1]) * f;
    // over the side of the legs it drops away
    const side = Math.max(0, Math.abs(y) - 0.72);
    return [x + fold - sag * 0.035 * Math.max(0, q - 0.6), -y * (0.145 + 0.045 * lap), z - sag * 0.026 * lap * (1 - Math.max(0, q - 0.6) * 1.6) - side * side * 0.9 * lap];
  }, { size: [0.36, 0.46], upright: true });
  // its band round the waist, and the straps: up the front, over the shoulders, crossed on the back
  band(b, 0.048, 14, 0.012, (t) => [t * Math.PI * 2, 0.965 - 0.02 * Math.cos(t * Math.PI * 2)], true);
  for (const s of [-1, 1]) {
    const line = curve([[0.56, 1.19], [0.84, 1.262], [1.28, 1.322], [1.85, 1.322], [2.42, 1.265], [2.86, 1.18], [3.3, 1.075], [3.62, 0.985]], 3);
    band(b, 0.046, 15, s > 0 ? 0.0085 : 0.013, (t) => {
      const at = t * (line.length - 1);
      const i = Math.min(line.length - 2, Math.floor(at));
      const f = at - i;
      return [s * (line[i][0] + (line[i + 1][0] - line[i][0]) * f), line[i][1] + (line[i + 1][1] - line[i][1]) * f];
    });
  }
  // ... tied at the back of the waist in a bow: two ends that hang, two loops, a knot
  b.push().translate(-0.343, 0, 0.985);
  for (const s of [-1, 1]) {
    b.loft(curve([[0.002, 0.01 * s, 0], [-0.016, 0.03 * s, -0.035], [-0.012, 0.045 * s, -0.09], [-0.016, 0.062 * s, -0.13]], 1).map((p, i) => ({ at: p, u: [-1, 0, 0], v: [0, 0.85, 0.5 * s], line: FLAT(0.003, 0.015 + i * 0.0015) })), { open: true });
    b.push().translate(-0.014, 0.062 * s, 0.024).rotate(0, 0.4 * s).ball(0, 0, 0, 0.022, 8, 6, 0.056, 0.036).pop();
    // the hollow of the loop
    b.mat('cloth', '#D9D3C6', 0.1).push().translate(-0.03, 0.074 * s, 0.028).rotate(0, 0.4 * s).ball(0, 0, 0, 0.009, 7, 4, 0.03, 0.017).pop().mat('cloth', APRON, 0.12);
  }
  b.ball(-0.02, 0, 0.003, 0.02, 7, 5, 0.019, 0.022).pop();
}

/** A hand on the rim: the palm behind it, four fingers curled over it, the thumb along it. In the wheel's frame, `s` 1 the left. */
function hand(b: MeshBuilder, s: number): void {
  const r = STAFF_AT.rim;
  // a little below the middle: where the wheel is easiest held
  const at = 0.18;
  b.push().rotate(2, s * (Math.PI / 2 + at)).translate(r, 0, 0);
  // here x is out from the wheel's middle, y along the rim (away from the driver for the left hand), z toward the driver's chest
  b.mat('plain', SKIN, SKIN_GLOSS);
  b.push().translate(0.012, 0, -0.002).rotate(1, 0.5).ball(0, 0, 0, 0.031, 9, 6, 0.042, 0.03).pop();
  for (let i = 0; i < 4; i++) {
    const y = (i - 1.5) * 0.0195;
    const k = i === 0 || i === 3 ? 0.92 : 1;
    b.tube(curve([[0.024 * k, y, -0.012], [0.026 * k, y, 0.016 * k], [0.004, y, 0.029 * k], [-0.019 * k, y * 0.96, 0.02], [-0.022, y * 0.94, 0.003]], 1), 0.0104, 5, { size: (t) => 1 - 0.18 * t, ends: 'round' });
  }
  // the thumb, on the driver's side of the rim
  b.tube(curve([[0.02, -0.034 * s, -0.004], [0.004, -0.045 * s, 0.014], [-0.017, -0.036 * s, 0.019]], 1), 0.0117, 5, { ends: 'round', size: (t) => 1 - 0.15 * t });
  b.pop();
}

/** Arms in rolled sleeves, and the hands on the wheel. */
function arms(b: MeshBuilder): void {
  for (const s of [-1, 1]) {
    const line = curve([[-0.215, 0.13 * s, 1.262], [-0.195, 0.205 * s, 1.222], [-0.1, 0.268 * s, 1.1], [0.012, 0.274 * s, 1.03], [0.13, 0.224 * s, 1.018], [0.222, 0.192 * s, 1.028]], 2);
    b.mat('plain', SKIN, SKIN_GLOSS).tube(line.slice(4), 0.047, 9, { size: (t) => 1 - 0.3 * t, ends: 'round' });
    b.mat('cloth', SHIRT, 0.18).tube(line.slice(0, 6), 0.069, 10, { size: (t) => 0.98 - 0.12 * t, ends: 'open' });
    // the roll of the sleeve
    const [p, q] = [line[4], line[6]];
    b.push().translate(line[5][0], line[5][1], line[5][2]).rotate(2, Math.atan2(q[1] - p[1], q[0] - p[0])).rotate(1, Math.PI / 2 - Math.atan2(q[2] - p[2], Math.hypot(q[0] - p[0], q[1] - p[1])));
    b.turn([[0.056, -0.03], [0.07, -0.02], [0.073, 0.012], [0.062, 0.024], [0.044, 0.02]], 12).pop();
    atWheel(b);
    hand(b, s);
    b.pop();
  }
}

/** The head's middle, and its half axes (x, y, z). */
const HEAD = { x: -0.198, z: 1.512, rx: 0.13, ry: 0.128, rz: 0.142 } as const;

/** A point on the head at `a` round it (0 the front, positive to the left) and `h` up it (-1..1), `out` off it. */
function onHead(a: number, h: number, out: number): number[] {
  // rounder cheeks below the middle than above it
  const full = 1 + (h < 0 ? 0.055 * Math.sin(-h * Math.PI) : 0);
  const c = Math.sqrt(Math.max(0, 1 - h * h)) * full;
  return [HEAD.x + (HEAD.rx + out) * c * Math.cos(a), (HEAD.ry + out) * c * Math.sin(a), HEAD.z + (HEAD.rz + out) * h];
}

/** The head: neck, face, ears, hair; the paper hat on top. */
function head(b: MeshBuilder): void {
  b.mat('plain', SKIN, SKIN_GLOSS).push().translate(-0.205, 0, 0).turn([[0.052, 1.3], [0.05, 1.36], [0.056, 1.42]], 10, { grain: 'along' }).pop();
  // the shirt's collar, turned down, its two points in front, and a cherry bow tie between them
  b.mat('cloth', SHIRT, 0.18).sheet(16, 2, (a, q) => {
    // from the left point round the back to the right one; from the neck over and down
    const phi = 0.24 + a * (Math.PI * 2 - 0.48);
    const point = Math.max(0, 1 - Math.min(a, 1 - a) * 7) ** 2;
    const out = 0.057 + (q < 0.5 ? 0.022 * q : 0.011 + 0.052 * (q - 0.5) * 2) + point * 0.012 * q;
    const z = q < 0.5 ? 1.376 + 0.012 * q : 1.382 - (q - 0.5) * (0.1 + 0.06 * point);
    return [-0.206 + Math.cos(phi) * out * 1.02, -Math.sin(phi) * -out, z];
  }, { size: [0.4, 0.06], both: true });
  for (const s of [-1, 1]) b.mat('cloth', CHERRY, 0.2).push().translate(-0.108, 0.033 * s, 1.333).rotate(0, 0.16 * s).ball(0, 0, 0, 0.017, 8, 5, 0.031, 0.023).pop();
  b.ball(-0.094, 0, 1.333, 0.014, 7, 5, 0.012, 0.014);
  // skull and cheeks in one skin
  b.mat('plain', SKIN, SKIN_GLOSS);
  b.sheet(20, 11, (a, q) => onHead((a - 0.5) * Math.PI * 2, -0.995 + 1.7 * q, 0), { size: [0.8, 0.36] });
  // the face, of a few strokes: brows, eyes with a spark in them, a nose, a smile, cheeks
  for (const s of [-1, 1]) {
    b.mat('plain', BLUSH, SKIN_GLOSS);
    const [cx, cy, cz] = onHead(0.64 * s, -0.26, -0.0085);
    b.push().translate(cx, cy, cz).rotate(2, 0.62 * s).ball(0, 0, 0, 0.0115, 14, 5, 0.025, 0.02).pop();
    const [ex, ey, ez] = onHead(0.37 * s, 0.05, -0.004);
    b.push().translate(ex, ey, ez).rotate(2, 0.37 * s);
    b.color(EYE, 0.7).ball(0, 0, 0, 0.0085, 10, 6, 0.0145, 0.0215);
    b.color('#FFFFFF', 2.0).ball(0.0068, 0.0045, 0.008, 0.0032, 5, 3, 0.0042, 0.0048).pop();
    b.mat('cloth', HAIR, 0.15);
    b.tube(curve([onHead(0.21 * s, 0.33, 0.002), onHead(0.38 * s, 0.375, 0.003), onHead(0.56 * s, 0.32, 0.001)], 2), 0.0058, 5, { ends: 'round', size: (t) => 0.75 + 0.5 * Math.sin(t * Math.PI) });
    // ears
    b.mat('plain', SKIN, SKIN_GLOSS).push().translate(HEAD.x - 0.006, (HEAD.ry + 0.006) * s, HEAD.z - 0.012).rotate(2, 0.35 * s);
    b.ball(0, 0, 0, 0.026, 9, 6, 0.013, 0.036);
    b.mat('plain', BLUSH, SKIN_GLOSS).ball(0.003, 0.0095 * s, 0, 0.014, 7, 4, 0.006, 0.021).pop();
  }
  b.mat('plain', '#DE9A72', SKIN_GLOSS).ball(HEAD.x + HEAD.rx + 0.006, 0, HEAD.z - 0.024, 0.0175, 8, 5, 0.0165, 0.0155);
  b.color(LIPS, 0.35).tube(curve([onHead(-0.33, -0.4, 0.001), onHead(-0.19, -0.505, 0.002), onHead(0, -0.545, 0.002), onHead(0.19, -0.505, 0.002), onHead(0.33, -0.4, 0.001)], 2), 0.0048, 5, { ends: 'round' });
  // hair: combed back over the sides, short at the nape, and a quiff out from under the hat
  b.mat('bristle', HAIR, 0.4);
  const temple = 1.98;
  b.sheet(20, 6, (a, q) => {
    const phi = Math.PI + (a - 0.5) * 2 * temple;
    // where it ends below: the nape, up over the ears, down again in front of them
    const back = Math.abs(a - 0.5) * 2;
    const low = back < 0.5 ? -0.63 + 0.1 * back : back < 0.8 ? -0.58 + (back - 0.5) * 2.2 : 0.08 - (back - 0.8) * 1.3;
    const thick = 0.017 * Math.min(1, q * 5 + 0.25) * Math.min(1, (1 - back) * 9) + 0.0022 * Math.sin(a * 74);
    return onHead(phi, low + (0.72 - low) * q, thick);
  }, { size: [0.7, 0.2], upright: true });
  for (const [y, z, w] of [[-0.052, 0.012, 0.9], [-0.016, 0.02, 1.1], [0.024, 0.013, 0.9]] as const) {
    b.tube(curve([[HEAD.x + 0.082, y - 0.012, 1.59], [HEAD.x + 0.121, y, 1.587 + z * 0.4], [HEAD.x + 0.14, y + 0.02, 1.577 + z * 0.4], [HEAD.x + 0.135, y + 0.036, 1.562 + z * 0.3]], 2), 0.021 * w, 6, { ends: 'round', size: (t) => 1 - 0.62 * t * t });
  }
  hat(b);
}

/** A folded paper cap, set a little to one side: the crown with its crease, the turned-up brim, a cherry band. */
function hat(b: MeshBuilder): void {
  b.push().translate(HEAD.x - 0.004, 0.004, 1.592).rotate(0, 0.13).rotate(1, -0.07);
  const boat = shape([[0.176, 0, 0.03], [0.08, 0.116, 0.12], [-0.08, 0.116, 0.12], [-0.176, 0, 0.03], [-0.08, -0.116, 0.12], [0.08, -0.116, 0.12]], 3);
  const row = (z: number, x: number, y: number): { at: number[]; u: number[]; v: number[]; line: typeof boat } => ({ at: [0, 0, z], u: [x, 0, 0], v: [0, y, 0], line: boat });
  b.mat('paper', APRON).loft([row(0.02, 0.95, 0.95), row(0.075, 0.96, 0.78), row(0.108, 0.93, 0.4), row(0.121, 0.9, 0.07)]);
  // the crease along the top
  b.shade(0.35).tube([[-0.14, 0, 0.1215], [0, 0, 0.123], [0.14, 0, 0.1215]], 0.004, 4, { ends: 'flat' }).shade(1);
  // the turned-up brim: higher at the ends than at the sides, a cherry stripe along it
  const brim = (from: number, to: number, out: number): void => {
    b.sheet(26, 1, (a, q) => {
      const k = a * (boat.n - 1);
      const i = Math.min(boat.n - 2, Math.floor(k));
      const f = k - i;
      const p = { x: 0, y: 0, nx: 0, ny: 0, s: 0, e: 0, o: 1 };
      boat.at(i, out, p);
      const [x0, y0] = [p.x, p.y];
      boat.at(i + 1, out, p);
      const x = x0 + (p.x - x0) * f;
      const y = y0 + (p.y - y0) * f;
      const rise = 1 + 0.55 * (Math.abs(x) / 0.176) ** 2;
      const z = from + (to - from) * q;
      return [x * (1 + 0.05 * z * 10 * q), y, -0.008 + z * rise];
    }, { size: [0.8, 0.06] });
  };
  b.mat('paper', APRON);
  brim(0, 0.068, 0.007);
  b.mat('paper', CHERRY, 0.25);
  brim(0.018, 0.041, 0.0095);
  b.pop();
}

/**
 * The staff member, sitting at the wheel. `wheel`: with the steering wheel in the hands (vehicles.ts draws them
 * together; from the seat, where the figure is not drawn, the wheel is drawn by itself).
 */
export function driverModel(wheel = false): MeshBuilder {
  const b = new MeshBuilder();
  if (wheel) {
    atWheel(b);
    wheelModel(b, false);
    b.pop();
  }
  clothes(b);
  arms(b);
  head(b);
  return b.occlude(0.012, { strength: 0.75 });
}
