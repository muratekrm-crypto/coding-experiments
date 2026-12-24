import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../palette.ts';
import { BLUSH, D, DEEP, ell, F, glass, MINT, mouth, opening, plate, PLUM, poly, pupil, quad, rim, SAND, STONE, W, type Kit } from '../kit.ts';
import type { GiantArt } from '../types.ts';

/** Airport: an airliner that has crossed eleven time zones. Its eyes are the cockpit, with wipers for brows; it wears a neck pillow. */
const EYE = { rx: 56, ry: 48 };
const TUBE = [-650, -196, -636, -252, -580, -314, -480, -348, -340, -356, 200, -352, 420, -346, 560, -332, 646, -300, 660, -280, 646, -258, 560, -210, 420, -140, 240, -84, 60, -70, -400, -68, -540, -84, -628, -132];
const FIN = [430, -340, 430, -340, 520, -500, 548, -516, 636, -516, 636, -516, 640, -490, 604, -320, 604, -320];
const SEATS = Array.from({ length: 13 }, (_, i) => -206 + i * 52);

const back = (k: Kit): void => {
  k.flat(quad(-240, -296, 700, 76), mix(MINT, SUNFLOWER, 0.35)).tone(quad(-240, -296, 700, 76), TURQUOISE, 0.35);
};
const wheels = (k: Kit): void => {
  for (const [x, r] of [[-420, 34], [92, 40], [168, 40]] as const) {
    k.line([x, -90, x, -r], 24, [1, 1]).line([x, -90, x, -r], 12, [1, 1], SAND);
    k.piece(ell(x, -r + 4, r, r, 0, 14), PLUM, W, 0).piece(ell(x, -r + 4, r * 0.5, r * 0.5, 0, 12), PAPER, D, 0).dot(x, -r + 4, 6, TOMATO);
    k.shine([x - r * 0.72, -r, x - r * 0.5, -r * 1.5], 5, mix(PLUM, PAPER, 0.6));
  }
};
const tail = (k: Kit): void => {
  k.block(FIN, TOMATO, { shade: 0.5 });
  k.within(FIN, () => {
    k.flat(ell(566, -424, 40, 40, 0, 14), SUNFLOWER).p.line(ell(566, -424, 40, 40, 0, 14), D, { closed: true });
    // A stork: it flies too, and does not make such a fuss about it.
    k.flat([538, -420, 556, -430, 566, -448, 572, -430, 598, -432, 578, -418, 566, -402, 562, -416], PAPER).line([538, -420, 556, -430, 566, -448, 572, -430, 598, -432, 578, -418, 566, -402, 562, -416, 538, -420], F, [1, 1]);
    k.line([436, -340, 560, -340], 30, [1, 1], SUNFLOWER);
  });
  k.edge(FIN, W);
};
const tube = (k: Kit): void => {
  k.p.fill(TUBE, PAPER, { slip: 0.8 });
  k.tone(TUBE, STONE, (x, y) => 0.75 * Math.max(0, (y + 190) / 110) + 0.3 * Math.max(0, (x - 440) / 200));
  k.within(TUBE, () => {
    k.flat([-330, -204, -330, -204, 300, -204, 520, -238, 700, -300, 700, -300, 700, -268, 700, -268, 520, -206, 300, -172, -330, -172, -330, -172], TOMATO);
    k.line([-330, -164, 300, -164, 520, -196, 700, -254], 8, [1, 1], SUNFLOWER);
    k.flat([-700, -120, -540, -108, -330, -104, 700, -104, 700, -40, -700, -40], MINT).tone([-700, -120, -540, -108, -330, -104, 700, -104, 700, -40, -700, -40], MINT, 0.4);
    for (const x of [-250, 480]) k.line([x, -350, x + 8, -210, x, -72], F, [1, 1]);
  });
  k.text('HAYIRLI UÇUŞLAR', 60, -314, 30, 420, TOMATO);
  k.edge(TUBE, W);
  for (const x of SEATS) k.piece(plate(x - 24, -294, 48, 70, 18), BLUSH, D, 0.2).cut(plate(x - 18, -288, 36, 58, 15), F);
  // The door, with a small round window, and it is not quite shut.
  k.p.line(plate(-298, -300, 46, 118, 12), D, { closed: true });
  k.line([-262, -236, -262, -222], D, [1, 1]);
  // The nose: red, from the altitude.
  k.block(ell(-636, -196, 38, 40, 0, 14), TOMATO, { w: W, shade: 0.6 }).shine([-656, -204, -648, -218], 7);
};
const wing = (k: Kit): void => {
  // Tailplane, wing and the engines under it.
  k.block([470, -270, 470, -270, 560, -286, 690, -252, 690, -252, 694, -238, 694, -238, 560, -246], SAND, { shade: 0.4 });
  for (const [x, y] of [[-18, -86], [196, -70]] as const) {
    k.block([x - 52, y - 38, x + 30, y - 40, x + 62, y - 14, x + 62, y + 8, x + 30, y + 30, x - 52, y + 32, x - 58, y - 2], TOMATO, { w: W, shade: 0.6 });
    k.line([x + 10, y - 38, x + 14, y - 4, x + 10, y + 30], F, [1, 1]);
    k.block(ell(x - 52, y - 3, 17, 36, 0, 12), DEEP, { w: W * 0.8, shade: 0 });
  }
  const s = [-60, -148, -60, -148, 60, -168, 214, -152, 214, -152, 420, -44, 430, -30, 418, -22, 380, -24, 150, -96, -40, -120];
  k.block(s, SAND, { shade: 0.5 });
  k.line([-20, -130, 170, -108, 400, -34], F, [1, 1]).line([150, -154, 330, -66], F, [0.6, 0.6]);
  k.studs(20, -146, 170, -138, 7, 3, INK);
};
const wear = (k: Kit): void => {
  for (const [x, y] of [[-596, -152], [-372, -150]] as const) k.p.tone(ell(x, y, 26, 18), PINK, () => 1, { slip: 0 });
  // The neck pillow.
  const s = [-356, -372, -326, -378, -302, -362, -300, -300, -300, -200, -300, -110, -306, -62, -330, -48, -358, -56, -372, -90, -376, -200, -372, -320];
  k.block(s, SUNFLOWER, { shade: 0.65 });
  k.within(s, () => {
    for (let i = 0; i < 7; i++) k.line([-390, -350 + i * 48, -290, -368 + i * 48], 13, [1, 1], TOMATO);
    k.tone(s, SUNFLOWER, (x) => 0.7 * Math.max(0, (x + 340) / 40));
  });
  k.edge(s, W).shine([-358, -300, -360, -240], 7);
};

const eyeAt = (x: number, y: number) => ({ x, y, ...EYE, shape: 'rect' as const });

export const airliner: GiantArt = {
  kind: 'airliner',
  box: [-720, -560, 720, 40],
  outline: [
    -674, -196, -664, -226, -636, -252, -580, -314, -480, -348, -372, -356, -350, -376, -322, -378, -304, -356, 200, -352, 424, -346, 424, -346, 520, -502, 548, -518, 638, -518, 638, -518, 642, -490, 610, -316, 610, -316, 648, -300, 662, -280, 650, -262, 692, -252, 692, -252, 694, -238, 694, -238, 600, -232, 480, -168,
    340, -108, 340, -108, 426, -40, 430, -28, 418, -20, 340, -36, 262, -58, 210, -40, 210, -40, 206, -14, 168, 6, 92, 6, 52, -14, 48, -58, -60, -52, -120, -68, -300, -68, -330, -48, -366, -68, -386, -66, -388, -16, -420, 4, -454, -16, -456, -74, -540, -84, -628, -132, -666, -164,
  ],
  theme: 'travellers',
  back: [wheels, back],
  front: [tail, tube, wing, wear],
  rows: [{ at: [SEATS[0]!, -256, SEATS[12]!, -256], n: 13, r: 26 }],
  eyes: [eyeAt(-552, -238), eyeAt(-428, -244)],
  eye: {
    glass: glass('rect', EYE.rx, EYE.ry),
    lid: (k) => {
      // The sun blind of the cockpit, which has seen better mornings.
      const s = opening('rect', EYE.rx * 1.05, EYE.ry * 1.05);
      k.flat(s, PINK).tone(s, PINK, (x, y) => 0.35 + 0.3 * (x / 50) + 0.2 * (y / 50));
      for (const y of [-30, -12, 6, 24]) k.line([-60, y, 0, y + 5, 60, y], F, [1, 1]);
    },
    rim: (k) => {
      rim('rect', EYE.rx, EYE.ry, 10, DEEP)(k);
      // Bags. Two each, and no overhead locker for them.
      k.line([-46, EYE.ry + 20, 0, EYE.ry + 31, 46, EYE.ry + 18], D, [0.3, 0.3]).line([-32, EYE.ry + 31, 0, EYE.ry + 40, 34, EYE.ry + 29], F, [0.3, 0.3]);
    },
  },
  pupil: pupil(27, 'pilot'),
  brow: (k) => {
    k.line([-46, 12, 40, -14], W * 1.7, [1, 1]).line([-46, 12, 40, -14], W * 0.7, [1, 1], SAND);
    k.line([0, -2, 10, -26], D * 1.5, [1, 1]).dot(10, -26, 9).dot(10, -26, 4.6, TOMATO);
  },
  browAt: -68,
  mouth: { x: -500, y: -126, w: 178, h: 66, draw: mouth(178, 66, { frame: PINK, teeth: PAPER, n: 8, tongue: TOMATO, w: 7 }) },
  sign: {
    x: -274, y: -188, w: 172, h: 76, color: SUNFLOWER, long: 80, dx: 12, less: 24,
    draw: (k) => {
      // A luggage tag. It has been to other places.
      k.line([-70, 0, -40, -44, 0, -76], D, [1, 1]);
      const s = [-88, 0, -70, -36, -70, -36, 78, -38, 86, -30, 86, 30, 78, 38, -70, 36, -70, 36];
      k.block(s, PAPER, { w: W * 0.8, shade: 0.3 }).dot(-68, 0, 9).dot(-68, 0, 4.4, TOMATO).line([-46, 27, 78, 28], 5, [1, 1], TOMATO).line([-46, -28, 78, -29], 5, [1, 1], TURQUOISE);
    },
  },
  more: {
    fan: {
      box: [-20, -40, 20, 40],
      draw: (k) => {
        for (let i = 0; i < 6; i++) k.line([0, 0, Math.cos(i * 1.047) * 13, Math.sin(i * 1.047) * 29], D, [0.5, 1], PAPER);
        k.piece(ell(0, 0, 5, 8), SUNFLOWER, F, 0);
      },
    },
    mask: {
      box: [-120, -52, 120, 52],
      draw: (k) => {
        k.line([-110, 6, -60, -4, 60, -8, 112, 2], 14, [1, 1]).line([-110, 6, -60, -4, 60, -8, 112, 2], 5, [1, 1], TOMATO);
        const s = [-74, -12, -40, -30, 0, -24, 40, -32, 74, -14, 74, 14, 46, 28, 14, 18, 0, 8, -14, 18, -46, 28, -76, 14];
        k.block(s, PLUM, { w: W * 0.85, shade: 0.3 });
        for (const x of [-40, 40]) k.line([x - 20, 0, x, 11, x + 20, 0], D, [0.5, 0.5], PAPER).line([x - 12, 7, x - 16, 14], F, [1, 0.4], PAPER).line([x + 12, 7, x + 16, 14], F, [1, 0.4], PAPER);
      },
    },
    zed: {
      box: [-30, -34, 30, 30],
      draw: (k) => void k.piece(poly(-20, -24, 22, -24, 22, -14, -2, 12, 22, 12, 22, 24, -22, 24, -22, 14, 3, -12, -20, -12), PAPER, D * 1.1, 0.3),
    },
  },
  mid: (s) => {
    s.lay('mask', -462, -338, { rot: -0.07, sx: 0.94, nx: 6 });
    const fast = s.mood === 'stuck' || s.mood === 'squeezed' ? 19 : 3;
    for (const [x, y] of [[-70, -89], [144, -73]] as const) s.lay('fan', x, y, { rot: Math.sin(s.time * fast) * 1.5, nx: 1, ny: 1 });
    if (s.mood === 'jetlag' && s.every('zed', 1.3)) s.fly('zed', -120 + 300 * ((s.time * 0.618) % 1), -370, { vx: 20, vy: -100, size: 0.45, grow: 0.5, life: 1.8, spin: 0.2 });
  },
};
