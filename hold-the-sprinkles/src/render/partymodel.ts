// What the Staff Party Fund puts up at the Pass, and the plates on the plaque board, made in code (party.ts shows them).
// Each is in the frame of what it hangs on or stands on, metres, z up; party.ts lays them on the donut.

import { ACHIEVEMENTS } from '../content/achievements.ts';
import { passProp } from '../content/pass.ts';
import { MeshBuilder, circle, curve, profile, rect, shape } from './build.ts';
import { PLAQUE_BADGE_R, PLAQUE_FACE, PLAQUE_H, PLAQUE_W, plaqueCell } from './pass.ts';

const TAU = Math.PI * 2;

const CHROME = '#D6DAE0';
const CHOC = '#3B2218';
const TEAL = '#1F7A78';
export const CHERRY = '#D7263D';
export const BUTTER = '#FFD25A';
const MINT = '#BFE3D0';
export const WHITE = '#FAFAF7';
export const PINK = '#FF4FA3';
const BRASS = '#E2BE6A';
const BRASS_DARK = '#7A5A28';
/** The colours of the party: pennants and confetti. */
export const COLOURS: readonly string[] = [CHERRY, BUTTER, TEAL, MINT, PINK];

/**
 * The gantry across the middle of the Pass, over the way to the bell, that the bunting is strung along and
 * the banner and the mirror ball hang from: its two poles (Pass metres; one behind the Supply Locker, one
 * behind the chute's sign) and its height. It goes up with the bunting.
 */
const GANTRY_A = [-2.6, -0.75] as const;
const GANTRY_B = [2.55, -0.75] as const;
const GANTRY_TOP = 2.9;
/** The bunting along the gantry: swags, how far each sags, and how much lower it hangs at the chute's end (slightly crooked), metres. */
const BUNTING_SWAGS = 4;
const BUNTING_SAG = 0.07;
const BUNTING_CROOK = 0.04;
/** The banner: half its width, its bottom and top, metres (under the bunting). */
const BANNER_HALF = 1.15;
const BANNER_Z0 = 2.18;
const BANNER_Z1 = 2.58;
/** The mirror ball: the Pass x it hangs at along the gantry (past the banner's end), its radius and the height of its centre. */
const BALL_X = 1.75;
const BALL_R = 0.16;
export const BALL_Z = 2.45;
/** Where the mirror ball hangs, Pass metres. */
export const BALL_AT: readonly [number, number] = [BALL_X, GANTRY_A[1] + ((GANTRY_B[1] - GANTRY_A[1]) * (BALL_X - GANTRY_A[0])) / (GANTRY_B[0] - GANTRY_A[0])];

/** A small fixed-seed generator: the same confetti and facets every time (no Math.random in pictures that tests compare). */
export function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = a;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** The outline of a star about the origin, a point up. */
function star(points: number, out: number, inner: number, turned = 0): number[][] {
  return Array.from({ length: points * 2 }, (_, i) => {
    const a = Math.PI / 2 + turned + (i * Math.PI) / points;
    const r = i % 2 ? inner : out;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
}

/** What is engraved at the head of a plaque: one of six, in turn. */
function emblem(b: MeshBuilder, i: number): void {
  const z = 0.0002;
  const flat = (pts: number[][]): void => void b.cap(shape(pts.map(([x, y]) => [x, y, 0]), 1), 0, z, 1, true);
  if (i % 6 === 0) flat(star(5, 0.019, 0.008));
  else if (i % 6 === 1) b.plate(circle(0.0135, 20), [[0.004, z], [-0.0055, z]], { open: 'both' });
  else if (i % 6 === 2) flat([[-0.018, 0.001], [-0.013, 0.007], [-0.0045, -0.003], [0.013, 0.016], [0.018, 0.0105], [-0.0045, -0.0135]]);
  else if (i % 6 === 3) for (const x of [-0.013, 0, 0.013]) b.push().translate(x, 0, z).rotate(2, x * 40).cap(rect(0.006, 0.026, 0.003, 2), 0, 0, 1).pop();
  else if (i % 6 === 4) flat(star(8, 0.0175, 0.011));
  else flat([[-0.018, -0.012], [-0.018, 0.009], [-0.0085, 0.0005], [0, 0.015], [0.0085, 0.0005], [0.018, 0.009], [0.018, -0.012]]);
}

/** The plates of every plaque and badge there is, in the plaque board's frame, one after another; `ends[i]`: how many triangles there are up to the end of the i-th. */
export function platesModel(): { b: MeshBuilder; ends: number[] } {
  const b = new MeshBuilder();
  const ends: number[] = [];
  const side = profile([[0, 0], [0, 0.0085, 0.0015], [-0.004, 0.0125, 0.0012]]);
  for (let i = 0; i < ACHIEVEMENTS.length; i++) {
    const { y, z } = plaqueCell(i);
    b.push().translate(PLAQUE_FACE, y, z).face();
    if (ACHIEVEMENTS[i].badge) {
      // a medallion: a milled brass rim, cherry enamel, a star standing on it, two ends of ribbon
      b.mat('cloth', PINK).sheet(1, 3, (a, q) => [-0.024 + (a - 0.5) * 0.03 - 0.012 * q, -0.04 - 0.046 * q, 0.003 + 0.004 * Math.sin(q * 3)], { size: [0.03, 0.05] });
      b.sheet(1, 3, (a, q) => [0.024 + (a - 0.5) * 0.03 + 0.012 * q, -0.04 - 0.046 * q, 0.003 + 0.004 * Math.sin(q * 3)], { size: [0.03, 0.05] });
      b.mat('brass', BRASS).turn([[PLAQUE_BADGE_R + 0.005, 0], [PLAQUE_BADGE_R + 0.006, 0.01, 0.003], [PLAQUE_BADGE_R - 0.002, 0.015, 0.002], [PLAQUE_BADGE_R - 0.009, 0.012]], 30);
      b.mat('enamel', CHERRY).turn([[PLAQUE_BADGE_R - 0.009, 0.0122], [PLAQUE_BADGE_R - 0.03, 0.0136], [0, 0.0142]], 30);
      b.mat('brass', BRASS);
      const pts = star(5, 0.034, 0.0145);
      for (let k = 0; k < 10; k++) {
        const p = pts[k];
        const q = pts[(k + 1) % 10];
        b.tri(0, 0, 0.0215, p[0], p[1], 0.0142, q[0], q[1], 0.0142);
      }
    } else {
      // a brass plate with a turned-down edge, a little proud of its empty place: an emblem and its lines (a millimetre off
      // it: nearer, the two run into each other from a few metres), two pins
      b.mat('brass', BRASS).grain(0).plate(rect(PLAQUE_W + 0.006, PLAQUE_H + 0.006, 0.012, 3), side, { open: 'back' }).grain();
      b.mat('enamel', BRASS_DARK, 0.4).push().translate(0, 0.026, 0.0134);
      emblem(b, i);
      b.pop();
      const w = 0.62 + 0.2 * ((i * 0.618) % 1);
      for (const [at, long, high] of [[-0.008, w, 0.0085], [-0.0245, w * 0.78, 0.0055], [-0.0375, w * 0.5, 0.0055]] as const) {
        b.push().translate(0, at, 0.0134).cap(rect(PLAQUE_W * long, high, high * 0.45, 1), 0, 0, 1).pop();
      }
      b.mat('steel', CHROME);
      for (const x of [-1, 1]) b.push().translate(x * (PLAQUE_W / 2 - 0.009), PLAQUE_H / 2 - 0.009, 0.0125).rivet(0.0036, 5).pop();
    }
    b.pop();
    ends.push(b.idx.length / 3);
  }
  return { b, ends };
}

/** The gantry across the Pass: two poles on their feet and a beam, for the bunting, then the banner and the mirror ball. */
export function gantry(): MeshBuilder {
  const b = new MeshBuilder().mat('chrome', CHROME);
  for (const [x, y] of [GANTRY_A, GANTRY_B]) {
    b.push().translate(x, y, 0);
    b.turn([[0.09, -0.02], [0.09, 0.008, 0.004], [0.04, 0.02, 0.01], [0.027, 0.05, 0.008], [0.025, 0.07], [0.025, GANTRY_TOP - 0.03], [0.033, GANTRY_TOP - 0.025, 0.004], [0.033, GANTRY_TOP + 0.025, 0.004], [0.014, GANTRY_TOP + 0.032, 0.004], [0.012, GANTRY_TOP + 0.04]], 14);
    b.ball(0, 0, GANTRY_TOP + 0.066, 0.031, 14, 8).pop();
  }
  return b.tube([[GANTRY_A[0], GANTRY_A[1], GANTRY_TOP], [GANTRY_B[0], GANTRY_B[1], GANTRY_TOP]], 0.018, 12, { ends: 'open' });
}

/**
 * Bunting along the front of the gantry's beam (the side the banner faces), in swags tied under the beam
 * from pole to pole, a little lower at the chute's end: cloth pennants, each hanging its own way from a white tape.
 */
export function bunting(): MeshBuilder {
  const b = new MeshBuilder();
  const rnd = prng(0xb0071);
  const tie = (i: number): number[] => {
    const k = i / BUNTING_SWAGS;
    return [GANTRY_A[0] + (GANTRY_B[0] - GANTRY_A[0]) * k, GANTRY_A[1] + (GANTRY_B[1] - GANTRY_A[1]) * k + 0.035, GANTRY_TOP - 0.03 - BUNTING_CROOK * (1 - k)];
  };
  const N = 7;
  for (let s = 0; s < BUNTING_SWAGS; s++) {
    const a = tie(s);
    const c = tie(s + 1);
    const at = (k: number): number[] => [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k - BUNTING_SAG * 4 * k * (1 - k)];
    // the tape, folded over the pennants' tops, and the bow it is tied to the beam with
    b.mat('cloth', WHITE).tube(Array.from({ length: 29 }, (_, i) => at(i / 28)), 0.0062, 6, { ends: 'open' });
    for (const way of [-1, 1]) b.tube(curve([[a[0], a[1], a[2]], [a[0] + 0.03 * way, a[1] + 0.012, a[2] + 0.014], [a[0] + 0.046 * way, a[1] + 0.008, a[2] - 0.006], [a[0] + 0.004 * way, a[1] + 0.006, a[2] - 0.002], [a[0] + 0.026 * way, a[1] + 0.01, a[2] - 0.05]], 3), 0.0034, 4);
    for (let i = 0; i < N; i++) {
      const k = (i + 0.5) / N;
      const half = 0.4 / N;
      const l = at(k - half);
      const r = at(k + half);
      const phase = rnd() * TAU;
      const lean = (rnd() - 0.5) * 0.04;
      const curl = 0.014 + 0.016 * rnd();
      b.mat('cloth', COLOURS[(s * N + i) % COLOURS.length]);
      b.sheet(5, 5, (p, q) => {
        const w = 0.5 + (p - 0.5) * (1 - 0.975 * q);
        return [l[0] + (r[0] - l[0]) * w + lean * q * q, l[1] + (r[1] - l[1]) * w + curl * 2.2 * q * (1 - q) * Math.sin(p * 4.5 + phase) + 0.018 * q * q * Math.cos(phase), l[2] + (r[2] - l[2]) * w - 0.165 * q];
      }, { size: [0.2, 0.17] });
    }
  }
  return b;
}

/**
 * Three balloons on strings tied round the service bell's stand, the bunch leaning off toward the plaque board
 * (Pass +x): seen from the bell they float to the left of the hand's corridor, strings and all.
 */
export function balloons(): MeshBuilder {
  const bell = passProp('bell');
  const tie = [bell.x + 0.17, bell.y - 0.02, 0.45];
  const b = new MeshBuilder();
  const list: [number, number, number, number, string, string][] = [
    [0.69, -0.1, 1.98, 0.14, CHERRY, '#F04A5C'],
    [0.71, 0.1, 2.18, 0.15, '#FFC93F', '#FFE08A'],
    [0.78, -0.3, 2.45, 0.13, '#15807C', '#3FA79F'],
  ];
  // a ribbon round the stand where the strings are tied, and its bow
  b.push().translate(bell.x, bell.y, tie[2]).mat('cloth', WHITE).turn([[0.173, -0.014], [0.179, -0.012, 0.002], [0.179, 0.012, 0.002], [0.173, 0.014]], 24).pop();
  for (const way of [-1, 1]) b.tube(curve([[tie[0] + 0.01, tie[1], tie[2]], [tie[0] + 0.03, tie[1] + 0.05 * way, tie[2] + 0.026], [tie[0] + 0.026, tie[1] + 0.07 * way, tie[2] - 0.006], [tie[0] + 0.012, tie[1], tie[2]], [tie[0] + 0.024, tie[1] + 0.035 * way, tie[2] - 0.08]], 4), 0.0045, 4);
  for (const [dx, dy, z, r, col, light] of list) {
    const x = bell.x + dx;
    const y = bell.y + dy;
    // the skin, pear-shaped, thinner and lighter where it is drawn out; the knot, its lip flared
    b.push().translate(x, y, z).rotate(1, dx * 0.12).scale(r, r, r);
    b.mat('plastic', col, 0.92).turn(curve([[0.42, -1.1], [0.68, -0.84], [0.87, -0.52], [0.975, -0.16], [0.99, 0.18], [0.89, 0.55], [0.67, 0.85], [0.36, 1.045], [0, 1.1]], 2), 46);
    b.mat('plastic', light, 0.92).turn([[0.055, -1.44], [0.075, -1.4], [0.19, -1.3], [0.42, -1.1]], 46);
    b.mat('plastic', col, 0.6).turn([[0.12, -1.56], [0.1, -1.55], [0.06, -1.46], [0.075, -1.42], [0.05, -1.4]], 12);
    b.turn([[0.03, -1.54], [0.12, -1.565]].reverse(), 12);
    // the window in its shoulder: a soft bright patch bowed with the skin
    b.color('#FFFFFF', 1.62).sheet(4, 4, (p, q) => {
      const t = 2.2 + (p - 0.5) * 0.42;
      const up = 0.44 + q * 0.4 - 0.05 * (p - 0.5) ** 2;
      const w = Math.cos(up) * 1.003;
      return [Math.cos(t) * w, Math.sin(t) * w, Math.sin(up) * 1.105];
    });
    b.pop();
    // (the lean carries the knot this far to one side)
    const from = [x - Math.sin(dx * 0.12) * r * 1.55, y, z - Math.cos(dx * 0.12) * r * 1.55];
    b.mat('cloth', WHITE);
    b.tube(curve([tie, [tie[0] + (from[0] - tie[0]) * 0.36 + 0.012, tie[1] + (from[1] - tie[1]) * 0.3, tie[2] + (from[2] - tie[2]) * 0.36], [tie[0] + (from[0] - tie[0]) * 0.72 - 0.006, tie[1] + (from[1] - tie[1]) * 0.7, tie[2] + (from[2] - tie[2]) * 0.68], from], 5), 0.0024, 4, { ends: 'open' });
    // the end of the string, in a curl under the knot
    b.tube(Array.from({ length: 15 }, (_, i) => [from[0] + 0.011 * Math.cos(i * 0.9) + 0.006, from[1] + 0.011 * Math.sin(i * 0.9), from[2] - i * 0.0052]), 0.0017, 3, { ends: 'open' });
  }
  return b;
}

/** String lights along the top of the ticket rail, low enough to stay under the line of sight from the bell; two bulbs are out. */
export function stringLights(): MeshBuilder {
  const b = new MeshBuilder();
  // in the rail's own frame: its posts stand at y = ±0.82 and its bar is 1.625 m high
  b.mat('chrome', CHROME).tube([[0, -0.82, 1.6], [0, -0.82, 1.695]], 0.008, 8).tube([[0, 0.82, 1.6], [0, 0.82, 1.695]], 0.008, 8);
  const wire = (y: number): number => 1.69 - 0.012 * (1 - (y / 0.82) ** 2);
  b.mat('rubber', CHOC).tube(Array.from({ length: 25 }, (_, i) => {
    const y = -0.82 + (1.64 * i) / 24;
    return [0.003 * Math.sin(i * 1.3), y, wire(y) + 0.0025 * Math.sin(i * 0.9)];
  }), 0.0036, 6, { ends: 'open' });
  const lit = ['#FFE8B0', BUTTER, '#FF8FC0', '#BFF5E0'];
  const N = 14;
  for (let i = 0; i < N; i++) {
    const y = -0.77 + (1.54 * i) / (N - 1);
    const out = i === 4 || i === 9;
    b.push().translate(0, y, wire(y)).rotate(0, Math.sin(i * 2.7) * 0.16);
    b.mat('rubber', CHOC).turn([[0.0075, -0.021], [0.0078, -0.008], [0.0045, 0.0015, 0.002], [0, 0.004]], 8);
    b.mat('glass', out ? '#5E5A52' : lit[i % lit.length], out ? 0.95 : 2.35);
    b.turn([[0, -0.06], [0.008, -0.0585], [0.0155, -0.052], [0.0185, -0.043], [0.0165, -0.033], [0.0105, -0.025], [0.0072, -0.02]], 10);
    b.pop();
  }
  return b;
}

/** The gantry's middle and the way the banner faces (toward the open side of the Pass), Pass metres and radians. */
export function bannerFrame(): [number, number, number] {
  const mx = (GANTRY_A[0] + GANTRY_B[0]) / 2;
  const my = (GANTRY_A[1] + GANTRY_B[1]) / 2;
  const along = Math.atan2(GANTRY_B[1] - GANTRY_A[1], GANTRY_B[0] - GANTRY_A[0]);
  return [mx, my, along + Math.PI / 2];
}

/** Where a point of the banner's cloth hangs (`a` along it, `q` up it, 0..1), in its frame: held by a ring near each end, slack between, its corners falling forward. */
function drape(a: number, q: number): number[] {
  const y = (a * 2 - 1) * BANNER_HALF;
  const ring = BANNER_HALF - 0.08;
  const in1 = Math.min(1, Math.abs(y) / ring);
  const past = Math.max(0, Math.abs(y) - ring) / 0.08;
  const slack = 0.075 * (1 - in1 * in1) + 0.02 * past;
  // folds run down and inward from the rings, softer toward the middle
  const pull = Math.exp(-(1 - in1) * 2.6);
  // (they fan out from the ring at the top: the lower down the cloth, the farther in from it each one lies)
  const fan = (1 - in1) * 23 - (1 - q) * 4;
  const fold = 0.036 * pull * Math.sin(fan) * (0.35 + 0.65 * (1 - q));
  const wave = 0.03 * Math.sin(y * 5.1 + 0.7 + (1 - q) * 0.7) + 0.016 * Math.sin(y * 11.3 - 1.1 - (1 - q) * 0.6);
  return [fold + wave * (0.45 + 0.55 * (1 - q)) + 0.035 * past * past * q, y * (1 - 0.004), BANNER_Z0 + (BANNER_Z1 - BANNER_Z0) * q - slack * (0.75 + 0.25 * q)];
}

/** The columns and the rows the cloth is cut in, the same from in front, from behind and along its hem, so that none comes through another: closer toward the rings, where it is gathered. */
const COLS: readonly number[] = Array.from({ length: 57 }, (_, i) => {
  const x = i / 28 - 1;
  return 0.5 + 0.5 * (1.45 * x - 0.45 * x * Math.abs(x));
});
const ROWS = 6;
/** Half the way from its front to its back, metres (the hem goes round both). */
const THICK = 0.0045;

/** The banner's cloth from in front (its words are a texture of its own), in the banner's frame. */
export function bannerFront(): MeshBuilder {
  return new MeshBuilder().mat('cloth', '#FFFFFF').sheet(COLS, ROWS, (a, q) => {
    const p = drape(a, q);
    return [p[0] + THICK, p[1], p[2]];
  }, { size: [2.3, 0.4], uv: (a, q) => [a, q] });
}

/** Its plain back, the turned hem, the rings it hangs by. */
export function bannerBack(): MeshBuilder {
  const b = new MeshBuilder();
  b.mat('cloth', BUTTER).sheet(COLS, ROWS, (a, q) => {
    const p = drape(1 - a, q);
    return [p[0] - THICK, p[1], p[2]];
  }, { size: [2.3, 0.4] });
  for (const q of [0, 1]) b.mat('cloth', CHERRY).tube(COLS.map((a) => drape(a, q)), 0.0065, 5, { ends: 'round' });
  for (const a of [0, 1]) b.tube(Array.from({ length: ROWS + 1 }, (_, i) => drape(a, i / ROWS)), 0.0065, 6, { ends: 'open' });
  return b;
}

/** Its two ropes, over the beam, each tied to a ring, in the banner's frame. */
export function bannerRopes(): MeshBuilder {
  const b = new MeshBuilder();
  for (const s of [-1, 1]) {
    const a = 0.5 + (s * (BANNER_HALF - 0.08)) / BANNER_HALF / 2;
    const p = drape(a, 0.93);
    b.push().translate(p[0], p[1], p[2]).face();
    b.mat('brass', BRASS).turn([[0.0165, -0.006], [0.0165, 0.006, 0.002], [0.0125, 0.0075, 0.002], [0.0095, 0.005], [0.0095, -0.005]], 16).pop();
    b.mat('cloth', '#EFE3C8').tube(curve([[p[0] - 0.012, p[1], p[2] - 0.004], [p[0] + 0.002, p[1], p[2]], [p[0] + 0.014, p[1], p[2] + 0.02], [p[0] * 0.6, p[1], p[2] + 0.08], [0, p[1], GANTRY_TOP - 0.05], [0.0225, p[1], GANTRY_TOP - 0.004], [0, p[1], GANTRY_TOP + 0.0215], [-0.0225, p[1], GANTRY_TOP - 0.004], [-0.002, p[1], GANTRY_TOP - 0.06]], 4), 0.0045, 6);
    b.ball(0, p[1], GANTRY_TOP - 0.052, 0.0095, 8, 5);
  }
  return b;
}

/** A plain cake on a chrome stand, on top of the Time Clock (in the clock's frame): icing, piped shells, a cherry, a slice gone. No sprinkles. */
export function cake(): MeshBuilder {
  const b = new MeshBuilder();
  const top = 1.69;
  // (the stand is tall enough to carry it over the clock's sign)
  const z0 = top + 0.158;
  const z1 = z0 + 0.1;
  const R = 0.108;
  const CREAM = '#FFF6E6';
  b.push().translate(-0.02, 0, 0);
  b.mat('chrome', CHROME).turn([[0.062, top], [0.062, top + 0.005, 0.002], [0.03, top + 0.012, 0.012], [0.0105, top + 0.04, 0.02], [0.0115, z0 - 0.075], [0.018, z0 - 0.066, 0.006], [0.0115, z0 - 0.057], [0.0125, z0 - 0.022, 0.012], [0.05, z0 - 0.0085, 0.012], [0.134, z0 - 0.004, 0.003], [0.139, z0 + 0.0035, 0.003], [0.132, z0 + 0.0035, 0.002], [0.126, z0, 0.003], [0, z0]], 34);
  // the slice gone: from `a` round to `c`, where the player stands
  const a = 0.95;
  const c = a + 0.72;
  const wide = TAU - (c - a);
  const steps = 34;
  b.mat('paper', CREAM, 0.42).turn([[R - 0.003, z0], [R, z0 + 0.004, 0.003], [R, z1 - 0.008], [R - 0.0035, z1 - 0.0015, 0.004], [R - 0.012, z1, 0.004], [0, z1 + 0.001]], steps, { from: c, to: a + TAU });
  // the two cut faces: sponge, cream and jam between, the icing round them
  const layers: [number, number, string][] = [[0.0005, 0.03, '#EFC36F'], [0.03, 0.0355, CREAM], [0.0355, 0.039, '#C22A3A'], [0.039, 0.064, '#F2C97A'], [0.064, 0.0685, CREAM], [0.0685, 0.092, '#EFC36F']];
  for (const [t, way] of [[a, 1], [c, -1]] as const) {
    const at = (r: number, z: number): number[] => [Math.cos(t) * r, Math.sin(t) * r, z];
    const face = (r0: number, r1: number, u0: number, u1: number): void => {
      const [p, q, s, v] = [at(r0, u0), at(r1, u0), at(r1, u1), at(r0, u1)];
      if (way > 0) b.quad(q, p, v, s);
      else b.quad(p, q, s, v);
    };
    for (const [u0, u1, col] of layers) {
      b.mat('paper', col, 0.12);
      face(0, R - 0.007, z0 + u0, z0 + u1);
    }
    b.mat('paper', CREAM, 0.4);
    face(R - 0.007, R - 0.0005, z0 + 0.001, z1 - 0.004);
    face(0, R - 0.007, z0 + 0.092, z1 + 0.0005);
  }
  // crumbs where it was
  const rnd = prng(0xcace);
  b.mat('paper', '#E8B862', 0.12);
  for (let i = 0; i < 9; i++) {
    const t = a + 0.12 + rnd() * (c - a - 0.24);
    const r = 0.03 + rnd() * 0.075;
    b.push().translate(Math.cos(t) * r, Math.sin(t) * r, z0 + 0.0015).rotate(2, rnd() * 3).box(0, 0, 0, 0.004 + rnd() * 0.004, 0.004, 0.004).pop();
  }
  // shells of icing, piped round the foot and round the top, and a rose with the cherry in it
  const shell = (t: number, r: number, z: number, s: number): void => {
    b.push().translate(Math.cos(t) * r, Math.sin(t) * r, z).rotate(2, t + Math.PI / 2);
    b.ball(0, 0, 0, s * 1.25, 6, 4, s * 0.86, s * 0.82).pop();
  };
  b.mat('paper', '#FFFBF1', 0.45);
  const N = 25;
  for (let i = 0; i < N; i++) {
    const t = c + 0.05 + ((wide - 0.1) * (i + 0.5)) / N;
    shell(t, R + 0.002, z0 + 0.0085, 0.0118);
    shell(t, R - 0.012, z1 + 0.0055, 0.0102);
  }
  const rose = (i: number): number[] => {
    const k = i / 40;
    const r = 0.024 * (1 - k * 0.72);
    return [-0.02 + Math.cos(i * 0.46) * r, -0.012 + Math.sin(i * 0.46) * r, z1 + 0.006 + 0.021 * k];
  };
  b.tube(Array.from({ length: 34 }, (_, i) => rose(i * 1.21)), 0.0078, 6);
  b.mat('enamel', '#C1121F', 1).ball(-0.02, -0.012, z1 + 0.037, 0.0145, 14, 8);
  b.mat('wood', '#5C7A2C', 0.3).tube(curve([[-0.02, -0.012, z1 + 0.049], [-0.017, -0.009, z1 + 0.066], [-0.006, -0.004, z1 + 0.084]], 4), 0.0011, 5);
  return b.pop();
}

/** New records in the jukebox's window: small ones of coloured vinyl, leaning at the foot of it (in the jukebox's frame). */
export function records(): MeshBuilder {
  const b = new MeshBuilder();
  const vinyl = ['#C8323F', '#2B8F8B', '#E9A72F', '#D94C92'];
  for (let i = 0; i < vinyl.length; i++) {
    b.push().translate(0.196, -0.222 + i * 0.148, 1.0915).rotate(1, Math.PI / 2 - 0.2);
    b.mat('plastic', vinyl[i], 0.9).turn([[0.0445, -0.0015], [0.0452, 0, 0.0008], [0.044, 0.0018], [0.0165, 0.0016]], 26);
    b.mat('paper', '#FFF4DC', 0.3).turn([[0.0168, 0.0022], [0.0035, 0.0022]], 16);
    b.mat('paper', CHOC, 0.2).push().translate(0, 0.0092, 0.0024).cap(rect(0.013, 0.0022, 0.0006, 1), 0, 0, 1).pop();
    b.pop();
  }
  return b;
}

/** The mirror ball's cap, ring and chain, up to the beam (Pass metres). */
export function ballChain(): MeshBuilder {
  const b = new MeshBuilder();
  const [x, y] = BALL_AT;
  const z = BALL_Z + BALL_R;
  b.push().translate(x, y, 0);
  b.mat('chrome', CHROME).turn([[0.036, z - 0.012], [0.036, z + 0.004, 0.003], [0.013, z + 0.012, 0.004], [0.01, z + 0.024, 0.003], [0, z + 0.025]], 16);
  // links, one across the next
  const n = Math.round((GANTRY_TOP - 0.02 - z - 0.024) / 0.019);
  const step = (GANTRY_TOP - 0.014 - z - 0.024) / n;
  for (let i = 0; i < n; i++) {
    b.push().translate(0, 0, z + 0.024 + step * (i + 0.5)).rotate(2, (i % 2) * (Math.PI / 2) + 0.4).face();
    b.tube(Array.from({ length: 8 }, (_, k) => [Math.cos((k / 8) * TAU) * 0.0062, Math.sin((k / 8) * TAU) * 0.0125, 0]), 0.0018, 4, { closed: true }).pop();
  }
  b.push().translate(0, 0, GANTRY_TOP).rotate(1, Math.PI / 2).turn([[0.0185, -0.012], [0.024, -0.009, 0.002], [0.024, 0.009, 0.002], [0.0185, 0.012]], 16).pop();
  return b.pop();
}

/** The mirror ball about its own centre: rows of small mirrors, none quite straight, on a dark ball. */
export function mirrorBall(): MeshBuilder {
  const b = new MeshBuilder();
  const rnd = prng(0x0ba11);
  const R = BALL_R;
  const tones = ['#F2F5FA', '#D9DFE8', '#C6CEDA', '#FBFCFF'];
  const rows = 15;
  for (let i = 0; i < rows; i++) {
    const up = -Math.PI / 2 + ((i + 0.5) / rows) * Math.PI;
    const n = Math.max(5, Math.round((TAU * Math.cos(up) * rows) / Math.PI));
    const high = (R * Math.PI) / rows / 2 - 0.0008;
    const wide = Math.min((R * Math.cos(up) * Math.PI) / n - 0.0008, high * 1.1);
    for (let k = 0; k < n; k++) {
      const t = ((k + (i % 2) * 0.5) / n) * TAU;
      b.push().rotate(2, t).rotate(1, -up).translate(R * 0.994, 0, 0).rotate(1, (rnd() - 0.5) * 0.1).rotate(2, (rnd() - 0.5) * 0.1);
      b.mat('chrome', tones[Math.floor(rnd() * tones.length)]);
      b.quad([0, -wide, -high], [0, wide, -high], [0, wide, high], [0, -wide, high]).pop();
    }
  }
  return b.mat('rubber', '#33363E').ball(0, 0, 0, R * 0.965, 22, 14);
}
