import { arc, ell, rrect, type Painter, type Pts } from '../../render/ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../render/palette.ts';
import { at, COAL, DEEP, DEEP_RED, F, GLASS, GOLD, hung, L, M, MINT, rod, shine, STRAW, TEA, TIN, within, WOOD } from './pens.ts';
import type { PartPicture } from './pictures.ts';

/**
 * The parts of Act II, in the hand of those before them. What the belly, the hand or the conductors show by themselves has no `bolt`.
 * Sizes on the bus are those at a hundred people; on the belly they grow with it.
 */
const SKIN = mix(PINK, SUNFLOWER, 0.35);
const TAN = mix(WOOD, PAPER, 0.32);
const OIL = mix(SUNFLOWER, TURQUOISE, 0.32);

const eyes = (p: Painter, x: number, y: number, r: number, look = 0, lid = 0): void => {
  for (const k of [-1, 1]) {
    p.solid(ell(x + k * r * 0.98, y, r, r * 1.12), PAPER, F, { shade: 0, slip: 0 });
    p.blot(ell(x + k * r * 0.98 + look * r * 0.4, y + r * 0.1, r * 0.36, r * 0.44));
    if (lid) p.blot([x + k * r - r * 1.05, y - r * 1.1, x + k * r + r * 1.05, y - r * 1.1, x + k * r + r * 1.05, y - r * (1.1 - lid), x + k * r - r * 1.05, y - r * (1.1 - lid)], INK);
  }
};
const puff = (p: Painter, x: number, y: number, r: number): void => {
  const s: number[] = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    s.push(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, x + Math.cos(a + 0.45) * r * 0.8, y + Math.sin(a + 0.45) * r * 0.62);
  }
  p.solid(s, PAPER, F + 0.4, { shade: 0.35, slip: 0.3 });
};
const rivets = (p: Painter, ...xy: number[]): void => {
  for (let i = 0; i < xy.length; i += 2) p.solid(ell(xy[i]!, xy[i + 1]!, 3.6), GOLD, 2, { shade: 0, slip: 0 });
};
const stitches = (p: Painter, s: readonly number[], every = 11, size = 6): void => {
  for (let i = 0; i + 3 < s.length; i += 2) {
    const [x0, y0, x1, y1] = [s[i]!, s[i + 1]!, s[i + 2]!, s[i + 3]!];
    const d = Math.hypot(x1 - x0, y1 - y0);
    const [ux, uy] = [(x1 - x0) / d, (y1 - y0) / d];
    for (let t = every / 2; t < d; t += every) p.line([x0 + ux * t - uy * size, y0 + uy * t + ux * size, x0 + ux * (t + 2) + uy * size, y0 + uy * (t + 2) - ux * size], F, { ends: [0.8, 0.8], color: PAPER });
  }
};

// -------------------------------------------------------------------------------------------------------------------- the people

/** Hired. Hangs by the collar until somebody pays, and has seen worse. */
const conductor = (p: Painter): void => {
  for (const [x, x1] of [[-11, -15], [11, 14]] as const) {
    p.line([x, 88, x1, 108], 15, { ends: [1, 1] }).line([x, 88, x1, 108], 7, { ends: [1, 1], color: DEEP });
    p.solid([x1 - 9, 106, x1 + 5, 105, x1 + 7, 113, x1 + 4, 119, x1 - 13, 119, x1 - 13, 112], COAL, M, { shade: 0 });
  }
  const coat = [-22, 58, -9, 54, 9, 54, 22, 58, 28, 78, 27, 97, 27, 97, -27, 98, -27, 98, -28, 78];
  p.solid(coat, DEEP, L, { shade: 0.55 });
  p.line([0, 62, 0, 95], F, { ends: [0.6, 0.6] });
  for (const y of [70, 80, 90]) p.blot(ell(-6, y, 2.6), SUNFLOWER).blot(ell(6, y, 2.6), SUNFLOWER);
  // Arms folded; it is their free time.
  p.line([-24, 66, -31, 82, -4, 86, 16, 81], 15, { ends: [1, 1] }).line([-24, 66, -31, 82, -4, 86, 16, 81], 7.4, { ends: [1, 1], color: DEEP });
  p.line([24, 66, 32, 80, 14, 90, -8, 82], 15, { ends: [1, 1] }).line([24, 66, 32, 80, 14, 90, -8, 82], 7.4, { ends: [1, 1], color: DEEP });
  p.solid(ell(-10, 81, 6.6, 5.6), SKIN, F, { shade: 0.2 });
  p.solid([-22, 34, -20, 30, 20, 30, 22, 34, 25, 48, 16, 61, -16, 61, -25, 48], SKIN, L, { shade: 0.4 });
  eyes(p, 0, 39, 6.4, 0.6, 0.75);
  p.solid(ell(1, 47, 6.5, 5.6), PINK, F, { shade: 0.35 });
  p.blot([0, 50, 12, 48, 24, 54, 33, 49, 27, 60, 11, 60, 1, 55, -10, 60, -26, 61, -33, 50, -24, 54, -11, 49]);
  // The cap, a size too big.
  p.solid([-34, 14, -20, 7, 0, 5, 22, 7, 35, 13, 30, 25, 24, 27, -24, 28, -30, 25], DEEP, L, { shade: 0.45 });
  p.solid([-26, 24, 26, 23, 27, 31, -26, 32], TOMATO, M, { shade: 0.2 });
  p.solid([-28, 31, 0, 28, 28, 30, 33, 35, 0, 37, -32, 36], COAL, M, { shade: 0 });
  p.solid(ell(0, 18, 6.4), SUNFLOWER, F, { shade: 0.3 });
};

/** Cross-legged, on nothing at all. Origin where they sit. */
const yoga = (p: Painter): void => {
  const leg = (k: number): void => {
    const s = [k * 8, -12, k * 38, -16, k * 40, -4, k * 4, -3];
    p.line(s, 20, { ends: [1, 1] }).line(s, 11, { ends: [1, 1], color: TURQUOISE });
    p.solid(ell(k * -7, -4, 11, 6), SKIN, M, { shade: 0.2 });
  };
  leg(1);
  leg(-1);
  p.solid([-15, -52, 15, -52, 17, -34, 13, -12, -13, -12, -17, -34], PINK, L, { shade: 0.5 });
  for (const k of [-1, 1]) {
    const s = [k * 15, -48, k * 30, -34, k * 38, -22];
    p.line(s, 13, { ends: [1, 1] }).line(s, 5.4, { ends: [1, 1], color: SKIN });
    // Thumb and finger make a ring.
    p.line(ell(k * 40, -21, 5, 4.4), 6.6, { closed: true }).line(ell(k * 40, -21, 5, 4.4), 2.4, { closed: true, color: SKIN });
  }
  p.solid(ell(-1, -101, 11, 10), COAL, M, { shade: 0 });
  p.solid([-22, -82, -16, -94, 0, -98, 16, -94, 22, -82, 21, -66, 10, -55, -10, -55, -21, -66], SKIN, L, { shade: 0.35 });
  p.blot([-23, -80, -19, -94, 0, -100, 19, -94, 23, -80, 10, -86, -8, -87]);
  p.line([-22, -81, 0, -87, 22, -81], 8, { ends: [1, 1] }).line([-22, -81, 0, -87, 22, -81], 3.6, { ends: [1, 1], color: TOMATO });
  // Eyes closed, one of them not quite.
  p.line(arc(-9, -75, 5.6, 4.4, 0.2, Math.PI - 0.2, 6), F + 0.6, { ends: [0.5, 0.5] }).line(arc(9, -75, 5.6, 4.4, 0.2, Math.PI - 0.2, 6), F + 0.6, { ends: [0.5, 0.5] });
  p.solid(ell(0, -69, 4.6, 4), PINK, 2.4, { shade: 0.2 }).line(arc(0, -65, 8, 5, 0.3, Math.PI - 0.3, 6), F, { ends: [0.5, 0.5] });
};

// ---------------------------------------------------------------------------------------------------------------------- rubber

const chimney = (p: Painter): void => {
  const pipe = [-17, 58, -17, 58, 17, 58, 17, 58, 20, 88, 28, 104, 28, 104, -28, 104, -28, 104, -20, 88];
  p.solid(pipe, TOMATO, L, { shade: 0.55 });
  p.solid(rrect(-42, 102, 84, 14, 5), DEEP_RED, M + 0.6, { shade: 0.3 });
  rivets(p, -32, 109, -12, 109, 12, 109, 32, 109);
  p.solid(rrect(-27, 48, 54, 17, 8), PINK, L, { shade: 0.45 });
  for (const [x, y, r] of [[-30, 43, 9], [30, 41, 8], [2, 42, 11]] as const) puff(p, x, y, r);
  // Its lid jumps, and is held by a chain.
  at(4, 24, 1, (q) => { q.solid([-30, 8, -22, -5, 0, -12, 22, -5, 30, 8, 0, 11], SUNFLOWER, L, { shade: 0.5 }).solid(ell(0, -12, 6), TOMATO, F + 0.4, { shade: 0 }); }, -0.16)(p);
  p.line([26, 32, 34, 44, 26, 54], F, { ends: [1, 1] });
};

const hide = (p: Painter): void => {
  // A sheet of rubber on two clothes-pegs, with a patch, and the shears that have made it.
  const s = [-50, 26, -50, 26, -20, 32, 18, 32, 48, 24, 48, 24, 52, 60, 46, 100, 46, 100, 20, 96, 4, 106, -18, 98, -48, 104, -48, 104, -54, 62];
  p.solid(s, TOMATO, L, { shade: 0.6 });
  p.line([-44, 34, -18, 40, 16, 40, 43, 33], F, { ends: [0.3, 0.3], color: PINK });
  p.solid([-34, 58, -34, 58, -4, 54, -4, 54, -2, 82, -2, 82, -32, 86, -32, 86], PINK, M, { shade: 0.4 });
  stitches(p, [-34, 58, -4, 54, -2, 82, -32, 86, -34, 58], 10, 5);
  for (const x of [-42, 40]) p.solid(rrect(x - 5, 14, 10, 24, 3), STRAW, M - 0.6, { shade: 0.3 });
  at(26, 86, 1, (q) => {
    for (const k of [-1, 1]) q.solid([k * 1, 4, k * 7, -30, k * 3, -36, -k * 3, 2], TIN, F, { shade: 0.2 });
    for (const k of [-1, 1]) q.line(ell(k * 9, 14, 8, 9), 8, { closed: true }).line(ell(k * 9, 14, 8, 9), 3, { closed: true, color: TURQUOISE });
    q.blot(ell(0, 0, 2.6), SUNFLOWER);
  }, 0.36)(p);
};

const strip = (p: Painter): void => {
  // Rolled up like liquorice. The end hangs out, as it always does.
  const tail = [22, 78, 46, 80, 50, 98, 44, 118, 44, 118, 26, 116, 26, 116, 30, 100, 20, 98];
  p.solid(tail, TOMATO, L, { shade: 0.4 });
  p.solid(ell(-4, 66, 44), TOMATO, L, { shade: 0.55 });
  const roll: number[] = [];
  for (let i = 0; i < 38; i++) roll.push(-4 + Math.cos(i * 0.42) * (37 - i * 0.86), 66 + Math.sin(i * 0.42) * (37 - i * 0.86));
  p.line(roll, F + 1, { ends: [0.6, 0.6] });
  p.line(arc(-4, 66, 40, 40, 3.5, 4.6, 8), F, { color: PINK, ends: [0.3, 0.3] });
  p.blot(ell(-4, 66, 4.6), INK);
  stitches(p, [30, 104, 48, 106], 8, 4);
};

const secondBelly = (p: Painter): void => {
  // A belly for a beginner. Origin at its foot; it is about 118 × 128.
  const s = [-50, -6, -62, -44, -56, -86, -30, -112, 8, -116, 42, -98, 58, -58, 50, -8, 0, 2];
  p.solid(s, TOMATO, L + 0.6, { shade: 0.6 });
  const pane = ell(-4, -72, 32, 28);
  p.solid(pane, COAL, M + 1, { shade: 0, slip: 0 });
  p.line(ell(-4, -72, 34, 30), 4, { closed: true, color: PINK });
  eyes(p, -16, -70, 6, 0.8);
  eyes(p, 9, -80, 5, -0.8);
  eyes(p, 11, -60, 4.4, 0.4, 0.8);
  // The navel, and how it was sewn on.
  p.solid(ell(10, -24, 13, 12), PINK, M, { shade: 0.4 }).line([4, -27, 11, -21, 16, -28], F, { ends: [0.6, 0.6] });
  stitches(p, [-46, -8, 0, -2, 46, -10], 13, 7);
  shine(p, [-46, -84, -34, -99, -18, -106], M);
};

// ------------------------------------------------------------------------------------------------------------------------- tools

const snorkel = (p: Painter, x: number, y: number, h: number, color: number, bow: number): void => {
  const s = [x, y, x + bow * 0.2, y - h * 0.5, x + bow * 0.4, y - h * 0.82, x + bow, y - h];
  rod(p, s, 11, color, L);
  p.line([x + bow * 0.38, y - h * 0.8, x + bow * 0.98, y - h * 0.98], 11.5, { ends: [1, 1], color: SUNFLOWER });
};
const mask = (p: Painter): void => {
  p.line([-42, 62, -54, 76, -40, 94], 8, { ends: [1, 1] }).line([42, 62, 54, 76, 40, 94], 8, { ends: [1, 1] });
  snorkel(p, 46, 112, 88, TURQUOISE, 12);
  p.line([46, 112, 36, 122, 22, 116], 15, { ends: [1, 1] }).line([46, 112, 36, 122, 22, 116], 7, { ends: [1, 1], color: TURQUOISE });
  p.solid([-42, 60, -30, 52, 30, 52, 40, 60, 40, 84, 26, 98, 10, 92, 0, 84, -10, 92, -26, 98, -42, 84], TOMATO, L, { shade: 0.5 });
  p.solid([-33, 64, -24, 60, 24, 60, 32, 64, 31, 80, 22, 88, 10, 82, 0, 76, -10, 82, -22, 88, -33, 80], GLASS, M, { shade: 0.35 });
  shine(p, [-25, 76, -14, 65], M);
  shine(p, [-15, 78, -8, 71], F);
};

/** Its middle at the origin, 84 × 96. */
const revolving = (p: Painter): void => {
  p.solid(rrect(-41, -36, 82, 74, 3), GLASS, M, { shade: 0.2 });
  for (const [a, b, c] of [[-38, -14, TURQUOISE], [14, 38, TURQUOISE], [-6, 6, SUNFLOWER]] as const) {
    p.solid([a, -34, a, -34, b, -34, b, -34, b, 36, b, 36, a, 36, a, 36], c, M, { shade: 0.35 });
    if (b - a > 14) p.solid([a + 5, -26, b - 5, -26, b - 5, 8, a + 5, 8], GLASS, F, { shade: 0.2, slip: 0.2 });
  }
  // Somebody has been in there since Monday.
  p.solid(ell(2, -8, 10, 12), SKIN, M, { shade: 0.3 });
  eyes(p, 3, -11, 4.2, 0.8);
  p.line(arc(3, 0, 4, 4, 3.6, 5.8, 5), F, { ends: [0.6, 0.6] });
  p.solid([-48, -50, 0, -58, 48, -50, 46, -32, 0, -28, -46, -32], TOMATO, L, { shade: 0.45 });
  p.line([-24, -42, 0, -45, 22, -42], F + 0.6, { color: PAPER, ends: [1, 1] }).blot([22, -49, 34, -41, 22, -35], PAPER);
  p.solid([-46, 34, 46, 34, 48, 46, -48, 46], DEEP, M + 0.6, { shade: 0.3 });
};

/** Lies across, 124 long, its middle at the origin. */
const pin = (p: Painter): void => {
  for (const k of [-1, 1]) {
    rod(p, [k * 36, 0, k * 46, 0], 7, TIN, M);
    p.solid(ell(k * 54, 0, 13, 8.6), TOMATO, L - 0.8, { shade: 0.4 });
  }
  p.solid(rrect(-40, -17, 80, 34, 9), STRAW, L, { shade: 0.6 });
  p.line([-30, -8, 8, -9, 30, -8], F, { color: PAPER, ends: [0.3, 0.3] });
  p.line([-26, 4, -10, 2, 2, 5], 2.2, { ends: [0.3, 0.3], color: WOOD }).line([4, -1, 18, -2, 30, 1], 2.2, { ends: [0.3, 0.3], color: WOOD });
};

/** Hangs from its ring at the origin, 60 × 92. */
const peaWhistle = (p: Painter): void => {
  p.line(ell(0, 8, 6, 7), 7.4, { closed: true }).line(ell(0, 8, 6, 7), 2.8, { closed: true, color: SUNFLOWER });
  p.solid([-8, 16, 40, 14, 44, 18, 43, 33, 40, 36, 22, 37, 26, 52, 18, 72, -2, 80, -24, 72, -32, 52, -26, 32], SUNFLOWER, L, { shade: 0.55 });
  p.solid([4, 26, 24, 25, 16, 38, 2, 38], COAL, F, { shade: 0, slip: 0 });
  p.line(ell(-4, 54, 16), F + 0.4, { closed: true });
  // The pea, at last.
  p.solid(ell(-1, 60, 8.6), MINT, F + 0.4, { shade: 0.3 });
  shine(p, [-23, 48, -18, 37, -10, 31], F + 0.6);
};

const corset = (p: Painter): void => {
  const s = [-36, 34, -36, 34, -16, 42, 0, 36, 16, 42, 36, 32, 36, 32, 29, 62, 25, 74, 33, 96, 42, 112, 42, 112, 14, 120, 0, 116, -14, 120, -42, 114, -42, 114, -33, 96, -25, 74, -29, 62];
  p.solid(s, PINK, L, { shade: 0.6 });
  p.solid([-8, 40, 0, 37, 8, 40, 6, 74, 9, 116, 0, 115, -9, 116, -6, 74], COAL, F, { shade: 0, slip: 0 });
  for (let i = 0; i < 5; i++) {
    const y = 48 + i * 13;
    p.line([-9, y, 9, y + 9], 5, { ends: [1, 1] }).line([9, y, -9, y + 9], 5, { ends: [1, 1] }).line([-9, y, 9, y + 9], 2, { ends: [1, 1], color: PAPER }).line([9, y, -9, y + 9], 2, { ends: [1, 1], color: PAPER });
  }
  for (const k of [-1, 1]) for (const [a, b] of [[20, 17], [30, 24]] as const) p.line([k * a, 42, k * b, 74, k * (a + 3), 108], F, { ends: [0.4, 0.4] });
  for (const k of [-1, 1]) p.line([0, 44, k * 14, 34, k * 17, 46, 0, 45], 6.4, { ends: [1, 1] }).line([0, 44, k * 14, 34, k * 17, 46, 0, 45], 2.6, { ends: [1, 1], color: PAPER });
};
/** What its label says is a matter between the belly and the tailor. */
const sizeTag = (p: Painter): void => {
  p.line([0, 0, 10, 14, 8, 26], F + 0.6, { ends: [1, 1] });
  p.solid([-11, 32, 8, 20, 28, 30, 33, 67, 33, 67, -16, 70, -16, 70], PAPER, M + 0.6, { shade: 0.35 });
  p.solid(ell(8, 32, 3.4), COAL, 1.6, { shade: 0, slip: 0 });
  p.text('XS', 9, 60, 21, TOMATO, { slip: 0.4 });
};

/** One for all of them. The middle at the origin, 116 × 66. */
const ticket = (p: Painter): void => {
  const s = [-56, -30, -56, -30, 56, -32, 56, -32, 56, -10, 48, -1, 56, 8, 56, 30, 56, 30, -55, 32, -55, 32, -55, 10, -47, 1, -55, -8];
  p.solid(s, STRAW, L, { shade: 0.4 });
  p.line([-38, -22, 38, -23, 38, 21, -38, 22], F, { closed: true, color: TOMATO });
  // Everybody it is good for.
  const row = (y: number, n: number, r: number, x0: number): void => {
    for (let i = 0; i < n; i++) p.solid(ell(x0 + i * r * 2.1, y, r, r * 1.1), i % 3 === 1 ? TAN : i % 3 ? PINK : SKIN, 2.6, { shade: 0, slip: 0 }).blot(ell(x0 + i * r * 2.1 - 1.8, y - 0.6, 1.2)).blot(ell(x0 + i * r * 2.1 + 2.2, y - 0.6, 1.2));
  };
  row(-13, 6, 5.6, -29);
  row(0, 5, 5.6, -23);
  row(13, 6, 5.6, -29);
  // Punched, once.
  p.blot([44, -22, 52, -24, 51, -15, 45, -15]);
};

/** The leg comes from the right, its sole looks left, at the origin. About 118 × 60. */
const boot = (p: Painter): void => {
  const leg = [52, -14, 78, -20, 108, -24];
  p.line(leg, 33, { ends: [1, 1] }).line(leg, 22, { ends: [1, 1], color: PAPER });
  for (const x of [58, 76, 94]) p.line([x, -29 - (x - 58) * 0.12, x + 3, -4 - (x - 58) * 0.2], 8, { ends: [1, 1], color: TURQUOISE });
  p.solid([2, -34, 14, -40, 20, -28, 32, -29, 54, -33, 58, -12, 54, 9, 28, 13, 20, 26, 12, 32, 2, 27], TOMATO, L, { shade: 0.55 });
  p.solid([-9, -38, 1, -40, 6, -34, 5, 28, 0, 33, -9, 30], COAL, M, { shade: 0 });
  for (const y of [-26, -12, 2, 16]) p.line([-7, y, 2, y], F, { ends: [1, 1], color: PAPER });
  for (const x of [27, 37]) p.line([x, -26, x + 3, -14], F + 0.4, { ends: [1, 1], color: PAPER });
};

/** The smith's: nose to the right at the origin, 112 × 60. */
const bellowsTool = (p: Painter): void => {
  p.solid([-4, -7, 6, -5, 6, 5, -4, 7, -20, 10, -20, -10], TIN, M, { shade: 0.3 });
  const leather = [-20, -9, -44, -24, -78, -25, -94, -15, -94, 15, -78, 25, -44, 24, -20, 9];
  p.solid(leather, TEA, L, { shade: 0.5 });
  for (const x of [-40, -54, -68, -82]) p.line([x, -20, x + 5, 0, x, 20], F, { ends: [0.6, 0.6] });
  for (const k of [-1, 1]) {
    const board: Pts = [-18, k * 9, -48, k * 31, -82, k * 33, -100, k * 21, -122, k * 21, -122, k * 13, -98, k * 12, -80, k * 22, -48, k * 20];
    p.solid(board, WOOD, L - 0.6, { shade: k > 0 ? 0.5 : 0.25 });
  }
  rivets(p, -44, -25, -62, -27, -80, -26, -44, 25, -62, 27, -80, 26);
};

/** Closed, its head left, 124 × 42, the middle at the origin. */
const safetyPin = (p: Painter): void => {
  const wire = [-44, -12, 30, -12, 48, -10, 54, 2, 46, 14, 32, 10, 20, 12, -46, 10];
  p.line(wire, 11.5, { ends: [1, 1] }).line(wire, 5.4, { ends: [1, 1], color: TIN });
  p.line(ell(46, 1, 6.4), 9.4, { closed: true }).line(ell(46, 1, 6.4), 4, { closed: true, color: TIN });
  p.solid([-62, -14, -54, -20, -36, -19, -32, -10, -32, 12, -38, 19, -56, 18, -62, 10], TOMATO, L, { shade: 0.5 });
  shine(p, [-55, -8, -50, -13, -42, -13], F);
  shine(p, [-24, -13.5, 20, -13.5], 1.8);
};

/** Five pipes on a wind-chest. Origin at the foot, 116 × 150. */
const organ = (p: Painter): void => {
  for (const [x, h, w] of [[-42, 74, 15], [-21, 98, 17], [2, 126, 20], [25, 100, 17], [45, 72, 14]] as const) {
    const [a, b, y] = [x - w / 2, x + w / 2, -26];
    p.solid([a, y, a, y, a, y - h, x, y - h - 5, b, y - h, b, y, b, y], x === 2 ? SUNFLOWER : GOLD, M + 0.8, { shade: 0.6 });
    p.solid([a + 2, y - 26, x, y - 34, b - 2, y - 26, b - 3, y - 19, a + 3, y - 19], COAL, F, { shade: 0, slip: 0 });
    p.line([a + 4, y - h + 8, a + 4, y - 42], F, { ends: [0.3, 0.3], color: PAPER });
  }
  p.solid(rrect(-58, -30, 116, 30, 5), TEA, L, { shade: 0.5 });
  p.solid([-46, -21, 46, -21, 46, -9, -46, -9], PAPER, F, { shade: 0.1 });
  for (let i = 0; i < 9; i++) if (i % 7 !== 2) p.line([-39 + i * 9.6, -20, -39 + i * 9.6, -14], 4.4, { ends: [1, 1] });
};

/** On its reel, with a brass nozzle and a drop. The middle at the origin, 112 × 116. */
const hose = (p: Painter): void => {
  const end = [22, 30, 40, 36, 44, 20, 46, 4];
  p.line(end, 21, { ends: [1, 1] }).line(end, 12, { ends: [1, 1], color: MINT });
  p.solid(ell(-8, 0, 42), DEEP_RED, L, { shade: 0.5 });
  for (const r of [31, 20]) p.line(ell(-8, 0, r), 14, { closed: true }).line(ell(-8, 0, r), 8.4, { closed: true, color: MINT });
  p.solid(ell(-8, 0, 9), SUNFLOWER, M, { shade: 0.4 });
  p.solid([37, 6, 55, 8, 54, -10, 51, -30, 41, -30, 38, -10], SUNFLOWER, M + 0.6, { shade: 0.5 });
  p.solid([39, -30, 53, -29, 52, -36, 40, -37], GOLD, F, { shade: 0.2 });
  // Olive oil, cold pressed.
  p.solid([46, -58, 52, -48, 46, -41, 40, -48], OIL, F + 0.4, { shade: 0.3 });
  p.solid(ell(-8, 26, 8, 6), OIL, F, { shade: 0.3 }).blot(ell(-5, 25, 2), TOMATO);
};

/** Pushes to the right: the plate at x = 0, the boiler left of it. 132 × 72. */
const piston = (p: Painter): void => {
  rod(p, [-50, 0, -12, 0], 11, TIN, L);
  p.solid(rrect(-13, -30, 15, 60, 6), TOMATO, L, { shade: 0.4 });
  const barrel = rrect(-116, -25, 66, 50, 9);
  p.solid(barrel, DEEP, L, { shade: 0.6 });
  within(p, barrel, () => { for (const x of [-100, -66]) p.line([x, -26, x, 26], 11, { ends: [1, 1] }).line([x, -26, x, 26], 5, { ends: [1, 1], color: GOLD }); });
  p.line(barrel, L, { closed: true });
  p.solid(ell(-83, 0, 13), PAPER, M, { shade: 0.2 }).line([-83, 0, -76, -7], F + 0.4, { ends: [1, 0.6], color: TOMATO });
  rod(p, [-92, -26, -92, -38, -104, -42], 6, TIN, M);
  puff(p, -110, -46, 9);
};

// ----------------------------------------------------------------------------------------------------------------- the late ones

/** The conductors' own: too short for anybody else, with a tea bag on it. Hangs from the origin, about 70 × 112. */
const shortCord = (p: Painter): void => {
  p.line([-34, 10, 0, 6, 36, 10], 10, { ends: [1, 1] }).line([-34, 10, 0, 6, 36, 10], 4, { ends: [1, 1], color: TIN });
  const rope = [2, 8, -2, 34, 3, 58];
  rod(p, rope, 8, SUNFLOWER, L);
  for (let y = 18; y < 56; y += 9) p.line([-3, y + 3, 5, y - 2], 2.4, { ends: [0.6, 0.6], color: GOLD });
  // The grip: a hand has worn it.
  p.solid([-8, 56, 14, 56, 18, 66, 15, 84, 3, 90, -9, 84, -13, 66], TOMATO, L, { shade: 0.5 });
  shine(p, [-6, 76, -6, 66, -1, 62], F);
  // And on the same string, tied on by somebody who had no hook, a cup.
  p.line([-26, 10, -31, 40, -28, 66], F, { ends: [1, 1] });
  p.line(ell(-47, 82, 8, 9), 9, { closed: true }).line(ell(-47, 82, 8, 9), 3.4, { closed: true, color: PAPER });
  p.solid([-46, 68, -10, 67, -13, 92, -20, 100, -36, 101, -43, 93], PAPER, L - 0.6, { shade: 0.4 });
  p.solid(ell(-28, 68, 17, 5), TEA, F, { shade: 0 });
  p.line([-40, 82, -28, 85, -16, 82], F, { ends: [0.6, 0.6], color: DEEP });
};

/** From a ship, wired down. The foot at the origin, 60 × 104. */
const cork = (p: Painter): void => {
  p.solid([-20, 0, -23, -22, -21, -44, 21, -44, 23, -22, 20, 0, 0, 5], TAN, L, { shade: 0.6 });
  for (const [x, y] of [[-10, -12], [6, -8], [12, -26], [-4, -30], [-13, -34]] as const) p.blot(ell(x, y, 2.4, 1.6), WOOD);
  p.solid([-30, -48, -32, -66, -22, -82, 0, -88, 22, -82, 32, -66, 30, -48, 0, -43], TAN, L, { shade: 0.5 });
  p.blot(ell(10, -58, 3, 2), WOOD).blot(ell(-15, -56, 2.6, 1.8), WOOD);
  p.solid([-24, -76, -18, -84, 0, -90, 18, -84, 24, -76, 0, -70], SUNFLOWER, M, { shade: 0.35 });
  p.solid([0, -87, 3, -81, 9, -81, 4, -78, 6, -73, 0, -76, -6, -73, -4, -78, -9, -81, -3, -81], TOMATO, 1.6, { shade: 0, slip: 0 });
  // The wire, twisted by a sailor.
  for (const k of [-1, 1]) p.line([k * 22, -76, k * 27, -58, k * 20, -44], 6, { ends: [1, 1] }).line([k * 22, -76, k * 27, -58, k * 20, -44], 2.2, { ends: [1, 1], color: TIN });
  p.line([-24, -45, 0, -39, 24, -45], 6.4, { ends: [1, 1] }).line([-24, -45, 0, -39, 24, -45], 2.4, { ends: [1, 1], color: TIN });
  p.line(ell(4, -32, 5, 7), 6, { closed: true }).line(ell(4, -32, 5, 7), 2, { closed: true, color: TIN });
};

/** Between two poles, with a herring. The middle at the origin, 108 × 88. */
const net = (p: Painter): void => {
  const s = [-46, -36, 0, -28, 46, -37, 40, 6, 22, 38, -2, 46, -24, 38, -41, 8];
  p.solid(s, mix(MINT, PAPER, 0.45), F, { shade: 0.35 });
  within(p, s, () => {
    for (let k = -5; k < 6; k++) {
      p.line([k * 16 - 44, -46, k * 16, 0, k * 16 + 40, 52], F, { color: DEEP });
      p.line([k * 16 + 44, -46, k * 16, 0, k * 16 - 40, 52], F, { color: DEEP });
    }
  });
  p.line(s, M, { closed: true });
  for (const k of [-1, 1]) rod(p, [k * 48, -46, k * 43, 12], 8, WOOD, L);
  for (const [x, y] of [[-29, -34], [-10, -31], [10, -31], [29, -34]] as const) p.solid(ell(x, y, 7.4, 6), TOMATO, M - 0.6, { shade: 0.35 });
  // It did not want to go to the harbour either.
  at(2, 17, 1, (q) => {
    q.solid([-26, 0, -14, -10, 4, -11, 18, -4, 32, -13, 30, 0, 33, 12, 18, 4, 4, 10, -14, 10], TURQUOISE, L - 0.8, { shade: 0.45 });
    q.line([-6, -8, -2, 0, -6, 8], F, { ends: [0.5, 0.5] });
    q.solid(ell(-15, -2.5, 4.6), PAPER, 2.4, { shade: 0 }).blot(ell(-16, -2, 2));
  }, -0.3)(p);
};

/** The same across the door: only strings, its floats and the herring, so that one still sees who comes. The middle at the origin, 116 × 104. */
const meshes = (p: Painter): void => {
  const s = [-52, -46, 0, -38, 48, -46, 46, 20, 30, 46, 0, 52, -34, 46, -50, 14];
  within(p, s, () => {
    for (let k = -6; k < 7; k++) {
      p.line([k * 19 - 44, -56, k * 19, 0, k * 19 + 44, 58], F, { color: DEEP });
      p.line([k * 19 + 44, -56, k * 19, 0, k * 19 - 44, 58], F, { color: DEEP });
    }
  });
  p.line(s, M - 0.6, { closed: true, color: DEEP });
  for (const [x, y] of [[-46, -46], [-24, -42], [0, -39], [24, -42], [45, -46]] as const) p.solid(ell(x, y, 7.4, 6), TOMATO, M - 0.6, { shade: 0.35 });
  at(6, 32, 0.8, (q) => {
    q.solid([-26, 0, -14, -10, 4, -11, 18, -4, 32, -13, 30, 0, 33, 12, 18, 4, 4, 10, -14, 10], TURQUOISE, L - 0.8, { shade: 0.45 });
    q.solid(ell(-15, -2.5, 4.6), PAPER, 2.4, { shade: 0 }).blot(ell(-16, -2, 2));
  }, -0.3)(p);
};

/** Blown up and pleased with itself. Origin in the middle of its top edge, 124 × 56. */
const skirt = (p: Painter): void => {
  p.solid([-52, 0, 52, 0, 62, 20, 58, 38, 60, 38, 46, 46, 32, 38, 16, 47, 0, 39, -16, 47, -32, 38, -46, 46, -60, 38, -62, 20], COAL, L, { shade: 0.3 });
  for (const x of [-46, -31, -15.5, 0, 15.5, 31, 46]) p.line([x * 0.86, 5, x * 1.12, 20, x * 1.04, 38], F, { ends: [0.5, 0.5], color: mix(COAL, PAPER, 0.42) });
  p.solid(rrect(-56, -9, 112, 15, 6), SUNFLOWER, L - 0.8, { shade: 0.4 });
  for (const x of [-42, -21, 0, 21, 42]) p.line([x - 4, 4, x + 4, -7], 5.4, { ends: [1, 1], color: COAL });
};
const skirtBlows = (p: Painter): void => {
  for (const [x, y, r] of [[-54, 52, 9], [-22, 58, 7.5], [16, 57, 9], [52, 52, 8]] as const) puff(p, x, y, r);
  skirt(p);
};

/** The same from wheel to wheel, 960 long, its upper edge at the origin. */
const apron = (p: Painter): void => {
  const s: number[] = [52, -20, 1010, -20, 1016, 16];
  for (let i = 0; i <= 18; i++) s.push(1010 - i * 53, 44 + 10 * (i % 2));
  p.solid([...s, 46, 16], COAL, L, { shade: 0.3 });
  for (let i = 0; i < 35; i++) p.line([64 + i * 27, -8, 62 + i * 27.4, 14, 60 + i * 27.4, 38], F, { ends: [0.5, 0.5], color: mix(COAL, PAPER, 0.42) });
  p.solid(rrect(46, -27, 968, 16, 6), SUNFLOWER, L - 0.8, { shade: 0.4 });
  for (let i = 0; i < 38; i++) p.line([60 + i * 25, -14, 68 + i * 25, -25], 5.4, { ends: [1, 1], color: COAL });
};

/** The bell to the left, on its foot at the origin. 124 × 84. */
const foghorn = (p: Painter): void => {
  p.solid(rrect(4, -22, 34, 22, 4), DEEP, M + 0.6, { shade: 0.4 });
  p.solid([-34, -56, 6, -50, 46, -47, 46, -23, 6, -22, -34, -14], TOMATO, L, { shade: 0.55 });
  p.solid(ell(47, -35, 9, 14), DEEP_RED, M, { shade: 0.3 });
  p.solid([-32, -59, -58, -76, -64, -36, -58, 3, -32, -12, -28, -36], SUNFLOWER, L, { shade: 0.5 });
  p.solid(ell(-59, -36, 13, 38), COAL, L - 0.6, { shade: 0 });
  p.line(arc(-59, -36, 13, 38, 0.6, 2.4, 8), F, { ends: [0.3, 0.3], color: GOLD });
  p.line([-14, -53, -14, -19], 10, { ends: [1, 1] }).line([-14, -53, -14, -19], 4.4, { ends: [1, 1], color: SUNFLOWER });
  shine(p, [2, -43, 34, -41], F + 0.4);
  // A gull lives on it, and is deaf.
  p.solid([10, -52, 16, -66, 32, -64, 44, -70, 38, -54, 24, -48], PAPER, M, { shade: 0.35 });
  p.solid(ell(13, -70, 8.4, 8), PAPER, M, { shade: 0.2 }).solid([6, -71, -5, -67, 6, -65], SUNFLOWER, F, { shade: 0 }).blot(ell(11, -71.5, 1.8));
};

/** A mitten, singed. Hangs from its loop at the origin, 76 × 108. */
const glove = (p: Painter): void => {
  p.line(ell(16, 7, 6, 8), 7, { closed: true }).line(ell(16, 7, 6, 8), 2.6, { closed: true, color: TOMATO });
  const s = [-20, 34, 24, 32, 30, 58, 28, 84, 16, 104, -4, 106, -17, 94, -20, 78, -32, 84, -43, 74, -40, 60, -24, 50];
  p.solid(s, TURQUOISE, L, { shade: 0.55 });
  within(p, s, () => {
    for (let k = -3; k < 6; k++) p.line([k * 17 - 30, 30, k * 17 + 24, 110], 2.6, { color: DEEP }).line([k * 17 + 30, 30, k * 17 - 24, 110], 2.6, { color: DEEP });
    p.blot([10, 112, 6, 98, 14, 92, 24, 88, 34, 78, 38, 100], COAL);
  });
  p.line(s, L, { closed: true });
  // Somebody has sewn a heart on it.
  p.solid([4, 88, -9, 74, -7, 64, 0, 63, 4, 68, 8, 63, 15, 64, 17, 74], TOMATO, M - 0.4, { shade: 0.35 });
  p.solid(rrect(-25, 15, 54, 20, 6), PAPER, L - 0.6, { shade: 0.35 });
  for (const x of [-15, -3, 9, 21]) p.line([x, 19, x - 1, 31], F, { ends: [0.6, 0.6], color: TOMATO });
};

/** On its foot at the origin, spout to the left. 72 × 112. */
const siphon = (p: Painter): void => {
  p.solid([-24, -4, -27, -40, -20, -60, -9, -72, 9, -72, 20, -60, 27, -40, 24, -4, 0, 1], GLASS, L, { shade: 0.35 });
  const water = [-23, -6, -26, -40, 0, -44, 26, -41, 23, -6, 0, -2];
  p.solid(water, MINT, F, { shade: 0.45, slip: 0.2 });
  for (const [x, y, r] of [[-12, -16, 4.4], [4, -24, 5.4], [13, -12, 3.6], [-5, -34, 3.6], [15, -33, 3]] as const) p.line(ell(x, y, r), 2.4, { closed: true, color: PAPER });
  p.line([0, -74, 0, -10], 2.6, { ends: [1, 1], color: DEEP });
  for (const k of [-1, 1]) p.line([k * 25, -22, k * 8, -58], 2, { ends: [0.4, 0.4], color: DEEP });
  p.solid(rrect(-13, -91, 26, 20, 5), TIN, L - 0.6, { shade: 0.5 });
  rod(p, [-10, -84, -28, -84, -33, -72], 8, TIN, M + 0.6);
  p.line([6, -91, 18, -103, 34, -98], 12, { ends: [1, 1] }).line([6, -91, 18, -103, 34, -98], 5.4, { ends: [1, 1], color: TOMATO });
  p.solid(ell(0, -95, 8, 6), TOMATO, M, { shade: 0.3 });
  for (const [x, y, r] of [[-37, -61, 3.2], [-43, -53, 2.6], [-35, -50, 3.6]] as const) p.solid(ell(x, y, r, r * 1.3), MINT, 2.4, { shade: 0 });
  shine(p, [-17, -48, -13, -59, -7, -66], F);
};

/** A square of parquet, and what one does on it. The middle at the origin, 116 × 96. */
const ballroom = (p: Painter): void => {
  const s = [-34, -30, -34, -30, 40, -34, 40, -34, 56, 30, 56, 30, -56, 34, -56, 34];
  p.solid(s, GOLD, L, { shade: 0.35 });
  within(p, s, () => {
    for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) if ((i + k) % 2) {
      const [y0, y1] = [-34 + i * 17, -34 + (i + 1) * 17];
      const x = (u: number, y: number): number => (u - 2) * (20 + ((y + 34) / 68) * 9);
      p.blot([x(k, y0), y0, x(k, y0), y0, x(k + 1, y0), y0, x(k + 1, y0), y0, x(k + 1, y1), y1, x(k + 1, y1), y1, x(k, y1), y1, x(k, y1), y1], WOOD);
    }
    p.line([-44, 22, -20, -22], 5, { ends: [0.3, 0.3], color: PAPER }).line([-30, 26, -14, -6], F, { ends: [0.3, 0.3], color: PAPER });
  });
  p.line(s, L, { closed: true });
  // A pair of shoes that is dancing already, and a tin of wax.
  for (const [x, y, rot, c] of [[-6, -6, -0.5, COAL], [15, 7, 0.35, COAL]] as const) at(x, y, 1, (q) => { q.solid([-6, -14, 5, -15, 8, -2, 6, 13, -1, 17, -8, 12, -9, -2], c, F, { shade: 0 }).solid(ell(-1, -8, 4.6, 5.6), TOMATO, 2, { shade: 0 }); shine(q, [2, 4, 1, 10], F); }, rot)(p);
  p.line(arc(3, 0, 32, 20, 3.7, 5.6, 8), F + 0.6, { ends: [0.4, 1], color: TOMATO });
  p.solid([-54, 6, -28, 5, -28, 25, -54, 27], TOMATO, M + 0.6, { shade: 0.4 }).solid(ell(-41, 6, 13.4, 5.4), STRAW, M - 0.4, { shade: 0.2 });
};

// ----------------------------------------------------------------------------------------------------------------------------- list

export const PICTURES2: Readonly<Record<string, PartPicture>> = {
  crew: { hang: (p) => { p.line([0, 0, -2, 14, -1, 60], 3.6, { ends: [1, 1] }); conductor(p); hung(() => {}, 0, 6)(p); }, bolt: null },
  vent: { hang: hung(chimney, -24, 26, 30, 22), bolt: null },
  panels: { hang: hung(hide, -42, 15, 40, 15), bolt: null },
  snorkels: {
    hang: hung(at(-2, 0, 0.94, mask), -34, 53, 28, 52),
    bolt: { anchor: 'roof.front', box: [-84, -100, 28, 12], draw: (p) => { snorkel(p, -58, 4, 62, SUNFLOWER, -16); snorkel(p, -30, 4, 84, TURQUOISE, 14); snorkel(p, 0, 4, 58, PINK, 15); for (const x of [-58, -30, 0]) p.solid(ell(x, 3, 13, 6), COAL, F, { shade: 0 }); } },
  },
  revolving: { hang: hung(at(0, 74, 0.98, revolving), -26, 24, 26, 24), bolt: { anchor: 'door.top', turn: false, box: [-62, -122, 48, -4], draw: at(-8, -62, 0.98, revolving) } },
  pin: { hang: hung(at(2, 68, 0.88, pin, -1.1), 24, 24), bolt: { box: [-76, -26, 76, 26], draw: pin } },
  yoga: { hang: (p) => { p.line([0, 0, -1, 14], 3.6, { ends: [1, 1] }); at(0, 116, 0.98, yoga)(p); hung(() => {}, 0, 4)(p); }, bolt: { anchor: 'cab.hood', turn: false, box: [-52, -108, 52, 14], draw: at(0, 6, 0.9, yoga) } },
  pea: { hang: hung(at(-2, 30, 1.06, peaWhistle), -2, 32), bolt: { turn: false, swing: true, box: [-42, -6, 56, 90], draw: peaWhistle } },
  corset: { hang: hung(corset, -28, 36, 28, 34), bolt: { turn: false, swing: true, box: [-24, -6, 40, 80], draw: sizeTag } },
  'group-ticket': { hang: hung(at(0, 72, 0.98, ticket, -0.12), -38, 46, 36, 38), bolt: { anchor: 'cab.window', turn: false, box: [-96, -56, 38, 32], draw: at(-28, -10, 0.94, ticket, 0.1) } },
  foot: { hang: hung(at(4, 111, 0.86, boot, -Math.PI / 2 + 0.06), -10, 24), bolt: { box: [-18, -48, 134, 40], draw: boot } },
  'second-belly': { hang: hung(at(0, 116, 0.82, secondBelly), -28, 27, 24, 29), bolt: { turn: false, box: [-72, -126, 68, 12], draw: secondBelly } },
  bellows: { hang: hung(at(2, 116, 0.8, bellowsTool, Math.PI / 2), -12, 22, 16, 22), bolt: { anchor: 'roof.rear', box: [-150, -54, 0, 26], draw: at(-26, -14, 0.96, bellowsTool, 0.12) } },
  'safety-pin': { hang: hung(at(0, 68, 0.9, safetyPin, -1.2), 16, 22), bolt: { anchor: 'roof.front', box: [-196, 6, -60, 62], draw: at(-128, 34, 1, safetyPin, 0.04) } },
  organ: { hang: hung(at(0, 122, 0.72, organ), -28, 46, 30, 44), bolt: { turn: false, box: [-128, -164, 6, 12], draw: at(-62, 6, 1, organ) } },
  hose: { hang: hung(at(4, 76, 0.94, hose), -4, 34), bolt: { anchor: 'cab.window', turn: false, box: [-58, 40, 62, 164], draw: at(0, 104, 0.94, hose) } },
  piston: { hang: hung(at(4, 118, 0.8, piston, Math.PI / 2), -14, 28, 16, 28), bolt: { anchor: 'rear.top', turn: false, box: [-168, 50, -24, 156], draw: at(-38, 112, 1, piston, -0.12) } },
  cord: { hang: hung(at(4, 16, 0.94, shortCord), -26, 24, 34, 24), bolt: { anchor: 'rear.top', turn: false, swing: true, box: [-52, -10, 40, 92], draw: at(-6, -4, 0.8, shortCord) } },
  cork: { hang: hung(at(0, 116, 0.98, cork, 0.06), -12, 32, 18, 32), bolt: { anchor: 'door.bottom', turn: false, box: [-78, -84, -8, -4], draw: at(-16, -34, 0.68, cork, -Math.PI / 2 + 0.12) } },
  net: { hang: hung(at(0, 70, 0.98, net), -46, 28, 46, 28), bolt: { anchor: 'door.top', turn: false, box: [-66, -4, 58, 112], draw: at(-4, 52, 1, meshes) } },
  skirt: { hang: hung(at(0, 46, 0.96, skirtBlows), -44, 40, 44, 40), bolt: { anchor: 'wheel.rear', turn: false, behind: true, box: [40, -30, 1020, 62], draw: apron } },
  foghorn: { hang: hung(at(4, 116, 0.92, foghorn), -40, 46, 44, 52), bolt: { anchor: 'roof.mid', box: [66, -92, 208, 14], draw: at(142, 2, 1, foghorn) } },
  glove: { hang: hung(at(-10, 6, 1, glove), 6, 8), bolt: null },
  siphon: { hang: hung(at(2, 119, 0.94, siphon), -8, 32, 20, 26), bolt: null, into: 'belly.mid', free: { box: [-52, -112, 42, 8], draw: siphon } },
  ballroom: { hang: hung(at(0, 74, 0.94, ballroom), -32, 46, 38, 42), bolt: null, into: 'belly.mid', free: { box: [-64, -42, 64, 42], draw: ballroom } },
  strip: { hang: hung(strip, -10, 24), bolt: null },
};
