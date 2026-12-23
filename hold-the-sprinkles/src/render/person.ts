// The customer at Table 7 (docs/SPEC.md, "The diner": "the giant customer at Table 7 as a soft silhouette who
// sometimes lifts the mug"): an outline one would know for a person across a room, hair up in a bun, a collar, a
// jumper's sleeves, a hand round the mug, in a few close quiet colours, and no face, not even in outline: nobody in
// particular, and nothing that looks back. In front of them what stands on the table: the mug, the napkin dispenser, the ketchup and the
// mustard. The numbers of the pose and the places on the table are customer.ts's; seven.ts draws the figure, more out
// of focus than the wall behind it. No three.js here.
//
// The figure is built in the giant's own frame turned to the eye: x to the giant's left (the right of the screen), y up
// from the table's top, z toward the donut. What moves is built in a frame of its own (PART): the right arm's two
// bones along y from their upper end, the hand along y from the wrist with x toward the mug's handle, the mug along y
// from its foot with its handle toward x.

import { DISPENSER, FIGURE, MUG, leftArm, seatFrame } from './customer.ts';
import { RoomBuilder } from './roombuilder.ts';

/** The parts that move on their own, by the number written with each corner (roombuilder.ts, moving). */
export const PART = { body: 0, upperArm: 1, foreArm: 2, hand: 3, mug: 4, table: 5, mugShade: 6, head: 7 } as const;
export const PARTS = 8;
/** What the head turns about (the figure's frame): the top of the neck. */
export const NECK: readonly [number, number, number] = [0, 400, 4];

/** The figure's colours (sRGB). The sleeve and its cuff are also the giant hand's (moments.ts, ending.ts): it is the same arm. */
export const WEAR = {
  sleeve: '#967681',
  knit: '#9C7C87',
  trim: '#876B75',
  cuff: '#DDD0BF',
  collar: '#DDD0BF',
  hair: '#806457',
  band: '#A07D72',
  skin: '#BF9A88',
} as const;

type P3 = [number, number, number];
const DEG = Math.PI / 180;

/** The chest and the shoulders: half the width and half the depth at a height over the table. */
const CHEST: readonly (readonly [number, number, number])[] = [
  [-60, 146, 112],
  [40, 154, 120],
  [140, 170, 124],
  [220, 186, 112],
  [268, 190, 96],
  [298, 176, 82],
  [320, 142, 72],
  [338, 98, 62],
  [352, 62, 52],
];

function chestAt(y: number): [number, number] {
  let i = 0;
  while (i < CHEST.length - 2 && y > CHEST[i + 1][0]) i++;
  const [y0, w0, d0] = CHEST[i];
  const [y1, w1, d1] = CHEST[i + 1];
  const k = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
  return [w0 + (w1 - w0) * k, d0 + (d1 - d0) * k];
}
/** A smooth ring of the chest at height y: across and out at the angle a from the front. */
function chestRing(y: number, a: number, k = 1): P3 {
  const [w, d] = chestAt(y);
  const q = (v: number): number => Math.sign(v) * Math.pow(Math.abs(v), 2 / 2.3);
  return [w * k * q(Math.sin(a)), y, d * k * q(Math.cos(a)) - 4];
}

function body(b: RoomBuilder): void {
  b.moving(PART.body);
  // the jumper: a barrel with round shoulders
  b.of(WEAR.knit, 'matt').open(0.4, -20, 1, 210);
  b.surface(32, 18, (s, t) => chestRing(-60 + t * 412, s * Math.PI * 2));
  const mirror = (p: readonly number[]): P3 => [p[1], p[2], p[0]];
  const sh = mirror(FIGURE.shoulder);
  const wr = mirror(FIGURE.wristRest);
  const left = leftArm();
  const { o, f, r } = seatFrame();
  /** A point of the world in the figure's own frame. */
  const own = (p: readonly number[]): P3 => {
    const d = [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
    return [-(d[0] * r[0] + d[1] * r[1] + d[2] * r[2]), d[1], d[0] * f[0] + d[1] * f[1] + d[2] * f[2]];
  };
  const el = own(left.elbow);
  // the shoulders, and the left arm where it lies: the forearm along the table, the hand flat on it
  b.of(WEAR.sleeve, 'matt').open(0.6, 0, 1, 190);
  for (const side of [-1, 1]) b.ball(side * (sh[0] - 1), sh[1], sh[2], SLEEVE_TOP + 1, SLEEVE_TOP + 1, SLEEVE_TOP + 2, 16, 10);
  arm(b, sh, el, FIGURE.upper);
  b.ball(el[0], el[1], el[2], 47, 47, 47, 12, 8);
  foreArm(b, el, wr);
  // the left hand, palm down, its fingers a little apart
  b.push().at(wr[0], wr[1] - 16, wr[2]);
  b.turn(1, -9 * DEG);
  b.of(WEAR.skin, 'skin').open(0.6, 0, 1, 60);
  b.ball(0, 2, 52, 40, 20, 50, 14, 8);
  for (let i = 0; i < 4; i++) {
    const x = -27 + i * 18.5;
    const long = [68, 80, 74, 56][3 - i];
    b.bar([x, 6, 84], [x * 1.18, -8, 84 + long * 0.62], 10, 9.5, 8, true);
    b.bar([x * 1.18, -8, 84 + long * 0.62], [x * 1.26, -18, 84 + long], 9.5, 8.5, 8, true);
  }
  b.bar([-32, 0, 44], [-60, -8, 78], 12, 10, 8, true);
  b.bar([-60, -8, 78], [-66, -14, 104], 10, 9, 8, true);
  b.pop();
  // the neck, the jumper's ribbed collar and the shirt's round one over it
  b.of(WEAR.skin, 'skin').open(0.72);
  b.bar([0, 326, -8], [0, 420, 2], 47, 45, 16);
  b.of(WEAR.trim, 'matt').open(0.95);
  b.push().at(0, 340, -3).ring(0, 0, 0, 61, 10, 28).pop();
  b.of(WEAR.collar, 'matt').open(1);
  b.push().at(0, 344, -3);
  b.lathe([[62, 0], [60, 14], [52, 26], [49, 26]], 24);
  b.pop();
  for (const side of [-1, 1]) {
    b.surface(10, 8, (s, t) => {
      // a round flap lying on the chest: from the neck's front out over the collar bone
      const a = (s - 0.5) * 2;
      const x = side * (30 + a * 27);
      const drop = Math.sqrt(Math.max(0, 1 - a * a)) * (side * a > 0 ? 1 : 0.94);
      const y = 356 - 9 * Math.abs(a) - t * drop * 44;
      const [w, d] = chestAt(Math.min(y, 352));
      const z = Math.max(50 - Math.abs(x) * 0.3, d * Math.sqrt(Math.max(0.05, 1 - (x / Math.max(w, 64)) ** 2)) + 3);
      return [x, y, z + 3 + 4 * Math.sin(Math.PI * t)];
    });
  }
}

/** The sleeve's radius at the shoulder. */
const SLEEVE_TOP = 50;

/** The upper sleeve from the shoulder p to the elbow q, l long. */
function arm(b: RoomBuilder, p: P3, q: P3, l: number): void {
  b.push();
  b.along(p, q);
  b.lathe([[SLEEVE_TOP, 0], [53, l * 0.25], [51, l * 0.5], [47, l * 0.75], [47, l]], 16);
  b.pop();
}

/** The forearm from the elbow p to the wrist q: its sleeve pushed up a little, the ribbed end, the shirt's cuff, the wrist. */
function foreArm(b: RoomBuilder, p: P3, q: P3): void {
  const l = FIGURE.fore;
  b.push();
  b.along(p, q);
  b.of(WEAR.sleeve, 'matt');
  b.lathe([[47, 0], [48, l * 0.25], [45, l * 0.5], [42, l * 0.72], [43, l * 0.86]], 16);
  b.of(WEAR.trim, 'matt').can(0, l - 40, 0, 43, 15, 16);
  b.of(WEAR.cuff, 'matt').can(0, l - 26, 0, 39, 16, 16);
  b.of(WEAR.skin, 'skin').bar([0, l - 12, 0], [0, l + 12, 0], 29, 29, 12, true);
  b.pop();
}

function head(b: RoomBuilder): void {
  b.moving(PART.head);
  const [f, , y] = FIGURE.head.c;
  b.push().at(0, y, f).turn(2, 4 * DEG).turn(0, 7 * DEG);
  const RX = 80;
  const RY = 106;
  const RZ = 88;
  /** The head's own shape: a point of it out at (angle from the front toward x, height angle), k times as far out. */
  const skull = (a: number, e: number, k = 1): P3 => {
    const up = Math.sin(e);
    const out = Math.cos(e);
    const below = Math.max(0, -up);
    // full cheeks, a round chin
    const jaw = 1 - 0.2 * below ** 2 + 0.04 * Math.sin(Math.PI * Math.min(1, below / 0.7));
    const ahead = Math.max(0, Math.cos(a));
    const x = Math.sin(a) * out * RX * jaw;
    const z = Math.cos(a) * out * RZ + ahead * below * 14 - (1 - ahead) * below * 10;
    return [x * k, up * RY * k, z * k];
  };
  b.of(WEAR.skin, 'skin').open(1);
  b.surface(28, 18, (s, t) => skull(s * Math.PI * 2, (t - 0.5) * Math.PI));
  // hair: up off the neck into a bun, down over the ears, a soft fringe swept to one side
  b.of(WEAR.hair, 'gloss', 0.3).open(1);
  const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
  /** How low the hair comes at an angle round the head, as a height angle: the parting on the giant's left. */
  const line = (a: number): number => {
    const q = wrap(a) / DEG;
    const at = [[-180, -34], [-128, -32], [-74, -36], [-62, -28], [-50, 4], [-38, 24], [-10, 35], [14, 43], [22, 45], [36, 36], [50, 10], [62, -28], [74, -36], [128, -32], [180, -34]];
    let i = 0;
    while (i < at.length - 2 && q > at[i + 1][0]) i++;
    const k = (q - at[i][0]) / (at[i + 1][0] - at[i][0]);
    return (at[i][1] + (at[i + 1][1] - at[i][1]) * k) * DEG;
  };
  b.surface(56, 14, (s, t) => {
    const a = s * Math.PI * 2;
    const lo = line(a);
    const e = lo + (Math.PI / 2 - lo) * t;
    const q = wrap(a);
    const lift = Math.max(0, Math.sin(e));
    // full at the edge already, higher over the swept side, locks running up to the bun, a dip at the parting
    const part = Math.exp(-(((q - 0.32) / 0.13) ** 2)) * (1 - t);
    const thick = Math.min(1, t * 7 + 0.25) * (0.1 + 0.07 * lift + 0.05 * Math.exp(-(((q + 0.5) / 0.7) ** 2)) + 0.018 * Math.sin(a * 13) * (1 - t)) - 0.05 * part;
    return skull(a, e, 1.012 + thick);
  });
  b.push().at(-3, RY * 1.13, -14).turn(0, -12 * DEG);
  b.of(WEAR.band, 'matt').ring(0, 4, 0, 27, 11, 22);
  b.of(WEAR.hair, 'gloss', 0.3);
  b.surface(26, 14, (s, t) => {
    const a = s * Math.PI * 2;
    const e = (t - 0.5) * Math.PI;
    const w = 1 + 0.045 * Math.sin(a * 3 + e * 5);
    return [Math.sin(a) * Math.cos(e) * 47 * w, 40 + Math.sin(e) * 37 * w, Math.cos(a) * Math.cos(e) * 46 * w];
  });
  b.pop();
  b.pop();
}

function movingArm(b: RoomBuilder): void {
  b.of(WEAR.sleeve, 'matt').open(0.55, 0, 1, 180);
  b.open(1);
  b.moving(PART.upperArm);
  arm(b, [0, 0, 0], [0, FIGURE.upper, 0], FIGURE.upper);
  b.ball(0, FIGURE.upper, 0, 47, 47, 47, 12, 8);
  b.moving(PART.foreArm);
  foreArm(b, [0, 0, 0], [0, FIGURE.fore, 0]);
  // the hand: a loose fist about the mug's handle, thumb on top (z runs down the giant's hand toward the little finger)
  b.moving(PART.hand);
  b.of(WEAR.skin, 'skin');
  b.ball(-6, 50, 0, 21, 52, 38, 14, 9);
  for (let i = 0; i < 4; i++) {
    const z = -27 + i * 18;
    const r = [10, 10.5, 10, 9][i];
    b.bar([-10, 84, z], [8, 112, z], r + 1, r, 8, true);
    b.bar([8, 112, z], [30, 104, z], r, r, 8, true);
    b.bar([30, 104, z], [34, 82, z], r, r - 1, 8, true);
  }
  b.bar([-4, 34, -34], [10, 66, -44], 13, 11.5, 8, true);
  b.bar([10, 66, -44], [22, 92, -40], 11.5, 10, 8, true);
}

/** The mug (white, a cherry stripe, black coffee in it), its handle toward x. */
function mug(b: RoomBuilder): void {
  const { radius: r, height: h, handleR } = MUG;
  b.moving(PART.mug).open(1);
  b.of('#F3EADA', 'gloss', 0.9);
  b.lathe([[0, 0], [r - 6, 0], [r - 1, 5], [r, 14], [r, h - 5], [r - 2, h], [r - 5, h], [r - 6, h - 6], [r - 6, h - 16]], 28);
  b.of('#B9786C', 'gloss', 0.9);
  b.lathe([[r + 0.6, h - 34], [r + 0.6, h - 20]], 28);
  b.of('#5A4032', 'gloss', 1);
  b.disc(0, h - 13, 0, r - 5, 24);
  b.of('#F3EADA', 'gloss', 0.9);
  b.push().at(r - 2, h * 0.5, 0).turn(0, 90 * DEG);
  b.ring(0, 0, 0, 25, handleR + 1.6, 18, Math.PI, -Math.PI / 2);
  b.pop();
}

/** A soft round shadow on the table: darkest in the middle, nothing at its rim. */
function shadow(b: RoomBuilder, x: number, z: number, rx: number, rz: number, k: number, y: number): void {
  b.of('#000000', 'shade', k);
  b.surface(20, 2, (s, t) => {
    const a = s * Math.PI * 2;
    return [x + Math.sin(a) * rx * (1 - t), y, z + Math.cos(a) * rz * (1 - t)];
  }, (_, t) => t);
}

/** What stands on the table: the napkin dispenser, the ketchup, the mustard, and the soft shadows under everything there. */
function table(b: RoomBuilder): void {
  b.moving(PART.body);
  shadow(b, 0, 210, 330, 300, 0.5, 0.4);
  b.moving(PART.mugShade);
  shadow(b, 0, 0, 74, 74, 0.55, 0.8);
  b.moving(PART.table);
  shadow(b, -DISPENSER.at[1], DISPENSER.at[0], 130, 110, 0.6, 0.6);
  shadow(b, -676, 332, 100, 74, 0.5, 0.5);
  b.moving(PART.table).open(1);
  const { at, half, height: h } = DISPENSER;
  b.push().at(-at[1], at[2], at[0]);
  const [d, w] = half;
  b.of('#C9CED6', 'chrome');
  // (rounded over the top, as a loaf is)
  const profile: [number, number][] = [[-d, 0], [-d, h - 34]];
  for (let i = 1; i < 8; i++) profile.push([-d * Math.cos((i / 8) * Math.PI), h - 34 + 34 * Math.sin((i / 8) * Math.PI)]);
  profile.push([d, h - 34], [d, 0]);
  b.surface(1, profile.length - 1, (s, t) => {
    const p = profile[Math.round(t * (profile.length - 1))];
    return [-w + s * 2 * w, p[1], -p[0]];
  });
  for (const x of [-w, w]) b.surface(profile.length - 1, 1, (s, t) => {
    const p = profile[Math.round(s * (profile.length - 1))];
    return [x, x < 0 === t > 0.5 ? 0 : p[1], p[0]];
  });
  b.of('#6E7680', 'matt').box(-w * 0.78, w * 0.78, 22, h - 40, d - 1, d + 1.5);
  b.of('#FBFAF4', 'matt').box(-w * 0.62, w * 0.62, 30, h - 48, d + 1, d + 6);
  b.quad([-w * 0.3, 62, d + 6], [w * 0.34, 58, d + 6], [w * 0.2, 96, d + 24], [-w * 0.18, 100, d + 24]);
  b.pop();
  // squeeze bottles, a shaker
  const bottle = (x: number, z: number, hex: string): void => {
    b.of(hex, 'gloss', 0.7);
    b.push().at(x, 0, z).lathe([[0, 0], [30, 0], [32, 8], [32, 118], [26, 134], [12, 142], [9, 148], [4, 186], [0, 187]], 16).pop();
  };
  bottle(-640, 318, '#C4626A');
  bottle(-716, 344, '#DDB868');
  b.of('#EFF3F2', 'gloss', 0.9);
  b.push().at(-596, 0, 392).lathe([[0, 0], [21, 0], [18, 58]], 12).pop();
  b.of('#C9CED6', 'chrome');
  b.push().at(-596, 58, 392).lathe([[19, 0], [18, 14], [9, 24], [0, 25]], 12).pop();
}

/** The figure, then the mug and the things on the table, as geometry; `figure`: how many of the indices are the figure's. */
export function buildPerson(): { model: RoomBuilder; figure: number } {
  const b = new RoomBuilder(9000, 40000);
  body(b);
  head(b);
  movingArm(b);
  const figure = b.indices;
  mug(b);
  table(b);
  return { model: b, figure };
}
