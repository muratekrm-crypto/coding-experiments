// The finds, one model each (content/finds.ts, by id): small lost things, lying on the glaze as they were dropped,
// z up, centred on the origin, about the size of a few sprinkles. They are looked at twice: from standing height
// where they lie, and close, when one is picked up and turns in front of the eye. So each is made as the thing is
// made: a screw has a thread, a stamp its perforations, a paperclip is one bent wire.

import { FINDS } from '../content/finds.ts';
import { MeshBuilder, circle, curve, profile, rect, shape, wire, type Outline } from './build.ts';

const CHROME = '#C9CED6';
const GOLD = '#E3B341';
const BRASS = '#C9A24A';
const PAPER = '#FBF7EE';
const INK = '#2A1712';
const CHERRY = '#D7263D';
const TEAL = '#1F7A78';
const BUTTER = '#FFD25A';
const PINK = '#FF8FB8';
const PALE = '#FAFAF7';

const TAU = Math.PI * 2;

/** Points along an arc in the plane z = h, from angle a0 to a1 (radians), n steps. */
function arc(cx: number, cy: number, rad: number, a0: number, a1: number, n: number, h: number): number[][] {
  const out: number[][] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, h]);
  }
  return out;
}

/** Lying down: the builder's local z axis along +x, its axis `h` above the glaze. */
function lieDown(b: MeshBuilder, x: number, h: number): MeshBuilder {
  return b.push().translate(x, 0, h).rotate(1, Math.PI / 2);
}

/** A flat print on a face at height z: a rectangle, centred at (x, y). */
function patch(b: MeshBuilder, x: number, y: number, z: number, w: number, h: number): void {
  b.quad([x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]);
}

/** A line of small print, too small to read: words of different lengths from x on, w wide in all, on `at` (a height, or a bent sheet's). */
export function print(b: MeshBuilder, x: number, y: number, w: number, h: number, seed: number, at: number | ((x: number) => number)): void {
  const up = typeof at === 'number' ? (): number => at : at;
  let k = seed;
  for (let p = 0; p < w - h; ) {
    k = (k * 7 + 3) % 11;
    const long = Math.min(w - p, h * (1.4 + (k % 6) * 0.85));
    const [x0, x1] = [x + p, x + p + long];
    b.quad([x0, y - h / 2, up(x0)], [x1, y - h / 2, up(x1)], [x1, y + h / 2, up(x1)], [x0, y + h / 2, up(x0)]);
    p += long + h * 0.8;
  }
}

/** A card with round corners and round edges, t thick. */
function card(b: MeshBuilder, line: Outline, t: number): void {
  b.plate(line, [[0, 0], [0.0008, t * 0.5], [0, t]], { open: 'back' });
}

/** A mix of two numbers. */
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** The rim of a spot drilled into bone or plastic and filled in: a low round lip. */
const RIM = profile([[0.0185, 0.0002], [0.0166, 0.0012], [0.0146, 0.0006]], { crease: 2 });
/** Rounder than a square, squarer than a circle: a cosine or sine drawn out to its corners. */
const square = (x: number, k: number): number => Math.sign(x) * Math.abs(x) ** k;

/** Every find's model, by id. */
export const FIND_MODELS: Readonly<Record<string, (b: MeshBuilder) => void>> = {
  birthdayCandle(b) {
    lieDown(b, -0.2, 0.03);
    // wax with a stripe wound round it, a softened top and a wick that was never lit
    b.mat('plastic', PINK, 0.5).turn([[0, 0], [0.024, 0, 0.006], [0.0275, 0.03], [0.0275, 0.385, 0.012], [0.012, 0.394, 0.006], [0, 0.391]], 16, { grain: 'along' });
    const wound: number[][] = [];
    for (let i = 0; i <= 74; i++) {
      const a = (i / 74) * TAU * 5.2;
      wound.push([Math.cos(a) * 0.0265, Math.sin(a) * 0.0265, 0.008 + (i / 74) * 0.366]);
    }
    b.mat('plastic', '#FFF6E8', 0.5).tube(wound, 0.0085, 6, { ends: 'round', size: (t) => Math.min(1, 0.25 + t * 12, 0.25 + (1 - t) * 12) });
    b.mat('cloth', '#EFE6D2').tube(curve([[0, 0, 0.385], [0.001, 0, 0.405], [0.005, 0.002, 0.42], [0.012, 0.003, 0.43]], 2), 0.0042, 6, { ends: 'round' });
    b.pop();
  },
  contactLens(b) {
    // clear at its rim, tinted over the eye, clear again in the middle: the glaze shows through
    const dome = [[0.106, 0.001], [0.104, 0.009], [0.094, 0.021], [0.075, 0.033], [0.05, 0.042], [0.026, 0.0465], [0, 0.048]];
    const line = profile(curve(dome, 2), { crease: 1.2 });
    const part = (hex: string, from: number, to: number): void => {
      b.mat('glass', hex).turn(line.slice(from, to + 1), 30);
    };
    part('#CDEBF1', 0, 1);
    part('#93C3D0', 1, 4);
    part('#3F8FA3', 4, 5);
    part('#6DB6C6', 5, 7);
    part('#58A5B7', 7, 9);
    part('#85566B', 9, 12);
    // the tint is printed in little rays
    b.mat('glass', '#3F8FA3');
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU;
      const w = 0.035;
      const at = (r: number, z: number, t: number): number[] => [Math.cos(a + t) * r, Math.sin(a + t) * r, z + 0.0007];
      const [p, q] = [line[5], line[8 - (i % 2)]];
      b.tri(...(at(p.x, p.y, -w) as [number, number, number]), ...(at(p.x, p.y, w) as [number, number, number]), ...(at(q.x, q.y, 0) as [number, number, number]));
    }
  },
  raisin(b) {
    const fold = (a: number, c: number): number => 1 - c * Math.exp(-7 * Math.sin(a) ** 2);
    b.mat('plastic', '#4A2433', 0.62).sheet(
      40,
      22,
      (p, q) => {
        const e = mix(-1.54, 1.54, q);
        const a = p * TAU;
        // wrinkles run from end to end and wander
        const r = 0.7 + 0.32 * fold(a * 3.5 + Math.sin(e * 2.1) * 1.1, 0.55) + 0.12 * fold(a * 2 - Math.sin(e * 3.3 + 1), 0.7) + 0.07 * Math.sin(e * 5 + Math.cos(a) * 2);
        const c = Math.cos(e) * r;
        return [Math.sin(e) * 0.092 * (1 - 0.1 * Math.cos(a)), Math.cos(a) * c * 0.066 + 0.008 * Math.sin(e * 2), 0.036 + Math.sin(a) * c * 0.043];
      },
      { size: [0.4, 0.2] },
    );
    // where the stalk was
    b.mat('wood', '#8A6A46').push().translate(0.088, 0.004, 0.037).rotate(1, 1.35).turn([[0.009, -0.004], [0.006, 0.008], [0.007, 0.013], [0, 0.0145]], 8).pop();
  },
  button(b) {
    // four holes in a dished face, and the thread it hung by
    b.mat('plastic', '#E8DCC0', 0.75).turn([[0.092, 0], [0.108, 0.004, 0.005], [0.111, 0.014, 0.006], [0.105, 0.027, 0.007], [0.092, 0.0265, 0.006], [0.083, 0.0185, 0.008], [0.05, 0.0165], [0, 0.0165]], 32);
    for (const [x, y] of [[-0.024, -0.024], [0.024, -0.024], [0.024, 0.024], [-0.024, 0.024]]) {
      b.push().translate(x, y, 0.0165);
      b.mat('plastic', '#D9CBA9', 0.75).turn(profile([[0.0165, -0.0005], [0.0145, 0.0014], [0.0115, 0.0004]], { crease: 2 }), 12);
      b.color('#3B2A24', 0.15).cap(circle(0.0118, 12), 0, 0.0006, 1);
      b.pop();
    }
    b.mat('cloth', CHERRY);
    b.tube(curve([[-0.024, -0.024, 0.016], [-0.018, -0.018, 0.0225], [0.0, 0, 0.0245], [0.018, 0.018, 0.0225], [0.024, 0.024, 0.016]], 2), 0.0042, 5, { ends: 'open' });
    b.tube(curve([[0.024, -0.024, 0.016], [0.034, -0.032, 0.026], [0.06, -0.046, 0.031], [0.09, -0.05, 0.034], [0.117, -0.036, 0.022], [0.128, -0.01, 0.006], [0.14, 0.012, 0.005], [0.134, 0.038, 0.005]], 3), 0.0036, 5, { ends: 'flat' });
  },
  fortuneSlip(b) {
    // it still curls the way it lay in the cookie
    const up = (x: number): number => 0.0035 + 0.032 * (Math.abs(x) / 0.17) ** 3 * (x > 0 ? 1 : 0.55);
    b.mat('paper', PAPER).sheet(14, 2, (p, q) => [(p - 0.5) * 0.34, (q - 0.5) * 0.078, up((p - 0.5) * 0.34)], { size: [0.34, 0.078], both: true });
    b.color('#B23A3A', 0.1);
    print(b, -0.13, 0.0165, 0.25, 0.0085, 3, (x) => up(x) + 0.0011);
    print(b, -0.085, 0.0005, 0.17, 0.0085, 5, (x) => up(x) + 0.0011);
    b.color(TEAL, 0.1);
    // lucky numbers
    for (let i = 0; i < 6; i++) print(b, -0.09 + i * 0.031, -0.0195, 0.013, 0.007, i, (x) => up(x) + 0.0011);
  },
  paperUmbrella(b) {
    lieDown(b, -0.19, 0.04);
    b.mat('wood', '#E2C48E').turn([[0, 0], [0.0035, 0.006], [0.0058, 0.02], [0.0058, 0.384, 0.002], [0, 0.386]], 8, { grain: 'along' });
    // the paper folded in pleats round the stick, on its ribs: open a little at the skirt
    const PLEATS = 9;
    const far = (t: number): number => mix(0.034, 0.0085, t ** 0.8);
    b.mat('paper', PINK, 0.3).sheet(
      PLEATS * 4,
      [0, 0.09, 0.17, 0.24, 0.42, 0.62, 0.85, 1],
      (p, q) => {
        const a = p * TAU;
        const fold = 0.5 + 0.5 * Math.cos(a * PLEATS);
        const r = far(q) * (0.66 + 0.42 * fold ** 1.4);
        return [Math.cos(a) * r, Math.sin(a) * r, 0.19 + 0.012 * (1 - fold) * (1 - q) + q * 0.158];
      },
      { size: [0.2, 0.16], paint: (_, q) => b.mat('paper', q < 0.02 ? BUTTER : q < 0.13 ? '#FF5FA2' : q < 0.2 ? BUTTER : q < 0.5 ? '#FF5FA2' : '#FF7DB4', 0.3) },
    );
    b.color(INK, 0.2).shade(0.4).turn([[0.006, 0.206], [0.027, 0.2]], 12).shade();
    // the paper collar under the skirt, and the wound tip
    b.mat('paper', '#D9C49A').turn([[0.0062, 0.172], [0.0098, 0.173, 0.001], [0.0098, 0.193, 0.001], [0.0062, 0.194]], 10);
    b.mat('paper', TEAL).turn([[0.009, 0.343], [0.0105, 0.347, 0.002], [0.0085, 0.362, 0.002], [0.0055, 0.364]], 10);
    b.pop();
  },
  guitarPick(b) {
    const pts: number[][] = [];
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * TAU;
      // a rounded triangle, one corner sharper: the tip points along -x
      const r = 0.12 * (1 + 0.16 * Math.cos(3 * (a - Math.PI))) * (1 + 0.1 * Math.cos(a - Math.PI));
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    const line = shape(pts);
    b.mat('plastic', '#E36A2E', 0.88).plate(line, [[-0.012, 0], [0, 0.0045, 0.004], [-0.008, 0.0125, 0.005], [-0.02, 0.0135]]);
    // darker clouds in the celluloid, and a ring of raised dots for the thumb
    b.mat('plastic', '#B4431C', 0.88);
    for (const [x, y, r, k] of [[-0.052, 0.022, 0.026, 0.4], [0.055, -0.045, 0.03, 1.2], [0.05, 0.055, 0.022, 2], [-0.015, -0.045, 0.019, 0.9]]) b.push().translate(x, y, 0).rotate(2, k).cap(circle(r, 12, r * 0.55), 0, 0.0142, 1).pop();
    b.mat('plastic', '#FFE9C2', 0.6);
    for (let i = 0; i < 12; i++) b.push().translate(0.018 + Math.cos((i / 12) * TAU) * 0.036, Math.sin((i / 12) * TAU) * 0.036, 0.0138).rivet(0.0062, 6).pop();
    b.push().translate(0.018, 0, 0.0138).rivet(0.013, 12).pop();
  },
  tinyScrew(b) {
    lieDown(b, -0.075, 0.0225);
    b.mat('steel', CHROME, 0.85).turn([[0, 0], [0.005, 0.012], [0.0088, 0.024], [0.009, 0.112]], 12);
    // one thread, wound from the point to the head
    const wound: number[][] = [];
    const N = 104;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const a = t * TAU * 8;
      const z = 0.006 + t * 0.096;
      const r = Math.min(0.0098, 0.002 + z * 0.33);
      wound.push([Math.cos(a) * r, Math.sin(a) * r, z]);
    }
    b.tube(wound, 0.0046, 4, { ends: 'round', size: (t) => Math.min(1, 0.3 + t * 5) });
    b.mat('chrome', CHROME).turn([[0.009, 0.104], [0.027, 0.106, 0.003], [0.0285, 0.117, 0.004], [0.022, 0.129, 0.008], [0.009, 0.1325], [0, 0.133]], 20);
    // the cross in its head
    b.color('#3B4048', 0.4).shade(0.3);
    for (const k of [0, 1]) b.push().translate(0, 0, 0.1336).rotate(2, 0.5 + (k * Math.PI) / 2).quad([-0.0155, -0.0036, -0.0003], [0.0155, -0.0036, -0.0003], [0.0155, 0.0036, -0.0003], [-0.0155, 0.0036, -0.0003]).pop();
    b.shade().pop();
  },
  scratchCard(b) {
    b.mat('paper', BUTTER, 0.45);
    card(b, rect(0.36, 0.24, 0.012, 3), 0.006);
    b.color(CHERRY, 0.35);
    patch(b, 0, 0.0925, 0.0072, 0.345, 0.036);
    b.color(PALE, 0.3);
    print(b, -0.13, 0.0925, 0.27, 0.017, 2, 0.0084);
    b.color('#8A4B12', 0.2);
    print(b, -0.15, -0.0985, 0.3, 0.007, 6, 0.0072);
    // little stars down both sides
    b.color(CHERRY, 0.3);
    for (const x of [-0.158, 0.158]) for (const y of [-0.06, -0.005, 0.05]) for (const k of [0, 1]) b.push().translate(x, y, 0.0072).rotate(2, k * 1.0472).tri(-0.0095, -0.0055, 0, 0.0095, -0.0055, 0, 0, 0.011, 0).pop();
    // where it was scratched, the silver ragged at its edge: three of the same, which is how it won
    b.mat('steel', '#B8BCC4', 0.62).grain(1).cap(rect(0.27, 0.135, 0.006), 0, 0.0074, 1).grain();
    for (const [i, x] of [-0.088, 0, 0.088].entries()) {
      const pts: number[][] = [];
      for (let k = 0; k < 22; k++) {
        const a = (k / 22) * TAU;
        const r = 0.036 * (1 + 0.13 * Math.sin(k * 2.4 + i) + (k % 2 === 0 ? 0.09 : -0.07));
        pts.push([Math.cos(a) * r * 1.02, -0.003 + Math.sin(a) * r * 1.4]);
      }
      b.push().translate(x, 0, 0);
      b.mat('paper', '#FFF6DE').cap(shape(pts), 0, 0.0086, 1);
      b.mat('plastic', CHERRY, 0.6).ball(-0.0125, -0.0155, 0.0092, 0.0125, 10, 4, 0.0125, 0.0022).ball(0.0135, -0.0205, 0.0092, 0.0125, 10, 4, 0.0125, 0.0022);
      b.color('#2F6B3B', 0.3);
      b.quad([-0.0135, -0.006, 0.0098], [-0.0105, -0.006, 0.0098], [0.0065, 0.026, 0.0098], [0.0035, 0.026, 0.0098]);
      b.quad([0.0125, -0.011, 0.0098], [0.0155, -0.011, 0.0098], [0.0065, 0.026, 0.0098], [0.0035, 0.026, 0.0098]);
      b.tri(0.004, 0.025, 0.0099, 0.026, 0.016, 0.0099, 0.024, 0.031, 0.0099);
      b.pop();
    }
    // the last crumbs of silver
    b.color('#9A9EA6', 0.4);
    for (let i = 0; i < 9; i++) b.block(-0.13 + i * 0.032, -0.055 + ((i * 7) % 5) * 0.026, 0.0088, 0.006, 0.003, 0.0022, 0.001);
  },
  die(b) {
    const s = 0.18;
    const h = s / 2;
    b.mat('plastic', '#EDE6D6', 0.85).block(0, 0, h, s, s, s, 0.026, { seg: 3 });
    const q = 0.045;
    // the spots are drilled and filled in
    const dot = (x: number, y: number): void => {
      b.push().translate(x, y, h);
      b.mat('plastic', '#C9BFA8', 0.7).turn(RIM, 12);
      b.color('#1E1719', 0.7).turn([[0.0148, 0.0007], [0, 0.0015]], 12);
      b.pop();
    };
    const face = (axis: 0 | 1 | 2 | null, angle: number, dots: number[][]): void => {
      b.push().translate(0, 0, h);
      if (axis !== null) b.rotate(axis, angle);
      for (const [x, y] of dots) dot(x, y);
      b.pop();
    };
    const four = [[-q, -q], [q, -q], [q, q], [-q, q]];
    // six on top; opposite sides add up to seven
    face(null, 0, [...four, [-q, 0], [q, 0]]);
    face(1, Math.PI / 2, [[-q, -q], [0, 0], [q, q]]);
    face(1, -Math.PI / 2, four);
    face(0, -Math.PI / 2, [[-q, -q], [q, q]]);
    face(0, Math.PI / 2, [...four, [0, 0]]);
  },
  pearlEarring(b) {
    b.mat('enamel', '#EADFD8', 0.92).ball(0.022, 0, 0.055, 0.055, 22, 14);
    // a gold cup with a beaded edge, a small bright stone over it, and the hook, curling down onto the glaze
    b.push().translate(0.022, 0, 0.055).rotate(1, -1.15);
    b.mat('brass', GOLD).turn([[0.031, 0.0465], [0.0315, 0.05], [0.021, 0.0565], [0.0095, 0.0605], [0.0075, 0.067]], 16);
    for (let i = 0; i < 12; i++) b.ball(Math.cos((i / 12) * TAU) * 0.0305, Math.sin((i / 12) * TAU) * 0.0305, 0.0475, 0.0042, 6, 3);
    b.turn([[0.0075, 0.064], [0.0145, 0.068, 0.002], [0.0145, 0.075, 0.002], [0.011, 0.077]], 12);
    b.color('#EAF6FF', 0.98).lathe([[0.0118, 0.076], [0.0075, 0.082], [0, 0.0825]], 8, false);
    b.pop();
    b.mat('brass', GOLD).tube(curve([[-0.036, 0, 0.08], [-0.05, 0, 0.0835], [-0.074, 0.001, 0.075], [-0.1, 0.008, 0.045], [-0.119, 0.028, 0.014], [-0.115, 0.055, 0.0055], [-0.09, 0.072, 0.005], [-0.066, 0.07, 0.0055]], 4), 0.0045, 8, { ends: 'round' });
  },
  bottleCap(b) {
    // twenty-one flutes round the skirt, as on every bottle cap
    const teeth = 21;
    b.mat('enamel', '#C8323C').sheet(
      teeth * 4,
      [0, 0.1, 0.45, 0.8, 1],
      (p, q) => {
        const a = p * TAU;
        const wave = (0.5 + 0.5 * Math.cos(a * teeth)) * (1 - q) ** 0.7;
        const r = mix(0.112, 0.1085, q) + 0.0165 * wave;
        return [Math.cos(a) * r, Math.sin(a) * r, mix(0.0, 0.035, q) - 0.0015 * wave];
      },
      { size: [0.7, 0.04] },
    );
    b.turn([[0.1085, 0.035], [0.1025, 0.0405, 0.004], [0.09, 0.0425], [0.05, 0.0435], [0, 0.044]], 42);
    // printed: a ring, and a doughnut with a bite of sprinkles
    b.mat('enamel', PALE, 0.7).turn([[0.084, 0.0437], [0.078, 0.0441]], 32);
    b.mat('enamel', BUTTER, 0.7).turn([[0.052, 0.0445], [0.02, 0.0449]], 28);
    b.mat('enamel', '#FFB3D1', 0.7).turn([[0.0465, 0.0454], [0.0245, 0.0457]], 28);
    for (const [i, c] of ['#2EC4B6', PALE, CHERRY, '#2EC4B6', PALE, CHERRY, '#2EC4B6', PALE].entries()) {
      const a = (i / 8) * TAU + 0.2;
      b.color(c, 0.4).push().translate(Math.cos(a) * 0.0355, Math.sin(a) * 0.0355, 0.0465).rotate(2, i * 2.1);
      patch(b, 0, 0, 0, 0.0115, 0.0042);
      b.pop();
    }
    // the bent place where the opener caught it
    b.mat('steel', CHROME, 0.75).push().translate(0.103, 0, 0.039).rotate(1, 0.7).cap(circle(0.0085, 10, 0.017), 0, 0.0016, 1).pop();
  },
  appointmentCard(b) {
    b.mat('paper', PAPER, 0.3);
    card(b, rect(0.34, 0.21, 0.01, 3), 0.005);
    b.color(TEAL, 0.3);
    patch(b, 0, 0.0775, 0.0062, 0.325, 0.042);
    // a tooth, on the letterhead
    b.mat('paper', PALE, 0.3);
    b.push().translate(-0.135, 0.078, 0.0074).cap(shape([[-0.013, 0.0135, 0.005], [-0.005, 0.0105, 0.004], [0.005, 0.0105, 0.004], [0.013, 0.0135, 0.005], [0.014, 0, 0.006], [0.0085, -0.015, 0.002], [0.003, -0.003, 0.003], [-0.003, -0.003, 0.003], [-0.0085, -0.015, 0.002], [-0.014, 0, 0.006]]), 0, 0, 1, true).pop();
    print(b, -0.105, 0.083, 0.2, 0.012, 4, 0.0074);
    print(b, -0.105, 0.066, 0.12, 0.006, 1, 0.0074);
    // two printed lines to write on, and what was written there
    b.color('#8A8A8A', 0.1);
    print(b, -0.145, 0.033, 0.075, 0.008, 2, 0.0062);
    print(b, -0.145, -0.012, 0.06, 0.008, 5, 0.0062);
    print(b, -0.145, -0.084, 0.27, 0.006, 3, 0.0062);
    for (const y of [0.026, -0.019, -0.062]) patch(b, 0.045, y, 0.0062, 0.205, 0.0014);
    b.color('#23409A', 0.3);
    const hand = (x: number, y: number, n: number, seed: number): void => {
      const pts: number[][] = [];
      for (let i = 0; i <= n; i++) {
        const tall = [0.009, 0.004, 0.011, 0.004, 0.005, 0.01, 0.004][(i + seed) % 7];
        pts.push([x + i * 0.0068 + (i % 2) * 0.003, y + (i % 2 === 0 ? 0.0015 : tall + 0.002), 0.0062]);
      }
      const line = curve(pts, 2);
      const ribbon = (i: number): number[] => [line[i][0], line[i][1], line[i][2]];
      for (let i = 0; i + 1 < line.length; i++) {
        const [p, q] = [ribbon(i), ribbon(i + 1)];
        b.quad([p[0], p[1] - 0.0011, p[2]], [q[0], q[1] - 0.0011, q[2]], [q[0] + 0.0004, q[1] + 0.0011, q[2]], [p[0] + 0.0004, p[1] + 0.0011, p[2]]);
      }
    };
    hand(-0.05, 0.028, 13, 0);
    hand(-0.045, -0.017, 10, 3);
    hand(0.055, -0.017, 7, 5);
  },
  paperclip(b) {
    const h = 0.005;
    const pts: number[][] = [[0.08, -0.015, h]];
    pts.push(...arc(-0.07, 0, 0.015, -Math.PI / 2, -Math.PI * 1.5, 10, h));
    pts.push(...arc(0.1, 0.04, 0.025, -Math.PI / 2, Math.PI * 0.85, 14, h));
    // half as large again: a wire this thin is lost at a step's distance
    b.mat('chrome', CHROME).push().scale(1.5, 1.5, 1.5);
    b.tube(pts, 0.005, 10, { ends: 'round' });
    b.pop();
  },
  marble(b) {
    // a cat's-eye: three ribbons of colour twisted through clear blue glass, each colour a strip with edges of its own
    // that taper together toward the poles. `band`: the share of a ribbon's full strength at which each colour begins,
    // from its middle out.
    const band = [0.86, 0.62, 0.4, 0.05, -0.6];
    const hex = ['#FFF3C4', BUTTER, '#F08A3C', '#3FA3E0', '#2A8ACB', '#1F78B8'];
    const across = [3, 1, 1, 1, 2, 4];
    const fade = (e: number): number => Math.min(1, Math.cos(e) * 1.8);
    /** How far from its ribbon's middle colour i ends, at latitude e (a sixth of the way round is PI). */
    const ends = (i: number, e: number): number => (i < 0 ? 0 : i > 4 ? Math.PI : Math.acos(Math.max(-1, Math.min(1, band[i] / Math.max(1e-6, fade(e))))));
    // the latitudes of the rows, the last three before the pole where a colour comes to its point: strips meet corner to corner
    const rows = [0, 0.19, 0.38, 0.57, 0.76, 0.93, ...band.slice(0, 3).map((t) => Math.acos(t / 1.8)), 1.46, Math.PI / 2];
    const all = [...rows.slice(1).map((e) => -e).toReversed(), ...rows];
    const ball = new MeshBuilder();
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < 6; i++) {
        // (the glass between two ribbons is one strip from the edge of one to the edge of the next)
        const reach = i < 4 ? Math.acos(band[i] / 1.8) : i === 5 ? Math.acos(0.6 / 1.8) : Math.PI / 2;
        const last = rows.find((e) => e >= reach - 1e-9) ?? Math.PI / 2;
        const own = all.filter((e) => Math.abs(e) <= last);
        for (const side of i === 0 || i === 5 ? [1] : [1, -1]) {
          const from = (e: number): number => (i === 0 ? -ends(0, e) : side > 0 ? ends(i - 1, e) : -ends(i, e));
          const to = (e: number): number => (i === 5 ? TAU - ends(4, e) : side > 0 ? ends(i, e) : -ends(i - 1, e));
          const n = across[i];
          const first = ball.pos.length / 3;
          ball.mat('glass', hex[i]);
          for (const e of own) {
            for (let c = 0; c <= n; c++) {
              const way = from(e) + (to(e) - from(e)) * (c / n);
              const a = (way - Math.sin(e) * 2.6 + k * TAU) / 3;
              const [x, y, z] = [Math.sin(e), Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a)];
              ball.vert(x * 0.1, y * 0.1, 0.1 + z * 0.1, x, y, z, 0, -Math.sin(a), Math.cos(a), a * 0.1, e * 0.1);
            }
          }
          ball.weave(first, own.length, n + 1);
        }
      }
    }
    b.place(ball);
  },
  seashell(b) {
    // a scallop: ribs fanned out from the hinge, a paler band for every year
    const RIBS = 11;
    const hx = -0.11;
    const open = 1.18;
    const YEARS = ['#FFE9D6', '#FBCDB2', '#F4B094', '#FBD3BC', '#EF9D80', '#F8C2A6', '#E98B70', '#F6B79B', '#E47E66'];
    b.mat('enamel', '#F4B89A', 0.55).sheet(
      RIBS * 4 + 2,
      [0, 0.12, 0.26, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
      (p, q) => {
        const a = mix(open, -open, p);
        const rib = 0.5 + 0.5 * Math.cos(a * (RIBS / open) * Math.PI * 0.5 * 2);
        const far = q * 0.212 * (1 - 0.1 * (a / open) ** 2) * (1 + 0.035 * rib * q);
        // high in the middle, down to the glaze at the edge
        const up = 0.012 + 0.058 * Math.sin(Math.min(1, q * 1.02) ** 0.85 * Math.PI * 0.92 + 0.12) * Math.cos((a / open) * 1.25) ** 0.5;
        return [hx + Math.cos(a) * far, Math.sin(a) * far, up * (1 - 0.72 * q * q) + 0.011 * rib * q - 0.006 * q * q];
      },
      { size: [0.4, 0.21], upright: true, paint: (_, q) => b.mat('enamel', YEARS[Math.min(YEARS.length - 1, Math.floor(q * 9.4))], 0.55) },
    );
    // the hinge's two ears
    b.mat('enamel', '#F6C3A8', 0.5);
    for (const side of [1, -1]) b.push().translate(hx + 0.012, 0, 0.001).plate(shape([[-0.02, 0, 0.004], [0.028, 0], [0.024, side * 0.05, 0.004], [-0.018, side * 0.058, 0.006]]), [[0.002, 0], [0, 0.009], [-0.004, 0.0125]], { open: 'back' }).pop();
    b.ball(hx - 0.002, 0, 0.0145, 0.016, 10, 6, 0.02, 0.012);
  },
  stamp(b) {
    // perforated all round
    const pts: number[][] = [];
    const [w, h] = [0.2, 0.24];
    const side = (n: number, at: (t: number) => number[], inX: number, inY: number): void => {
      for (let i = 0; i < n; i++) {
        const [p, q, c] = [at((i + 0.2) / n), at((i + 0.8) / n), at((i + 0.5) / n)];
        pts.push(p, [c[0] + inX * 0.0055, c[1] + inY * 0.0055], q);
      }
    };
    side(10, (t) => [mix(-w / 2, w / 2, t), -h / 2], 0, 1);
    side(12, (t) => [w / 2, mix(-h / 2, h / 2, t)], -1, 0);
    side(10, (t) => [mix(w / 2, -w / 2, t), h / 2], 0, -1);
    side(12, (t) => [-w / 2, mix(h / 2, -h / 2, t)], 1, 0);
    b.mat('paper', PAPER, 0.25).plate(shape(pts, 1, 0.2), [[0, 0], [0, 0.003]], { open: 'back' });
    // first class: a doughnut over the hills, in three inks
    const z = 0.0042;
    b.mat('paper', '#2E6FB0', 0.3).cap(rect(0.158, 0.198, 0.003), 0, z, 1);
    b.mat('paper', '#7CC1D8', 0.3).cap(shape([[-0.072, 0.02], [0.072, 0.02], [0.072, 0.092], [-0.072, 0.092]]), 0, z + 0.0011, 1);
    b.mat('paper', TEAL, 0.3).cap(shape([[-0.072, -0.03], [0.072, -0.03], [0.072, 0.028], [0.045, 0.043], [0.015, 0.026], [-0.02, 0.05], [-0.05, 0.034], [-0.072, 0.04]], 1, 1.2), 0, z + 0.002, 1, true);
    b.push().translate(0.012, 0.018, z);
    b.mat('paper', '#E8B36B', 0.3).turn([[0.047, 0.003], [0.0165, 0.003]], 28);
    b.mat('paper', PINK, 0.3).turn([[0.0425, 0.0039], [0.0205, 0.0039]], 28);
    for (const [i, c] of [PALE, BUTTER, CHERRY, PALE, BUTTER, CHERRY, PALE].entries()) {
      b.color(c, 0.2).push().rotate(2, i * 0.9).translate(0.0315, 0, 0.0048).rotate(2, i * 1.7);
      patch(b, 0, 0, 0, 0.0095, 0.0034);
      b.pop();
    }
    b.pop();
    b.color(PALE, 0.2);
    print(b, -0.066, -0.052, 0.13, 0.014, 4, z + 0.0011);
    print(b, -0.066, -0.077, 0.045, 0.011, 1, z + 0.0011);
    patch(b, 0.052, -0.078, z + 0.0011, 0.034, 0.022);
    // the postmark: rings and three wavy lines
    b.color('#2B2530', 0.1);
    for (const r of [0.052, 0.036]) b.push().translate(-0.05, 0.075, 0).turn([[r, z + 0.0058], [r - 0.0036, z + 0.0058]], 24, { from: -2.35, to: 0.85 }).pop();
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < 9; i++) {
        const at = (j: number): number[] => [0.004 + j * 0.0105, 0.094 - k * 0.0135 + 0.0035 * Math.sin(j * 1.5), z + 0.0058];
        const [p, q] = [at(i), at(i + 1)];
        b.quad([p[0], p[1] - 0.0016, p[2]], [q[0], q[1] - 0.0016, q[2]], [q[0], q[1] + 0.0016, q[2]], [p[0], p[1] + 0.0016, p[2]]);
      }
    }
  },
  domino(b) {
    b.mat('plastic', '#241E20', 0.88).block(0, 0, 0.025, 0.34, 0.17, 0.05, 0.012, { seg: 2 });
    // ivory let into the black: the line, the pin in its middle, twelve spots
    b.mat('plastic', '#4A4244', 0.6).block(0, 0, 0.0502, 0.013, 0.152, 0.0016, 0.0007);
    b.mat('plastic', PALE, 0.6).block(0, 0, 0.0508, 0.0065, 0.148, 0.0018, 0.0008);
    b.mat('brass', BRASS).push().translate(0, 0, 0.0508).rivet(0.0125, 14).pop();
    for (const side of [-1, 1]) {
      for (const dx of [-0.045, 0.045]) {
        for (const y of [-0.05, 0, 0.05]) {
          b.push().translate(side * 0.085 + dx, y, 0.05);
          b.mat('plastic', '#6A6062', 0.7).turn(RIM, 12);
          b.mat('plastic', PALE, 0.6).turn([[0.015, 0.0008], [0, 0.0016]], 12);
          b.pop();
        }
      }
    }
  },
  key(b) {
    // an old one: a trefoil bow, a turned stem, a bit cut for a lock that is somewhere else
    b.mat('brass', BRASS);
    const z = 0.0135;
    for (const a of [Math.PI / 2 + 0.25, Math.PI, -Math.PI / 2 - 0.25]) {
      const [cx, cy] = [-0.148 + Math.cos(a) * 0.035, Math.sin(a) * 0.035];
      const ring: number[][] = [];
      for (let i = 0; i <= 18; i++) ring.push([cx + Math.cos((i / 18) * TAU) * 0.027, cy + Math.sin((i / 18) * TAU) * 0.027, z]);
      b.tube(ring, 0.0085, 8, { closed: true });
    }
    b.ball(-0.139, 0, z, 0.0165, 12, 7, 0.0165, 0.011);
    lieDown(b, -0.128, z);
    b.turn(
      [[0.007, 0], [0.0105, 0.012, 0.003], [0.0165, 0.017, 0.003], [0.0165, 0.024, 0.003], [0.0095, 0.029, 0.003], [0.0095, 0.037, 0.003], [0.0135, 0.041, 0.002], [0.0135, 0.047, 0.002], [0.0085, 0.052, 0.004], [0.0085, 0.27], [0.0115, 0.274, 0.002], [0.0115, 0.281, 0.002], [0.0075, 0.285, 0.002], [0.0075, 0.314, 0.003], [0, 0.316]],
      14,
      { steps: 1 },
    );
    b.pop();
    // the bit: a plate with its cuts
    const cut = shape([[0.098, -0.004], [0.144, -0.004], [0.144, -0.068, 0.002], [0.131, -0.068, 0.002], [0.131, -0.049], [0.124, -0.049], [0.124, -0.06, 0.002], [0.114, -0.06, 0.002], [0.114, -0.035], [0.107, -0.035], [0.107, -0.068, 0.002], [0.098, -0.068, 0.002]], 1);
    b.plate(cut, profile([[-0.0014, z - 0.0065], [0, z - 0.005], [0, z + 0.005], [-0.0014, z + 0.0065]], { crease: 1.2 }), { concave: true });
  },
  watchBattery(b) {
    // a bright can, its dark seal, and the smaller face
    b.mat('steel', CHROME, 0.85).turn([[0.071, 0], [0.08, 0.001, 0.004], [0.08, 0.0265, 0.003], [0.0735, 0.0285, 0.002]], 36);
    b.mat('rubber', '#2F3338').turn([[0.074, 0.0284], [0.0668, 0.0282]], 36);
    b.mat('steel', CHROME, 0.85).turn([[0.067, 0.027], [0.066, 0.034, 0.0035], [0.055, 0.0352], [0, 0.0352]], 36);
    // stamped: a plus, and its number round the edge
    b.color('#565B63', 0.55).shade(0.6);
    patch(b, 0, 0, 0.0362, 0.036, 0.0075);
    patch(b, 0, 0, 0.0362, 0.0075, 0.036);
    for (let i = 0; i < 17; i++) {
      if (i % 5 === 3) continue;
      b.push().rotate(2, 1.9 - i * 0.165).translate(0.044, 0, 0.0362);
      patch(b, 0, 0, 0, 0.0095, i % 3 === 0 ? 0.0028 : 0.0052);
      b.pop();
    }
    b.shade();
  },
  oldCoin(b) {
    b.mat('brass', '#B8924A', 0.8).turn([[0.107, 0], [0.115, 0.001, 0.003], [0.115, 0.0185, 0.003], [0.1035, 0.0185, 0.003], [0.1005, 0.0145, 0.002], [0.06, 0.0142], [0, 0.0142]], 34, { steps: 1 });
    // beads inside the rim, worn letters, and somebody important in profile
    for (let i = 0; i < 30; i++) b.push().rotate(2, (i / 30) * TAU).translate(0.0945, 0, 0.0142).rivet(0.0038, 4).pop();
    for (let i = 0; i < 15; i++) {
      if (i === 7) continue;
      b.push().rotate(2, 2.75 - i * 0.17).translate(0.0815, 0, 0.0148).plate(rect(0.0115, 0.0055 + (i % 3) * 0.002, 0.001, 1), [[0, -0.001], [-0.0008, 0.0014]], { open: 'back' }).pop();
    }
    const head = shape([[-0.036, -0.056, 0.003], [0.03, -0.056, 0.003], [0.021, -0.036, 0.008], [0.017, -0.026, 0.004], [0.03, -0.024, 0.005], [0.033, -0.014, 0.004], [0.031, -0.006, 0.003], [0.042, 0.002, 0.003], [0.032, 0.014, 0.004], [0.034, 0.03, 0.01], [0.02, 0.05, 0.016], [-0.016, 0.053, 0.018], [-0.039, 0.03, 0.018], [-0.036, -0.002, 0.014], [-0.021, -0.026, 0.01]], 2);
    b.plate(head, [[0.0015, 0.0138], [-0.0012, 0.0165], [-0.005, 0.0186], [-0.0105, 0.0196]], { open: 'back', concave: true });
    b.push().translate(-0.004, 0.012, 0.0196);
    // a wreath
    for (let i = 0; i < 6; i++) b.push().rotate(2, 2.9 - i * 0.42).translate(0.031, 0, 0).rotate(2, 1.2).ball(0, 0, 0, 0.0088, 6, 4, 0.004, 0.0028).pop();
    b.pop();
  },
  weddingRing(b) {
    // rounded inside and out, as they are made to be worn
    const ring: number[][] = [[0.094, 0.0005, 0.004], [0.108, 0, 0.004], [0.1255, 0.004, 0.012], [0.1315, 0.02, 0.014], [0.1255, 0.036, 0.012], [0.108, 0.04, 0.004], [0.094, 0.0395, 0.004], [0.0905, 0.02, 0.02]];
    b.mat('brass', '#E9B443', 0.95).turn(profile(ring, { closed: true, seg: 2, crease: 1 }), 40);
  },
  goldTooth(b) {
    lieDown(b, -0.03, 0.048);
    // a molar: four cusps with a cross between them, a waist, two roots
    b.mat('brass', GOLD, 0.93).sheet(
      32,
      18,
      (p, q) => {
        const e = mix(-1.56, 1.53, q);
        const a = p * TAU;
        const c = Math.cos(e);
        const x = square(Math.cos(a), 0.72) * square(c, 0.62);
        const y = square(Math.sin(a), 0.72) * square(c, 0.62);
        const up = square(Math.sin(e), 0.8);
        const cusp = up > 0 ? 0.013 * up * (Math.min(1, Math.abs(x * y) * 3.2) - 0.55 * Math.exp(-(Math.min(x * x, y * y)) * 40)) : 0;
        const waist = 1 - 0.16 * Math.max(0, -Math.sin(e));
        return [x * 0.054 * waist, y * 0.047 * waist, 0.066 + up * 0.037 + cusp];
      },
      { size: [0.3, 0.12] },
    );
    for (const side of [-1, 1]) b.tube(curve([[side * 0.019, 0, 0.048], [side * 0.026, 0, 0.012], [side * 0.026, 0.003, -0.026], [side * 0.015, 0.004, -0.062]], 4), 0.0235, 12, { ends: 'round', size: (t) => 1 - 0.72 * t ** 1.4 });
    b.pop();
  },
  cufflink(b) {
    lieDown(b, -0.034, 0.061);
    // black onyx in a chrome cup, looking out along -x; the post, and the toggle turned to lock
    b.push().rotate(0, Math.PI);
    b.mat('chrome', CHROME).turn([[0.012, -0.0125], [0.05, -0.006, 0.008], [0.061, 0.006, 0.006], [0.061, 0.0165, 0.004], [0.053, 0.0205, 0.002], [0.0505, 0.0165]], 32);
    b.mat('glass', '#17131A').turn([[0.0508, 0.0168], [0.042, 0.0205], [0.022, 0.0232], [0, 0.0242]], 32);
    b.pop();
    b.mat('chrome', CHROME).turn([[0.017, 0.008], [0.0085, 0.017, 0.005], [0.0072, 0.03], [0.0072, 0.05]], 12);
    for (const side of [-1, 1]) b.block(side * 0.0105, 0, 0.056, 0.004, 0.02, 0.026, 0.0015);
    b.mat('steel', CHROME, 0.85).push().translate(0, 0, 0.06).rotate(0, Math.PI / 2);
    b.turn([[0, -0.049], [0.0062, -0.047, 0.003], [0.0088, -0.03], [0.0092, 0], [0.0088, 0.03], [0.0062, 0.047, 0.003], [0, 0.049]], 12, { grain: 'along' });
    b.pop();
    b.mat('chrome', CHROME);
    for (const side of [-1, 1]) b.push().translate(side * 0.0125, 0, 0.06).rotate(1, (side * Math.PI) / 2).rivet(0.0045, 8).pop();
    b.pop();
  },
  hair(b) {
    const pts: number[][] = [];
    for (let i = 0; i <= 40; i++) {
      const x = -0.4 + (0.8 * i) / 40;
      pts.push([x, 0.06 * Math.sin((x / 0.4) * Math.PI * 1.2), 0.004]);
    }
    b.mat('plastic', '#2B1B14', 0.4);
    b.tube(pts, 0.004, 5, { ends: 'round' });
  },
};

/** Draw find `k` into a builder at its current transform. */
export function buildFind(k: number, b: MeshBuilder): void {
  const model = FIND_MODELS[FINDS[k].id];
  if (!model) throw new Error(`no model for find ${FINDS[k].id}`);
  model(b);
  b.occlude(0.007, { floor: 0, strength: 0.8 });
}

/** The Hair on the shelf: taped to a white card that leans back, since a hair alone would not be seen. */
export function specimenCard(b: MeshBuilder): void {
  b.push().rotate(1, -0.3).translate(0, 0, 0.05).face();
  b.mat('paper', PAPER).slab(rect(0.075, 0.1, 0.004, 2), -0.0015, 0.0015, 0.0008, { steps: 1 });
  b.color('#8A8A8A', 0.1);
  print(b, -0.029, -0.038, 0.05, 0.0035, 2, 0.0022);
  patch(b, 0, 0.04, 0.0022, 0.058, 0.0016);
  const pts: number[][] = [];
  for (let i = 0; i <= 14; i++) pts.push([-0.03 + (0.06 * i) / 14, 0.014 * Math.sin(i * 0.9) + 0.006 * Math.sin(i * 2.3), 0.0025]);
  b.color('#2A1A12', 0.5);
  wire(b, curve(pts, 2), 0.0011, 4);
  // a strip of tape over each end of it
  b.mat('glass', '#DDE3E8', 0.7);
  for (const x of [-0.021, 0.021]) b.push().translate(x, 0, 0).cap(rect(0.012, 0.034), 0, 0.0039, 1).pop();
  b.pop();
}
