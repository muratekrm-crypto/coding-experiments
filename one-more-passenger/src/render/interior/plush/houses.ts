import { type PicAtlas, toned } from '../../ink.ts';
import { ell, Hand, poly, quad, rrect } from '../../street/kit.ts';
import { BLUSH, BRASS, BUTTER, CORAL, DEEP, GOLD, HAZE, LEATHER, MINT, mix, PAPER, PINK, PLUSH_INK, ROSE, SHADE, SUNFLOWER, TEAL, TOMATO, TURQUOISE, WINE, WOOD } from './colors.ts';
import { hatbox, trunk, window_ } from './far.ts';

const LINE = 4.8;
/** The long bench joins itself after this. */
export const BENCH = 480;

/**
 * What people inside a bus build houses from. Origin: middle of the foot. Printed with a wine-coloured line and a breath of plush over
 * it, so that ink stays with the bus and its people.
 */
export function paintHouses(at: PicAtlas<string>): void {
  const house = (name: string, w: number, h: number, draw: (o: Hand) => void, side = 26, scale = 1): void =>
    at.add(name, [-w / 2 - side, -h, w / 2 + side, 6], (p) => {
      const o = new Hand(p, PLUSH_INK, LINE, 0.8);
      draw(o);
      p.flecks(-w / 2 - side, -h, w + side * 2, h, 0.6);
      o.haze(-w / 2 - side, -h, w + side * 2, h + 8, HAZE, 0.1);
    }, scale);
  /** Two lines on a shop board: what it is, and what there is to say about it. */
  const sign = (o: Hand, x: number, y: number, w: number, h: number, big: string, small: string, bg: number, fg: number, sub: number): void => {
    o.board(x, y, w, h, bg, { r: 6 });
    o.text(big, x + w / 2, y + h * 0.6, h * 0.62, w - 36, fg, { shadow: 2.4, ink: PLUSH_INK });
    const half = Math.min(w * 0.36, small.length * h * 0.085);
    o.text(small, x + w / 2, y + h * 0.88, h * 0.235, w * 0.74, sub, { font: 'Tabela Text' });
    for (const k of [-1, 1]) o.line([x + w / 2 + k * (half + 8), y + h * 0.8, x + w / 2 + k * (w / 2 - 12), y + h * 0.8], 2.2, [0.4, 1], sub);
  };
  /** A door with somebody's lamp behind it. */
  const door = (o: Hand, x: number, foot: number, w: number, h: number, frame: number, no?: string): void => {
    const s = [x - w / 2, foot, x - w / 2, foot, x - w / 2, foot - h * 0.66, x, foot - h, x + w / 2, foot - h * 0.66, x + w / 2, foot, x + w / 2, foot];
    o.flat(s, SHADE).p.tone(s, mix(SUNFLOWER, TOMATO, 0.4), (_x, y) => 0.75 * Math.max(0, (y - foot + h * 0.7) / (h * 0.7)), { slip: 0 });
    o.p.line(s, LINE * 3.2, { color: PLUSH_INK, closed: true, press: 0 }).line(s, LINE * 1.6, { color: frame, closed: true, press: 0 });
    if (no) o.block(ell(x, foot - h - 15, 13), PAPER, { w: 3, shade: 0 }).text(no, x, foot - h - 9, 17, 22, TOMATO);
  };

  // The back of one endless bench runs behind all of them.
  at.add('bench', [-BENCH / 2 - 3, -168, BENCH / 2 + 3, 40], (p) => {
    const o = new Hand(p, PLUSH_INK, LINE, 0.8);
    const e = BENCH / 2 + 8;
    o.flat(quad(-e, -150, e * 2, 190), CORAL);
    for (let r = 0; r < 3; r++) for (let i = -3; i <= 3; i++) {
      const [x, y] = [i * 80 + (r % 2) * 40, -118 + r * 46];
      const d = [x, y - 46, x + 40, y, x, y + 46, x - 40, y];
      o.p.tone(d, toned(CORAL), (px, py) => 0.6 * Math.max(0, ((px - x) * 0.5 + (py - y) * 0.87) / 34), { slip: 0 });
      o.line([x, y - 46, x + 40, y], 3, [1, 1]).line([x, y - 46, x - 40, y], 3, [1, 1]).flat([x - 20, y - 12, x - 6, y - 26, x - 2, y - 22, x - 15, y - 9], mix(PAPER, PINK, 0.2));
    }
    for (let r = 0; r < 4; r++) for (let i = -3; i <= 4; i++) o.block(ell(i * 80 - (r % 2) * 40, -118 + r * 46 - 46 + 0, 7), TOMATO, { w: 3, shade: 0 });
    o.flat(quad(-e, -170, e * 2, 24), TOMATO).line([-e, -166, e, -166], LINE, [1, 1]).line([-e, -146, e, -146], LINE, [1, 1]).line([-e, -160, e, -160], 4, [1, 1], CORAL);
    o.haze(-e, -170, e * 2, 220, HAZE, 0.24);
  });

  // Four suitcases, four families.
  house('cases', 430, 560, (o) => {
    trunk(o, -204, -150, 408, 150, TEAL, SUNFLOWER, 0);
    trunk(o, -176, -272, 340, 122, WINE, GOLD, 3);
    trunk(o, -190, -372, 306, 100, BUTTER, TOMATO, 3);
    trunk(o, -124, -484, 258, 112, ROSE, PAPER, 2);
    door(o, 0, -2, 62, 106, PAPER, '7');
    for (const x of [-92, 92]) o.window(x - 24, -110, 48, 54, { glass: mix(SUNFLOWER, PAPER, 0.4), frame: PAPER, curtain: PINK, sill: true });
    // Where they have been. None of them has ever arrived.
    o.block(ell(140, -330, 22), TURQUOISE, { w: 3, shade: 0 }).text('Ω', 140, -322, 26, 30, PAPER, { font: 'Tabela Text' }).block(quad(-168, -350, 54, 32), TOMATO, { w: 3, shade: 0 }).text('VAN', -141, -327, 22, 44, PAPER);
    // Chimney: a thermos. Aerial: a coat hanger.
    o.block(quad(54, -548, 34, 64), TURQUOISE, { w: 4, shade: 0.4 }).block(quad(50, -560, 42, 18), PAPER, { w: 3.6, shade: 0.2 });
    o.line([-60, -484, -60, -528], 4, [1, 1]).p.line([-60, -528, -20, -506, -100, -506], 4, { closed: true, press: 0, color: PLUSH_INK });
    o.box(-28, -14, 56, 16, PAPER, { w: 3.4, shade: 0.2 });
  }, 20);

  // A pair of seats as a semi-detached house: people sit upstairs, and something lives below.
  house('seats', 500, 470, (o) => {
    for (const s of [-1, 1]) {
      const x = s * 120;
      const back = [x - 104, -150, x - 104, -150, x - 112, -360, x - 88, -430, x, -448, x + 88, -430, x + 112, -360, x + 104, -150, x + 104, -150];
      o.block(back, s < 0 ? TOMATO : WINE, { shade: 0.5 });
      for (let i = 0; i < 12; i++) {
        const [px, py] = [x - 72 + (i % 4) * 48, -326 + Math.floor(i / 4) * 52];
        if (i % 3 === 0) o.line([px - 11, py, px - 4, py - 8, px + 4, py + 5, px + 12, py - 4], 5, [0.7, 0.7], SUNFLOWER);
        else if (i % 3 === 1) o.flat(poly(px, py - 9, px + 9, py + 7, px - 9, py + 7), TURQUOISE);
        else o.flat(ell(px, py, 6), PINK);
      }
      const lace = [x - 66, -446, x - 66, -446, x + 66, -446, x + 66, -446, x + 66, -374];
      for (let i = 5; i >= 0; i--) lace.push(x - 66 + (i + 0.5) * 22, -358, x - 66 + i * 22, -374);
      o.block(lace, PAPER, { w: 3.6, shade: 0.2 });
      for (let i = 0; i < 5; i++) o.flat(ell(x - 44 + i * 22, -390, 4), BLUSH);
      o.block(rrect(x - 112, -170, 224, 52, 20), s < 0 ? CORAL : ROSE, { shade: 0.5 });
    }
    for (const x of [-226, 0, 226]) o.line([x, -120, x, 0], 15, [1, 1]).line([x, -120, x, 0], 7, [1, 1], MINT);
    o.box(-218, -122, 436, 122, SHADE, { shade: 0 });
    door(o, -150, -2, 54, 92, SUNFLOWER, undefined);
    o.window(-84, -92, 62, 52, { glass: mix(SUNFLOWER, PAPER, 0.3), frame: PAPER, curtain: TURQUOISE, sill: true });
    o.window(30, -92, 62, 52, { glass: mix(SUNFLOWER, PAPER, 0.3), frame: PAPER, curtain: CORAL, sill: true });
    door(o, 152, -2, 54, 92, TURQUOISE);
    o.block(quad(-30, -152, 60, 32), PAPER, { w: 3.4, shade: 0 }).text('13–14', 0, -129, 21, 50, TOMATO);
  }, 14);

  // A handbag. Nobody has been to the bottom of it and come back.
  house('bag', 420, 540, (o) => {
    for (const [w, c] of [[17, PLUSH_INK], [8, GOLD]] as const) o.p.line([-100, -350, -96, -470, 0, -524, 96, -470, 100, -350], w, { color: c, ends: [1, 1] });
    const body = [-168, 0, -168, 0, -204, -170, -176, -340, -140, -372, 140, -372, 176, -340, 204, -170, 168, 0, 168, 0];
    // What looks out of it.
    o.block([-116, -366, -128, -430, -100, -446, -84, -366], PAPER, { w: 4 }).block(quad(70, -430, 44, 70), SUNFLOWER, { w: 4, shade: 0.3 }).line([78, -414, 106, -414], 3).line([78, -402, 100, -402], 3);
    o.block(body, TURQUOISE, { shade: 0.55 }).within(body, () => {
      for (let i = -5; i <= 5; i++) o.line([i * 56 - 150, -380, i * 56 + 40, 10], 2.6, [1, 1], DEEP).line([i * 56 + 150, -380, i * 56 - 40, 10], 2.6, [1, 1], DEEP);
    }).edge(body);
    o.block(rrect(-178, -388, 356, 34, 14), GOLD, { shade: 0.4 });
    for (const s of [-1, 1]) o.block(ell(s * 13, -402, 17), SUNFLOWER, { shade: 0.5 });
    sign(o, -142, -328, 284, 64, 'OTEL ÇANTA', 'DİBİNİ GÖREN YOK', PAPER, TOMATO, DEEP);
    const pocket = [-130, -4, -130, -4, -142, -150, -120, -190, 120, -190, 142, -150, 130, -4, 130, -4];
    o.block(pocket, TEAL, { shade: 0.4 }).line([-134, -160, -112, -178, 112, -178, 134, -160], 2.6, [1, 1], PAPER);
    door(o, 0, -4, 70, 118, SUNFLOWER);
    for (const x of [-84, 84]) window_(o, x, -86, 25);
    for (const x of [-84, 84]) window_(o, x, -226, 20);
  }, 12);

  // Rings on a stick, warm to the top.
  house('simits', 300, 600, (o) => {
    o.line([0, -40, 0, -590], 17, [1, 1]).line([0, -40, 0, -590], 9, [1, 1], WOOD).block(ell(0, -588, 12), TOMATO, { w: 4 });
    const crust = mix(mix(SUNFLOWER, TOMATO, 0.45), WOOD, 0.4);
    for (let i = 0; i < 11; i++) {
      const w = 116 - i * 4.6;
      const y = -92 - i * 43;
      const x = 7 * Math.sin(i * 2.1);
      const ring = [x - w, y, x - w * 0.8, y - 19, x, y - 25, x + w * 0.8, y - 19, x + w, y, x + w * 0.8, y + 19, x, y + 25, x - w * 0.8, y + 19];
      o.block(ring, i % 4 === 3 ? mix(crust, WOOD, 0.4) : crust, { shade: 0.6 });
      for (let k = 0; k < 15; k++) o.flat(ell(x - w * 0.8 + (k * w * 1.6) / 14, y - 8 + 11 * Math.sin(k * 2.7 + i), 3.6, 2.2, k), BUTTER);
      if (i === 3 || i === 6) window_(o, x + 34 * (i === 3 ? -1 : 1), y + 1, 12);
    }
    o.block([-138, 0, -138, 0, -128, -62, 128, -62, 138, 0, 138, 0], WOOD, { shade: 0.5 });
    door(o, 0, -2, 44, 56, SUNFLOWER);
    sign(o, -132, -132, 264, 60, 'SİMİT KULESİ', 'TEPESİ HEP TAZE', SUNFLOWER, TOMATO, WINE);
  }, 10);

  // The tea urn. As long as it steams, nobody is lost.
  house('urn', 380, 600, (o) => {
    o.box(-150, -92, 300, 92, WOOD, { shade: 0.4 });
    for (const x of [-100, 0, 100]) o.line([x, -88, x, -6], 3, [1, 1]);
    const body = [-86, -96, -86, -96, -124, -130, -134, -260, -110, -330, 110, -330, 134, -260, 124, -130, 86, -96, 86, -96];
    o.block(body, SUNFLOWER, { shade: 0.65 });
    for (const y of [-150, -304]) o.line([-130, y, 0, y + 8, 130, y], 4.4, [1, 1]);
    o.line([-96, -300, -104, -220, -96, -160], 10, [0.3, 0.3], PAPER);
    for (const s of [-1, 1]) o.p.line([s * 132, -290, s * 176, -280, s * 172, -210, s * 132, -210], 13, { color: PLUSH_INK, ends: [1, 1] }).line([s * 132, -290, s * 176, -280, s * 172, -210, s * 132, -210], 6, { color: TOMATO, ends: [1, 1] });
    o.block([-24, -152, 24, -152, 20, -118, 34, -112, 34, -98, 4, -98, -20, -118], BRASS, { w: 4 }).line([-14, -164, 14, -164], 9, [1, 1]);
    // On top: the big pot and the small pot.
    o.block([-76, -332, -92, -378, -76, -412, 76, -412, 92, -378, 76, -332], PAPER, { shade: 0.5 }).block([86, -390, 128, -418, 136, -408, 94, -358], PAPER, { w: 4 });
    o.block([-52, -414, -62, -446, -48, -472, 48, -472, 62, -446, 52, -414], TOMATO, { shade: 0.5 }).block([56, -452, 90, -476, 96, -466, 60, -430], TOMATO, { w: 4 }).p.line([-58, -456, -94, -450, -84, -420, -54, -424], 6, { color: PLUSH_INK, ends: [1, 1] });
    o.block([-40, -472, 0, -494, 40, -472], SUNFLOWER, { w: 4 }).block(ell(0, -500, 9), WINE, { w: 3.6, shade: 0 });
    sign(o, -120, -252, 240, 62, 'ÇAY OCAĞI', 'DEMİNDEN BERİ', TOMATO, SUNFLOWER, PAPER);
    for (let i = 0; i < 5; i++) {
      const x = -118 + i * 59;
      if (Math.abs(x) < 20) continue;
      const g = [x - 10, -128, x - 7, -114, x - 11, -98, x + 11, -98, x + 7, -114, x + 10, -128];
      o.flat(ell(x, -96, 17, 5), PAPER).p.line(ell(x, -96, 17, 5), 3, { closed: true, color: PLUSH_INK });
      o.block(g, mix(TOMATO, SUNFLOWER, 0.2), { w: 3, shade: 0 });
    }
  }, 10);

  // Umbrellas grow wherever it has not rained for weeks.
  house('umbrella', 500, 520, (o) => {
    for (const [w, c] of [[17, PLUSH_INK], [8, WOOD]] as const) o.p.line([0, -470, 0, -40, 8, -6, 36, -6, 44, -34], w, { color: c, ends: [1, 1] });
    const n = 8;
    const R = 236;
    const x = (i: number): number => -R * Math.cos((i / n) * Math.PI);
    for (let i = 0; i < n; i++) {
      const s = [0, -492, 0, -492, x(i) * 0.72, -440 + Math.abs(x(i)) * 0.16, x(i), -300, x(i), -300, (x(i) + x(i + 1)) / 2, -322, x(i + 1), -300, x(i + 1), -300, x(i + 1) * 0.72, -440 + Math.abs(x(i + 1)) * 0.16];
      const c = i % 2 ? BLUSH : TOMATO;
      o.flat(s, c, 0.5).p.tone(s, toned(c), (px, py) => 0.55 * Math.max(0, (py + 390) / 90) + 0.3 * Math.max(0, px / R), { slip: 0 });
      o.p.line(s, LINE * 0.75, { closed: true, press: 0, color: PLUSH_INK });
    }
    o.block(poly(-7, -486, 7, -486, 0, -518), SUNFLOWER, { w: 3.6, shade: 0 });
    // A table for whoever has time, and everybody has.
    o.line([-150, -56, -150, 0], 9, [1, 1]).block(ell(-150, -60, 54, 11), PAPER, { shade: 0.3 }).block([-168, -92, -164, -76, -169, -62, -149, -62, -154, -76, -150, -92], mix(TOMATO, SUNFLOWER, 0.2), { w: 3, shade: 0 });
    for (const px of [-226, -78]) o.block(rrect(px - 26, -40, 52, 40, 12), px < -100 ? TURQUOISE : SUNFLOWER, { shade: 0.4 });
  }, 10);

  // A kiosk made of what it sells.
  house('kiosk', 360, 440, (o) => {
    const paper = mix(PAPER, SUNFLOWER, 0.08);
    const print = (x: number, y: number, w: number, h: number, head: string): void => {
      o.box(x, y, w, h, paper, { w: 3.4, shade: 0.25, slip: 0.4 });
      o.text(head, x + w / 2, y + h * 0.24, h * 0.2, w - 14, WINE);
      o.box(x + 8, y + h * 0.34, w * 0.4, h * 0.34, MINT, { w: 2.4, shade: 0.4, slip: 0 });
      for (let i = 0; i < 6; i++) o.line([i < 3 ? x + w * 0.54 : x + 9, y + h * (i < 3 ? 0.4 + i * 0.12 : 0.76 + (i - 3) * 0.08), x + w - 9, y + h * (i < 3 ? 0.4 + i * 0.12 : 0.76 + (i - 3) * 0.08)], 2, [1, 0.8], mix(PLUSH_INK, PAPER, 0.3));
    };
    o.box(-150, -300, 300, 300, WINE, { shade: 0 });
    print(-150, -300, 98, 110, 'YER VAR');
    print(52, -300, 98, 110, 'YOK CANIM');
    print(-150, -112, 146, 112, 'HÂLÂ DOLMADI');
    print(4, -112, 146, 112, 'KEDİ ŞAHİT');
    o.flat(quad(-52, -300, 104, 184), SHADE).p.tone(quad(-52, -300, 104, 184), GOLD, (_x, y) => 0.6 * Math.max(0, (y + 260) / 140), { slip: 0 });
    o.box(-160, -126, 320, 16, SUNFLOWER, { w: 4, shade: 0.2 });
    // The roof is a hat, folded from the Sunday issue.
    const hat = [-186, -290, -186, -290, 0, -432, 0, -432, 186, -290, 186, -290];
    o.block(hat, paper, { shade: 0.5 }).line([0, -432, -14, -292], 3, [1, 1]);
    for (let i = 0; i < 5; i++) o.line([-96 + i * 6, -330 - i * 16, -24, -330 - i * 16], 2.4, [1, 1], mix(PLUSH_INK, PAPER, 0.35)).line([16, -330 - i * 16, 96 - i * 14, -330 - i * 16], 2.4, [1, 1], mix(PLUSH_INK, PAPER, 0.35));
    sign(o, -150, -316, 300, 54, 'GAZETE', 'DÜNKÜ HABERLER', TOMATO, PAPER, SUNFLOWER);
  }, 14);

  // The barber. His customer got on when the hair was still short.
  house('barber', 420, 470, (o) => {
    const wall = quad(-190, -372, 380, 372);
    o.block(wall, MINT, { shade: 0.4 });
    for (let i = 0; i < 6; i++) o.flat(quad(-190 + i * 64, -368, 30, 366), mix(MINT, PAPER, 0.45));
    o.edge(wall).box(-204, -384, 408, 18, PAPER, { w: 4, shade: 0.2 });
    // One stroke for each day.
    for (let k = 0; k < 8; k++) for (let i = 0; i < 4; i++) o.line([106 + (k % 2) * 38 + i * 7, -262 + Math.floor(k / 2) * 34, 104 + (k % 2) * 38 + i * 7, -240 + Math.floor(k / 2) * 34], 3, [1, 0.7], WINE);
    for (let k = 0; k < 8; k++) o.line([101 + (k % 2) * 38, -242 + Math.floor(k / 2) * 34, 132 + (k % 2) * 38, -260 + Math.floor(k / 2) * 34], 3, [1, 0.7], WINE);
    // Mirror with bulbs, and a shelf full of smells.
    o.block(rrect(-164, -290, 130, 150, 30), GOLD, { shade: 0.3 }).block(rrect(-150, -276, 102, 122, 22), mix(TURQUOISE, PAPER, 0.75), { w: 3.6, shade: 0.2 }).flat(poly(-136, -170, -84, -272, -66, -272, -118, -160), PAPER);
    o.box(-176, -134, 154, 12, WOOD, { w: 3.6, shade: 0 });
    [TOMATO, SUNFLOWER, PINK, TURQUOISE].forEach((c, i) => o.block([-164 + i * 32, -136, -164 + i * 32, -160, -157 + i * 32, -168, -157 + i * 32, -178, -147 + i * 32, -178, -147 + i * 32, -168, -140 + i * 32, -160, -140 + i * 32, -136], c, { w: 3, shade: 0.3, slip: 0.3 }));
    sign(o, -150, -452, 300, 70, 'BERBER', 'SON DURAĞA KADAR', PAPER, TOMATO, DEEP);
    for (const s of [-1, 1]) {
      const pole = rrect(s * 192 - 12, -330, 24, 110, 10);
      o.flat(pole, PAPER).within(pole, () => { for (let i = 0; i < 6; i++) o.flat(poly(s * 192 - 16, -320 + i * 28, s * 192 + 16, -342 + i * 28, s * 192 + 16, -330 + i * 28, s * 192 - 16, -308 + i * 28), i % 2 ? TURQUOISE : TOMATO); }).edge(pole, 4);
    }
  }, 14);
  // His chair: goes behind the customer.
  house('chair', 150, 210, (o) => {
    o.line([0, -10, 0, -70], 21, [1, 1]).line([0, -10, 0, -70], 11, [1, 1], MINT).block(ell(0, -6, 52, 9), MINT, { w: 4, shade: 0.4 });
    o.block(rrect(-58, -96, 116, 34, 14), TOMATO, { shade: 0.5 }).block(rrect(-50, -204, 100, 116, 24), TOMATO, { shade: 0.5 });
    for (const s of [-1, 1]) o.block(rrect(s * 62 - 10, -130, 20, 44, 8), WINE, { w: 4 });
  }, 8);
  // And this grew since then. Goes before him. Origin: his chin.
  at.add('beard', [-62, -26, 74, 190], (p) => {
    const o = new Hand(p, PLUSH_INK, LINE, 0.8);
    const c = mix(PAPER, WINE, 0.12);
    const s = [-46, -20, 0, -8, 46, -20, 50, 40, 36, 100, 48, 150, 68, 172, 34, 184, 2, 168, -14, 110, -40, 60];
    o.block(s, c, { shade: 0.5 });
    for (const [a, b] of [[-26, -4], [-4, 10], [18, 26]] as const) o.line([a, 6, a + 4, 60, b, 110, b + 14, 160], 3, [0.4, 0.3]);
    o.block([24, 92, 40, 84, 44, 104, 40, 118, 24, 108], TOMATO, { w: 3.4, shade: 0 });
  }, 1.1);

  house('hats', 300, 520, (o) => {
    for (const [y, w, h, c, r] of [[0, 270, 116, ROSE, TURQUOISE], [-116, 230, 104, MINT, TOMATO], [-220, 246, 96, SUNFLOWER, WINE], [-316, 180, 100, BLUSH, TURQUOISE]] as const) hatbox(o, 0, y, w, h, c, r);
    door(o, 0, -2, 50, 78, PAPER);
    for (const [y, xs] of [[-152, [-62, 0, 62]], [-250, [-70, 0, 70]], [-350, [-42, 42]]] as const) for (const x of xs) window_(o, x, y, 15);
    o.block([-84, -418, -70, -446, -34, -452, -20, -496, 40, -500, 52, -452, 82, -444, 92, -418, 0, -406], TOMATO, { shade: 0.5 }).line([-26, -462, 50, -462], 9, [1, 1], SUNFLOWER);
  }, 10);

  // Every office has one, and so has every bus.
  house('fern', 340, 500, (o) => {
    const leaf = mix(TURQUOISE, LEATHER, 0.22);
    for (const [x, y, r, a] of [[-104, -300, 78, -0.9], [104, -310, 80, 0.9], [-70, -412, 74, -0.5], [78, -420, 74, 0.5], [-124, -196, 60, -1.3], [126, -206, 62, 1.3], [0, -450, 82, 0]] as const) {
      o.line([0, -90, x * 0.4, y * 0.62, x * 0.9, y + 30], 7, [1, 0.6]);
      const c = Math.cos(a);
      const s = Math.sin(a);
      const pts: number[] = [];
      for (let i = 0; i < 14; i++) {
        const t = (i / 14) * Math.PI * 2 - Math.PI / 2;
        const q = r * (i % 2 ? 1 : 0.76) * (1 - 0.12 * Math.sin(t));
        const [px, py] = [Math.cos(t) * q * 0.86, Math.sin(t) * q];
        pts.push(x + px * c - py * s, y + px * s + py * c);
      }
      o.block(pts, leaf, { shade: 0.6 }).line([x - s * r * 0.7, y + c * r * 0.7, x, y, x + s * r * 0.7, y - c * r * 0.7], 3.4, [1, 0.3], mix(leaf, PAPER, 0.4));
    }
    const tin = quad(-72, -120, 144, 120);
    o.block(tin, SUNFLOWER, { shade: 0.5 }).box(-50, -98, 100, 66, PAPER, { w: 3.4, shade: 0 }).text('ZEYTİN', 0, -58, 26, 90, TOMATO);
  }, 10);

  // A radio that is always on.
  house('radio', 400, 370, (o) => {
    o.p.line([-120, -300, -110, -352, 110, -352, 120, -300], 15, { color: PLUSH_INK, ends: [1, 1] }).line([-120, -300, -110, -352, 110, -352, 120, -300], 7, { color: BRASS, ends: [1, 1] });
    const s = rrect(-190, -304, 380, 300, 34);
    o.block(s, WOOD, { shade: 0.4 }).block(rrect(-168, -282, 336, 190, 20), BUTTER, { w: 4, shade: 0.3 });
    for (let i = 0; i < 8; i++) o.line([-150, -264 + i * 22, 20, -264 + i * 22], 6, [1, 1], mix(WOOD, BUTTER, 0.3));
    o.block(ell(96, -204, 56), PAPER, { shade: 0.3 }).line([96, -204, 128, -238], 6, [1, 0.6], TOMATO).block(ell(96, -204, 9), WINE, { w: 3, shade: 0 });
    for (let i = 0; i < 9; i++) o.line([96 + Math.cos(2.6 + i * 0.52) * 40, -204 + Math.sin(2.6 + i * 0.52) * 40, 96 + Math.cos(2.6 + i * 0.52) * 49, -204 + Math.sin(2.6 + i * 0.52) * 49], 3, [1, 1]);
    door(o, -96, -4, 52, 74, SUNFLOWER);
    for (const x of [0, 58, 116]) o.block(ell(x, -46, 20), TOMATO, { shade: 0.4 }).line([x, -46, x + 8, -60], 4, [1, 1]);
    sign(o, -166, -120, 200, 44, 'RADYO', 'TEK ŞARKI', TOMATO, SUNFLOWER, PAPER);
  }, 8);
}
