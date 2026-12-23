import { away, type PicAtlas, toned } from '../../ink.ts';
import type { GarageSpec } from '../types.ts';
import { ell, Hand, lumps, plate, poly, quad, rrect } from '../kit.ts';
import { APRICOT, BRICK, DEEP, INK, MINT, mix, PAPER, PINK, PLUM, SHADE, SUNFLOWER, TOMATO, TURQUOISE, WOOD } from './colors.ts';

const LINE = 7;
const METAL = mix(PAPER, TURQUOISE, 0.4);

/** Names of the stops. Nobody's address. */
export const NAMES = ['DAR KAPI', 'SIKIŞIK MEYDAN', 'KEDİBAŞI', 'NEFES YOKUŞU', 'BİRAZ DAHA'] as const;

/** Upgrades hang here. In the picture's own units; `garage` below turns them into places in the street. */
const G = { w: 1290, h: 690, wall: { x: -266, y: -540, width: 850, height: 440 }, cols: [-161, 52, 265, 478], rows: [-505, -285] } as const;

export function garageAt(x: number, y: number): GarageSpec {
  return {
    pic: 'garage', x, y,
    rect: { x: x - G.w / 2, y: y - G.h, width: G.w, height: G.h },
    wall: { x: x + G.wall.x, y: y + G.wall.y, width: G.wall.width, height: G.wall.height },
    hooks: G.rows.flatMap((r) => G.cols.map((c) => ({ x: x + c, y: y + r + 8 }))),
  };
}

export const thingOf = (at: PicAtlas<string>) => (name: string, box: readonly [number, number, number, number], draw: (o: Hand) => void, scale = 1): void =>
  at.add(name, box, (p) => {
    draw(new Hand(p, INK, LINE));
    p.flecks(box[0], box[1], box[2] - box[0], box[3] - box[1], 0.5);
  }, scale);
/** A pipe: two lines with colour between them. */
export const tube = (o: Hand, pts: number[], w: number, color: number): void => void o.line(pts, w + LINE, [1, 1]).line(pts, w - LINE * 0.35, [1, 1], color);

/** What stands on the pavement, in full ink. Origin: middle of the foot. */
export function paintThings(at: PicAtlas<string>): void {
  const thing = thingOf(at);

  thing('pole', [-62, -452, 62, 10], (o) => {
    tube(o, [0, 0, 1, -200, 0, -372], 13, PAPER);
    o.block([-26, 4, -26, 4, -18, -14, 18, -14, 26, 4, 26, 4], DEEP, { w: 6, shade: 0.4 });
    o.block(ell(0, -392, 50, 50, 0, 18), TURQUOISE, { shade: 0.5 }).p.line(ell(0, -392, 39, 39, 0, 18), 4, { closed: true, press: 0, color: PAPER });
    // A bus with room for one more.
    o.flat(rrect(-25, -412, 44, 34, 8), PAPER).flat(poly(17, -400, 28, -396, 28, -378, 17, -378), PAPER);
    for (const x of [-12, 12]) o.flat(ell(x, -376, 7), PAPER).flat(ell(x, -376, 3), TURQUOISE);
    for (const x of [-19, -5, 9]) o.flat(rrect(x, -405, 10, 11, 2), TURQUOISE);
    o.board(-44, -330, 88, 60, PAPER, { w: 5.5, shade: 0.3 }).text('DURAK', 0, -294, 23, 74, TOMATO);
    o.line([-30, -284, 28, -284], 3, [0.8, 0.6]);
  }, 1.1);

  NAMES.forEach((name, i) => {
    const [bg, fg] = [[PAPER, TOMATO], [SUNFLOWER, TOMATO], [TURQUOISE, PAPER], [TOMATO, PAPER], [PAPER, DEEP]][i] as [number, number];
    thing(`name${i}`, [-170, -34, 170, 34], (o) => {
      o.board(-158, -25, 316, 48, bg, { w: 6, shade: 0.2 });
      o.p.line(plate(-150, -17, 300, 32, 4), 2, { closed: true, press: 0, color: fg });
      o.text(name, 0, 11.5, 34, 278, fg, { shadow: 2 });
      for (const x of [-140, 140]) o.flat(ell(x, -1, 3), INK);
    }, 1.15);
  });

  // A shelter of tin and good will. Pale back: heads in front of it read at once.
  thing('shelter', [-250, -312, 250, 10], (o) => {
    const pane = quad(-206, -238, 412, 196);
    const c = mix(PAPER, SUNFLOWER, 0.2);
    o.flat(pane, c).p.tone(pane, mix(SUNFLOWER, TOMATO, 0.2), (x, y) => 0.5 * Math.max(0, (y + 150) / 110) + 0.1 * Math.max(0, x / 200), { slip: 0 });
    o.flat(poly(-150, -42, -60, -238, -20, -238, -110, -42), PAPER).flat(poly(-84, -42, 6, -238, 18, -238, -72, -42), PAPER);
    o.edge(pane, 5).line([-68, -238, -68, -42], 4, [1, 1]).line([70, -238, 70, -42], 4, [1, 1]);
    o.box(-190, -74, 380, 13, WOOD, { w: 5, shade: 0.3 });
    for (const x of [-150, 150]) o.line([x, -60, x, -4], 7, [1, 1]);
    for (const x of [-206, 206]) tube(o, [x, 2, x, -248], 10, METAL);
    const roof = [-242, -240, -242, -240, -236, -262, -120, -292, 0, -300, 120, -292, 236, -262, 242, -240, 242, -240];
    o.block(roof, TURQUOISE, { shade: 0.6 });
    for (let i = -4; i <= 4; i++) o.line([i * 48, -298 + Math.abs(i) ** 2 * 2.1, i * 52, -243], 3, [0.6, 1]);
  });

  // Market umbrellas over crates.
  thing('parasol', [-262, -400, 262, 10], (o) => {
    tube(o, [0, 0, 0, -330], 11, WOOD);
    const n = 8;
    const R = 246;
    const rim = -238;
    const x = (i: number): number => -R * Math.cos((i / n) * Math.PI);
    for (let i = 0; i < n; i++) {
      const s = [0, -376, 0, -376, x(i) * 0.62, -330 + Math.abs(x(i)) * 0.05, x(i), rim, x(i), rim, (x(i) + x(i + 1)) / 2, rim + 25, x(i + 1), rim, x(i + 1), rim, x(i + 1) * 0.62, -330 + Math.abs(x(i + 1)) * 0.05];
      const c = i % 2 ? PAPER : TOMATO;
      o.flat(s, c, 0.6).p.tone(s, toned(c), (_x, y) => 0.6 * Math.max(0, (y + 300) / 80), { slip: 0 });
      o.line([0, -376, x(i) * 0.62, -330 + Math.abs(x(i)) * 0.05, x(i), rim], 4, [1, 1]);
    }
    const out = [0, -376, 0, -376, R * 0.62, -330 + R * 0.05, R, rim, R, rim];
    for (let i = n; i > 0; i--) out.push((x(i) + x(i - 1)) / 2, rim + 25, x(i - 1), rim, x(i - 1), rim);
    out.push(-R * 0.62, -330 + R * 0.05);
    o.edge(out).block(ell(0, -384, 9), SUNFLOWER, { w: 5, shade: 0 });
  });

  thing('crates', [-130, -130, 130, 10], (o) => {
    const crate = (x: number, y: number, w: number, c: number): void => {
      for (let i = 0; i < Math.floor(w / 24); i++) o.block(ell(x + 14 + i * 24, y - 38, 13), c, { w: 4, shade: 0.4, slip: 0.4 });
      for (const k of [0, 1]) o.box(x, y - 34 + k * 17, w, 15, mix(WOOD, SUNFLOWER, 0.3), { w: 4, shade: 0.2, slip: 0.4 });
    };
    crate(-118, 0, 116, SUNFLOWER);
    crate(4, 0, 116, TOMATO);
    crate(-66, -52, 116, mix(TURQUOISE, PAPER, 0.15));
  });

  // A Judas tree in flower with a bench round it.
  thing('judas', [-300, -590, 300, 10], (o) => {
    const trunk = [-22, 0, -22, 0, -14, -110, -44, -230, -30, -240, 0, -160, 34, -250, 48, -240, 20, -110, 30, 0, 30, 0];
    const far = mix(PINK, TOMATO, 0.2);
    for (const [x, y, r, s] of [[-170, -330, 96, 2], [176, -322, 98, 5], [-90, -440, 116, 7], [96, -450, 112, 11]] as const) o.block(lumps(x, y, r, r * 0.8, 10, s), far, { shade: 0.5 });
    o.block(trunk, WOOD, { shade: 0.55 }).line([-6, -20, -2, -110, -14, -170], 4, [0.3, 0.3]);
    for (const [x, y, r, s] of [[-122, -292, 86, 3], [118, -288, 88, 4], [0, -360, 132, 6]] as const) {
      const c = lumps(x, y, r, r * 0.78, 11, s);
      o.block(c, mix(PINK, PAPER, 0.16), { shade: 0.45 });
      o.line([x - r * 0.5, y - r * 0.2, x - r * 0.3, y - r * 0.44, x, y - r * 0.5], 5, [0.3, 0.2], PAPER);
    }
    for (let i = 0; i < 26; i++) {
      const a = i * 2.399;
      const r = 36 + i * 7.6;
      o.flat(ell(Math.cos(a) * r * 1.05, -350 + Math.sin(a) * r * 0.6, 5.5, 5.5, 0, 7), i % 3 ? mix(PINK, PAPER, 0.7) : TOMATO);
    }
    o.box(-118, -58, 236, 15, TURQUOISE, { w: 6, shade: 0.4 });
    for (const x of [-92, 92]) o.line([x, -42, x - 4, 2], 9, [1, 1]);
  });

  // A street fountain: carved front, one tap, one bowl.
  thing('fountain', [-190, -416, 190, 10], (o) => {
    const c = mix(PAPER, SUNFLOWER, 0.26);
    o.box(-146, -312, 292, 312, c, { shade: 0.5 });
    const arch = [-92, -40, -92, -40, -92, -160, -70, -204, 0, -240, 70, -204, 92, -160, 92, -40, 92, -40];
    o.block(arch, mix(TURQUOISE, PAPER, 0.25), { shade: 0.4 }).within(arch, () => {
      for (let j = 0; j < 6; j++) for (let i = -3; i <= 3; i++) {
        const [x, y] = [i * 30 + (j % 2) * 15, -216 + j * 30];
        o.flat([x, y - 11, x + 11, y, x, y + 11, x - 11, y], j % 2 ? PAPER : SUNFLOWER).flat(ell(x, y, 3.6, 3.6, 0, 6), TOMATO);
      }
    }).edge(arch);
    o.box(-60, -152, 120, 30, PAPER, { w: 4.5, shade: 0 }).text('İÇ, NEFES AL', 0, -131, 18, 104, INK, { font: 'Tabela Text' });
    o.line([0, -110, 0, -94, 14, -88], 9, [1, 0.8]).line([-10, -112, 10, -112], 7, [1, 1]);
    o.block([-112, -44, -112, -44, 112, -44, 112, -44, 96, 2, 96, 2, -96, 2, -96, 2], PAPER, { shade: 0.5 });
    o.block(poly(-178, -306, -150, -348, 150, -348, 178, -306), BRICK, { shade: 0.5 }).box(-164, -310, 328, 14, WOOD, { w: 5, shade: 0 });
    for (let i = -5; i <= 5; i++) o.line([i * 27, -346, i * 31, -308], 3, [1, 1]);
    o.block([-34, -348, -34, -348, -26, -378, 0, -390, 26, -378, 34, -348, 34, -348], METAL, { shade: 0.5, w: 6 }).line([0, -390, 0, -408], 5, [1, 0.6]);
  });

  // A kiosk that is a little too small for what it sells.
  thing('kiosk', [-206, -400, 206, 10], (o) => {
    o.box(-150, -268, 300, 268, TURQUOISE, { shade: 0.5 });
    o.flat(quad(-126, -226, 252, 112), SHADE);
    for (let i = 0; i < 5; i++) {
      const x = -96 + i * 48;
      o.line([x, -226, x, -204], 3, [1, 1]);
      o.p.line(ell(x, -186, 15), 13, { closed: true, press: 0 }).line(ell(x, -186, 15), 7, { closed: true, press: 0, color: mix(SUNFLOWER, WOOD, 0.45) });
    }
    for (let i = 0; i < 7; i++) o.block(rrect(-116 + i * 34, -150, 24, 36, 5), [PINK, SUNFLOWER, TOMATO, PAPER][i % 4]!, { w: 4, shade: 0.2, slip: 0.4 });
    o.edge(quad(-126, -226, 252, 112), 6).box(-140, -116, 280, 15, PAPER, { w: 6, shade: 0.2 });
    o.board(-116, -86, 108, 70, SUNFLOWER, { w: 5 }).text('TAZE', -62, -54, 30, 92, TOMATO).text('dünden kalma', -62, -34, 14, 92, INK, { font: 'Tabela Text' });
    for (let i = 0; i < 3; i++) o.box(14 + i * 6, -84 + i * 8, 86, 54, PAPER, { w: 4, shade: 0, slip: 0.4 });
    o.line([40, -54, 100, -54], 5, [1, 0.7]).line([40, -42, 86, -42], 3, [1, 0.7]).line([40, -33, 96, -33], 3, [1, 0.7]);
    o.awning(-160, -282, 320, 58, 10, TOMATO, PAPER);
    o.board(-142, -346, 284, 60, PAPER, { shade: 0.2 }).text('BÜFE', 0, -302, 46, 200, TOMATO, { shadow: 3.4 });
  });

  thing('lamp', [-70, -520, 90, 10], (o) => {
    tube(o, [0, 0, 0, -250, 0, -440, 14, -480, 46, -486], 9, DEEP);
    o.block([-22, 4, -22, 4, -16, -40, -8, -60, 8, -60, 16, -40, 22, 4, 22, 4], DEEP, { w: 6, shade: 0.4 });
    o.block([30, -478, 62, -478, 74, -436, 74, -436, 18, -436, 18, -436], SUNFLOWER, { w: 6, shade: 0.2 }).block([26, -476, 26, -476, 46, -500, 66, -476, 66, -476], DEEP, { w: 6, shade: 0 });
  });

  // Oil tins with geraniums: the park of the poor.
  thing('tins', [-96, -128, 96, 10], (o) => {
    for (const [x, c, f, h] of [[-50, SUNFLOWER, TOMATO, 62], [44, TOMATO, PINK, 50]] as const) {
      o.block(lumps(x, -h - 28, 38, 30, 8, x), DEEP, { w: 5.5, shade: 0.4 });
      for (let i = 0; i < 5; i++) o.block(ell(x - 24 + i * 12, -h - 34 + (i % 2) * -13, 9), f, { w: 3.4, shade: 0, slip: 0.4 });
      o.box(x - 30, -h, 60, h, c, { w: 6, shade: 0.5 }).box(x - 18, -h + 14, 36, h - 30, PAPER, { w: 3, shade: 0, slip: 0.3 }).flat(ell(x, -h / 2 - 1, 7, 9), DEEP);
    }
  });

  // A tea table for two who are not here.
  thing('table', [-110, -130, 110, 10], (o) => {
    for (const x of [-26, 26]) o.line([x, -72, x * -0.6, 0], 8, [1, 1]);
    for (const x of [-78, 78]) {
      for (const k of [-15, 15]) o.line([x + k, -36, x + k * 1.2, 2], 7, [1, 1]);
      o.box(x - 24, -48, 48, 14, TOMATO, { w: 5.5, shade: 0.3 });
    }
    o.block(ell(0, -74, 52, 10), SUNFLOWER, { w: 6, shade: 0.3 });
    for (const x of [-20, 18]) {
      const g = [x - 9, -106, x - 6, -94, x - 9, -80, x + 9, -80, x + 6, -94, x + 9, -106];
      o.block(g, mix(TOMATO, SUNFLOWER, 0.25), { w: 4, shade: 0 }).block(ell(x, -79, 15, 4), PAPER, { w: 3.4, shade: 0, slip: 0.3 });
    }
  });

  thing('tyres', [-64, -140, 64, 10], (o) => {
    for (let i = 0; i < 3; i++) o.block(rrect(-54 + (i % 2) * 6, -40 - i * 38, 104, 40, 18), PLUM, { w: 6, shade: 0.3 }).line([-34 + (i % 2) * 6, -20 - i * 38, 30, -20 - i * 38], 3, [0.6, 0.6], mix(PLUM, PAPER, 0.4));
  });
  // Someone works under there. The foot taps along.
  thing('boots', [-60, -58, 108, 10], (o) => {
    for (const y of [-26, -12]) o.line([72, y - 2, -10, y], 24, [1, 1]).line([72, y - 2, -10, y], 13, [1, 1], TURQUOISE);
    o.block([-18, 0, -30, -8, -32, -44, -22, -52, -10, -46, -12, -26, 4, -22, 4, 0], WOOD, { w: 5.5, shade: 0.4 });
  });
  paintGarage(at, { wall: mix(APRICOT, SUNFLOWER, 0.2), lip: TURQUOISE, board: TOMATO, sub: 'OLMAZSA OLDURURUZ' });
  paintPassing(at);
}

/** Usta Cıvata has a branch wherever a bus may break down. */
export function paintGarage(at: PicAtlas<string>, dress: { wall: number; lip: number; board: number; sub: string }): void {
  at.add('garage', [-G.w / 2 - 14, -G.h - 60, G.w / 2 + 14, 10], (raw) => {
    const o = new Hand(raw, INK, LINE + 1);
    const { p } = o;
    const [x0, x1, top] = [-G.w / 2, G.w / 2, -G.h + 96];
    const c = dress.wall;
    o.block(quad(x0 + 10, top, x1 - x0 - 20, -top), c, { tone: (_x, y) => 0.5 * Math.max(0, (y + 260) / 260) });
    o.wear(x0 + 20, top + 20, 300, 400, 61, mix(c, TOMATO, 0.4));
    // Corrugated lip along the roof.
    o.block(quad(x0, top - 26, x1 - x0, 34), dress.lip, { shade: 0.4 });
    for (let x = x0 + 18; x < x1; x += 26) o.line([x, top - 24, x, top + 6], 3.4, [1, 1]);
    // The way in: a shutter half up, dark behind.
    const door = quad(x0 + 44, -400, 276, 400);
    o.flat(door, SHADE).within(door, () => {
      p.tone(door, mix(SHADE, TOMATO, 0.5), (_x, y) => 0.5 * Math.max(0, (y + 160) / 160), { slip: 0 });
      // A car that will be ready tomorrow.
      o.block([x0 + 96, -96, x0 + 120, -150, x0 + 150, -196, x0 + 250, -200, x0 + 290, -150, x0 + 330, -140, x0 + 330, -70, x0 + 96, -70], mix(PINK, SHADE, 0.25), { shade: 0.5 });
      o.block([x0 + 160, -182, x0 + 236, -186, x0 + 264, -150, x0 + 140, -148], MINT, { w: 5, shade: 0.3 }).block(ell(x0 + 160, -66, 30), PLUM, { w: 6, shade: 0 }).flat(ell(x0 + 160, -66, 12), PAPER).block(ell(x0 + 112, -116, 11), SUNFLOWER, { w: 4, shade: 0 });
      o.box(x0 + 130, -36, 60, 36, WOOD, { w: 5, shade: 0.3 }).box(x0 + 240, -36, 60, 36, WOOD, { w: 5, shade: 0.3 });
    });
    for (let i = 0; i < 4; i++) o.box(x0 + 44, -410 + i * 26, 276, 27, METAL, { w: 5, shade: 0.35, slip: 0.5 });
    o.line([x0 + 182, -306, x0 + 182, -276], 5, [1, 1]).p.line(ell(x0 + 182, -266, 9), 5, { closed: true });
    p.line(door, LINE + 3, { closed: true, press: 0 });
    // The wall for the parts: calm, with a painted edge and nails.
    const w = G.wall;
    const wall = quad(w.x, w.y, w.width, w.height);
    const field = mix(PAPER, SUNFLOWER, 0.16);
    p.fill(wall, field).tone(wall, toned(field), (x, y) => 0.42 * Math.max(0, (y + 230) / 130) + 0.3 * Math.max(0, (x - w.x - w.width + 70) / 70)).line(wall, LINE + 1, { closed: true });
    p.line(quad(w.x + 13, w.y + 13, w.width - 26, w.height - 26), 3.4, { closed: true, press: 0, color: TOMATO });
    for (const y of G.rows) {
      o.line([w.x + 30, y - 2, w.x + w.width - 30, y - 1], 17, [1, 1]).line([w.x + 32, y - 2, w.x + w.width - 32, y - 1], 9, [1, 1], WOOD);
      for (const x of G.cols) o.line([x, y - 5, x, y + 12, x + 7, y + 20, x + 15, y + 13], 8, [1, 0.8]).flat(ell(x, y - 6, 5), PAPER);
    }
    // Shelf along the foot of the wall.
    o.box(w.x - 10, -96, w.width + 20, 18, WOOD, { w: 6, shade: 0.3 });
    o.block([w.x + 40, -98, w.x + 40, -98, w.x + 34, -128, w.x + 56, -146, w.x + 90, -128, w.x + 84, -98, w.x + 84, -98], TOMATO, { w: 5.5, shade: 0.4 }).line([w.x + 86, -122, w.x + 120, -146], 6, [1, 0.5]);
    for (let i = 0; i < 4; i++) o.block(rrect(w.x + 660 + i * 40, -132 + (i % 2) * 6, 30, 34 - (i % 2) * 6, 5), [SUNFLOWER, TURQUOISE, PINK, PAPER][i]!, { w: 5, shade: 0.4, slip: 0.5 });
    // Name board over the whole width.
    const b = plate(x0 + 60, -G.h - 46, 700, 116, 12);
    for (const x of [x0 + 130, x0 + 690]) o.line([x, -G.h + 60, x, top - 20], 10, [1, 1]);
    p.fill(b, dress.board).tone(b, toned(dress.board), away(b, 0.5)).line(b, LINE + 1, { closed: true }).line(plate(x0 + 73, -G.h - 33, 674, 90, 7), 3.4, { closed: true, press: 0, color: SUNFLOWER });
    p.text('USTA CIVATA', x0 + 408, -G.h + 24, 68, SUNFLOWER, { shadow: 6, outline: 3 });
    p.text(dress.sub, x0 + 410, -G.h + 49, 19, PAPER, { font: 'Tabela Text' });
    for (const k of [-1, 1]) p.line([x0 + 410 + k * 136, -G.h + 43, x0 + 410 + k * 318, -G.h + 43], 3, { color: SUNFLOWER, ends: [0.4, 1] });
    // A nut the size of a wheel, for those who cannot read.
    const nut = ell(x0 + 870, -G.h + 16, 60, 60, 0.2, 6).flatMap((v, i, a) => (i % 2 ? [] : [v, a[i + 1]!, v, a[i + 1]!]));
    o.line([x0 + 870, -G.h + 60, x0 + 870, top - 20], 10, [1, 1]).block(nut, SUNFLOWER, { shade: 0.6 });
    p.g.save();
    p.g.globalCompositeOperation = 'destination-out';
    p.g.beginPath();
    p.g.arc(x0 + 870, -G.h + 16, 25, 0, Math.PI * 2);
    p.g.fill();
    p.g.restore();
    p.line(ell(x0 + 870, -G.h + 16, 25), LINE, { closed: true });
    p.flecks(x0, -G.h - 60, G.w, G.h + 60, 0.6);
  });
}

/** Passing by, very near, dark. */
export function paintPassing(at: PicAtlas<string>): void {
  const thing = thingOf(at);
  const near = mix(INK, TOMATO, 0.1);
  thing('postNear', [-60, -1200, 60, 60], (o) => {
    o.p.fill(quad(-17, -1190, 34, 1240), near, { slip: 0 });
    o.flat(quad(-11, -1190, 7, 1240), mix(INK, PINK, 0.4));
    for (const y of [-700, -330]) o.flat(quad(-26, y, 52, 16), near);
    o.block(quad(-40, -560, 80, 104), PAPER, { w: 6, shade: 0.3 }).text('KAYIP', 0, -526, 24, 66, TOMATO).text('1 terlik', 0, -472, 18, 68, INK);
    o.flat([-24, -506, -10, -516, 8, -512, 24, -500, 22, -492, -20, -494], INK);
  }, 0.75);
  thing('bushNear', [-260, -200, 260, 60], (o) => {
    const s = lumps(0, -40, 240, 130, 13, 5, 0.12);
    o.p.fill(s, DEEP, { slip: 0 }).tone(s, mix(DEEP, INK, 0.5), away(s, 0.8));
    for (let i = 0; i < 12; i++) o.flat(ell(Math.cos(i * 2.4) * 40 * Math.sqrt(i + 1), -60 + Math.sin(i * 2.4) * 22 * Math.sqrt(i + 1), 9), i % 2 ? PINK : TOMATO);
    o.edge(s, 9);
  }, 0.5);
}
