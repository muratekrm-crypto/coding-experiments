import { arc, ell, flipX, pathOf, poly, rrect, type Painter, type Pts } from '../../render/ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../render/palette.ts';

/**
 * The parts of the garage, drawn one by one. `hang`: as it hangs on its hook. The hook is the origin; the part fits into HANG.
 * `bolt`: as it sits on the bus, in the units of the bus, round the anchor. Left out = the hanging picture without its string.
 */
export type Box = readonly [number, number, number, number];
export const HANG: Box = [-68, -8, 70, 126];

/** Where and how a part sits on the bus. */
export interface Bolt {
  /** Another anchor than the slot of the data, where that one is no good place for this picture. */
  anchor?: string;
  box: Box;
  draw: (p: Painter) => void;
  /** Turns with the metal. Default true. */
  turn?: boolean;
  /** Swings from its anchor, as things on strings do. */
  swing?: boolean;
  /** Behind the people. */
  behind?: boolean;
}

export interface PartPicture {
  hang: (p: Painter) => void;
  /** null: the bus or the hand themselves change, nothing is bolted on. */
  bolt: Bolt | null;
}

const L = 6.5;
const M = 4.8;
const F = 3.2;
export const WOOD = mix(mix(SUNFLOWER, TOMATO, 0.5), INK, 0.2);
const DEEP = mix(TURQUOISE, INK, 0.4);
const MINT = mix(TURQUOISE, PAPER, 0.58);
const TIN = mix(PAPER, TURQUOISE, 0.34);
const DEEP_RED = mix(TOMATO, INK, 0.36);
const GOLD = mix(SUNFLOWER, TOMATO, 0.3);
const STRAW = mix(SUNFLOWER, PAPER, 0.45);
const COAL = mix(INK, PINK, 0.2);
const GLASS = mix(PAPER, TURQUOISE, 0.2);
const TEA = mix(TOMATO, INK, 0.18);

const within = (p: Painter, shape: Pts, draw: () => void): void => {
  p.g.save();
  p.g.clip(pathOf(shape));
  draw();
  p.g.restore();
};
/** A rod or rope with an ink edge. */
const rod = (p: Painter, s: Pts, w: number, color: number, edge = L): void => void p.line(s, w + edge, { ends: [1, 1], uneven: 0.06 }).line(s, w - edge * 0.35, { ends: [1, 1], uneven: 0.06, color });
/** The loop of string that holds a part on its hook, tied at the given places. */
const string = (p: Painter, ...to: number[]): void => {
  for (let i = 0; i < to.length; i += 2) p.line([0, 0, to[i]! * 0.55, to[i + 1]! * 0.42, to[i]!, to[i + 1]!], 3.6, { ends: [1, 1] });
  p.line(arc(0, 1, 5, 6, 0, Math.PI * 2, 9), 3.2, { ends: [1, 1] });
};
const coin = (p: Painter, x: number, y: number, r: number, squash = 1): void => {
  p.solid(ell(x, y, r, r * squash), SUNFLOWER, M - 0.6, { shade: 0.4, slip: 0.3 });
  if (squash > 0.7) p.line(ell(x, y, r * 0.55, r * 0.55 * squash), 1.8, { closed: true, color: GOLD, press: 0 });
};
const shine = (p: Painter, s: Pts, w = F): void => void p.line(s, w, { color: PAPER, ends: [0.3, 0.3] });

// ------------------------------------------------------------------------------------------------------------------------ body

const bench = (p: Painter): void => {
  // Seat and back of the old bench, legs up when it is tied to the roof.
  for (const x of [-34, 36]) rod(p, [x, 88, x - 2, 112], 7, TIN, 5.5);
  p.solid([-54, 32, -44, 27, 40, 24, 50, 30, 52, 58, 46, 66, -46, 68, -54, 62], DEEP_RED, L, { shade: 0.5 });
  p.solid([-56, 74, -50, 68, 50, 66, 58, 72, 58, 86, 50, 92, -50, 93, -57, 86], DEEP_RED, L, { shade: 0.6 });
  p.line([-40, 37, 0, 34, 38, 34], F, { color: PINK, ends: [0.4, 0.4] }).line([-42, 76, 0, 74, 44, 74], F, { color: PINK, ends: [0.4, 0.4] });
  for (const x of [-18, 16]) p.line([x, 28, x + 1, 64], F, { ends: [0.7, 0.7] });
};

const suitcase = (p: Painter, x: number, y: number, s: number, color: number): void => {
  const box = rrect(x, y, 56 * s, 38 * s, 7);
  p.line([x + 18 * s, y, x + 20 * s, y - 9 * s, x + 36 * s, y - 9 * s, x + 38 * s, y], M, { ends: [1, 1] });
  p.solid(box, color, M + 0.6, { shade: 0.6 });
  for (const k of [12, 42]) p.line([x + k * s, y + 2, x + k * s, y + 36 * s], 7 * s, { color: SUNFLOWER, ends: [1, 1] }).line([x + (k - 4) * s, y + 2, x + (k - 4) * s, y + 36 * s], 2, { ends: [1, 1] }).line([x + (k + 4) * s, y + 2, x + (k + 4) * s, y + 36 * s], 2, { ends: [1, 1] });
  p.line(box, M + 0.6, { closed: true });
};

const rails = (p: Painter, half: number, y: number, bow: number): void => {
  const up = (x: number): number => y + bow * (x / half) ** 2;
  for (const k of [-0.92, -0.32, 0.32, 0.92]) rod(p, [half * k, up(half * k) + 18, half * k, up(half * k) - 14], 5, PAPER, 5);
  for (const d of [-14, 4]) rod(p, [-half, up(half) + d, 0, y + d, half, up(half) + d], 5, PAPER, 5);
};

const bellows = (p: Painter, x0: number, x1: number, y0: number, y1: number, n: number, bow = 0): void => {
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const [a, b] = [x0 + i * w, x0 + (i + 1) * w];
    const k = (u: number): number => bow * Math.sin(((u - x0) / (x1 - x0)) * Math.PI);
    p.solid([a, y0 + 5 - k(a), a, y0 + 5 - k(a), (a + b) / 2, y0 - 4 - k((a + b) / 2), b, y0 + 5 - k(b), b, y0 + 5 - k(b), b, y1 - 5 + k(b), b, y1 - 5 + k(b), (a + b) / 2, y1 + 4 + k((a + b) / 2), a, y1 - 5 + k(a), a, y1 - 5 + k(a)], i % 2 ? PAPER : PINK, F + 0.8, { shade: 0.5, slip: 0.4 });
  }
};

// ------------------------------------------------------------------------------------------------------------------------ small things

const eyeBead = (p: Painter, x: number, y: number, r: number): void => {
  p.solid(ell(x, y, r, r * 1.04), TURQUOISE, L, { shade: 0.5 });
  p.fill(ell(x, y - r * 0.02, r * 0.62), PAPER, { slip: 0.3, under: null }).fill(ell(x, y - r * 0.02, r * 0.4), mix(TURQUOISE, PAPER, 0.35), { slip: 0, under: null }).blot(ell(x, y - r * 0.02, r * 0.2));
  shine(p, arc(x, y, r * 0.78, r * 0.8, 3.5, 4.3, 5), F + 0.6);
};

const nazar = (p: Painter, y: number): void => {
  p.solid(ell(0, y + 14, 7), SUNFLOWER, F + 0.4, { shade: 0.2, slip: 0.3 });
  eyeBead(p, 0, y + 50, 29);
  for (const [x, dy] of [[-17, 86], [0, 90], [17, 86]] as const) {
    p.line([x * 0.7, y + 74, x, y + dy], F, { ends: [1, 1] });
    p.solid(ell(x, y + dy, 6), x ? PINK : TOMATO, F, { shade: 0.2, slip: 0.3 });
    const t = [x - 4, y + dy + 6, x + 4, y + dy + 6, x + 7, y + dy + 26, x + 7, y + dy + 26, x, y + dy + 23, x - 7, y + dy + 26, x - 7, y + dy + 26];
    p.solid(t, x ? SUNFLOWER : TOMATO, F, { shade: 0.3, slip: 0.3 });
  }
};

const gum = (p: Painter): void => {
  // Sticks look out at the top; a leaf instead of a brand.
  for (const [x, h, c] of [[-20, 20, STRAW], [-2, 30, PAPER], [17, 16, STRAW]] as const) p.solid([x - 9, 50, x - 9, 50, x - 9, 46 - h, x - 9, 46 - h, x + 9, 44 - h, x + 9, 44 - h, x + 9, 50, x + 9, 50], c, M, { shade: 0.3, slip: 0.4 });
  const pack = [-40, 44, -40, 44, 40, 40, 40, 40, 42, 104, 42, 104, -38, 108, -38, 108];
  p.solid(pack, TURQUOISE, L, { shade: 0.55 });
  within(p, pack, () => void p.fill([-46, 54, -46, 54, 46, 49, 46, 49, 46, 58, 46, 58, -46, 63, -46, 63], PAPER, { under: null, slip: 0.3 }).fill([-46, 94, -46, 94, 46, 89, 46, 89, 46, 97, 46, 97, -46, 102, -46, 102], PAPER, { under: null, slip: 0.3 }));
  const leaf = [-24, 80, -10, 66, 10, 65, 26, 74, 12, 88, -10, 89];
  p.solid(leaf, MINT, M, { shade: 0.3, slip: 0.4 }).line([-24, 80, 0, 78, 20, 75], F, { ends: [0.8, 0.3] }).line([-4, 78, 2, 70], 2.4, { ends: [0.8, 0.3] }).line([2, 78, 8, 85], 2.4, { ends: [0.8, 0.3] });
  p.line(pack, L, { closed: true });
};

const glove = (p: Painter): void => {
  // Hangs by its cuff, fingers down.
  const s = [-20, 44, -30, 60, -46, 62, -53, 74, -46, 82, -32, 80, -30, 96, -24, 113, -13, 112, -11, 98, -8, 117, 3, 122, 10, 114, 10, 98, 15, 113, 25, 113, 28, 102, 26, 80, 27, 58, 20, 44];
  p.solid(s, PAPER, L, { shade: 0.5 });
  p.line([-11, 98, -10, 86], F, { ends: [1, 0.3] }).line([10, 98, 9, 85], F, { ends: [1, 0.3] });
  for (const x of [-8, 1, 10]) p.line([x, 62, x, 73], F, { ends: [0.4, 0.5] });
  p.solid([-24, 20, -24, 20, 24, 18, 24, 18, 27, 38, -26, 40], DEEP, L, { shade: 0.5 });
  p.solid(rrect(-27, 35, 55, 14, 6), TOMATO, M + 0.6, { shade: 0.4 });
  p.blot(ell(-12, 28, 2.6), SUNFLOWER).blot(ell(-2, 27.6, 2.6), SUNFLOWER);
};

const horn = (p: Painter): void => {
  // Points to the left, its grip below. About 104 × 70, middle of the grip at the origin.
  p.solid([-6, 8, 8, 8, 12, 36, 4, 42, -8, 40], COAL, M, { shade: 0 });
  p.solid([34, -14, 34, -14, 50, -16, 54, 0, 50, 16, 34, 14, 34, 14], SUNFLOWER, M, { shade: 0.5 });
  const cone = [-48, -36, -48, -36, -20, -20, 8, -13, 36, -11, 36, -11, 36, 11, 36, 11, 8, 14, -20, 21, -48, 37, -48, 37];
  p.solid(cone, TOMATO, L, { shade: 0.6 });
  p.line([-18, -20, -14, 0, -18, 20], 7, { color: PAPER, ends: [1, 1] });
  p.solid(ell(-49, 0, 12, 38), PAPER, L, { shade: 0.5 }).solid(ell(-48, 0, 5, 18), COAL, F, { shade: 0, slip: 0 });
  shine(p, [-8, -10, 14, -7, 28, -6]);
};

const teaGlass = (p: Painter, x: number, y: number, s = 1): void => {
  const g = [-12, -32, -12, -32, 12, -32, 12, -32, 7, -17, 11, -5, 7, 0, -7, 0, -11, -5, -7, -17].map((v, i) => (i % 2 ? y + v * s : x + v * s));
  p.solid(ell(x, y + 1, 18 * s, 5 * s), PAPER, F, { shade: 0.3, slip: 0.3 });
  p.fill(g, GLASS, { slip: 0 });
  within(p, g, () => void p.fill([x - 20 * s, y - 24 * s, x - 20 * s, y - 24 * s, x + 20 * s, y - 24 * s, x + 20 * s, y - 24 * s, x + 20 * s, y + 4, x + 20 * s, y + 4, x - 20 * s, y + 4, x - 20 * s, y + 4], TEA, { slip: 0, under: null }));
  p.line(g, F + 1, { closed: true });
  shine(p, [x - 6 * s, y - 20 * s, x - 3 * s, y - 13 * s], 2.6);
};

const teaTray = (p: Painter): void => {
  // The hanging tray of the tea boy: three chains, two glasses, a bowl of sugar.
  for (const x of [-46, 0, 46]) p.line([0, 14, x * 0.6, 48, x, 88], F + 0.6, { ends: [1, 1] });
  p.line(arc(0, 8, 8, 8, 0, Math.PI * 2, 11), M, { ends: [1, 1] });
  p.solid(ell(0, 95, 54, 13), SUNFLOWER, L, { shade: 0.5 });
  p.line(arc(0, 94, 42, 8, Math.PI, Math.PI * 2, 9), 2.4, { color: GOLD, ends: [0.6, 0.6] });
  teaGlass(p, -23, 92, 1.05);
  teaGlass(p, 20, 94, 1.05);
  p.line([-26, 50, -30, 42, -24, 35, -28, 28], F, { ends: [0.3, 0.2] }).line([18, 52, 14, 44, 20, 37, 16, 30], F, { ends: [0.3, 0.2] });
};

const plunger = (p: Painter): void => {
  // Handle up, rubber down.
  rod(p, [0, 14, 1, 40, 0, 76], 9, WOOD, L);
  p.solid(ell(0, 14, 9, 7), WOOD, M, { shade: 0.3 });
  const cup = [-10, 70, 0, 66, 10, 70, 16, 82, 34, 92, 42, 110, 42, 110, 38, 116, 0, 120, -38, 116, -42, 110, -42, 110, -34, 92, -16, 82];
  p.solid(cup, TOMATO, L, { shade: 0.6 });
  p.line([-39, 109, 0, 113, 39, 109], F, { ends: [0.6, 0.6] });
  shine(p, [-25, 97, -17, 90, -9, 86], F + 0.8);
};

const jar = (p: Painter, y = 0): void => {
  const g = [-26, 34, -26, 34, 26, 34, 26, 34, 34, 48, 36, 78, 33, 104, 24, 111, -24, 111, -33, 104, -36, 78, -34, 48].map((v, i) => (i % 2 ? v + y : v));
  p.fill(g, GLASS, { slip: 0.4 });
  within(p, g, () => {
    for (const [cx, cy] of [[-22, 101], [2, 103], [24, 100], [-10, 91], [14, 90], [-24, 84], [3, 80], [25, 82]] as const) coin(p, cx, cy + y, 11.5, 0.8);
  });
  p.line(g, L, { closed: true });
  p.solid(rrect(-29, 24 + y, 58, 13, 5), TOMATO, M, { shade: 0.4 });
  shine(p, [-26, 52 + y, -28, 66 + y, -27, 78 + y], F + 0.8);
  // A heart says what the jar is for.
  const h = [0, 66, -11, 54, -5, 47, 0, 52, 5, 47, 11, 54].map((v, i) => (i % 2 ? v + y + 3 : v));
  p.fill(h, PINK, { under: null, slip: 0.3 }).line(h, F, { closed: true });
};

const door = (p: Painter): void => {
  for (const k of [-1, 1]) {
    const f = (s: number[]): number[] => (k > 0 ? s : flipX(s));
    p.solid(f([3, 28, 3, 28, 42, 24, 52, 32, 54, 70, 52, 112, 52, 112, 3, 116, 3, 116]), TOMATO, L, { shade: k > 0 ? 0.6 : 0.3 });
    p.solid(f([11, 38, 11, 38, 38, 35, 43, 40, 43, 62, 43, 62, 11, 64, 11, 64]), MINT, M, { shade: 0.3, slip: 0.4 });
    // Arrows: this way and that way.
    p.line(f([10, 90, 34, 89]), 7, { color: PAPER, ends: [1, 1] });
    p.fill(f(poly(32, 78, 48, 89, 32, 100)), PAPER, { under: null, slip: 0.2 });
  }
};

const accordion = (p: Painter): void => {
  bellows(p, -30, 32, 36, 96, 6, 5);
  p.solid(rrect(-56, 32, 28, 70, 7), TOMATO, L, { shade: 0.5 });
  for (let j = 0; j < 4; j++) for (const x of [-48, -37]) p.fill(ell(x, 46 + j * 14, 3.6), PAPER, { slip: 0, under: null }).line(ell(x, 46 + j * 14, 3.8), 2, { closed: true, press: 0 });
  p.solid(rrect(30, 30, 28, 74, 7), TOMATO, L, { shade: 0.6 });
  p.solid([44, 38, 44, 38, 58, 38, 58, 38, 58, 97, 58, 97, 44, 97, 44, 97], PAPER, M, { shade: 0.2, slip: 0.3 });
  for (let j = 1; j < 5; j++) p.line([45, 38 + j * 12, 57, 38 + j * 12], 2.4, { ends: [1, 1] });
  for (let j = 1; j < 5; j++) p.line([44, 38 + j * 12, 51, 38 + j * 12], 5.4, { ends: [1, 1] });
};

const oilCan = (p: Painter): void => {
  p.line([16, 40, 34, 34, 40, 18, 52, 12], L + 4, { ends: [1, 0.9] }).line([16, 40, 34, 34, 40, 18, 52, 12], 4, { ends: [1, 0.9], color: STRAW });
  const can = [-34, 44, -34, 44, -28, 34, 22, 32, 28, 42, 28, 42, 30, 110, 30, 110, 24, 115, -30, 116, -36, 111, -36, 111];
  p.solid(can, SUNFLOWER, L, { shade: 0.55 });
  p.line([-34, 44, -4, 46, 28, 43], F, { ends: [1, 1] });
  p.solid([-14, 33, -12, 21, 4, 20, 6, 32], TOMATO, M, { shade: 0.3 });
  // An olive branch.
  p.line([-20, 104, -8, 84, 10, 62], F + 0.6, { ends: [0.8, 0.3] });
  for (const [x, y, r] of [[-20, 82, -0.9], [-6, 98, 0.3], [-4, 66, -1.1], [14, 80, 0.2]] as const) p.fill(ell(x, y, 11, 5, r), DEEP, { under: null, slip: 0.2 });
  p.solid(ell(8, 95, 8, 9.5, 0.3), DEEP, F, { shade: 0.3, slip: 0.2 }).solid(ell(-13, 70, 7, 8.5, 0.3), DEEP, F, { shade: 0.3, slip: 0.2 });
  // The drop.
  p.solid([54, 20, 60, 32, 56, 39, 50, 39, 47, 32], STRAW, F + 0.4, { shade: 0.2, slip: 0.3 });
};

const torch = (p: Painter): void => {
  // A sheet of tin, half joined on, and the flame that does it.
  const tin = [-52, 60, -52, 60, 8, 56, 8, 56, 10, 112, 10, 112, -50, 116, -50, 116];
  p.solid(tin, MINT, L, { shade: 0.5 });
  for (const [x, y] of [[-43, 69], [-42, 106]] as const) p.fill(ell(x, y, 3.4), PAPER, { slip: 0 }).line(ell(x, y, 3.4), 2.2, { closed: true, press: 0 });
  // The width of a hand: a painted measure.
  p.line([-34, 100, -4, 98], F, { color: TOMATO, ends: [1, 1] }).line([-34, 93, -34, 106], F, { color: TOMATO, ends: [1, 1] }).line([-4, 91, -4, 105], F, { color: TOMATO, ends: [1, 1] });
  for (let i = 0; i < 6; i++) p.solid(ell(10 + (i % 2 ? 2 : -2), 60 + i * 10.4, 7, 5.6), GOLD, F, { shade: 0.3, slip: 0.2 });
  rod(p, [22, 14, 40, 30, 42, 50], 9, DEEP, M + 1);
  p.solid([31, 48, 53, 46, 50, 58, 36, 60], SUNFLOWER, M, { shade: 0.4 });
  const flame = [35, 60, 49, 58, 47, 72, 36, 84, 20, 94, 20, 94, 26, 76];
  p.fill(flame, SUNFLOWER).line(flame, M, { closed: true }).fill([37, 62, 45, 61, 42, 72, 30, 84, 30, 84, 33, 72], PAPER, { under: null, slip: 0.2 });
  for (const [a, b, c, d] of [[56, 76, 64, 72], [54, 88, 63, 92], [42, 98, 47, 107]] as const) p.line([a, b, c, d], F + 0.4, { ends: [0.9, 0.3] });
};

const lid = (p: Painter): void => {
  p.solid(rrect(-50, 34, 102, 74, 20), TOMATO, L, { shade: 0.6 });
  p.line(rrect(-39, 45, 80, 52, 13), F, { closed: true, press: 0, color: PAPER });
  for (const [x, y] of [[-33, 50], [35, 50], [-33, 92], [35, 92]] as const) p.fill(ell(x, y, 3), PAPER, { slip: 0 });
  // A wheel as on submarines.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI + 0.3;
    p.line([1 + Math.cos(a) * 19, 71 + Math.sin(a) * 19, 1 - Math.cos(a) * 19, 71 - Math.sin(a) * 19], L, { ends: [1, 1] });
  }
  p.line(ell(1, 71, 19), 10, { closed: true, press: 0, uneven: 0.05 }).line(ell(1, 71, 19), 3.8, { closed: true, press: 0, uneven: 0.05, color: SUNFLOWER });
  p.solid(ell(1, 71, 5.5), SUNFLOWER, F, { shade: 0, slip: 0 });
  for (const x of [-26, 28]) p.solid(rrect(x - 8, 24, 16, 17, 4), TIN, M, { shade: 0.3, slip: 0.3 });
};

const tray = (p: Painter): void => {
  p.solid([-58, 62, -58, 62, 58, 58, 58, 58, 52, 108, 52, 108, -52, 112, -52, 112], WOOD, L, { shade: 0.55 });
  p.solid([-58, 62, -58, 62, -44, 48, 46, 45, 58, 58, 58, 58], mix(WOOD, INK, 0.35), M, { shade: 0, slip: 0 });
  for (const [x, n] of [[-34, 3], [-11, 5], [12, 4], [34, 2]] as const) for (let i = 0; i < n; i++) coin(p, x + (i % 2) * 2, 60 - i * 7, 11, 0.42);
  p.line([-58, 63, 0, 62, 58, 59], L, { ends: [1, 1] });
  for (const x of [-20, 2, 24]) p.line([x, 66, x + 1, 108], F, { ends: [0.8, 0.8] });
  p.line([-50, 90, 0, 89, 50, 86], F, { color: SUNFLOWER, ends: [0.5, 0.5] });
};

const board = (p: Painter, half: number, y: number): void => {
  // The step along the side, with whoever is already standing on it.
  for (const x of [-half * 0.72, half * 0.72]) rod(p, [x, y - 34, x, y + 4], 6, TIN, M + 0.6);
  p.solid([-half, y, -half, y, half, y - 2, half, y - 2, half - 3, y + 16, half - 3, y + 16, -half + 3, y + 18, -half + 3, y + 18], WOOD, L, { shade: 0.5 });
  for (let x = -half + 16; x < half - 8; x += 17) p.line([x, y + 4, x + 5, y + 13], F, { ends: [0.8, 0.8] });
};
const shoe = (p: Painter, x: number, y: number, color: number, sock: number): void => {
  p.line([x - 6, y - 26, x - 6, y - 10], 12, { ends: [1, 1] }).line([x - 6, y - 26, x - 6, y - 10], 6, { ends: [1, 1], color: sock });
  p.solid([x - 14, y, x - 14, y, x - 14, y - 11, x - 4, y - 14, x + 6, y - 8, x + 15, y - 5, x + 16, y, x + 16, y], color, M, { shade: 0.3, slip: 0.4 });
};

const braces = (p: Painter): void => {
  for (const k of [-1, 1]) {
    const s = [k * 22, 24, k * 16, 52, k * -10, 76, k * -22, 98];
    rod(p, s, 13, TURQUOISE, L);
    p.line(s, 3.4, { color: SUNFLOWER, ends: [1, 1] });
  }
  p.solid(ell(0, 66, 10, 9), WOOD, M, { shade: 0.3 });
  for (const x of [-22, 22]) {
    p.solid(rrect(x - 11, 94, 22, 13, 3), SUNFLOWER, M, { shade: 0.4 });
    p.solid([x - 8, 107, x + 8, 107, x + 6, 121, x - 6, 121], TIN, M, { shade: 0.3 });
    p.solid(rrect(x - 11, 18, 22, 11, 3), SUNFLOWER, M, { shade: 0.4 });
  }
};

// ----------------------------------------------------------------------------------------------- further ones of the design's list

const goat = (p: Painter): void => {
  // Hangs in a sling and does not mind.
  p.solid([-46, 60, -30, 48, 14, 50, 26, 62, 26, 84, 14, 94, -32, 94, -46, 82], PAPER, L, { shade: 0.5 });
  for (const x of [-34, -20, 4, 17]) rod(p, [x, 90, x + 1, 112], 5, PAPER, M);
  p.line([-46, 64, -56, 54, -54, 46], M + 2, { ends: [1, 0.4] });
  p.solid([14, 50, 20, 36, 34, 30, 50, 36, 60, 48, 56, 58, 40, 62, 28, 68], PAPER, L, { shade: 0.3 });
  p.line([26, 34, 20, 20, 8, 14], 9, { ends: [1, 0.3] }).line([26, 34, 21, 22, 11, 16], 3.6, { ends: [1, 0.3], color: WOOD }).line([36, 31, 34, 17, 24, 8], 9, { ends: [1, 0.3] }).line([36, 31, 34, 19, 27, 11], 3.6, { ends: [1, 0.3], color: WOOD });
  p.solid([20, 42, 6, 40, 2, 48, 14, 52], PINK, M, { shade: 0.2, slip: 0.4 });
  p.fill(ell(40, 43, 6, 7), PAPER, { slip: 0 }).line(ell(40, 43, 6, 7), F, { closed: true, press: 0 }).blot(ell(42, 44, 2.6)).blot(ell(56, 48, 2)).line([46, 57, 54, 54], F, { ends: [0.5, 0.6] });
  p.solid([36, 62, 46, 61, 44, 78, 44, 78], STRAW, F, { shade: 0.2, slip: 0.3 });
  p.solid([-24, 48, -10, 46, -8, 96, -22, 96], TOMATO, M, { shade: 0.4 });
};

const disco = (p: Painter): void => {
  const s = ell(0, 72, 41);
  p.fill(s, MINT);
  within(p, s, () => {
    const c = [PAPER, PINK, MINT, SUNFLOWER, TURQUOISE, PAPER, MINT, DEEP];
    for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) {
      const y = 34 + j * 11.5;
      const w = Math.sqrt(Math.max(0, 1 - ((y + 5 - 72) / 42) ** 2)) * 42;
      const x = (k: number): number => Math.sin((k / 7 - 0.5) * Math.PI) * w;
      p.fill(poly(x(i), y, x(i + 1), y, x(i + 1), y + 11.5, x(i), y + 11.5), c[(i * 3 + j * 5) % 8]!, { slip: 0, under: null });
    }
    for (let j = 1; j < 7; j++) p.line([-42, 33 + j * 11.5, 0, 35 + j * 11.5, 42, 33 + j * 11.5], 2.4, { ends: [1, 1] });
    for (let i = 1; i < 7; i++) {
      const k = Math.sin((i / 7 - 0.5) * Math.PI) * 42;
      p.line([k * 0.3, 32, k, 72, k * 0.3, 112], 2.4, { ends: [1, 1] });
    }
  });
  p.line(s, L, { closed: true }).solid(rrect(-8, 22, 16, 13, 4), SUNFLOWER, M, { shade: 0.3 });
  for (const [x, y] of [[-48, 42], [50, 60]] as const) p.fill([x, y - 13, x + 3, y - 3, x + 13, y, x + 3, y + 3, x, y + 13, x - 3, y + 3, x - 13, y, x - 3, y - 3], PAPER, { slip: 0 }).line([x, y - 13, x + 3, y - 3, x + 13, y, x + 3, y + 3, x, y + 13, x - 3, y + 3, x - 13, y, x - 3, y - 3], F, { closed: true, press: 0 });
};

const shoehorn = (p: Painter): void => {
  const s = [-11, 24, 0, 18, 11, 24, 12, 52, 22, 78, 24, 100, 12, 117, 0, 120, -12, 117, -24, 100, -22, 78, -12, 52];
  p.solid(s, SUNFLOWER, L, { shade: 0.55 });
  p.line([-12, 104, -14, 86, -4, 60, 0, 44], F, { ends: [0.4, 0.3], color: GOLD }).line([12, 104, 14, 86, 4, 60, 0, 44], F, { ends: [0.4, 0.3], color: GOLD });
  p.solid(ell(0, 30, 4.6), PAPER, F, { shade: 0, slip: 0 });
  shine(p, [-15, 86, -16, 98, -10, 108], F + 0.8);
};

const whistle = (p: Painter): void => {
  p.line([0, 6, -30, 26, -34, 52, -14, 62], M + 2, { ends: [1, 1] }).line([0, 6, -30, 26, -34, 52, -14, 62], 2.6, { ends: [1, 1], color: TOMATO });
  const s = [-56, 60, -56, 60, 6, 58, 28, 58, 46, 72, 48, 92, 34, 108, 14, 108, 0, 94, -4, 82, -56, 80, -56, 80];
  p.solid(s, SUNFLOWER, L, { shade: 0.6 }).solid([-26, 60, -26, 60, -8, 59, -8, 59, -14, 72, -14, 72, -26, 72, -26, 72], COAL, F, { shade: 0, slip: 0 });
  p.solid(ell(24, 84, 12), PAPER, M, { shade: 0.4 }).solid(ell(26, 88, 6), TOMATO, F, { shade: 0, slip: 0 });
  shine(p, [-48, 66, -34, 65]);
};

const pane = (p: Painter): void => {
  const s = rrect(-46, 24, 94, 90, 12);
  p.solid(s, WOOD, L, { shade: 0.5 });
  const hole = rrect(-34, 36, 70, 66, 6);
  p.fill(hole, MINT, { slip: 0 });
  within(p, hole, () => {
    p.fill([-40, 104, -40, 84, -14, 74, 10, 82, 40, 72, 40, 104], STRAW, { slip: 0, under: null });
    // The curtain blows out: there is a draught.
    p.solid([-36, 34, -36, 34, -4, 34, 2, 56, 18, 70, 12, 84, -8, 76, -36, 80, -36, 80], PINK, M, { shade: 0.4 });
    for (const x of [-24, -12]) p.line([x, 36, x + 2, 58, x + 12, 76], F, { ends: [0.6, 0.3], color: TOMATO });
  });
  p.line(hole, M + 0.6, { closed: true, press: 0 });
  p.line([40, 54, 52, 50, 62, 54], F + 0.6, { ends: [0.4, 0.3] }).line([42, 66, 54, 63, 66, 67], F + 0.6, { ends: [0.4, 0.3] });
};

const funnel = (p: Painter): void => {
  p.solid([-52, 38, -52, 38, 52, 36, 52, 36, 16, 78, 13, 114, 13, 114, -11, 116, -11, 116, -14, 79], TIN, L, { shade: 0.6 });
  p.solid(ell(0, 38, 52, 12), COAL, L, { shade: 0, slip: 0 });
  p.line(arc(0, 38, 46, 8, 3.4, 6.0, 7), F, { color: PINK, ends: [0.4, 0.4] });
  shine(p, [-30, 58, -16, 74, -8, 92], F + 0.8);
  p.line([-15, 79, 0, 82, 16, 78], F, { ends: [1, 1] });
};

const cologne = (p: Painter): void => {
  // The tall bottle that goes round on every long-distance bus.
  const g = [-10, 40, -10, 40, 10, 39, 10, 39, 13, 52, 27, 62, 28, 78, 27, 116, 27, 116, 20, 120, -20, 121, -27, 117, -27, 117, -28, 78, -27, 62, -13, 52];
  p.fill(g, GLASS, { slip: 0.4 });
  within(p, g, () => void p.fill([-34, 60, -34, 60, 0, 63, 34, 59, 34, 59, 34, 126, 34, 126, -34, 126, -34, 126], mix(SUNFLOWER, PAPER, 0.2), { slip: 0, under: null }));
  p.line(g, L, { closed: true });
  p.solid(rrect(-11, 24, 22, 17, 4), TOMATO, M, { shade: 0.4 }).line([-9, 32, 9, 31], 2.4, { ends: [1, 1] });
  p.solid(rrect(-21, 72, 42, 36, 5), PAPER, M, { shade: 0.3, slip: 0.4 });
  const lemon = [-15, 91, -9, 82, 3, 80, 11, 84, 16, 89, 10, 98, -2, 101, -10, 97];
  p.solid(lemon, SUNFLOWER, F, { shade: 0.5, slip: 0.3 }).solid([3, 80, 7, 73, 16, 73, 12, 81], TURQUOISE, F - 0.6, { shade: 0, slip: 0.2 });
  shine(p, [-21, 64, -22, 70], F + 0.8);
  for (const [x, y] of [[-26, 26], [-36, 40], [28, 24], [38, 38]] as const) p.solid([x, y - 7, x + 5, y + 2, x, y + 6, x - 5, y + 2], MINT, F - 0.2, { shade: 0, slip: 0.2 });
};

const note = (p: Painter, x: number, y: number, s = 1): void => void p.line([x + 6 * s, y, x + 6 * s, y - 22 * s, x + 15 * s, y - 15 * s], F + 1, { ends: [1, 0.4] }).blot(ell(x, y, 7 * s, 5 * s, -0.3));

const fanfare = (p: Painter): void => {
  // Three trumpets on one bar, each with its own note.
  for (const [y, x0, c] of [[34, -46, SUNFLOWER], [62, -58, TOMATO], [90, -34, TURQUOISE]] as const) {
    const s = [x0, y - 15, x0, y - 15, x0 + 14, y - 6, x0 + 30, y - 5, 40, y - 5, 40, y - 5, 40, y + 5, 40, y + 5, x0 + 30, y + 5, x0 + 14, y + 6, x0, y + 16, x0, y + 16];
    p.solid(s, c, M + 0.6, { shade: 0.5 }).solid(ell(x0, y, 6, 16), c, M, { shade: 0.2 }).solid(ell(x0 - 0.5, y, 2.4, 8), COAL, F, { shade: 0, slip: 0 });
    shine(p, [x0 + 20, y - 1.5, 22, y - 1.5], 2.6);
  }
  p.solid(rrect(36, 22, 17, 82, 6), WOOD, L, { shade: 0.5 });
  for (const y of [34, 62, 90]) p.solid(ell(44, y, 4.4), SUNFLOWER, F, { shade: 0, slip: 0 });
  p.solid([18, 104, 30, 98, 48, 104, 60, 112, 50, 122, 30, 122, 18, 116], COAL, M, { shade: 0, slip: 0 });
};

const frontDoor = (p: Painter): void => {
  // With its frame, its number, and the mat still in front of it.
  p.solid([-34, 24, -34, 24, 34, 22, 34, 22, 36, 116, 36, 116, -35, 118, -35, 118], WOOD, L, { shade: 0.4 });
  p.solid([-24, 33, -24, 33, 25, 32, 25, 32, 26, 116, 26, 116, -24, 117, -24, 117], TURQUOISE, M, { shade: 0.55 });
  for (const [x, y, w, h] of [[-17, 62, 14, 20], [4, 62, 14, 20], [-17, 89, 14, 21], [4, 89, 14, 21]] as const) p.line(poly(x, y, x + w, y, x + w, y + h, x, y + h), F, { closed: true, press: 0, color: DEEP });
  p.solid(rrect(-12, 38, 25, 18, 4), PAPER, F, { shade: 0.2, slip: 0.3 }).text('14', 0.5, 53, 17, INK);
  p.solid(ell(18, 86, 4.4), SUNFLOWER, F, { shade: 0, slip: 0 }).line([-3, 72, -3, 80, 3, 80, 3, 72], F, { color: SUNFLOWER, ends: [1, 1] });
  p.solid([-40, 116, 40, 114, 46, 124, -46, 125], TOMATO, M, { shade: 0.2 });
};

const bathtub = (p: Painter): void => {
  p.solid([-34, 104, -26, 102, -28, 120, -42, 120], SUNFLOWER, M, { shade: 0.3 }).solid([26, 102, 34, 104, 42, 120, 28, 120], SUNFLOWER, M, { shade: 0.3 });
  // Foam, with somebody's duck on it.
  for (const [x, y, r] of [[-34, 58, 11], [-16, 52, 13], [4, 55, 12], [36, 57, 11]] as const) p.solid(ell(x, y, r), PAPER, M, { shade: 0.2, slip: 0.3 });
  p.solid([14, 58, 12, 44, 20, 40, 21, 30, 32, 28, 37, 36, 34, 44, 40, 48, 36, 60], SUNFLOWER, M, { shade: 0.3 }).solid([36, 34, 46, 36, 37, 41], TOMATO, F, { shade: 0, slip: 0 }).blot(ell(30, 35, 2.4));
  p.solid([-58, 60, -58, 60, 58, 57, 58, 57, 52, 84, 38, 104, 0, 108, -38, 106, -52, 86], PINK, L, { shade: 0.6 });
  p.line([-62, 60, 0, 60, 62, 57], 14, { ends: [1, 1] }).line([-61, 60, 0, 60, 61, 57], 6, { ends: [1, 1], color: PAPER });
  p.line([-48, 60, -50, 44, -40, 38, -34, 46], M + 4, { ends: [1, 1] }).line([-48, 60, -50, 44, -40, 38, -34, 46], 4, { ends: [1, 1], color: TIN });
  shine(p, [-44, 76, -38, 90, -28, 97], F + 1);
};

const wardrobe = (p: Painter): void => {
  p.solid([-46, 34, -46, 34, -30, 25, 0, 21, 30, 24, 46, 32, 46, 32], DEEP_RED, M + 1, { shade: 0.3 });
  p.solid(poly(-43, 34, 43, 32, 44, 114, -42, 116), DEEP_RED, L, { shade: 0.6 });
  // One door is open. A sleeve looks out.
  p.fill(poly(4, 42, 36, 41, 37, 108, 5, 109), COAL, { slip: 0 }).line(poly(4, 42, 36, 41, 37, 108, 5, 109), M, { closed: true, press: 0 });
  p.solid([8, 50, 20, 46, 32, 50, 33, 104, 8, 105], TURQUOISE, F + 0.6, { shade: 0.4 }).solid([22, 52, 34, 54, 50, 78, 58, 74, 60, 84, 46, 92, 24, 72], TOMATO, F + 0.6, { shade: 0.3 });
  p.line([14, 46, 20, 40, 26, 46], F, { ends: [1, 1], color: SUNFLOWER });
  p.solid(poly(-36, 42, 1, 41, 2, 109, -35, 110), mix(DEEP_RED, TOMATO, 0.4), M, { shade: 0.4 }).solid([-26, 54, -17, 47, -8, 53, -8, 92, -26, 93], TIN, F, { shade: 0.3 });
  p.solid(ell(-4, 78, 3.6), SUNFLOWER, F - 0.4, { shade: 0, slip: 0 });
  shine(p, [-21, 62, -14, 55]);
  for (const x of [-34, 36]) p.solid(ell(x, 119, 7, 5), WOOD, M, { shade: 0.2 });
};

const dish = (p: Painter): void => {
  rod(p, [2, 78, 4, 112], 8, TIN, M + 1);
  p.solid(rrect(-20, 108, 48, 11, 4), DEEP, M, { shade: 0.2 });
  p.solid([-46, 42, -34, 30, -6, 34, 24, 58, 38, 86, 30, 96, 0, 94, -32, 72], PAPER, L, { shade: 0.6 });
  p.line([-34, 44, -14, 44, 12, 62, 24, 82], F, { ends: [0.4, 0.4], color: TOMATO });
  rod(p, [-4, 64, 26, 34], 4, TIN, M);
  p.solid(ell(29, 31, 8), TOMATO, M, { shade: 0.3 });
  for (const r of [15, 24]) p.line(arc(29, 31, r, r, -1.5, 0.1, 7), F + 0.6, { ends: [0.5, 0.5] });
};

const chandelier = (p: Painter): void => {
  rod(p, [0, 10, 0, 62], 5, SUNFLOWER, M);
  p.solid(ell(0, 40, 10, 8), SUNFLOWER, M, { shade: 0.3 }).solid(ell(0, 84, 13, 15), SUNFLOWER, M + 0.6, { shade: 0.5 });
  for (const [x, y] of [[-48, 66], [-26, 74], [26, 73], [48, 65]] as const) {
    p.line([0, 80, x * 0.5, y + 28, x, y + 12], 10, { ends: [1, 1] }).line([0, 80, x * 0.5, y + 28, x, y + 12], 4.4, { ends: [1, 1], color: SUNFLOWER });
    p.solid(rrect(x - 5, y - 12, 10, 22, 2), PAPER, F, { shade: 0.2, slip: 0.2 }).solid([x, y - 30, x + 6, y - 17, x, y - 12, x - 6, y - 17], TOMATO, F, { shade: 0, slip: 0.2 });
    p.solid([x, y + 18, x + 5, y + 27, x, y + 36, x - 5, y + 27], MINT, F, { shade: 0.3, slip: 0.2 });
  }
  p.solid([0, 98, 7, 109, 0, 122, -7, 109], MINT, F + 0.4, { shade: 0.3, slip: 0.2 });
};

const piano = (p: Painter): void => {
  // Sawn through, from top to bottom.
  const s = [-46, 38, -46, 38, 24, 34, 24, 34, 30, 44, 21, 52, 31, 62, 22, 72, 33, 82, 24, 94, 32, 106, 26, 116, 26, 116, -44, 118, -44, 118];
  p.solid(s, WOOD, L, { shade: 0.55 });
  p.line([26, 38, 30, 44, 21, 52, 31, 62, 22, 72, 33, 82, 24, 94, 32, 106], M, { color: STRAW, ends: [1, 1] });
  p.solid([-54, 72, -54, 72, 22, 69, 22, 69, 33, 82, 28, 88, 28, 88, -54, 91, -54, 91], PAPER, M + 0.6, { shade: 0.1 });
  for (let i = 0; i < 6; i++) p.line([-42 + i * 12, 73, -42 + i * 12, 89], 2.4, { ends: [1, 1] });
  for (const x of [-36, -24, 0, 12]) p.line([x - 6, 74, x - 6, 82], 6.5, { ends: [1, 1] });
  p.solid(rrect(-28, 46, 32, 18, 3), PAPER, F, { shade: 0.2, slip: 0.3 }).line([-22, 52, -2, 51], 2, { ends: [1, 1] }).line([-22, 57, -8, 57], 2, { ends: [1, 1] });
  note(p, 44, 54, 0.9);
  note(p, 56, 84, 0.7);
};

/** Whose arm it is nobody knows. From inside over the edge. */
const elbow = (p: Painter, x: number, sleeve: number, k: number): void => {
  const s = [x - 15 * k, -26, x - 3 * k, 6, x + 21 * k, -10, x + 28 * k, -28];
  p.line(s, 21, { ends: [1, 1] }).line(s, 13, { ends: [1, 1], color: sleeve });
  p.line([x - 7 * k, -6, x - 1 * k, -10], F, { ends: [0.5, 0.5] });
};

/** Whatever has no picture yet comes wrapped in paper. */
const parcel = (p: Painter): void => {
  const s = [-46, 44, -46, 44, 44, 40, 44, 40, 48, 108, 48, 108, -44, 114, -44, 114];
  p.solid(s, mix(STRAW, WOOD, 0.35), L, { shade: 0.55 });
  p.line([-46, 58, -30, 52, -20, 43], F, { ends: [0.7, 0.4] }).line([45, 56, 30, 50, 22, 41], F, { ends: [0.7, 0.4] });
  for (const w of [9, 4]) p.line([0, 42, 1, 76, 2, 111], w, { ends: [1, 1], color: w > 5 ? INK : TOMATO }).line([-45, 80, 0, 77, 46, 74], w, { ends: [1, 1], color: w > 5 ? INK : TOMATO });
  for (const k of [-1, 1]) p.line([0, 42, k * 20, 24, k * 30, 34, 0, 42], M + 4, { ends: [1, 1] }).line([0, 42, k * 20, 24, k * 30, 34, 0, 42], 3.4, { ends: [1, 1], color: TOMATO });
};

// ------------------------------------------------------------------------------------------------------------------------ the list

/** Moves and scales what a picture draws. */
const at = (x: number, y: number, s: number, draw: (p: Painter) => void, rot = 0) => (p: Painter): void => {
  p.g.save();
  p.g.translate(x, y);
  p.g.rotate(rot);
  p.g.scale(s, s);
  draw(p);
  p.g.restore();
};
const hung = (draw: (p: Painter) => void, ...to: number[]) => (p: Painter): void => {
  string(p, ...to);
  draw(p);
};

const foot = (p: Painter, x: number, y: number, h: number): void => rod(p, [x, y, x, y + h], 6, TIN, M);

/** Pictures by id of the part. The ids are those of src/core/data; one that is missing here gets PARCEL. */
export const PICTURES: Readonly<Record<string, PartPicture>> = {
  benches: {
    hang: hung(bench, -38, 27, 38, 25),
    // They ride on the roof from now on.
    bolt: { anchor: 'roof.rear', box: [-56, -76, 58, 12], draw: at(0, -92, 0.86, (p) => { bench(p); p.line([-30, 20, -29, 96], M + 2, { ends: [1, 1] }).line([-30, 20, -29, 96], 2.6, { ends: [1, 1], color: SUNFLOWER }).line([30, 20, 31, 96], M + 2, { ends: [1, 1] }).line([30, 20, 31, 96], 2.6, { ends: [1, 1], color: SUNFLOWER }); }, 0) },
  },
  sill: {
    hang: hung(oilCan, -20, 34),
    bolt: {
      turn: false, box: [-84, -36, 40, 62],
      draw: (p) => {
        const s = [-70, 14, -60, 5, -20, 2, 16, 6, 22, 15, 10, 23, -6, 24, -10, 42, -17, 44, -20, 27, -40, 26, -44, 36, -50, 36, -52, 24, -66, 22];
        p.solid(s, STRAW, M, { shade: 0.35 });
        shine(p, [-56, 13, -40, 10, -24, 9], F + 0.6);
      },
    },
  },
  weld: {
    hang: hung(torch, -20, 58, 24, 14),
    // The new piece between two old ones, with its seam.
    bolt: {
      anchor: 'roof.rear', box: [-34, -10, 34, 44],
      draw: (p) => {
        p.solid([-24, 0, -24, 0, 24, 0, 24, 0, 24, 30, 24, 30, -24, 30, -24, 30], MINT, M + 1, { shade: 0.4, slip: 0.4 });
        for (const x of [-24, 24]) for (let i = 0; i < 4; i++) p.solid(ell(x + (i % 2 ? 1.5 : -1.5), 3 + i * 8, 5.6, 4.6), GOLD, F - 0.4, { shade: 0.3, slip: 0.2 });
      },
    },
  },
  'roof-rack': {
    hang: hung((p) => { p.solid([-50, 66, -46, 52, 0, 48, 4, 60, 0, 74, -46, 76], PINK, M + 0.6, { shade: 0.5 }).solid(ell(1, 62, 7, 13), PAPER, M, { shade: 0.2 }); suitcase(p, 6, 46, 0.86, TURQUOISE); rails(p, 58, 92, 0); }, -52, 78, 52, 78),
    // The bus has a better one of its own, which bends with the roof: `pose.rack.size` from 0 to 1.
    bolt: null,
  },
  'evil-eye': { hang: (p) => { p.line([0, 0, 1, 14, 0, 24], 3.6, { ends: [1, 1] }).line(arc(0, 1, 5, 6, 0, Math.PI * 2, 9), 3.2, { ends: [1, 1] }); nazar(p, 6); }, bolt: { turn: false, swing: true, box: [-34, -6, 36, 104], draw: at(0, -4, 0.82, (p) => { p.line([0, 0, 1, 14, 0, 24], 4, { ends: [1, 1] }); nazar(p, 6); }) } },
  'mint-gum': { hang: hung(gum, -30, 44, 30, 42), bolt: { box: [-100, 14, -20, 80], draw: at(-62, 6, 0.62, gum, -0.08) } },
  'second-hand': { hang: hung(glove, -14, 20, 14, 19), bolt: null },
  hatch: { hang: hung(lid, -26, 26, 28, 26), bolt: { box: [-72, -108, 66, 14], draw: (p) => { p.solid([-44, -8, -44, -8, 46, -8, 46, -8, 50, 6, 50, 6, -48, 6, -48, 6], DEEP_RED, M + 1, { shade: 0.3 }); rod(p, [30, -8, 22, -50], 5, TIN, M); p.g.save(); p.g.translate(-46, -10); p.g.rotate(-0.42); p.g.scale(0.84, -0.7); p.g.translate(50, -30); lid(p); p.g.restore(); } } },
  'change-tray': { hang: hung(tray, -50, 56, 50, 53), bolt: { box: [-46, -46, 62, 26], draw: at(4, -56, 0.72, tray, 0.1) } },
  'running-board': {
    hang: hung((p) => { shoe(p, -22, 80, TOMATO, PAPER); shoe(p, 12, 79, DEEP, SUNFLOWER); board(p, 58, 80); }, -42, 48, 42, 48),
    // Along the rear half of the skirt, where one can see who stands on it.
    bolt: { anchor: 'skirt.rear', box: [-96, -10, 256, 66], draw: (p) => { p.g.save(); p.g.translate(80, 0); board(p, 160, 38); p.g.restore(); } },
  },
  'tip-jar': { hang: hung(jar, -27, 28, 27, 28), bolt: { box: [-150, -62, -84, 14], draw: at(-117, -73, 0.7, jar) } },
  'wide-door': {
    hang: hung(door, -30, 26, 30, 26),
    // A canopy, so that everybody knows where the door is now.
    bolt: {
      turn: false, box: [-118, -84, 34, 26],
      draw: (p) => {
        rod(p, [8, -8, -96, -10], 5, TIN, M);
        const top = [18, -72, 18, -72, -100, -20, -100, -20, -104, -4, -104, -4, 18, -12, 18, -12];
        p.fill(top, PAPER);
        within(p, top, () => { for (let i = 0; i < 4; i++) { const x = -112 + i * 36; p.fill([x + 28, -80, x + 28, -80, x + 44, -80, x + 44, -80, x + 18, 4, x + 18, 4, x, 4, x, 4], TOMATO, { under: null, slip: 0.3 }); } });
        p.line(top, M + 1.6, { closed: true });
        for (let i = 0; i < 6; i++) p.solid([-104 + i * 20.4, -5 - i * 1.3, -104 + i * 20.4, -5 - i * 1.3, -84 + i * 20.4, -6 - i * 1.3, -84 + i * 20.4, -6 - i * 1.3, -90 + i * 20.4, 7 - i * 1.3, -98 + i * 20.4, 7 - i * 1.3], i % 2 ? PAPER : TOMATO, F + 0.4, { shade: 0.2, slip: 0.3 });
      },
    },
  },
  accordion: { hang: hung(accordion, -42, 32, 44, 30), bolt: { box: [-38, -44, 82, 44], draw: (p) => { bellows(p, -16, 60, -31, 31, 7); for (const x of [-22, 66]) p.solid(rrect(x - 8, -36, 16, 72, 4), SUNFLOWER, M, { shade: 0.4, slip: 0.4 }); } } },
  megaphone: { hang: hung(at(0, 70, 1.08, horn, -0.12), -24, 46, 30, 54), bolt: { anchor: 'cab.window', box: [-138, 188, -34, 276], draw: (p) => { p.solid(ell(-78, 226, 13), TIN, M, { shade: 0.4 }); at(-82, 226, 0.76, horn, 0.14)(p); } } },
  tea: { hang: hung(teaTray, 0, 2), bolt: { anchor: 'bumper', turn: false, swing: true, box: [44, -8, 160, 116], draw: at(104, -2, 0.86, teaTray) } },
  plunger: { hang: hung(plunger, 0, 8), bolt: { turn: false, box: [-104, -78, 24, 20], draw: (p) => { rod(p, [4, -26, -26, -34, -40, -24], 7, TIN, M + 1); at(18, -30, 0.92, plunger, Math.PI / 2)(p); } } },
  suspenders: { hang: hung(braces, -22, 18, 22, 18), bolt: {
      box: [-76, -56, 60, 50],
      draw: (p) => {
        // They hold on to the edge and go under the belly.
        for (const x of [-52, 32]) {
          const s = [x, -26, x + 1, 8, x + 3, 38];
          rod(p, s, 14, TURQUOISE, L);
          p.line(s, 3.6, { color: SUNFLOWER, ends: [1, 1] }).solid([x - 8, -48, x + 8, -48, x + 10, -30, x - 10, -30], TIN, M, { shade: 0.3 }).solid(rrect(x - 13, -34, 26, 14, 4), SUNFLOWER, M, { shade: 0.4 });
        }
      },
    } },

  cologne: {
    hang: hung(cologne, -7, 25, 7, 25),
    // Hangs where the smoke comes out.
    bolt: { turn: false, swing: true, box: [-24, -6, 56, 96], draw: at(16, -4, 0.76, hung(cologne, -7, 25, 7, 25)) },
  },
  horn: { hang: hung(fanfare, -28, 24, 44, 22), bolt: { box: [-68, -84, 34, 6], draw: at(-16, -78, 0.62, fanfare) } },
  'disco-ball': {
    hang: hung(disco, 0, 22),
    // On a gallows of its own.
    bolt: {
      box: [-66, -124, 26, 12],
      draw: (p) => {
        rod(p, [8, 2, 10, -60, 4, -104, -16, -112, -26, -104], 6, TIN, M + 1);
        at(-26, -110, 0.66, hung(disco, 0, 22))(p);
        p.solid(rrect(-4, -4, 26, 9, 3), DEEP, M, { shade: 0.2 });
      },
    },
  },

  // What the welder found. Those that stand inside are behind the people: one sees them while there is room.
  'front-door': { hang: hung(frontDoor, -24, 26, 24, 25), bolt: { anchor: 'skirt.mid', behind: true, turn: false, box: [-170, -196, -20, 10], draw: at(-95, -196, 1.56, frontDoor) } },
  bathtub: { hang: hung(bathtub, -44, 58, 44, 56), bolt: { anchor: 'roof.mid', box: [-140, -106, 0, 12], draw: at(-66, -112, 0.98, bathtub) } },
  wardrobe: { hang: hung(wardrobe, -20, 26, 20, 25), bolt: { anchor: 'skirt.mid', behind: true, turn: false, box: [15, -198, 200, 10], draw: at(95, -204, 1.62, wardrobe) } },
  dish: { hang: hung(dish, -20, 34, 16, 48), bolt: { anchor: 'roof.front', box: [-4, -96, 104, 14], draw: at(46, -102, 0.88, dish) } },
  chandelier: { hang: hung(chandelier, 0, 12), bolt: { anchor: 'roof.mid', behind: true, turn: false, swing: true, box: [-90, 0, 92, 200], draw: at(0, -8, 1.62, (p) => { rod(p, [0, 0, 0, 14], 5, SUNFLOWER, M); chandelier(p); }) } },
  piano: { hang: hung(piano, -32, 38, 14, 36), bolt: { anchor: 'skirt.front', behind: true, turn: false, box: [-150, -178, 60, 10], draw: at(-56, -184, 1.6, piano) } },
  // On the sign of the cab. It got up there by itself, and nobody can say how.
  goat: { hang: hung(goat, -17, 47), bolt: { anchor: 'cab.roof', box: [-72, -112, 66, 14], draw: at(-2, -106, 1, goat) } },
  shoehorn: { hang: hung(shoehorn, 0, 22), bolt: { anchor: 'door.bottom', turn: false, box: [-92, -30, 36, 34], draw: at(26, -2, 0.76, shoehorn, Math.PI / 2 + 0.12) } },
  whistle: { hang: hung(whistle, 0, 6), bolt: { anchor: 'cab.mirror', turn: false, swing: true, box: [-44, -6, 44, 80], draw: at(0, -2, 0.62, whistle) } },
  'open-window': {
    hang: hung(pane, -30, 24, 32, 24),
    bolt: { anchor: 'skirt.mid', box: [40, -44, 250, 22], draw: (p) => { elbow(p, 74, TURQUOISE, 1); elbow(p, 150, SUNFLOWER, -1); elbow(p, 214, PINK, 1); } },
  },
  funnel: { hang: hung(funnel, -40, 38, 40, 36), bolt: { anchor: 'roof.rear', box: [-46, -96, 48, 14], draw: at(0, -96, 0.86, funnel) } },
};

export const PARCEL: PartPicture = { hang: hung(parcel, -26, 42, 26, 40), bolt: { box: [-44, -78, 46, 8], draw: at(0, -82, 0.74, parcel) } };
