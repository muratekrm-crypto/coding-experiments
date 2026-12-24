import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../palette.ts';
import { BRASS, BRICK, D, DEEP, ell, F, glass, MINT, mouth, NIGHT, ORANGE, plate, poly, pupil, quad, rim, SAND, slats, STONE, W, type Kit } from '../kit.ts';
import type { GiantArt } from '../types.ts';

/** Ministry: four floors of forms. Its teeth are its columns, its brows two stone gables; it closes in one minute. */
const EYE = { rx: 54, ry: 52 };
const COLS = [-8, 82, 172, 262, 352, 442];
const FLOORS = [-96, -196, -296];

const back = (k: Kit): void => {
  k.flat(quad(-60, -370, 560, 350), mix(SUNFLOWER, ORANGE, 0.4)).tone(quad(-60, -370, 560, 350), ORANGE, 0.45);
};
const walls = (k: Kit): void => {
  const s = [-480, 6, -480, 6, -484, -372, -484, -372, 500, -372, 500, -372, 496, 6, 496, 6];
  k.p.fill(s, STONE, { slip: 0.8 });
  k.tone(s, STONE, (x, y) => 0.5 * Math.max(0, (y + 100) / 100) + 0.35 * Math.max(0, (x - 400) / 100));
  // Courses of heavy stone, down where the queue leans.
  for (let j = 0; j < 3; j++) k.line([-476, -26 - j * 30, 494, -26 - j * 30], F, [1, 1], mix(STONE, BRICK, 0.55));
  for (let i = 0; i < 16; i++) for (let j = 0; j < 3; j++) k.line([-440 + i * 62 + (j % 2) * 30, -26 - j * 30, -440 + i * 62 + (j % 2) * 30, 4 - j * 30], F, [1, 1], mix(STONE, BRICK, 0.55));
  for (const y of FLOORS) for (const x of COLS) {
    k.piece(plate(x - 36, y - 46, 72, 92, 4), PAPER, D, 0.2).cut(quad(x - 27, y - 37, 54, 72), D);
    k.block(plate(x - 42, y + 38, 84, 14, 4), SAND, { w: D, shade: 0.3 });
  }
  k.edge(s, W);
};
const paper = (k: Kit): void => {
  // The forms have reached the windowsills.
  for (const [i, x] of COLS.entries()) for (const [j, y] of FLOORS.entries()) {
    const n = 2 + ((i * 5 + j * 3) % 5);
    if ((i + j) % 2) for (let e = 0; e < n; e++) k.piece(quad(x - 24 + ((e * 7) % 5) - 2, y + 30 - e * 6.5, 27, 7), e % 3 === 2 ? PINK : PAPER, F * 0.8, 0);
    if ((i * 3 + j) % 4 === 0) k.piece(poly(x + 8, y + 52, x + 36, y + 46, x + 40, y + 76, x + 14, y + 82), PAPER, F, 0).line([x + 16, y + 60, x + 32, y + 57], F * 0.7, [1, 1]).line([x + 18, y + 68, x + 34, y + 65], F * 0.7, [1, 1]);
  }
  // Pipes for messages that nobody reads.
  k.line([-46, -372, -46, -10], 17, [1, 1]).line([-46, -372, -46, -10], 8, [1, 1], MINT);
  for (const y of [-330, -210, -90]) k.piece(plate(-57, y, 22, 11, 3), BRASS, F, 0);
};
const roof = (k: Kit): void => {
  k.block([-470, -384, -470, -384, -436, -476, -436, -476, 452, -476, 452, -476, 486, -384, 486, -384], DEEP, { shade: 0.5 });
  for (let i = 0; i < 9; i++) k.line([-400 + i * 104, -474, -412 + i * 107, -386], F, [1, 1], mix(TURQUOISE, INK, 0.75));
  for (const x of [60, 200, 340]) {
    k.block([x - 32, -384, x - 32, -384, x - 32, -430, x - 32, -430, x, -458, x, -458, x + 32, -430, x + 32, -430, x + 32, -384, x + 32, -384], STONE, { w: W * 0.8, shade: 0.3 }).piece(quad(x - 17, -426, 34, 36), SUNFLOWER, D, 0).line([x, -426, x, -390], F, [1, 1]);
  }
  k.block(plate(-500, -396, 1016, 28, 6), PAPER, { shade: 0.4 });
  for (let i = 0; i < 40; i++) k.flat(quad(-484 + i * 25, -379, 13, 9), mix(STONE, BRICK, 0.4));
  // The great gable, with its seal.
  k.block(poly(-470, -394, -256, -520, -42, -394), PAPER, { shade: 0.4 });
  k.edge(poly(-424, -406, -256, -504, -88, -406), D);
  k.piece(ell(-256, -438, 26, 26), TOMATO, D, 0.2).p.line(ell(-256, -438, 18, 18), F, { closed: true, color: SUNFLOWER });
  k.flat([-268, -428, -268, -428, -268, -444, -260, -444, -262, -454, -250, -454, -252, -444, -244, -444, -244, -428, -244, -428], SUNFLOWER);
  for (const x of [-436, -76]) k.p.tone(ell(x, -132, 26, 20), TOMATO, () => 0.5, { slip: 0 });
  k.block(plate(-462, -18, 412, 24, 5), PAPER, { w: W * 0.8, shade: 0.4 });
};
/** A stamp in one ink: round, crooked, final. */
const stamp = (text: string, small: string, color: number) => (k: Kit): void => {
  const p = k.p;
  p.line(ell(0, 0, 78, 78, 0, 20), 9, { closed: true, press: 0, uneven: 0.7, color });
  p.line(ell(0, 0, 60, 60, 0, 18), 4, { closed: true, press: 0, uneven: 0.7, color });
  k.flat(poly(-92, -24, 92, -24, 92, 24, -92, 24), color).text(text, 0, 14, 40, 168, PAPER);
  k.text(small, 0, -34, 15, 84, color).text(small, 0, 46, 15, 84, color);
  // Not everywhere was there ink.
  p.g.save();
  p.g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 60; i++) k.dot(Math.sin(i * 12.9) * 84, Math.sin(i * 7.3 + 1) * 80, 1.2 + 2.4 * Math.abs(Math.sin(i * 3.1)), INK);
  p.g.restore();
};

export const ministry: GiantArt = {
  kind: 'ministry',
  box: [-540, -560, 560, 40],
  outline: [
    -480, 6, -480, 6, -483, -366, -500, -370, -500, -396, -500, -396, -470, -396, -470, -396, -256, -520, -256, -520, -181, -477, -181, -477, 452, -477, 452, -477, 482, -396, 482, -396, 516, -396, 516, -396, 516, -370, 499, -366, 496, 6, 496, 6,
  ],
  theme: 'clerks',
  back: [back],
  front: [walls, paper, roof],
  rows: FLOORS.map((y) => ({ at: [COLS[0]!, y + 4, COLS[5]!, y + 4] as const, n: 6, r: 28 })),
  eyes: [{ x: -340, y: -262, ...EYE, shape: 'rect' }, { x: -172, y: -262, ...EYE, shape: 'rect' }],
  eye: {
    glass: glass('rect', EYE.rx, EYE.ry),
    lid: slats('rect', EYE.rx, EYE.ry, MINT, 8),
    rim: rim('rect', EYE.rx, EYE.ry, 12, PAPER, (k) => void k.piece(plate(-74, EYE.ry + 1, 148, 16, 4), SAND, D, 0)),
  },
  pupil: pupil(28, 'bald'),
  brow: (k) => {
    k.block(poly(-78, 14, 0, -34, 78, 14), PAPER, { w: W * 0.9, shade: 0.5 }).edge(poly(-46, 5, 0, -22, 46, 5), F);
    k.block(plate(-80, 8, 160, 15, 4), SAND, { w: D, shade: 0.3 });
  },
  browAt: -78,
  manner: { mouth: 'flat', top: 0.46, brow: 6, tilt: 0.02, cocked: 14 },
  mouth: { x: -256, y: -84, w: 300, h: 128, draw: mouth(300, 128, { frame: PAPER, teeth: PAPER, kind: 'columns', n: 9, tongue: TOMATO, w: 10, inside: NIGHT }) },
  sign: {
    x: 0, y: -196, w: 176, h: 76, color: PAPER, long: 80,
    draw: (k) => {
      k.line([-60, -40, 0, -74, 60, -40], F, [1, 1]);
      k.block(plate(-88, -40, 176, 78, 3), PAPER, { w: W * 0.8, shade: 0.25 });
      // A form, in triplicate.
      k.line([-78, -30, 40, -30], F, [1, 1], TURQUOISE).line([-78, 28, 78, 28], F, [1, 1], TURQUOISE).line([-78, -24, -78, 28], F, [1, 1], TURQUOISE).line([78, -24, 78, 28], F, [1, 1], TURQUOISE);
      k.piece(ell(66, -31, 9, 9), TOMATO, F, 0).dot(0, -74, 6).dot(0, -74, 3, SUNFLOWER);
    },
  },
  more: {
    clock: {
      box: [-46, -46, 46, 46],
      draw: (k) => {
        k.block(ell(0, 0, 37, 37, 0, 14), BRASS, { w: D * 1.3, shade: 0.5 }).piece(ell(0, 0, 28, 28, 0, 14), PAPER, D, 0);
        for (let i = 0; i < 12; i++) k.line([Math.cos(i * 0.5236) * 21, Math.sin(i * 0.5236) * 21, Math.cos(i * 0.5236) * 25, Math.sin(i * 0.5236) * 25], F, [1, 1]);
      },
    },
    long: { box: [-6, -26, 6, 8], draw: (k) => void k.line([0, 6, 0, -21], D, [1, 0.6]).dot(0, 0, 4) },
    short: { box: [-6, -18, 6, 6], draw: (k) => void k.line([0, 4, 0, -14], D * 1.3, [1, 0.7]) },
    sheet: { box: [-20, -26, 20, 26], draw: (k) => void k.piece([-14, -20, -14, -20, 14, -18, 14, -18, 13, 20, 13, 20, -15, 18, -15, 18], PAPER, F * 1.1, 0.3).line([-9, -10, 9, -9], F * 0.7, [1, 1]).line([-9, -2, 9, -1], F * 0.7, [1, 1]).line([-9, 6, 3, 7], F * 0.7, [1, 1]) },
    stamp: { box: [-100, -92, 100, 92], draw: stamp('OLUR', 'GELEN EVRAK', TOMATO) },
    stampNo: { box: [-100, -92, 100, 92], draw: stamp('YARIN GEL', 'BUGÜN OLMAZ', DEEP) },
  },
  mid: (s) => {
    s.lay('clock', -256, -186, { sx: 1.05 });
    // One minute to five, and it stays so.
    const tick = Math.max(0, Math.sin(s.time * Math.PI * 2)) ** 8;
    s.lay('short', -256, -186, { rot: 2.6, nx: 1, ny: 1 });
    s.lay('long', -256, -186, { rot: -0.1 + 0.12 * tick, nx: 1, ny: 1 });
  },
  over: (s) => {
    const wild = s.mood === 'stuck' || s.mood === 'squeezed' || s.mood === 'popped';
    if (wild && s.every('sheet', 0.16)) {
      const i = Math.floor(s.time * 11) % 18;
      s.fly('sheet', COLS[i % 6]!, FLOORS[i % 3]!, { vx: -200 + 300 * Math.sin(s.time * 17), vy: -330, size: 0.85, life: 1.3, spin: 5 * Math.sin(s.time * 9), g: 480 });
    }
  },
};
