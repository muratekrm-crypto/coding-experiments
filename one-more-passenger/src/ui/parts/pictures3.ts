import { arc, ell, rrect, type Painter, type Pts } from '../../render/ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../render/palette.ts';
import { at, COAL, coin, DEEP, DEEP_RED, F, GLASS, GOLD, hung, L, M, MINT, rod, shine, STRAW, TEA, TIN, within, WOOD } from './pens.ts';
import type { PartPicture } from './pictures.ts';

/**
 * The parts of Act III. Half of them belong into the small bus: those have no `bolt`, fly `into` the belly, and are seen in there. On the
 * belly itself there is hardly a free place left, so what is bolted on is small.
 */
const SKIN = mix(PINK, SUNFLOWER, 0.35);
const KRAFT = mix(WOOD, PAPER, 0.45);
const WAX = mix(TOMATO, INK, 0.12);

const face = (p: Painter, x: number, y: number, r: number, look = 0): void => {
  for (const k of [-1, 1]) {
    p.solid(ell(x + k * r, y, r, r * 1.12), PAPER, r > 5 ? F : 2.2, { shade: 0, slip: 0 });
    p.blot(ell(x + k * r + look * r * 0.4, y + r * 0.1, r * 0.38, r * 0.46));
  }
};
const lines = (p: Painter, w: number, color: number, ...strokes: Pts[]): void => {
  for (const s of strokes) p.line(s, w, { ends: [0.6, 0.6], color });
};
/** A thing that is folded and tied. Its middle at the origin, 60 × 44. */
const packet = (p: Painter, color: number): void => {
  p.solid([-28, -18, -28, -18, 27, -21, 27, -21, 30, 19, 30, 19, -29, 21, -29, 21], color, M + 0.6, { shade: 0.45 });
  p.solid([-17, -8, -17, -8, 12, -9, 12, -9, 13, 6, 13, 6, -17, 7, -17, 7], GLASS, F, { shade: 0, slip: 0 });
  face(p, -3, -1, 5, 0.4);
  for (const s of [[-29, 11, 30, 10], [20, -21, 21, 20]] as Pts[]) p.line(s, 6, { ends: [1, 1] }).line(s, 2.6, { ends: [1, 1], color: SUNFLOWER });
};

/** The very small dolmuş, nose to the right. The foot of its wheels at the origin, 84 × 56. */
const smallBus = (p: Painter, color = TOMATO): void => {
  for (const x of [-22, 22]) p.solid(ell(x, -7, 9), COAL, M, { shade: 0 }).solid(ell(x, -7, 3.6), TIN, 2, { shade: 0 });
  p.solid([-42, -12, -42, -44, -34, -53, 12, -53, 24, -36, 39, -30, 42, -12, 0, -9], color, L - 0.6, { shade: 0.5 });
  p.solid([-34, -44, -34, -44, 8, -44, 16, -31, 16, -31, -34, -31, -34, -31], GLASS, F, { shade: 0.1, slip: 0 });
  face(p, -21, -37, 4.4, 0.8);
  face(p, 0, -37, 4.4, 0.8);
  p.line([-41, -23, 41, -21], F, { ends: [0.3, 0.3], color: PAPER });
  p.solid(ell(36, -23, 4.6), SUNFLOWER, F, { shade: 0 });
};

// ----------------------------------------------------------------------------------------------------------------------- by post

const ball = (p: Painter): void => {
  p.line([28, 92, 46, 104, 32, 114, 52, 118, 60, 108], 8, { ends: [1, 1] }).line([28, 92, 46, 104, 32, 114, 52, 118, 60, 108], 3.2, { ends: [1, 1], color: SUNFLOWER });
  const s = ell(-4, 72, 40, 38);
  p.solid(s, SUNFLOWER, L, { shade: 0.6 });
  within(p, s, () => {
    for (let i = -4; i < 5; i++) p.line(arc(-4 + i * 4, 72 + i * 11, 48, 30, 3.5, 5.9, 9), F - 0.4, { color: WOOD, ends: [0.6, 0.6] });
    p.solid(ell(10, 82, 25, 22), SUNFLOWER, F, { shade: 0.5 });
    for (let i = -2; i < 3; i++) p.line([10 + i * 9 - 9, 104, 10 + i * 9 + 9, 60], F - 0.6, { color: WOOD, ends: [0.6, 0.6] });
  });
  p.line(s, L, { closed: true });
  // With a bow, of course.
  for (const k of [-1, 1]) p.line([-6, 38, -6 + k * 22, 24, -6 + k * 25, 42, -6, 39], 8, { ends: [1, 1] }).line([-6, 38, -6 + k * 22, 24, -6 + k * 25, 42, -6, 39], 3.4, { ends: [1, 1], color: PINK });
  p.solid(ell(-6, 39, 6), PINK, F, { shade: 0 });
};

/** Down one side, up the other. Its foot at the origin, 118 × 112. */
const slide = (p: Painter): void => {
  for (const x of [-46, -26]) rod(p, [x - (x < -30 ? 6 : 0), 0, x + 4, -86], 6, TIN, M);
  for (const y of [-14, -32, -50, -68]) p.line([-49, y, -25, y], 7.6, { ends: [1, 1] }).line([-49, y, -25, y], 3, { ends: [1, 1], color: SUNFLOWER });
  p.solid([-30, -92, -20, -94, 4, -72, 26, -30, 54, -14, 58, -2, 22, -8, -4, -44, -30, -74], TURQUOISE, L, { shade: 0.45 });
  shine(p, [-20, -82, -2, -62, 18, -28, 42, -11], F + 0.6);
  p.line([-32, -96, -14, -101, 12, -74, 34, -34, 58, -20], 8, { ends: [1, 1] }).line([-32, -96, -14, -101, 12, -74, 34, -34, 58, -20], 3.4, { ends: [1, 1], color: TOMATO });
  // One on the way.
  at(12, -66, 1, (q) => {
    q.solid([-12, 2, -14, -14, 0, -22, 13, -14, 12, 3], PINK, M, { shade: 0.4 });
    q.solid(ell(1, -25, 11, 11), SKIN, M, { shade: 0.3 });
    face(q, 2, -26, 4.4, 0.8);
    lines(q, F + 1, INK, [-11, -12, -22, -28], [12, -12, 21, -29]);
    q.solid([-10, -32, -4, -40, 8, -38, 12, -31, 1, -34], TOMATO, F, { shade: 0.2 });
  }, 0.5)(p);
};

/** Its middle at the origin, 64 × 78. What it shows is the bus that it is sticking to. */
const stamp = (p: Painter): void => {
  const s: number[] = [];
  const [w, h] = [30, 37];
  const side = (x0: number, y0: number, x1: number, y1: number, n: number): void => {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const [nx, ny] = [(y1 - y0) / d, -(x1 - x0) / d];
    for (let i = 0; i < n * 2; i++) {
      const u = (i + 0.5) / (n * 2);
      const o = i % 2 ? -3.2 : 1.6;
      s.push(x0 + (x1 - x0) * u + nx * o, y0 + (y1 - y0) * u + ny * o);
    }
  };
  side(-w, -h, w, -h, 5);
  side(w, -h, w, h, 6);
  side(w, h, -w, h, 5);
  side(-w, h, -w, -h, 6);
  p.solid(s, PAPER, M + 0.4, { shade: 0.15 });
  p.solid(rrect(-21, -28, 42, 56, 1), MINT, F, { shade: 0.35, slip: 0.2 });
  at(0, 12, 0.46, (q) => smallBus(q))(p);
  p.text('1', 11, -11, 17, TOMATO, { slip: 0.3 });
  lines(p, F - 0.6, TOMATO, [-15, 20, 15, 20]);
};
const stamps = (p: Painter): void => {
  at(13, 72, 0.94, stamp, 0.24)(p);
  at(-12, 72, 1.06, stamp, -0.12)(p);
  // Franked at once.
  for (const y of [82, 90, 98]) p.line([-52, y + 8, -34, y + 3, -18, y + 7, 0, y + 1], F, { ends: [0.4, 0.4], color: DEEP });
};

/** On its plate, the bell above. The middle of the button at the origin, 52 × 92. */
const doorbell = (p: Painter): void => {
  p.solid(rrect(-21, -26, 42, 52, 8), SUNFLOWER, L - 0.6, { shade: 0.45 });
  p.solid(ell(0, -1, 13), COAL, F, { shade: 0 }).solid(ell(0, -2.5, 9.5), TOMATO, F, { shade: 0.45 });
  shine(p, [-5, -4, -2, -8], F - 0.6);
  for (const [x, y] of [[-14, -19], [14, -19], [-14, 19], [14, 19]] as const) p.blot(ell(x, y, 2));
  p.line([0, -26, 0, -36], 9, { ends: [1, 1] }).line([0, -26, 0, -36], 3.6, { ends: [1, 1], color: TIN });
  p.solid([-25, -36, -24, -50, -14, -62, 0, -66, 14, -62, 24, -50, 25, -36, 0, -33], GOLD, L - 0.6, { shade: 0.55 });
  p.solid(ell(0, -67, 4.6), TOMATO, F, { shade: 0 });
  shine(p, [-16, -44, -12, -54, -5, -59], F);
  for (const k of [-1, 1]) lines(p, F, INK, [k * 30, -56, k * 38, -62], [k * 32, -46, k * 41, -46]);
};

/** Two leaves, folded a little. Its middle at the origin, 74 × 106. */
const coach = (p: Painter): void => {
  p.solid([-37, -48, -37, -48, 37, -52, 37, -52, 38, 50, 38, 50, -36, 52, -36, 52], COAL, L, { shade: 0 });
  for (const [a, b, up] of [[-32, -3, 0], [3, 33, 1]] as const) {
    const s: Pts = [a, -43 - up, a, -43 - up, b, -46 + up * 3, b, -46 + up * 3, b, 46, b, 46, a, 47, a, 47];
    p.solid(s, TURQUOISE, M, { shade: 0.4 });
    p.solid([a + 5, -37, b - 5, -38, b - 5, 6, a + 5, 7], GLASS, F, { shade: 0.2 });
    shine(p, [a + 9, -8, b - 10, -29], F);
    p.line([a + 6, 24, b - 6, 23], F, { ends: [0.4, 0.4], color: SUNFLOWER });
  }
  p.line([-6, -12, -6, 16], 7, { ends: [1, 1] }).line([-6, -12, -6, 16], 3, { ends: [1, 1], color: SUNFLOWER });
};

/** A roll of very small ones, on its string at the origin, 52 × 78. */
const roll = (p: Painter): void => {
  p.line([0, 0, 1, 16, -1, 30], 3.6, { ends: [1, 1] });
  p.solid([8, 34, 25, 36, 27, 56, 22, 76, 11, 75, 14, 54], STRAW, M, { shade: 0.3 });
  for (const y of [48, 60, 70]) p.line([13, y, 26, y + 1], 2, { ends: [1, 1], color: TOMATO });
  p.solid(ell(-1, 44, 22, 21), STRAW, M + 0.8, { shade: 0.45 });
  p.line(ell(-1, 44, 15, 14), 2, { closed: true, color: TOMATO }).solid(ell(-1, 44, 7.6), WOOD, F, { shade: 0.2 });
};
const smallTickets = (p: Painter): void => {
  // Somebody reads what it says on the back.
  p.solid([-54, 58, -54, 58, 30, 52, 30, 52, 34, 90, 34, 90, -50, 96, -50, 96], STRAW, L, { shade: 0.4 });
  p.line([-44, 65, 22, 60, 25, 83, -41, 88], F, { closed: true, color: TOMATO });
  for (const [x, y, w] of [[-36, 71, 26], [-36, 76.5, 34], [-35, 82, 20]] as const) p.line([x, y, x + w, y - w * 0.07], 1.7, { ends: [1, 1], color: INK });
  p.line([26, 90, 44, 110], 15, { ends: [1, 1] }).line([26, 90, 44, 110], 7, { ends: [1, 1], color: TOMATO });
  p.solid(ell(8, 70, 25), GLASS, L + 0.6, { shade: 0 });
  p.line(ell(8, 70, 25), 2.8, { closed: true, color: SUNFLOWER });
  for (const [y, w] of [[61, 22], [70, 32], [79, 24]] as const) p.line([8 - w / 2, y, 8 + w / 2, y - 1.5], 4.6, { ends: [1, 1], color: INK });
  shine(p, [-9, 63, -4, 55], F);
};

/** As long as a man. The heel up, the tongue down, its middle at the origin, 44 × 112. */
const horn = (p: Painter): void => {
  p.solid([-10, -50, 0, -56, 11, -50, 12, -8, 21, 26, 17, 50, 0, 57, -17, 50, -21, 26, -12, -8], TIN, L, { shade: 0.6 });
  p.solid([-6, 2, 0, -4, 6, 2, 13, 30, 9, 45, 0, 49, -9, 45, -13, 30], mix(TIN, INK, 0.22), F - 0.6, { shade: 0.4 });
  p.solid([-10, -50, 0, -56, 11, -50, 11, -30, 0, -27, -10, -30], TOMATO, M, { shade: 0.35 }).blot(ell(0, -45, 3.4));
  shine(p, [-13, 24, -8, 2], F);
};
const luggageHorn = (p: Painter): void => {
  at(-22, 86, 0.72, (q) => packet(q, TURQUOISE), -0.12)(p);
  at(18, 64, 0.94, horn, 0.42)(p);
};

/** Looks round the corner to the right. Its foot at the origin, 54 × 112. */
const periscope = (p: Painter): void => {
  p.solid([-13, 0, -13, -78, -9, -98, 6, -106, 34, -106, 34, -106, 34, -78, 34, -78, 15, -78, 13, 0], SUNFLOWER, L, { shade: 0.55 });
  for (const y of [-22, -48]) p.line([-14, y, 14, y], 9, { ends: [1, 1] }).line([-14, y, 14, y], 3.6, { ends: [1, 1], color: DEEP });
  p.solid(ell(35, -92, 9, 16), TIN, L - 0.8, { shade: 0.2 });
  p.solid(ell(36, -92, 5.4, 10.5), GLASS, F, { shade: 0 }).blot(ell(38, -91, 3, 5));
  shine(p, [-6, -58, -6, -80, 0, -94], F);
};
const periscopeHung = (p: Painter): void => {
  at(-2, 112, 0.86, periscope)(p);
  // The handles, for those down there.
  for (const k of [-1, 1]) p.line([-2, 104, -2 + k * 27, 100], 12, { ends: [1, 1] }).line([-2, 104, -2 + k * 27, 100], 5.4, { ends: [1, 1], color: TOMATO });
  p.solid(rrect(-17, 94, 30, 22, 6), DEEP, L - 0.6, { shade: 0.3 }).solid(ell(-2, 105, 6), GLASS, F, { shade: 0 });
};

// -------------------------------------------------------------------------------------------------------------------- in there

const twoBuses = (p: Painter): void => {
  at(18, 74, 0.86, (q) => smallBus(q, TURQUOISE))(p);
  at(-8, 112, 1.08, (q) => smallBus(q))(p);
  // The drivers wave.
  p.line([28, 66, 40, 52, 48, 58], 9, { ends: [1, 1] }).line([28, 66, 40, 52, 48, 58], 4, { ends: [1, 1], color: SKIN });
};

/** Screwed down on whoever is in it. Its foot at the origin, 96 × 112. */
const press = (p: Painter): void => {
  p.solid([-46, -10, 46, -10, 50, 0, -50, 0], WOOD, L, { shade: 0.4 });
  for (const x of [-39, 39]) rod(p, [x, -8, x, -92], 9, WOOD, L);
  p.solid(rrect(-48, -101, 96, 19, 5), WOOD, L, { shade: 0.45 });
  rod(p, [0, -112, 0, -52], 9, TIN, L);
  for (const y of [-74, -66]) p.line([-6, y, 6, y - 4], 2.6, { ends: [1, 1], color: INK });
  p.line([-24, -113, 24, -115], 14, { ends: [1, 1] }).line([-24, -113, 24, -115], 6.4, { ends: [1, 1], color: TOMATO });
  p.solid(rrect(-32, -56, 64, 13, 4), TIN, M + 0.6, { shade: 0.4 });
  at(0, -27, 1, (q) => { q.g.scale(1.1, 0.72); packet(q, PINK); })(p);
  // Pickle juice.
  p.solid([33, -8, 40, 4, 34, 11, 27, 5], MINT, F, { shade: 0.2 });
};

const driverCap = (p: Painter, color: number, band: number): void => {
  p.solid([-37, 42, -22, 28, 4, 24, 28, 28, 40, 42, 32, 55, -30, 57], color, L, { shade: 0.5 });
  p.solid([-30, 54, 0, 50, 32, 53, 32, 65, 0, 66, -30, 66], band, M, { shade: 0.25 });
  p.solid([-33, 65, 0, 61, 35, 64, 41, 73, 0, 74, -36, 74], COAL, M, { shade: 0 });
  p.solid(ell(2, 41, 8), GOLD, F, { shade: 0.35 });
};
const LEARNER = (p: Painter, x: number, y: number, s: number): void => at(x, y, s, (q) => {
  q.solid([-17, -17, -17, -17, 17, -18, 17, -18, 18, 17, 18, 17, -17, 18, -17, 18], PAPER, M, { shade: 0.1 });
  q.line([-6, -10, -6, 9, 8, 9], 6.4, { ends: [1, 1], color: TOMATO });
}, 0.1)(p);
const apprentice = (p: Painter): void => {
  // A cap that is a size too big, and all that he has seen, in a notebook.
  driverCap(p, SUNFLOWER, TOMATO);
  p.solid([-34, 84, -34, 84, 12, 81, 12, 81, 14, 116, 14, 116, -32, 119, -32, 119], TURQUOISE, L, { shade: 0.45 });
  for (let i = 0; i < 5; i++) p.line([-28 + i * 9, 78, -28 + i * 9, 88], 5.4, { ends: [1, 1] }).line([-28 + i * 9, 79, -28 + i * 9, 87], 2, { ends: [1, 1], color: PAPER });
  for (const [y, w] of [[96, 28], [104, 34], [111, 20]] as const) p.line([-25, y, -25 + w, y - 1], F - 0.8, { ends: [0.6, 0.6], color: PAPER });
  LEARNER(p, 34, 101, 0.86);
};
const cousin = (p: Painter): void => {
  // The same cap once more, smaller, and what stands under it.
  at(0, 16, 0.72, (q) => driverCap(q, PINK, TURQUOISE))(p);
  p.solid([-38, 80, -38, 80, 38, 77, 38, 77, 40, 117, 40, 117, -37, 119, -37, 119], KRAFT, L, { shade: 0.5 });
  for (const y of [90, 104]) p.line([-37, y + 1, 39, y - 1], F, { ends: [1, 1] });
  for (const x of [-28, 30]) p.line([x, 80, x, 117], F, { ends: [0.4, 0.4], color: WOOD });
  p.text('LEMON', 1, 102, 17, DEEP_RED, { slip: 0.3 });
};

/** Striped, with a dent where the last one has landed. Its middle at the origin, 124 × 62. */
const mattress = (p: Painter): void => {
  const s = [-56, -20, -22, -14, 6, -8, 30, -15, 56, -22, 62, -4, 56, 24, 20, 28, -20, 28, -56, 25, -62, 2];
  p.solid(s, PAPER, L, { shade: 0.5 });
  within(p, s, () => { for (let i = -5; i < 6; i++) p.line([i * 12 - 3, -32, i * 12, 8, i * 12 + 2, 34], 4.4, { ends: [1, 1], color: i % 2 ? TURQUOISE : PINK }); });
  p.line(s, L, { closed: true });
  p.line([-60, 8, -20, 14, 20, 14, 60, 7], F, { ends: [0.4, 0.4] });
  for (const [x, y] of [[-34, -4], [6, 2], [38, -5]] as const) p.solid(ell(x, y, 4), TOMATO, F - 0.8, { shade: 0 });
  // The spring that is always in the wrong place.
  p.line([18, -11, 30, -20, 16, -24, 30, -31, 18, -36, 28, -42], 6, { ends: [1, 1] }).line([18, -11, 30, -20, 16, -24, 30, -31, 18, -36, 28, -42], 2.4, { ends: [1, 1], color: TIN });
};

/** Its foot at the origin, 34 × 50. */
const stool = (p: Painter, color: number): void => {
  for (const [a, b] of [[-9, -15], [9, 15], [0, 1]] as const) rod(p, [a, -36, b, 0], 4.6, WOOD, M);
  p.line([-12, -14, 12, -15], 5.4, { ends: [1, 1] });
  p.solid([-19, -46, 0, -50, 19, -46, 18, -36, 0, -33, -18, -36], color, L - 0.8, { shade: 0.45 });
};
const row = (p: Painter): void => {
  for (const [x, c] of [[-46, TURQUOISE], [0, TOMATO], [46, SUNFLOWER]] as const) at(x, 0, 1, (q) => stool(q, c))(p);
};
const stools = (p: Painter): void => {
  // Three in a row, and who stands on the middle one.
  at(-38, 116, 1, (q) => stool(q, TURQUOISE))(p);
  at(40, 116, 1, (q) => stool(q, SUNFLOWER))(p);
  at(0, 118, 1.06, (q) => stool(q, TOMATO))(p);
  for (const x of [-6, 7]) p.solid([x - 7, 58, x + 5, 58, x + 6, 66, x - 7, 67], COAL, F, { shade: 0 });
  p.solid([-14, 40, 0, 36, 15, 40, 14, 60, 0, 62, -14, 60], PINK, M, { shade: 0.4 });
  p.solid(ell(0, 28, 13, 13), SKIN, M, { shade: 0.3 });
  face(p, 1, 26, 5, 0.6);
  p.line([-10, 16, 0, 12, 11, 16], F + 1.4, { ends: [0.5, 0.5] });
};

/** Its mouthpiece at the origin, looking down to the left. 66 × 92, up to where it goes through the roof. */
export const tube = (p: Painter): void => {
  rod(p, [20, -86, 21, -54, 20, -32, 6, -16], 12, GOLD, L);
  for (const y of [-76, -52]) p.line([10, y, 32, y], 7.6, { ends: [1, 1] }).line([10, y, 32, y], 3, { ends: [1, 1], color: TOMATO });
  p.solid([14, -20, 2, -28, -24, -20, -32, 0, -20, 14, 0, 6], GOLD, L, { shade: 0.5 });
  p.solid(ell(-24, -3, 10, 18), COAL, M, { shade: 0 });
  p.line(arc(-24, -3, 10, 18, 2.2, 4.2, 6), F - 0.6, { ends: [0.4, 0.4], color: SUNFLOWER });
};
/** The same from the ceiling of the small street, 300 long. */
const tubeDown = (p: Painter): void => {
  rod(p, [20, -320, 24, -230, 18, -150, 21, -80], 12, GOLD, L);
  for (const y of [-260, -170, -110]) p.line([9, y, 33, y], 7.6, { ends: [1, 1] }).line([9, y, 33, y], 3, { ends: [1, 1], color: TOMATO });
  tube(p);
};
const tubeHung = (p: Painter): void => {
  at(4, 104, 0.96, tube)(p);
  for (const [r, w] of [[14, F + 0.4], [23, F]] as const) p.line(arc(-34, 101, r, r * 1.3, 2.4, 3.9, 6), w, { ends: [0.5, 0.5], color: TOMATO });
};

/** The same in the road, closed but for a gap, 124 × 52, its middle at the origin. */
const hatch = (p: Painter): void => {
  p.solid([-50, -22, -50, -22, 50, -22, 50, -22, 62, 22, 62, 22, -62, 22, -62, 22], COAL, L, { shade: 0, slip: 0 });
  face(p, 4, 6, 7, 0.3);
  p.solid([-54, -26, -54, -26, 46, -34, 46, -34, 56, -6, 56, -6, -62, 4, -62, 4], WOOD, L, { shade: 0.4 });
  for (const [a, b] of [[-22, -25], [14, 18]] as const) p.line([a, -29, b, -1], F, { ends: [1, 1] });
  p.line(ell(-3, -13, 7, 4), 7, { closed: true }).line(ell(-3, -13, 7, 4), 2.6, { closed: true, color: SUNFLOWER });
};
const trapdoor = (p: Painter): void => {
  // Boards, one of them open, and two eyes in the dark.
  const s = [-54, 58, -54, 58, 48, 52, 48, 52, 60, 106, 60, 106, -62, 112, -62, 112];
  p.solid(s, WOOD, L, { shade: 0.4 });
  for (const [a, b] of [[-30, -34], [26, 34]] as const) p.line([a, 57, b, 109], F + 0.4, { ends: [1, 1] });
  p.solid([-28, 64, -28, 64, 22, 61, 22, 61, 29, 98, 29, 98, -32, 101, -32, 101], COAL, M, { shade: 0, slip: 0 });
  face(p, -3, 82, 8, -0.4);
  p.solid([-27, 63, -27, 63, 22, 60, 22, 60, 30, 26, 30, 26, -21, 30, -21, 30], KRAFT, L, { shade: 0.45 });
  p.line(ell(4, 40, 7, 6), 7.4, { closed: true }).line(ell(4, 40, 7, 6), 2.8, { closed: true, color: SUNFLOWER });
  lines(p, F - 0.8, WOOD, [-16, 53, 12, 51], [-14, 44, -6, 43]);
};

/** On a ribbon at the origin, 54 × 80. With the small bus in it. */
const seal = (p: Painter): void => {
  for (const [k, x] of [[-1, -15], [1, 14]] as const) p.solid([k * 2, 0, k * 11, 2, x + k * 9, 44, x, 36, x - k * 7, 46, -k * 3, 8], SUNFLOWER, M, { shade: 0.35 });
  p.solid([-24, 26, -14, 11, 3, 8, 21, 14, 27, 30, 23, 48, 9, 58, -8, 56, -22, 47], WAX, L - 0.4, { shade: 0.5 });
  p.line(ell(1, 33, 16, 15.5), F - 0.4, { closed: true, color: DEEP_RED });
  at(1, 42, 0.32, (q) => smallBus(q, DEEP_RED))(p);
  shine(p, [-17, 30, -13, 20, -5, 15], F);
};
const wax = (p: Painter): void => {
  // The stick has been burning for a while; what drips is official.
  p.solid([12, 26, 30, 22, 36, 62, 30, 78, 24, 70, 20, 66], WAX, L, { shade: 0.5 });
  p.solid([17, 22, 11, 12, 20, -4, 28, 10, 27, 21], SUNFLOWER, M, { shade: 0.3 }).solid([18, 19, 16, 13, 20, 6, 24, 13, 23, 19], PAPER, 2, { shade: 0 });
  p.solid([30, 82, 35, 92, 29, 97, 24, 91], WAX, F, { shade: 0 });
  at(-16, 50, 1.02, seal)(p);
};

/** Paper, folded nine times. Its feet at the origin, 104 × 84. */
const swan = (p: Painter): void => {
  p.solid([-46, -24, -46, -24, -2, -8, -2, -8, 36, -20, 36, -20, 18, 0, 18, 0, -26, 0, -26, 0], PAPER, L - 0.6, { shade: 0.5 });
  p.solid([-10, -12, -10, -12, -50, -62, -50, -62, 0, -48, 0, -48, 22, -14, 22, -14], PAPER, L - 0.6, { shade: 0.3 });
  p.solid([-50, -62, -50, -62, 0, -48, 0, -48, -18, -26, -18, -26], MINT, F, { shade: 0.2, slip: 0 });
  p.solid([14, -10, 14, -10, 30, -72, 30, -72, 40, -66, 40, -66, 36, -20, 36, -20], PAPER, L - 0.6, { shade: 0.35 });
  p.solid([28, -72, 28, -72, 58, -58, 58, -58, 38, -56, 38, -56], TOMATO, M, { shade: 0.25 });
  p.blot(ell(35, -65, 2.6));
  lines(p, F - 0.8, INK, [-34, -16, -8, -11], [2, -44, 14, -20], [32, -58, 30, -26]);
};
const lesson = (p: Painter): void => {
  // The sheet it began with shows how it is done.
  p.solid([-54, 28, -54, 28, 18, 24, 18, 24, 24, 74, 24, 74, -50, 78, -50, 78], PINK, L, { shade: 0.3 });
  lines(p, F - 0.4, PAPER, [-52, 30, 22, 73], [18, 26, -48, 76], [-18, 26, -14, 76]);
  at(4, 116, 0.9, swan)(p);
};

/** Goes to the right. The middle of its rollers at the origin, 132 × 44. */
const conveyor = (p: Painter): void => {
  for (const x of [-40, 40]) rod(p, [x, 8, x, 26], 7, TIN, M);
  p.solid(rrect(-64, -15, 128, 30, 15), COAL, L, { shade: 0 });
  p.solid(rrect(-57, -8, 114, 16, 8), DEEP, 2, { shade: 0.2, slip: 0 });
  for (const x of [-48, -24, 0, 24, 48]) p.solid(ell(x, 0, 9), SUNFLOWER, F, { shade: 0.4 }).line([x - 5, -3, x + 5, 3], 2, { ends: [1, 1] });
  for (const x of [-50, -26, -2, 22, 46]) p.line([x, -13, x + 6, -13], 2.4, { ends: [1, 1], color: PAPER });
};
const conveyorHung = (p: Painter): void => {
  at(0, 86, 0.94, conveyor)(p);
  // Next, please.
  p.solid([-22, 42, -4, 38, 14, 42, 16, 60, 14, 70, -22, 70, -24, 58], TURQUOISE, L - 0.6, { shade: 0.45 });
  p.solid(ell(-4, 32, 15, 15), SKIN, L - 0.8, { shade: 0.3 });
  face(p, -1, 30, 5.6, 0.9);
  p.line([-9, 41, -2, 38, 5, 41], F, { ends: [0.6, 0.6] });
  p.blot([-20, 26, -14, 14, -2, 12, 8, 17, 12, 24, -4, 21]);
  for (const y of [36, 48, 60]) p.line([-50 + (y % 5), y, -32, y], F, { ends: [0.2, 1] });
};

const seam = (p: Painter): void => {
  // The tailor's hand has gone for tea; needle and thread still hold the cloth.
  p.solid([-54, 36, -54, 36, -2, 30, -2, 30, 1, 106, 1, 106, -50, 110, -50, 110], TOMATO, L, { shade: 0.5 });
  p.solid([4, 30, 4, 30, 50, 34, 50, 34, 54, 106, 54, 106, 6, 106, 6, 106], PINK, L, { shade: 0.45 });
  for (let i = 0; i < 6; i++) {
    const y = 40 + i * 9;
    p.line([-9, y, 13, y + 5], 7, { ends: [1, 1] }).line([-9, y, 13, y + 5], 2.8, { ends: [1, 1], color: SUNFLOWER });
  }
  p.line([12, 90, 30, 78, 22, 62, 40, 50, 48, 28], F, { ends: [1, 1], color: SUNFLOWER });
  p.line([30, 100, 54, 16], 8, { ends: [0.3, 1] }).line([31, 96, 53, 19], 3, { ends: [0.3, 1], color: TIN });
  p.blot(ell(52, 22, 1.6, 4));
};

// ----------------------------------------------------------------------------------------------------------------------------- list

const BELLY = 'belly.mid';

export const PICTURES3: Readonly<Record<string, PartPicture>> = {
  string: { hang: hung(ball, -6, 26), bolt: null },
  slide: { hang: hung(at(0, 122, 0.94, slide), -30, 28, 22, 40), bolt: null, into: BELLY, free: { box: [-62, -106, 66, 8], draw: slide } },
  postage: { hang: hung(stamps, -16, 34, 18, 38), bolt: { anchor: 'cab.window', turn: false, box: [-90, 34, -34, 100], draw: at(-62, 66, 0.72, stamp, -0.1) } },
  doorbell: { hang: hung(at(0, 91, 1.02, doorbell), 0, 20), bolt: { box: [-26, -150, 28, -70], draw: at(0, -88, 0.72, doorbell) }, free: { box: [-46, -76, 46, 30], draw: doorbell } },
  coach: { hang: hung(at(0, 70, 0.96, coach, 0.05), -30, 24, 32, 22), bolt: { anchor: 'door.bottom', turn: false, box: [-60, -52, 12, 44], draw: at(-24, -4, 0.8, coach, -0.08) } },
  'small-tickets': { hang: hung(smallTickets, -26, 56, 6, 45), bolt: { turn: false, swing: true, box: [-22, -4, 24, 66], draw: at(0, 0, 0.8, roll) } },
  'luggage-horn': { hang: hung(luggageHorn, 40, 16), bolt: { anchor: 'rear.top', turn: false, swing: true, box: [-34, -6, 14, 100], draw: (p) => { p.line([-8, 0, -8, 12], 3.6, { ends: [1, 1] }); at(-8, 52, 0.76, horn)(p); } } },
  periscope: { hang: hung(periscopeHung, 0, 20), bolt: { anchor: 'roof.front', box: [-162, -112, -88, 14], draw: at(-140, 6, 1, periscope) } },
  'second-small': { hang: hung(twoBuses, -20, 54, 28, 28), bolt: null, into: BELLY },
  'parcel-press': { hang: hung(at(0, 121, 0.9, press), -22, 21, 22, 20), bolt: null, into: BELLY, free: { box: [-56, -124, 56, 10], draw: press } },
  apprentice: { hang: hung(apprentice, 0, 26), bolt: null, into: BELLY },
  mattress: { hang: hung(at(0, 78, 1, mattress, -0.1), -46, 60, 48, 50), bolt: null, into: BELLY, free: { box: [-68, -50, 68, 34], draw: mattress } },
  stools: { hang: hung(stools, 0, 14), bolt: null, into: BELLY, free: { box: [-70, -56, 70, 6], draw: row } },
  tube: { hang: hung(tubeHung, 23, 22), bolt: { anchor: 'cab.roof', turn: false, box: [-118, -104, -46, 20], draw: at(-82, -4, 0.94, tube) }, free: { box: [-40, -324, 42, 22], draw: tubeDown } },
  'false-floor': { hang: hung(trapdoor, -18, 32, 26, 28), bolt: null, into: BELLY, free: { box: [-68, -40, 68, 28], draw: hatch } },
  wax: { hang: hung(wax, 10, 18, -16, 50), bolt: { anchor: 'rear.top', turn: false, swing: true, box: [-94, -6, -34, 66], draw: at(-64, 0, 0.96, seal) } },
  origami: { hang: hung(lesson, -36, 30, 10, 26), bolt: { anchor: 'roof.rear', turn: false, box: [40, -84, 150, 8], draw: at(92, 2, 0.92, swan) } },
  conveyor: { hang: hung(conveyorHung, -8, 14), bolt: { anchor: 'door.bottom', turn: false, box: [-150, 14, -6, 88], draw: at(-78, 52, 0.98, conveyor, -0.16) } },
  cousin: { hang: hung(cousin, 2, 30), bolt: null, into: BELLY },
  seam: { hang: hung(seam, -28, 34, 28, 32), bolt: null, into: BELLY },
};
