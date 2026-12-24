import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../palette.ts';
import { BLUSH, BRICK, D, DEEP, ell, F, glass, lumps, MINT, mouth, ORANGE, plate, poly, pupil, quad, rim, SAND, slats, W, WOOD, type Kit } from '../kit.ts';
import type { GiantArt } from '../types.ts';

/** Campus: a lecture hall in the third hour of the afternoon. Blinds for lids, books for brows, and a cap that it has not earned. */
const EYE = { rx: 54, ry: 50 };
const TIERS = [[-150, -66, 440, 11], [-150, -154, 440, 11], [-112, -242, 440, 10], [92, -330, 440, 6]] as const;
const GLASS = [-176, -30, -176, -30, -176, -226, -176, -226, -96, -300, -96, -300, 50, -330, 50, -330, 118, -386, 118, -386, 440, -424, 440, -424, 462, -404, 462, -404, 460, -30, 460, -30];

const back = (k: Kit): void => {
  k.flat(GLASS, mix(ORANGE, SUNFLOWER, 0.4));
  k.tone(GLASS, TOMATO, (x, y) => 0.15 + 0.4 * Math.max(0, (y + 200) / 200) + 0.2 * Math.max(0, (x - 200) / 250));
  // The professor has filled the board, long ago.
  k.piece(quad(-168, -222, 60, 88), DEEP, D, 0).line([-158, -204, -120, -204], F, [1, 1], PAPER).line([-158, -188, -130, -188], F, [1, 1], PAPER).line([-158, -172, -122, -172], F, [1, 1], PAPER).line([-158, -156, -140, -156], F, [1, 1], PAPER);
};
const walls = (k: Kit): void => {
  const s = [-470, 6, -470, 6, -482, -300, -482, -300, -190, -330, -190, -330, 452, -474, 452, -474, 484, -446, 484, -446, 480, 6, 480, 6];
  k.p.fill(s, SUNFLOWER, { slip: 0.8 });
  k.tone(s, SUNFLOWER, (x, y) => 0.55 * Math.max(0, (y + 110) / 110) + 0.3 * Math.max(0, (x - 380) / 100));
  k.bricks(-470, -290, 90, 280, 8, 3, mix(ORANGE, BRICK, 0.5));
  k.hole(GLASS).edge(s, W);
  k.p.line(GLASS, W * 2.2, { closed: true, press: 0 }).line(GLASS, W * 0.95, { closed: true, press: 0, color: PAPER });
  // The roof climbs with the rows.
  k.block([-206, -318, -206, -318, -198, -344, -198, -344, 456, -492, 456, -492, 504, -454, 504, -454, 496, -436, 496, -436, 446, -466, 446, -466], DEEP, { shade: 0.3 });
  k.block(plate(-496, -314, 306, 26, 7), DEEP, { shade: 0.3 });
};
const desks = (k: Kit): void => {
  for (const [i, [x0, y, x1]] of TIERS.entries()) {
    const s = quad(x0 - 24, y + 8, x1 - x0 + 40, 34);
    k.within(GLASS, () => {
      k.block(s, WOOD, { w: D * 1.2, shade: 0.5 });
      k.piece(quad(x0 - 28, y + 2, x1 - x0 + 48, 11), mix(WOOD, SUNFLOWER, 0.4), D, 0);
      for (let x = x0 + 40; x < x1; x += 108) k.line([x, y + 14, x, y + 40], F, [1, 1]);
      // Books, cups, and what one scratches into a desk.
      for (let j = 0; j < 5; j++) {
        const x = x0 + 34 + j * 118 + (i % 2) * 40;
        if (x > x1 - 30) continue;
        if ((i + j) % 3 === 0) k.piece(quad(x - 17, y - 7, 34, 9), TOMATO, F, 0).piece(quad(x - 13, y - 15, 28, 8), PAPER, F, 0);
        else if ((i + j) % 3 === 1) k.piece(poly(x - 7, y + 2, x - 9, y - 15, x + 9, y - 15, x + 7, y + 2), PAPER, F, 0).line([x - 8, y - 10, x + 8, y - 10], 4, [1, 1], TOMATO);
        else k.line([x - 8, y + 24, x, y + 32, x + 9, y + 20], F, [0.5, 0.4], mix(WOOD, INK, 0.5));
      }
    });
  }
};
const front = (k: Kit): void => {
  // Ivy, from the time when it was a new idea.
  for (const [x, y, r] of [[-470, -30, 26], [-474, -66, 23], [-462, -98, 19], [-478, -122, 16], [-202, -24, 24], [-196, -54, 17]] as const) k.piece(lumps(x, y, r, r * 0.9, 7, x), TURQUOISE, D, 0.4).tone(lumps(x, y, r, r * 0.9, 7, x), TURQUOISE, 0.35);
  for (const x of [-440, -230]) k.p.tone(ell(x, -128, 24, 18), TOMATO, () => 0.55, { slip: 0 });
  k.piece(plate(-428, -20, 186, 13, 4), PAPER, D, 0).piece(plate(-444, -9, 218, 15, 4), SAND, D, 0);
};
const cap = (k: Kit): void => {
  // The mortarboard.
  k.block([-420, -310, -420, -310, -414, -368, -340, -382, -262, -368, -254, -310, -254, -310, -338, -298], mix(INK, TURQUOISE, 0.3), { shade: 0 });
  k.block(poly(-520, -378, -346, -424, -164, -388, -330, -336), mix(INK, TURQUOISE, 0.42), { shade: 0.4 });
  k.line([-498, -378, -346, -414], F, [0.5, 0.5], MINT).line([-342, -380, -204, -376, -196, -368], D, [1, 1], TOMATO).dot(-342, -381, 8).dot(-342, -381, 4.6, TOMATO);
};
const eyeAt = (x: number) => ({ x, y: -210, ...EYE, shape: 'rect' as const });

export const campus: GiantArt = {
  kind: 'campus',
  box: [-560, -530, 540, 40],
  outline: [
    -470, 6, -470, 6, -480, -286, -480, -286, -496, -290, -496, -314, -496, -314, -418, -316, -418, -316, -416, -354, -416, -354, -520, -378, -520, -378, -346, -424, -346, -424, -164, -388, -164, -388, -260, -358, -260, -358, -256, -330, -198, -344, -198, -344,
    456, -492, 456, -492, 504, -454, 504, -454, 497, -438, 484, -442, 484, -442, 480, 6, 480, 6,
  ],
  theme: 'students',
  back: [back],
  front: [walls, desks, front, cap],
  rows: TIERS.map(([x0, y, x1, n]) => ({ at: [x0 + 16, y - 16, x1 - 16, y - 16] as const, n, r: 27 })),
  eyes: [eyeAt(-405), eyeAt(-265)],
  eye: {
    glass: glass('rect', EYE.rx, EYE.ry),
    lid: slats('rect', EYE.rx, EYE.ry, BLUSH, 9, (k) => void k.line([-30, -60, -30, 60], F * 0.8, [1, 1]).line([30, -60, 30, 60], F * 0.8, [1, 1])),
    rim: rim('rect', EYE.rx, EYE.ry, 11, PAPER, (k) => {
      // Rings under the eyes: flower boxes that nobody has watered.
      k.piece(plate(-60, EYE.ry + 2, 120, 15, 5), WOOD, D, 0);
    }),
  },
  pupil: pupil(28, 'grad'),
  brow: (k) => {
    k.block(plate(-58, -10, 116, 22, 5), TOMATO, { w: D * 1.3, shade: 0.4 }).piece(plate(-50, 4, 108, 8, 2), PAPER, F, 0);
    k.line([-36, -8, -36, 4], 5, [1, 1], SUNFLOWER).line([32, -8, 32, 4], 5, [1, 1], SUNFLOWER);
    k.block(plate(-46, -26, 96, 17, 4), TURQUOISE, { w: D * 1.2, shade: 0.4 }).line([-20, -18, 24, -18], F, [1, 1], PAPER);
  },
  browAt: -78,
  manner: { mouth: 'flat', top: 0.36, tilt: 0.14 },
  mouth: { x: -335, y: -78, w: 176, h: 96, draw: mouth(176, 96, { frame: WOOD, teeth: PAPER, n: 7, tongue: PINK, w: 9 }) },
  hangs: [{ pic: 'tassel', x: -198, y: -370, long: 70 }],
  sign: {
    x: -112, y: -250, w: 168, h: 72, color: PAPER, long: 80,
    draw: (k) => {
      k.line([-56, -38, 0, -72, 56, -38], F, [1, 1]);
      k.block(plate(-84, -38, 168, 74, 5), PAPER, { w: W * 0.8, shade: 0.3 });
      for (const y of [-18, 22]) k.line([-74, y, 74, y], F * 0.8, [1, 1], MINT);
      k.line([-62, -34, -62, 32], F * 0.8, [1, 1], PINK).dot(0, -72, 6).dot(0, -72, 3, TOMATO);
    },
  },
  more: {
    tassel: {
      box: [-20, -10, 20, 92],
      draw: (k) => void k.line([0, 0, 0, 40], D * 1.1, [1, 1], TOMATO).block([-8, 36, 0, 30, 8, 36, 13, 84, 13, 84, -13, 84, -13, 84], TOMATO, { w: D, shade: 0.4 }).piece(plate(-10, 42, 20, 9, 3), SUNFLOWER, F, 0).line([-3, 56, -4, 80], F * 0.8, [1, 1]).line([4, 56, 5, 80], F * 0.8, [1, 1]),
    },
    zed: {
      box: [-30, -34, 30, 30],
      draw: (k) => {
        const z = poly(-20, -24, 22, -24, 22, -14, -2, 12, 22, 12, 22, 24, -22, 24, -22, 14, 3, -12, -20, -12);
        k.piece(z, PAPER, D * 1.1, 0.3);
      },
    },
    bubble: {
      box: [-46, -46, 46, 46],
      draw: (k) => void k.piece(ell(0, 0, 38, 38, 0, 14), mix(PAPER, TURQUOISE, 0.22), D, 0.4).shine([-24, 2, -18, -16, -4, -26], 5).shine([20, 14, 14, 22], 3.6),
    },
  },
  over: (s) => {
    const deep = s.glide('deep', s.mood === 'asleep' ? 1 : 0, 0.1);
    if (deep < 0.03) return;
    const b = 0.35 + 0.75 * Math.max(0, (s.pose.breath ?? 0) * -0.5 + 0.5);
    s.lay('bubble', -300 + 30 * b, -70 + 6 * b, { sx: b * deep, nx: 3, ny: 3 });
    if (s.every('zed', 0.85)) s.fly('zed', -200, -410, { vx: -30 + 22 * Math.sin(s.time * 3), vy: -110, size: 0.55, grow: 0.55, life: 2, spin: 0.25, rot: -0.2 });
  },
};
