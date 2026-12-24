import { Texture, type TextureSource } from 'pixi.js';
import { arc, ell, type Painter, PicAtlas, poly, rrect, type Pic } from '../../render/ink.ts';
import { paintFarGiants, type GiantKind } from '../../render/giants/index.ts';
import { Hand, quad } from '../../render/street/kit.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../render/palette.ts';
import { MAP } from '../../core/data/text4.ts';
import { SHEET, SPOTS } from './spots.ts';

/** The city map: a road map of paper that has been folded too often, printed in the six inks. */
export interface MapArt {
  source: TextureSource;
  pic: Record<string, Pic>;
  giants: TextureSource;
  giant: Record<GiantKind, Pic>;
  /** Width of the figures at FIGURE px. */
  advance: Map<string, number>;
  destroy(): void;
}

/** Opens and folds the map: C, for city. M is the megaphone's, in every act. */
export const MAP_KEY = 'KeyC';
export const FIGURE = 100;
/** Bare paper of this map, and what is printed on it. */
export const LAND = mix(PAPER, SUNFLOWER, 0.17);
const BLOCK = mix(LAND, PINK, 0.25);
const PARK = mix(LAND, TURQUOISE, 0.26);
const SEA = mix(mix(TURQUOISE, PAPER, 0.42), INK, 0.03);
const GREY = mix(LAND, INK, 0.42);
const { w: W, h: H } = SHEET;
export const FUSE = { x0: 0, x1: 340, y: 404 } as const;

/** The roads, from spot to spot. */
const ROADS: readonly (readonly string[])[] = [['pier', 'bazaar', 'airport'], ['pier', 'wedding-street', 'bathhouse', 'factory', 'high-rise'], ['campus', 'ministry', 'stadium', 'high-rise'], ['campus', 'wedding-street', 'bazaar', 'factory', 'airport'], ['ministry', 'bathhouse', 'bazaar'], ['stadium', 'bathhouse'], ['stadium', 'factory']];

const ALL = quad(-W / 2 + 6, -H / 2 + 6, W - 12, H - 12);
/** One strip of the city, so that no single step takes long. */
const blocks = (from: number, to: number) => (o: Hand): void => {
  if (from < -H / 2) o.flat(ALL, LAND, 0.6);
  o.within(ALL, () => {
    // Blocks of houses, as a town planner sees them from the third floor of the ministry.
    // The streets are nearly straight: they follow goats that knew what they were doing.
    const at = (x: number, y: number): [number, number] => [x + 24 * Math.sin(y / 150 + 0.6) + 10 * Math.sin(x / 90), y + 30 * Math.sin(x / 260 + 1) + 8 * Math.sin(y / 60 + x / 120)];
    let k = 0;
    for (let y = -500; y < 480;) {
      const h = 38 + 26 * Math.abs(Math.sin(y * 0.37));
      for (let x = -800; x < 790;) {
        k++;
        const n = Math.abs(Math.sin(k * 12.9898) * 43758.5) % 1;
        const w = 34 + n * 78;
        const [r, d] = [x + w - 11, y + h - 11];
        if (n > 0.1 && y >= from && y < to) {
          const park = n > 0.86;
          o.flat(poly(...at(x, y), ...at(r, y), ...at(r, d), ...at(x, d)), park ? PARK : BLOCK, 0);
          if (park) for (let t = x + 14; t < r - 8; t += 19) { const [tx, ty] = at(t, (y + d) / 2 + (((t * 7) % 9) - 4)); o.flat(ell(tx, ty, 6.5, 6.5, 0, 8), mix(PARK, TURQUOISE, 0.35), 0); }
        }
        x += w;
      }
      y += h;
    }
  });
};
function land(o: Hand): void {
  o.within(ALL, () => {
    // The bay, with a ship on it that has been waiting for a berth since the last edition.
    const sea = [-800, 470, -800, 470, -800, 208, -736, 214, -712, 300, -640, 380, -470, 402, -330, 396, -260, 424, -230, 470, -230, 470];
    o.flat(sea, SEA, 0).p.tone(sea, TURQUOISE, (x, y) => 0.5 * Math.max(0, (y - 260 - (x + 750) * 0.4) / 200), { slip: 0, pitch: 9 });
    o.line(sea.slice(4, -4), 5, [1, 1], mix(TURQUOISE, INK, 0.3));
    for (const [x, y] of [[-700, 392], [-610, 428], [-420, 432]] as const) o.line([x - 22, y, x - 10, y - 6, x, y, x + 10, y - 6, x + 22, y], 4, [0.4, 0.4], PAPER);
    // Roads: a wide line and a narrow one on it.
    const way = (r: readonly string[]): number[] => {
      const p: number[] = [];
      r.forEach((id, i) => {
        const s = SPOTS[id]!;
        if (i) {
          const q = SPOTS[r[i - 1]!]!;
          p.push((s.x + q.x) / 2 + (s.y - q.y) * 0.1, (s.y + q.y) / 2 + 22 - (s.x - q.x) * 0.04);
        }
        p.push(s.x, s.y - 6);
      });
      return p;
    };
    for (const r of ROADS) o.line(way(r), 19, [1, 1], mix(TOMATO, SUNFLOWER, 0.35));
    for (const r of ROADS) o.line(way(r), 12, [1, 1], PAPER);
    // A clearing for each name: no road runs through letters.
    for (const s of Object.values(SPOTS)) o.flat(rrect(s.x - 104, s.y + 6, 208, 54, 24), LAND, 0);
    // Somebody has put a glass of tea on it.
    o.p.line(arc(392, -298, 52, 52, 0.4, 5.6, 18), 7, { color: mix(LAND, TOMATO, 0.34), ends: [0.2, 0.3] }).line(arc(392, -298, 44, 44, 1.4, 4.2, 14), 3, { color: mix(LAND, TOMATO, 0.3), ends: [0.2, 0.3] });
  });
  // The frame, with the numbers and letters that nobody has ever used.
  o.p.line(quad(-W / 2 + 24, -H / 2 + 24, W - 48, H - 48), 4, { closed: true, press: 0, color: TOMATO });
  for (let i = 0; i < 8; i++) o.text(String(i + 1), -W / 2 + 118 + i * 180, H / 2 - 11, 14, 30, GREY, { font: 'Tabela Text' });
  // Wind rose: every direction is full.
  const [cx, cy] = [664, -350];
  o.p.line(ell(cx, cy, 40, 40, 0, 20), 3.4, { closed: true, press: 0, color: GREY });
  o.block(poly(cx, cy - 58, cx + 11, cy, cx, cy + 14, cx - 11, cy), TOMATO, { w: 4, shade: 0 }).block(poly(cx, cy + 50, cx + 10, cy, cx, cy - 6, cx - 10, cy), PAPER, { w: 4, shade: 0 });
}
/** The title, and the board for the number. */
function title(o: Hand): void {
  o.board(-W / 2 + 40, -H / 2 + 34, 880, 146, TOMATO, { r: 16, w: 7, shade: 0.35 });
  // Both lines as wide as each other, and both end before the number.
  o.text(MAP.title, -W / 2 + 230, -H / 2 + 92, 34, 336, SUNFLOWER, { shadow: 3 });
  o.text(MAP.outside, -W / 2 + 230, -H / 2 + 152, 66, 336, PAPER, { font: 'Tabela Text' });
}
/** Folds and wear: every fold a pale scar with a dark side. */
function folds(o: Hand): void {
  for (let i = 1; i < SHEET.panels; i++) {
    const x = -W / 2 + (W * i) / SHEET.panels;
    const { g } = o.p;
    const dark = i % 2 === 1;
    const s = g.createLinearGradient(x - (dark ? 46 : 0), 0, x + (dark ? 0 : 46), 0);
    const c = (a: number): string => `rgba(${(INK >> 16) & 255},${(INK >> 8) & 255},${INK & 255},${a})`;
    s.addColorStop(dark ? 0 : 1, c(0));
    s.addColorStop(dark ? 1 : 0, c(0.13));
    g.fillStyle = s;
    g.fillRect(x - (dark ? 46 : 0), -H / 2 + 8, 46, H - 16);
    o.line([x, -H / 2 + 10, x + 1, 0, x, H / 2 - 10], 2.4, [1, 1], mix(LAND, PAPER, 0.7));
    for (const y of [-H / 6, H / 6]) o.flat([x - 7, y, x, y - 6, x + 8, y + 1, x, y + 7], mix(LAND, PAPER, 0.8), 0);
  }
  o.p.line(quad(-W / 2 + 6, -H / 2 + 6, W - 12, H - 12), 7, { closed: true });
  o.p.flecks(-W / 2, -H / 2, W, H, 0.5);
}

function small(at: PicAtlas<string>): void {
  const add = (name: string, box: readonly [number, number, number, number], draw: (o: Hand) => void, scale = 1.3): void => at.add(name, box, (p) => draw(new Hand(p, INK, 5.5, 0.7)), scale);
  // Behind whatever is open: it shines.
  add('shine', [-170, -170, 170, 170], (o) => {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = i % 2 ? 160 : 132;
      o.flat(poly(Math.cos(a) * 40, Math.sin(a) * 40, Math.cos(a - 0.1) * r, Math.sin(a - 0.1) * r, Math.cos(a + 0.1) * r, Math.sin(a + 0.1) * r), i % 2 ? SUNFLOWER : mix(SUNFLOWER, TOMATO, 0.4), 0);
    }
    o.flat(ell(0, 0, 104, 104, 0, 18), SUNFLOWER, 0).p.tone(ell(0, 0, 104, 104, 0, 18), PAPER, (x, y) => 0.8 * Math.max(0, 1 - Math.hypot(x, y) / 100), { slip: 0, pitch: 9 });
  }, 0.8);
  // Where a district was.
  add('gone', [-120, -110, 120, 30], (o) => {
    const c = mix(LAND, INK, 0.32);
    for (const s of [[-84, 4, -84, -52, -20, -52, -20, 4], [-20, 4, -20, -92, 32, -92, 32, 4], [32, 4, 32, -40, 88, -40, 88, 4]]) o.flat(poly(...s), mix(LAND, PAPER, 0.75), 0).p.line(poly(...s), 3.6, { closed: true, color: c });
    for (const [x, y] of [[-68, -34], [-44, -34], [-8, -74], [10, -74], [-8, -46], [10, -46], [46, -22], [66, -22]] as const) o.flat(quad(x, y, 12, 14), c, 0);
    o.line([-108, 6, 108, 5], 4, [0.4, 0.4], c);
  });
  // The rubber stamp, and one for the next stop.
  add('empty', [-104, -44, 104, 44], (o) => {
    o.p.line(rrect(-92, -31, 184, 62, 10), 6, { closed: true, press: 0, color: TOMATO });
    o.text(MAP.empty, 0, 17, 48, 160, TOMATO);
    o.p.flecks(-100, -40, 200, 80, 5, LAND);
  });
  add('flag', [-16, -150, 196, 14], (o) => {
    o.line([0, 6, 0, -140], 10, [1, 0.8]).line([-1, 0, -1, -134], 3.4, [1, 1], SUNFLOWER).block([4, -140, 60, -150, 120, -136, 186, -144, 170, -114, 186, -84, 120, -80, 60, -92, 4, -82], TOMATO, { shade: 0.4 }).text(MAP.next, 88, -103, 27, 146, PAPER, { shadow: 2.4 });
  });
  // The pin: a bus, and we are in it.
  add('pin', [-66, -172, 66, 12], (o) => {
    o.block([0, 6, -14, -28, -46, -58, -56, -100, -34, -144, 0, -158, 34, -144, 56, -100, 46, -58, 14, -28], TOMATO, { w: 7, shade: 0.5 });
    o.flat(ell(0, -102, 40), PAPER).p.line(ell(0, -102, 40), 5, { closed: true });
    o.block([-26, -88, -27, -114, -18, -122, 8, -122, 16, -110, 26, -104, 27, -88], TOMATO, { w: 4.6, shade: 0.3 });
    o.flat(quad(-20, -114, 13, 11), PAPER, 0).flat(quad(-3, -114, 12, 11), PAPER, 0);
    for (const x of [-13, 14]) o.flat(ell(x, -86, 7), INK, 0).flat(ell(x, -86, 2.6), PAPER, 0);
  });
  add('here', [-94, -24, 94, 24], (o) => void o.board(-84, -18, 168, 34, TOMATO, { r: 9, w: 5, shade: 0.2 }).text(MAP.here, 0, 8, 22, 148, PAPER));
  for (let i = 1; i <= 3; i++) add(`key${i}`, [-28, -28, 28, 28], (o) => void o.block(ell(0, 0, 20, 20, 0, 16), PAPER, { w: 5, shade: 0.25 }).text(String(i), 0, 11, 31, 30, INK), 1.5);
  // Whoever says nothing: the bus drives on until it is there.
  add('fuse', [FUSE.x0 - 30, -30, FUSE.x1 + 54, 24], (o) => {
    o.line([FUSE.x0 - 8, 4, FUSE.x1 + 8, 4], 24, [1, 1]).line([FUSE.x0 - 8, 4, FUSE.x1 + 8, 4], 14, [1, 1], mix(TOMATO, INK, 0.35));
    for (let x = FUSE.x0; x < FUSE.x1; x += 40) o.line([x, 4, x + 16, 4], 3.4, [1, 1], SUNFLOWER);
    o.line([FUSE.x1 + 18, 10, FUSE.x1 + 18, -26], 6, [1, 1]).block(quad(FUSE.x1 + 18, -26, 28, 20), PAPER, { w: 4, shade: 0 });
    for (const [x, y] of [[0, 0], [14, 0], [7, 7], [21, 7]] as const) o.flat(quad(FUSE.x1 + 18 + x, -26 + y, 7, 7), INK, 0);
  }, 1);
  add('toy', [-40, -50, 42, 8], (o) => {
    o.block([-32, -8, -32, -8, -33, -36, -23, -44, 4, -44, 14, -36, 20, -24, 32, -20, 34, -8, 34, -8], TOMATO, { shade: 0.4 }).flat(quad(-25, -36, 17, 14), PAPER, 0).flat(poly(0, -36, 9, -36, 15, -23, 0, -23), PAPER, 0);
    for (const x of [-18, 18]) o.flat(ell(x, -5, 9), INK, 0).flat(ell(x, -5, 3.4), PAPER, 0);
  });
  // The plate in the corner: ten houses, as full as the ten districts are.
  add('plate', [-168, -64, 168, 64], (o) => void o.board(-158, -54, 316, 106, mix(TOMATO, INK, 0.48), { r: 14, w: 6, shade: 0.2 }).p.line(rrect(-149, -45, 298, 88, 9), 2.6, { closed: true, press: 0, color: SUNFLOWER }));
  add('plateText', [-150, -20, 150, 14], (o) => void o.text(MAP.outside, 0, 0, 22, 280, PAPER, { font: 'Tabela Text' }), 1.6);
  // The tin with the key that opens it, as on everything that has one.
  add('plateKey', [-26, -25, 26, 25], (o) => void o.p.solid(rrect(-19, -18, 38, 36, 8), PAPER, 5, { shade: 0.35, slip: 0.4 }).text(MAP_KEY.slice(3), 0, 9, 25, INK, { font: 'Tabela Text', slip: 0 }), 1.5);
  add('houseDark', [-10, -100, 10, 0], (o) => void o.flat(quad(-10, -100, 20, 100), mix(TOMATO, INK, 0.74), 0));
  add('houseLit', [-10, -100, 10, 0], (o) => { o.flat(quad(-10, -100, 20, 100), SUNFLOWER, 0); for (let y = -92; y < -6; y += 17) o.line([-10, y, 10, y], 3.4, [1, 1], mix(TOMATO, INK, 0.5)); o.line([0, -100, 0, 0], 3, [1, 1], mix(TOMATO, INK, 0.5)); });
}

/** Everything of the map, painted once. While the print shop is `patient` it comes in slices; the canvases are done when the shop is. */
export function paintMap(scale = 1): MapArt {
  const at = new PicAtlas<string>();
  const hand = (draw: (o: Hand) => void) => (p: Painter): void => draw(new Hand(p, INK, 6, 0.6));
  at.add('sheet', [-W / 2 - 6, -H / 2 - 6, W / 2 + 6, H / 2 + 6], [hand(blocks(-999, -260)), hand(blocks(-260, 0)), hand(blocks(0, 260)), hand(blocks(260, 999)), hand(land), hand(title), hand(folds)]);
  small(at);
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = `400 ${FIGURE}px "Tabela Display"`;
  const advance = new Map<string, number>();
  for (const c of '0123456789,') {
    const a = probe.measureText(c).width;
    advance.set(c, a);
    at.add(`n${c}`, [-12, -86, a + 16, 26], (p) => void p.text(c, 0, 0, FIGURE, PAPER, { align: 'left', outline: 9, shadow: 6 }), 1.1);
  }
  const canvas = at.print(2048, 1.2 * scale);
  const texture = Texture.from(canvas, true);
  texture.source.autoGenerateMipmaps = true;
  const far = paintFarGiants(2 * scale);
  const giants = Texture.from(far.canvas, true);
  giants.source.autoGenerateMipmaps = true;
  return { source: texture.source, pic: at.pics, giants: giants.source, giant: far.pics, advance, destroy: () => { texture.destroy(true); giants.destroy(true); } };
}
