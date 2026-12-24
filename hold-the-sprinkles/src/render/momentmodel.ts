// The small moments' models, made in code: the giant's mug with the hand that lifts it, a drop of coffee, the housefly.

import { MeshBuilder, curve } from './build.ts';
import { mugHand } from './handmodel.ts';
import type { Pieces } from './making.ts';

type Row = readonly number[];
const TAU = Math.PI * 2;

/** The mug: radius and height, metres. */
export const MUG_R = 40;
export const MUG_H = 92;
const CHINA = '#EFE6D6';
const FOOT = '#C9B496';
const CHERRY = '#B8463A';
const TEAL = '#2F7F7B';
const COFFEE = '#3A2010';

/** How far out of the mug's wall a point of its handle is, from the axis. */
const handleAt = (k: number): number => MUG_R - 1 + k;

/** The mug in its own frame: the axis along z from the foot (z = 0) up, the handle on +y, x toward the player. */
export function mugChina(): MeshBuilder {
  const b = new MeshBuilder();
  const R = MUG_R;
  const H = MUG_H;
  const seg = 72;
  // the coffee, and a paler rim where it meets the china
  b.mat('glass', COFFEE).turn([[R - 3, H - 14], [0, H - 14]], seg);
  b.color('#8A5A36', 0.5).turn([[R - 2.9, H - 13.5], [R - 4, H - 13.9]], seg);
  // thick diner china: the recessed bottom, the unglazed ring it stands on, a rounded foot, the wall, a rolled rim, the inside
  b.color(CHINA, 0.55).turn([[0, 1.6], [R - 15, 1.6], [R - 11, 1, 1]], seg);
  b.color(FOOT, 0.08).turn([[R - 11, 1], [R - 10, 0, 0.6], [R - 6, 0, 0.6], [R - 5, 0.8]], seg);
  b.color(CHINA, 0.6).turn([[R - 5, 0.8], [R - 2.2, 2.6, 2], [R - 1.4, 9, 6], [R, 20, 14], [R, H - 5, 3], [R + 0.9, H - 2, 1.4], [R - 0.2, H + 0.4, 1.3], [R - 2.4, H, 1.2], [R - 3, H - 3, 2], [R - 3, H - 14]], seg);
  // a stamp under it, where a pottery puts its name: a ring donut
  b.color(TEAL, 0.4).turn([[12.5, 1.52], [7.2, 1.52]].reverse(), 40);
  for (let i = 0; i < 9; i++) {
    b.push().rotate(2, (i / 9) * TAU + 0.3).translate(9.9, 0, 1.46).rotate(2, i * 1.9);
    b.color(CHINA, 0.4).quad([-1.3, 0.35, 0], [1.3, 0.35, 0], [1.3, -0.35, 0], [-1.3, -0.35, 0]).pop();
  }
  // a broad stripe and a narrow one, as fired on
  b.color(CHERRY, 0.6).turn([[R + 0.16, H - 23], [R + 0.16, H - 17]], seg);
  b.color(TEAL, 0.6).turn([[R + 0.16, H - 27], [R + 0.16, H - 25.2]], seg);
  // the handle: a loop on +y, wide where it grows out of the wall
  const y = handleAt;
  b.color(CHINA, 0.6).tube(curve([[0, y(-1), 73], [0, y(9), 72.5], [0, y(18), 66], [0, y(20.8), 52], [0, y(18.5), 38], [0, y(10), 30], [0, y(-1), 28]], 5), 4.7, 16, { ends: 'open', size: (t) => 1 + 0.35 * Math.max(Math.max(0, 1 - t * 9), Math.max(0, 1 - (1 - t) * 9)) ** 1.5 });
  return b;
}

/** The mug and the hand holding it, its arm off to the customer. */
export function* mugModel(): Pieces {
  const b = mugChina();
  yield;
  return b.append(yield* mugHand(handleAt(20.5), [30, handleAt(170), 8]));
}

/** The drop's length, metres. */
export const DROP_LEN = 1.3;

/** The drop from its foot up: how wide it is, how high, and its colour there. The room's light comes through at its foot, amber; the thicker the coffee, the darker. */
const DROP: readonly (readonly [r: number, z: number, hex: string])[] = [
  [0, 0, '#9C6029'],
  [0.09, 0.0035, '#99602A'],
  [0.17, 0.014, '#925624'],
  [0.245, 0.037, '#844B1F'],
  [0.31, 0.077, '#72401C'],
  [0.37, 0.13, '#5F351A'],
  [0.415, 0.19, '#502C16'],
  [0.447, 0.265, '#442612'],
  [0.46, 0.35, COFFEE],
  [0.45, 0.48, COFFEE],
  [0.385, 0.65, COFFEE],
  [0.28, 0.83, COFFEE],
  [0.17, 1.01, COFFEE],
  [0.08, 1.17, COFFEE],
  [0.028, 1.26, COFFEE],
  [0, DROP_LEN, COFFEE],
];

/** A drop of coffee: round below, drawn out to a point above; z up, its bottom at 0. Dark, with the room and its lamps in it, and a window in its shoulder. */
export function dropModel(): MeshBuilder {
  const b = new MeshBuilder();
  b.turn(DROP.map(([r, z]) => [r, z]), 20, { paint: (z) => void b.mat('plastic', DROP.find((q) => q[1] > z - 1e-6)![2], 0.87) });
  for (const [a, w] of [[0.6, 0.5], [0.6 + Math.PI, 0.5]] as const) {
    b.color('#FFF3DF', 1.9).turn([[0.468, 0.36], [0.458, 0.48], [0.4, 0.64]], 4, { from: a, to: a + w });
  }
  return b;
}

/**
 * The crown a drop throws up as it lands: a thin wall of coffee, wider toward its lip, drawn out into points there with a bead on each.
 * One metre in radius at its foot and one high; it is stretched as it rises and falls (moments.ts).
 */
export const CROWN_POINTS = 11;
export function crownModel(): MeshBuilder {
  const b = new MeshBuilder();
  // how high the lip stands at each point of the round, no two alike
  const lip = (a: number): number => {
    const k = a * CROWN_POINTS;
    const n = Math.floor(k) % CROWN_POINTS;
    const x = (k - Math.floor(k)) * 2 - 1;
    return 0.5 + (0.3 + 0.2 * Math.abs(Math.sin(n * 2.4 + 1))) * Math.pow(1 - Math.abs(x), 1.6);
  };
  const at = (a: number, t: number): number[] => {
    const h = lip(a) * t;
    const r = 1 + 0.42 * h * h;
    return [Math.cos(a * Math.PI * 2) * r, Math.sin(a * Math.PI * 2) * r, h];
  };
  b.mat('plastic', '#4A2814', 0.92).sheet(CROWN_POINTS * 6, 4, (a, t) => at(a, t), { both: true });
  for (let n = 0; n < CROWN_POINTS; n++) {
    const p = at((n + 0.5) / CROWN_POINTS, 1.02);
    b.ball(p[0], p[1], p[2], 0.05 + 0.02 * Math.abs(Math.sin(n * 1.7)), 6, 4);
  }
  return b;
}

/** A droplet of the splash, 1 in radius. */
export function dropletModel(): MeshBuilder {
  const b = new MeshBuilder().mat('plastic', '#5A3118', 0.8).ball(0, 0, 0, 1, 10, 7);
  return b.color('#FFF3DF', 1.8).ball(0.3, 0.3, 0.8, 0.2, 5, 3);
}

// ---- the housefly -------------------------------------------------------------------------------------------------

const DARK = '#45464C';
const DARKER = '#232327';
const PALE = '#A79C84';
const TAN = '#B08A52';
const EYE = '#9E1C14';
const LEG = '#26252A';

/** How long the fly is made, from head to tail, metres. */
export const FLY_LEN = 0.24;
/** Where the front legs join the body (they turn about it to rub). */
export const SHOULDER = [0.026, 0, 0.054] as const;

/** A leg of three parts and a foot, from its joint out. */
function leg(b: MeshBuilder, pts: readonly Row[]): void {
  b.mat('plastic', LEG, 0.45).tube(pts, 0.0062, 6, { ends: 'round', size: (t) => 1.15 - 0.75 * t });
  const foot = pts[pts.length - 1];
  b.ball(foot[0], foot[1], foot[2] + 0.002, 0.0042, 6, 4, 0.0036, 0.0026);
}

/**
 * The housefly, in its own frame: x forward, y to its left, z up, standing on the glaze at the origin. The front legs
 * and the wings are their own pieces (they move); the body holds the rest.
 */
export function flyBody(): MeshBuilder {
  const b = new MeshBuilder();
  // a round back end, banded and chequered, tan along its sides
  b.push().translate(-0.026, 0, 0.066).rotate(1, -Math.PI / 2 - 0.12);
  const L = 0.13;
  const r = (z: number): number => 0.049 * Math.sqrt(Math.max(0, 1 - ((z - L * 0.44) / (L * 0.56)) ** 2));
  const cuts = [0.004, 0.028, 0.056, 0.084, 0.108, 0.1298];
  const seg = 16;
  for (let i = 0; i + 1 < cuts.length; i++) {
    for (let k = 0; k < seg; k++) {
      // (the third turn of the outline looks up: a dark line down the back, tan below it, dark checks)
      const a = (k + 0.5) / seg;
      const up = Math.cos((a - 0.5) * TAU);
      const dark = up > 0.86 || (k + i) % 4 === 0;
      const ring: Row[] = [];
      for (let q = 0; q <= 3; q++) ring.push([r(cuts[i] + ((cuts[i + 1] - cuts[i]) * q) / 3), cuts[i] + ((cuts[i + 1] - cuts[i]) * q) / 3]);
      b.mat('plastic', dark ? DARKER : up > -0.2 ? (i % 2 ? '#8F7A55' : TAN) : PALE, 0.55).turn(ring, 1, { from: (k / seg) * TAU, to: ((k + 1) / seg) * TAU });
    }
    // the edge of each plate
    b.mat('plastic', DARKER, 0.5).turn([[r(cuts[i + 1]) * 0.99, cuts[i + 1] - 0.002], [r(cuts[i + 1]) * 1.012 + 0.0006, cuts[i + 1]], [r(cuts[i + 1]) * 0.99, cuts[i + 1] + 0.002]], seg);
  }
  b.pop();
  // the chest, four dark stripes down its back, and its bristles
  b.mat('cloth', DARK, 0.45).ball(0.004, 0, 0.076, 0.046, 16, 10, 0.038, 0.036);
  b.mat('cloth', DARKER, 0.4);
  for (const y of [-0.021, -0.0075, 0.0075, 0.021]) b.tube([-0.8, -0.4, 0, 0.4, 0.75].map((s) => {
    const x = s * 0.044;
    return [0.004 + x, y * Math.sqrt(1 - s * s * 0.5), 0.0757 + 0.0358 * Math.sqrt(Math.max(0, 1 - s * s - (y / 0.038) ** 2 * (1 - s * s * 0.5)))];
  }), 0.0027, 4, { ends: 'round' });
  b.mat('cloth', PALE, 0.4).ball(-0.036, 0, 0.09, 0.018, 9, 5, 0.021, 0.013);
  b.mat('bristle', DARKER, 0.3);
  for (let i = 0; i < 12; i++) {
    const s = i % 2 ? 1 : -1;
    const x = 0.028 - (i >> 1) * 0.013;
    b.tube([[x, 0.02 * s, 0.103 - (i >> 1) * 0.001], [x - 0.012, 0.031 * s, 0.121 - (i >> 1) * 0.001]], 0.0011, 3, { ends: 'open' });
  }
  // the head: two great ruby eyes, silver between them, the feelers, and what it eats with
  b.mat('cloth', '#C9C0AC', 0.4).ball(0.0545, 0, 0.073, 0.02, 12, 8, 0.027, 0.027);
  for (const s of [-1, 1]) {
    b.push().translate(0.0555, 0.0215 * s, 0.08).rotate(2, 0.42 * s);
    b.mat('glass', EYE, 1).ball(0, 0, 0, 0.0215, 16, 10, 0.0185, 0.0268);
    b.color('#FFD9C8', 1.6).ball(0.009, 0.0075 * s, 0.0185, 0.0042, 6, 4, 0.0035, 0.0025).pop();
    b.mat('plastic', DARKER, 0.4).tube([[0.0715, 0.0055 * s, 0.079], [0.081, 0.0085 * s, 0.0745], [0.0865, 0.011 * s, 0.066]], 0.0026, 4, { ends: 'round' });
  }
  b.mat('plastic', DARKER, 0.5).tube([[0.062, 0, 0.056], [0.067, 0, 0.036], [0.072, 0, 0.018]], 0.0058, 7, { ends: 'round', size: (t) => 0.75 + 0.75 * t * t });
  // the middle and the hind legs
  for (const s of [1, -1]) {
    leg(b, [[0.002, 0.024 * s, 0.056], [0.004, 0.066 * s, 0.083], [-0.002, 0.092 * s, 0.03], [-0.004, 0.112 * s, 0.003]]);
    leg(b, [[-0.02, 0.021 * s, 0.054], [-0.048, 0.062 * s, 0.081], [-0.08, 0.083 * s, 0.032], [-0.103, 0.096 * s, 0.003]]);
  }
  return b;
}

/** The front legs, from the shoulder: on the glaze, or lifted and rubbed together (moments.ts). */
export function flyFrontLegs(): MeshBuilder {
  const b = new MeshBuilder();
  for (const s of [1, -1]) leg(b, [[0, 0.017 * s, 0], [0.026, 0.05 * s, 0.025], [0.053, 0.061 * s, -0.022], [0.073, 0.068 * s, -0.051]]);
  return b;
}

/** The wings folded over its back: clear, with their veins. */
export function flyWings(): MeshBuilder {
  const b = new MeshBuilder();
  /** A wing's outline: along it (0 at the root to 1), how far its fore and its hind edge lie off its middle line. */
  const fore = (q: number): number => 0.021 * Math.sin(Math.min(1, q * 1.12) * Math.PI * 0.55) * (1 - q ** 6) ** 0.5;
  const hind = (q: number): number => 0.034 * Math.sin(q ** 0.75 * Math.PI * 0.86) * (1 - q ** 7) ** 0.5 + 0.002;
  for (const s of [1, -1]) {
    b.push().translate(0.004, 0.022 * s, 0.108).rotate(2, 0.3 * s).rotate(0, 0.16 * s).rotate(1, -0.05).scale(1, s, 1);
    const at = (q: number, w: number): number[] => {
      const x = 0.004 - 0.163 * q;
      const y = fore(q) + (-hind(q) - fore(q)) * w;
      return [x, y, 0.004 * Math.sin(q * Math.PI) + 0.0013 * Math.sin(w * 9)];
    };
    b.mat('glass', '#DDE6EA').sheet(12, 5, (a, q) => at(0.01 + 0.98 * a, q), { size: [0.16, 0.05] });
    // veins: along the fore edge, and fanning out from the root
    b.mat('plastic', '#5B4C3C', 0.4);
    const vein = (w0: number, w1: number, to: number, r: number): void => void b.tube(Array.from({ length: 6 }, (_, i) => {
      const q = 0.01 + ((to - 0.01) * i) / 5;
      const p = at(q, w0 + (w1 - w0) * (i / 5) ** 1.4);
      return [p[0], p[1], p[2] + 0.0006];
    }), r, 3, { ends: 'open' });
    vein(0.02, 0.02, 0.97, 0.0019);
    vein(0.16, 0.2, 0.96, 0.0012);
    vein(0.26, 0.42, 0.97, 0.0012);
    vein(0.38, 0.64, 0.95, 0.0011);
    vein(0.55, 0.9, 0.8, 0.0011);
    b.tube([at(0.52, 0.2), at(0.56, 0.4)], 0.001, 3, { ends: 'open' });
    b.tube([at(0.7, 0.4), at(0.66, 0.6)], 0.001, 3, { ends: 'open' });
    b.pop();
  }
  return b;
}

/** The wings in flight: a pale blur either side. */
export function wingBlur(): MeshBuilder {
  const b = new MeshBuilder().color('#FFFFFF', 0);
  for (const s of [1, -1]) b.push().translate(-0.015, 0.085 * s, 0.115).rotate(0, 0.28 * s).ball(0, 0, 0, 0.1, 20, 4, 0.075, 0.002).pop();
  return b;
}
