import { mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../palette.ts';
import { arc, BLUSH, BRASS, BRICK, D, ell, F, glass, lumps, MINT, mouth, opening, plate, poly, pupil, quad, rim, SAND, STONE, W, type Kit } from '../kit.ts';
import type { GiantArt } from '../types.ts';

/** Bathhouse: domes, steam and soap. The lights in two of its domes are the eyes, wet towels the brows, and the nose is a tap that drips. */
const EYE = { rx: 52, ry: 52 };
const DOMES = [[-404, 112, 118, MINT], [-206, 112, 118, MINT], [118, 214, 232, TURQUOISE], [404, 104, 112, MINT]] as const;
const BASE = -186;
const dome = (x: number, rx: number, ry: number, n = 11): number[] => arc(x, BASE, rx, ry, Math.PI, Math.PI * 2, n);
const ARCHES = [-38, 78, 194, 310, 418];

const back = (k: Kit): void => {
  k.flat(quad(-100, -170, 580, 150), mix(TURQUOISE, SUNFLOWER, 0.25)).tone(quad(-100, -170, 580, 150), TURQUOISE, (_x, y) => 0.7 * Math.max(0, (-100 - y) / 70));
  for (const x of ARCHES) k.dot(x, -146, 9, SUNFLOWER).dot(x + 24, -140, 5, PAPER);
};
const domes = (k: Kit): void => {
  for (const [i, [x, rx, ry, c]] of DOMES.entries()) {
    const s = [x - rx, BASE + 8, x - rx, BASE + 8, ...dome(x, rx, ry), x + rx, BASE + 8, x + rx, BASE + 8];
    k.block(s, c, { shade: 0.75 });
    k.shine([x - rx * 0.78, BASE - ry * 0.42, x - rx * 0.56, BASE - ry * 0.7, x - rx * 0.26, BASE - ry * 0.88], rx * 0.07);
    // Little lights in the shell, as thick as bottle bottoms.
    if (i > 1) for (const [r, n, o] of [[0.8, 7, 0], [0.52, 5, 0.3], [0.24, 2, 0.5]] as const) for (let j = 0; j < n; j++) {
      const a = Math.PI * (1.1 + ((j + o * 0.5) / Math.max(1, n - 1 + o)) * 0.8);
      const [px, py] = [x + Math.cos(a) * rx * r, BASE - 6 + Math.sin(a) * ry * r];
      const q = i === 2 ? 13 : 8.5;
      k.piece(ell(px, py, q, q, 0, 10), SUNFLOWER, D * 0.9, 0.2).dot(px - q * 0.3, py - q * 0.3, q * 0.3, PAPER);
    }
    // What stands on top.
    if (i > 1) k.piece([x - 9, BASE - ry + 2, x - 4, BASE - ry - 16, x - 11, BASE - ry - 28, x, BASE - ry - 44, x + 11, BASE - ry - 28, x + 4, BASE - ry - 16, x + 9, BASE - ry + 2], BRASS, D, 0);
  }
};
const walls = (k: Kit): void => {
  const s = [-520, 6, -520, 6, -522, BASE + 4, -522, BASE + 4, 512, BASE + 4, 512, BASE + 4, 510, 6, 510, 6];
  k.p.fill(s, STONE, { slip: 0.8 });
  k.tone(s, STONE, (x, y) => 0.5 * Math.max(0, (y + 90) / 90) + 0.3 * Math.max(0, (x - 420) / 90));
  k.bricks(-512, -160, 1000, 140, 22, 12, mix(STONE, BRICK, 0.55));
  k.edge(s, W);
  k.block(plate(-536, BASE - 14, 1062, 26, 8), PAPER, { w: W * 0.8, shade: 0.4 });
  for (let i = 0; i < 24; i++) k.flat(poly(-514 + i * 44, BASE - 1, -503 + i * 44, BASE - 10, -492 + i * 44, BASE - 1, -503 + i * 44, BASE + 8), i % 2 ? TOMATO : TURQUOISE);
  for (const x of ARCHES) {
    const a = [x - 42, -28, x - 42, -28, x - 42, -112, x - 24, -142, x, -156, x + 24, -142, x + 42, -112, x + 42, -28, x + 42, -28];
    k.p.line(a, W * 2.4, { closed: true, press: 0 }).line(a, W * 1.05, { closed: true, press: 0, color: x % 4 ? MINT : BLUSH });
    k.cut(a, D);
  }
};
const pool = (k: Kit): void => {
  // The pool they sit in, and towels over its edge.
  k.block(plate(-92, -52, 584, 58, 8), MINT, { w: W * 0.85, shade: 0.5 });
  for (let i = 0; i < 14; i++) k.piece(poly(-70 + i * 41, -24, -56 + i * 41, -38, -42 + i * 41, -24, -56 + i * 41, -10), i % 2 ? PAPER : TURQUOISE, F, 0);
  for (const [x, c] of [[20, TOMATO], [252, SUNFLOWER], [364, PINK]] as const) {
    k.block([x, -60, x, -60, x + 52, -60, x + 52, -60, x + 50, -8, x + 50, -8, x + 3, -6, x + 3, -6], PAPER, { w: D, shade: 0.2 });
    for (const e of [0.2, 0.44, 0.68]) k.line([x + 52 * e, -57, x + 52 * e + 1, -10], 6, [1, 1], c);
    for (let i = 0; i < 6; i++) k.line([x + 6 + i * 8, -7, x + 6 + i * 8, 2], F, [1, 0.5]);
  }
  k.block(plate(-540, -22, 1070, 29, 8), SAND, { w: W * 0.8, shade: 0.5 });
  for (const x of [-448, -162]) k.p.tone(ell(x, -106, 30, 22), PINK, () => 1, { slip: 0 });
};
const foam = (n: number, seed: number) => (k: Kit): void => {
  const s = lumps(0, 0, 60, 26, n, seed, 0.18);
  k.p.fill(s, PAPER, { slip: 0.4 });
  k.tone(s, mix(PAPER, TURQUOISE, 0.3), (_x, y) => 0.55 * Math.max(0, (y - 4) / 26));
  k.edge(s, D * 0.95).line([-24, -4, -14, -12, -4, -4], F, [0.4, 0.4]).line([14, 2, 24, -6, 34, 2], F, [0.4, 0.4]);
};

export const hamam: GiantArt = {
  kind: 'hamam',
  box: [-600, -520, 580, 40],
  outline: [
    -520, 6, -520, 6, -540, -4, -540, -20, -521, -24, -522, -176, -536, -190, -532, -200, -517, -202, ...arc(-404, BASE, 113, 119, Math.PI * 1.06, Math.PI * 1.72, 7), -305, -236, -305, -236, ...arc(-206, BASE, 113, 119, Math.PI * 1.25, Math.PI * 1.93, 7), -96, -204, -96, -204,
    ...arc(118, BASE, 215, 233, Math.PI * 1.03, Math.PI * 1.88, 11), 318, -262, 318, -262, ...arc(404, BASE, 105, 113, Math.PI * 1.25, Math.PI * 1.94, 7), 526, -200, 526, -200, 528, -178, 513, -172, 511, -22, 530, -20, 530, 0, 510, 6, 510, 6,
  ],
  theme: 'bath',
  back: [back],
  front: [domes, walls, pool],
  rows: [{ at: [-38, -84, 426, -84], n: 5, r: 34 }, { at: [18, -102, 368, -102], n: 4, r: 0.1 }],
  eyes: [{ x: -404, y: -232, ...EYE, shape: 'round' }, { x: -206, y: -232, ...EYE, shape: 'round' }],
  eye: {
    glass: glass('round', EYE.rx, EYE.ry),
    lid: (k) => {
      const s = opening('round', EYE.rx * 1.05, EYE.ry * 1.05);
      k.flat(s, MINT).tone(s, MINT, (x, y) => 0.3 + 0.3 * (x / 50) + 0.2 * (y / 50));
      k.line([-28, -6, 0, 6, 28, -6], D, [0.5, 0.5]);
    },
    rim: rim('round', EYE.rx, EYE.ry, 13, PAPER, (k) => {
      for (let i = 0; i < 16; i++) k.line([Math.cos(i * 0.3927) * 54, Math.sin(i * 0.3927) * 54, Math.cos(i * 0.3927) * 64, Math.sin(i * 0.3927) * 64], F, [1, 1]);
    }),
  },
  pupil: pupil(28, 'towel'),
  brow: (k) => {
    // A towel, rolled.
    const s = [-60, 12, -66, -2, -56, -14, 0, -22, 56, -14, 66, -2, 60, 12, 0, 4];
    k.block(s, PAPER, { w: W * 0.85, shade: 0.4 });
    for (const x of [-36, -18, 18, 36]) k.line([x - 3, -15 + Math.abs(x) * 0.08, x + 4, 5 + Math.abs(x) * 0.06], 6.5, [1, 1], TOMATO);
    k.p.line(s, D, { closed: true }).line(ell(-58, -1, 5, 7), F, { closed: true });
  },
  browAt: -80,
  manner: { mouth: 'smirk', top: 0.42, brow: 0, tilt: 0.12 },
  mouth: { x: -305, y: -76, w: 190, h: 92, draw: mouth(190, 92, { frame: MINT, teeth: PAPER, n: 8, tongue: PINK, w: 10 }) },
  sign: {
    x: -96, y: -176, w: 158, h: 70, color: PAPER, long: 70,
    draw: (k) => {
      k.line([-50, -36, 0, -72, 50, -36], F, [1, 1]);
      // On a towel.
      k.block([-79, -36, -79, -36, 79, -36, 79, -36, 76, 34, 76, 34, 0, 30, -76, 34, -76, 34], PAPER, { w: W * 0.75, shade: 0.25 });
      for (const y of [-28, 24]) k.line([-74, y, 0, y - 3, 74, y], 5, [1, 1], TOMATO);
      for (const x of [-50, 50]) k.piece(plate(x - 6, -46, 12, 20, 3), SUNFLOWER, F, 0);
      k.dot(0, -72, 6);
    },
  },
  more: {
    tap: {
      box: [-44, -40, 44, 52],
      draw: (k) => {
        k.piece(ell(0, -18, 24, 10), BRASS, D, 0).line([0, -30, 0, -14], D * 1.6, [1, 1]);
        k.block([-20, -10, 0, -16, 20, -10, 26, 12, 20, 34, 20, 34, 4, 34, 4, 34, 2, 18, -8, 12, -22, 10], BRASS, { w: D * 1.3, shade: 0.7 }).shine([-10, -4, 4, -6], 4);
      },
    },
    foamA: { box: [-80, -46, 80, 46], draw: foam(9, 3) },
    foamB: { box: [-80, -46, 80, 46], draw: foam(8, 8) },
    bubble: { box: [-34, -34, 34, 34], draw: (k) => void k.piece(ell(0, 0, 26, 26, 0, 12), mix(PAPER, TURQUOISE, 0.24), D * 0.9, 0.5).shine([-16, 0, -11, -12, -2, -17], 4.4).dot(12, 10, 3, PAPER) },
  },
  mid: (s) => {
    s.lay('tap', -305, -164, { sx: 1 });
    const soap = s.glide('soap', s.pose.soap ?? 0, 0.15);
    if (s.every('drip', 1.1)) s.fly('drop', -293, -118, { vy: 60, size: 0.5, life: 0.5, g: 1500 });
    if (soap < 0.02) return;
    // Foam over the edge of the roof, more and more of it.
    for (let i = 0; i < 11; i++) {
      const own = Math.sin(i * 12.9) * 0.5 + 0.5;
      const k = Math.max(0, Math.min(1, soap * 1.7 - own * 0.6)) * (0.8 + 0.35 * own) * (1 + 0.05 * Math.sin(s.time * 3 + i));
      if (k > 0.05) s.lay(i % 2 ? 'foamA' : 'foamB', -500 + i * 100 + own * 22, BASE + 6 + 10 * soap * own, { sx: k, nx: 4, ny: 2 });
    }
    for (let i = 0; i < 8; i++) {
      const own = Math.sin(i * 7.7) * 0.5 + 0.5;
      const k = Math.max(0, Math.min(1, soap * 1.8 - 0.5 - own * 0.5)) * 1.05;
      if (k > 0.05) s.lay(i % 2 ? 'foamB' : 'foamA', -490 + i * 140, -4 - 8 * own, { sx: k, nx: 4, ny: 2 });
    }
  },
  over: (s) => {
    const soap = s.pose.soap ?? 0;
    if (soap > 0.05 && s.every('bubble', 0.34 - 0.24 * soap)) {
      const x = -480 + 960 * ((s.time * 0.618 * 7) % 1);
      s.fly('bubble', x, -190 - 60 * Math.abs(Math.sin(s.time * 5)), { vx: 60 * Math.sin(s.time * 9), vy: -120 - 90 * soap, size: 0.35 + 0.7 * ((s.time * 3.7) % 1), grow: 0.1, life: 1.9, g: -30, spin: 0.3 });
    }
  },
  under: (s) => {
    const hot = s.mood === 'stuck' || s.mood === 'squeezed' ? 1 : 0;
    if (s.every('steam', 0.55 - 0.3 * hot)) {
      const [x, y] = [[-404, -300], [-206, -300], [118, -420], [404, -300]][Math.floor(s.time * 3.1) % 4] as [number, number];
      s.fly('puff', x, y, { vx: 26 * Math.sin(s.time * 6), vy: -100 - 80 * hot, size: 0.55, grow: 0.8, life: 1.5, spin: 0.4 });
    }
  },
};
