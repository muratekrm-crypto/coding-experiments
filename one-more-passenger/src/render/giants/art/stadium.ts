import { mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../palette.ts';
import { arc, D, DEEP, ell, F, glass, MINT, mouth, NIGHT, ORANGE, plate, poly, pupil, quad, rim, SAND, slats, W, type Kit } from '../kit.ts';
import type { GiantArt, Row } from '../types.ts';

/** Stadium: a bowl of people. Its eyes are two floodlights on stalks, its nose is the ball, its mouth the tunnel of the players. */
const EYE = { rx: 60, ry: 60 };
/** The front rim dips, the back rim rises: one looks into it. */
const front_ = (x: number): number => -236 + 44 * Math.sqrt(Math.max(0, 1 - (x / 640) ** 2));
const rimTop = arc(0, -262, 636, 150, Math.PI, Math.PI * 2, 17);
const TENT = 9;

const back = (k: Kit): void => {
  const bowl = [-630, -240, -630, -240, ...rimTop.slice(4, -4), 630, -240, 630, -240, 0, -180];
  k.flat(bowl, mix(TURQUOISE, SUNFLOWER, 0.14));
  k.tone(bowl, TURQUOISE, (_x, y) => 0.25 + 0.6 * Math.max(0, (-300 - y) / 110));
  // Steps between the blocks.
  for (let i = 1; i < 10; i++) {
    const a = Math.PI + (i / 10) * Math.PI;
    k.line([Math.cos(a) * 630, -262 + Math.sin(a) * 146, Math.cos(a) * 560, -205 + Math.sin(a) * 30], 13, [1, 1], SAND);
  }
};
const roof = (k: Kit): void => {
  // Sails over the back rows.
  for (let i = 0; i < TENT; i++) {
    const [a, b] = [Math.PI + (i / TENT) * Math.PI, Math.PI + ((i + 1) / TENT) * Math.PI];
    const m = (a + b) / 2;
    const p = (t: number, r: number, h: number): [number, number] => [Math.cos(t) * r, -262 + Math.sin(t) * h];
    const s = [...p(a, 640, 152), ...p(a, 640, 152), ...p(m, 664, 208), ...p(m, 664, 208), ...p(b, 640, 152), ...p(b, 640, 152), ...p(b, 596, 118), ...p(b, 596, 118), ...p(m, 602, 134), ...p(a, 596, 118), ...p(a, 596, 118)];
    k.block(s, i % 2 ? TOMATO : PAPER, { w: D * 1.2, shade: 0.35 });
    const [tx, ty] = p(m, 664, 208);
    k.line([tx, ty, ...p(m, 602, 134)], F, [1, 1]);
  }
};
const wall = (k: Kit): void => {
  const top: number[] = [];
  for (let i = 0; i <= 16; i++) top.push(-640 + i * 80, front_(-640 + i * 80));
  const s = [-640, -236, ...top, 640, -236, 640, -236, 612, -120, 566, 6, 566, 6, -566, 6, -566, 6, -612, -120, -640, -236];
  k.p.fill(s, PAPER, { slip: 0.8 });
  k.within(s, () => {
    // Broad stripes, as on the scarves.
    for (let i = 0; i < 9; i++) {
      const x = -610 + i * 152;
      if (i > 3) k.flat(poly(x, -260, x + 76, -260, x + 70, 10, x + 6, 10), TOMATO);
    }
    k.flat(poly(-660, -260, -140, -260, -150, 10, -600, 10), TOMATO);
    k.tone(s, TOMATO, (x, y) => 0.5 * Math.max(0, (y + 90) / 90) + 0.3 * Math.max(0, (x - 400) / 240));
    k.flat([-660, -34, 0, -26, 660, -34, 660, -34, 660, 20, 660, 20, -660, 20, -660, 20], DEEP).line([-660, -34, 0, -26, 660, -34], D, [1, 1]);
  });
  // The rim: a yellow rail all along.
  k.line(top, 20, [1, 1]).line(top, 9.5, [1, 1], SUNFLOWER);
  k.edge(s, W);
};
const gates = (k: Kit): void => {
  for (let i = 0; i < 6; i++) {
    const x = -84 + i * 108;
    const s = [x - 34, -36, x - 34, -36, x - 34, -108, x - 22, -132, x, -140, x + 22, -132, x + 34, -108, x + 34, -36, x + 34, -36];
    k.p.line(s, W * 2.4, { closed: true, press: 0 }).line(s, W * 1.1, { closed: true, press: 0, color: SUNFLOWER });
    k.cut(s, D);
  }
  for (const [x, t] of [[-30, 'A'], [78, 'B'], [186, 'C'], [294, 'D'], [402, 'E']] as const) k.piece(ell(x, -164, 15, 15), DEEP, F, 0).text(t, x, -156, 22, 26, PAPER);
  for (const x of [-508, -264]) k.p.tone(ell(x, -120, 32, 24), PINK, () => 0.95, { slip: 0 });
};
const inner = (k: Kit): void => void k.flat(quad(-130, -150, 640, 120), NIGHT);
const lamps = (k: Kit): void => {
  for (const x of [-474, -304]) {
    k.block(poly(x - 20, -196, x - 11, -300, x + 11, -300, x + 20, -196), DEEP, { w: D * 1.3, shade: 0.4 });
    for (let i = 0; i < 3; i++) k.line([x - 16 + i * 2, -214 - i * 28, x + 14 - i * 2, -236 - i * 28], F, [1, 1], PAPER);
  }
};
const stands: Row[] = [
  { at: [-548, -306, 548, -306], sag: -84, n: 31, r: 23 },
  { at: [-576, -280, 576, -280], sag: -66, n: 32, r: 24 },
  { at: [-596, -254, 596, -254], sag: -46, n: 32, r: 25 },
  { at: [-606, -234, 606, -234], sag: -20, n: 31, r: 26 },
  { at: [-600, -218, 600, -218], sag: 14, n: 30, r: 27 },
];

export const stadium: GiantArt = {
  kind: 'stadium',
  box: [-700, -520, 700, 40],
  outline: [
    -640, -258, -640, -258, ...Array.from({ length: TENT }, (_, i) => {
      const [m, b] = [Math.PI * (1 + (i + 0.5) / TENT), Math.PI * (1 + (i + 1) / TENT)];
      const [mx, my, bx, by] = [Math.cos(m) * 664, -262 + Math.sin(m) * 208, Math.cos(b) * 640, -262 + Math.sin(b) * 152];
      return [mx, my, mx, my, ...(i < TENT - 1 ? [bx, by, bx, by] : [])];
    }).flat(), 640, -258, 640, -258, 612, -120, 566, 6, 566, 6, -566, 6, -566, 6, -612, -120,
  ],
  theme: 'fans',
  back: [back, inner],
  front: [roof, wall, gates, lamps],
  rows: [...stands, { at: [-84, -84, 456, -84], n: 6, r: 27 }],
  eyes: [{ x: -474, y: -346, ...EYE, shape: 'round' }, { x: -304, y: -346, ...EYE, shape: 'round' }],
  eye: {
    glass: (k) => {
      glass('round', EYE.rx, EYE.ry)(k);
      // The bulbs behind the glass.
      for (let i = 0; i < 12; i++) k.dot(Math.cos(i * 0.5236) * 49, Math.sin(i * 0.5236) * 49, 5.5, mix(PAPER, SUNFLOWER, 0.75));
    },
    lid: slats('round', EYE.rx, EYE.ry, MINT, 6),
    rim: rim('round', EYE.rx, EYE.ry, 15, DEEP, (k) => {
      for (let i = 0; i < 16; i++) k.dot(Math.cos(i * 0.3927) * 67.5, Math.sin(i * 0.3927) * 67.5, 3.4, SUNFLOWER);
    }),
  },
  pupil: pupil(30, 'beanie'),
  // The flap that keeps the light out of the neighbours' bedrooms.
  brow: (k) => void k.block([-64, 14, -64, 14, -54, -14, 0, -28, 54, -14, 64, 14, 64, 14, 30, 2, 0, -2, -30, 2], SUNFLOWER, { w: W * 0.9, shade: 0.6 }),
  browAt: -82,
  manner: { mouth: 'roar', top: 0, brow: -12, tilt: 0.06 },
  mouth: { x: -389, y: -76, w: 216, h: 104, draw: mouth(216, 104, { frame: SUNFLOWER, teeth: PAPER, n: 8, tongue: PINK, w: 10 }) },
  sign: {
    x: 150, y: -184, w: 214, h: 78, color: PAPER, long: 60,
    draw: (k) => {
      k.line([-80, -40, -60, -76], D, [1, 1]).line([80, -40, 60, -76], D, [1, 1]).line([-60, -76, 60, -76], F, [1, 1]);
      k.block(plate(-107, -42, 214, 82, 8), DEEP, { w: W * 0.8, shade: 0.4 }).piece(plate(-94, -32, 188, 60, 5), PAPER, D, 0);
      k.studs(-98, -37, 98, -37, 13, 2.4, SUNFLOWER).studs(-98, 34, 98, 34, 13, 2.4, SUNFLOWER);
    },
  },
  more: {
    ball: {
      box: [-40, -40, 40, 40],
      draw: (k) => {
        k.block(ell(0, 0, 32, 32, 0, 14), PAPER, { w: D * 1.3, shade: 0.55 });
        const five = (x: number, y: number, r: number, a: number): number[] => Array.from({ length: 5 }, (_, i) => [x + Math.cos(a + i * 1.2566) * r, y + Math.sin(a + i * 1.2566) * r]).flat();
        k.within(ell(0, 0, 31, 31, 0, 14), () => {
          k.flat(poly(...five(-3, -2, 11, -1.57)), mix(TOMATO, NIGHT, 0.85));
          for (let i = 0; i < 5; i++) {
            const a = -1.57 + i * 1.2566;
            k.line([-3 + Math.cos(a) * 11, -2 + Math.sin(a) * 11, -3 + Math.cos(a) * 22, -2 + Math.sin(a) * 22], F, [1, 1]);
            k.flat(poly(...five(-3 + Math.cos(a) * 31, -2 + Math.sin(a) * 31, 11, a + 3.14)), mix(TOMATO, NIGHT, 0.85));
          }
        });
      },
    },
    scarf: {
      box: [-34, -12, 34, 70],
      draw: (k) => {
        for (let i = 0; i < 4; i++) k.piece(quad(-22 + i * 2, i * 14, 26, 14), i % 2 ? PAPER : ORANGE, F, 0);
        for (let i = 0; i < 4; i++) k.line([-12 + i * 6, 56, -13 + i * 6, 66], F, [1, 0.4]);
      },
    },
  },
  mid: (s) => {
    s.lay('ball', -389, -176, { rot: s.pose.lean ?? 0, sx: 1.05 });
  },
};
