import { mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../palette.ts';
import { BRASS, D, DEEP, ell, F, glass, MINT, mouth, NIGHT, opening, ORANGE, plate, pupil, quad, rim, rrect, SAND, W, WOOD, type Kit } from '../kit.ts';
import type { GiantArt } from '../types.ts';

/**
 * Pier: an old city ferry, reversing into the door because it cannot bear to look. Eyes: the two great portholes of the bow, with
 * storm covers for lids and lifeboats for brows; its nose is the anchor, its teeth are the fenders.
 */
const HULL = [-596, -306, -596, -306, -420, -262, -210, -238, 200, -226, 540, -236, 588, -244, 588, -244, 584, -120, 556, -30, 520, 0, 440, 6, 0, 8, -400, 6, -486, -14, -548, -90, -580, -190];
const WINDOWS = Array.from({ length: 11 }, (_, i) => -168 + i * 62);
const PORTS = Array.from({ length: 8 }, (_, i) => -148 + i * 88);
const EYE = { rx: 57, ry: 61 };

const window_ = (x: number): number[] => {
  const [a, b, c, d] = [x - 24, x + 24, -308, -250];
  return [a, d, a, d, a, c + 18, a + 8, c + 4, x, c - 2, b - 8, c + 4, b, c + 18, b, d, b, d];
};

const back = (k: Kit): void => {
  // The inside of the decks: warm light, dark corners.
  k.flat(quad(-206, -322, 706, 90), mix(ORANGE, TOMATO, 0.5)).flat(quad(-196, -420, 672, 104), mix(TURQUOISE, SUNFLOWER, 0.12));
  k.tone(quad(-206, -322, 706, 90), TOMATO, 0.5).dusk(quad(-196, -420, 672, 104), (_x, y) => 0.5 * Math.max(0, (-370 - y) / 50));
  k.flat(quad(-190, -150, 740, 90), NIGHT);
};

const hull = (k: Kit): void => {
  k.p.fill(HULL, TURQUOISE, { slip: 0.8 });
  k.within(HULL, () => {
    k.tone(HULL, TURQUOISE, (x, y) => Math.max(0, (y + 170) / 130) * 0.5 + Math.max(0, (x - 440) / 150) * 0.4);
    // Under the water it is red, with a white line that somebody drew at sea.
    k.flat([-640, -46, -640, -46, -300, -38, 0, -44, 300, -36, 640, -44, 640, -44, 640, 40, 640, 40, -640, 40, -640, 40], TOMATO);
    k.line([-640, -46, -300, -38, 0, -44, 300, -36, 640, -44], 13, [1, 1], PAPER);
    k.tone([-640, -46, -640, -46, 640, -44, 640, -44, 640, 40, 640, 40, -640, 40, -640, 40], TOMATO, (_x, y) => 0.25 + 0.4 * Math.max(0, (y + 40) / 40));
    // Broad white band under the rail, and a yellow one.
    k.flat([-640, -330, -640, -330, 640, -330, 640, -330, 640, -196, 640, -196, 200, -186, -200, -196, -280, -224, -420, -230, -640, -268, -640, -268], PAPER);
    k.line([-640, -262, -420, -224, -280, -216, -200, -188, 200, -178, 640, -188], 9, [1, 1], SUNFLOWER);
    k.tone([-640, -330, -640, -330, 640, -330, 640, -330, 640, -196, 640, -196, 200, -186, -200, -196, -420, -230, -640, -268, -640, -268], PAPER, (_x, y) => 0.4 * Math.max(0, (y + 226) / 40));
    // Plates and rust.
    for (const x of [-250, 40, 330]) k.line([x, -170, x - 4, -110, x, -50], F, [0.4, 0.2]);
    for (const [x, y, l] of [[-214, -60, 30], [96, -66, 24], [520, -70, 34], [440, -120, 20]] as const) k.line([x, y, x + 3, y + l], 7, [0.8, 0.1], mix(TOMATO, WOOD, 0.5));
  });
  k.edge(HULL, W * 1.15);
  k.studs(-180, -204, 570, -210, 22, 3.4, SUNFLOWER, 2.4);
};

const ports = (k: Kit): void => {
  for (const x of PORTS) {
    k.piece(ell(x, -112, 31, 31), BRASS, D, 0.4).cut(ell(x, -112, 22, 22), F).shine([x - 26, -118, x - 20, -132], 3.4);
  }
  // The cheeks of the bow, where the wind has been at it.
  for (const [x, r] of [[-538, 30], [-262, 34]] as const) k.p.tone(ell(x, -112, r, r * 0.8), PINK, () => 0.75, { slip: 0 });
};

const decks = (k: Kit): void => {
  // Lower deck: white wall with a row of arches.
  const wall = [-214, -238, -214, -238, -212, -326, -212, -326, 520, -326, 520, -326, 544, -238, 544, -238, 200, -232];
  k.p.fill(wall, PAPER, { slip: 0.6 });
  k.tone(wall, SAND, (_x, y) => 0.5 * Math.max(0, (y + 268) / 32));
  k.edge(wall, W);
  for (const x of WINDOWS) k.cut(window_(x), D).line([x - 28, -246, x + 28, -246], D * 1.3, [1, 1]).line([x - 27, -247, x + 27, -247], F * 0.8, [1, 1], SUNFLOWER);
  // Upper deck: a rail, and the poles that carry its roof.
  k.piece(plate(-222, -336, 756, 14, 5), WOOD, D, 0.3);
  for (const x of [-20, 96, 246, 360, 474]) k.line([x, -330, x, -412], D * 1.9, [1, 1]).line([x, -330, x, -412], D * 0.8, [1, 1], PAPER);
  k.rail(-56, -334, 506, -334, 36, 11);
  // Life rings on the rail.
  for (const x of [38, 303, 420]) {
    k.piece(ell(x, -350, 19, 19, 0, 12), PAPER, D, 0.3);
    for (const a of [0.4, 1.97, 3.54, 5.1]) k.line([x + Math.cos(a) * 9, -350 + Math.sin(a) * 9, x + Math.cos(a) * 18, -350 + Math.sin(a) * 18], 8.5, [1, 1], TOMATO);
    k.p.line(ell(x, -350, 19, 19, 0, 12), D * 0.8, { closed: true }).line(ell(x, -350, 8.5, 8.5, 0, 10), F, { closed: true });
  }
};

const top = (k: Kit): void => {
  // Funnel.
  const fun = [132, -410, 132, -410, 120, -510, 120, -510, 176, -518, 232, -512, 232, -512, 238, -410, 238, -410];
  k.block(fun, TOMATO, { shade: 0.6 });
  k.within(fun, () => k.flat([110, -486, 110, -486, 250, -488, 250, -488, 250, -456, 250, -456, 110, -454, 110, -454], SUNFLOWER).line([110, -486, 250, -488], D, [1, 1]).line([110, -454, 250, -456], D, [1, 1]).flat(quad(110, -530, 140, 26), NIGHT));
  k.edge(fun, W);
  // An eye for the evil eye: a blue one is not among our inks.
  k.piece(ell(178, -471, 13, 13), PAPER, F, 0).dot(178, -471, 7.5, TURQUOISE).dot(178, -471, 3.4);
  // The roof of the upper deck: striped cloth.
  k.awning(-62, -432, 572, 34, 19, TOMATO, PAPER);
  // Wheelhouse.
  const house = [-206, -330, -206, -330, -220, -428, -220, -428, -58, -428, -58, -428, -50, -330, -50, -330];
  k.block(house, SAND, { shade: 0.45 });
  for (const [x, w] of [[-204, 40], [-156, 40], [-108, 42]] as const) k.cut(plate(x, -410, w, 40, 5), D);
  k.block(plate(-236, -446, 196, 20, 8), TOMATO, { shade: 0.3 });
  k.piece(plate(-190, -358, 116, 22, 4), DEEP, F, 0.2).text('ANNE ŞÜKRAN', -132, -341, 17, 108, SUNFLOWER);
  // Mast with lamp and horn.
  k.line([-120, -444, -118, -520], D * 1.6, [1, 0.8]).line([-146, -492, -92, -494], D, [1, 1]);
  k.piece(ell(-118, -522, 9, 10), SUNFLOWER, F, 0);
  k.piece([-170, -452, -160, -470, -160, -470, -136, -478, -136, -478, -136, -452, -136, -452, -160, -456, -160, -456], BRASS, F, 0.2);
};

const eyeAt = (x: number) => ({ x, y: -196, rx: EYE.rx, ry: EYE.ry, shape: 'round' as const });

export const ferry: GiantArt = {
  kind: 'ferry',
  box: [-650, -560, 650, 40],
  outline: [
    -596, -306, -596, -306, -420, -262, -213, -238, -213, -238, -212, -330, -212, -330, -219, -426, -219, -426, -236, -428, -236, -446, -236, -446, -40, -446, -40, -446, -40, -432, -40, -432, 131, -432, 131, -432, 120, -510, 120, -510, 176, -518, 232, -512, 232, -512, 238, -432, 238, -432,
    510, -432, 510, -432, 518, -406, 518, -406, 506, -396, 508, -336, 508, -336, 534, -334, 534, -322, 522, -322, 543, -239, 543, -239, 588, -244, 588, -244, 584, -120, 556, -30, 520, 0, 440, 6, 0, 8, -400, 6, -486, -14, -548, -90, -580, -190,
  ],
  theme: 'sailors',
  back: [back],
  front: [hull, ports, decks, top],
  rows: [
    { at: [-168, -272, 452, -272], n: 11, r: 26, run: 34 },
    { at: [-32, -366, 492, -366], n: 15, r: 25, run: 46 },
    { at: [-148, -108, 468, -108], n: 8, r: 25 },
    { at: [-184, -386, -90, -386], n: 3, r: 23 },
  ],
  eyes: [eyeAt(-468), eyeAt(-322)],
  eye: {
    glass: glass('round', EYE.rx, EYE.ry),
    lid: (k) => {
      // The storm cover: hull plate with rivets and a hinge.
      const s = opening('round', EYE.rx * 1.05, EYE.ry * 1.05);
      k.flat(s, MINT).tone(s, TURQUOISE, (x, y) => 0.25 + 0.35 * Math.max(0, x / 50) + 0.2 * (y / 60));
      for (let i = 0; i < 9; i++) k.dot(Math.cos(i * 0.7) * EYE.rx * 0.82, Math.sin(i * 0.7) * EYE.ry * 0.82, 4.4);
      k.line([-30, -8, 0, 6, 30, -8], D, [0.5, 0.5]).line([-20, 20, 20, 20], F, [0.5, 0.5]);
    },
    rim: rim('round', EYE.rx, EYE.ry, 14, BRASS, (k) => {
      for (let i = 0; i < 8; i++) k.dot(Math.cos(i * 0.785 + 0.4) * 64.5, Math.sin(i * 0.785 + 0.4) * 68.5, 4);
    }),
  },
  pupil: pupil(30, 'cap'),
  brow: (k) => {
    // A lifeboat on its davits.
    const boat = [-66, -16, -66, -16, -30, -9, 30, -9, 66, -16, 66, -16, 54, 12, 28, 20, -28, 20, -54, 12];
    k.block(boat, ORANGE, { w: W * 0.9, shade: 0.5 }).line([-60, -2, 0, 5, 60, -2], D, [1, 1], PAPER).line([-62, -8, 0, -2, 62, -8], F, [1, 1]);
    k.piece([-52, -14, -52, -14, -34, -30, 0, -36, 34, -30, 52, -14, 52, -14, 0, -7], PAPER, D, 0.3).line([-18, -32, -20, -10], F, [1, 1]).line([18, -32, 20, -10], F, [1, 1]);
  },
  browAt: -92,
  mouth: { x: -398, y: -66, w: 196, h: 92, draw: mouth(196, 92, { frame: PAPER, teeth: PAPER, kind: 'tyres', n: 7, tongue: PINK, w: 9 }) },
  hangs: [{ pic: 'anchor', x: -396, y: -178, long: 60 }],
  sign: {
    x: -60, y: -214, w: 178, h: 74, color: TOMATO, long: 90,
    draw: (k) => {
      k.line([-60, -40, 0, -74, 60, -40], F, [1, 1]);
      k.block(rrect(-89, -40, 178, 74, 10), PAPER, { w: W * 0.8, shade: 0.35 });
      k.p.line(rrect(-81, -33, 162, 60, 7), F, { closed: true, color: TOMATO });
      k.dot(0, -74, 6).dot(0, -74, 3, SUNFLOWER);
    },
  },
  more: {
    anchor: {
      box: [-44, -14, 44, 84],
      draw: (k) => {
        k.piece(ell(0, 0, 11, 11), PAPER, D, 0);
        const s = [-6, 8, -6, 8, 6, 8, 6, 8, 7, 48, 7, 48, 24, 42, 30, 26, 40, 40, 40, 40, 26, 64, 0, 74, -26, 64, -40, 40, -40, 40, -30, 26, -24, 42, -7, 48, -7, 48];
        k.block(s, SUNFLOWER, { w: D * 1.2, shade: 0.7 }).piece(plate(-19, 14, 38, 10, 4), SUNFLOWER, D, 0);
        k.p.line([-20, 52, -8, 60], 4, { color: PAPER });
      },
    },
    flags: { box: [-330, -20, 330, 90], draw: (k) => void k.bunting(-320, 0, 320, 10, 30, 17, [TOMATO, SUNFLOWER, PAPER, TURQUOISE, PINK], 24) },
  },
  under: (s) => {
    s.lay('flags', 190, -500, { sx: 0.98, nx: 14 });
    const hot = s.mood === 'stuck' || s.mood === 'squeezed';
    if (s.every('smoke', hot ? 0.13 : 0.42)) s.fly('puff', 176, -524, { vx: -26 + 40 * Math.sin(s.time * 7), vy: hot ? -260 : -120, size: 0.5, grow: 0.9, life: 1.2, spin: 0.6, g: -40 });
  },
};
