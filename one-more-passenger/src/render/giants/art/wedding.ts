import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../palette.ts';
import { BLUSH, D, ell, F, glass, mouth, opening, ORANGE, plate, poly, pupil, quad, rim, W, WOOD, type Kit } from '../kit.ts';
import type { GiantArt } from '../types.ts';

/** Wedding Street: a wedding hall that looks like the cake. Teeth: the piano. The band sits on the first floor and gets faster and faster. */
const EYE = { rx: 53, ry: 55 };

/** Icing that runs down over the edge. */
const drip = (k: Kit, x0: number, x1: number, y: number, seed: number): void => {
  const n = Math.round((x1 - x0) / 44);
  const s: number[] = [x0, y - 14, x0, y - 14, x1, y - 14, x1, y - 14, x1 + 4, y + 6];
  for (let i = n; i > 0; i--) {
    const w = (x1 - x0) / n;
    const x = x0 + i * w;
    const d = 14 + 24 * (((i * 7 + seed) % 5) / 5);
    s.push(x - w * 0.12, y + 8, x - w * 0.3, y + d, x - w * 0.62, y + d, x - w * 0.84, y + 8);
  }
  s.push(x0 - 4, y + 6);
  k.p.fill(s, PAPER, { slip: 0.3 });
  k.tone(s, BLUSH, (_x, q) => 0.6 * Math.max(0, (q - y) / 34));
  k.edge(s, W * 0.85);
};
/** The couple on top of the cake, larger than life. */
const big = (...v: number[]): number[] => v.map((e, i) => (i % 2 ? -546 + (e + 546) * 1.4 : 15 + (e - 15) * 1.4));
const archWindow = (x: number, y: number, w: number, h: number): number[] => [x - w, y, x - w, y, x - w, y - h * 0.62, x - w * 0.7, y - h * 0.9, x, y - h, x + w * 0.7, y - h * 0.9, x + w, y - h * 0.62, x + w, y, x + w, y];

const back = (k: Kit): void => {
  k.flat(quad(-130, -232, 560, 210), mix(SUNFLOWER, TOMATO, 0.28)).flat(quad(-290, -392, 610, 130), mix(TOMATO, PINK, 0.4)).flat(quad(-130, -520, 270, 120), mix(SUNFLOWER, PINK, 0.3));
  k.tone(quad(-130, -232, 560, 210), TOMATO, (_x, y) => 0.6 * Math.max(0, (-130 - y) / 100));
  k.lights(-120, -190, 420, -190, 16, 16, [PAPER, SUNFLOWER], 6);
};
const low = (k: Kit): void => {
  const s = [-440, 6, -440, 6, -446, -262, -446, -262, 446, -262, 446, -262, 440, 6, 440, 6];
  k.block(s, PINK, { shade: 0.55 });
  for (let i = 0; i < 5; i++) {
    const x = -78 + i * 116;
    k.p.line(archWindow(x + 1, -42, 44, 140), W * 2.3, { closed: true, press: 0 }).line(archWindow(x + 1, -42, 44, 140), W, { closed: true, press: 0, color: PAPER });
    k.cut(archWindow(x + 1, -42, 44, 140), D);
  }
  for (let i = 0; i < 6; i++) {
    const x = -136 + i * 116;
    k.block(plate(x - 12, -186, 24, 146, 6), PAPER, { w: D, shade: 0.4 }).piece(plate(x - 19, -198, 38, 16, 5), PAPER, D, 0).piece(plate(x - 19, -44, 38, 14, 5), PAPER, D, 0);
  }
  k.block(plate(-456, -34, 912, 42, 8), BLUSH, { shade: 0.5 });
  for (let i = 0; i < 20; i++) k.flat(ell(-430 + i * 45.5, -13, 9, 9, 0, 10), i % 2 ? TOMATO : SUNFLOWER);
  for (const x of [-404, -176]) k.p.tone(ell(x, -104, 30, 22), TOMATO, () => 0.6, { slip: 0 });
  drip(k, -458, 458, -262, 2);
};
const middle = (k: Kit): void => {
  const s = [-300, -272, -300, -272, -304, -404, -304, -404, 334, -404, 334, -404, 330, -272, 330, -272];
  k.block(s, BLUSH, { shade: 0.45 });
  for (let i = 0; i < 7; i++) {
    const x = -240 + i * 85;
    k.p.line(archWindow(x, -284, 32, 92), W * 1.9, { closed: true, press: 0 }).line(archWindow(x, -284, 32, 92), W * 0.75, { closed: true, press: 0, color: SUNFLOWER });
    k.cut(archWindow(x, -284, 32, 92), D);
  }
  drip(k, -314, 344, -404, 4);
};
const high = (k: Kit): void => {
  const s = [-112, -414, -112, -414, -116, -530, -116, -530, 146, -530, 146, -530, 142, -414, 142, -414];
  k.block(s, PINK, { shade: 0.4 });
  for (const x of [-58, 15, 88]) {
    k.p.line(archWindow(x, -426, 28, 82), W * 1.9, { closed: true, press: 0 }).line(archWindow(x, -426, 28, 82), W * 0.75, { closed: true, press: 0, color: PAPER });
    k.cut(archWindow(x, -426, 28, 82), D);
  }
  drip(k, -126, 156, -530, 1);
  // Two on top who have been told not to move.
  k.block(big(-24, -546, -24, -546, -34, -578, -14, -604, 6, -578, 0, -546, 0, -546), PAPER, { w: D, shade: 0.3 }).piece(big(...ell(-14, -612, 14, 15)), mix(PAPER, TOMATO, 0.25), D, 0).piece(big(-32, -606, -30, -632, -14, -640, 2, -630, 4, -606, -14, -624), PAPER, F, 0);
  k.block(big(16, -546, 16, -546, 14, -588, 30, -600, 46, -588, 44, -546, 44, -546), mix(INK, PINK, 0.15), { w: D, shade: 0 }).piece(big(...ell(30, -612, 14, 15)), ORANGE, D, 0).piece(big(14, -620, 14, -642, 14, -642, 46, -642, 46, -642, 46, -620, 46, -620, 54, -618, 6, -618), mix(INK, PINK, 0.15), F, 0).line(big(20, -606, 30, -602, 40, -606), D, [0.5, 0.5]);
  k.flat(poly(...big(30, -588, 22, -594, 22, -582)), TOMATO).flat(poly(...big(30, -588, 38, -594, 38, -582)), TOMATO);
  for (const x of [-20, -8]) k.dot(...(big(x, -612) as [number, number]), 2.6);
  for (const x of [25, 36]) k.dot(...(big(x, -613) as [number, number]), 2.6);
};

export const wedding: GiantArt = {
  kind: 'wedding',
  box: [-520, -720, 520, 40],
  outline: [
    -440, 6, -440, 6, -456, -8, -456, -34, -443, -40, -446, -240, -460, -262, -458, -276, -458, -276, -302, -278, -302, -278, -304, -386, -316, -402, -314, -418, -314, -418, -114, -420, -114, -420, -116, -514, -128, -530, -126, -544, -126, -544,
    ...big(-34, -546, -34, -546, -36, -604, -30, -632, -14, -640, 2, -634, 14, -644, 14, -644, 48, -644, 48, -644, 52, -616, 46, -590, 46, -546, 46, -546), 156, -544, 156, -544, 158, -530, 146, -514, 144, -420, 144, -420,
    344, -418, 344, -418, 346, -402, 334, -386, 332, -278, 332, -278, 458, -276, 458, -276, 460, -262, 446, -240, 443, -40, 456, -34, 456, -8, 440, 6, 440, 6,
  ],
  theme: 'guests',
  back: [back],
  front: [low, middle, high],
  rows: [
    { at: [-77, -90, 387, -90], n: 5, r: 33 },
    { at: [-240, -314, 270, -314], n: 7, r: 28 },
    { at: [-58, -452, 88, -452], n: 3, r: 25 },
    { at: [-252, -446, -166, -446], n: 2, r: 36, over: true },
    { at: [196, -446, 288, -446], n: 2, r: 36, over: true },
  ],
  eyes: [{ x: -360, y: -186, ...EYE, shape: 'round' }, { x: -214, y: -186, ...EYE, shape: 'round' }],
  eye: {
    glass: glass('round', EYE.rx, EYE.ry),
    lid: (k) => {
      // A curtain with lace.
      const s = opening('round', EYE.rx * 1.05, EYE.ry * 1.05);
      k.flat(s, PINK).tone(s, PINK, (x) => 0.2 + 0.4 * Math.max(0, x / 50));
      k.within(s, () => {
        for (let i = -3; i <= 3; i++) k.line([i * 16, -60, i * 17 + 3, 0, i * 16, 60], F, [1, 1]);
      });
    },
    rim: rim('round', EYE.rx, EYE.ry, 12, SUNFLOWER, (k) => {
      for (let i = 0; i < 14; i++) k.dot(Math.cos(i * 0.4488) * 59, Math.sin(i * 0.4488) * 61, 4.4, i % 2 ? PAPER : TOMATO);
    }),
  },
  pupil: pupil(28, 'pilot'),
  brow: (k) => {
    // A garland, and lashes below it.
    for (const [x, y] of [[-50, 14], [-28, 2], [28, 2], [50, 14]] as const) k.line([x, y + 6, x * 1.16, y - 16], D * 1.3, [1, 0.3]);
    k.line([-60, 16, -30, -4, 0, -10, 30, -4, 60, 16], W, [0.7, 0.7], TURQUOISE);
    for (const [i, [x, y]] of ([[-52, 10], [-27, -5], [0, -11], [27, -5], [52, 10]] as const).entries()) {
      for (let e = 0; e < 5; e++) k.dot(x + Math.cos(e * 1.257) * 8, y + Math.sin(e * 1.257) * 8, 8.4);
      for (let e = 0; e < 5; e++) k.dot(x + Math.cos(e * 1.257) * 8, y + Math.sin(e * 1.257) * 8, 5.8, i % 2 ? PAPER : TOMATO);
      k.dot(x, y, 4.6, SUNFLOWER);
    }
  },
  browAt: -78,
  manner: { mouth: 'smile', top: 0.06, brow: -6, tilt: 0.1 },
  mouth: { x: -288, y: -82, w: 204, h: 92, draw: mouth(204, 92, { frame: SUNFLOWER, teeth: PAPER, kind: 'keys', n: 9, tongue: TOMATO, w: 9 }) },
  sign: {
    x: -26, y: -222, w: 170, h: 78, color: PINK, long: 80,
    draw: (k) => {
      k.line([-46, -42, 0, -76, 46, -42], F, [1, 1]);
      const s = [-85, 0, -78, -34, -40, -36, 0, -42, 40, -36, 78, -34, 85, 0, 78, 32, 40, 34, 0, 40, -40, 34, -78, 32];
      k.block(s, PAPER, { w: W * 0.8, shade: 0.3 }).p.line(s.map((v) => v * 0.88), F, { closed: true, color: PINK });
      k.dot(0, -76, 6).dot(0, -76, 3, SUNFLOWER);
    },
  },
  more: {
    drum: {
      box: [-44, -44, 44, 44],
      draw: (k) => {
        k.block(ell(0, 0, 35, 35, 0, 14), TOMATO, { w: D * 1.2, shade: 0.3 }).piece(ell(0, 0, 27, 27, 0, 14), PAPER, D, 0);
        for (let i = 0; i < 8; i++) k.line([Math.cos(i * 0.785) * 27, Math.sin(i * 0.785) * 27, Math.cos(i * 0.785 + 0.2) * 34, Math.sin(i * 0.785 + 0.2) * 34], F, [1, 1], SUNFLOWER);
      },
    },
    stick: { box: [-6, -52, 10, 8], draw: (k) => void k.line([0, 4, 2, -42], D * 1.4, [1, 1]).line([0, 4, 2, -42], D * 0.5, [1, 1], WOOD).dot(2, -44, 8).dot(2, -44, 5, PAPER) },
    clarinet: {
      box: [-10, -14, 96, 16],
      draw: (k) => {
        k.block([-4, -4, -4, -4, 62, -7, 84, -13, 84, -13, 84, 13, 84, 13, 62, 7, -4, 4, -4, 4], mix(INK, PINK, 0.2), { w: D, shade: 0 });
        for (const x of [16, 28, 40, 52]) k.dot(x, 0, 3.4, SUNFLOWER);
        k.line([84, -12, 84, 12], D, [1, 1], SUNFLOWER);
      },
    },
    note: {
      box: [-26, -44, 34, 22],
      draw: (k) => {
        k.piece(ell(-6, 8, 13, 9.5, -0.4, 10), PAPER, D, 0.2).line([5, 4, 7, -32], D, [1, 1]).line([7, -32, 22, -24, 24, -10], D, [1, 0.3]);
      },
    },
  },
  over: (s) => {
    const band = s.glide('band', s.pose.band ?? 0.25, 0.2);
    const beat = s.pose.beat ?? (s.time * (1.1 + band * 2.4)) % 1;
    const hit = Math.max(0, 1 - ((beat * 4) % 1) * 2.4);
    const hop = (1 - Math.abs(Math.sin(beat * Math.PI * 2))) * 10 * band;
    // Four of them, two on each side: drum, clarinet, clarinet, drum.
    for (const [x, name, flip] of [[-252, 'drum', 1], [288, 'drum', -1]] as const) {
      s.lay(name, x + 4 * flip, -422 - hop * 0.6, { sx: 1.08 + 0.08 * hit * band, nx: 2, ny: 2 });
      s.lay('stick', x + 26 * flip, -430 - hop, { rot: flip * (-1.25 + 0.9 * (1 - hit)), sx: 1.05, nx: 1, ny: 1 });
    }
    for (const [x, flip] of [[-166, 1], [196, -1]] as const) s.lay('clarinet', x + 10 * flip, -432 - hop * 1.2, { sx: 0.88 * flip, sy: 0.88, rot: flip * (0.55 - 0.5 * band * Math.sin(beat * Math.PI * 4)), nx: 2, ny: 1 });
    if (band > 0.05 && s.every('note', 0.5 - 0.38 * band)) {
      const left = Math.sin(s.time * 13) > 0;
      s.fly('note', left ? -120 : 150, -500, { vx: (left ? -1 : 1) * (40 + 120 * band), vy: -190 - 130 * band, size: 0.75, grow: 0.25, life: 1.3, spin: left ? -1 : 1, g: 60 });
    }
  },
};
