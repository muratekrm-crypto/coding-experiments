import { type PicAtlas, toned } from '../../ink.ts';
import { ell, Hand, lumps, poly, quad, rrect } from '../../street/kit.ts';
import { COAT } from '../../street/noon/animals.ts';
import { dice } from '../bean.ts';
import { BRASS, BUTTER, CRUST, DEEP, DUSK, GOLD, ICE, INK, LILAC, MINT, mix, PAPER, PINK, PLUM, POCKET_INK, ROSE, SEA, SHADE, SUNFLOWER, TOMATO, TURQUOISE, WOOD } from './colors.ts';
import { coin, knob } from './far.ts';

const LINE = 4.8;
/** The hem behind the houses joins itself after this. */
export const HEM = 480;

/** What has been lost in a pocket, and who lives in it now. Every window has a light: there is no day down here. Origin: middle of the foot. */
export function paintHouses(at: PicAtlas<string>): void {
  const house = (name: string, w: number, h: number, draw: (o: Hand) => void, side = 26, scale = 1): void =>
    at.add(name, [-w / 2 - side, -h, w / 2 + side, 6], (p) => {
      const o = new Hand(p, POCKET_INK, LINE, 0.8);
      draw(o);
      p.flecks(-w / 2 - side, -h, w + side * 2, h, 0.5);
      o.haze(-w / 2 - side, -h, w + side * 2, h + 8, DUSK, 0.1);
    }, scale);
  const sign = (o: Hand, x: number, y: number, w: number, h: number, big: string, small: string, bg: number, fg: number, sub: number): void => {
    o.board(x, y, w, h, bg, { r: 6 });
    o.text(big, x + w / 2, y + h * 0.6, h * 0.62, w - 34, fg, { shadow: 2.4, ink: POCKET_INK });
    o.text(small, x + w / 2, y + h * 0.88, h * 0.235, w * 0.84, sub, { font: 'Tabela Text' });
  };
  const door = (o: Hand, x: number, foot: number, w: number, h: number, frame: number): void => {
    const s = [x - w / 2, foot, x - w / 2, foot, x - w / 2, foot - h * 0.66, x, foot - h, x + w / 2, foot - h * 0.66, x + w / 2, foot, x + w / 2, foot];
    o.flat(s, SUNFLOWER).p.tone(s, TOMATO, (_x, y) => 0.7 * Math.max(0, (foot - h * 0.3 - y) / (h * 0.7)), { slip: 0 });
    o.p.line(s, LINE * 3.2, { color: POCKET_INK, closed: true, press: 0 }).line(s, LINE * 1.6, { color: frame, closed: true, press: 0 });
  };
  /** Lamp light in a window, with somebody's curtain. */
  const pane = (o: Hand, x: number, y: number, w: number, h: number, frame = PAPER): void => {
    o.window(x - w / 2, y - h / 2, w, h, { glass: SUNFLOWER, frame, curtain: ROSE, sill: true });
  };

  // The hem of the pocket runs behind everything.
  at.add('hem', [-HEM / 2 - 3, -188, HEM / 2 + 3, 40], (p) => {
    const o = new Hand(p, POCKET_INK, LINE, 0.8);
    const e = HEM / 2 + 8;
    o.flat(quad(-e, -170, e * 2, 210), PLUM).p.tone(quad(-e, -170, e * 2, 210), toned(PLUM), (_x, y) => 0.7 * Math.max(0, (y + 120) / 150), { slip: 0 });
    for (let i = 0; i < 40; i++) o.line([-e + i * 12.5, -160, -e + i * 12.5 - 14, 40], 1.8, [1, 1], mix(PLUM, INK, 0.5));
    o.line([-e, -170, e, -170], LINE * 1.2, [1, 1]);
    // An overlock seam, by someone in a hurry.
    const zig: number[] = [];
    for (let i = -11; i <= 11; i++) zig.push(i * 24, i % 2 ? -180 : -134);
    o.p.line(zig.flatMap((v, i) => (i % 2 ? [] : [v, zig[i + 1]!, v, zig[i + 1]!])), 11, { color: POCKET_INK, ends: [1, 1] }).line(zig.flatMap((v, i) => (i % 2 ? [] : [v, zig[i + 1]!, v, zig[i + 1]!])), 5.4, { color: mix(TURQUOISE, PAPER, 0.24), ends: [1, 1] });
    for (let i = 0; i < 20; i++) o.line([-HEM / 2 + i * 24 + 4, -112, -HEM / 2 + i * 24 + 18, -112], 4.4, [1, 1], mix(TURQUOISE, PAPER, 0.1));
    o.haze(-e, -190, e * 2, 240, DUSK, 0.34);
  });

  // I. A button from the coat of somebody large.
  house('button', 420, 460, (o) => {
    knob(o, 0, -226, 206, TURQUOISE, SUNFLOWER, 0);
    // Behind each hole a kitchen. In one of them somebody is washing up.
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const [x, y] = [sx * 55.6, -226 + sy * 55.6];
      const h = ell(x, y, 33, 33, 0, 12);
      o.within(h, () => {
        o.p.tone(h, TOMATO, (_x, yy) => 0.6 * Math.max(0, (y + 4 - yy) / 36), { slip: 0 });
        if (sx * sy > 0) o.flat([x - 40, y - 40, x - 4, y - 40, x - 18, y, x - 40, y + 26], ROSE).flat([x + 40, y - 40, x + 4, y - 40, x + 18, y, x + 40, y + 26], ROSE);
        else o.flat(ell(x, y + 20, 17, 20), POCKET_INK).flat(ell(x, y - 6, 11, 12), POCKET_INK);
      }).edge(h, LINE);
      o.box(x - 38, y + 30, 76, 10, PAPER, { w: 3.6, shade: 0 });
    }
    o.block([-150, 0, -150, 0, -132, -58, 132, -58, 150, 0, 150, 0], DEEP, { shade: 0.4 });
    door(o, 0, -2, 56, 92, PAPER);
    for (const x of [-92, 92]) o.block(rrect(x - 22, -46, 44, 26, 5), SUNFLOWER, { w: 3.4, shade: 0 }).line([x, -46, x, -20], 3, [1, 1]);
    // Chimney and aerial.
    o.box(96, -430, 30, 60, ROSE, { shade: 0.4 }).box(90, -440, 42, 14, PAPER, { w: 3.6, shade: 0 });
  }, 16);

  // II. A glove whose other half got out at the wrong stop.
  house('glove', 400, 600, (o) => {
    const wool = SEA;
    const finger = (x: number, top: number, w: number, lean: number, foot: number): void => {
      const s = [x - w, foot, x - w, foot, x - w + lean, top + w * 0.7, x + lean * 1.1, top, x + w + lean, top + w * 0.7, x + w, foot, x + w, foot];
      o.block(s, wool, { shade: 0.55 });
      o.within(s, () => {
        for (let y = top + 26; y < foot; y += 13) for (let i = -4; i <= 4; i++) o.line([x + i * 13 - 6 + lean * 0.8, y - 4, x + i * 13 + lean * 0.8, y + 3, x + i * 13 + 6 + lean * 0.8, y - 4], 2.2, [1, 1], mix(wool, INK, 0.34));
        o.flat(quad(x - w * 1.6 + lean, top + 40, w * 3.2, 13), PAPER).flat(quad(x - w * 1.6 + lean, top + 62, w * 3.2, 7), ROSE);
      }).edge(s);
      for (let i = 0; i < 2; i++) o.block(rrect(x - 13 + lean * (0.8 - i * 0.2), top + 86 + i * 56, 26, 34, 6), i ? BUTTER : SUNFLOWER, { w: 4, shade: 0 });
    };
    finger(-112, -468, 34, -22, -250);
    finger(-40, -560, 36, -8, -250);
    finger(38, -576, 37, 4, -250);
    finger(112, -512, 34, 18, -250);
    // Thumb.
    o.block([-150, -110, -176, -190, -214, -262, -204, -306, -166, -300, -140, -250, -120, -190], wool, { shade: 0.5 });
    const palm = [-142, -76, -142, -76, -152, -270, -146, -300, 148, -300, 154, -270, 142, -76, 142, -76];
    o.block(palm, wool, { shade: 0.5 }).within(palm, () => {
      for (let y = -290; y < -80; y += 13) for (let i = -12; i <= 12; i++) o.line([i * 13 - 6, y - 4, i * 13, y + 3, i * 13 + 6, y - 4], 2.2, [1, 1], mix(wool, INK, 0.34));
    }).edge(palm);
    sign(o, -132, -268, 264, 70, 'TEK ELDİVEN', 'PANSİYON · EŞİ ARANIYOR', PAPER, TOMATO, DEEP);
    for (const x of [-86, 0, 86]) pane(o, x, -148, 42, 44);
    // The cuff.
    const cuff = [-156, 0, -156, 0, -160, -92, 160, -92, 156, 0, 156, 0];
    o.block(cuff, ROSE, { shade: 0.5 }).within(cuff, () => { for (let i = -8; i <= 8; i++) o.line([i * 20, -90, i * 20, 0], 5, [1, 1], mix(ROSE, INK, 0.3)); }).edge(cuff);
    door(o, 0, -2, 56, 84, SUNFLOWER);
  }, 26);

  // III. The square of small change.
  house('coins', 520, 470, (o) => {
    for (let i = 0; i < 4; i++) o.box(-246 + i * 40, -28 - i * 28, 492 - i * 80, 28, i % 2 ? BRASS : GOLD, { shade: 0.45 });
    for (let i = 0; i < 4; i++) for (let k = 0; k < 24 - i * 4; k++) o.line([-236 + i * 40 + k * 20.4, -24 - i * 28, -236 + i * 40 + k * 20.4, -5 - i * 28], 2.2, [1, 1], mix(BRASS, INK, 0.5));
    coin(o, 0, -286, 172, mix(PAPER, TURQUOISE, 0.32), '1');
    o.text('YOLCU', 0, -178, 34, 150, mix(DEEP, INK, 0.3));
    sign(o, -150, -92, 300, 62, 'BOZUK PARA', 'MEYDANI · PAZARLIK YAPILIR', TOMATO, PAPER, PAPER);
    // Visitors have thrown crumbs in, for luck.
    for (let i = 0; i < 9; i++) o.block(ell(-214 + i * 53, -4 - 8 * dice(i, 3), 9, 7, i), CRUST, { w: 3, shade: 0.3 });
  }, 12);

  // IV. A matchbox, half open: the upper floor has a balcony.
  house('match', 380, 420, (o) => {
    // The tray, with beds in it.
    o.box(-96, -232, 300, 116, WOOD, { shade: 0.3 }).flat(quad(-88, -224, 284, 74), SHADE).p.tone(quad(-88, -224, 284, 74), SUNFLOWER, (x) => 0.7 * Math.max(0, 1 - Math.abs(x - 140) / 110), { slip: 0 });
    for (let i = 0; i < 5; i++) o.line([112 + i * 17, -154, 112 + i * 17, -206], 8, [1, 1]).line([112 + i * 17, -154, 112 + i * 17, -206], 4, [1, 1], WOOD).block(ell(112 + i * 17, -212, 7, 9), TOMATO, { w: 3, shade: 0 });
    o.box(-188, -380, 260, 380, TOMATO, { shade: 0.45 });
    o.p.tone(quad(-188, -380, 260, 380), toned(TOMATO), () => 0.12, { slip: 0 });
    // The picture on the box: a dolmuş, of course.
    o.block(rrect(-164, -352, 212, 150, 8), BUTTER, { w: 4, shade: 0.2 });
    o.block([-138, -240, -138, -240, -142, -300, -120, -318, 0, -318, 4, -290, 24, -284, 28, -240, 28, -240], TURQUOISE, { w: 4, shade: 0.3 }).flat(quad(-124, -304, 100, 26), PAPER);
    for (const x of [-104, -8]) o.block(ell(x, -238, 15), PAPER, { w: 6, shade: 0 });
    sign(o, -176, -188, 236, 62, 'KİBRİT APT.', 'SIGARA İÇİLMEZ', PAPER, TOMATO, DEEP);
    door(o, -58, -2, 58, 98, BUTTER);
    pane(o, -136, -70, 44, 50);
    pane(o, 26, -70, 44, 50);
    // The striking side, worn by many.
    o.box(72, -116, 116, 116, mix(PLUM, INK, 0.3), { shade: 0.3 });
    for (let i = 0; i < 22; i++) o.flat(ell(82 + (i * 37) % 98, -106 + (i * 23) % 98, 3), mix(PLUM, PINK, 0.5));
    pane(o, 130, -58, 46, 46);
  }, 14);

  // V. Eleven metres of thread, furnished.
  house('spool', 300, 560, (o) => {
    o.block([-124, 0, -124, 0, -132, -30, -98, -76, 98, -76, 132, -30, 124, 0, 124, 0], WOOD, { shade: 0.5 });
    const reel = [-104, -76, -104, -76, -112, -270, -104, -470, 104, -470, 112, -270, 104, -76, 104, -76];
    o.block(reel, ROSE, { shade: 0.55 }).within(reel, () => {
      for (let i = 0; i < 40; i++) o.line([-116, -82 - i * 10, 116, -88 - i * 10 + 5 * Math.sin(i * 1.7)], 2.4, [1, 1], mix(ROSE, INK, 0.36));
    }).edge(reel);
    o.block([-132, -470, -132, -470, -98, -516, 98, -516, 132, -470, 132, -470], WOOD, { shade: 0.4 }).block(ell(0, -524, 34, 12), SHADE, { w: 4, shade: 0 });
    for (const [x, y] of [[-50, -410], [48, -360], [-44, -290], [52, -230], [-50, -170]] as const) pane(o, x, y, 40, 44);
    // Outside stairs, for the brave: the end of the thread.
    o.p.line([104, -440, 150, -380, 118, -300, 148, -210, 116, -130, 146, -40, 130, 0], 8, { color: POCKET_INK, ends: [1, 1] }).line([104, -440, 150, -380, 118, -300, 148, -210, 116, -130, 146, -40, 130, 0], 4, { color: ROSE, ends: [1, 1] });
    sign(o, -92, -66, 184, 50, 'İPLİK', 'EN İNCE AİLELER İÇİN', SUNFLOWER, TOMATO, DEEP);
  }, 14);

  // VI. The highest mountain of the country.
  house('crumb', 440, 380, (o) => {
    const s = [-206, 0, -206, 0, -196, -96, -146, -150, -110, -236, -40, -286, 40, -262, 84, -286, 140, -210, 186, -130, 206, -50, 204, 0, 204, 0];
    o.block(s, CRUST, { shade: 0.7 });
    for (const [x, y, r] of [[-116, -110, 24], [-30, -190, 30], [70, -150, 26], [124, -70, 22], [-50, -70, 18], [20, -76, 14]] as const) o.p.line(ell(x, y, r, r * 0.7), 4, { color: mix(CRUST, INK, 0.5), closed: true }).tone(ell(x, y, r, r * 0.7), mix(CRUST, INK, 0.5), () => 0.4, { slip: 0 });
    for (let i = 0; i < 15; i++) o.block(ell(-160 + (i * 97) % 320, -40 - (i * 61) % 190, 13, 8, i * 0.8), BUTTER, { w: 3.4, shade: 0.2 });
    // Conquered, on a Tuesday.
    o.line([-34, -280, -34, -374], 7, [1, 1]).block([-32, -372, 10, -380, 44, -366, 42, -330, 8, -342, -32, -332], TOMATO, { w: 4, shade: 0.2 }).flat(ell(2, -354, 9), PAPER);
    sign(o, -112, -62, 224, 56, 'KIRINTI DAĞI', 'RAKIM 3 SANTİM', PAPER, TOMATO, DEEP);
  }, 10);

  // VII. A tree of lint on a toothpick.
  house('lint', 330, 470, (o) => {
    o.line([0, 0, 6, -240], 19, [1, 1]).line([0, 0, 6, -240], 10, [1, 1], WOOD);
    for (const [x, y, rx, ry, k] of [[-70, -230, 92, 74, 3], [74, -250, 90, 78, 5], [4, -340, 116, 96, 8]] as const) {
      const c = k === 5 ? LILAC : mix(LILAC, TURQUOISE, 0.45);
      o.block(lumps(x, y, rx, ry, 11, k, 0.12), c, { shade: 0.6 });
      for (let i = 0; i < 15; i++) {
        const a = dice(i, k) * 6.283;
        const r = 0.5 + 0.5 * dice(i, k + 1);
        o.line([x + Math.cos(a) * rx * r * 0.7, y + Math.sin(a) * ry * r * 0.7, x + Math.cos(a + 0.3) * rx * r * 0.95, y + Math.sin(a + 0.3) * ry * r * 0.95, x + Math.cos(a + 0.5) * rx * r * 1.18, y + Math.sin(a + 0.5) * ry * r * 1.1], 3, [0.6, 0.3], mix(c, i % 2 ? PAPER : INK, 0.4));
      }
    }
    // What has got caught in it: a ticket, a sequin, a crumb.
    o.block(poly(-96, -262, -50, -276, -44, -250, -90, -236), PAPER, { w: 3.6, shade: 0 }).text('34', -70, -248, 18, 30, TOMATO).block(ell(50, -350, 13), SUNFLOWER, { w: 3.6, shade: 0.3 }).block(ell(92, -224, 11, 8), CRUST, { w: 3.6, shade: 0.3 });
    o.block(rrect(-54, -34, 108, 36, 8), mix(DEEP, INK, 0.2), { shade: 0.3 });
  }, 8);

  // VIII. A peppermint. It has been here since the holidays.
  house('candy', 400, 420, (o) => {
    for (const s of [-1, 1]) {
      const w = [s * 96, -210, s * 186, -290, s * 196, -250, s * 178, -214, s * 200, -176, s * 184, -130];
      o.block(w, MINT, { shade: 0.4 }).line([s * 104, -212, s * 170, -262], 4, [1, 0.4]).line([s * 104, -206, s * 172, -162], 4, [1, 0.4]);
    }
    const ball = ell(0, -210, 128, 128, 0, 20);
    o.block(ball, PAPER, { shade: 0.45 }).within(ball, () => {
      for (let i = 0; i < 6; i++) {
        const a = i * 1.0472;
        o.flat([0, -210, Math.cos(a) * 70 - Math.sin(a) * 16, -210 + Math.sin(a) * 70 + Math.cos(a) * 16, Math.cos(a + 0.34) * 150, -210 + Math.sin(a + 0.34) * 150, Math.cos(a + 0.86) * 150, -210 + Math.sin(a + 0.86) * 150, Math.cos(a + 0.5) * 60, -210 + Math.sin(a + 0.5) * 60], TOMATO);
      }
    }).edge(ball).line([-76, -270, -50, -300, -14, -314], 12, [0.4, 0.3], PAPER);
    // Below it the shop.
    o.box(-124, -104, 248, 104, DEEP, { shade: 0.4 }).awning(-124, -112, 248, 44, 8, TOMATO, PAPER);
    o.window(-104, -58, 92, 46, { glass: SUNFLOWER, frame: PAPER, sill: true });
    door(o, 66, -2, 48, 62, PAPER);
    o.board(-84, -156, 168, 40, SUNFLOWER, { r: 6 }).text('NANE', 0, -124, 32, 130, TOMATO, { shadow: 2.4, ink: POCKET_INK });
  }, 12);

  // IX. The flat of the cat. A slipper, cut open like a doll's house, for everybody to see: it has always lived here.
  house('kedi', 620, 440, (o) => {
    const felt = mix(ROSE, PLUM, 0.24);
    const shoe = [-300, 0, -300, 0, -304, -300, -286, -366, -230, -384, -170, -372, -140, -330, -40, -262, 110, -224, 236, -180, 296, -100, 300, -30, 292, 0, 292, 0];
    o.block(shoe, felt, { shade: 0.6 });
    o.block([-318, -8, 312, -8, 316, 6, -322, 6], INK, { w: 4, shade: 0 });
    // Trimming.
    const fluff = [-308, -340, -290, -396, -230, -412, -166, -400, -122, -352, -140, -326, -176, -356, -232, -368, -280, -352, -290, -326];
    o.block(fluff, PAPER, { shade: 0.5 });
    // The room, wallpaper with fish.
    const room = [-262, -22, -262, -22, -264, -282, -250, -318, -176, -318, -150, -290, -40, -226, 100, -190, 196, -152, 216, -100, 216, -22, 216, -22];
    o.flat(room, mix(SUNFLOWER, PAPER, 0.3)).within(room, () => {
      for (let i = 0; i < 26; i++) {
        const [x, y] = [-250 + (i % 9) * 56 + (Math.floor(i / 9) % 2) * 28, -290 + Math.floor(i / 9) * 62];
        o.flat([x - 11, y, x, y - 6, x + 9, y, x, y + 6], GOLD).flat(poly(x + 7, y, x + 15, y - 6, x + 15, y + 6), GOLD);
      }
      o.flat(quad(-270, -58, 500, 40), mix(WOOD, TOMATO, 0.3)).line([-270, -58, 230, -58], 4, [1, 1]);
      // A lamp, and its light.
      o.p.tone([-120, -200, -20, -58, -230, -58], PAPER, () => 0.5, { slip: 0 });
    });
    o.p.line(room, LINE * 2.6, { closed: true, press: 0, color: POCKET_INK }).line(room, LINE * 1.1, { closed: true, press: 0, color: PAPER });
    o.line([-124, -304, -124, -236], 4, [1, 1]).block([-156, -204, -156, -204, -140, -240, -108, -240, -92, -204, -92, -204], TURQUOISE, { w: 4, shade: 0.4 });
    // The landlord in oil.
    o.block(quad(-244, -270, 76, 92), GOLD, { shade: 0.3 }).flat(quad(-234, -260, 56, 72), DEEP);
    o.flat([-226, -190, -224, -224, -228, -250, -214, -240, -206, -242, -198, -240, -184, -250, -188, -224, -186, -190], COAT).flat([-206, -222, -198, -196, -214, -196], PAPER);
    for (const x of [-215, -197]) o.flat(ell(x, -226, 6, 5), PAPER).flat(ell(x + 1.5, -225, 2.6), INK);
    // Armchair: a mitten with marks of claws. Bowl. Set, with the only programme.
    o.block([-240, -40, -248, -100, -234, -152, -196, -164, -160, -150, -150, -104, -110, -110, -100, -84, -104, -40], SEA, { shade: 0.5 });
    for (let i = 0; i < 3; i++) o.line([-228 + i * 10, -138, -234 + i * 10, -92], 3.4, [0.6, 0.3], ICE);
    o.line([-232, -40, -232, -24], 6, [1, 1]).line([-112, -40, -112, -24], 6, [1, 1]);
    o.block([-66, -26, -66, -26, -76, -52, -10, -52, -20, -26, -20, -26], ROSE, { w: 4, shade: 0.4 }).text('KEDİ', -43, -33, 13, 38, PAPER).block([-70, -54, -56, -66, -30, -66, -16, -54], CRUST, { w: 3.6, shade: 0.3 });
    o.box(30, -112, 116, 82, WOOD, { shade: 0.4 }).block(rrect(40, -102, 76, 56, 10), ICE, { w: 4, shade: 0.2 }).flat([54, -74, 74, -86, 94, -74, 74, -62], TOMATO).flat(poly(92, -74, 106, -84, 106, -64), TOMATO).flat(ell(64, -76, 2.6), INK);
    for (let i = 0; i < 2; i++) o.block(ell(130, -90 + i * 22, 6), PAPER, { w: 3, shade: 0 });
    o.line([80, -112, 60, -146], 3.6, [1, 1]).line([80, -112, 104, -148], 3.6, [1, 1]).line([44, -30, 40, -22], 6, [1, 1]).line([132, -30, 136, -22], 6, [1, 1]);
    // A calendar on which every day is Sunday.
    o.block(quad(8, -186, 44, 50), PAPER, { w: 3.6, shade: 0 }).flat(quad(8, -186, 44, 14), TOMATO).text('PAZAR', 30, -150, 13, 38, POCKET_INK);
    sign(o, 58, -238, 196, 54, 'KEDİ', 'EZELDEN BERİ', TURQUOISE, PAPER, PAPER);
  }, 12);
}
