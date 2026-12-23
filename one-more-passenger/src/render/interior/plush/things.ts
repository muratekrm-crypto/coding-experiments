import { away, type PicAtlas, toned } from '../../ink.ts';
import { ell, type Hand, poly, quad, rrect } from '../../street/kit.ts';
import { thingOf, tube } from '../../street/noon/things.ts';
import { BLUSH, BUTTER, CORAL, DEEP, GOLD, INK, LEATHER, MINT, mix, PAPER, PINK, ROSE, SHADE, SUNFLOWER, TOMATO, TURQUOISE, WINE, WOOD } from './colors.ts';
import { paintParcels } from './far.ts';

/** Names of the stops. The first one means "under the seat", and also "armpit". */
export const NAMES = ['KOLTUK ALTI', 'BAGAJ ÜSTÜ', 'CAM KENARI', 'ARKA BEŞLİ', 'AYAKTA YOLCU'] as const;

/** A ball of wool. */
export function wool(o: Hand, x: number, y: number, r: number, color: number): void {
  const s = ell(x, y, r, r * 0.94, 0, 12);
  o.block(s, color, { shade: 0.6 }).within(s, () => {
    for (let i = -2; i <= 2; i++) o.line([x - r, y + i * r * 0.36 - r * 0.2, x, y + i * r * 0.36 + r * 0.16, x + r, y + i * r * 0.36 - r * 0.24], r * 0.075, [0.6, 0.6]);
    for (let i = 0; i < 3; i++) o.line([x - r * 0.3 + i * r * 0.3, y - r, x + r * 0.1 + i * r * 0.3, y - r * 0.2, x + r * 0.5 + i * r * 0.2, y + r * 0.1], r * 0.075, [0.6, 0.4]);
  }).edge(s);
}

/** What stands on the runner, in full ink. Origin: middle of the foot. The places are those of the street outside. */
export function paintThings(at: PicAtlas<string>): void {
  const thing = thingOf(at);

  // The sign of the stop: felt, sewn on a knitting needle that is stuck in a ball of wool.
  thing('pole', [-70, -462, 70, 12], (o) => {
    tube(o, [0, -30, 1, -200, 0, -440], 9, GOLD);
    wool(o, 0, -30, 40, TOMATO);
    o.line([30, -6, 60, 4, 68, 2], 7, [1, 0.6]).line([30, -6, 60, 4, 68, 2], 3, [1, 0.6], TOMATO);
    o.block(ell(0, -392, 53, 53, 0, 18), TURQUOISE, { shade: 0.5 });
    for (let i = 0; i < 18; i++) {
      const [a, b] = [(i / 18) * 6.283, ((i + 0.55) / 18) * 6.283];
      o.line([Math.cos(a) * 43, -392 + Math.sin(a) * 43, Math.cos(b) * 43, -392 + Math.sin(b) * 43], 4.4, [1, 1], PAPER);
    }
    o.flat(rrect(-25, -412, 44, 34, 8), PAPER).flat(poly(17, -400, 28, -396, 28, -378, 17, -378), PAPER);
    for (const x of [-12, 12]) o.flat(ell(x, -376, 7), PAPER).flat(ell(x, -376, 3), TURQUOISE);
    for (const x of [-19, -5, 9]) o.flat(rrect(x, -405, 10, 11, 2), TURQUOISE);
    o.block(ell(0, -448, 10), TOMATO, { w: 5, shade: 0 });
    o.board(-46, -332, 92, 60, PAPER, { w: 5.5, shade: 0.3 }).text('DURAK', 0, -295, 23, 78, TOMATO);
    for (let i = 0; i < 5; i++) o.line([-34 + i * 15, -283, -25 + i * 15, -283], 3, [1, 1], TOMATO);
  }, 1.1);

  /** The name of the stop: a label as in the neck of a shirt, sewn on. */
  const label = (o: Hand, i: number, y: number): void => {
    const [bg, fg] = [[PAPER, TOMATO], [SUNFLOWER, TOMATO], [TURQUOISE, PAPER], [TOMATO, PAPER], [PAPER, DEEP]][i] as [number, number];
    o.board(20 - 158, y - 27, 316, 52, bg, { w: 6, shade: 0.2, r: 5 });
    for (let k = 0; k < 21; k++) for (const v of [-19, 17]) o.line([20 - 146 + k * 14, y + v, 20 - 138 + k * 14, y + v], 2.6, [1, 1], fg);
    o.text(NAMES[i]!, 20, y + 11, 33, 280, fg, { shadow: 2 });
  };

  const chrome = (o: Hand, x: number, y: number, y1: number): void => tube(o, [x, y, x, y1], 11, MINT);
  // I. A seat on long legs is a good roof. Springs and old chewing gum are included.
  thing('shelter0', [-262, -322, 262, 12], (o) => {
    const pane = quad(-206, -240, 412, 200);
    o.flat(pane, mix(PAPER, PINK, 0.12)).p.tone(pane, mix(PINK, TOMATO, 0.3), (_x, y) => 0.5 * Math.max(0, (y + 150) / 110), { slip: 0 });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) o.flat(ell(-176 + j * 44 + (i % 2) * 22, -206 + i * 46, 5), BLUSH);
    o.edge(pane, 5);
    o.box(-190, -78, 380, 15, WOOD, { w: 5, shade: 0.3 });
    for (const x of [-150, 150]) o.line([x, -62, x, -4], 7, [1, 1]);
    for (const x of [-208, 208]) chrome(o, x, 2, -246);
    for (let i = 0; i < 7; i++) {
      const x = -150 + i * 50;
      const s: number[] = [];
      for (let k = 0; k < 7; k++) s.push(x + (k % 2 ? 9 : -9), -240 + k * 6);
      o.line(s, 3.6, [1, 1]);
    }
    const seat = [-246, -246, -256, -276, -236, -308, 0, -318, 236, -308, 256, -276, 246, -246, 0, -240];
    o.block(seat, DEEP, { shade: 0.5 }).within(seat, () => {
      for (let i = 0; i < 16; i++) {
        const [x, y] = [-228 + i * 31, -286 + (i * 17) % 30];
        const c = [TOMATO, SUNFLOWER, PINK][i % 3]!;
        if (i % 2) o.line([x - 10, y, x - 3, y - 8, x + 4, y + 5, x + 11, y - 3], 5.4, [0.8, 0.8], c);
        else o.flat(poly(x, y - 9, x + 9, y + 6, x - 9, y + 6), c);
      }
    }).edge(seat);
    o.line([-250, -258, 0, -252, 250, -258], 6, [1, 1]).line([-250, -258, 0, -252, 250, -258], 2.4, [1, 1], SUNFLOWER);
    label(o, 0, -268);
  });
  // II. An open suitcase: the lid keeps the crumbs off.
  thing('shelter1', [-262, -384, 262, 12], (o) => {
    const inner = quad(-214, -262, 428, 224);
    o.block(rrect(-232, -282, 464, 262, 24), LEATHER, { shade: 0.4 }).flat(inner, BUTTER).within(inner, () => {
      for (let i = 0; i < 12; i++) o.flat(quad(-214 + i * 38, -270, 18, 240), mix(BUTTER, CORAL, 0.38));
      o.p.tone(inner, toned(BUTTER), (_x, y) => 0.5 * Math.max(0, (y + 160) / 120), { slip: 0 });
    }).edge(inner, 5);
    // What was meant to be worn there.
    o.block([-190, -262, -190, -262, -84, -262, -84, -262, -100, -206, -140, -196, -176, -206], TURQUOISE, { w: 5, shade: 0.3 }).line([-150, -262, -142, -200], 3);
    for (const k of [-1, 1]) o.line([k * 40, -262, k * -30, -40], 15, [1, 1]).line([k * 40, -262, k * -30, -40], 8, [1, 1], TOMATO);
    o.block(rrect(-26, -160, 52, 34, 6), GOLD, { w: 5, shade: 0 });
    o.block(rrect(-206, -84, 412, 52, 24), PINK, { shade: 0.5 });
    for (let i = 0; i < 6; i++) o.line([-160 + i * 60, -82, -168 + i * 60, -34], 7, [1, 1], TOMATO);
    o.box(-232, -34, 464, 36, LEATHER, { shade: 0.4 });
    const lid = [-250, -276, -250, -276, -232, -320, -232, -320, 232, -320, 232, -320, 250, -276, 250, -276];
    o.block(lid, LEATHER, { shade: 0.5 });
    for (const x of [-160, 160]) o.flat(poly(x - 14, -319, x + 14, -319, x + 15, -277, x - 15, -277), SUNFLOWER).line([x - 14, -319, x - 15, -277], 3.4, [1, 1]).line([x + 14, -319, x + 15, -277], 3.4, [1, 1]);
    label(o, 1, -346);
  });
  // III. Everybody wants to sit by the window. So they brought one.
  thing('shelter2', [-262, -360, 262, 12], (o) => {
    const glass = rrect(-196, -250, 392, 206, 46);
    o.flat(glass, mix(TURQUOISE, PAPER, 0.62)).within(glass, () => {
      o.flat(poly(-120, -40, -30, -256, 24, -256, -66, -40), PAPER).flat(poly(-30, -40, 60, -256, 76, -256, -14, -40), PAPER);
      o.p.tone(glass, TURQUOISE, (_x, y) => 0.5 * Math.max(0, (y + 140) / 100), { slip: 0 });
      for (const s of [-1, 1]) {
        const c = [s * 200, -256, s * 200, -256, s * 70, -256, s * 86, -200, s * 158, -140, s * 150, -110, s * 200, -100];
        o.block(c, SUNFLOWER, { w: 5, shade: 0.5 });
        for (let i = 0; i < 3; i++) o.line([s * (184 - i * 34), -252, s * (190 - i * 12), -150], 9, [1, 0.4], CORAL);
      }
    });
    o.p.line(glass, 25, { closed: true, press: 0 }).line(glass, 13, { closed: true, press: 0, color: TOMATO });
    o.box(-186, -74, 372, 15, WOOD, { w: 5, shade: 0.3 });
    for (const x of [-150, 150]) o.line([x, -58, x, -4], 7, [1, 1]);
    for (const x of [-222, 222]) chrome(o, x, 2, -270);
    // A frieze of the kind that every driver is proud of.
    o.block(quad(-246, -300, 492, 24), TURQUOISE, { shade: 0.4 });
    for (let i = 0; i < 16; i++) o.block(poly(-240 + i * 30, -277, -210 + i * 30, -277, -225 + i * 30, -258), i % 2 ? PINK : SUNFLOWER, { w: 3.6, shade: 0 });
    label(o, 2, -322);
  });
  // IV. The last row, for those who sing.
  thing('shelter3', [-270, -360, 270, 12], (o) => {
    for (let i = 0; i < 5; i++) {
      const x = -196 + i * 98;
      o.block([x - 46, -36, x - 46, -36, x - 48, -190, x - 36, -232, x, -240, x + 36, -232, x + 48, -190, x + 46, -36, x + 46, -36], [TOMATO, ROSE, CORAL, ROSE, TOMATO][i]!, { shade: 0.45 });
      const lace = [x - 32, -240, x - 32, -240, x + 32, -240, x + 32, -240, x + 32, -196, x + 21, -186, x + 11, -196, x, -186, x - 11, -196, x - 21, -186, x - 32, -196];
      o.block(lace, PAPER, { w: 4, shade: 0.2 }).text(String(i + 1), x, -203, 26, 30, TOMATO);
    }
    o.block(rrect(-248, -82, 496, 34, 15), WINE, { shade: 0.5 });
    for (const x of [-226, -76, 76, 226]) chrome(o, x, 2, -46);
    // Over them a table cloth on two crutches.
    for (const x of [-252, 252]) tube(o, [x, 2, x, -276], 9, WOOD);
    const cloth = [-262, -304, -262, -304, 262, -304, 262, -304, 262, -274];
    for (let i = 11; i >= 0; i--) cloth.push(-262 + (i + 0.5) * 43.6, -252, -262 + i * 43.6, -274);
    o.block(cloth, PAPER, { shade: 0.3 });
    for (let i = 0; i < 12; i++) o.p.line(ell(-240 + i * 43.6, -274, 9), 3, { closed: true, press: 0, color: ROSE });
    o.line([-256, -294, 256, -294], 3.4, [1, 1], ROSE);
    label(o, 3, -322);
  });
  // V. No seats. Straps.
  thing('shelter4', [-262, -330, 262, 12], (o) => {
    const pane = quad(-206, -240, 412, 236);
    o.flat(pane, MINT).p.tone(pane, TURQUOISE, (_x, y) => 0.5 * Math.max(0, (y + 150) / 140), { slip: 0 });
    o.edge(pane, 5);
    for (let i = 0; i < 6; i++) o.line([-206, -206 + i * 40, 206, -206 + i * 40], 2.6, [1, 1], TURQUOISE);
    for (const x of [-208, 208]) chrome(o, x, 2, -252);
    for (let i = 0; i < 5; i++) {
      const x = -152 + i * 76;
      o.line([x, -248, x, -196], 11, [1, 1]).line([x, -248, x, -196], 5, [1, 1], CORAL);
      const t = poly(x, -200, x + 24, -148, x - 24, -148);
      o.p.line(t, 15, { closed: true, press: 0 }).line(t, 7.4, { closed: true, press: 0, color: GOLD });
    }
    // Yesterday's paper, folded into a roof.
    const hat = [-256, -246, -256, -246, 0, -324, 0, -324, 256, -246, 256, -246];
    o.block(hat, mix(PAPER, SUNFLOWER, 0.08), { shade: 0.4 }).line([0, -324, -16, -248], 4, [1, 1]);
    for (let i = 0; i < 3; i++) o.line([-150 + i * 26, -264 - i * 13, -36, -264 - i * 13], 3, [1, 1], mix(INK, PAPER, 0.4)).line([10, -264 - i * 13, 150 - i * 30, -264 - i * 13], 3, [1, 1], mix(INK, PAPER, 0.4));
    label(o, 4, -266);
  });

  // ------------------------------------------------------------------------------------------------------ small things
  thing('wool', [-110, -128, 124, 12], (o) => {
    for (const s of [-1, 1]) o.line([s * 24, -8, s * -56, -122], 11, [1, 1]).line([s * 24, -8, s * -56, -122], 4.4, [1, 1], SUNFLOWER).block(ell(s * -58, -122, 8), TOMATO, { w: 4, shade: 0 });
    wool(o, -40, -42, 46, PINK);
    wool(o, 46, -36, 38, TURQUOISE);
    o.line([76, -10, 96, 4, 118, 0], 7, [1, 0.6]).line([76, -10, 96, 4, 118, 0], 3, [1, 0.6], TURQUOISE);
  });
  thing('bags', [-140, -180, 140, 12], (o) => {
    // Shopping for a trip of twenty minutes, three weeks ago.
    const net = [-124, 0, -124, 0, -130, -76, -104, -112, -40, -112, -18, -76, -22, 0, -22, 0];
    o.line([-108, -108, -72, -170, -34, -108], 8, [1, 1]).line([-108, -108, -72, -170, -34, -108], 3.4, [1, 1], TOMATO);
    for (let i = 0; i < 6; i++) o.block(ell(-104 + (i % 3) * 32, -26 - Math.floor(i / 3) * 34, 19), i % 2 ? SUNFLOWER : GOLD, { w: 4.4, shade: 0.4, slip: 0.4 });
    for (let i = 0; i < 6; i++) o.line([-130 + i * 24, -4, -112 + i * 16, -108], 2.8, [1, 1], TOMATO);
    o.edge(net, 5.5);
    const melon = ell(74, -54, 62, 54, 0, 14);
    o.block(melon, DEEP, { shade: 0.5 }).within(melon, () => { for (let i = -2; i <= 2; i++) o.line([74 + i * 14, -112, 74 + i * 34, -54, 74 + i * 14, 4], 8, [0.5, 0.5], MINT); }).edge(melon).line([74, -106, 80, -124, 92, -126], 7, [1, 0.6]);
  });
  thing('tea', [-96, -146, 96, 12], (o) => {
    o.block(ell(0, -10, 84, 15), PAPER, { shade: 0.3 }).p.line(ell(0, -12, 60, 8), 3, { closed: true, press: 0, color: TOMATO });
    const g = [-40, -136, -40, -136, -26, -92, -38, -46, -22, -18, 22, -18, 38, -46, 26, -92, 40, -136, 40, -136];
    o.flat(g, mix(PAPER, TURQUOISE, 0.14)).within(g, () => void o.flat(quad(-60, -112, 120, 110), mix(TOMATO, SUNFLOWER, 0.16)).flat(quad(-60, -112, 120, 8), GOLD)).edge(g);
    o.line([-27, -104, -18, -88, -24, -56], 6, [0.4, 0.4], PAPER).line([14, -34, 40, -150], 9, [1, 1]).line([14, -34, 40, -150], 3.4, [1, 1], MINT);
    o.block(quad(48, -34, 26, 20), PAPER, { w: 4.4, shade: 0.4 });
  });
  thing('shoes', [-120, -90, 120, 12], (o) => {
    // Taken off for a moment.
    for (const [x, k] of [[-64, 1], [50, -1]] as const) o.block([x - 46, 0, x - 50, -30, x - 34, -66, x - 6, -70, x + 6, -40, x + 44, -28, x + 54, -8, x + 48, 2], k > 0 ? WINE : mix(WINE, INK, 0.2), { shade: 0.5 }).line([x - 48, -8, x + 50, -6], 5, [1, 1], SUNFLOWER).block(ell(x - 20, -66, 17, 6), SHADE, { w: 4, shade: 0 });
    o.block([-88, -56, -84, -84, -60, -88, -48, -66, -54, -54], TURQUOISE, { w: 5, shade: 0.3 }).line([-80, -72, -54, -74], 4, [1, 1], PAPER);
  });
  thing('case', [-140, -150, 140, 12], (o) => {
    o.line([-40, -124, -36, -146, 36, -146, 40, -124], 11, [1, 1]).line([-40, -124, -36, -146, 36, -146, 40, -124], 5, [1, 1], LEATHER);
    const s = rrect(-124, -126, 248, 126, 18);
    o.block(s, SUNFLOWER, { shade: 0.5 }).line([-122, -84, 122, -84], 4, [1, 1]);
    for (const x of [-70, 70]) o.flat(quad(x - 11, -124, 22, 122), TOMATO).line([x - 11, -124, x - 11, -2], 3.4, [1, 1]).line([x + 11, -124, x + 11, -2], 3.4, [1, 1]).block(rrect(x - 13, -96, 26, 26, 5), PAPER, { w: 4, shade: 0 });
    o.edge(s).block(ell(0, -40, 21), PAPER, { w: 4, shade: 0 }).text('34', 0, -32, 23, 30, TOMATO);
  });

  // ------------------------------------------------------------------------------------------------------ over our heads
  // The strap, large: hangs before the houses.
  thing('bigstrap', [-60, -10, 60, 190], (o) => {
    o.line([0, -10, 0, 50], 23, [1, 1]).line([0, -10, 0, 50], 12, [1, 1], TOMATO);
    const t = [0, 40, 0, 40, 46, 150, 46, 150, -46, 150, -46, 150];
    o.p.line(t, 26, { closed: true, press: 0 }).line(t, 13, { closed: true, press: 0, color: GOLD }).line([-8, 66, -34, 134], 4, { color: PAPER, ends: [0.4, 0.4] });
    // At night it is a street lamp. Here it is always a little evening.
    o.block(quad(-10, 78, 20, 16), INK, { w: 4, shade: 0 }).block([0, 90, 17, 102, 18, 120, 0, 136, -18, 120, -17, 102], SUNFLOWER, { w: 5, shade: 0 }).line([-7, 104, -9, 116], 6, [0.6, 0.6], PAPER);
  }, 1);
  // Close to the eye, dark and out of focus of anybody's attention.
  const near = mix(INK, TOMATO, 0.24);
  thing('tasselNear', [-70, -20, 70, 520], (o) => {
    o.line([0, -20, 0, 190], 24, [1, 1], near).line([-3, -20, -3, 190], 6, [1, 1], mix(near, PINK, 0.4));
    o.p.fill(ell(0, 210, 48, 46), near, { slip: 0 }).fill([-40, 246, 40, 246, 62, 500, 40, 512, 20, 500, 0, 514, -20, 500, -40, 512, -62, 500], near, { slip: 0 });
    for (let i = -2; i <= 2; i++) o.line([i * 14, 262, i * 23, 490], 5, [0.6, 0.4], mix(near, PINK, 0.35));
    o.line([-42, 262, 42, 262], 13, [1, 1], mix(near, SUNFLOWER, 0.4));
  }, 0.6);
  // Padding that comes in from the sides when the bus is squeezed.
  thing('pad', [-250, -330, 260, 330], (o) => {
    const s = [-240, -320, -40, -330, 130, -270, 228, -120, 248, 30, 210, 190, 90, 300, -80, 326, -240, 316];
    const c = mix(TOMATO, PINK, 0.24);
    o.p.fill(s, c, { slip: 0 });
    o.within(s, () => {
      for (let r = -3; r <= 3; r++) for (let i = -2; i <= 2; i++) {
        const [x, y] = [i * 130 + (r & 1) * 65 - 10, r * 92];
        const d = [x, y - 92, x + 65, y, x, y + 92, x - 65, y];
        o.p.tone(d, toned(c), (px, py) => 0.8 * Math.max(0, ((px - x) * 0.5 + (py - y) * 0.87) / 70), { slip: 0 });
        o.line([x, y - 92, x + 65, y], 6, [1, 1], WINE).line([x, y - 92, x - 65, y], 6, [1, 1], WINE).flat([x - 34, y - 14, x - 10, y - 44, x - 3, y - 36, x - 24, y - 6], BLUSH);
      }
      for (let r = -3; r <= 4; r++) for (let i = -2; i <= 3; i++) o.block(ell(i * 130 - (r & 1 ? 0 : 65) - 10, r * 92, 14), SUNFLOWER, { w: 6, shade: 0.4, slip: 0 });
      o.p.tone(s, WINE, away(s, 0.7), { slip: 0 });
    }).edge(s, 11);
  }, 0.55);
  // Lint: it rises when the lining sighs.
  for (let k = 0; k < 2; k++) thing(`lint${k}`, [-20, -20, 20, 20], (o) => {
    o.flat(ell(0, 0, 8, 6, 0, 9), PAPER);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + k * 0.4;
      const r = 10 + ((i * 7 + k * 3) % 5) * 1.6;
      o.p.line([Math.cos(a) * 3, Math.sin(a) * 3, Math.cos(a + 0.5) * r * 0.7, Math.sin(a + 0.5) * r * 0.7, Math.cos(a + 0.9) * r, Math.sin(a + 0.9) * r], 2.6, { color: PAPER, ends: [1, 0.4] });
    }
  });

  paintParcels(at, 2);
}
