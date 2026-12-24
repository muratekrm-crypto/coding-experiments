import { ell, grid, poly, quad, rrect, type Pen } from '../pen.ts';
import { APRICOT, BLUSH, BRICK, CREAM, DARK, LAGOON, mix, PAPER, ROSE, RUST, SAND, SEAWEED, SUNFLOWER, TOMATO, WINE } from '../colors.ts';
import { type Place, wave } from '../place.ts';

/**
 * The stop after all of them: the first street of the game, or what is left of it when nobody lives there. Paper at dawn, long pauses.
 * Everything that moves here is moved by the wind.
 */
const house = (w: number, h: number, wall: number, roof: number, shop: string) => (o: Pen): void => {
  o.wall(-w / 2, -h, w, h + 2, wall).tiles(-w / 2 - 22, -h - 62, w + 44, 74, 24, roof);
  o.panes(grid(-w / 2 + 44, -h + 40, 3, 2, 70, 84, (w - 158) / 2, h > 550 ? 146 : 122), PAPER);
  o.box(-w / 2 + 30, -196, w - 60, 198, DARK, { shade: 0 });
  // Shutters are down; the last one out has written it on them.
  for (let i = 0; i < 6; i++) o.line([-w / 2 + 36, -170 + i * 30, w / 2 - 36, -170 + i * 30], 6, [1, 1], RUST);
  o.sign(0, -226, w - 90, 62, shop, PAPER, TOMATO).sign(0, -92, 190, 58, 'KAPALI', CREAM, WINE, { font: 'Tabela Text', size: 0.6 });
};
export const last: Place = {
  id: 'last', name: 'SON DURAK',
  art: {
    grocer: { box: [-250, -590, 250, 14], draw: house(430, 510, SAND, BRICK, 'BAKKAL') },
    barber: { box: [-230, -680, 230, 14], draw: house(390, 600, ROSE, SEAWEED, 'BERBER') },
    wall: { box: [-520, -190, 520, 14], draw: (o) => { o.wall(-510, -150, 1020, 152, CREAM).box(-516, -166, 1032, 24, BLUSH, { shade: 0 }); for (const [x, y] of [[-380, -90], [-90, -50], [240, -100], [400, -40]] as const) o.box(x, y, 70, 26, SAND, { w: 5, shade: 0 }); } },
    tree: { box: [-260, -640, 260, 14], draw: (o) => {
      // Bare. A kite has stayed.
      const b = (p: number[], w: number): void => void o.line(p, w + 10, [1, 0.3]).line(p, w, [1, 0.2], RUST);
      b([0, 6, -6, -150, 10, -300, 0, -470, 30, -610], 34);
      b([4, -250, -70, -350, -190, -410, -230, -500], 18);
      b([8, -300, 90, -400, 200, -440, 240, -540], 18);
      b([-70, -350, -90, -460, -140, -560], 11);
      b([90, -400, 100, -500, 150, -590], 11);
      o.block(poly(150, -560, 196, -606, 226, -548, 176, -496), TOMATO, { w: 7, shade: 0.3 }).line([176, -496, 160, -450, 186, -420, 168, -380], 5, [1, 0.3]);
    } },
    swing: { box: [-190, -330, 190, 14], draw: (o) => void o.line([-160, 4, -120, -300, 120, -300, 160, 4], 20, [1, 1]).line([-160, 4, -120, -300, 120, -300, 160, 4], 8, [1, 1], TOMATO).line([-80, 4, -118, -290], 12, [1, 1]).line([80, 4, 118, -290], 12, [1, 1]) },
    seat: { box: [-60, -10, 60, 250], draw: (o) => void o.line([-34, 0, -34, 212], 6, [1, 1]).line([34, 0, 34, 212], 6, [1, 1]).box(-46, 208, 92, 18, SUNFLOWER, { w: 7, shade: 0 }) },
    lamp: { box: [-90, -720, 90, 14], draw: (o) => { o.line([0, 4, 0, -640], 17, [1, 0.8]).line([-3, 0, -3, -636], 5, [1, 1], APRICOT).block([-24, 4, -24, 4, -16, -40, 16, -40, 24, 4, 24, 4], WINE, { w: 7, shade: 0 }); o.line([0, -636, 26, -690, 66, -676], 13, [1, 1]).block(ell(66, -654, 24, 18), CREAM, { w: 7, shade: 0.2 }); } },
    shelter: { box: [-260, -330, 260, 14], shade: 230, draw: (o) => {
      o.flat(quad(-206, -246, 412, 206), mix(PAPER, TOMATO, 0.2)).flat(poly(-120, -40, -30, -246, 20, -246, -70, -40), PAPER).edge(quad(-206, -246, 412, 206), 7);
      o.box(-180, -84, 360, 20, BRICK, { w: 7, shade: 0 });
      for (const x of [-206, 206]) o.line([x, 4, x, -256], 16, [1, 1]);
      o.block([-246, -250, -246, -250, -230, -286, 0, -314, 230, -286, 246, -250, 246, -250], LAGOON, { shade: 0.5 });
      o.sign(0, -200, 260, 56, 'SON DURAK', TOMATO, PAPER);
      // Somebody has forgotten a shoe. Of all things.
      o.block([-140, -84, -140, -84, -138, -118, -112, -118, -100, -102, -70, -98, -66, -84, -66, -84], TOMATO, { w: 6, shade: 0.2 }).line([-140, -88, -68, -88], 6, [1, 1], PAPER);
    } },
    pole: { box: [-70, -460, 70, 14], draw: (o) => void o.line([0, 4, 0, -380], 18, [1, 1]).line([0, 0, 0, -380], 7, [1, 1], CREAM).block(ell(0, -396, 54), LAGOON, { shade: 0.3 }).flat(rrect(-28, -418, 52, 36, 8), PAPER).flat(ell(-14, -380, 7), PAPER).flat(ell(12, -380, 7), PAPER) },
    kerbNear: { box: [-300, -230, 300, 50], draw: (o) => { for (const [x, h] of [[-190, 180], [-120, 214], [120, 150], [190, 196]] as const) for (let i = -2; i <= 2; i++) o.p.line([x, 40, x + i * 14, -h * 0.5, x + i * 34, -h + Math.abs(i) * 26], 16, { color: i % 2 ? DARK : WINE, ends: [1, 0.1] }); } },
  },
  row: [{ pic: 'wall', x: -760 }, { pic: 'wall', x: 260 }, { pic: 'wall', x: 1280 }, { pic: 'wall', x: 2300 }, { pic: 'wall', x: 3320 }, { pic: 'grocer', x: -620 }, { pic: 'tree', x: 520 }, { pic: 'barber', x: 1150 }, { pic: 'swing', x: 1800 }, { pic: 'grocer', x: 2500 }, { pic: 'tree', x: 3080, flip: true }],
  walk: [{ pic: 'lamp', x: -420 }, { pic: 'shelter', x: 90 }, { pic: 'pole', x: 440 }],
  near: [{ pic: 'kerbNear', x: 0.6 }],
  live(w) {
    // Nobody is on the swing. It has not noticed.
    w.put('seat', 1800, -296, { rot: 0.24 * wave(w.time * 0.32) * (0.7 + 0.3 * wave(w.time * 0.05)) });
  },
};
