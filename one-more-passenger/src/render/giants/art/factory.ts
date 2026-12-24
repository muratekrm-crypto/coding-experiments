import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../palette.ts';
import { BLUSH, BRASS, D, DEEP, ell, F, glass, MINT, mouth, NIGHT, ORANGE, plate, poly, pupil, quad, rim, SAND, slats, W, type Kit } from '../kit.ts';
import type { GiantArt } from '../types.ts';

/** Factory: the whole shift. Two gauges for eyes, girders for brows, a valve for a nose; everything waits for the whistle on its head. */
const EYE = { rx: 58, ry: 58 };
const WALL = mix(TOMATO, PINK, 0.22);
const TEETH = [-170, 18, 206, 394];
const TOOTH = 188;
const FLUES = [[96, 62], [284, 74], [474, 56]] as const;
const GEARS = [[-122, 62, 1], [-54, 44, -1]] as const;

const back = (k: Kit): void => {
  k.flat(quad(-190, -214, 780, 200), mix(ORANGE, SUNFLOWER, 0.35)).tone(quad(-190, -214, 780, 200), TOMATO, (_x, y) => 0.6 * Math.max(0, (-120 - y) / 90));
  for (const x of TEETH) k.flat(poly(x + 4, -232, x + 4, -330, x + 70, -300, x + 70, -232), mix(SUNFLOWER, PAPER, 0.3));
};
const flues = (k: Kit): void => {
  for (const [x, w] of FLUES) {
    const top = -470 - w * 0.9;
    const s = poly(x - w * 0.62, -232, x - w * 0.46, top, x + w * 0.46, top, x + w * 0.62, -232);
    k.block(s, SAND, { shade: 0.6 });
    k.within(s, () => {
      for (let i = 0; i < 3; i++) k.flat(quad(x - w, top + 22 + i * 62, w * 2, 31), TOMATO).line([x - w, top + 22 + i * 62, x + w, top + 22 + i * 62], F, [1, 1]).line([x - w, top + 53 + i * 62, x + w, top + 53 + i * 62], F, [1, 1]);
      k.tone(s, SAND, (px) => 0.6 * Math.max(0, (px - x) / (w * 0.6)));
    });
    k.edge(s, W);
    k.block(plate(x - w * 0.6, top - 14, w * 1.2, 22, 6), DEEP, { w: W * 0.8, shade: 0 });
  }
};
const roofs = (k: Kit): void => {
  for (const x of TEETH) {
    // Glass to the north, tin to the south.
    const s = poly(x, -224, x, -334, x + 12, -340, x + TOOTH, -238, x + TOOTH, -224);
    k.block(s, TURQUOISE, { shade: 0.55 });
    for (let i = 1; i < 5; i++) k.line([x + 60 + i * 24, -226, x + 40 + i * 24, -322 + i * 16], F, [1, 1]);
    const pane = poly(x + 12, -236, x + 12, -316, x + 62, -290, x + 62, -236);
    k.cut(pane, D).line([x + 37, -300, x + 37, -236], F, [1, 1]);
  }
};
const wall = (k: Kit): void => {
  const s = [-190, 6, -190, 6, -190, -230, -190, -230, 586, -230, 586, -230, 584, 6, 584, 6];
  k.block(s, WALL, { shade: 0.5 });
  k.bricks(-180, -224, 750, 210, 26, 7, mix(TOMATO, INK, 0.4));
  k.piece(plate(-196, -240, 792, 17, 5), SAND, D, 0.2);
  for (let i = 0; i < 9; i++) {
    const x = 30 + i * 62;
    k.piece(plate(x - 28, -196, 56, 76, 5), DEEP, D, 0).cut(quad(x - 22, -190, 44, 64), F);
  }
  // Danger, says the stripe.
  k.block(quad(-192, -34, 780, 40), SUNFLOWER, { w: W * 0.8, shade: 0.3 });
  k.within(quad(-190, -32, 776, 36), () => {
    for (let i = 0; i < 21; i++) k.flat(poly(-200 + i * 40, 8, -180 + i * 40, 8, -160 + i * 40, -36, -180 + i * 40, -36), INK);
  });
  // A pipe with a mind of its own.
  const pipe = [20, -76, 180, -76, 210, -76, 214, -100, 240, -104, 264, -98, 270, -76, 300, -74, 584, -74];
  k.line(pipe, 25, [1, 1]).line(pipe, 14, [1, 1], MINT).line(pipe.map((v, i) => (i % 2 ? v - 4 : v)), 4, [1, 1], PAPER);
  for (const x of [90, 340, 480]) k.piece(plate(x - 8, -92, 16, 33, 4), BRASS, D, 0);
};
const house = (k: Kit): void => {
  const s = [-600, 6, -600, 6, -604, -330, -604, -330, -560, -348, -190, -348, -190, -348, -186, 6, -186, 6];
  k.block(s, WALL, { shade: 0.45 });
  k.bricks(-592, -330, 390, 80, 8, 4, mix(TOMATO, INK, 0.4)).bricks(-592, -130, 80, 110, 5, 6, mix(TOMATO, INK, 0.4)).bricks(-270, -130, 70, 110, 5, 9, mix(TOMATO, INK, 0.4));
  k.block(plate(-622, -366, 448, 32, 8), DEEP, { shade: 0.3 }).studs(-604, -350, -192, -350, 14, 4, SUNFLOWER, 2);
  for (const x of [-548, -240]) k.p.tone(ell(x, -116, 28, 21), PINK, () => 1, { slip: 0 });
  // Where the whistle stands.
  k.block(poly(-428, -364, -420, -392, -364, -392, -356, -364), BRASS, { w: D * 1.2, shade: 0.5 });
};

/** The saw of the roof, and the chimneys that grow through it. */
const saw = (x: number, i: number): number[] => {
  const at = (px: number): number => -340 + (px - x - 12) * (102 / 176);
  const [fx, w] = FLUES[i - 1] ?? [0, 0];
  const top = -470 - w * 0.9;
  const twice = (...p: number[]): number[] => p.flatMap((_, j) => (j % 2 ? [] : [p[j]!, p[j + 1]!, p[j]!, p[j + 1]!]));
  const [l, r, c] = [fx - w * 0.6, fx + w * 0.6, w * 0.47];
  return [...twice(x, -334, x + 12, -340), ...(w ? twice(l + 4, at(l), fx - c, top + 8, l, top + 6, l, top - 14, r, top - 14, r, top + 6, fx + c, top + 8, r - 4, at(r)) : []), ...twice(x + TOOTH, -240)];
};

export const factory: GiantArt = {
  kind: 'factory',
  box: [-660, -590, 650, 40],
  outline: [
    -600, 6, -600, 6, -603, -334, -622, -342, -620, -366, -620, -366, -428, -366, -428, -366, -420, -392, -420, -392, -364, -392, -364, -392, -356, -366, -356, -366, -176, -366, -176, -366, -170, -336, -170, -336,
    ...TEETH.flatMap(saw), 594, -240, 594, -226, 586, -220, 584, 6, 584, 6,
  ],
  theme: 'workers',
  back: [back],
  front: [flues, roofs, wall, house],
  rows: [
    { at: [30, -152, 526, -152], n: 9, r: 28 },
    ...TEETH.map((x) => ({ at: [x + 36, -262, x + 36, -262] as const, n: 1, r: 27 })),
  ],
  eyes: [{ x: -478, y: -232, ...EYE, shape: 'round' }, { x: -314, y: -232, ...EYE, shape: 'round' }],
  eye: {
    glass: (k) => {
      glass('round', EYE.rx, EYE.ry)(k);
      // The marks of a gauge: from 'fine' to 'run'.
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (0.8 + (i / 8) * 1.4);
        k.line([Math.cos(a) * 44, Math.sin(a) * 44, Math.cos(a) * 54, Math.sin(a) * 54], i > 6 ? 7 : F * 1.2, [1, 1], i > 6 ? TOMATO : INK);
      }
    },
    lid: slats('round', EYE.rx, EYE.ry, SAND, 7),
    rim: rim('round', EYE.rx, EYE.ry, 14, BRASS, (k) => {
      for (let i = 0; i < 6; i++) k.dot(Math.cos(i * 1.047 + 0.5) * 65, Math.sin(i * 1.047 + 0.5) * 65, 5.4, DEEP);
    }),
  },
  pupil: pupil(29, 'hard'),
  brow: (k) => {
    // A girder.
    k.block(plate(-68, -18, 136, 34, 4), TURQUOISE, { w: W * 0.85, shade: 0.4 }).line([-66, -8, 66, -8], F, [1, 1]).line([-66, 7, 66, 7], F, [1, 1]);
    k.studs(-54, 0, 54, 0, 6, 3.6, PAPER, 2);
  },
  browAt: -88,
  manner: { mouth: 'smirk', top: 0.24, brow: 4, tilt: -0.1 },
  mouth: { x: -396, y: -74, w: 222, h: 100, draw: mouth(222, 100, { frame: SUNFLOWER, teeth: PAPER, n: 7, tongue: PINK, w: 10 }) },
  sign: {
    x: -60, y: -226, w: 170, h: 76, color: SUNFLOWER, long: 80,
    draw: (k) => {
      k.line([-64, -40, -30, -74], D, [1, 1]).line([64, -40, 30, -74], D, [1, 1]).line([-30, -74, 30, -74], D, [1, 1]);
      k.block(plate(-85, -40, 170, 78, 6), SUNFLOWER, { w: W * 0.85, shade: 0.3 }).piece(plate(-74, -30, 148, 58, 4), PAPER, F, 0);
      for (const [x, y] of [[-80, -35], [80, -35], [-80, 33], [80, 33]] as const) k.dot(x * 0.985, y * 0.98, 3);
    },
  },
  more: {
    valve: {
      box: [-42, -42, 42, 42],
      draw: (k) => {
        k.p.line(ell(0, 0, 27, 27), 17, { closed: true, press: 0 }).line(ell(0, 0, 27, 27), 8, { closed: true, press: 0, color: TOMATO });
        for (let i = 0; i < 4; i++) k.line([0, 0, Math.cos(i * 1.5708 + 0.4) * 25, Math.sin(i * 1.5708 + 0.4) * 25], 13, [1, 1]).line([0, 0, Math.cos(i * 1.5708 + 0.4) * 25, Math.sin(i * 1.5708 + 0.4) * 25], 5, [1, 1], TOMATO);
        k.piece(ell(0, 0, 11, 11), SUNFLOWER, D, 0);
      },
    },
    gear: {
      box: [-72, -72, 72, 72],
      draw: (k) => {
        const s: number[] = [];
        for (let i = 0; i < 12; i++) for (const [a, r] of [[-0.17, 49], [-0.1, 64], [0.1, 64], [0.17, 49]] as const) s.push(Math.cos(i * 0.5236 + a) * r, Math.sin(i * 0.5236 + a) * r, Math.cos(i * 0.5236 + a) * r, Math.sin(i * 0.5236 + a) * r);
        k.block(s, BRASS, { w: W * 0.85, shade: 0.4 });
        for (let i = 0; i < 5; i++) k.piece(ell(Math.cos(i * 1.257) * 29, Math.sin(i * 1.257) * 29, 9.5, 9.5, 0, 10), NIGHT, F, 0);
        k.piece(ell(0, 0, 13, 13), PAPER, D, 0).dot(0, 0, 4);
      },
    },
    horn: {
      box: [-44, -108, 44, 10],
      draw: (k) => {
        k.block([-16, 6, -16, 6, -14, -30, -22, -42, -24, -84, -24, -84, 24, -84, 24, -84, 22, -42, 14, -30, 16, 6, 16, 6], BRASS, { w: W * 0.85, shade: 0.7 });
        k.flat(poly(-16, -60, 6, -60, -4, -46, -16, -46), INK).piece([-28, -84, -20, -98, 0, -104, 20, -98, 28, -84], BRASS, D, 0).shine([-14, -72, -15, -52], 5);
      },
    },
    jet: {
      box: [-30, -60, 150, 60],
      draw: (k) => {
        const s = [0, -8, 0, -8, 44, -30, 70, -22, 96, -46, 124, -30, 142, -4, 126, 28, 96, 42, 68, 22, 42, 28, 0, 8, 0, 8];
        k.p.fill(s, PAPER, { slip: 0.3 });
        k.tone(s, BLUSH, (_x, y) => 0.7 * Math.max(0, (y - 4) / 40));
        k.edge(s, D * 1.2).line([50, -6, 66, -12, 78, -2], F, [0.4, 0.4]).line([92, 10, 106, 2, 116, 12], F, [0.4, 0.4]);
      },
    },
  },
  under: (s) => {
    const blow = s.glide('blow', s.pose.whistle ?? 0, 0.03);
    s.pin('horn', -392, -390, { sx: 1 + 0.12 * blow * Math.sin(s.time * 90), sy: 1 - 0.1 * blow * Math.sin(s.time * 90) + 0.1 * blow });
    if (blow > 0.05) for (const [r, f, sy] of [[-0.35, 1, 1], [Math.PI + 0.35, 1.13, -1]] as const) s.pin('jet', -392 - Math.sign(Math.cos(r)) * -18, -446, { rot: r + 0.06 * Math.sin(s.time * 70 * f), sx: blow * (0.95 + 0.12 * Math.sin(s.time * 55 * f)), sy: sy * blow });
    const hot = s.mood === 'stuck' || s.mood === 'squeezed' || blow > 0.3;
    if (s.every('smoke', hot ? 0.12 : 0.3)) {
      const [x, w] = FLUES[Math.floor(s.time * 5.3) % 3]!;
      s.fly('puff', x, -484 - w * 0.9, { vx: 50 + 30 * Math.sin(s.time * 6), vy: hot ? -230 : -100, size: 0.62, grow: 0.9, life: 1.5, spin: 0.5, g: -20 });
    }
  },
  mid: (s) => {
    const turn = s.glide('turn', 1 + 6 * (s.pose.whistle ?? 0), 0.2);
    const a = s.time * 1.2 + (turn - 1) * 1.6;
    for (const [x, r, dir] of GEARS) s.lay('gear', x, -112 - (dir < 0 ? 58 : 0), { rot: (dir * a * 62) / r, sx: r / 62, nx: 3, ny: 3 });
    s.lay('valve', -396, -150, { rot: a * 0.6 * ((s.pose.whistle ?? 0) > 0.1 || s.mood === 'stuck' ? 3 : 0.4), sx: 0.92 });
  },
};
