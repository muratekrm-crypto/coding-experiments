import { mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../palette.ts';
import { BRASS, BRICK, D, DEEP, ell, F, glass, MINT, mouth, opening, ORANGE, plate, poly, pupil, quad, rim, rrect, rug, SAND, W, type Kit } from '../kit.ts';
import type { GiantArt } from '../types.ts';

/** Bazaar: a gatehouse with five vaults behind it. The gate is the mouth, and its tongue is a carpet that nobody asked for. */
const BAYS = [-268, -50, 168, 386];
const BAY = 218;
const EYE = { rx: 50, ry: 57 };
/** The carpet: so many pieces, each so long. */
const RUNS = 3;
const RUN = 372;
const COLORS = [TURQUOISE, SUNFLOWER, TOMATO, PINK] as const;

const stall = (x: number): number[] => [x + 22, -40, x + 22, -40, x + 22, -168, x + 40, -196, x + BAY / 2, -208, x + BAY - 40, -196, x + BAY - 22, -168, x + BAY - 22, -40, x + BAY - 22, -40];

const back = (k: Kit): void => {
  k.flat(quad(-280, -230, 880, 226), mix(ORANGE, TOMATO, 0.35));
  k.tone(quad(-280, -230, 880, 226), TOMATO, (_x, y) => 0.3 + 0.5 * Math.max(0, (-130 - y) / 90));
  // Lamps and cloth deep inside.
  for (let i = 0; i < 4; i++) {
    const x = BAYS[i]!;
    k.lights(x + 20, -196, x + BAY - 20, -196, 10, 7, [SUNFLOWER, PAPER], 6);
  }
};

const vaults = (k: Kit): void => {
  BAYS.forEach((x, i) => {
    const c = i % 2 ? MINT : TURQUOISE;
    const roof = [x - 6, -226, x - 6, -226, x + 6, -268, x + 46, -312, x + BAY / 2, -328, x + BAY - 46, -312, x + BAY - 6, -268, x + BAY + 6, -226, x + BAY + 6, -226];
    k.block(roof, c, { shade: 0.6 });
    for (const t of [0.24, 0.5, 0.76]) {
      const a = x + BAY * t;
      k.line([a + (t - 0.5) * 34, -230, a + (t - 0.5) * 8, -280, a - (t - 0.5) * 26, -322 + Math.abs(t - 0.5) * 30], F, [1, 0.6]);
    }
    k.shine([x + 26, -262, x + 44, -290, x + 76, -306], 7);
    // The light in the crown.
    k.piece(ell(x + BAY / 2, -276, 18, 15), SUNFLOWER, D, 0.2).line([x + BAY / 2, -290, x + BAY / 2, -262], F, [1, 1]);
    k.piece([x + BAY / 2 - 10, -326, x + BAY / 2 - 10, -326, x + BAY / 2, -352, x + BAY / 2, -352, x + BAY / 2 + 10, -326, x + BAY / 2 + 10, -326], SUNFLOWER, D, 0.2);
  });
};

const wall = (k: Kit): void => {
  const s = poly(-272, -232, 604, -232, 600, 4, -272, 4);
  k.p.fill(s, SAND, { slip: 0.6 });
  k.tone(s, SAND, (_x, y) => 0.1 + 0.45 * Math.max(0, (y + 90) / 90));
  k.bricks(-262, -226, 850, 210, 22, 5, mix(SAND, BRICK, 0.6));
  k.edge(s, W);
  k.piece(plate(-276, -238, 884, 16, 5), PAPER, D, 0.2);
  for (const x of BAYS) k.cut(stall(x), W * 0.8);
  // A band of tiles between the stalls.
  for (const x of BAYS.slice(1)) for (let i = 0; i < 4; i++) k.piece(poly(x, -204 + i * 34, x + 13, -190 + i * 34, x, -176 + i * 34, x - 13, -190 + i * 34), i % 2 ? TOMATO : TURQUOISE, F, 0);
};

const goods = (k: Kit): void => {
  BAYS.forEach((x, i) => {
    const [a, w] = [x + 14, BAY - 28];
    // What they sell lies on the table, higher than it should.
    if (i === 0) {
      for (const [e, c] of [[0.16, TOMATO], [0.39, SUNFLOWER], [0.62, PINK], [0.85, ORANGE]] as const) k.block([a + w * (e - 0.115), -58, a + w * (e - 0.115), -58, a + w * (e - 0.03), -92, a + w * e, -104, a + w * (e + 0.03), -92, a + w * (e + 0.115), -58, a + w * (e + 0.115), -58], c, { w: D, shade: 0.7 });
    } else if (i === 1) {
      for (const [ox, oy] of [[24, -70], [66, -72], [108, -70], [150, -72], [45, -100], [88, -102], [130, -100]] as const) {
        k.block(ell(a + ox + 8, oy, 24, 22), TURQUOISE, { w: D, shade: 0.4 });
        for (const e of [-12, 0, 12]) k.line([a + ox + 8 + e, oy - 18, a + ox + 8 + e * 1.4, oy, a + ox + 8 + e, oy + 18], 4.4, [0.3, 0.3], DEEP);
      }
    } else if (i === 2) {
      for (const [e, c, d] of [[0, PINK, TOMATO], [1, TURQUOISE, SUNFLOWER], [2, SUNFLOWER, TOMATO]] as const) {
        const y = -66 - e * 17;
        k.block(rrect(a + 6 + e * 9, y - 10, w - 12 - e * 18, 21, 9), c, { w: D, shade: 0.3 });
        k.line([a + 40 + e * 9, y - 8, a + 40 + e * 9, y + 9], 6, [1, 1], d).line([a + w - 40 - e * 9, y - 8, a + w - 40 - e * 9, y + 9], 6, [1, 1], d);
        k.p.line(ell(a + 14 + e * 9, y, 7, 8), F, { closed: true });
      }
    } else {
      for (const [ox, r, c] of [[30, 27, BRASS], [84, 34, ORANGE], [142, 27, BRASS]] as const) {
        k.block([a + ox - r, -60, a + ox - r, -60, a + ox - r * 1.05, -84, a + ox - r * 0.5, -98, a + ox + r * 0.5, -98, a + ox + r * 1.05, -84, a + ox + r, -60, a + ox + r, -60], c, { w: D, shade: 0.7 });
        k.piece(plate(a + ox - r * 0.7, -105, r * 1.4, 10, 4), c, D, 0).shine([a + ox - r * 0.7, -72, a + ox - r * 0.6, -86], 5);
      }
    }
    const c = COLORS[i]!;
    k.block(quad(a, -58, w, 60), mix(c, PAPER, 0.18), { w: W * 0.8, shade: 0.55 });
    for (let e = 0; e < 5; e++) {
      const q = a + (w * (e + 0.5)) / 5;
      k.flat(poly(q, -46, q + 11, -28, q, -10, q - 11, -28), c === SUNFLOWER ? TOMATO : SUNFLOWER);
    }
    k.awning(x + 18, -224, BAY - 36, 50, 7, c, PAPER);
  });
};

const gate = (k: Kit): void => {
  const s = [-600, 6, -600, 6, -604, -330, -604, -330, -590, -372, -540, -384, -500, -388, -478, -424, -432, -446, -386, -424, -364, -388, -324, -384, -272, -372, -258, -330, -258, -330, -258, 6, -258, 6];
  k.block(s, PINK, { shade: 0.5 });
  k.within(s, () => {
    k.flat(quad(-620, -346, 380, 22), PAPER).line([-620, -346, -240, -346], D, [1, 1]).line([-620, -324, -240, -324], D, [1, 1]);
    for (let i = 0; i < 13; i++) k.flat(poly(-600 + i * 28, -335, -590 + i * 28, -344, -580 + i * 28, -335, -590 + i * 28, -326), i % 2 ? TOMATO : TURQUOISE);
    k.bricks(-590, -140, 60, 120, 5, 8, BRICK).bricks(-320, -140, 50, 120, 4, 9, BRICK);
    // Corner stones.
    for (let i = 0; i < 4; i++) for (const x of [-606, -286]) k.piece(plate(x + (x < -400 ? (i % 2) * -8 : (i % 2) * 8), -112 + i * 28, 30, 24, 4), SAND, F, 0);
  });
  k.edge(s, W);
  k.piece([-528, -352, -528, -352, -522, -396, -522, -396, -342, -396, -342, -396, -336, -352, -336, -352], DEEP, W * 0.8, 0.4).text('ÇARŞI', -432, -360, 42, 160, SUNFLOWER, { shadow: 2.4 });
  k.piece([-446, -444, -440, -464, -448, -480, -432, -500, -416, -480, -424, -464, -418, -444], SUNFLOWER, D, 0.2);
  for (const x of [-530, -334]) k.p.tone(ell(x, -120, 24, 19), TOMATO, () => 0.6, { slip: 0 });
};

const eyeAt = (x: number) => ({ x, y: -236, rx: EYE.rx, ry: EYE.ry, shape: 'arch' as const });

export const market: GiantArt = {
  kind: 'market',
  box: [-660, -540, 660, 40],
  outline: [
    -600, 6, -600, 6, -604, -330, -604, -330, -590, -372, -540, -384, -524, -386, -522, -396, -522, -396, -490, -400, -478, -424, -432, -446, -386, -424, -374, -400, -342, -396, -342, -396, -324, -384, -272, -372, -258, -330, -258, -330, -258, -290, -258, -290,
    ...BAYS.flatMap((x, i) => [...(i ? [x, -262, x, -262] : []), x + 46, -312, x + BAY / 2, -328, x + BAY - 46, -312, ...(i < 3 ? [x + BAY, -262, x + BAY, -262] : [x + BAY - 6, -268, x + BAY + 6, -238, x + BAY + 6, -238])]),
    600, 6, 600, 6,
  ],
  theme: 'town',
  back: [back],
  front: [vaults, wall, goods, gate],
  rows: [
    ...BAYS.flatMap((x) => [{ at: [x + 60, -158, x + BAY - 60, -158] as const, n: 3, r: 24 }, { at: [x + 42, -122, x + BAY - 42, -122] as const, n: 4, r: 26 }]),
  ],
  eyes: [eyeAt(-506), eyeAt(-358)],
  eye: {
    glass: glass('arch', EYE.rx, EYE.ry),
    lid: (k) => {
      // The awning is let down.
      const s = opening('arch', EYE.rx * 1.05, EYE.ry * 1.05);
      k.within(s, () => {
        for (let i = 0; i < 6; i++) k.flat(quad(-54 + i * 18, -64, 18.5, 128), i % 2 ? PAPER : TURQUOISE);
        for (let i = 1; i < 6; i++) k.line([-54 + i * 18, -64, -54 + i * 18, 64], F, [1, 1]);
      });
      k.tone(s, TURQUOISE, (x) => 0.2 + 0.4 * Math.max(0, x / 50));
    },
    rim: rim('arch', EYE.rx, EYE.ry, 13, PAPER, (k) => {
      for (let i = 0; i < 9; i++) {
        const a = Math.PI + (i / 8) * Math.PI;
        k.line([Math.cos(a) * 50, -12 + Math.sin(a) * 46, Math.cos(a) * 64, -12 + Math.sin(a) * 60], F, [1, 1]);
      }
    }),
  },
  pupil: pupil(28, 'bun'),
  brow: (k) => void k.awning(-56, -16, 112, 34, 6, TOMATO, PAPER),
  browAt: -84,
  manner: { mouth: 'smirk', top: 0.12, brow: -4, tilt: 0.05, cocked: 18 },
  mouth: { x: -432, y: -84, w: 190, h: 118, draw: mouth(190, 118, { frame: SAND, teeth: SUNFLOWER, kind: 'cloth', n: 7, tongue: PINK, w: 11 }) },
  hangs: [{ pic: 'lamp', x: -432, y: -262, long: 70 }],
  sign: {
    x: -50, y: -214, w: 156, h: 68, color: TURQUOISE, long: 70, dx: 9, less: 20,
    draw: (k) => {
      k.line([-46, -36, 0, -72, 46, -36], F, [1, 1]);
      const s = [-78, 0, -78, 0, -58, -36, -58, -36, 70, -36, 70, -36, 78, -28, 78, 28, 70, 34, 70, 34, -58, 34, -58, 34];
      k.block(s, PAPER, { w: W * 0.8, shade: 0.3 }).dot(-58, 0, 7).dot(-58, 0, 3, SUNFLOWER).line([-40, 26, 66, 26], F, [0.6, 0.6], TURQUOISE);
      k.dot(0, -72, 6).dot(0, -72, 3, SUNFLOWER);
    },
  },
  more: {
    lamp: {
      box: [-40, -8, 40, 112],
      draw: (k) => {
        k.line([0, 0, 0, 40], D, [1, 1]);
        k.block([0, 34, 20, 44, 32, 62, 24, 82, 0, 92, -24, 82, -32, 62, -20, 44], TOMATO, { w: D * 1.2, shade: 0.4 });
        for (const [x, y, c] of [[-14, 58, SUNFLOWER], [0, 50, PAPER], [14, 58, TURQUOISE], [-8, 74, TURQUOISE], [10, 74, SUNFLOWER]] as const) k.piece(ell(x, y, 6.5, 6.5, 0, 8), c, F * 0.8, 0);
        k.piece(poly(-12, 38, -8, 28, 8, 28, 12, 38), BRASS, D, 0).line([0, 92, 0, 106], D, [1, 0.4]).shine([-22, 58, -16, 46], 4);
      },
    },
    carpet: {
      box: [0, 0, 420, 96],
      draw: (k) => {
        rug(k, 4, 6, 412, 84, [TOMATO, SUNFLOWER, TURQUOISE], 7);
        for (let i = 0; i < 12; i++) k.line([416, 10 + i * 7, 420, 11 + i * 7], F, [1, 1]);
      },
    },
    roll: {
      box: [-34, -52, 34, 52],
      draw: (k) => {
        k.block(ell(0, 0, 24, 46), TOMATO, { w: D * 1.2, shade: 0.4 }).p.line(ell(1, 0, 14, 30), D * 0.9, { closed: true, color: SUNFLOWER });
        k.p.line(ell(2, 0, 7, 15), D * 0.8, { closed: true });
      },
    },
  },
  over: (s) => {
    const out = s.glide('carpet', Math.max(0, Math.min(1, s.pose.carpet ?? 0)), 0.08);
    if (out < 0.02) return;
    // Over the lip of the gate down to its foot, round the corner, and along under all the tables into the door: whoever comes now, slides.
    const at = { x: 0, y: 0 };
    const far = RUNS * RUN;
    const long = out * far;
    const wave = (l: number): number => Math.sin(l * 0.03 - s.time * 14) * 5 * (1 - out * 0.75);
    for (let i = 0; i < RUNS && long > i * RUN + 4; i++) {
      const piece = Math.min(RUN, long - i * RUN);
      s.bend('carpet', 14, 3, (x, y, o) => {
        const l = i * RUN + (x / 420) * piece;
        s.body.at(-500 + l, 4 - 84 * (1 - y / 96) + wave(l), o);
      });
    }
    s.bend('carpet', 5, 3, (x, y, o) => {
      const l = x / 420;
      s.body.at(-432 + (y - 48) * 1.25, -78 + 82 * l * Math.min(1, out * 4), o);
    });
    s.body.at(-500 + long, -40, at);
    if (out < 0.97) s.put('roll', at.x + 4, at.y, long * 0.03, 1.1 - 0.35 * out);
  },
};
