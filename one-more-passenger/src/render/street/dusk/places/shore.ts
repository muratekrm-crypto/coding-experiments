import { ell, grid, poly, quad, rrect, type Pen } from '../pen.ts';
import { APRICOT, BLUSH, BRICK, CREAM, DARK, LAGOON, mix, PAPER, PINK, ROSE, RUST, SAND, SEAWEED, SUNFLOWER, TOMATO, WINE } from '../colors.ts';
import { clamp01, lerp, type Place, round, wave } from '../place.ts';
import { lumps } from '../../kit.ts';

// ------------------------------------------------------------------------------------------------------------ the waterfront

const PIER_LIGHTS = [...grid(-330, -300, 4, 1, 62, 96, 88, 0), ...grid(70, -300, 4, 1, 62, 96, 88, 0), ...grid(-300, -462, 3, 1, 50, 66, 92, 0), ...grid(108, -462, 3, 1, 50, 66, 92, 0)];
/** The old landing stage, with a clock that goes by the ferry. */
const terminal = [
  (o: Pen): void => {
    // Piles in the water.
    for (let x = -390; x <= 390; x += 65) o.line([x, -70, x, 40], 20, [1, 1]).line([x - 3, -70, x - 3, 40], 7, [1, 1], RUST);
    o.box(-440, -104, 880, 40, SAND, { shade: 0.4 });
    o.wall(-380, -340, 760, 238, CREAM);
    for (const x of [-380, 380]) o.box(x - 14, -344, 28, 242, BLUSH, { w: 7, shade: 0.3 });
    // The gate in the middle.
    const gate = [-46, -104, -46, -104, -46, -250, -30, -286, 0, -300, 30, -286, 46, -250, 46, -104, 46, -104];
    o.block(gate, DARK, { shade: 0 }).line([0, -290, 0, -110], 5, [1, 1], BLUSH);
  },
  (o: Pen): void => {
    o.tiles(-430, -336, 860, 74, 60, BRICK);
    o.wall(-336, -486, 672, 118, SAND);
    o.tiles(-376, -482, 752, 80, 70, BRICK);
    // The tower with the clock.
    o.wall(-74, -668, 148, 210, CREAM).block(poly(-104, -662, 0, -772, 104, -662), BRICK, { shade: 0.6 });
    o.line([0, -772, 0, -850], 9, [1, 0.6]).flat(poly(4, -846, 70, -826, 4, -802), TOMATO).line(poly(4, -846, 70, -826, 4, -802), 6, [1, 1]);
    o.block(ell(0, -590, 54), PAPER, { w: 10, shade: 0.2 });
    for (let i = 0; i < 12; i++) o.line([Math.cos(i * 0.5236) * 44, -590 + Math.sin(i * 0.5236) * 44, Math.cos(i * 0.5236) * 36, -590 + Math.sin(i * 0.5236) * 36], 5, [1, 1]);
  },
  (o: Pen): void => {
    o.panes(PIER_LIGHTS, PAPER);
    o.sign(0, -378, 360, 76, 'İSKELE', TOMATO, PAPER);
    for (const x of [-420, 420]) o.line([x, -104, x, -190], 9, [1, 1]).block(ell(x, -206, 22), SUNFLOWER, { w: 7, shade: 0.3 });
  },
];

const lighthouse = (o: Pen): void => {
  o.block([-150, 24, -150, 24, -118, -34, -40, -64, 60, -56, 130, -20, 156, 24, 156, 24], WINE, { shade: 0.5 });
  const shaft = poly(-62, -50, -40, -640, 40, -640, 62, -50);
  o.flat(shaft, CREAM).within(shaft, () => { for (let k = 0; k < 3; k++) o.flat(quad(-90, -210 - k * 190, 180, 92), TOMATO); });
  o.p.tone(shaft, mix(TOMATO, WINE, 0.4), (x) => 0.7 * Math.max(0, (x + 4) / 56), { slip: 0 });
  o.edge(shaft).box(-66, -664, 132, 26, BRICK, { shade: 0 });
  for (let x = -60; x <= 60; x += 20) o.line([x, -664, x, -700], 5, [1, 1]);
  o.line([-66, -702, 66, -702], 8, [1, 1]);
  // It has an eye, and it is tired.
  o.box(-44, -768, 88, 100, DARK, { shade: 0 }).block(poly(-60, -764, 0, -830, 60, -764), TOMATO, { shade: 0.5 }).flat(ell(0, -840, 12), SUNFLOWER).p.line(ell(0, -840, 12), 6, { closed: true });
};

const boat = (o: Pen): void => {
  o.line([-10, -40, -10, -420], 11, [1, 0.6]).line([-10, -410, -190, -90], 4, [1, 1]).line([-10, -410, 210, -96], 4, [1, 1]);
  // Pennants, and the washing of the skipper.
  for (let i = 1; i < 7; i++) {
    const t = i / 7;
    const [x, y] = [lerp(-10, 210, t), lerp(-410, -96, t)];
    o.block(poly(x - 15, y - 12, x + 13, y + 14, x - 20, y + 32), [TOMATO, PAPER, PINK][i % 3]!, { w: 4, shade: 0 });
  }
  o.wall(20, -178, 130, 100, CREAM).tiles(8, -174, 154, 30, 14, BRICK).flat(quad(42, -152, 38, 34), SUNFLOWER).edge(quad(42, -152, 38, 34), 6);
  const hull = [-236, -112, -236, -112, -120, -84, 90, -80, 226, -108, 226, -108, 180, 16, 180, 16, -150, 20, -150, 20, -206, -40];
  o.flat(hull, LAGOON).within(hull, () => o.flat(quad(-260, -76, 520, 22), PAPER).flat(quad(-260, -14, 520, 60), TOMATO));
  o.p.tone(hull, SEAWEED, (_x, y) => 0.7 * Math.max(0, (y + 80) / 100), { slip: 0 });
  o.edge(hull, 10).line([-214, -58, -196, -64, -176, -58], 7, [0.5, 0.5]).flat(ell(-196, -52, 7, 9), DARK);
};

const gullBody = (o: Pen): void => {
  for (const x of [-6, 10]) o.line([x, -22, x, 0], 5, [1, 1], SUNFLOWER);
  o.block([-62, -44, -36, -66, 0, -84, 22, -80, 34, -54, 22, -26, -6, -18, -34, -26], PAPER, { w: 7, shade: 0.35 });
  o.block([-78, -48, -48, -66, -8, -66, 8, -46, -14, -34, -46, -36], mix(PAPER, WINE, 0.4), { w: 6, shade: 0 });
};
const gullHead = (open: boolean) => (o: Pen): void => {
  o.block(ell(0, -14, 24, 22), PAPER, { w: 7, shade: 0.2 });
  if (open) o.block(poly(14, -26, 58, -44, 20, -14), SUNFLOWER, { w: 5, shade: 0 }).block(poly(18, -12, 52, 10, 12, 2), SUNFLOWER, { w: 5, shade: 0 });
  else o.block([16, -22, 40, -18, 56, -4, 48, -2, 18, -6], SUNFLOWER, { w: 5, shade: 0 });
  o.flat(ell(5, -18, 6.5), DARK).line([-7, -31, 14, -27], 6, [0.6, 0.6]);
  // The captain among them.
  if (!open) o.block([-26, -30, -22, -46, 0, -54, 20, -46, 26, -32], WINE, { w: 5, shade: 0 }).flat(quad(-24, -36, 48, 8), SUNFLOWER);
};

export const pier: Place = {
  id: 'pier', name: 'SON VAPUR', water: true,
  art: {
    terminal: { box: [-460, -870, 460, 50], draw: terminal, lights: PIER_LIGHTS },
    lighthouse: { box: [-160, -860, 170, 34], draw: lighthouse },
    boat: { box: [-250, -430, 240, 30], draw: boat, lights: [[42, -152, 38, 34]] },
    hand: { box: [-8, -46, 8, 8], draw: (o) => void o.line([0, 4, 0, -40], 9, [1, 0.6]) },
    gull: { box: [-84, -92, 44, 8], draw: gullBody },
    gull0: { box: [-36, -62, 66, 18], draw: gullHead(false) },
    gull1: { box: [-36, -50, 66, 18], draw: gullHead(true) },
    lens: { box: [-34, -34, 34, 34], draw: (o) => void o.block(ell(0, 0, 25), SUNFLOWER, { w: 7, shade: 0 }).flat(ell(-7, -7, 9), PAPER) },
    bollard: { box: [-60, -110, 60, 14], shade: 62, draw: (o) => void o.block([-34, 6, -34, 6, -26, -62, 26, -62, 34, 6, 34, 6], WINE, { shade: 0.5 }).block(rrect(-42, -92, 84, 34, 15), WINE, { shade: 0.4 }) },
    ropes: { box: [-300, -260, 320, 30], draw: (o) => {
      o.p.fill([-150, 40, -150, 40, -110, -150, 110, -150, 150, 40, 150, 40], DARK, { slip: 0 }).fill(rrect(-170, -240, 340, 110, 44), DARK, { slip: 0 });
      o.line([-300, -20, -170, -70, -60, -86, 60, -84, 180, -50, 320, 20], 46, [1, 1], RUST).line([-300, -24, -170, -76, -60, -92, 60, -90, 180, -56, 320, 14], 12, [1, 1], APRICOT);
      o.line([-120, -214, 40, -218], 12, [0.4, 0.2], mix(WINE, PINK, 0.4));
    } },
  },
  row: [
    { pic: 'boat', x: -960, y: -20, bob: 9 }, { pic: 'lighthouse', x: -470, y: -26 }, { pic: 'terminal', x: 90, y: -14 }, { pic: 'boat', x: 850, y: -16, bob: 9, flip: true }, { pic: 'boat', x: 1420, y: -30, bob: 8, s: 0.8 },
    { pic: 'lighthouse', x: 2000, y: -30, s: 0.8 }, { pic: 'boat', x: 2500, y: -20, bob: 9 }, { pic: 'terminal', x: 3240, y: -14, s: 0.9 },
  ],
  walk: [{ pic: 'bollard', x: -560 }, { pic: 'bollard', x: 420 }],
  near: [{ pic: 'ropes', x: 0.13 }],
  live(w) {
    // The clock waits for the ferry; the lamp looks round, and shuts its eye when nobody is left to look for.
    const t = w.time;
    for (const [x, y, s] of [[90, -604, 1], [3240, -545, 0.9]] as const) {
      w.put('hand', x, y, { rot: 0.4 + t * 0.05, sx: 1.05 * s, sy: 1.05 * s });
      w.put('hand', x, y, { rot: -2.1 + 0.06 * wave(t), sx: 1.3 * s, sy: 0.72 * s });
    }
    const turn = t * 0.5;
    if (w.lit(0.5)) w.glow('lens', -470 + 24 * Math.sin(turn), -744, { sx: 0.25 + 0.75 * Math.abs(Math.cos(turn)), sy: 1 });
  },
  liveWalk(w) {
    // Two gulls on the bollards. One hoot, and both know better.
    for (const [i, x] of [-560, 420].entries()) {
      const cry = Math.max(w.poke.honk, w.poke.burst) > 0.15 || round(w.time + i * 0.9, 7.3) > 0.9;
      const hop = cry ? 6 * Math.abs(Math.sin(w.time * 16)) : 0;
      const side = i ? -1 : 1;
      w.put('gull', x, -92 - hop, { sx: 1.15 * side, sy: 1.15 });
      w.put(cry ? 'gull1' : 'gull0', x + 28 * side, -176 - hop, { sx: 1.15 * side, sy: 1.15, rot: side * (cry ? -0.35 : 0.08 * wave(w.time * 0.2 + i * 0.4)) });
    }
  },
};

// ------------------------------------------------------------------------------------------------------------ the bathhouse

const STARS = Array.from({ length: 22 }, (_, i) => {
  const ring = i < 6 ? 0 : i < 14 ? 1 : 2;
  const k = ring === 0 ? i / 5 : ring === 1 ? (i - 6) / 7 : (i - 14) / 7;
  const a = Math.PI * (0.16 + 0.68 * k);
  const r = [0.4, 0.64, 0.86][ring]!;
  return [Math.cos(a) * 300 * r - 17, -262 - Math.sin(a) * 270 * r - 17, 34, 34, 1] as const;
});
const bath = [
  (o: Pen): void => {
    o.dome(0, -250, 312, 316, SEAWEED, 66);
    for (const k of [-0.62, -0.3, 0.3, 0.62]) o.line([k * 306, -256, k * 250, -430 + Math.abs(k) * 60, k * 60, -556], 4, [0.8, 0.3]);
    for (const x of [-420, 420]) o.dome(x, -220, 120, 126, SEAWEED, 34);
  },
  (o: Pen): void => {
    o.panes(STARS, SAND);
    o.box(-330, -270, 660, 36, SAND, { shade: 0.3 });
    o.wall(-540, -240, 1080, 242, CREAM);
    // The door with its pointed arch and tiles.
    const arch = (k: number): number[] => [-96 * k, 2, -96 * k, 2, -96 * k, -130 * k, -60 * k, -186 * k, 0, -222 * k, 0, -222 * k, 60 * k, -186 * k, 96 * k, -130 * k, 96 * k, 2, 96 * k, 2];
    o.block(arch(1.24), LAGOON, { shade: 0.4 });
    for (let i = 0; i < 9; i++) { const a = Math.PI * (i / 8); o.flat(ell(-Math.cos(a) * 107, -128 - Math.sin(a) * 112, 10), i % 2 ? PAPER : SUNFLOWER); }
    o.block(arch(0.98), DARK, { shade: 0 });
  },
  (o: Pen): void => {
    // A towel for a door.
    const cloth = [-88, -150, -88, -150, 88, -150, 88, -150, 84, -34, 40, -24, 0, -34, -44, -24, -86, -34];
    o.flat(cloth, TOMATO).within(cloth, () => { for (let i = 0; i < 5; i++) o.flat(quad(-100, -140 + i * 26, 200, 10), i % 2 ? PAPER : SUNFLOWER); }).edge(cloth, 8);
    o.sign(-320, -150, 330, 92, 'HAMAM', TOMATO, PAPER);
    o.sign(330, -164, 250, 58, 'GİREN TERLER', PAPER, TOMATO, { font: 'Tabela Text', size: 0.5 });
    o.sign(330, -100, 250, 54, 'ÇIKAN YOK', SUNFLOWER, WINE, { font: 'Tabela Text', size: 0.56 });
  },
];
const chimney = (o: Pen): void => {
  const s = poly(-54, 4, -38, -760, 38, -760, 54, 4);
  o.block(s, BRICK, { shade: 0.6 });
  for (let i = 0; i < 13; i++) for (const k of [-0.5, 0.35]) o.line([k * 60 + (i % 2) * 14 - 14, -40 - i * 54, k * 60 + (i % 2) * 14 + 14, -40 - i * 54], 5, [0.6, 0.6]);
  o.box(-56, -790, 112, 34, WINE, { shade: 0 }).box(-52, -640, 104, 22, SAND, { w: 7, shade: 0 });
};
const LINEN = [TOMATO, SUNFLOWER, LAGOON, PINK, PAPER];
const racks = (o: Pen): void => {
  o.wall(-300, -300, 600, 302, ROSE).tiles(-330, -296, 660, 64, 40, BRICK);
  for (const x of [-280, 0, 280]) o.line([x, 0, x, -250], 13, [1, 1]);
  o.line([-290, -236, 290, -236], 9, [1, 1]);
  for (let i = 0; i < 6; i++) {
    const x = -262 + i * 91;
    const s = [x, -236, x, -236, x + 68, -236, x + 68, -236, x + 66, -72, x + 66, -72, x + 2, -66, x + 2, -66];
    const c = LINEN[i % 5]!;
    o.flat(s, c).within(s, () => { for (let k = 0; k < 5; k++) o.flat(quad(x - 6, -222 + k * 32, 80, 12), c === PAPER ? TOMATO : PAPER); }).edge(s, 7);
    for (let k = 0; k < 6; k++) o.line([x + 6 + k * 11, -68, x + 6 + k * 11, -52], 4, [1, 0.6]);
  }
};
const wood = (o: Pen): void => {
  for (let r = 0; r < 6; r++) for (let i = 0; i < 7 - r; i++) o.block(ell(-190 + i * 62 + r * 31, -32 - r * 52, 31, 29), RUST, { w: 7, shade: 0.3 }).p.line(ell(-190 + i * 62 + r * 31, -32 - r * 52, 14, 13), 4, { closed: true, color: WINE });
};

export const bathhouse: Place = {
  id: 'bathhouse', name: 'KESE KÖPÜK',
  art: {
    bath: { box: [-560, -650, 560, 14], draw: bath, lights: STARS },
    chimney: { box: [-70, -800, 70, 12], draw: chimney },
    racks: { box: [-340, -372, 340, 10], draw: racks },
    wood: { box: [-236, -330, 236, 10], draw: wood },
    clog: { box: [-60, -64, 64, 12], draw: (o) => void o.block([-50, -22, -50, -22, -46, -36, 40, -40, 54, -30, 54, -22, 54, -22, 36, -20, 36, 4, 36, 4, 16, 4, 16, 4, 14, -18, -16, -18, -18, 4, -18, 4, -38, 4, -38, 4, -40, -20], APRICOT, { w: 7, shade: 0.3 }).line([-4, -38, 8, -56, 26, -58, 34, -38], 15, [1, 1]).line([-4, -38, 8, -56, 26, -58, 34, -38], 6, [1, 1], LAGOON) },
    bubble: { box: [-40, -40, 40, 40], draw: (o) => void o.flat(ell(0, 0, 30), mix(PAPER, PINK, 0.35)).p.tone(ell(0, 0, 30), BLUSH, (_x, y) => 0.6 * Math.max(0, y / 26), { slip: 0 }).line(ell(0, 0, 30), 6, { closed: true }).line([-16, -8, -10, -17, 0, -20], 6, { color: PAPER, ends: [0.4, 0.4] }) },
    duck: { box: [-60, -90, 70, 12], draw: (o) => {
      o.block([-46, -44, -30, -36, 0, -34, 10, -46, 34, -40, 48, -16, 34, 4, -26, 4, -44, -14], SUNFLOWER, { w: 7, shade: 0.4 }).block(ell(14, -56, 26, 24), SUNFLOWER, { w: 7, shade: 0.2 });
      o.block([36, -62, 60, -56, 40, -46], TOMATO, { w: 5, shade: 0 }).flat(ell(20, -62, 5), DARK).line([-20, -18, -4, -10, 14, -20], 6, [0.5, 0.5]);
    } },
    foam: { box: [-330, -250, 330, 40], draw: (o) => {
      for (const [x, y, r] of [[-220, -20, 96], [-90, -60, 120], [80, -40, 130], [230, -10, 92]] as const) o.p.fill(lumps(x, y, r, r * 0.8, 7, x, 0.1), DARK, { slip: 0 });
      for (const [x, y, r] of [[-222, -14, 78], [-92, -50, 100], [78, -30, 110], [228, -4, 76]] as const) o.flat(lumps(x, y, r, r * 0.8, 7, x, 0.1), WINE).line([x - r * 0.6, y - r * 0.2, x - r * 0.3, y - r * 0.55, x + r * 0.1, y - r * 0.6], 11, [0.4, 0.3], mix(WINE, PINK, 0.5));
    } },
  },
  row: [{ pic: 'racks', x: -960 }, { pic: 'chimney', x: -400 }, { pic: 'bath', x: -40 }, { pic: 'wood', x: 760 }, { pic: 'racks', x: 1320 }, { pic: 'chimney', x: 1820, s: 0.8 }, { pic: 'bath', x: 2360, s: 0.86 }, { pic: 'racks', x: 3180, flip: true }],
  near: [{ pic: 'foam', x: 0.1 }],
  live(w) {
    const t = w.time;
    // The duck has the best seat.
    w.put('duck', -400, -790, { rot: 0.07 * wave(t * 0.4) + 0.5 * w.poke.burst * Math.sin(t * 20) });
    for (let i = 0; i < 9; i++) {
      if (!w.lit(i / 9)) continue;
      const p = round(t + i * 2.1, 8 + (i % 3));
      const s = (0.35 + 0.3 * (i % 3)) * clamp01(p * 6) * (1 + 0.5 * w.poke.pop);
      if (p < 0.94) w.put('bubble', -480 + i * 122 + 40 * wave(p * 1.7 + i), -260 - 640 * p, { sx: s, sy: s });
    }
  },
  liveWalk(w) {
    // Two clogs go home alone, a step at a time, and turn back at the kerb.
    const p = round(w.time, 26);
    const there = p < 0.5;
    const walk = (there ? p : 1 - p) * 2;
    const steps = 22 * walk;
    for (const k of [0, 1]) {
      const own = Math.floor((steps + k) / 2) * 2 + Math.min(1, ((steps + k) % 2) / 1) * 2 - k;
      const lift = (steps + k) % 2 < 1 ? Math.sin(((steps + k) % 1) * Math.PI) : 0;
      w.put('clog', 520 + own * 34 * 1, -6 + k * 16 - 34 * lift, { sx: there ? 1.1 : -1.1, sy: 1.1, rot: (there ? -1 : 1) * 0.3 * lift });
    }
  },
};
