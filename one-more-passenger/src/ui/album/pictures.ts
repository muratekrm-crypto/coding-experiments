import type { StampId } from '../../core/data/stamps.ts';
import { arc, ell, poly, rrect } from '../../render/ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../render/palette.ts';
import { GOLD, MINT } from '../parts/pens.ts';
import { BUTTER, DEEP, NIGHT, ROSE, SKY, WOOD, type Desk } from './desk.ts';

/** `ground` is what lies behind; the silhouette is made of `draw` alone. Both in the window, with (0, 0) in its middle. */
export interface StampArt {
  ground: (d: Desk) => void;
  draw: (d: Desk) => void;
  /** The paper of its frame. Default: plain. */
  frame?: number;
}

const ROAD = mix(TURQUOISE, INK, 0.3);
const PINKISH = mix(PINK, TOMATO, 0.25);
const PALE = mix(PAPER, SUNFLOWER, 0.18);

/** One picture for each stamp. */
export const STAMP_ART: Readonly<Record<StampId, StampArt>> = {
  // ------------------------------------------------------------------------------------------------------------ The Stop
  hello: {
    ground: (d) => d.ground(SUNFLOWER, 'rays'),
    draw: (d) => d.s('f5_worried', 34, 22, 1.18, { rot: 0.16 }).glove('push', -14, 26, 0.62, 0.02).dashes(34, 22, 66, 82, -1.2, 1.1, 5),
  },
  bang: {
    ground: (d) => d.ground(TOMATO, 'rays', mix(TOMATO, SUNFLOWER, 0.35)),
    draw: (d) => d.s('fx:bang', 0, 6, 1.12).s('f1_scream', -52, -52, 0.62, { rot: -0.6 }).s('f4_scream', 50, -48, 0.66, { rot: 0.5 }).s('f8_scream', 54, 48, 0.58, { rot: 1.1 }).s('fx:seat', -54, 54, 0.62, { rot: -0.5 }).s('fx:melon', 2, 76, 0.4).s('fx:shoe', 0, -82, 0.5, { rot: 0.5 }).word('BANG!', 0, 18, 42, PAPER, -0.12),
  },
  bless: {
    ground: (d) => d.ground(MINT, 'dots', mix(TURQUOISE, PAPER, 0.3)),
    draw: (d) => d.s('f12_scream', -26, 24, 1.3, { rot: -0.14 }).s('fx:huff0_0', 52, 18, 0.7).s('fx:huff1_0', 50, 58, 0.62).s('fx:drop', 58, -14, 0.6, { rot: 2.7 }).s('fx:drop', 70, 40, 0.45, { rot: 3.3 }).word('HIC!', 12, -58, 48, SUNFLOWER, -0.14),
  },
  hair: {
    ground: (d) => d.ground(ROSE, 'stripes', mix(PINK, PAPER, 0.55)),
    draw: (d) => {
      const { p } = d;
      // The gauge: one hair before the end.
      p.solid(ell(0, 6, 76, 76, 0, 20), WOOD, 7, { shade: 0.5 }).solid(ell(0, 6, 63, 63, 0, 20), PAPER, 5, { shade: 0.2 });
      for (const [a0, a1, color] of [[2.5, 4.1, TURQUOISE], [4.1, 5.5, SUNFLOWER], [5.5, 6.85, TOMATO]] as const) p.line(arc(0, 6, 50, 50, a0, a1, 12), 14, { ends: [1, 1], uneven: 0, color });
      const a = 6.68;
      p.line([-Math.cos(a) * 14, 6 - Math.sin(a) * 14, Math.cos(a) * 53, 6 + Math.sin(a) * 53], 8, { ends: [1, 0.5] }).blot(ell(0, 6, 11), INK).blot(ell(0, 6, 5), SUNFLOWER);
      d.dashes(0, 6, 82, 98, 0.1, 0.75, 4).s('fx:drop', -66, -62, 0.6, { rot: 1.9 }).s('fx:drop', 44, -76, 0.5, { rot: 1.2 });
      d.s('f0_scream', -2, 60, 0.48);
    },
  },
  streak: {
    ground: (d) => d.ground(DEEP, 'dots', mix(TURQUOISE, INK, 0.2)),
    draw: (d) => {
      const card = (x: number, y: number, rot: number, face: () => void): void => void d.at(x, y, 1, rot, () => {
        d.p.solid(rrect(-34, -50, 68, 100, 8), PAPER, 5, { shade: 0.15 });
        face();
      });
      card(-34, 22, -0.24, () => void d.p.text('A', -20, -26, 26, TOMATO).text('A', 0, 20, 60, TOMATO));
      card(28, 26, 0.17, () => void d.s('f10_calm', 4, 10, 0.62).p.text('K', -20, -26, 26, INK));
      d.word('21', 0, -40, 66, SUNFLOWER, -0.06).s('fx:star', -62, -64, 0.6).s('fx:star', 64, -58, 0.7).s('fx:star', 0, 82, 0.55);
    },
  },
  nobody: {
    ground: (d) => { d.ground(BUTTER, 'rays', mix(SUNFLOWER, PAPER, 0.25), 60, -70); d.floor(56, ROAD); for (const x of [-70, 0, 70]) d.p.line([x - 16, 80, x + 16, 80], 6, { color: PAPER, ends: [1, 1] }); },
    draw: (d) => d.bus(14, 58, 1.12, { folk: false }).s('fx:dust0_0', -80, 44, 0.5).s('fx:dust1_1', -78, 14, 0.4).word('0', -12, 10, 44, PAPER).s('dusk:paper', -46, -62, 0.42, { rot: -0.4 }).dashes(20, 10, 92, 104, 3.0, 3.5, 3),
  },
  cat: {
    ground: (d) => d.ground(PINKISH, 'rays', mix(PINK, PAPER, 0.3)),
    draw: (d) => {
      d.s('sea:f5_calm', 0, 26, 1.5).s('cap_white', 0, -44, 1.15, { rot: -0.08 }).s('fx:glinty', -66, -30, 0.5).s('fx:glinty', 70, -62, 0.6).s('fx:glinty', 68, 66, 0.4);
    },
  },
  pigeons: {
    ground: (d) => { d.ground(SUNFLOWER, 'dots', GOLD); d.floor(62, mix(PAPER, INK, 0.12)); },
    draw: (d) => d.s('heap4', 34, 84, 0.86).s('thief', -20, 70, 1.12).s('coin', 42, -30, 1.0).s('thief_fly', 28, -66, 0.6, { flip: true }).s('dusk:feather', -62, -58, 1.5, { rot: 0.7 }),
  },
  'wrong-bus': {
    ground: (d) => { d.ground(SKY, 'dots', mix(TURQUOISE, PAPER, 0.35)); d.floor(66, mix(PAPER, TOMATO, 0.3)); },
    draw: (d) => d.bus(66, 66, 1.05, { mood: 'worried' }).s('exam:f3_calm', -40, 40, 0.78).s('fx:suitcase', -68, 74, 0.4).s('my_stop', -4, -52, 0.86),
  },
  'not-you': {
    ground: (d) => { d.ground(MINT, 'stripes', mix(TURQUOISE, PAPER, 0.45)); d.floor(70, mix(PAPER, INK, 0.12)); },
    draw: (d) => d.s('f1_calm', -60, 58, 0.62).s('f4_worried', 2, 60, 0.62).s('f9_calm', 62, 58, 0.62).s('f7_scream', 6, -34, 0.8, { rot: 0.2 }).glove('grab', -14, -74, 0.42, 0.95).dashes(6, -34, 48, 60, 0.6, 2.4, 5, 4),
  },
  window: {
    ground: (d) => d.ground(TOMATO, 'stripes', mix(TOMATO, INK, 0.12)),
    draw: (d) => d.s('bus:window', 0, -4, 1.22).s('f13_calm', -10, 14, 0.98, { rot: -0.2 }).s('fx:shoe', 58, 60, 0.62, { rot: -0.5 }).s('fx:heel', -58, 66, 0.55, { rot: 0.4 }).s('fx:strawhat', 48, -72, 0.6, { rot: 0.4 }),
  },
  hundred: {
    ground: (d) => d.ground(SUNFLOWER, 'rays'),
    draw: (d) => {
      for (let j = 0; j < 4; j++) d.row(12 + j * 25, -84 + (j % 2) * 12, 84 - ((j + 1) % 2) * 12, 7, 0.42, j % 2 ? 'worried' : 'calm', j * 3);
      d.word('100', 0, -26, 78, TOMATO, -0.05);
    },
  },

  // ----------------------------------------------------------------------------------------------------------- The Belly
  pfft: {
    ground: (d) => d.ground(ROSE, 'dots', PINK),
    draw: (d) => {
      const skin = [-20, -46, 28, -58, 78, -40, 96, 10, 80, 64, 24, 78, -22, 62, -28, 34, -4, 22, 2, 12, -6, 2, -30, -8];
      d.p.solid(skin, DEEP, 7, { shade: 0 });
      d.within(skin, () => { for (let j = 0; j < 5; j++) d.row(-34 + j * 25, -14 + (j % 2) * 12, 92, 5, 0.33, 'worried', j * 4); });
      d.p.line(skin, 6, { closed: true });
      d.glove('push', -2, 12, 0.5).s('fx:huff0_0', 18, -78, 0.66, { rot: -1.0 }).s('fx:huff1_0', 56, -78, 0.5, { rot: -0.7 }).word('PFFT', -34, -62, 34, SUNFLOWER, -0.16);
    },
  },
  tuba: {
    ground: (d) => { d.ground(TURQUOISE, 'rays', mix(TURQUOISE, PAPER, 0.28), -40, 0); },
    draw: (d) => d.s('part:foghorn', 14, -84, 1.35, { flip: true, cut: 22 }).s('fx:note0', -70, -52, 0.8, { rot: -0.2 }).s('fx:note1', -28, -66, 0.62, { rot: 0.1 }).s('fx:note0', -76, 66, 0.55, { rot: 0.2 }).s('f0_scream', 58, 66, 0.55).s('f4_scream', 14, 78, 0.45),
  },
  pocket: {
    ground: (d) => { d.ground(mix(TURQUOISE, INK, 0.18), 'dots', DEEP); for (const [x, y, w, h] of [[-98, -108, 196, 26], [-98, -108, 24, 216]] as const) d.p.solid(rrect(x, y, w, h, 6), WOOD, 5, { shade: 0.3 }); },
    draw: (d) => {
      for (const [x0, y0, x1, y1] of [[-34, 74, 14, -66], [14, -66, 62, 24]] as const) for (let i = 0; i < 6; i++) d.p.blot(ell(x0 + ((x1 - x0) * (i + 0.3)) / 6, y0 + ((y1 - y0) * (i + 0.3)) / 6, 4.6), PAPER);
      d.p.blot(ell(64, 70, 30, 27), INK).line(ell(64, 70, 31, 28), 7, { closed: true, color: GOLD, press: 0 });
      d.bubble(58, 34, 25).s('f4_worried', -50, 32, 0.62).dashes(14, -66, 14, 26, 0.6, 2.4, 4, 4, PAPER);
    },
  },
  cork: {
    ground: (d) => { d.ground(SKY, 'rays', mix(PAPER, TURQUOISE, 0.2), 0, 90); d.p.blot(poly(-98, 74, 98, 74, 98, 110, -98, 110), TURQUOISE); d.p.line([-98, 74, -60, 70, -20, 75, 20, 70, 60, 75, 98, 71], 5, { ends: [1, 1] }); },
    draw: (d) => {
      d.s('part:cork', 14, -96, 1.15, { rot: 0.34, cut: 14 });
      for (const [x, y, r] of [[-22, 44, 10], [8, 58, 7], [-44, 60, 6], [-6, 26, 6], [-36, 20, 8]] as const) d.bubble(x, y, r, BUTTER);
      d.dashes(-14, 20, 20, 46, 1.5, 2.6, 4).s('sea:bird', 58, 84, 0.72, { flip: true });
    },
  },
  sting: {
    ground: (d) => d.ground(SUNFLOWER, 'stripes', mix(SUNFLOWER, TOMATO, 0.18)),
    draw: (d) => {
      d.s('ouch', 44, -48, 0.72, { rot: 0.1 }).s('wasp', -14, 2, 1.22, { rot: -0.1 }).s('wing', -8, -34, 0.8, { rot: -0.3 }).s('wing', 6, -32, 0.8, { rot: 0.3 });
      for (let i = 0; i < 3; i++) d.p.line([-30 + i * 24, 60, -34 + i * 24, 92], 10, { ends: [1, 0.7], color: INK }).line([-30 + i * 24, 61, -34 + i * 24, 90], 4.5, { ends: [1, 0.7], color: TOMATO });
    },
  },
  bridge: {
    ground: (d) => { d.ground(SKY, 'dots', mix(TURQUOISE, PAPER, 0.4)); d.floor(80, ROAD); },
    draw: (d) => d.bus(4, 80, 1.15, { mood: 'scream' }).s('deck', 0, -8, 0.62).s('height', 0, -56, 0.56).s('f4_scream', -72, 20, 0.42, { rot: -1.3 }).dashes(-16, 6, 0, 12, 0.4, 2.7, 4, 4),
  },
  relief: {
    ground: (d) => d.ground(BUTTER, 'rays', SUNFLOWER),
    draw: (d) => d.s('part:crew', -48, -76, 0.95, { cut: 10 }).s('part:crew', 50, -76, 0.95, { cut: 10, flip: true }).s('part:crew', 0, -74, 1.24, { cut: 10 }).s('part:tea', 6, 24, 0.62, { cut: 10 }),
  },
  pin: {
    ground: (d) => d.ground(MINT, 'checks', mix(PAPER, TURQUOISE, 0.2)),
    draw: (d) => {
      const { p } = d;
      p.solid([-100, -60, -100, -60, -20, -66, -8, -40, -22, -14, -6, 10, -20, 34, -10, 64, -100, 70, -100, 70], TOMATO, 6, { shade: 0.4 });
      p.solid([100, -70, 100, -70, 24, -64, 14, -36, 26, -12, 12, 14, 24, 38, 16, 66, 100, 74, 100, 74], TOMATO, 6, { shade: 0.4 });
      d.s('bus:patch0', -64, 38, 0.6, { rot: 0.1 }).s('bus:patch1', 66, -36, 0.6, { rot: -0.1 }).s('part:safety-pin', -66, -22, 1.24, { rot: -1.2, cut: 14 });
    },
  },
  set: {
    ground: (d) => d.ground(DEEP, 'stripes', mix(TURQUOISE, INK, 0.3)),
    draw: (d) => {
      const photo = poly(-78, -78, 74, -84, 80, 44, -74, 50);
      d.p.solid(photo, PAPER, 6, { shade: 0.1 }).solid(poly(-66, -66, 64, -72, 69, 24, -63, 30), SKY, 4, { shade: 0, slip: 0 });
      d.within(poly(-66, -66, 64, -72, 69, 24, -63, 30), () => void d.row(-26, -48, 50, 4, 0.46, 'calm', 0).s('fan:f2_calm', -44, 10, 0.46).s('exam:f11_calm', -14, 12, 0.46).s('bath:f2_calm', 16, 10, 0.46).s('shift:f1_calm', 46, 8, 0.46));
      d.s('sea:f5_worried', 46, 58, 0.62, { rot: 0.12 }).s('drum', -48, 62, 0.5).s('zurna', -76, 82, 0.6, { rot: -0.3 }).s('fx:glint', 58, -68, 0.7);
    },
  },
  teams: {
    ground: (d) => { d.ground(mix(TURQUOISE, SUNFLOWER, 0.25), 'stripes', mix(TURQUOISE, SUNFLOWER, 0.4)); d.p.line([0, -110, 0, 110], 6, { color: PAPER, ends: [1, 1] }).line(ell(0, 6, 50, 50, 0, 16), 6, { closed: true, press: 0, color: PAPER }); },
    draw: (d) => {
      d.row(-44, -72, -30, 2, 0.5, 'scream', 2, 'fan:').row(-46, 30, 72, 2, 0.5, 'scream', 4, 'fan:').s('fan:f10_calm', -48, 14, 0.72).s('fan:f6_calm', 48, 14, 0.72, { flip: true });
      const { p } = d;
      p.solid(ell(0, 62, 27, 27, 0, 14), PAPER, 5.5, { shade: 0.4 }).blot([0, 52, 9, 59, 6, 70, -6, 70, -9, 59], INK);
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * Math.PI * 2) / 5; p.line([Math.cos(a) * 11, 62 + Math.sin(a) * 11, Math.cos(a) * 25, 62 + Math.sin(a) * 25], 3.6, { ends: [1, 1] }); }
    },
  },
  air: {
    ground: (d) => d.ground(PINKISH, 'rays', mix(PINK, PAPER, 0.4)),
    draw: (d) => d.s('fx:bang2', 0, 2, 1.12).s('fx:paper0_1', -44, -58, 0.62).s('fx:paper1_1', 58, -52, 0.6).s('fx:paper2_1', 54, 60, 0.62).s('fx:paper0_2', -58, 58, 0.62).s('bus:spring', -4, 84, 0.42, { rot: 0.5 }).word('poof', 0, 16, 40, SKY, -0.06),
  },
  'two-thousand': {
    ground: (d) => d.ground(SUNFLOWER, 'dots', GOLD),
    draw: (d) => {
      const { p } = d;
      const belly = ell(0, 6, 82, 74, 0, 18);
      p.blot(belly, DEEP);
      d.within(belly, () => { for (let j = 0; j < 8; j++) d.row(-60 + j * 19, -76 + (j % 2) * 9, 76, 9, 0.25, j % 3 ? 'calm' : 'worried', j * 3); });
      p.line(belly, 13, { closed: true, press: 0 }).line(belly, 6, { closed: true, press: 0, color: TOMATO });
      const tape = [-88, 14, -40, 30, 10, 34, 56, 27, 88, 12];
      p.line(tape, 25, { ends: [1, 1], uneven: 0 }).line(tape, 17, { ends: [1, 1], uneven: 0, color: SUNFLOWER });
      for (let i = 0; i < 13; i++) p.line([-78 + i * 13, 22 + 12 * Math.sin((i / 12) * Math.PI), -79 + i * 13, 22 + 12 * Math.sin((i / 12) * Math.PI) + (i % 3 ? 5 : 9)], 2.6, { ends: [1, 1] });
      d.word('2,000', 0, -34, 46, PAPER, -0.05).s('part:corset', 0, 34, 0.42, { cut: 12 });
    },
  },

  // -------------------------------------------------------------------------------------------------------------- Inside
  dive: {
    ground: (d) => d.ground(mix(PINK, TOMATO, 0.5), 'dots', TOMATO),
    draw: (d) => {
      d.s('bus:window', -4, -14, 1.24);
      d.bus(-8, 26, 0.72, { fat: 0 });
      d.s('part:snorkels', 38, 4, 0.92, { cut: 34, rot: 0.1 }).dashes(-6, -14, 92, 104, 3.4, 4.4, 5, 5, PAPER);
    },
  },
  third: {
    ground: (d) => d.ground(NIGHT, 'rays', mix(INK, TURQUOISE, 0.4), 0, 0),
    draw: (d) => {
      const { p } = d;
      for (const [k, color, rot] of [[1, TOMATO, 0.05], [0.72, TURQUOISE, -0.09], [0.5, SUNFLOWER, 0.12]] as const) d.at(0, 0, k, rot, () => {
        p.line(rrect(-78, -74, 156, 148, 34), 24 / Math.sqrt(k), { closed: true, press: 0 }).line(rrect(-78, -74, 156, 148, 34), 13 / Math.sqrt(k), { closed: true, press: 0, color });
        for (const s of [-1, 1]) d.s('bus:handle', s * 40, -74, 0.5);
      });
      d.bus(-3, 22, 0.4, { mood: 'worried' }).s('f5_calm', -62, 78, 0.4).s('f4_calm', 60, 80, 0.4);
    },
  },
  domino: {
    ground: (d) => { d.ground(BUTTER, 'stripes', PALE); d.floor(72, WOOD); },
    draw: (d) => {
      const tile = (x: number, rot: number, a: number, b: number): void => void d.at(x, 72, 1, rot, () => {
        d.p.solid(rrect(-19, -76, 38, 76, 6), PAPER, 5, { shade: 0.3 }).line([-17, -38, 17, -38], 3, { ends: [1, 1] });
        for (const [n, y] of [[a, -57], [b, -19]] as const) for (let i = 0; i < n; i++) d.p.blot(ell(n === 1 ? 0 : i % 2 ? 8 : -8, y + (n === 1 ? 0 : n === 2 ? (i ? 8 : -8) : i < 2 ? -8 : 8), 4.6));
      });
      d.s('fx:bang', 44, -34, 0.76).s('f5_scream', 40, -34, 0.5, { rot: 0.3 });
      tile(66, 0.02, 4, 4);
      tile(30, 0.2, 2, 4);
      tile(-6, 0.5, 1, 2);
      tile(-52, 1.02, 1, 1);
      d.s('bus:spark', -66, 18, 0.9).s('fx:paper0_1', -70, -14, 0.4);
    },
  },
  popcorn: {
    ground: (d) => d.ground(TURQUOISE, 'rays', mix(TURQUOISE, PAPER, 0.3)),
    draw: (d) => {
      for (const [n, x, y, k, r] of [['fx:paper0_0', -32, -26, 0.6, 0], ['fx:paper2_0', 30, -30, 0.6, 1], ['fx:dust0_0', 0, -46, 0.62, 2], ['fx:paper1_0', -62, -66, 0.45, 0.4], ['fx:paper0_0', 60, -74, 0.42, 1.2], ['fx:dust1_0', -4, -86, 0.42, 0]] as const) d.s(n, x, y, k, { rot: r });
      d.s('f8_scream', -30, -34, 0.36).s('f1_scream', 28, -40, 0.38).s('f4_scream', 60, -76, 0.24);
      const cup = poly(-56, -12, 56, -12, 42, 92, -42, 92);
      d.p.solid(cup, PAPER, 6, { shade: 0 });
      d.within(cup, () => { for (let i = -2; i < 3; i++) d.p.blot(poly(i * 24 - 7, -12, i * 24 + 7, -12, i * 18 + 5, 92, i * 18 - 5, 92), TOMATO); d.p.tone(cup, mix(PINK, INK, 0.3), (x) => 0.5 * Math.max(0, x / 56), { slip: 0 }); });
      d.p.line(cup, 6, { closed: true });
      d.word('POP', 0, 54, 44, SUNFLOWER, -0.08);
    },
  },
  shelf: {
    ground: (d) => { d.ground(ROSE, 'checks', mix(PINK, PAPER, 0.5)); },
    draw: (d) => {
      for (const y of [-14, 78]) d.p.solid(rrect(-88, y, 176, 14, 4), WOOD, 5, { shade: 0.4 });
      d.s('parcel0', -56, -14, 0.52).s('parcel1', 2, -14, 0.6).s('parcel2', 60, -14, 0.5).s('parcel3', -44, 78, 0.68).s('part:parcel', 34, -22, 0.82, { cut: 22 });
      d.s('fx:note1', 24, -76, 0.5, { rot: -0.15 }).s('fx:note0', 60, -74, 0.5, { rot: 0.2 });
    },
  },
  tube: {
    ground: (d) => { d.ground(SKY, 'flat'); d.p.blot(poly(-98, -4, 98, -4, 98, 110, -98, 110), PINKISH); d.p.line([-100, -4, 0, -2, 100, -4], 7, { ends: [1, 1] }); },
    draw: (d) => {
      const { p } = d;
      const pipe = [-28, 58, 24, 60, 52, 40, 54, 0, 50, -30, 30, -48];
      p.line(pipe, 28, { ends: [1, 1], uneven: 0.05 }).line(pipe, 17, { ends: [1, 1], uneven: 0.05, color: GOLD });
      p.solid([-22, 44, -22, 44, -46, 30, -46, 30, -46, 88, -46, 88, -22, 72, -22, 72], SUNFLOWER, 5.5, { shade: 0.5 }).solid([36, -36, 36, -36, 28, -76, 28, -76, -10, -44, -10, -44, 24, -30, 24, -30], SUNFLOWER, 5.5, { shade: 0.5 });
      d.s('f0_scream', -72, 58, 0.8).word('GO!', -38, -48, 50, TOMATO, -0.14).dashes(10, -58, 20, 36, 3.2, 4.6, 0);
    },
  },
  lost: {
    ground: (d) => d.ground(BUTTER, 'dots', SUNFLOWER),
    draw: (d) => {
      d.board(0, 66, 172, 56, WOOD).s('part:second-hand', -52, -68, 0.94, { cut: 26, rot: -0.12 }).s('part:second-hand', 6, -74, 0.94, { cut: 26, rot: 0.1, flip: true }).s('furled0', 56, 50, 1.0, { rot: 0.16 });
      d.p.solid(poly(-70, 46, 70, 46, 70, 86, -70, 86), PAPER, 4.5, { shade: 0.1 });
      d.p.text('LOST', 0, 77, 32, TOMATO);
      d.s('fx:shoe', -34, 28, 0.6, { rot: -0.1 });
    },
  },
  wakes: {
    ground: (d) => { d.ground(mix(TOMATO, INK, 0.25), 'stripes', mix(TOMATO, INK, 0.34)); d.floor(78, WOOD); },
    draw: (d) => {
      d.s('part:wide-door', 6, -98, 1.44, { cut: 14 });
      d.s('cat_sit', 14, 82, 1.2).s('cat_head', 24, -20, 1.2).s('cat_shut', 24, -22, 1.2).s('f7_scream', -34, 42, 0.62, { rot: 0.2 }).glove('push', -60, 46, 0.36).s('fx:zed', 66, -62, 0.6, { rot: 0.15 }).s('fx:zed', 78, -88, 0.36, { rot: 0.3 });
    },
  },
  match: {
    ground: (d) => { d.ground(mix(INK, PINK, 0.08), 'flat'); d.p.blot(ell(-8, -34, 74, 72), mix(INK, TOMATO, 0.32)).blot(ell(-8, -36, 50, 48), mix(TOMATO, SUNFLOWER, 0.35)); },
    draw: (d) => {
      const { p } = d;
      p.line([-2, 84, -10, -2], 15, { ends: [1, 1], uneven: 0.05 }).line([-2, 84, -10, -2], 7, { ends: [1, 1], uneven: 0.05, color: BUTTER }).blot(ell(-10, -6, 9, 12), TOMATO);
      p.solid([-10, -86, 8, -56, 18, -34, 10, -8, -10, 0, -30, -8, -38, -34, -22, -52, -20, -66], SUNFLOWER, 5.5, { shade: 0.4 }).blot([-10, -46, 0, -26, -4, -8, -16, -8, -22, -24], PAPER);
      for (const [x, y, r] of [[-68, 40, 10], [56, 26, 11], [64, 76, 9], [-52, 80, 8], [66, -70, 8]] as const) for (const e of [-1, 1]) {
        p.blot(ell(x + e * r * 1.05, y, r, r * 1.15), PAPER).blot(ell(x + e * r * 1.05 + (x > 0 ? -3 : 3), y - 2, r * 0.45));
      }
      d.glove('grab', 2, 92, 0.42, -0.5);
    },
  },
  tight: {
    ground: (d) => d.ground(mix(TURQUOISE, PAPER, 0.3), 'rays', MINT),
    draw: (d) => d.s('parcel1', 0, 62, 1.18, { squash: 0.92 }).glove('push', -52, 14, 0.46).glove('push', 52, 14, 0.46, 0, true).s('fx:huff0_0', 20, -76, 0.7, { rot: -1.1 }).dashes(0, 10, 78, 92, 1.1, 2.05, 5).word('ssss', -34, -66, 30, PAPER, -0.12),
  },
  yoyo: {
    ground: (d) => d.ground(SUNFLOWER, 'stripes', mix(SUNFLOWER, PAPER, 0.3)),
    draw: (d) => {
      d.p.line([18, -56, 14, 0, 16, 40], 5, { ends: [1, 1] });
      d.glove('point', 18, -56, 0.44, 0.3).s('bus:wheel', 16, 44, 0.86).dashes(16, 44, 60, 74, -0.9, 0.9, 5).s('f13_worried', -58, 52, 0.62);
      for (const s of [0, 1]) d.p.line(arc(-46, 6, 15 + s * 9, 20 + s * 8, 2.2, 3.9), 4);
    },
  },
  fifty: {
    ground: (d) => d.ground(SKY, 'rays', mix(PAPER, SUNFLOWER, 0.3), 0, 40),
    draw: (d) => {
      d.s('dusk:h1', -52, 40, 0.26, { rot: -0.1 }).s('dusk:h3', 50, 40, 0.27, { rot: 0.1 }).s('dusk:h0', -14, 36, 0.32, { rot: -0.03 }).s('dusk:lamppost', 26, 40, 0.2);
      d.s('parcel2', 0, 92, 1.02).word('50,000', 0, -66, 40, TOMATO, -0.05);
    },
  },

  // ------------------------------------------------------------------------------------------------------------ The City
  sway: {
    ground: (d) => d.ground(SKY, 'rays', mix(PAPER, SUNFLOWER, 0.35), -50, -80),
    draw: (d) => {
      d.s('giant:ferry', 0, 46, 0.86, { rot: -0.24 });
      const { p } = d;
      for (const [y, color, o] of [[50, mix(TURQUOISE, PAPER, 0.2), 0], [72, TURQUOISE, 22]] as const) p.solid([-110, 118, -110, 118, -110, y, -80 + o, y - 14, -50 + o, y + 6, -18 + o, y - 14, 12 + o, y + 6, 42 + o, y - 14, 70 + o, y + 6, 110, y - 10, 110, 118, 110, 118], color, 5.5, { shade: 0.3 });
      for (const s of [-1, 1]) p.line(arc(0, 0, 86, 92, s < 0 ? 3.7 : 5.2, s < 0 ? 4.2 : 5.7), 5);
    },
  },
  rug: {
    ground: (d) => { d.ground(PINKISH, 'dots', TOMATO); },
    draw: (d) => {
      const { p } = d;
      d.s('giant:market', 10, -18, 0.62);
      const top = [-92, 66, -60, 44, -24, 64, 14, 82, 50, 60, 94, 40];
      const rug = [...top.slice(0, 2), ...top.slice(0, 2), ...top.slice(2, 10), 94, 40, 94, 40, 96, 66, 96, 66, 54, 86, 14, 106, -26, 90, -60, 70, -90, 90, -90, 90];
      p.solid(rug, TOMATO, 6, { shade: 0.3 });
      d.within(rug, () => { for (let i = 0; i < 8; i++) p.solid(poly(-76 + i * 24, 40, -64 + i * 24, 74, -76 + i * 24, 108, -88 + i * 24, 74), i % 2 ? SUNFLOWER : TURQUOISE, 3, { shade: 0, slip: 0 }); });
      p.line(rug, 6, { closed: true });
      for (const y of [68, 76, 84]) p.line([-92, y, -102, y + 3], 4);
      d.s('f1_scream', -18, 14, 0.7, { rot: 2.6 }).s('fx:shoe', 34, -14, 0.5, { rot: -1 }).s('fx:shoe', -62, -12, 0.46, { rot: 2.2 }).dashes(-18, 14, 44, 56, 0.5, 1.9, 4);
    },
  },
  presto: {
    ground: (d) => d.ground(mix(PINK, PAPER, 0.2), 'rays', ROSE),
    draw: (d) => {
      for (const [x, y, r] of [[-54, -8, -0.7], [-30, -34, -0.3], [32, -34, 0.3], [56, -8, 0.7]] as const) {
        const [fx, fy] = [x * 1.16, y - 26];
        d.s('stick', x * 0.9, y - 8, 1.05, { rot: r + Math.PI });
        d.p.line([x * 1.9, -118, fx, fy], 25, { ends: [1, 1], uneven: 0.05 }).line([x * 1.9, -118, fx, fy], 14, { ends: [1, 1], uneven: 0.05, color: x < 0 ? DEEP : TOMATO }).solid(ell(fx, fy, 14, 12, r), PAPER, 5, { shade: 0.2, slip: 0.2 });
      }
      d.s('drum', 0, 48, 0.98, { rot: Math.PI / 2, squash: 0.92 }).s('fx:note0', -74, 60, 0.6, { rot: -0.3 }).s('fx:note1', 72, 56, 0.55, { rot: 0.2 }).dashes(0, 30, 62, 78, -2.3, -0.85, 0).word('\u00d74', 0, 92, 30, SUNFLOWER);
    },
  },
  quiet: {
    ground: (d) => { d.ground(NIGHT, 'stars', SUNFLOWER); d.p.blot(ell(-58, -62, 21), SUNFLOWER).blot(ell(-49, -68, 19), NIGHT); d.floor(76, mix(INK, TURQUOISE, 0.45)); },
    draw: (d) => d.s('giant:campus', 8, 42, 0.86).s('fx:zed', 8, -52, 0.62, { rot: 0.1 }).s('fx:zed', 42, -74, 0.44, { rot: 0.25 }).glove('point', -34, 14, 0.5, -1.32).word('shh', 48, 90, 40, PAPER, -0.05),
  },
  soap: {
    ground: (d) => d.ground(MINT, 'checks', mix(PAPER, TURQUOISE, 0.18)),
    draw: (d) => {
      d.at(26, -42, 1, -0.4, () => { d.p.solid(rrect(-44, -25, 88, 50, 20), PINK, 6, { shade: 0.5 }).line(rrect(-32, -15, 64, 30, 12), 3, { closed: true, press: 0, color: mix(PINK, TOMATO, 0.5) }); d.p.text('5\u00d7', 0, 11, 28, TOMATO); });
      d.glove('open', -10, 16, 0.6, 0.05).s('bath:f3_scream', 50, 56, 0.76, { rot: 0.25 });
      for (const [x, y, r] of [[-66, -62, 12], [-40, -82, 7], [74, -84, 9], [-14, 78, 11], [80, 4, 7], [-74, -30, 6]] as const) d.bubble(x, y, r);
      d.dashes(26, -42, 60, 74, 2.2, 3.1, 4).s('fx:splat', 0, 90, 0.8);
    },
  },
  crest: {
    ground: (d) => d.ground(TURQUOISE, 'rays', mix(TURQUOISE, PAPER, 0.26), 0, 80),
    draw: (d) => {
      d.s('giant:stadium', 0, 4, 0.82);
      for (let j = 0; j < 2; j++) for (let i = 0; i < 8; i++) {
        const x = -86 + i * 24 + j * 10;
        const up = 34 * Math.exp(-(((x - 12) / 34) ** 2));
        if (up > 14) for (const s of [-1, 1]) d.p.line([x + s * 9, 42 + j * 28 - up, x + s * 15, 22 + j * 28 - up], 9, { ends: [1, 1] }).line([x + s * 9, 42 + j * 28 - up, x + s * 15, 23 + j * 28 - up], 4, { ends: [1, 1], color: mix(SUNFLOWER, PAPER, 0.5) });
        d.s(`fan:f${(i * 3 + j * 5) % 14}_${up > 14 ? 'scream' : 'calm'}`, x, 54 + j * 28 - up, 0.38);
      }
      d.word('4', 68, -58, 54, SUNFLOWER, 0.1);
    },
  },
  shift: {
    ground: (d) => { d.ground(mix(SUNFLOWER, TOMATO, 0.45), 'rays', mix(SUNFLOWER, TOMATO, 0.3)); d.floor(84, ROAD); },
    draw: (d) => { d.s('giant:factory', 0, 18, 0.8).clock(0, -46, 38, 6).row(64, -72, 72, 5, 0.5, 'calm', 1, 'shift:').dashes(0, -46, 46, 58, 3.6, 5.8, 7); },
  },
  approved: {
    ground: (d) => d.ground(BUTTER, 'stripes', PALE),
    draw: (d) => {
      const { p } = d;
      d.s('desk:f2_worried', -8, 38, 1.55);
      for (let i = 0; i < 9; i++) d.at(-40 + (i % 5) * 16 + (i > 4 ? 8 : 0), i > 4 ? 8 : -10, 1, -0.4 + ((i * 7) % 5) * 0.2, () => void p.line(ell(0, 0, 8, 6.5), 3, { closed: true, press: 0, color: TOMATO }).line([-4, 0, 4, 0], 2.4, { color: TOMATO }));
      d.at(40, -46, 1, 0.42, () => { p.solid([-9, -4, -9, -4, -6, -28, -15, -44, 0, -56, 15, -44, 6, -28, 9, -4, 9, -4], WOOD, 5.5, { shade: 0.5 }).solid(rrect(-29, -8, 58, 18, 5), INK, 4, { shade: 0 }).solid(rrect(-26, 10, 52, 9, 3), TOMATO, 4, { shade: 0 }); });
      d.dashes(18, -10, 34, 48, 3.6, 4.6, 4).word('9\u00d7', -62, -62, 34, TOMATO, -0.1);
    },
  },
  lag: {
    ground: (d) => { d.ground(SKY, 'flat'); d.p.blot(poly(6, -110, 100, -110, 100, 110, -30, 110), NIGHT); d.p.blot(ell(-60, -62, 19), SUNFLOWER); d.p.blot(ell(66, -66, 16), PAPER).blot(ell(73, -71, 14), NIGHT); d.dashes(-60, -62, 25, 34, 0, 5.5, 8, 4, SUNFLOWER); },
    draw: (d) => d.s('giant:airliner', 0, 20, 0.88, { rot: -0.08 }).s('cloud', -52, 40, 0.2).s('cloud', 60, 34, 0.18).clock(-44, 66, 26, 3, 20).clock(44, 66, 26, 9, 45).s('fx:zed', 34, -34, 0.4, { rot: 0.2 }),
  },
  boing: {
    ground: (d) => d.ground(TURQUOISE, 'stripes', mix(TURQUOISE, INK, 0.12)),
    draw: (d) => d.s('bus:spring', 6, 38, 1.3, { squash: 1.05 }).s('giant:tower', 2, 36, 0.6, { rot: 0.14 }).word('BOING!', -4, 84, 42, SUNFLOWER, -0.1).dashes(6, -40, 62, 78, -0.5, 0.5, 4).dashes(6, -40, 58, 74, 2.7, 3.6, 4),
  },
  oops: {
    ground: (d) => { d.ground(TOMATO, 'rays', mix(TOMATO, SUNFLOWER, 0.3)); d.floor(74, ROAD); },
    draw: (d) => {
      d.s('fx:bang', 4, -10, 0.98).s('giant:stadium', -4, 34, 0.7, { rot: 0.3 });
      for (const [i, x, y, r] of [[1, -66, -58, -0.7], [4, -24, -80, -0.2], [8, 34, -76, 0.4], [10, 72, -42, 0.9], [0, -76, 4, -1.4], [6, 78, 14, 1.4], [3, -44, 72, 2], [13, 6, 82, 0], [9, 54, 70, 0.8]] as const) d.s(`fan:f${i}_scream`, x, y, 0.4, { rot: r });
      d.s('fx:note1', -60, 40, 0.42).s('fx:note0', 32, 48, 0.42);
    },
  },
  pilot: {
    ground: (d) => {
      d.ground(mix(TURQUOISE, SUNFLOWER, 0.35), 'dots', mix(TURQUOISE, SUNFLOWER, 0.15));
      const road = [-60, 120, -20, 66, 50, 40, 40, 6, -30, -10, -44, -44, 10, -66, 50, -110];
      d.p.line(road, 48, { ends: [1, 1], uneven: 0.05 }).line(road, 38, { ends: [1, 1], uneven: 0.05, color: mix(PAPER, INK, 0.2) }).line(road, 4, { ends: [1, 1], color: PAPER });
    },
    draw: (d) => {
      d.bus(-10, 62, 0.86, { mood: 'asleep', rot: -0.12 }).s('fx:note0', 62, 6, 0.6, { rot: 0.2 }).s('fx:note0', 82, -22, 0.42, { rot: 0.1 });
      d.s('bus:steering', -44, -54, 0.62, { rot: 0.3 }).dashes(-44, -54, 38, 50, 3.6, 5.6, 5).word('?', 44, -52, 56, SUNFLOWER, 0.12);
    },
  },

  // ----------------------------------------------------------------------------------------------------------- Last Stop
  'all-but-one': {
    ground: (d) => { d.ground(mix(TOMATO, SUNFLOWER, 0.5), 'rays', mix(SUNFLOWER, TOMATO, 0.3), 0, 70); d.floor(66, mix(PINK, INK, 0.3)); },
    draw: (d) => { d.board(0, -46, 172, 60, DEEP).p.text('999,999', 0, -33, 36, SUNFLOWER); d.p.tone(ell(6, 80, 40, 7), INK, () => 0.45, { slip: 0 }); d.s('f1_calm', 0, 52, 0.7); },
  },
  cord: {
    ground: (d) => d.ground(NIGHT, 'dots', mix(INK, TURQUOISE, 0.42)),
    draw: (d) => {
      d.s('bus:seat', -14, 84, 1.0).s('cap_white', -4, 32, 0.82, { rot: -0.1 }).s('bus:steering', 54, 8, 0.78);
      d.p.line([-58, -110, -58, -66], 5, { ends: [1, 1] }).line([-58, -110, -58, -66], 2, { ends: [1, 1], color: PAPER }).solid([-58, -70, -46, -58, -38, -36, -58, -24, -78, -36, -70, -58], TOMATO, 6, { shade: 0.5 });
      d.dashes(-58, -44, 30, 42, -0.7, 0.7, 4, 4.5, PAPER).word('...', 14, -58, 50, PAPER);
    },
  },
  'after-you': {
    ground: (d) => { d.ground(PINKISH, 'rays', mix(PINK, SUNFLOWER, 0.4), 50, 60); d.floor(82, mix(PINK, INK, 0.35)); },
    draw: (d) => d.s('part:front-door', 44, -92, 1.5, { cut: 16 }).s('f1_calm', -52, 36, 0.86, { rot: -0.08 }).glove('open', 22, 74, 0.44, 0.06).s('fx:glinty', -14, -56, 0.5).s('fx:strawhat', -66, -44, 0.6, { rot: -0.35 }),
  },
  'cold-feet': {
    ground: (d) => { d.ground(SKY, 'dots', mix(TURQUOISE, PAPER, 0.3)); d.p.blot(poly(-98, 66, 20, 66, 20, 110, -98, 110), mix(PAPER, INK, 0.16)).line([-100, 66, 20, 66, 20, 66, 20, 112], 6, { ends: [1, 1] }); },
    draw: (d) => {
      d.s('part:foot', -20, -78, 1.32, { cut: 16 });
      const { p } = d;
      const back = arc(26, -34, 44, 32, -0.1 + Math.PI * 2, Math.PI + 0.5, 9);
      p.line(back, 20, { ends: [1, 1] }).line(back, 10, { ends: [1, 1], color: TOMATO });
      p.solid(poly(-32, -14, 2, -42, 10, -6), TOMATO, 5, { shade: 0, slip: 0 });
      for (const [x, y] of [[62, 22], [76, 52], [48, 58]] as const) p.line([x - 9, y, x + 9, y], 3.6).line([x - 5, y - 8, x + 5, y + 8], 3.6).line([x + 5, y - 8, x - 5, y + 8], 3.6);
    },
  },
  gently: {
    ground: (d) => d.ground(ROSE, 'rays', mix(PINK, PAPER, 0.62)),
    draw: (d) => {
      d.s('f1_calm', 42, 20, 1.0, { rot: 0.1 }).s('part:glove', -104, 42, 1.12, { rot: -1.45, cut: 22 }).s('fx:note0', 26, -62, 0.7, { rot: 0.15 }).s('fx:note1', -30, -66, 0.6, { rot: -0.15 });
      const heart = (x: number, y: number, k: number): void => void d.at(x, y, k, 0.1, () => void d.p.solid([0, 18, 0, 18, -20, -2, -14, -18, 0, -8, 0, -8, 14, -18, 20, -2], TOMATO, 5, { shade: 0.3 }));
      heart(72, -36, 0.7);
      heart(-72, -36, 0.55);
    },
  },
  million: {
    ground: (d) => { d.ground(mix(TOMATO, PINK, 0.4), 'rays', SUNFLOWER, 0, 20); d.floor(80, NIGHT); },
    draw: (d) => {
      const { p } = d;
      const ball = ell(-4, 16, 74, 66, 0, 20);
      p.blot(ball, mix(TOMATO, INK, 0.3));
      d.within(ball, () => { for (let j = 0; j < 14; j++) for (let i = 0; i < 16; i++) { const [x, y] = [-78 + i * 10 + (j % 2) * 5, -48 + j * 10]; p.blot(ell(x, y, 4.6, 5, 0, 8), [PAPER, SUNFLOWER, PINK, TURQUOISE, MINT][(i * 3 + j * 7) % 5]!); if (i % 2 === j % 2) p.blot(ell(x - 1.4, y - 1, 1, 1, 0, 6)).blot(ell(x + 1.8, y - 1, 1, 1, 0, 6)); } });
      p.line(ball, 14, { closed: true, press: 0 }).line(ball, 7, { closed: true, press: 0, color: TOMATO }).line(arc(-4, 16, 62, 54, 3.5, 4.4), 7, { color: PAPER });
      d.s('bus:cab', 44, 74, 0.13);
      d.word('1,000,000', 0, -62, 33, SUNFLOWER, -0.04);
      for (const [n, x, y, r] of [['fx:conf0', -76, -30, 0.3], ['fx:conf1', 78, -26, 0], ['fx:conf2', -80, 40, 0.6], ['fx:conf5', 80, 30, 0], ['fx:tassel1', -70, 74, 0.4]] as const) d.s(n, x, y, 0.6, { rot: r });
    },
  },
};
