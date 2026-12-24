import { ell, grid, poly, quad, rrect, type Light, type Pen } from '../pen.ts';
import { APRICOT, BLUSH, BRICK, CREAM, DARK, LAGOON, LINE, mix, PAPER, PINK, ROSE, RUST, SAND, SEAWEED, SUNFLOWER, TOMATO, WINE } from '../colors.ts';
import { clamp01, lerp, type Place, round, wave } from '../place.ts';
import { lumps } from '../../kit.ts';

// --------------------------------------------------------------------------------------------------------------- the stadium

const mast = (o: Pen): void => {
  o.lattice(0, -1000, 0, 34).box(-60, -40, 120, 44, WINE, { shade: 0 });
  o.block([-170, -1000, -170, -1000, -186, -1200, -186, -1200, 186, -1200, 186, -1200, 170, -1000, 170, -1000], WINE, { shade: 0.3 });
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) o.p.line(ell(-140 + i * 56, -1164 + r * 60, 22), 7, { closed: true });
};
const stand = [
  (o: Pen): void => {
    const s = [-560, 2, -560, 2, -620, -430, -620, -430, -300, -500, 0, -524, 300, -500, 620, -430, 620, -430, 560, 2, 560, 2];
    o.block(s, BRICK, { shade: 0.5 });
    o.within(s, () => {
      // Seen from behind: ribs, and flags on top.
      for (let i = -5; i <= 5; i++) o.line([i * 108, -560, i * 98, 10], 16, [1, 1]).line([i * 108, -560, i * 98, 10], 6, [1, 1], APRICOT);
      o.flat([-640, -330, -640, -330, 0, -400, 640, -330, 640, -330, 640, -270, 640, -270, 0, -336, -640, -270, -640, -270], CREAM);
    }).edge(s);
    o.line([-620, -434, -300, -504, 0, -528, 300, -504, 620, -434], 20, [1, 1]);
    for (let i = 0; i < 9; i++) {
      const x = -560 + i * 140;
      const y = -524 + (x / 620) ** 2 * 86;
      o.line([x, y, x, y - 92], 7, [1, 0.8]).block(poly(x + 4, y - 90, x + 66, y - 70, x + 4, y - 48), [TOMATO, PAPER, SUNFLOWER][i % 3]!, { w: 6, shade: 0 });
    }
  },
  (o: Pen): void => {
    for (const [i, x] of [-400, -200, 0, 200, 400].entries()) {
      o.block([x - 62, 2, x - 62, 2, x - 62, -150, x - 40, -196, x, -212, x + 40, -196, x + 62, -150, x + 62, 2, x + 62, 2], DARK, { shade: 0 });
      o.sign(x, -238, 84, 62, 'ABCDE'[i]!, PAPER, TOMATO, { size: 0.72 });
    }
  },
];
/** Where lamps, figures and minutes of the scoreboard are. */
const BOARD = { y: -350, w: 560, h: 300 } as const;
const board = (o: Pen): void => {
  for (const x of [-200, 200]) o.lattice(x, -210, 2, 20);
  o.box(-BOARD.w / 2, -510, BOARD.w, BOARD.h, LINE, { shade: 0 }).p.line(quad(-262, -494, 524, 268), 6, { closed: true, press: 0, color: APRICOT });
  o.text('BİZ', -164, -436, 50, 150, PAPER).text('SİZ', 164, -436, 50, 150, PAPER);
  o.sign(0, -542, 380, 56, 'SKORBORD', TOMATO, PAPER);
};
const kiosk = (o: Pen): void => {
  o.line([-150, -34, -210, -58], 11, [1, 1]).box(-150, -170, 300, 118, TOMATO, { shade: 0.4 }).flat(quad(-126, -262, 252, 92), DARK).edge(quad(-126, -262, 252, 92), 7);
  for (let i = 0; i < 6; i++) o.block(ell(-96 + i * 38, -196, 17, 12), RUST, { w: 5, shade: 0.2 });
  o.awning(-160, -320, 320, 74, 8, SUNFLOWER, PAPER).sign(0, -110, 230, 72, 'KÖFTE', PAPER, TOMATO);
  for (const x of [-92, 92]) o.block(ell(x, -34, 38), WINE, { w: 9, shade: 0 }).flat(ell(x, -34, 13), PAPER);
};
export const stadium: Place = {
  id: 'stadium', name: 'UZATMALAR',
  art: {
    stand: { box: [-650, -640, 660, 14], draw: stand },
    mast: { box: [-200, -1216, 200, 12], draw: mast },
    beam: { box: [-30, -30, 30, 30], draw: (o) => void o.flat(ell(0, 0, 25), PAPER).p.tone(ell(0, 0, 25), SUNFLOWER, (_x, y) => 0.6 * Math.max(0, (y + 10) / 34), { slip: 0 }).line(ell(0, 0, 25), 7, { closed: true }) },
    board: { box: [-300, -588, 300, 14], draw: board },
    kiosk: { box: [-230, -350, 190, 10], shade: 180, draw: kiosk },
    ball: { box: [-40, -40, 40, 40], draw: (o) => { o.block(ell(0, 0, 32), PAPER, { w: 8, shade: 0.4 }); for (let i = 0; i < 5; i++) o.line([Math.cos(i * 1.257) * 13, Math.sin(i * 1.257) * 13, Math.cos(i * 1.257) * 30, Math.sin(i * 1.257) * 30], 5, [1, 1]); o.flat(ell(0, 0, 13, 13, 0, 5), LINE); } },
    ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`d${i}`, { box: [-34, -70, 34, 12] as const, draw: (o: Pen) => void o.text(String(i), 0, 0, 92, 66, SUNFLOWER) }])),
    turnstile: { box: [-290, -270, 290, 40], draw: (o) => {
      o.p.fill(quad(-190, -240, 120, 290), DARK, { slip: 0 }).fill(quad(120, -240, 120, 290), DARK, { slip: 0 });
      o.flat(quad(-178, -228, 96, 270), WINE).flat(quad(132, -228, 96, 270), WINE);
      for (const y of [-190, -120, -50]) o.line([-70, y, 100, y + 8], 34, [1, 0.8]).line([-70, y - 5, 96, y + 3], 10, [1, 0.6], APRICOT);
      o.sign(-130, -164, 86, 50, 'GİŞE', ROSE, DARK);
    } },
  },
  row: [{ pic: 'mast', x: -540 }, { pic: 'mast', x: 560 }, { pic: 'stand', x: 60 }, { pic: 'mast', x: 1500 }, { pic: 'board', x: 1090 }, { pic: 'stand', x: 2280, s: 0.9 }, { pic: 'mast', x: 2960 }, { pic: 'board', x: -880, s: 0.9 }],
  walk: [{ pic: 'kiosk', x: 560 }],
  near: [{ pic: 'turnstile', x: 0.09 }],
  live(w) {
    // Lamp by lamp. One of them has flickered since the day it was hung.
    for (const [j, x] of [-540, 560, 1500, 2960].entries()) for (let i = 0; i < 18; i++) {
      const bad = i === 4 + j && round(w.time * 1.7, 3) < 0.5 && Math.sin(w.time * 47) > 0;
      if (w.lit(((i * 7 + j * 5) % 18) / 18) && !bad) w.glow('beam', x - 140 + (i % 6) * 56, -1164 + Math.floor(i / 6) * 60, { sx: 1 });
    }
    // Everybody who gets in is a goal for us.
    const m = w.memo;
    if (w.poke.pop > 0.95 && !m.held) m.us = Math.min(99, (m.us ?? 1) + 1);
    m.held = w.poke.pop > 0.95 ? 1 : 0;
    const cheer = 1 + 0.25 * w.poke.pop * Math.abs(Math.sin(w.time * 18));
    const minute = 90 + Math.floor(w.time / 4) % 100;
    for (const [bx, s] of [[1090, 1], [-880, 0.9]] as const) {
      const num = (n: number, x: number, y: number, k: number): void => [...String(n)].forEach((c, i, all) => w.glow(`d${c}`, bx + (x + (i - (all.length - 1) / 2) * 58 * k) * s, y * s, { sx: k * s }));
      num(m.us ?? 1, -164, -330, 1.2 * cheer);
      num(1, 164, -330, 1.2);
      num(minute, 0, -250, 0.8);
    }
    // And now and then one goes over the roof.
    const p = round(w.time + 3, 8.5) / 0.3;
    if (p < 1) w.put('ball', lerp(-160, 900, p), -480 - 760 * Math.sin(p * Math.PI * 0.94) + 120 * p, { rot: p * 9, sx: 1.25 });
  },
};

// --------------------------------------------------------------------------------------------------------------- the factory

const FACTORY_LIGHTS: Light[] = [...grid(-540, -300, 4, 1, 82, 120, 104, 0), ...grid(190, -300, 3, 1, 96, 120, 118, 0)];
const factory = [
  (o: Pen): void => {
    for (const [x, h] of [[-400, 1010], [-190, 880], [400, 960]] as const) {
      const s = poly(x - 60, -300, x - 42, -h, x + 42, -h, x + 60, -300);
      o.block(s, BRICK, { shade: 0.6 }).within(s, () => { for (let k = 0; k < 3; k++) o.flat(quad(x - 80, -h + 40 + k * 124, 160, 56), CREAM); });
      o.p.tone(s, mix(BRICK, WINE, 0.6), (xx) => 0.8 * Math.max(0, (xx - x) / 50), { slip: 0 });
      o.edge(s).box(x - 56, -h - 14, 112, 28, WINE, { shade: 0 });
    }
  },
  (o: Pen): void => {
    for (let i = 0; i < 4; i++) {
      const x = -560 + i * 280;
      o.block(poly(x, -390, x, -560, x + 280, -390), SEAWEED, { shade: 0.4 });
      for (let k = 0; k < 4; k++) o.line([x + 24 + k * 52, -396, x + 24 + k * 52, -536 + k * 34], 5, [1, 1]);
    }
    o.wall(-560, -396, 1120, 398, RUST).panes(FACTORY_LIGHTS, SAND);
  },
  (o: Pen): void => {
    // The gate, and the only thing that counts here.
    o.wall(-130, -700, 260, 702, CREAM).box(-156, -724, 312, 36, WINE, { shade: 0 });
    o.block(ell(0, -556, 116, 116, 0, 20), PAPER, { w: 15, shade: 0.25 });
    for (let i = 0; i < 12; i++) o.line([Math.cos(i * 0.5236) * 100, -556 + Math.sin(i * 0.5236) * 100, Math.cos(i * 0.5236) * (i % 3 ? 86 : 74), -556 + Math.sin(i * 0.5236) * (i % 3 ? 86 : 74)], 9, [1, 1]);
    o.flat(poly(-6, -454, -20, -430, 8, -430), TOMATO);
    o.box(-96, -330, 192, 332, DARK, { shade: 0 });
    for (let i = 0; i < 5; i++) o.line([-96 + i * 48, -330, -96 + i * 48, 0], 7, [1, 1], RUST);
    for (let i = 0; i < 8; i++) o.flat(poly(-560 + i * 60, 2, -530 + i * 60, 2, -500 + i * 60, -44, -530 + i * 60, -44), SUNFLOWER);
    o.line([-560, -46, -100, -46], 7, [1, 1]).sign(0, -386, 330, 72, 'FABRİKA', TOMATO, PAPER).sign(388, -100, 300, 62, 'KAZASIZ 2 GÜN', SUNFLOWER, WINE, { font: 'Tabela Text', size: 0.56 });
  },
];
const silo = (o: Pen): void => {
  for (const [x, c] of [[-150, SEAWEED], [90, BRICK]] as const) {
    o.box(x - 100, -560, 200, 500, c, { tone: (xx) => 0.8 * Math.max(0, (xx - x) / 100) }).dome(x, -556, 104, 90, c, 0);
    for (let k = 0; k < 4; k++) o.line([x - 100, -460 + k * 100, x, -452 + k * 100, x + 100, -460 + k * 100], 5, [1, 1]);
    for (const k of [-74, 74]) o.line([x + k, -60, x + k, 2], 18, [1, 1]);
  }
  o.line([-150, -650, -150, -700, 90, -700, 90, -650], 34, [1, 1]).line([-150, -650, -150, -700, 90, -700, 90, -650], 16, [1, 1], APRICOT);
  o.line([190, -360, 280, -360, 280, 0], 34, [1, 1]).line([190, -360, 280, -360, 280, 0], 16, [1, 1], APRICOT).block(ell(280, -200, 38), TOMATO, { shade: 0 }).line([250, -200, 310, -200], 6, [1, 1]).line([280, -230, 280, -170], 6, [1, 1]);
};
const gear = (r: number, n: number, c: number) => (o: Pen): void => {
  const s: number[] = [];
  for (let i = 0; i < n; i++) for (const [t, k] of [[0.02, 0.8], [0.02, 0.8], [0.14, 1], [0.14, 1], [0.46, 1], [0.46, 1], [0.58, 0.8], [0.58, 0.8]] as const) { const a = ((i + t) / n) * Math.PI * 2; s.push(Math.cos(a) * r * k, Math.sin(a) * r * k); }
  o.block(s, c, { shade: 0 }).p.line(ell(0, 0, r * 0.56), 7, { closed: true }).fill(ell(0, 0, r * 0.2), DARK, { slip: 0 });
  for (let i = 0; i < 3; i++) o.line([Math.cos(i * 2.094) * r * 0.2, Math.sin(i * 2.094) * r * 0.2, Math.cos(i * 2.094) * r * 0.56, Math.sin(i * 2.094) * r * 0.56], 9, [1, 1]);
};
export const factoryPlace: Place = {
  id: 'factory', name: 'PAYDOS',
  art: {
    works: { box: [-590, -1034, 590, 14], draw: factory, lights: FACTORY_LIGHTS },
    silo: { box: [-270, -730, 330, 14], draw: silo },
    gear0: { box: [-116, -116, 116, 116], draw: gear(104, 10, SUNFLOWER) },
    gear1: { box: [-84, -84, 84, 84], draw: gear(72, 7, BLUSH) },
    hand: { box: [-10, -90, 10, 12], draw: (o) => void o.line([0, 8, 0, -80], 13, [1, 0.6]) },
    ring: { box: [-60, -40, 60, 40], draw: (o) => void o.p.line(ell(0, 0, 40, 22), 26, { closed: true, press: 0 }).line(ell(0, 0, 40, 22), 14, { closed: true, press: 0, color: mix(PAPER, PINK, 0.35) }) },
    drums: { box: [-160, -190, 160, 10], shade: 130, draw: (o) => {
      for (const [x, y, c] of [[-80, 0, LAGOON], [70, 0, TOMATO]] as const) { o.block([x - 62, y, x - 62, y, x - 62, y - 150, x - 62, y - 150, x + 62, y - 150, x + 62, y - 150, x + 62, y, x + 62, y], c, { shade: 0.5 }).block(ell(x, y - 150, 62, 16), c, { w: 7, shade: 0 }); for (const k of [-104, -54]) o.line([x - 62, y + k, x, y + k + 8, x + 62, y + k], 6, [1, 1]); }
      o.line([150, 0, 96, -170], 9, [1, 1]).flat(ell(96, -174, 9), SUNFLOWER);
    } },
    cogs: { box: [-300, -290, 300, 60], draw: (o) => {
      const { g } = o.p;
      for (const [x, y, r, n] of [[-110, 10, 210, 12], [170, -20, 120, 9]] as const) {
        g.save();
        g.translate(x, y);
        const s: number[] = [];
        for (let i = 0; i < n; i++) for (const [t, k] of [[0.02, 0.82], [0.02, 0.82], [0.14, 1], [0.14, 1], [0.46, 1], [0.46, 1], [0.58, 0.82], [0.58, 0.82]] as const) { const a = ((i + t) / n) * Math.PI * 2 + 0.2; s.push(Math.cos(a) * r * k, Math.sin(a) * r * k); }
        o.p.fill(s.map((v) => v * 1.05), DARK, { slip: 0 });
        o.flat(s, WINE).p.line(ell(0, 0, r * 0.5), 14, { closed: true, press: 0, color: BRICK });
        g.restore();
      }
    } },
  },
  row: [{ pic: 'silo', x: -960 }, { pic: 'works', x: 0 }, { pic: 'silo', x: 960 }, { pic: 'works', x: 1960, s: 0.86 }, { pic: 'silo', x: 2820, flip: true }, { pic: 'silo', x: 3400 }],
  walk: [{ pic: 'drums', x: 560 }],
  near: [{ pic: 'cogs', x: 0.07 }],
  live(w) {
    const t = w.time;
    const run = w.gone < 0.99 ? t : 0;
    w.put('gear0', 170, -478, { rot: run * 0.5 });
    w.put('gear1', 318, -430, { rot: -run * 0.71 + 0.2 });
    // One minute to six. The hand tries, and tries, and falls back.
    const p = round(t, 2.4);
    const try_ = p < 0.55 ? 0.1 * (p / 0.55) + 0.012 * Math.sin(t * 60) * (p / 0.55) : 0.1 * Math.exp(-(p - 0.55) * 14) * Math.cos((p - 0.55) * 40);
    const free = Math.max(w.poke.honk, w.poke.pay);
    for (const [x, s] of [[0, 1], [1960, 0.86]] as const) {
      w.put('hand', x, -556 * s, { rot: Math.PI - 0.03, sx: 1.15 * s, sy: 0.72 * s });
      w.put('hand', x, -556 * s, { rot: -0.11 + try_ * 0.9 + free * 6.4, sx: 0.95 * s, sy: 1.02 * s });
    }
    // Rings: somebody down there is in a good mood.
    for (const [j, [x, h]] of ([[-400, 1010], [-190, 880], [400, 960]] as const).entries()) for (let i = 0; i < 3; i++) {
      if (!w.lit(0.2 + j * 0.3)) continue;
      const q = round(t + j * 1.7 + i * 1.6, 4.8);
      const s = (0.5 + 1.2 * q) * clamp01(q * 8) * clamp01((1 - q) * 4);
      w.put('ring', x + 60 * q * q + 90 * w.wind * q, -h - 40 - 210 * q, { sx: s, sy: s * (1 - 0.2 * q), rot: 0.1 * wave(q + j) });
    }
  },
};

// -------------------------------------------------------------------------------------------------------------- the ministry

const MIN_LIGHTS: Light[] = [...grid(-560, -510, 3, 2, 70, 116, 102, 170), ...grid(286, -510, 3, 2, 70, 116, 102, 170)];
const ministry = [
  (o: Pen): void => {
    o.wall(-600, -620, 1200, 622, CREAM).box(-626, -660, 1252, 46, SAND, { shade: 0.2 });
    o.block(poly(-600, -656, -540, -770, 540, -770, 600, -656), SEAWEED, { shade: 0.5 }).panes(MIN_LIGHTS, SAND);
    for (const x of [-400, 400]) o.line([x, -770, x, -960], 9, [1, 0.8]).block([x + 4, -950, x + 40, -962, x + 84, -944, x + 130, -954, x + 130, -880, x + 84, -872, x + 40, -888, x + 4, -876], SUNFLOWER, { w: 7, shade: 0.3 }).flat(quad(x + 46, -926, 40, 9), WINE).flat(quad(x + 46, -908, 28, 9), WINE);
  },
  (o: Pen): void => {
    o.box(-216, -600, 432, 560, DARK, { shade: 0 });
    o.block(poly(-280, -640, 0, -850, 280, -640), CREAM, { shade: 0.3 });
    // The arms of the house: a stamp.
    o.block([-24, -672, -24, -672, -18, -724, -34, -752, 0, -780, 34, -752, 18, -724, 24, -672, 24, -672], TOMATO, { w: 7, shade: 0.3 }).box(-62, -676, 124, 22, TOMATO, { w: 7, shade: 0 });
    o.columns(-226, 226, 5, -632, -70, 25, PAPER);
  },
  (o: Pen): void => {
    for (let i = 0; i < 5; i++) o.box(-330 + i * 20, -16 - i * 16, 660 - i * 40, 18, i % 2 ? SAND : CREAM, { w: 6, shade: 0 });
    o.sign(0, -596, 420, 68, 'MÜDÜRLÜK', PAPER, WINE);
    o.sign(-430, -112, 230, 62, 'KAPI 7 → 8', PAPER, TOMATO, { font: 'Tabela Text', size: 0.54 }).sign(424, -112, 230, 62, 'KAPI 8 → 7', PAPER, TOMATO, { font: 'Tabela Text', size: 0.54 });
  },
];
const cabinets = (o: Pen): void => {
  // The archive no longer fits in. It stands in the street, in good order.
  for (const [x, n, c] of [[-170, 5, RUST], [0, 7, ROSE], [170, 4, SEAWEED]] as const) for (let k = 0; k < n; k++) {
    const y = -104 - k * 104;
    const out = (k * 3 + n) % 5 === 1 ? 26 : 0;
    o.box(x - 80 + (k % 2) * 5, y, 160, 104, c, { shade: 0.3 }).box(x - 62 + out, y + 18, 124, 66, mix(c, PAPER, 0.18), { w: 6, shade: 0.2 }).line([x - 18 + out, y + 58, x + 18 + out, y + 58], 9, [1, 1]).box(x - 24 + out, y + 28, 48, 18, PAPER, { w: 4, shade: 0 });
    if (out) for (let i = 0; i < 4; i++) o.block(poly(x - 40 + i * 24, y + 18, x - 46 + i * 24, y - 16 - (i % 2) * 14, x - 12 + i * 24, y - 20, x - 8 + i * 24, y + 18), PAPER, { w: 5, shade: 0 });
  }
};
export const ministryPlace: Place = {
  id: 'ministry', name: 'YARIN GEL',
  art: {
    house: { box: [-640, -980, 640, 14], draw: ministry, lights: MIN_LIGHTS },
    cabinets: { box: [-270, -850, 280, 14], draw: cabinets },
    snail: { box: [-120, -150, 120, 12], draw: (o) => {
      o.block([-96, 2, -80, -18, -20, -26, 44, -24, 70, -60, 92, -66, 104, -50, 92, -8, 60, 4], BLUSH, { w: 8, shade: 0.4 });
      for (const [x, y] of [[84, -110], [108, -100]] as const) o.line([x - 8, -58, x, y], 9, [1, 1]).block(ell(x, y, 11), PAPER, { w: 5, shade: 0 }).flat(ell(x + 3, y, 5), DARK);
      o.block(ell(-16, -64, 62, 56), APRICOT, { shade: 0.5 }).line([-16, -10, -58, -40, -48, -96, 0, -104, 24, -66, -4, -42, -30, -62, -14, -78], 7, [0.8, 0.4]);
    } },
    form: { box: [-46, -66, 46, 60], draw: (o) => { o.box(-34, -52, 68, 96, PAPER, { w: 7, shade: 0.2 }); for (let i = 0; i < 4; i++) o.line([-22, -34 + i * 17, 20 - (i % 2) * 14, -34 + i * 17], 5, [1, 0.7]); o.p.line(ell(12, 26, 14), 6, { closed: true, color: TOMATO }); } },
    queue: { box: [-240, -520, 240, 10], shade: 150, draw: (o) => {
      // Now serving, and you.
      o.line([-120, 0, -120, -220], 16, [1, 1]).line([120, 0, 120, -220], 16, [1, 1]).box(-200, -480, 400, 268, LINE, { shade: 0 }).p.line(quad(-186, -466, 372, 240), 6, { closed: true, press: 0, color: APRICOT });
      o.text('ŞİMDİ', -100, -402, 38, 130, PAPER).text('SİZ', 100, -402, 38, 130, PAPER).text('7', -100, -290, 104, 130, SUNFLOWER).text('8412', 96, -302, 66, 160, TOMATO);
    } },
    stampNear: { box: [-280, -330, 280, 50], draw: (o) => {
      o.p.fill([-60, -100, -44, -190, -90, -250, -40, -312, 40, -312, 90, -250, 44, -190, 60, -100], DARK, { slip: 0 }).fill(rrect(-190, -110, 380, 130, 20), DARK, { slip: 0 });
      o.flat([-46, -108, -30, -190, -72, -250, -30, -296, 30, -296, 72, -250, 30, -190, 46, -108], WINE).flat(rrect(-176, -98, 352, 74, 16), BRICK).line([-52, -262, -26, -284, 6, -288], 12, [0.4, 0.3], mix(WINE, PINK, 0.5));
    } },
  },
  row: [{ pic: 'cabinets', x: -960 }, { pic: 'house', x: 20 }, { pic: 'cabinets', x: 960 }, { pic: 'house', x: 1990, s: 0.86 }, { pic: 'cabinets', x: 2860, flip: true }, { pic: 'cabinets', x: 3440 }],
  walk: [{ pic: 'queue', x: 700 }],
  near: [{ pic: 'stampNear', x: 0.08 }],
  live(w) {
    // Forms fall out of the windows, of which nobody has made a copy.
    for (let i = 0; i < 4; i++) {
      if (!w.lit(i / 4)) continue;
      const p = round(w.time * (1 + 0.6 * w.poke.pop) + i * 2.9, 10);
      if (p > 0.72) continue;
      const q = p / 0.72;
      w.put('form', -500 + i * 330 + 70 * wave(q * 2.2 + i), -640 + 640 * q, { rot: 0.7 * wave(q * 2.2 + i + 0.2), sx: 0.75 });
    }
    // The express service. It will be there by Tuesday.
    const long = 120;
    const p = round(w.time + 34, long);
    const x = lerp(-700, 700, p);
    const push = 0.5 + 0.5 * wave(w.time * 0.6);
    w.put('snail', x, 0, { sx: 1.1 + 0.12 * push, sy: 1.1 - 0.05 * push });
    w.put('form', x - 26, -138 + 4 * push, { rot: 1.45, sx: 0.8 });
  },
};

// --------------------------------------------------------------------------------------------------------------- the airport

const PORT_LIGHTS: Light[] = grid(-516, -226, 9, 1, 84, 150, 114, 0);
/** It was drawn on the right, where the bus hides it. */
const TOWER = -690;
const port = [
  (o: Pen): void => {
    // The tower looks like a mushroom that has heard something.
    const { g } = o.p;
    g.save();
    g.translate(TOWER, 0);
    const s = poly(236, -300, 262, -900, 378, -900, 404, -300);
    o.block(s, CREAM, { shade: 0.5 });
    for (let k = 0; k < 4; k++) o.flat(quad(306, -820 + k * 130, 28, 66), DARK).edge(quad(306, -820 + k * 130, 28, 66), 5);
    o.block(poly(196, -896, 150, -1050, 490, -1050, 444, -896), DARK, { shade: 0 });
    for (let k = 0; k < 6; k++) o.flat(poly(206 + k * 40, -910, 174 + k * 51, -1036, 214 + k * 51, -1036, 238 + k * 40, -910), k % 5 === 1 ? SUNFLOWER : mix(LAGOON, PAPER, 0.25)).line([206 + k * 40, -910, 172 + k * 51, -1040], 6, [1, 1]);
    o.edge(poly(196, -896, 150, -1050, 490, -1050, 444, -896)).block([132, -1046, 132, -1046, 170, -1096, 320, -1116, 470, -1096, 508, -1046, 508, -1046], TOMATO, { shade: 0.4 }).box(184, -906, 272, 26, TOMATO, { shade: 0 }).line([320, -1112, 320, -1180], 12, [1, 1]);
    g.restore();
  },
  (o: Pen): void => {
    const roof = [-600, -250, -600, -250, -560, -352, -300, -420, 0, -400, 300, -330, 600, -300, 600, -250, 600, -250];
    o.wall(-570, -300, 1140, 302, SAND).block(roof, LAGOON, { shade: 0.6 }).panes(PORT_LIGHTS, PAPER);
    for (let i = 0; i < 7; i++) o.line([-480 + i * 150, -256, -470 + i * 150, -330 - 50 * Math.sin((i / 6) * 2.4)], 5, [1, 0.5]);
  },
  (o: Pen): void => {
    // Departures.
    o.box(-150, -640, 560, 246, LINE, { shade: 0 }).p.line(quad(-136, -626, 532, 218), 6, { closed: true, press: 0, color: APRICOT });
    for (const x of [-60, 320]) o.line([x, -396, x, x < 0 ? -376 : -300], 16, [1, 1]);
    for (const [i, to] of ['UZAK', 'DAHA UZAK', 'DÜN'].entries()) {
      o.text(to, -20, -570 + i * 70, 42, 210, PAPER).text('RÖTAR', 310, -570 + i * 70, 42, 160, i === 2 ? TOMATO : SUNFLOWER);
      o.line([-126, -548 + i * 70, 386, -548 + i * 70], 4, [1, 1], RUST);
    }
    o.sign(130, -680, 340, 64, 'GİDEMEYENLER', TOMATO, PAPER);
    for (let i = 0; i < 6; i++) o.line([-560 + i * 226, -46, -560 + i * 226, 2], 9, [1, 1]);
  },
];
const hangar = (o: Pen): void => {
  const s = [-340, 2, -340, 2, -340, -190, -250, -350, 0, -412, 250, -350, 340, -190, 340, 2, 340, 2];
  o.block(s, BRICK, { shade: 0.5 });
  const mouth = [-260, 2, -260, 2, -260, -170, -190, -280, 0, -326, 190, -280, 260, -170, 260, 2, 260, 2];
  o.block(mouth, DARK, { shade: 0 }).within(mouth, () => {
    // One that does not want to come out.
    o.block([-130, -40, -150, -120, -110, -200, 0, -232, 110, -200, 150, -120, 130, -40, 0, -4], CREAM, { shade: 0.5 }).block([-90, -150, -60, -190, 60, -190, 90, -150, 60, -138, -60, -138], WINE, { w: 7, shade: 0 });
    for (const x of [-30, 34]) o.flat(ell(x, -162, 14, 16), PAPER).flat(ell(x + 5, -158, 7), DARK);
    o.block(ell(0, -92, 24, 20), TOMATO, { w: 7, shade: 0.3 }).line([-240, -92, -130, -104], 40, [1, 1]).line([130, -104, 240, -92], 40, [1, 1]).line([-240, -92, -130, -104], 24, [1, 1], CREAM).line([130, -104, 240, -92], 24, [1, 1], CREAM);
  }).edge(mouth);
  o.sign(0, -366, 150, 54, 'HANGAR', PAPER, TOMATO);
};
export const airport: Place = {
  id: 'airport', name: 'RÖTAR',
  art: {
    port: { box: [-620, -1192, 620, 14], draw: port, lights: PORT_LIGHTS },
    hangar: { box: [-360, -432, 360, 14], draw: hangar },
    radar: { box: [-120, -66, 120, 60], draw: (o) => void o.block([-104, -24, -60, -44, 0, -50, 60, -44, 104, -24, 96, 8, 50, 22, 0, 26, -50, 22, -96, 8], SAND, { shade: 0.4 }).line([0, 20, 0, 54], 12, [1, 1]).line([-80, -14, 80, -14], 5, [1, 1]).line([-70, 4, 70, 4], 5, [1, 1]) },
    sock: { box: [-26, -430, 30, 10], draw: (o) => void o.line([0, 2, 0, -418], 13, [1, 0.9]).line([-2, 0, -2, -410], 4, [1, 1], PAPER) },
    wind: { box: [-10, -46, 236, 46], draw: (o) => { const s = [0, -38, 0, -38, 224, -18, 224, -18, 224, 18, 224, 18, 0, 38, 0, 38]; o.flat(s, PAPER).within(s, () => { for (let i = 0; i < 3; i++) o.flat(quad(i * 88 - 4, -50, 46, 100), TOMATO); }).edge(s, 8); } },
    belt: { box: [-640, -120, 640, 10], draw: (o) => { o.box(-624, -96, 1248, 40, LINE, { shade: 0 }); for (let i = 0; i < 26; i++) o.line([-604 + i * 48, -92, -588 + i * 48, -60], 5, [1, 1], RUST); for (let i = 0; i < 7; i++) o.box(-600 + i * 194, -56, 34, 58, SEAWEED, { w: 7, shade: 0.3 }); } },
    case0: { box: [-70, -124, 70, 8], draw: (o) => { o.line([-20, -96, -18, -116, 18, -116, 20, -96], 10, [1, 1]); o.block(rrect(-60, -98, 120, 98, 12), LAGOON, { shade: 0.4 }); for (const x of [-34, 34]) o.box(x - 8, -98, 16, 98, SUNFLOWER, { w: 5, shade: 0 }); o.block(ell(0, -44, 16), PAPER, { w: 5, shade: 0 }); } },
    case1: { box: [-60, -190, 60, 8], draw: (o) => {
      // The cat has come as hand luggage.
      o.block([-20, -60, -34, -106, -26, -150, -26, -150, -34, -180, -34, -180, -12, -166, 14, -166, 34, -180, 34, -180, 28, -146, 34, -104, 22, -60], LINE, { w: 6, shade: 0 });
      for (const x of [-10, 12]) o.block(ell(x, -140, 7, 9), SUNFLOWER, { w: 3, shade: 0 }).flat(ell(x, -140, 2.6, 8), DARK);
      o.block([-52, -76, -52, -76, 52, -76, 52, -76, 42, 0, 42, 0, -42, 0, -42, 0], APRICOT, { shade: 0.5 });
      for (let i = 0; i < 3; i++) o.line([-48, -58 + i * 20, 48, -58 + i * 20], 5, [1, 1]);
    } },
    case2: { box: [-90, -90, 90, 8], draw: (o) => { o.block(rrect(-80, -66, 160, 66, 30), TOMATO, { shade: 0.4 }).line([-36, -62, -20, -84, 20, -84, 36, -62], 9, [1, 1]).line([-60, -34, 60, -34], 6, [1, 1], PAPER); } },
    lamp: { box: [-26, -50, 26, 10], draw: (o) => void o.box(-18, -16, 36, 18, WINE, { w: 6, shade: 0 }).block([-14, -16, -12, -34, 12, -34, 14, -16], SUNFLOWER, { w: 6, shade: 0 }) },
    lampOff: { box: [-26, -50, 26, 10], draw: (o) => void o.box(-18, -16, 36, 18, WINE, { w: 6, shade: 0 }).block([-14, -16, -12, -34, 12, -34, 14, -16], WINE, { w: 6, shade: 0 }) },
    trolley: { box: [-330, -300, 330, 50], draw: (o) => {
      const c = DARK;
      o.line([-250, -270, -190, -250, -150, -30, 190, -30], 34, [1, 1], c);
      for (const [x, y, w, h, k] of [[-120, -150, 290, 110, WINE], [-80, -262, 220, 104, BRICK]] as const) o.p.fill(rrect(x - 10, y - 10, w + 20, h + 20, 22), c, { slip: 0 }).fill(rrect(x, y, w, h, 16), k, { slip: 0 }).line([x + 40, y + 8, x + 40, y + h - 8], 14, { color: APRICOT });
      for (const x of [-100, 140]) o.p.fill(ell(x, 6, 36), c, { slip: 0 });
    } },
  },
  row: [{ pic: 'hangar', x: -1000 }, { pic: 'port', x: 0 }, { pic: 'hangar', x: 1020 }, { pic: 'sock', x: 1440 }, { pic: 'port', x: 2140, s: 0.88 }, { pic: 'hangar', x: 3080 }, { pic: 'sock', x: -560, y: 4 }],
  near: [{ pic: 'trolley', x: 0.09 }],
  live(w) {
    const t = w.time;
    for (const [x, y, s] of [[320 + TOWER, -1186, 1], [2140 + (320 + TOWER) * 0.88, -1186 * 0.88, 0.88]] as const) {
      const a = w.gone < 0.99 ? t * 1.3 : 0.4;
      w.put('radar', x, y - 46 * s, { sx: s * (0.24 + 0.76 * Math.abs(Math.cos(a))) * (Math.cos(a) < 0 ? -1 : 1), sy: s });
    }
    for (const x of [-560, 1440]) w.put('wind', x, -396, { rot: 0.5 - 0.35 * clamp01(0.4 + 0.3 * w.wind) + 0.12 * wave(t * 0.7 + x), sx: 1, sy: 1 + 0.12 * wave(t * 1.9) });
  },
  liveWalk(w) {
    // Baggage claim, under the open sky. It has been going round since Monday, and nobody is there to claim it.
    const t = w.time;
    w.put('belt', 160, 0);
    for (let i = 0; i < 3; i++) {
      const p = round(t + i * 5.2 + 2, 15.6);
      const x = lerp(-440, 760, p);
      const end = clamp01(Math.min(p, 1 - p) * 16);
      w.put(`case${i}`, x, -92 + 90 * (1 - end), { sx: 0.95, sy: 0.95 * Math.max(0.05, end), rot: 0.03 * wave(t * 1.1 + i) });
    }
    for (let i = 0; i < 9; i++) {
      const on = w.lit(i / 9) && (Math.floor(t * 5) - i) % 9 !== 0;
      (on ? w.glow : w.put)(on ? 'lamp' : 'lampOff', -700 + i * 230, 64, { sx: 0.9 });
    }
  },
};

// --------------------------------------------------------------------------------------------------------------- the high-rise

const flats = (cols: number, rows: number, w: number, h: number): Light[] => grid(-w / 2 + 34, -h + 60, cols, rows, 56, 66, (w - 124) / (cols - 1), (h - 190) / rows);
const T1 = { w: 400, h: 1360, l: flats(4, 11, 400, 1360) };
const T2 = { w: 470, h: 1010, l: flats(5, 8, 470, 1010) };
const block = (b: typeof T1, wall: number, trim: number, name: string) => [
  (o: Pen): void => {
    o.wall(-b.w / 2, -b.h, b.w, b.h + 2, wall).box(-b.w / 2 - 20, -b.h - 26, b.w + 40, 34, trim, { shade: 0 });
    o.tank(-b.w / 2 + 40, -b.h - 24, 92, 50, TOMATO).dish(40, -b.h - 24, 36, PAPER).aerial(b.w / 2 - 60, -b.h - 24, 110);
  },
  (o: Pen): void => {
    o.panes(b.l, PAPER);
    b.l.forEach(([x, y, w, h], i) => {
      if (i % 3 === 0) o.box(x - 14, y + h - 16, w + 28, 34, i % 2 ? trim : ROSE, { w: 6, shade: 0.3 });
      else if (i % 7 === 1) o.cooler(x + 4, y + h + 8, PAPER);
      else o.line([x - 8, y + h + 6, x + w + 8, y + h + 6], 8, [1, 1]);
    });
  },
  (o: Pen): void => {
    o.box(-b.w / 2 - 8, -104, b.w + 16, 106, WINE, { shade: 0 }).box(-52, -92, 104, 94, DARK, { w: 7, shade: 0 }).sign(0, -128, b.w * 0.8, 58, name, PAPER, TOMATO);
  },
];
export const highRise: Place = {
  id: 'high-rise', name: 'ASANSÖR BOZUK', scale: 0.86,
  art: {
    tower: { box: [-236, -1510, 236, 14], draw: block(T1, ROSE, SEAWEED, 'MANZARA APT.'), lights: T1.l },
    block: { box: [-270, -1160, 270, 14], draw: block(T2, SAND, BRICK, 'KOMŞU APT.'), lights: T2.l },
    crane: { box: [-420, -1560, 640, 14], draw: [
      (o) => void o.lattice(0, -1440, 2, 26).box(-60, -34, 120, 38, WINE, { shade: 0 }),
      (o) => {
        o.line([-380, -1430, 620, -1430], 11, [1, 1]).line([-380, -1392, 620, -1392], 9, [1, 1]);
        for (let x = -380; x < 610; x += 50) o.line([x, -1430, x + 25, -1392, x + 50, -1430], 6, [1, 1]);
        o.line([0, -1540, -360, -1430], 7, [1, 1]).line([0, -1540, 560, -1430], 7, [1, 1]).block(poly(-24, -1430, 0, -1546, 24, -1430), SUNFLOWER, { w: 7, shade: 0 }).box(-396, -1410, 110, 84, WINE, { shade: 0.2 }).box(26, -1400, 70, 78, SUNFLOWER, { shade: 0.2 });
      },
    ] },
    basket: { box: [-50, -96, 50, 10], draw: (o) => void o.line([0, -92, -34, -44], 5, [1, 1]).line([0, -92, 34, -44], 5, [1, 1]).block([-14, -52, 6, -86, 22, -76, 12, -46], APRICOT, { w: 6, shade: 0.2 }).block([-40, -48, -40, -48, 40, -48, 40, -48, 30, 0, 30, 0, -30, 0, -30, 0], RUST, { w: 7, shade: 0.4 }).line([-36, -30, 36, -30], 5, [1, 1]) },
    lift: { box: [-70, -130, 70, 10], draw: (o) => { o.box(-58, -118, 116, 118, SUNFLOWER, { shade: 0.3 }).flat(quad(-42, -100, 84, 58), DARK).edge(quad(-42, -100, 84, 58), 6); for (const x of [-20, 20]) o.block(ell(x, -64, 15, 18), PAPER, { w: 5, shade: 0 }).flat(ell(x, -60, 6), DARK); } },
    rent: { box: [-170, -330, 170, 10], shade: 110, draw: (o) => { for (const x of [-110, 110]) o.line([x, 0, x, -150], 15, [1, 1]); o.sign(0, -220, 310, 170, '', PAPER, TOMATO).text('SATILIK', 0, -222, 66, 260, TOMATO, { shadow: 5, ink: DARK }).text('manzara hariç', 0, -168, 32, 240, WINE, { font: 'Tabela Text' }); } },
    fence: { box: [-330, -250, 330, 50], draw: (o) => {
      for (let i = 0; i < 6; i++) { const x = -300 + i * 104; o.p.fill(quad(x - 10, -196 - (i % 2) * 22, 104, 260), DARK, { slip: 0 }); o.flat(quad(x, -186 - (i % 2) * 22, 84, 250), i % 2 ? BRICK : WINE); }
      o.line([-310, -120, 320, -112], 22, [1, 1]).sign(0, -120, 300, 84, 'GİRMEK YASAK', ROSE, DARK);
    } },
  },
  row: [{ pic: 'block', x: -640 }, { pic: 'crane', x: 40 }, { pic: 'tower', x: -120 }, { pic: 'block', x: 470 }, { pic: 'tower', x: 1090 }, { pic: 'block', x: 1660 }, { pic: 'tower', x: 2240, s: 0.9 }, { pic: 'block', x: 2800 }, { pic: 'tower', x: 3380, s: 0.86 }, { pic: 'block', x: -1240 }],
  walk: [{ pic: 'rent', x: 640 }],
  near: [{ pic: 'fence', x: 0.09 }],
  live(w) {
    const t = w.time;
    // Down goes the basket for bread; the lift goes as well, but only so far.
    const p = round(t, 14);
    const k = p < 0.4 ? p / 0.4 : p < 0.55 ? 1 : Math.max(0, 1 - (p - 0.55) / 0.4);
    const s = k * k * (3 - 2 * k);
    const x = -120 + 172;
    const y = lerp(-1050, -90, s);
    const a = 0.1 * wave(t * 0.5) * (0.4 + s) + 0.5 * w.poke.burst * Math.sin(t * 8);
    if (w.lit(0.86)) {
      w.cord([x, -1090, x + Math.sin(a) * 60, y - 88], 2.6);
      w.put('basket', x + Math.sin(a) * 60, y, { rot: -a, sx: 1.05 });
    }
    w.cord([804, -1000, 804, -10], 5);
    w.cord([876, -1000, 876, -10], 5);
    const q = round(t, 9);
    const stuck = 0.62 + 0.02 * Math.sin(t * 40) * (q > 0.5 && q < 0.7 ? 1 : 0) - 0.05 * Math.max(0, Math.sin((q - 0.7) * 10)) * (q > 0.7 ? 1 : 0);
    w.put('lift', 840, lerp(0, -900, stuck), { sx: 0.95 });
    const hook = 380 + 90 * wave(t * 0.05);
    w.cord([40 + hook, -1392, 40 + hook, -1180 + 26 * wave(t * 0.09)], 3);
  },
};
