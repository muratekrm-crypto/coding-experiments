import { mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../palette.ts';
import { FOLDED } from '../soft.ts';
import { BLUSH, BRICK, D, DEEP, ell, F, glass, lumps, MINT, mouth, ORANGE, plate, poly, pupil, quad, rim, rrect, SAND, slats, W, type Kit } from '../kit.ts';
import type { GiantArt } from '../types.ts';

/** High-Rise: a tower block that stands on its face. Nine of its floors can be folded, one by one, like a paper lantern. */
const EYE = { rx: 54, ry: 50 };
export const FLOORS = 9;
const FLOOR = 78;
const HALF = 192;
/** Upper edge of the ground floor with the face; the floors stand on it. */
const BASE = -346;
const TOP = BASE - FLOORS * FLOOR;
const COLORS = [SAND, PINK, SAND, MINT] as const;
const XS = [-138, -46, 46, 138];

const back = (k: Kit): void => {
  k.flat(quad(-180, TOP + 6, 360, FLOORS * FLOOR), mix(SUNFLOWER, ORANGE, 0.3));
  for (let i = 0; i < FLOORS; i++) for (const [j, x] of XS.entries()) if ((i * 3 + j) % 4 === 1) k.flat(quad(x - 40, BASE - (i + 1) * FLOOR + 6, 80, 60), mix(TURQUOISE, SUNFLOWER, 0.2));
  k.tone(quad(-180, TOP + 6, 360, FLOORS * FLOOR), ORANGE, 0.35);
};
const floor = (i: number) => (k: Kit): void => {
  const y = BASE - i * FLOOR;
  const c = COLORS[i % 4]!;
  k.p.fill(quad(-HALF, y - FLOOR, HALF * 2, FLOOR), c, { slip: 0.5 });
  k.tone(quad(-HALF, y - FLOOR, HALF * 2, FLOOR), c, (x, py) => 0.45 * Math.max(0, (x - 70) / 120) + 0.35 * Math.max(0, (py - y + 26) / 26));
  for (const [j, x] of XS.entries()) {
    const wide = (i + j) % 3 === 0;
    const w = wide ? 38 : 31;
    k.piece(plate(x - w - 6, y - FLOOR + 5, w * 2 + 12, 62, 5), PAPER, D, 0.2).cut(quad(x - w, y - FLOOR + 11, w * 2, 52), F);
    if ((i * 5 + j * 3) % 7 === 0) k.awning(x - w - 4, y - FLOOR + 4, w * 2 + 8, 24, 5, i % 2 ? TURQUOISE : TOMATO, PAPER);
    if (wide) {
      // A balcony, and what one keeps there.
      k.rail(x - 42, y - 2, x + 42, y - 2, 27, 6, i % 2 ? SUNFLOWER : PAPER, D * 0.8);
      if ((i + j) % 2) k.piece(lumps(x + 24, y - 34, 14, 12, 6, i * 7 + j), TURQUOISE, F, 0.2);
    } else if ((i + j * 2) % 3 === 1) k.cooler(x + 12, y - 27, PAPER);
    else if ((i * 2 + j) % 3 === 0) {
      // The wash.
      k.line([x - 40, y - 14, x, y - 9, x + 40, y - 14], F, [1, 1]);
      for (const [e, cc] of [[-28, TOMATO], [-6, PAPER], [17, SUNFLOWER]] as const) k.piece([x + e - 8, y - 11, x + e - 8, y - 11, x + e + 9, y - 10, x + e + 9, y - 10, x + e + 8, y + 9, x + e + 8, y + 9, x + e - 7, y + 9, x + e - 7, y + 9], cc, F, 0);
    }
  }
  k.line([-HALF, y - 1, HALF, y - 1], W * 1.5, [1, 1]).line([-HALF + 3, y - 2, HALF - 3, y - 2], W * 0.62, [1, 1], PAPER);
  for (const x of [-HALF, HALF]) k.line([x, y, x, y - FLOOR], W, [1, 1]);
};
/** A folded floor: three tenths as high, and everybody at the slits. Lines and eyes are drawn as they should look, not squashed. */
const PLEAT = FLOOR * FOLDED;
const pleat = (i: number) => (k: Kit): void => {
  const c = COLORS[i % 4]!;
  k.flat(quad(-HALF, -PLEAT, HALF * 2, PLEAT), c).tone(quad(-HALF, -PLEAT, HALF * 2, PLEAT), c, (x) => 0.3 + 0.5 * Math.max(0, (Math.abs(x) - 120) / 72));
  for (const [j, x] of XS.entries()) {
    k.piece(plate(x - 37, -PLEAT + 2, 74, PLEAT - 6, 7), mix(SUNFLOWER, ORANGE, 0.45), D * 0.9, 0);
    const look = ((i * 3 + j * 5) % 5) - 2;
    const skin = [BLUSH, SAND, mix(ORANGE, PAPER, 0.3), PINK][(i + j * 3) % 4]!;
    k.within(plate(x - 34, -PLEAT + 4, 68, PLEAT - 10, 6), () => k.piece(ell(x + look * 3, -4, 25, 18, 0, 12), skin, F, 0));
    for (const e of [-1, 1]) k.piece(ell(x + look * 3 + e * 9, -PLEAT * 0.52, 7.4, 6.6, 0, 10), PAPER, F * 0.9, 0).dot(x + look * 4.2 + e * 9, -PLEAT * 0.5, 2.9);
  }
  k.line([-HALF, -1.5, HALF, -1.5], D * 1.5, [1, 1]);
};
const roof = (k: Kit): void => {
  k.block(plate(-206, TOP - 22, 412, 27, 6), DEEP, { shade: 0.3 });
  k.tank(-150, TOP - 22, 96, 50, TOMATO).tank(-34, TOP - 22, 78, 42, MINT);
  k.dish(102, TOP - 22, 24, PAPER).dish(156, TOP - 22, 19, PAPER, 1);
};
const ground = (k: Kit): void => {
  const s = [-HALF, 6, -HALF, 6, -HALF - 3, BASE, -HALF - 3, BASE, HALF + 3, BASE, HALF + 3, BASE, HALF, 6, HALF, 6];
  k.block(s, SUNFLOWER, { shade: 0.5 });
  k.bricks(-186, -330, 80, 300, 6, 2, mix(ORANGE, BRICK, 0.4)).bricks(110, -330, 80, 300, 7, 3, mix(ORANGE, BRICK, 0.4));
  k.block(plate(-210, BASE - 14, 420, 34, 6), TOMATO, { shade: 0.3 }).text('GÜZEL APARTMANI', 0, BASE + 9, 24, 330, PAPER);
  for (const x of [-140, 140]) k.p.tone(ell(x, -136, 27, 20), TOMATO, () => 0.6, { slip: 0 });
  k.block(plate(-120, -22, 240, 15, 4), PAPER, { w: D, shade: 0.2 }).block(plate(-138, -10, 276, 17, 4), SAND, { w: D, shade: 0.3 });
  for (const x of [-166, 166]) k.piece(lumps(x, -40, 23, 28, 8, x), TURQUOISE, D, 0.3).tone(lumps(x, -40, 23, 28, 8, x), TURQUOISE, 0.35).block(poly(x - 18, -22, x + 18, -22, x + 13, 5, x - 13, 5), TOMATO, { w: D, shade: 0.4 });
};

export const tower: GiantArt = {
  kind: 'tower',
  upright: true,
  floors: FLOORS,
  floor: FLOOR,
  box: [-260, TOP - 110, 260, 30],
  outline: [
    -HALF, 6, -HALF, 6, -HALF - 3, BASE + 14, -210, BASE + 10, -210, BASE - 12, -HALF, BASE - 16, -HALF, TOP + 6, -HALF, TOP + 6, -206, TOP + 2, -206, TOP - 22, -206, TOP - 22,
    206, TOP - 22, 206, TOP - 22, 206, TOP + 2, HALF, TOP + 6, HALF, TOP + 6, HALF, BASE - 16, 210, BASE - 12, 210, BASE + 10, HALF + 3, BASE + 14, HALF, 6, HALF, 6,
  ],
  theme: 'town',
  back: [back],
  front: [...Array.from({ length: FLOORS }, (_, i) => floor(i)), roof, ground],
  rows: Array.from({ length: FLOORS }, (_, i) => ({ at: [XS[0]!, BASE - i * FLOOR - 40, XS[3]!, BASE - i * FLOOR - 40] as const, n: 4, r: 25 })),
  eyes: [{ x: -76, y: -219, ...EYE, shape: 'rect' }, { x: 76, y: -219, ...EYE, shape: 'rect' }],
  eye: {
    glass: glass('rect', EYE.rx, EYE.ry),
    lid: slats('rect', EYE.rx, EYE.ry, TURQUOISE, 7),
    rim: rim('rect', EYE.rx, EYE.ry, 11, PAPER, (k) => void k.piece(plate(-68, EYE.ry + 2, 136, 14, 4), SAND, D, 0)),
  },
  pupil: pupil(29, 'curlers'),
  brow: (k) => {
    // Flower boxes, the pride of the first floor.
    for (const [x, c] of [[-38, TOMATO], [-13, PINK], [13, TOMATO], [38, PINK]] as const) k.piece(lumps(x, -12, 15, 13, 6, x + 60), TURQUOISE, F, 0).piece(ell(x, -16, 8, 8, 0, 8), c, F, 0).dot(x, -16, 2.6, SUNFLOWER);
    k.block([-60, -6, -60, -6, 60, -6, 60, -6, 52, 16, 52, 16, -52, 16, -52, 16], TOMATO, { w: W * 0.8, shade: 0.4 });
  },
  browAt: -68,
  manner: { mouth: 'smile', top: 0.16, brow: -4, tilt: 0.08, cocked: 10 },
  mouth: { x: 0, y: -80, w: 180, h: 96, draw: mouth(180, 96, { frame: PAPER, teeth: PAPER, n: 7, tongue: PINK, w: 9 }) },
  sign: {
    x: 216, y: BASE - 2, w: 162, h: 72, color: PAPER, long: 80,
    draw: (k) => {
      k.line([-50, -38, 0, -74, 50, -38], F, [1, 1]);
      k.block(rrect(-81, -38, 162, 74, 8), PAPER, { w: W * 0.8, shade: 0.3 }).line([-68, 26, 68, 26], F, [1, 1], TOMATO).line([-68, -28, 68, -28], F, [1, 1], TOMATO);
      k.dot(0, -74, 6).dot(0, -74, 3, SUNFLOWER);
    },
  },
  more: {
    ...Object.fromEntries(COLORS.map((_, i) => [`pleat${i}`, { box: [-HALF - 2, -PLEAT - 1, HALF + 2, 3] as const, draw: pleat(i) }])),
    nose: {
      box: [-42, -34, 42, 36],
      draw: (k) => void k.block(plate(-32, -22, 64, 44, 8), PAPER, { w: D * 1.3, shade: 0.45 }).piece(ell(-9, 0, 14, 14), MINT, F, 0).line([-21, 0, 3, 0], F * 0.8, [1, 1]).line([-9, -12, -9, 12], F * 0.8, [1, 1]).line([14, -8, 24, -8], F, [1, 1]).line([14, 0, 24, 0], F, [1, 1]).line([14, 8, 24, 8], F, [1, 1]),
    },
  },
  mid: (s) => {
    // A folded floor pulls its blind down.
    const folds = Math.min(FLOORS, s.pose.folds ?? 0);
    for (let i = 0; i < FLOORS; i++) {
      const p = Math.min(1, 1.7 * Math.max(0, folds - (FLOORS - 1 - i)));
      if (p > 0) s.bend(`pleat${i % 4}`, 10, 1, (x, y, o) => s.body.at(x, BASE - (i + 1) * FLOOR + (1 + y / PLEAT) * FLOOR * p, o));
    }
    s.lay('nose', 0, -152, { sx: 1 });
    if (s.every('drip', 1.4)) s.fly('drop', 14, -132, { vy: 50, size: 0.45, life: 0.5, g: 1500 });
  },
};
