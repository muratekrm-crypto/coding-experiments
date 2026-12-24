import { arc } from '../../../ink.ts';
import { ell, grid, poly, quad, rrect, type Light, type Pen } from '../pen.ts';
import { APRICOT, BLUSH, BRICK, CREAM, DARK, LAGOON, LINE, mix, PAPER, PINK, ROSE, RUST, SAND, SEAWEED, SUNFLOWER, TOMATO, WINE } from '../colors.ts';
import { clamp01, lerp, type Place, round, wave } from '../place.ts';
import { lumps } from '../../kit.ts';

// ---------------------------------------------------------------------------------------------------------------- the bazaar

const GATE_LIGHTS: Light[] = [...grid(-396, -470, 2, 1, 58, 84, 92, 0), ...grid(248, -470, 2, 1, 58, 84, 92, 0)];
const pointed = (w: number, h: number, foot = 2): number[] => [-w, foot, -w, foot, -w, -h * 0.56, -w * 0.72, -h * 0.82, 0, -h, 0, -h, w * 0.72, -h * 0.82, w, -h * 0.56, w, foot, w, foot];
const gate = [
  (o: Pen): void => {
    for (const x of [-300, 300]) o.dome(x, -600, 128, 142, SEAWEED, 44);
    o.dome(0, -720, 190, 190, SEAWEED, 60);
    o.wall(-440, -604, 880, 606, ROSE);
    for (let i = 0; i < 9; i++) o.block(poly(-440 + i * 98 + 4, -600, -440 + i * 98 + 4, -640, -440 + i * 98 + 22, -662, -440 + i * 98 + 66, -662, -440 + i * 98 + 84, -640, -440 + i * 98 + 84, -600), ROSE, { w: 7, shade: 0.2 });
  },
  (o: Pen): void => {
    o.wall(-232, -734, 464, 736, SAND);
    o.block(pointed(196, 560), SEAWEED, { shade: 0.3 });
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const [x, y] = t < 0.5 ? [-177, -(t / 0.5) * 300] : [lerp(-177, 0, (t - 0.5) * 2), -300 - 234 * Math.sin((t - 0.5) * Math.PI)];
      for (const k of [-1, 1]) o.flat([k * x, y - 15, k * x + 13, y, k * x, y + 15, k * x - 13, y], i % 2 ? SUNFLOWER : PAPER);
    }
    o.block(pointed(156, 500), mix(WINE, DARK, 0.45), { shade: 0 });
    // The street of a thousand shops goes on in there.
    o.within(pointed(150, 494), () => {
      for (const [k, c] of [[0.72, WINE], [0.46, BRICK], [0.24, APRICOT]] as const) o.flat(pointed(156 * k, 500 * k).map((v, i) => (i % 2 ? v - 4 : v)), c);
      for (let i = 0; i < 4; i++) for (const k of [-1, 1]) o.block(ell(k * (128 - i * 22), -56 - i * 26, 22 - i * 4, 34 - i * 6), [TOMATO, PINK, SUNFLOWER, LAGOON][i]!, { w: 5, shade: 0 });
    }).edge(pointed(156, 500));
  },
  (o: Pen): void => {
    o.sign(0, -640, 408, 104, 'KAPALI ÇARŞI', TOMATO, SUNFLOWER);
    o.panes(GATE_LIGHTS, PAPER);
    for (const [x, words] of [[-342, 'GİRİŞ VAR'], [342, 'ÇIKIŞ ZOR']] as const) o.sign(x, -330, 178, 52, words, PAPER, WINE, { font: 'Tabela Text', size: 0.54 });
    // What does not fit in stands before it.
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) o.block(ell(k * (280 + i * 62), -44, 40, 48), [LAGOON, SUNFLOWER, BLUSH][i]!, { w: 7, shade: 0.4 }).block(ell(k * (280 + i * 62), -92, 26, 10), RUST, { w: 6, shade: 0 });
  },
];
const RUG = [TOMATO, LAGOON, SUNFLOWER, PINK];
const rug = (o: Pen, x: number, y: number, w: number, h: number, i: number): void => {
  const c = RUG[i % 4]!;
  const s = quad(x, y, w, h);
  const [a, b] = [c === SUNFLOWER ? TOMATO : SUNFLOWER, PAPER];
  o.flat(s, c).within(s, () => {
    o.p.line(quad(x + 14, y + 16, w - 28, h - 32), 7, { closed: true, press: 0, color: b });
    for (let k = 0; k < Math.floor(h / 62); k++) {
      const [cx, cy] = [x + w / 2, y + 48 + k * 62];
      o.flat([cx, cy - 28, cx, cy - 28, cx + w * 0.26, cy, cx + w * 0.26, cy, cx, cy + 28, cx, cy + 28, cx - w * 0.26, cy, cx - w * 0.26, cy], a).flat([cx, cy - 12, cx, cy - 12, cx + 14, cy, cx + 14, cy, cx, cy + 12, cx, cy + 12, cx - 14, cy, cx - 14, cy], b);
    }
  }).edge(s, 7);
  for (let k = 0; k < w; k += 12) o.line([x + 4 + k, y + h, x + 4 + k, y + h + 15], 4, [1, 0.6]);
};
const STALL_LIGHTS = grid(-250, -486, 4, 1, 64, 80, 146, 0);
const stalls = [
  (o: Pen): void => {
    o.wall(-330, -540, 660, 542, SAND).dome(-170, -536, 120, 96, SEAWEED, 26).dome(170, -536, 120, 96, SEAWEED, 26);
    o.panes(STALL_LIGHTS, PAPER);
    o.flat(quad(-306, -310, 612, 300), DARK);
    [-292, -176, -60, 56, 172].forEach((x, i) => rug(o, x, -306, 104, 176 + (i % 2) * 46, i));
  },
  (o: Pen): void => {
    for (let i = 0; i < 8; i++) o.block([-292 + i * 76, -8, -296 + i * 76, -52, -262 + i * 76, -112 + (i % 3) * 10, -228 + i * 76, -52, -232 + i * 76, -8], [SUNFLOWER, TOMATO, RUST, LAGOON][i % 4]!, { w: 6, shade: 0.5 });
    o.box(-316, -42, 632, 44, BRICK, { shade: 0.3 }).edge(quad(-306, -310, 612, 312));
    o.awning(-326, -392, 652, 96, 12, TOMATO, PAPER);
  },
];
const LAMPS = [SUNFLOWER, LAGOON, PINK, TOMATO];
const lamp = (c: number) => (o: Pen): void => {
  o.block([-9, 0, 9, 0, 30, 22, 38, 46, 24, 74, 0, 86, -24, 74, -38, 46, -30, 22], c, { w: 7, shade: 0.3 });
  for (const [x, y] of [[0, 24], [-18, 44], [18, 44], [0, 62]] as const) o.flat([x, y - 9, x + 8, y, x, y + 9, x - 8, y], PAPER);
  o.line([0, 86, 0, 106], 6, [1, 0.4]);
};
const pots = (o: Pen): void => {
  o.block(ell(0, -46, 62, 50), APRICOT, { shade: 0.5 }).box(-34, -112, 68, 22, APRICOT, { shade: 0.2 }).line([-58, -56, -84, -40, -72, -14], 11, [1, 1]);
  o.block(ell(128, -34, 46, 38), LAGOON, { shade: 0.5 }).box(104, -88, 48, 18, LAGOON, { w: 7, shade: 0.2 }).block(ell(66, -132, 40, 30), SUNFLOWER, { shade: 0.5 }).box(46, -178, 40, 16, SUNFLOWER, { w: 7, shade: 0 });
};

export const bazaar: Place = {
  id: 'bazaar', name: 'YARISI SENDEN',
  art: {
    gate: { box: [-460, -984, 460, 14], draw: gate, lights: GATE_LIGHTS },
    stalls: { box: [-346, -668, 346, 14], draw: stalls, lights: STALL_LIGHTS },
    ...Object.fromEntries(LAMPS.map((c, i) => [`lamp${i}`, { box: [-46, -6, 46, 112] as const, draw: lamp(c) }])),
    carpet: { box: [-150, -46, 150, 40], draw: (o) => {
      o.block([-132, -4, -120, -22, -70, -6, 0, -16, 70, -28, 124, -12, 136, -20, 122, 6, 70, -6, 0, 8, -70, 16, -118, 2], TOMATO, { shade: 0.3 }).line([-112, -8, -66, 5, 0, -4, 70, -17, 118, -4], 6, [1, 1], SUNFLOWER);
      for (const k of [-1, 1]) for (let i = 0; i < 4; i++) o.line([k * 130, -10 + i * 5, k * 146, -14 + i * 9], 4, [1, 0.4]);
    } },
    seller: { box: [-52, -124, 60, 6], draw: (o) => {
      // Somebody small under a large turban of lamps, still selling.
      o.block([-34, 2, -36, -34, -22, -62, 22, -62, 36, -34, 34, 2], LAGOON, { w: 7, shade: 0.4 }).block(ell(0, -74, 28, 26), mix(PINK, SUNFLOWER, 0.35), { w: 7, shade: 0.2 }).block([-32, -84, -30, -104, 0, -116, 30, -104, 32, -84], TOMATO, { w: 7, shade: 0.3 });
      o.line([-24, -62, -6, -66, 8, -62, 26, -68], 11, [0.4, 0.4]).flat(ell(8, -78, 4), DARK).flat(ell(-8, -78, 4), DARK).line([30, -40, 50, -58], 9, [1, 0.8]);
    } },
    pots: { box: [-100, -196, 190, 12], shade: 130, draw: pots },
    stack: { box: [-280, -270, 280, 40], draw: (o) => {
      for (let i = 0; i < 4; i++) {
        const [x, y, w] = [-200 + (i % 2) * 34, -8 - i * 62, 360 - i * 34];
        o.p.fill(rrect(x - 10, y - 38, w + 20, 76, 34), DARK, { slip: 0 });
        o.flat(rrect(x, y - 28, w, 56, 26), [WINE, BRICK][i % 2]!).line([x + 20, y - 12, x + w - 70, y - 12], 7, [0.6, 0.6], APRICOT);
        o.p.line(ell(x + w - 26, y, 20, 24), 6, { closed: true }).line(ell(x + w - 26, y, 9, 11), 5, { closed: true });
      }
    } },
  },
  row: [{ pic: 'stalls', x: -850 }, { pic: 'gate', x: 0 }, { pic: 'stalls', x: 800 }, { pic: 'stalls', x: 1490, flip: true }, { pic: 'gate', x: 2320, s: 0.82 }, { pic: 'stalls', x: 3050 }],
  walk: [{ pic: 'pots', x: 520 }],
  near: [{ pic: 'stack', x: 0.09 }],
  live(w) {
    // Lamps in the arch, each with its own swing.
    for (let i = 0; i < 7; i++) {
      const x = -126 + i * 42;
      const long = 60 + 70 * Math.sin((i / 6) * Math.PI) - (i % 2) * 34;
      const top = -500 + 160 * Math.abs(i / 3 - 1) ** 1.6;
      const a = 0.09 * wave(w.time * 0.32 + i * 0.21) + 0.5 * w.wind * 0.3 + 0.6 * w.poke.burst * Math.sin(w.time * 9 + i);
      const [ex, ey] = [x + Math.sin(a) * -long, top + Math.cos(a) * long];
      w.cord([x, top, ex, ey], 2.4);
      const o = { rot: a, sx: 0.86 };
      if (w.lit(i / 7)) w.glow(`lamp${i % 4}`, ex, ey, o);
      else w.put(`lamp${i % 4}`, ex, ey, o);
    }
  },
  liveWalk(w) {
    // A carpet goes by with its owner. It does so whenever a price was too good.
    const { memo: m } = w;
    m.fly = (m.fly ?? 0.55) + w.dt / 11 + (w.poke.pay > 0.9 ? w.dt * 0.1 : 0);
    if (w.gone > 0.92 && m.fly % 1 < 0.05) return;
    const p = m.fly % 1;
    const x = lerp(-1300, 3000, p);
    const y = -560 + 70 * wave(p * 3) - 60 * w.poke.pop;
    const rot = -0.1 * Math.cos(p * 3 * Math.PI * 2);
    w.put('carpet', x, y, { rot, sx: 1.7, sy: 1.7 * (1 + 0.14 * wave(w.time * 1.3)) });
    w.put('seller', x + 10, y - 22, { rot, sx: 1.6 });
  },
};

// ------------------------------------------------------------------------------------------------------------- wedding street

const HALL_LIGHTS: Light[] = [...grid(-330, -650, 3, 1, 64, 96, 100, 0), ...grid(66, -650, 3, 1, 64, 96, 100, 0)];
const heart = (x: number, y: number, r: number): number[] => [x, y + r * 0.95, x, y + r * 0.95, x - r * 0.86, y + r * 0.1, x - r * 0.94, y - r * 0.5, x - r * 0.5, y - r * 0.86, x, y - r * 0.4, x, y - r * 0.4, x + r * 0.5, y - r * 0.86, x + r * 0.94, y - r * 0.5, x + r * 0.86, y + r * 0.1];
const hall = [
  (o: Pen): void => {
    // A shop like a cake, icing included.
    o.wall(-280, -930, 560, 210, BLUSH).wall(-390, -730, 780, 300, mix(PINK, PAPER, 0.2)).wall(-460, -440, 920, 442, BLUSH);
    for (const [w, y] of [[300, -930], [410, -730], [480, -440]] as const) {
      const n = Math.round(w / 34);
      const s = [-w, y - 34, -w, y - 34, w, y - 34, w, y - 34];
      for (let i = n; i >= 0; i--) s.push(-w + ((2 * w) / n) * i, y + (i % 2 ? 8 : 40), -w + ((2 * w) / n) * (i - 0.5), y + 14);
      o.block(s, PAPER, { shade: 0.3 });
    }
  },
  (o: Pen): void => {
    o.panes(HALL_LIGHTS, PAPER);
    o.block(heart(0, -1024, 104), TOMATO, { shade: 0.5 }).p.line(heart(0, -1020, 74), 9, { closed: true, press: 0, color: PAPER });
    o.sign(0, -824, 440, 116, 'GELİNLİK', TOMATO, PAPER);
    // The window, in which they stand since spring.
    const glass = quad(-390, -374, 460, 316);
    o.flat(glass, mix(SUNFLOWER, PAPER, 0.35)).p.tone(glass, mix(SUNFLOWER, TOMATO, 0.4), (_x, y) => 0.55 * Math.max(0, (y + 200) / 150), { slip: 0 });
    for (const k of [0, 1]) o.block(k ? [80, -384, 80, -384, -60, -384, -60, -384, 10, -330, 52, -240, 80, -220, 80, -220] : [-400, -384, -400, -384, -260, -384, -260, -384, -330, -330, -372, -240, -400, -220, -400, -220], TOMATO, { w: 7, shade: 0.5 });
    o.edge(glass, 11).box(-410, -62, 500, 30, PAPER, { shade: 0 });
  },
  (o: Pen): void => {
    o.block([130, 2, 130, 2, 130, -260, 170, -330, 250, -352, 330, -330, 370, -260, 370, 2, 370, 2], TOMATO, { shade: 0.4 }).block([164, 2, 164, 2, 164, -240, 196, -294, 250, -310, 304, -294, 336, -240, 336, 2, 336, 2], DARK, { shade: 0 }).line([250, -306, 250, 0], 6, [1, 1], PINK);
    o.sign(-160, -404, 330, 50, 'AĞLAMAK SERBEST', PAPER, TOMATO, { font: 'Tabela Text', size: 0.54 });
  },
];
const bride = (o: Pen): void => {
  o.block([-26, -148, 0, -156, 26, -148, 22, -104, 88, -4, 88, 4, -88, 4, -88, -4, -22, -104], PAPER, { w: 8, shade: 0.4 });
  for (let i = 0; i < 4; i++) o.line([-66 + i * 40, -20 - (i % 2) * 14, -46 + i * 40, -10 - (i % 2) * 14, -30 + i * 40, -22 - (i % 2) * 14], 5, [0.4, 0.4], PINK);
  o.block([-30, -178, -40, -214, -14, -244, 20, -240, 38, -214, 40, -120, 58, -60, 34, -96, 24, -168], mix(PAPER, PINK, 0.3), { w: 7, shade: 0.2 });
  o.block(ell(-4, -190, 27, 31), mix(PINK, PAPER, 0.3), { w: 7, shade: 0.2 });
  // Eyes shut, lips ready.
  o.line([-22, -194, -14, -189, -6, -194], 5, [0.6, 0.6]).flat(ell(-29, -180, 7, 5), TOMATO);
};
const groom = (o: Pen): void => {
  o.block([-46, 4, -46, 4, -52, -130, -24, -156, 24, -156, 52, -130, 46, 4, 46, 4], LINE, { w: 8, shade: 0 }).flat(poly(-13, -154, 13, -154, 0, -90), PAPER).flat(poly(-15, -150, 0, -140, -15, -130), TOMATO).flat(poly(15, -150, 0, -140, 15, -130), TOMATO);
  o.block(ell(2, -190, 27, 31), mix(PINK, SUNFLOWER, 0.4), { w: 7, shade: 0.2 }).line([6, -194, 14, -189, 22, -194], 5, [0.6, 0.6]).line([10, -176, 24, -180, 36, -174], 10, [0.4, 0.4]).flat(ell(32, -180, 6, 5), TOMATO);
  o.block([-34, -210, -34, -210, -26, -218, -24, -262, -24, -262, 28, -262, 28, -262, 30, -218, 38, -210, 38, -210], LINE, { w: 6, shade: 0 }).line([-24, -222, 28, -222], 7, [1, 1], TOMATO);
};
const SALON: Light[] = [...grid(-268, -420, 4, 2, 58, 82, 156, 128)];
const salon = [
  (o: Pen): void => { o.wall(-320, -560, 640, 562, ROSE).box(-346, -590, 692, 40, CREAM, { shade: 0.2 }).panes(SALON, PAPER); },
  (o: Pen): void => {
    o.box(-320, -166, 640, 30, CREAM, { shade: 0.2 }).block(pointed(88, 160), DARK, { shade: 0 }).sign(0, -500, 480, 84, 'DÜĞÜN SALONU', SUNFLOWER, TOMATO);
    for (const x of [-226, 226]) { o.box(x - 44, -52, 88, 54, TOMATO, { w: 7, shade: 0.3 }).block(lumps(x, -98, 74, 58, 9, x), LAGOON, { shade: 0.5 }); for (let i = 0; i < 6; i++) o.block(ell(x - 46 + i * 18, -104 + (i % 3) * 18 - 14, 12), i % 2 ? PAPER : PINK, { w: 4, shade: 0 }); }
  },
];

export const wedding: Place = {
  id: 'wedding-street', name: 'GELİN ÇIKTI',
  art: {
    hall: { box: [-500, -1140, 500, 14], draw: hall, lights: HALL_LIGHTS },
    salon: { box: [-360, -606, 360, 14], draw: salon, lights: SALON },
    bride: { box: [-100, -256, 100, 14], draw: bride },
    groom: { box: [-64, -274, 64, 14], draw: groom },
    kiss: { box: [-34, -34, 34, 38], draw: (o) => void o.block(heart(0, 0, 26), TOMATO, { w: 6, shade: 0.3 }).line([-14, -10, -9, -14], 5, [0.5, 0.5], PAPER) },
    bulb: { box: [-20, -16, 20, 40], draw: (o) => void o.box(-8, -12, 16, 14, WINE, { w: 5, shade: 0 }).block([-10, 0, 10, 0, 15, 18, 0, 32, -15, 18], SUNFLOWER, { w: 5, shade: 0.2 }).flat(ell(-4, 14, 5), PAPER) },
    dead: { box: [-20, -16, 20, 40], draw: (o) => void o.box(-8, -12, 16, 14, WINE, { w: 5, shade: 0 }).block([-10, 0, 10, 0, 15, 18, 0, 32, -15, 18], mix(WINE, PINK, 0.3), { w: 5, shade: 0.2 }) },
    balloons: { box: [-110, -420, 110, 12], shade: 40, draw: (o) => {
      for (const [x, y] of [[-52, -330], [50, -320], [0, -366], [-20, -270], [60, -250]] as const) o.line([x, y, x * 0.3, -150, 0, -20], 4, [1, 1]);
      for (const [x, y, c] of [[-58, -300, TOMATO], [54, -276, PAPER], [2, -262, SUNFLOWER], [-6, -362, PINK], [62, -354, TOMATO]] as const) o.block([x, y + 44, x - 34, y + 12, x - 30, y - 28, x, y - 42, x + 30, y - 28, x + 34, y + 12], c, { w: 7, shade: 0.4 }).line([x - 14, y - 16, x - 6, y - 24], 6, [0.5, 0.5], PAPER);
      o.box(-24, -34, 48, 36, LAGOON, { w: 7, shade: 0.3 });
    } },
    cake: { box: [-250, -300, 250, 40], draw: (o) => {
      for (const [w, y, h] of [[210, -90, 140], [140, -190, 110], [74, -262, 80]] as const) {
        o.p.fill(quad(-w - 10, y - 8, w * 2 + 20, h + 20), DARK, { slip: 0 });
        o.flat(quad(-w, y, w * 2, h), WINE);
        for (let x = -w + 14; x < w; x += 40) o.p.line(arc(x + 8, y - 2, 20, 26, 0.2, 2.94, 7), 12, { color: ROSE, ends: [0.6, 0.6] });
      }
    } },
  },
  row: [{ pic: 'salon', x: -900 }, { pic: 'hall', x: 0 }, { pic: 'salon', x: 860 }, { pic: 'hall', x: 1720, s: 0.8 }, { pic: 'salon', x: 2480 }, { pic: 'hall', x: 3300, s: 0.9 }],
  walk: [{ pic: 'balloons', x: 540 }],
  near: [{ pic: 'cake', x: 0.09 }],
  live(w) {
    // They have been waiting for this since spring: a little nearer, a little nearer. Then somebody looks.
    const m = w.memo;
    const seen = Math.max(w.poke.honk, w.poke.burst, w.poke.pop * 0.6) > 0.3;
    m.near = seen ? Math.max(0, (m.near ?? 0) - w.dt * 6) : Math.min(1, (m.near ?? 0) + w.dt / 5);
    if (m.near >= 1) m.joy = Math.min(2.4, (m.joy ?? 0) + w.dt);
    else m.joy = 0;
    if (m.joy >= 2.4) m.near = 0;
    const k = m.near * m.near;
    const lean = 0.19 * clamp01((k - 0.6) / 0.4);
    if (w.gone < 0.98) {
      // On top of the cake, where such couples stand, with the heart between them.
      w.put('groom', lerp(-226, -132, k), -958, { rot: lean, sx: 0.98 });
      w.put('bride', -30, -66, { sx: 0.98 });
      w.put('bride', lerp(226, 132, k), -958, { rot: -lean, sx: 0.98 });
      // In the other windows it is over, or has not begun.
      w.put('bride', 1720 - 190, -53, { sx: 0.78 });
      w.put('groom', 3300 - 100, -60, { sx: -0.88, sy: 0.88 });
      for (let i = 0; i < 3; i++) {
        const p = clamp01((m.joy - 0.25 - i * 0.4) / 1.2);
        if (p > 0 && p < 1) w.glow('kiss', 34 * wave(p + i * 0.3), -1230 - 190 * p, { sx: 0.9 * Math.min(1, p * 6) * Math.min(1, (1 - p) * 4) });
      }
    }
    // Garlands from roof to roof, a bulb for each guest. They blink in turn, a bar long.
    for (const [x0, y0, x1, y1, n, id] of [[-1230, -640, -470, -720, 9, 0], [470, -720, 1190, -640, 9, 1], [1190, -640, 2120, -600, 11, 2]] as const) {
      const pts: number[] = [];
      for (let i = 0; i <= n; i++) pts.push(lerp(x0, x1, i / n), lerp(y0, y1, i / n) + 110 * Math.sin((i / n) * Math.PI) + 9 * wave(w.time * 0.4 + i * 0.13));
      w.cord(pts, 2.6);
      for (let i = 1; i < n; i++) {
        const on = w.lit(((i * 5 + id * 3) % 11) / 11) && (i + Math.floor(w.time * 2.4)) % 3 !== 0;
        (on ? w.glow : w.put)(on ? 'bulb' : 'dead', pts[i * 2]!, pts[i * 2 + 1]! + 8, { sx: 1.25, rot: 0.1 * wave(w.time * 0.5 + i) });
      }
    }
  },
};

// ---------------------------------------------------------------------------------------------------------------- the campus

const CAMPUS_LIGHTS: Light[] = [...grid(-420, -430, 3, 2, 70, 104, 98, 178), ...grid(154, -430, 3, 2, 70, 104, 98, 178)];
const college = [
  (o: Pen): void => {
    o.wall(-470, -480, 940, 482, SAND);
    for (const x of [-300, 300]) o.tiles(x - 200, -476, 400, 96, 60, BRICK);
    o.panes(CAMPUS_LIGHTS, PAPER);
  },
  (o: Pen): void => {
    // The tower: the clock stopped during a lecture on time.
    o.wall(-122, -900, 244, 902, CREAM).block(poly(-150, -894, 0, -1080, 150, -894), SEAWEED, { shade: 0.6 }).line([0, -1080, 0, -1150], 9, [1, 0.5]);
    o.block(ell(0, -770, 88), PAPER, { w: 12, shade: 0.25 });
    for (let i = 0; i < 12; i++) o.line([Math.cos(i * 0.5236) * 74, -770 + Math.sin(i * 0.5236) * 74, Math.cos(i * 0.5236) * (i % 3 ? 64 : 54), -770 + Math.sin(i * 0.5236) * (i % 3 ? 64 : 54)], 7, [1, 1]);
    o.line([0, -770, -30, -724], 13, [1, 0.6]).line([0, -770, 56, -786], 9, [1, 0.6]).flat(ell(0, -770, 10), TOMATO);
  },
  (o: Pen): void => {
    for (let i = 0; i < 4; i++) o.box(-176 + i * 14, -14 - i * 14, 352 - i * 28, 16, CREAM, { w: 6, shade: 0 });
    o.block([-70, -56, -70, -56, -70, -240, 0, -310, 70, -240, 70, -56, 70, -56], DARK, { shade: 0 }).line([0, -300, 0, -60], 6, [1, 1], APRICOT);
    o.columns(-104, 104, 4, -390, -56, 16, PAPER).block(poly(-150, -386, 0, -478, 150, -386), CREAM, { shade: 0.3 });
    o.sign(0, -588, 214, 62, 'KAMPÜS', TOMATO, PAPER).sign(0, -346, 232, 46, 'SESSİZ OLUNUZ', PAPER, TOMATO, { font: 'Tabela Text', size: 0.58 });
  },
];
const LIB: Light[] = grid(-250, -392, 3, 1, 128, 250, 186, 0);
const library = [
  (o: Pen): void => {
    o.wall(-310, -470, 620, 472, BRICK).box(-336, -506, 672, 44, SAND, { shade: 0.2 });
    // Books up to the ceiling. Nobody has reached the upper ones.
    for (const [x, y, w, h] of LIB) o.flat(quad(x, y, w, h), DARK).edge(quad(x, y, w, h), 11);
  },
  (o: Pen): void => {
    for (const [x, y, w] of LIB) for (let r = 0; r < 4; r++) {
      const c = [TOMATO, SUNFLOWER, LAGOON, PINK, PAPER, APRICOT];
      for (let i = 0; i < 7; i++) if ((i * 3 + r * 5) % 11 !== 4) o.block(quad(x + 8 + i * 16, y + 14 + r * 60 + ((i * 7) % 3) * 4, 13, 44 - ((i * 7) % 3) * 4), c[(i + r * 2) % 6]!, { w: 4, shade: 0, slip: 0.4 });
      o.line([x, y + 60 + r * 60, x + w, y + 60 + r * 60], 7, [1, 1]);
    }
    o.sign(0, -556, 420, 78, 'KÜTÜPHANE', SEAWEED, SUNFLOWER);
  },
];
const statue = [
  (o: Pen): void => {
    o.box(-150, -190, 300, 194, CREAM, { shade: 0.5 }).box(-172, -212, 344, 30, PAPER, { shade: 0 }).sign(0, -104, 236, 62, 'KURUCUMUZ', SAND, WINE, { size: 0.5 });
    // The founder in his chair, with the book that did it.
    const c = LAGOON;
    o.block([-120, -210, -120, -210, -124, -420, -92, -452, -60, -420, -60, -290, 88, -290, 100, -210, 100, -210], SEAWEED, { shade: 0.4 });
    o.block([-70, -230, -78, -340, -50, -410, 10, -416, 52, -380, 60, -310, 120, -296, 130, -214, 92, -214, 80, -250, 0, -244], c, { shade: 0.5 });
    o.block([30, -330, 30, -330, 92, -352, 92, -352, 150, -320, 150, -320, 92, -300, 92, -300], PAPER, { w: 7, shade: 0.2 }).line([92, -350, 92, -302], 5, [1, 1]);
  },
];
const sleeper = (o: Pen): void => {
  o.block([-46, 6, -56, -30, -44, -74, 0, -92, 44, -74, 54, -30, 40, 8, 0, 20], LAGOON, { shade: 0.5 });
  o.block([-54, -44, -50, -86, 0, -106, 48, -86, 52, -58, 20, -72, -20, -70], SEAWEED, { w: 7, shade: 0.3 });
  o.block([2, -34, 22, -30, 26, -10, 8, -2, -8, -10], SEAWEED, { w: 7, shade: 0.2 });
  for (const x of [-22, 28]) o.line([x - 13, -40, x, -33, x + 13, -40], 6, [0.6, 0.6]);
  o.block([-26, 2, 0, -6, 32, 2, 30, 34, 4, 52, -22, 32], SEAWEED, { w: 7, shade: 0.3 });
};

export const campus: Place = {
  id: 'campus', name: 'FİNAL HAFTASI',
  art: {
    college: { box: [-486, -1164, 486, 14], draw: college, lights: CAMPUS_LIGHTS },
    library: { box: [-350, -604, 350, 14], draw: library },
    statue: { box: [-184, -470, 184, 14], draw: statue },
    sleeper: { box: [-68, -116, 66, 62], draw: sleeper },
    zed: { box: [-36, -46, 38, 14], draw: (o) => void o.text('Z', 0, 6, 62, 90, PAPER, { shadow: 5, ink: DARK }) },
    sheet: { box: [-44, -26, 48, 26], draw: (o) => void o.block(poly(-38, -12, 42, 0, -28, 20, -16, 2), PAPER, { w: 6, shade: 0.2 }).line([-16, 2, 40, 0], 4, [1, 1]) },
    oak: { box: [-240, -560, 240, 12], draw: (o) => {
      o.block([-34, 4, -34, 4, -20, -200, -60, -300, 0, -260, 56, -310, 24, -200, 36, 4, 36, 4], WINE, { shade: 0.5 });
      for (const [x, y, r] of [[-120, -330, 100], [120, -330, 100], [0, -420, 134]] as const) o.block(lumps(x, y, r, r * 0.8, 9, x), RUST, { shade: 0.6 });
      for (let i = 0; i < 12; i++) o.flat(ell(Math.cos(i * 2.4) * 36 * Math.sqrt(i), -390 + Math.sin(i * 2.4) * 24 * Math.sqrt(i), 10), i % 2 ? SUNFLOWER : TOMATO);
    } },
    books: { box: [-230, -240, 230, 40], draw: (o) => {
      for (let i = 0; i < 4; i++) {
        const [x, w, y] = [-170 + [0, 30, -14, 44][i]!, 320 - i * 26, 20 - i * 56];
        o.p.fill(rrect(x - 9, y - 58, w + 18, 66, 10), DARK, { slip: 0 });
        o.flat(rrect(x, y - 50, w, 50, 8), [WINE, BRICK, mix(WINE, SEAWEED, 0.5), WINE][i]!).flat(quad(x + w - 40, y - 42, 34, 34), mix(PINK, WINE, 0.4)).line([x + 24, y - 25, x + w - 90, y - 25], 7, [0.6, 0.6], APRICOT);
      }
    } },
  },
  row: [{ pic: 'library', x: -920 }, { pic: 'oak', x: -560 }, { pic: 'college', x: 60 }, { pic: 'statue', x: -330, y: 6 }, { pic: 'oak', x: 690 }, { pic: 'library', x: 1160 }, { pic: 'oak', x: 1640 }, { pic: 'college', x: 2220, s: 0.84 }, { pic: 'library', x: 2960 }],
  near: [{ pic: 'books', x: 0.08 }],
  live(w) {
    // From the windows come answers, folded.
    for (let i = 0; i < 3; i++) {
      if (!w.lit(i / 3)) continue;
      const p = round(w.time + i * 3.7, 9);
      if (p > 0.6) continue;
      const q = p / 0.6;
      w.put('sheet', 200 + i * 90 + 900 * q * (i % 2 ? 1 : -1) * (i === 2 ? 0.7 : 1), -420 - 260 * Math.sin(q * 2.5) + 380 * q * q, { rot: (i % 2 ? 1 : -1) * (0.7 * q - 0.45 + 0.1 * wave(q * 3)), sx: (i % 2 ? 1 : -1) * 0.95, sy: 0.95 });
    }
    // The founder sleeps as well. A horn wakes him, for as long as it lasts.
    const m = w.memo;
    const loud = Math.max(w.poke.honk, w.poke.burst);
    m.up = Math.max(loud > 0.4 ? 1 : 0, (m.up ?? 0) - w.dt * 0.8);
    const b = w.time / 3.4;
    w.put('sleeper', -336, -440 + 10 * (1 - m.up) + 7 * wave(b), { rot: 0.24 * (1 - m.up) + 0.04 * wave(b), sx: 1.12 });
    if (m.up < 0.2) for (let i = 0; i < 3; i++) {
      const p = round(b + i / 3, 1);
      w.put('zed', -270 + 100 * p + 16 * wave(p * 1.5), -520 - 190 * p, { rot: 0.3 * wave(p), sx: (0.4 + 0.9 * p) * Math.min(1, (1 - p) * 5) });
    }
  },
};
