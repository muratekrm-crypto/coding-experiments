import { arc, ell, rrect, type Painter, type Pts } from '../../render/ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../render/palette.ts';
import { at, COAL, coin, DEEP, DEEP_RED, F, GLASS, GOLD, hung, L, M, MINT, rod, shine, STRAW, TIN, within, WOOD } from './pens.ts';
import type { PartPicture } from './pictures.ts';

/** The parts of Act IV. By now they are borrowed from a harbour, a building site and a town hall, and tied to the same small bus. */
const FOAM = mix(PAPER, TURQUOISE, 0.12);
const OLIVE = mix(mix(SUNFLOWER, TURQUOISE, 0.42), INK, 0.12);
const ROAD = mix(INK, TOMATO, 0.32);

const lines = (p: Painter, w: number, color: number, ...strokes: Pts[]): void => {
  for (const s of strokes) p.line(s, w, { ends: [0.6, 0.6], color });
};
const face = (p: Painter, x: number, y: number, r: number, look = 0): void => {
  for (const k of [-1, 1]) {
    p.solid(ell(x + k * r, y, r, r * 1.12), PAPER, r > 5 ? F : 2.2, { shade: 0, slip: 0 });
    p.blot(ell(x + k * r + look * r * 0.4, y + r * 0.1, r * 0.38, r * 0.46));
  }
};
/** Black and yellow, as everything that swings, falls or closes. */
const hazard = (p: Painter, x: number, y: number, w: number, h: number, line = M): void => {
  const s = rrect(x, y, w, h, Math.min(5, h / 3));
  p.solid(s, SUNFLOWER, line, { shade: 0.2 });
  within(p, s, () => {
    for (let i = -h; i < w + h; i += h * 1.15) p.blot([x + i, y + h + 2, x + i, y + h + 2, x + i + h, y - 2, x + i + h, y - 2, x + i + h * 1.55, y - 2, x + i + h * 1.55, y - 2, x + i + h * 0.55, y + h + 2, x + i + h * 0.55, y + h + 2]);
  });
  p.line(s, line, { closed: true });
};

// ------------------------------------------------------------------------------------------------------------------------- the door

/** A gate for airships. Its foot at y = 0, 112 × 84. */
const gate = (p: Painter): void => {
  const s = rrect(-54, -84, 108, 84, 6);
  p.solid(s, TIN, L, { shade: 0.45 });
  within(p, s, () => {
    for (let y = -72; y < -18; y += 12) p.line([-54, y, 54, y], F - 0.8, { press: 0.2 });
  });
  p.line(s, L, { closed: true });
  hazard(p, -57, -20, 114, 20);
  for (const x of [-30, 0, 30]) p.solid(rrect(x - 9, -66, 18, 13, 3), GLASS, F, { shade: 0, slip: 0 });
  face(p, 0, -59, 4.2, -0.8);
};
/** Rolled up over the lips, with the last of it hanging down. */
const rolled = (p: Painter): void => {
  p.solid(rrect(-74, -44, 148, 34, 17), TIN, L, { shade: 0.6 });
  for (const x of [-52, -26, 0, 26, 52]) p.line([x, -42, x + 4, -27, x, -12], F, { ends: [0.4, 0.4] });
  hazard(p, -68, -12, 136, 20);
  p.solid(ell(74, -27, 10, 18), COAL, M, { shade: 0 }).solid(ell(74, -27, 4, 7), SUNFLOWER, 2, { shade: 0 });
};

const crane = (p: Painter): void => {
  // The mast, the arm, and what it is for. Foot at the origin, 190 × 176.
  for (const x of [-15, 15]) rod(p, [x, 0, x * 0.7, -120], 7, SUNFLOWER, 5.5);
  for (let i = 0; i < 5; i++) lines(p, 4, INK, [i % 2 ? 13 : -13, -10 - i * 22, i % 2 ? -12 : 12, -30 - i * 22]);
  rod(p, [-96, -140, 64, -122], 7, SUNFLOWER, 5.5);
  rod(p, [-92, -128, 60, -108], 5, SUNFLOWER, 5);
  for (let i = 0; i < 7; i++) lines(p, 3.4, INK, [-88 + i * 21, i % 2 ? -139 + i * 2.4 : -127 + i * 2.8, -68 + i * 21, i % 2 ? -125 + i * 2.8 : -136 + i * 2.4]);
  rod(p, [-94, -140, 0, -172, 62, -122], 3, TIN, 4);
  p.solid(rrect(42, -118, 32, 30, 4), COAL, M, { shade: 0.2 });
  p.solid([-20, -112, -20, -112, -22, -146, -22, -146, 14, -148, 14, -148, 18, -112, 18, -112], TOMATO, L - 0.5, { shade: 0.45 });
  p.solid(rrect(-17, -140, 22, 16, 3), GLASS, F, { shade: 0, slip: 0 });
  face(p, -7, -132, 4.2, -1);
  p.line([-84, -128, -84, -92], F, { ends: [1, 1] });
  hook(p, -84, -92, 0.62);
};
const hook = (p: Painter, x: number, y: number, s: number): void => at(x, y, s, (q) => {
  q.solid(rrect(-15, -4, 30, 26, 7), SUNFLOWER, L, { shade: 0.4 }).solid(ell(0, 9, 5), INK, 1, { shade: 0 });
  q.line([0, 22, 2, 40, 20, 52, 12, 74, -10, 72, -19, 56], 15, { ends: [1, 0.7] }).line([0, 22, 2, 40, 20, 52, 12, 74, -10, 72, -19, 56], 6.5, { ends: [1, 0.5], color: TIN });
})(p);

/** Its ring at the origin, 96 × 118. */
const ball = (p: Painter): void => {
  p.line(arc(0, 4, 8, 9, 0, Math.PI * 2, 10), 5, { ends: [1, 1] });
  p.solid(ell(0, 62, 46), COAL, L, { shade: 0 });
  p.line(arc(0, 62, 34, 34, 3.5, 4.6, 7), F + 1, { ends: [0.3, 0.3], color: mix(COAL, PAPER, 0.5) });
  face(p, 6, 48, 8, -0.7);
  // With a cushion on it. We are not barbarians.
  const c: Pts = [-60, 48, -46, 40, -26, 46, -8, 74, -2, 96, -14, 108, -36, 100, -56, 72];
  p.solid(c, PINK, L, { shade: 0.5 });
  lines(p, F, PAPER, [-50, 54, -34, 60, -18, 84, -14, 96]);
  p.solid(ell(-32, 74, 4.4), SUNFLOWER, F, { shade: 0 });
  p.line([-54, 44, 0, 20, 44, 44], M, { ends: [1, 1], color: SUNFLOWER }).line([-10, 105, 28, 100, 45, 74], M, { ends: [1, 1], color: SUNFLOWER });
};

const carpet = (p: Painter): void => {
  p.solid([-54, 30, -54, 30, 8, 24, 8, 24, 20, 104, 20, 104, -42, 114, -42, 114], TOMATO, L, { shade: 0.4 });
  p.line([-45, 37, 1, 33, 12, 98, -34, 106], F, { closed: true, color: SUNFLOWER });
  for (let i = 0; i < 7; i++) p.line([-40 + i * 9.6, 113 - i * 1.6, -39 + i * 9.6, 123 - i * 1.6], F, { ends: [1, 0.6], color: GOLD });
  p.solid(ell(34, 64, 21, 42, 0.12), DEEP_RED, L, { shade: 0.4 });
  p.line(arc(36, 64, 11, 26, -1.2, 4.4, 14), F, { ends: [0.4, 0.8], color: SUNFLOWER });
};
/** It hangs out over the lower lip. */
const tongue = (p: Painter): void => {
  p.solid([10, -14, 10, -14, 16, 14, -26, 30, -78, 34, -116, 52, -116, 52, -126, 30, -84, 10, -30, 6], TOMATO, L, { shade: 0.4 });
  p.line([8, 6, -28, 22, -80, 27, -112, 42], F, { ends: [0.6, 0.6], color: SUNFLOWER }).line([4, -8, -32, 13, -84, 17, -118, 34], F, { ends: [0.6, 0.6], color: SUNFLOWER });
  for (let i = 0; i < 4; i++) p.line([-117 - i * 2, 50 - i * 6, -128 - i * 2, 54 - i * 6], F, { ends: [1, 0.6], color: GOLD });
};

const bucket = (p: Painter): void => {
  // Its foot at the origin, 84 × 88.
  p.line([-32, -52, -26, -88, 26, -88, 32, -52], 6, { ends: [1, 1] });
  p.solid([-34, -52, -34, -52, 34, -52, 34, -52, 25, 0, 25, 0, -25, 0, -25, 0], TURQUOISE, L, { shade: 0.55 });
  p.line([-30, -22, 0, -18, 30, -22], F, { ends: [0.6, 0.6] });
  for (const [x, y, r] of [[-30, -54, 13], [-10, -62, 16], [14, -58, 15], [32, -52, 12], [-38, -36, 8], [40, -34, 7]] as const) p.solid(ell(x, y, r), FOAM, F + 0.8, { shade: 0.25, slip: 0 });
  for (const [x, y, r] of [[-44, -76, 5], [36, -82, 6], [4, -88, 4]] as const) p.line(ell(x, y, r), F - 0.6, { closed: true, color: PAPER });
};

// ------------------------------------------------------------------------------------------------------------------------- the roof

/** Mouth to the upper right. Its foot at the origin, 128 × 108. */
const cannon = (p: Painter): void => {
  p.solid([-42, -34, -18, -68, 52, -96, 52, -96, 66, -62, 66, -62, 0, -26, -30, -16], TOMATO, L, { shade: 0.5 });
  p.solid(ell(59, -79, 10, 20, -0.4), COAL, L - 0.5, { shade: 0 });
  for (const x of [-2, 24]) p.line([x - 8, -72 - x * 0.36, x + 6, -34 - x * 0.45], 9, { ends: [1, 1] }).line([x - 8, -72 - x * 0.36, x + 6, -34 - x * 0.45], 4, { ends: [1, 1], color: SUNFLOWER });
  p.solid(ell(-14, -20, 21), WOOD, L, { shade: 0.4 }).solid(ell(-14, -20, 6), SUNFLOWER, F, { shade: 0 });
  p.line([-14, -38, -14, -2], F, { ends: [1, 1] }).line([-32, -20, 4, -20], F, { ends: [1, 1] });
};
const party = (p: Painter): void => {
  const bits = [[62, 14, TURQUOISE, 0.4], [44, 8, SUNFLOWER, 1.2], [24, 18, PINK, 0.1], [54, 34, PAPER, 0.8], [2, 30, TURQUOISE, 1.8], [36, 26, TOMATO, 2.4], [12, 6, PAPER, 0.5]] as const;
  for (const [x, y, c, r] of bits) at(x, y, 1, (q) => q.solid([-6, -4, -6, -4, 6, -4, 6, -4, 6, 4, 6, 4, -6, 4, -6, 4], c, F, { shade: 0, slip: 0 }), r)(p);
  at(-14, 122, 0.94, cannon)(p);
};

/** Foot at the origin, 132 × 150. */
const mill = (p: Painter): void => {
  p.solid([-24, 0, -24, 0, -16, -74, 16, -74, 24, 0, 24, 0], PAPER, L, { shade: 0.5 });
  p.solid([-20, -72, 0, -98, 20, -72, 20, -72, -20, -72], TOMATO, L, { shade: 0.4 });
  p.solid(rrect(-7, -22, 14, 22, 6), WOOD, F, { shade: 0.2 }).solid(ell(0, -48, 6), GLASS, F, { shade: 0, slip: 0 });
  for (let i = 0; i < 4; i++) at(0, -80, 1, (q) => {
    q.line([0, 0, 0, -58], 6, { ends: [1, 1] });
    q.solid([2, -12, 2, -12, 22, -16, 22, -16, 20, -58, 20, -58, 2, -56, 2, -56], i % 2 ? SUNFLOWER : TURQUOISE, M, { shade: 0.3 });
    q.line([3, -28, 20, -30], F - 1).line([3, -42, 20, -44], F - 1);
  }, i * (Math.PI / 2) + 0.35)(p);
  p.solid(ell(0, -80, 7), TOMATO, M, { shade: 0 });
};

// ------------------------------------------------------------------------------------------------------------------------- the cab

const tickets = (p: Painter): void => {
  for (const [i, c] of ([PINK, MINT, SUNFLOWER] as const).entries()) at(-4 + i * 4, 44 + i * 30, 1, (q) => {
    q.solid([-48, -14, -48, -14, 46, -16, 46, -16, 44, -4, 47, 6, 46, 14, 46, 14, -46, 15, -46, 15, -44, 4, -49, -6], c, L - 1, { shade: 0.3 });
    // There, and back.
    q.line([-32, -4, -2, -5], M, { ends: [1, 1] }).line([-10, -11, -1, -5, -10, 1], M, { ends: [1, 1] });
    q.line([2, 6, 32, 5], M, { ends: [1, 1] }).line([11, 0, 2, 6, 11, 12], M, { ends: [1, 1] });
  }, 0.08 - i * 0.07)(p);
};
/** Its foot at the origin, 76 × 112. */
const urn = (p: Painter): void => {
  for (const x of [-20, 20]) rod(p, [x * 0.8, -12, x, 0], 7, WOOD, M);
  p.solid([-28, -14, -34, -46, -26, -82, 26, -82, 34, -46, 28, -14], GOLD, L, { shade: 0.6 });
  p.solid([-24, -82, -12, -98, 12, -98, 24, -82], TOMATO, L - 0.5, { shade: 0.3 }).solid(ell(0, -102, 6), SUNFLOWER, F, { shade: 0 });
  p.solid(rrect(-17, -64, 34, 26, 5), PAPER, F, { shade: 0.1, slip: 0 });
  face(p, 0, -52, 6, 0.6);
  p.line([34, -34, 46, -34, 46, -24], 9, { ends: [1, 1] }).line([34, -34, 46, -34, 46, -24], 3.6, { ends: [1, 1], color: TIN });
  p.blot(ell(46, -14, 2.8, 4));
  shine(p, [-24, -72, -28, -48], F);
};
const urnHung = (p: Painter): void => {
  at(-8, 122, 0.98, urn)(p);
  p.solid([38, 108, 38, 108, 62, 108, 62, 108, 58, 124, 42, 124], PAPER, F, { shade: 0.2 });
  p.line([44, 98, 49, 91, 45, 84], F, { ends: [0.4, 0.4], color: PAPER });
};

/** Its foot at the origin, 96 × 92. */
const turnstile = (p: Painter): void => {
  p.solid(rrect(-34, -78, 40, 78, 7), DEEP, L, { shade: 0.5 });
  p.solid(rrect(-26, -68, 24, 14, 3), PAPER, F, { shade: 0, slip: 0 });
  p.line([-20, -61, -8, -61], F, { ends: [1, 1], color: TOMATO });
  for (const a of [-0.5, 1.6, 3.7]) rod(p, [2, -42, 2 + 46 * Math.cos(a), -42 + 46 * Math.sin(a)], 6, TIN, 5.5);
  p.solid(ell(2, -42, 12), SUNFLOWER, M, { shade: 0.4 });
  coin(p, -14, -36, 6.5);
};

/** A horn from the roof of a factory. Its neck at the origin, 118 × 74, mouth to the left. */
const hooter = (p: Painter): void => {
  rod(p, [30, 6, 34, 30], 10, TIN, M + 1);
  p.solid([-62, -38, -50, -34, 6, -14, 42, -13, 50, 0, 42, 13, 6, 14, -50, 34, -62, 38], SUNFLOWER, L, { shade: 0.5 });
  p.solid(ell(-59, 0, 12, 38), COAL, L - 0.6, { shade: 0 });
  p.line([8, -14, 12, 0, 8, 14], M, { ends: [0.7, 0.7] }).line([26, -13, 30, 0, 26, 13], M, { ends: [0.7, 0.7] });
  p.solid(ell(46, 0, 9, 14), TOMATO, M, { shade: 0.3 });
};
const hooterHung = (p: Painter): void => {
  at(8, 66, 0.96, hooter, 0.18)(p);
  lines(p, M, PAPER, [-60, 30, -66, 18], [-46, 104, -54, 116], [-28, 32, -26, 20]);
};

const forms = (p: Painter): void => {
  for (const [i, c] of ([SUNFLOWER, PINK, PAPER] as const).entries()) at(14 - i * 13, 34 + i * 6, 1, (q) => {
    q.solid([-36, 0, -36, 0, 34, -2, 34, -2, 36, 70, 36, 70, -34, 74, -34, 74], c, L - 0.8, { shade: 0.25 });
    if (i < 2) return;
    for (let k = 0; k < 4; k++) q.line([-25, 14 + k * 10, 22 - 8 * (k % 2), 13 + k * 10], F - 0.6, { ends: [0.7, 0.7], color: COAL });
    q.line(ell(14, 56, 15, 11), M, { closed: true, color: TOMATO }).line([4, 58, 12, 63, 25, 48], M, { ends: [0.8, 0.8], color: TOMATO });
  }, 0.1 - i * 0.09)(p);
  p.line([-2, 26, -4, 40, 4, 42, 5, 24], F, { ends: [1, 1], color: DEEP });
};

/** Blown up to twice what was meant. Its middle at the origin, 104 × 92. */
const airbag = (p: Painter): void => {
  p.solid([-46, -10, -36, -38, -4, -46, 32, -40, 50, -8, 42, 30, 10, 44, -30, 38], PAPER, L, { shade: 0.5 });
  lines(p, F, mix(INK, PAPER, 0.3), [-30, -30, -16, -8], [30, -32, 16, -10], [36, 26, 18, 10], [-32, 28, -14, 10]);
  p.solid([-12, -20, 12, -21, 7, 4, -6, 5], TOMATO, F, { shade: 0 }).solid(ell(0, 16, 7), TOMATO, F, { shade: 0 });
  face(p, 0, -31, 5, 0.2);
};

// ------------------------------------------------------------------------------------------------------------------------- the skirt, and inside

const rope = (p: Painter): void => {
  for (const [r, y] of [[44, 66], [36, 74], [30, 82]] as const) {
    p.line(ell(-4, y, r, r * 0.66), 17, { closed: true }).line(ell(-4, y, r, r * 0.66), 9, { closed: true, color: STRAW });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      p.line([-4 + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4) * 0.66, -4 + Math.cos(a + 0.12) * (r + 4), y + Math.sin(a + 0.12) * (r + 4) * 0.66], 2.2, { ends: [1, 1], color: WOOD });
    }
  }
  hook(p, 46, 84, 0.52);
};

/** Its foot at the origin, 70 × 104. */
const can = (p: Painter): void => {
  p.solid([-28, -62, -28, -62, 28, -62, 28, -62, 30, 0, 30, 0, -30, 0, -30, 0], OLIVE, L, { shade: 0.5 });
  p.solid([-28, -62, -8, -84, 10, -84, 28, -62], SUNFLOWER, L - 0.6, { shade: 0.3 });
  p.line([2, -82, 26, -104, 44, -108], 11, { ends: [1, 0.6] }).line([2, -82, 26, -104, 44, -108], 5, { ends: [1, 0.5], color: TIN });
  p.solid(rrect(-20, -48, 40, 34, 5), PAPER, F, { shade: 0.1, slip: 0 });
  p.line([-12, -22, 2, -34, 14, -42], F, { ends: [1, 1], color: DEEP });
  for (const [x, y] of [[-6, -34], [6, -26], [0, -42]] as const) p.solid(ell(x, y, 5, 6.5, 0.6), OLIVE, 2.4, { shade: 0.2, slip: 0 });
  p.solid(ell(52, -98, 4, 6), SUNFLOWER, F, { shade: 0 });
};

/** Drives to the left. The foot of its drum at the origin; 176 × 128. */
const roller = (p: Painter): void => {
  p.solid([-14, -56, -14, -56, 74, -56, 74, -56, 78, -26, 78, -26, -8, -26, -8, -26], TOMATO, L, { shade: 0.5 });
  p.solid([-50, -66, -50, -66, 6, -66, 6, -66, 6, -52, 6, -52, -44, -52, -44, -52], TOMATO, M, { shade: 0.3 });
  p.solid(rrect(-34, -96, 14, 32, 4), COAL, M, { shade: 0 });
  rod(p, [24, -56, 24, -112], 5, TIN, M);
  rod(p, [70, -56, 70, -112], 5, TIN, M);
  p.solid([12, -112, 20, -124, 76, -124, 84, -112], SUNFLOWER, L - 0.6, { shade: 0.4 });
  // Whoever drives it is in no hurry.
  p.solid([34, -56, 36, -78, 48, -84, 60, -78, 62, -56], DEEP, M, { shade: 0.3 });
  p.solid(ell(48, -92, 13), mix(PINK, SUNFLOWER, 0.35), M + 0.4, { shade: 0.3 });
  face(p, 43, -94, 4.6, -1);
  p.blot([34, -99, 40, -106, 56, -106, 63, -98, 48, -101]);
  p.line([37, -86, 46, -84, 52, -87], F, { ends: [0.5, 0.5] });
  p.solid(ell(-42, -30, 31), TIN, L, { shade: 0.5 });
  p.line(ell(-42, -30, 19), F, { closed: true }).solid(ell(-42, -30, 6), SUNFLOWER, F, { shade: 0 });
  p.solid(ell(54, -23, 24), COAL, L, { shade: 0 }).solid(ell(54, -23, 10), SUNFLOWER, F, { shade: 0.3 });
};

const lane = (p: Painter): void => {
  p.solid([-40, 118, -40, 118, -14, 32, -14, 32, 18, 32, 18, 32, 48, 118, 48, 118], ROAD, L, { shade: 0.3 });
  for (const [y, h, w] of [[40, 10, 4], [58, 13, 5.5], [82, 18, 7.5], [108, 9, 9]] as const) p.line([3, y, 3.4, y + h], w, { ends: [1, 1], color: PAPER, press: 0 });
  p.solid([22, 24, 22, 24, 60, 22, 60, 22, 62, 58, 62, 58, 24, 60, 24, 60], TURQUOISE, L - 0.6, { shade: 0.35 });
  p.line([42, 30, 42, 52], 6, { ends: [1, 1], color: PAPER }).line([31, 41, 53, 41], 6, { ends: [1, 1], color: PAPER });
  rod(p, [44, 60, 46, 104], 5, TIN, M);
};
/** A strip of new road, screwed under the skirt. */
const kerb = (p: Painter): void => {
  p.solid([-92, -8, -92, -8, 92, -10, 92, -10, 96, 18, 96, 18, -96, 20, -96, 20], ROAD, L - 0.6, { shade: 0.25 });
  for (const x of [-72, -34, 4, 42, 80]) p.line([x - 10, 5, x + 8, 5], 6, { ends: [1, 1], color: PAPER, press: 0 });
};

/** What the hand holds in front of the office block. The rubber at the origin, 92 × 128. */
const stamp = (p: Painter): void => {
  p.solid([-44, -20, -44, -20, 44, -20, 44, -20, 46, -4, 46, -4, -46, -4, -46, -4], WOOD, L, { shade: 0.4 });
  p.line([-42, 0, 42, 0], 8, { ends: [1, 1], color: TOMATO });
  p.solid([-16, -20, -20, -34, -8, -52, -12, -70, 12, -70, 8, -52, 20, -34, 16, -20], WOOD, L, { shade: 0.5 });
  p.solid(ell(0, -86, 21, 23), DEEP_RED, L, { shade: 0.6 });
  shine(p, [-11, -90, -8, -98, 0, -102], F + 0.6);
};

const BELLY = 'belly.mid';

/** What the hand is lent at a stop: nobody can buy it. `hud.bolted.sprite(id, 'free')`. */
export const LENT: Readonly<Record<string, NonNullable<PartPicture['free']>>> = { stamp: { box: [-54, -114, 54, 8], draw: stamp } };

export const PICTURES4: Readonly<Record<string, PartPicture>> = {
  hangar: { hang: hung(at(0, 120, 1, gate), -40, 38, 40, 38), bolt: { anchor: 'door.top', box: [-90, -52, 92, 14], draw: rolled } },
  crane: { hang: hung(at(14, 124, 0.62, crane), 8, 20), bolt: { box: [-112, -184, 86, 8], draw: crane }, free: { box: [-28, -10, 28, 86], draw: (p) => hook(p, 0, 0, 1) } },
  'wrecking-ball': { hang: hung(at(4, 14, 0.96, ball), 4, 14), bolt: { turn: false, swing: true, box: [-68, -10, 54, 116], draw: ball }, free: { box: [-68, -10, 54, 116], draw: ball } },
  'red-carpet': { hang: hung(carpet, -40, 32, 6, 26), bolt: { anchor: 'door.bottom', turn: false, box: [-138, -22, 24, 66], draw: tongue } },
  confetti: { hang: hung(party, -12, 40), bolt: { box: [-50, -108, 78, 8], draw: cannon } },
  'return-tickets': { hang: hung(tickets, -30, 32, 30, 28), bolt: { anchor: 'cab.window', turn: false, box: [-116, 22, -40, 110], draw: at(-78, 24, 0.66, tickets) } },
  'coffee-urn': { hang: hung(urnHung, -8, 18), bolt: { turn: false, box: [-52, -116, 60, 8], draw: at(0, 2, 1, urn) } },
  windmill: { hang: hung(at(0, 122, 0.76, mill), 0, 20), bolt: { box: [-74, -152, 74, 8], draw: mill } },
  'soap-bucket': { hang: hung(at(0, 122, 1.04, bucket), -14, 30, 14, 30), bolt: { turn: false, box: [-52, -10, 54, 102], draw: at(0, 94, 1, bucket) } },
  'tow-rope': { hang: hung(at(0, -8, 1, rope), -6, 32), bolt: { turn: false, box: [-60, -4, 66, 92], draw: at(0, -30, 0.9, rope) } },
  'oil-can': { hang: hung(at(-6, 122, 0.94, can), 0, 40), bolt: null, into: BELLY },
  turnstile: { hang: hung(at(4, 118, 1.06, turnstile), -14, 34), bolt: { turn: false, box: [-42, -96, 56, 8], draw: turnstile } },
  hooter: { hang: hung(hooterHung, 36, 50), bolt: { turn: false, box: [-64, -100, 66, -12], draw: at(6, -56, 0.9, hooter) } },
  steamroller: { hang: hung(at(-12, 118, 0.66, roller), -10, 36, 34, 36), bolt: null, into: BELLY, free: { box: [-80, -132, 92, 8], draw: roller } },
  triplicate: { hang: hung(forms, 0, 34), bolt: { turn: false, box: [-66, -56, 64, 56], draw: at(0, -70, 0.98, forms, 0.05) } },
  'air-bag': { hang: hung(at(0, 72, 1.1, airbag), -20, 28, 20, 26), bolt: { turn: false, box: [-56, -56, 62, 50], draw: airbag } },
  lane: { hang: hung(lane, 0, 32), bolt: { box: [-102, -14, 102, 28], draw: kerb } },
};

