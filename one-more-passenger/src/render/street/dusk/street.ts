import type { PicAtlas } from '../../ink.ts';
import { paintAnimals } from '../noon/animals.ts';
import { paintGarage, paintPassing } from '../noon/things.ts';
import { ell, grid, type Light, paintPanes, Pen, poly, quad, rrect } from './pen.ts';
import { PLACES } from './places/index.ts';
import { APRICOT, BRICK, CREAM, DARK, LAGOON, LINE, mix, PAPER, PINK, ROSE, RUST, SAND, SEAWEED, SUNFLOWER, TOMATO, WINE } from './colors.ts';

/** What stands between the districts, and what every stop has. Windows of these houses go out with the whole city. */
export const HOUSES: readonly { pic: string; w: number; h: number; lights: readonly Light[] }[] = [
  { pic: 'h0', w: 400, h: 470, lights: grid(-160, -430, 3, 2, 62, 92, 129, 146) },
  { pic: 'h1', w: 330, h: 560, lights: grid(-120, -520, 3, 3, 52, 80, 94, 128) },
  { pic: 'h2', w: 460, h: 390, lights: grid(-184, -350, 4, 1, 60, 100, 103, 0) },
  { pic: 'h3', w: 370, h: 510, lights: grid(-140, -470, 3, 2, 60, 100, 110, 150) },
];
const DRESS = [
  { wall: RUST, roof: WINE, shop: 'BÖREK', awn: [SUNFLOWER, PAPER] }, { wall: SAND, roof: BRICK, shop: 'TERZİ', awn: [SEAWEED, PAPER] },
  { wall: ROSE, roof: SEAWEED, shop: 'KAHVEHANE', awn: [TOMATO, PAPER] }, { wall: BRICK, roof: WINE, shop: 'MANAV', awn: [LAGOON, PAPER] },
] as const;
export const WALL = 480;
export const WATER = 512;

export function paintStreet(at: PicAtlas<string>): void {
  const add = (name: string, box: readonly [number, number, number, number], draw: ((o: Pen) => void) | readonly ((o: Pen) => void)[], scale = 0.7): void =>
    at.add(name, box, (typeof draw === 'function' ? [draw] : draw).map((d) => (p) => d(new Pen(p))), scale);
  paintAnimals(at);
  paintGarage(at, { wall: CREAM, lip: BRICK, board: TOMATO, sub: 'ŞEHRİN SON USTASI' });
  paintPassing(at);
  paintPanes(at);

  HOUSES.forEach(({ pic, w, h, lights }, i) => {
    const d = DRESS[i]!;
    add(pic, [-w / 2 - 34, -h - 130, w / 2 + 34, 14], [
      (o) => {
        if (i % 2) o.wall(-w / 2, -h, w, h + 2, d.wall).box(-w / 2 - 16, -h - 24, w + 32, 32, d.roof, { shade: 0 }).tank(-w / 2 + 50, -h - 22, 90, 50, TOMATO).aerial(w / 2 - 60, -h - 22, 90);
        else o.tiles(-w / 2 - 26, -h - 80, w + 52, 88, 34, d.roof).wall(-w / 2, -h, w, h + 2, d.wall);
        o.panes(lights, CREAM);
        lights.forEach(([x, y, ww, hh], k) => {
          if (k % 4 === 1) o.cooler(x + 6, y + hh + 10, PAPER);
          else if (k % 3 === 0) o.box(x - 12, y + hh - 18, ww + 24, 32, d.roof, { w: 6, shade: 0.2 });
          else o.line([x - 8, y + hh + 6, x + ww + 8, y + hh + 6], 8, [1, 1]);
        });
      },
      (o) => {
        o.box(-w / 2 + 26, -146, w - 52, 148, DARK, { shade: 0 });
        o.box(w / 2 - 110, -130, 62, 132, d.roof, { w: 7, shade: 0 });
        o.awning(-w / 2 + 14, -196, w - 28, 66, 7, d.awn[0], d.awn[1]).sign(0, -218, w * 0.62, 52, d.shop, PAPER, TOMATO);
      },
    ]);
  });
  add('yard', [-WALL / 2 - 8, -170, WALL / 2 + 8, 14], (o) => {
    o.p.fill([-200, -110, -190, -146, -120, -160, -40, -146, 60, -158, 150, -142, 210, -110], SEAWEED, { slip: 0 });
    o.wall(-WALL / 2 - 4, -116, WALL + 8, 118, RUST).box(-WALL / 2 - 6, -130, WALL + 12, 22, BRICK, { shade: 0 });
    for (const [x, y] of [[-160, -74], [-20, -40], [130, -84]] as const) o.box(x, y, 58, 22, BRICK, { w: 4, shade: 0 });
  });
  // One swell of the dusk, to be laid end to end.
  add('water', [-WATER / 2 - 2, -70, WATER / 2 + 2, 40], (o) => {
    const s = quad(-WATER / 2 - 2, -58, WATER + 4, 98);
    o.flat(s, mix(TOMATO, WINE, 0.5)).p.tone(s, WINE, (_x, y) => 0.6 * Math.max(0, (y + 40) / 70), { slip: 0 });
    o.line([-WATER / 2 - 2, -58, WATER / 2 + 2, -58], 7, [1, 1]);
    for (const [x, y, w, c] of [[-180, -34, 90, SUNFLOWER], [-20, -14, 120, APRICOT], [150, -38, 70, SUNFLOWER], [90, 12, 110, APRICOT], [-160, 10, 60, PINK]] as const) o.line([x - w / 2, y, x - w / 4, y - 9, x, y, x + w / 4, y - 9, x + w / 2, y], 8, [0.2, 0.2], c);
  });
  add('lamppost', [-70, -560, 70, 14], (o) => {
    o.line([0, 4, 0, -470], 17, [1, 0.8]).line([-3, 0, -3, -466], 5, [1, 1], APRICOT).block([-22, 4, -22, 4, -15, -40, 15, -40, 22, 4, 22, 4], WINE, { w: 7, shade: 0 });
    o.block(poly(-26, -470, -36, -530, 36, -530, 26, -470), WINE, { w: 8, shade: 0 }).block(poly(-46, -528, 0, -554, 46, -528), BRICK, { w: 7, shade: 0 });
  });
  add('lamplight', [-34, -540, 34, -462], (o) => void o.flat(poly(-22, -474, -30, -524, 30, -524, 22, -474), SUNFLOWER).flat(poly(-12, -474, -16, -524, 2, -524, 0, -474), mix(SUNFLOWER, PAPER, 0.7)));
  add('pole', [-70, -460, 70, 14], (o) => void o.line([0, 4, 0, -380], 18, [1, 1]).line([0, 0, 0, -380], 7, [1, 1], CREAM).block(ell(0, -396, 54), LAGOON, { shade: 0.3 }).flat(rrect(-28, -418, 52, 36, 8), PAPER).flat(ell(-14, -380, 7), PAPER).flat(ell(12, -380, 7), PAPER));
  // Under the car lies whoever will have it ready tomorrow.
  add('boots', [-60, -58, 108, 10], (o) => {
    for (const y of [-26, -12]) o.line([72, y - 2, -10, y], 24, [1, 1]).line([72, y - 2, -10, y], 13, [1, 1], LAGOON);
    o.block([-18, 0, -30, -8, -32, -44, -22, -52, -10, -46, -12, -26, 4, -22, 4, 0], WINE, { w: 6, shade: 0.4 });
  });
  // Names of the stops.
  for (const { id, name } of Object.values(PLACES)) add(`n_${id}`, [-190, -44, 190, 44], (o) => void o.sign(0, 0, 350, 66, name, id.length % 2 ? PAPER : SUNFLOWER, TOMATO, { size: 0.62 }));
  // Where one act ends and the city begins.
  add('gate', [-500, -760, 500, 14], [
    (o) => { for (const x of [-380, 380]) o.lattice(x, -500, 2, 34).box(x - 60, -36, 120, 40, WINE, { shade: 0 }); },
    (o) => {
      o.box(-480, -730, 960, 250, LAGOON, { shade: 0.3 }).p.line(quad(-462, -712, 924, 214), 7, { closed: true, press: 0, color: PAPER });
      o.text('ŞEHİR', -210, -580, 118, 420, PAPER, { shadow: 7, ink: DARK }).text('NÜFUS', 220, -636, 50, 380, PAPER, { font: 'Tabela Text' }).text('1.000.000', 220, -556, 78, 420, SUNFLOWER, { shadow: 5, ink: DARK });
    },
  ]);
  // What the wind has.
  add('bag', [-60, -80, 60, 60], (o) => {
    const s = [-34, -20, -44, 10, -38, 40, 0, 50, 36, 38, 42, 4, 30, -20, 26, -58, 14, -58, 10, -24, -12, -24, -16, -60, -28, -58];
    o.block(s, PAPER, { w: 6, shade: 0.4 }).line([-20, 0, -26, 28], 4, [0.4, 0.2]).line([16, -6, 24, 24], 4, [0.4, 0.2]).text('İYİ GÜNLER', 0, 20, 14, 62, TOMATO, { font: 'Tabela Text' });
  }, 1);
  add('paper', [-56, -44, 56, 44], (o) => { o.block([-46, -26, -10, -34, 46, -24, 40, 26, -4, 20, -44, 32], PAPER, { w: 6, shade: 0.2 }).text('AKŞAM', -4, -8, 18, 66, LINE, { font: 'Tabela Text' }); for (let i = 0; i < 3; i++) o.line([-32, 2 + i * 7, 28, 1 + i * 7], 3, [1, 0.8]); }, 1);
}
