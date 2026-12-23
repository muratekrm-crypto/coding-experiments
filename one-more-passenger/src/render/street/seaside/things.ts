import { type PicAtlas, toned } from '../../ink.ts';
import { ell, Hand, lumps, plate, poly, quad, rrect } from '../kit.ts';
import { paintCat } from '../noon/animals.ts';
import { paintGarage, paintPassing, thingOf, tube } from '../noon/things.ts';
import { CORAL, DEEP, INK, LEAF, MINT, mix, PAPER, PINK, SAND, SHADE, STONE, SUNFLOWER, TOMATO, TURQUOISE, WOOD } from './colors.ts';

/** Names of the stops. Do not make waves; the simit flew; feet in the water; always a miss; out of bait. */
export const NAMES = ['DALGA GEÇME', 'SİMİT UÇTU', 'AYAK SUDA', 'HEP ISKA', 'YEM BİTTİ'] as const;

/** What stands on the pavement by the sea, in full ink. Origin: middle of the foot. */
export function paintThings(at: PicAtlas<string>): void {
  const thing = thingOf(at);

  thing('pole', [-62, -452, 62, 10], (o) => {
    tube(o, [0, 0, 1, -200, 0, -372], 13, PAPER);
    o.block([-26, 4, -26, 4, -18, -14, 18, -14, 26, 4, 26, 4], CORAL, { w: 6, shade: 0.4 });
    o.block(ell(0, -392, 50, 50, 0, 18), CORAL, { shade: 0.5 }).p.line(ell(0, -392, 39, 39, 0, 18), 4, { closed: true, press: 0, color: PAPER });
    o.flat(rrect(-25, -412, 44, 34, 8), PAPER).flat(poly(17, -400, 28, -396, 28, -378, 17, -378), PAPER);
    for (const x of [-12, 12]) o.flat(ell(x, -376, 7), PAPER).flat(ell(x, -376, 3), CORAL);
    for (const x of [-19, -5, 9]) o.flat(rrect(x, -405, 10, 11, 2), CORAL);
    o.board(-44, -330, 88, 60, PAPER, { w: 5.5, shade: 0.3 }).text('DURAK', 0, -294, 23, 74, DEEP);
    // Waves in place of a timetable.
    o.line([-30, -283, -20, -278, -10, -283, 0, -278, 10, -283, 20, -278, 30, -283], 3, [0.8, 0.6]);
  }, 1.1);

  NAMES.forEach((name, i) => {
    if (i === 3) return; // That one is written on the stand.
    const [bg, fg] = [[PAPER, DEEP], [SUNFLOWER, TOMATO], [PAPER, TOMATO], [DEEP, SUNFLOWER], [CORAL, PAPER]][i] as [number, number];
    thing(`name${i}`, [-170, -34, 170, 34], (o) => {
      o.board(-158, -25, 316, 48, bg, { w: 6, shade: 0.2 });
      o.p.line(plate(-150, -17, 300, 32, 4), 2, { closed: true, press: 0, color: fg });
      o.text(name, 0, 11.5, 34, 278, fg, { shadow: 2 });
      for (const x of [-140, 140]) o.flat(ell(x, -1, 3), INK);
    }, 1.15);
  });

  // Sailcloth over a bench. Pale and empty behind: heads in front of it read at once.
  thing('shelter', [-262, -336, 262, 10], (o) => {
    const pane = quad(-206, -238, 412, 190);
    const c = mix(PAPER, TURQUOISE, 0.1);
    o.flat(pane, c).p.tone(pane, mix(TURQUOISE, PAPER, 0.5), (x, y) => 0.45 * Math.max(0, (y + 150) / 110) + 0.1 * Math.max(0, x / 200), { slip: 0 });
    o.flat(poly(-150, -48, -60, -238, -20, -238, -110, -48), PAPER).flat(poly(-84, -48, 6, -238, 18, -238, -72, -48), PAPER);
    o.edge(pane, 5).line([-68, -238, -68, -48], 4, [1, 1]).line([70, -238, 70, -48], 4, [1, 1]);
    o.box(-190, -74, 380, 13, WOOD, { w: 5, shade: 0.3 });
    for (const x of [-150, 150]) o.line([x, -60, x, -4], 7, [1, 1]);
    for (const x of [-206, 206]) tube(o, [x, 2, x, -300], 10, PAPER);
    o.awning(-222, -318, 444, 84, 12, SUNFLOWER, PAPER);
  });

  // A glass box full of simit, on two wheels. It is watched from above.
  thing('simit', [-170, -300, 180, 10], (o) => {
    for (const x of [-78, 70]) {
      o.block(ell(x, -38, 38, 38, 0, 18), PAPER, { w: 9, shade: 0 });
      for (let k = 0; k < 4; k++) o.line([x + Math.cos(k * 0.785) * 34, -38 + Math.sin(k * 0.785) * 34, x - Math.cos(k * 0.785) * 34, -38 - Math.sin(k * 0.785) * 34], 3.4, [1, 1]);
      o.block(ell(x, -38, 9), SUNFLOWER, { w: 4.5, shade: 0 });
    }
    o.line([112, -96, 168, -112], 9, [1, 1]);
    o.block(quad(-124, -132, 240, 66), CORAL, { shade: 0.5 });
    o.board(-104, -122, 200, 46, SUNFLOWER, { w: 5 }).text('SİMİT', -4, -87, 40, 180, TOMATO, { shadow: 3 });
    const glass = quad(-112, -236, 216, 104);
    o.flat(glass, mix(PAPER, TURQUOISE, 0.14));
    for (let r = 0; r < 3; r++) for (let k = 0; k < 6 - r; k++) {
      const [x, y] = [-88 + k * 33 + r * 16, -148 - r * 25];
      o.p.line(ell(x, y, 13, 11), 13, { closed: true, press: 0 }).line(ell(x, y, 13, 11), 7.4, { closed: true, press: 0, color: mix(SUNFLOWER, WOOD, 0.45) });
    }
    o.flat(poly(48, -134, 88, -234, 100, -234, 100, -200, 74, -134), PAPER).edge(glass, 6);
    o.awning(-126, -286, 244, 54, 8, PAPER, CORAL);
  }, 1.05);
  // One of them, for whoever flies off with it.
  thing('loot', [-22, -20, 22, 20], (o) => void o.p.line(ell(0, 0, 12, 10), 13, { closed: true, press: 0 }).line(ell(0, 0, 12, 10), 7, { closed: true, press: 0, color: mix(SUNFLOWER, WOOD, 0.45) }), 1.2);

  // Ice cream, with the tub for the show.
  thing('icecream', [-190, -410, 190, 10], (o) => {
    tube(o, [10, -120, 10, -330], 9, PAPER);
    const n = 6;
    for (let i = 0; i < n; i++) {
      const x = (k: number): number => 10 - 168 * Math.cos((k / n) * Math.PI);
      const s = [10, -392, 10, -392, x(i) * 0.7, -340, x(i), -290, x(i), -290, (x(i) + x(i + 1)) / 2, -270, x(i + 1), -290, x(i + 1), -290, x(i + 1) * 0.7, -340];
      const c = i % 2 ? PAPER : PINK;
      o.flat(s, c, 0.6).p.tone(s, toned(c), (_x, y) => 0.6 * Math.max(0, (y + 350) / 90), { slip: 0 });
      o.edge(s, 5);
    }
    o.block(ell(10, -396, 9), SUNFLOWER, { w: 5, shade: 0 });
    o.block([-140, -150, -140, -150, 140, -150, 140, -150, 126, -34, 126, -34, -126, -34, -126, -34], PAPER, { shade: 0.5 });
    for (let k = 0; k < 6; k++) o.flat(poly(-134 + k * 46, -146, -112 + k * 46, -146, -114 + k * 44, -38, -132 + k * 44, -38), MINT);
    o.board(-104, -122, 208, 52, CORAL, { w: 5 }).text('DONDURMA', 0, -84, 34, 188, PAPER, { shadow: 3 });
    o.box(-150, -166, 300, 18, SUNFLOWER, { w: 6, shade: 0.2 });
    for (const [k, c] of [PINK, SUNFLOWER, MINT].entries()) o.block([-96 + k * 70, -168, -92 + k * 70, -196, -68 + k * 70, -208, -44 + k * 70, -196, -40 + k * 70, -168], c, { w: 5, shade: 0.4 });
    for (const x of [-84, 84]) o.block(ell(x, -26, 26, 26), DEEP, { w: 6, shade: 0 }).flat(ell(x, -26, 9), PAPER);
  });

  // A telescope for coins. It sees the other side, where another one looks back.
  thing('scope', [-110, -260, 120, 10], (o) => {
    o.block([-40, 4, -40, 4, -26, -22, 26, -22, 40, 4, 40, 4], DEEP, { w: 6, shade: 0.4 });
    tube(o, [0, -20, 0, -146], 16, SUNFLOWER);
    o.block([-26, -140, -22, -168, 22, -168, 26, -140], DEEP, { w: 6, shade: 0 });
    o.block([-84, -180, -76, -214, -30, -228, 56, -244, 74, -232, 78, -196, 62, -184, -30, -176, -70, -164], CORAL, { shade: 0.5 });
    o.block(ell(74, -214, 17, 30, -0.12), MINT, { w: 6, shade: 0 }).block(ell(-82, -188, 9, 16, -0.12), DEEP, { w: 5, shade: 0 });
    o.board(-24, -112, 48, 34, PAPER, { w: 4.5 }).text('1 F', 0, -87, 21, 40, TOMATO);
  });

  // The bait shop. Shut, by the look of it, since before the sea was here.
  thing('bait', [-206, -400, 206, 10], (o) => {
    o.box(-150, -268, 300, 268, MINT, { shade: 0.5 });
    for (let y = -244; y < -8; y += 22) o.line([-146, y, 146, y], 2.6, [1, 1]);
    o.box(-118, -222, 236, 104, SHADE, { w: 6, shade: 0 });
    for (let i = 0; i < 5; i++) {
      const x = -92 + i * 46;
      o.line([x, -222, x, -196 + (i % 2) * 12], 2.6, [1, 1], PAPER).block(ell(x, -186 + (i % 2) * 12, 8, 11), i % 2 ? SUNFLOWER : CORAL, { w: 4, shade: 0 });
    }
    for (let i = 0; i < 4; i++) o.block(rrect(-104 + i * 54, -152, 40, 32, 6), [CORAL, PAPER, SUNFLOWER, PINK][i]!, { w: 4, shade: 0.2, slip: 0.4 });
    o.box(-140, -118, 280, 15, PAPER, { w: 6, shade: 0.2 });
    o.board(-110, -88, 118, 72, PAPER, { w: 5 }).text('CANLI', -51, -56, 28, 100, TOMATO).text('sayılır', -51, -32, 18, 92, INK, { font: 'Tabela Text' });
    // Rods for hire, all of them a little too short.
    for (let i = 0; i < 4; i++) o.line([44 + i * 24, -8, 62 + i * 27, -206 - i * 12], 5.5, [1, 0.4]);
    o.awning(-160, -282, 320, 58, 10, DEEP, PAPER);
    o.board(-152, -350, 304, 62, PAPER, { shade: 0.2 }).text('OLTA · YEM', 0, -305, 42, 268, DEEP, { shadow: 3.4 });
  });

  // Crates of fish under a net, for the cat's sake.
  thing('catch', [-136, -128, 136, 10], (o) => {
    for (const [x, y] of [[-122, 0], [6, 0], [-62, -46]] as const) {
      for (let i = 0; i < 4; i++) o.block([x + 14 + i * 27, y - 34, x + 8 + i * 27, y - 50, x + 16 + i * 27, y - 64, x + 26 + i * 27, y - 52, x + 24 + i * 27, y - 34], i % 2 ? MINT : mix(MINT, PAPER, 0.5), { w: 4, shade: 0.3, slip: 0.4 }).flat(ell(x + 18 + i * 27, y - 51, 2.6), INK);
      for (const k of [0, 1]) o.box(x, y - 38 + k * 19, 116, 17, k ? CORAL : mix(CORAL, PAPER, 0.25), { w: 4.5, shade: 0.2, slip: 0.4 });
    }
  });
  thing('rope', [-60, -70, 60, 10], (o) => {
    o.block([-24, 2, -24, 2, -16, -34, -30, -46, -26, -60, 26, -60, 30, -46, 16, -34, 24, 2, 24, 2], SHADE, { w: 6, shade: 0 }).line([-18, -52, 14, -52], 4, [0.4, 0.4], mix(SHADE, PAPER, 0.4));
    for (let k = 0; k < 3; k++) o.line([-30, -8 - k * 9, 0, -2 - k * 9, 30, -8 - k * 9], 12, [1, 1]).line([-30, -8 - k * 9, 0, -2 - k * 9, 30, -8 - k * 9], 5.4, [1, 1], SAND);
  });
  thing('tub', [-96, -140, 96, 10], (o) => {
    for (const [x, c, f, h] of [[-48, STONE, PINK, 58], [46, CORAL, PAPER, 48]] as const) {
      o.block(lumps(x, -h - 30, 40, 33, 8, x + 60), LEAF, { w: 5.5, shade: 0.5 });
      for (let i = 0; i < 5; i++) o.block(ell(x - 24 + i * 12, -h - 36 + (i % 2) * -13, 9), f, { w: 3.4, shade: 0, slip: 0.4 });
      o.block([x - 34, -h, x - 34, -h, x + 34, -h, x + 34, -h, x + 25, 0, x + 25, 0, x - 25, 0, x - 25, 0], c, { w: 6, shade: 0.5 }).line([x - 30, -h + 14, x + 30, -h + 14], 4, [1, 1]);
    }
  });
  thing('boots', [-60, -58, 108, 10], (o) => {
    for (const y of [-26, -12]) o.line([72, y - 2, -10, y], 24, [1, 1]).line([72, y - 2, -10, y], 13, [1, 1], TURQUOISE);
    o.block([-18, 0, -30, -8, -32, -44, -22, -52, -10, -46, -12, -26, 4, -22, 4, 0], WOOD, { w: 5.5, shade: 0.4 });
  });

  paintGarage(at, { wall: mix(PAPER, SAND, 0.5), lip: CORAL, board: DEEP, sub: 'SAHİL ŞUBESİ · PAS SEVERİZ' });
  paintPassing(at);
  paintCat(at);

  // ------------------------------------------------------------------------------------------------------------- gulls
  // On foot they carry the names that the pigeons have in town: `life.ts` moves both.
  const add = (name: string, box: readonly [number, number, number, number], draw: (o: Hand) => void, scale = 1.5): void => at.add(name, box, (p) => draw(new Hand(p, INK, 5, 0.6)), scale);
  const WING = mix(mix(PAPER, TURQUOISE, 0.3), INK, 0.12);
  const beak = (o: Hand, x: number, y: number, open = 0): void => {
    if (open) o.block([x, y + 3, x + 20, y + 11, x + 4, y + 12], SUNFLOWER, { w: 2.8, shade: 0 });
    o.block([x - 2, y - 5, x + 16, y - 3 - open, x + 24, y + 4 - open, x + 14, y + 3, x - 2, y + 5], SUNFLOWER, { w: 3, shade: 0 }).flat(ell(x + 15, y + 1 - open, 2.6), TOMATO);
  };
  const eye = (o: Hand, x: number, y: number): void => void o.flat(ell(x, y, 5.4), INK).flat(ell(x, y, 3.8), PAPER).flat(ell(x + 1.2, y, 2.2), INK).line([x - 7, y - 7, x + 5, y - 4], 3, [0.8, 0.8]);
  const legs = (o: Hand): void => { for (const x of [-4, 7]) o.line([x, -12, x - 1, 0, x + 8, 2], 7, [1, 0.8]).line([x, -12, x - 1, 0, x + 8, 2], 3, [1, 0.8], CORAL); };
  const body = (o: Hand): void => {
    o.block([-46, -17, -24, -27, -4, -38, 14, -36, 24, -24, 18, -11, 0, -7, -18, -11], PAPER, { w: 4.6, shade: 0.4 });
    o.block([-52, -21, -26, -30, -6, -35, 4, -28, -8, -17, -30, -16], WING, { w: 4, shade: 0.3 }).flat(poly(-54, -22, -38, -26, -36, -17), INK);
  };
  add('bird', [-60, -70, 50, 8], (o) => { legs(o); body(o); o.block([4, -30, 6, -54, 16, -62, 26, -56, 27, -44, 22, -26], PAPER, { w: 4.6, shade: 0 }).flat(quad(8, -34, 13, 10), PAPER); beak(o, 27, -50); eye(o, 18, -52); });
  add('bird_peck', [-60, -56, 62, 14], (o) => { legs(o); body(o); o.block([10, -34, 28, -34, 40, -22, 38, -8, 28, -4, 20, -12], PAPER, { w: 4.6, shade: 0 }).flat(quad(10, -28, 12, 12), PAPER); beak(o, 37, -8); eye(o, 30, -18); });
  add('bird_fly', [-60, -32, 74, 30], (o) => {
    o.block([-34, -4, -56, -8, -54, 9, -32, 8], PAPER, { w: 4.4, shade: 0 });
    o.block([-38, 2, -16, -11, 14, -12, 28, -16, 42, -10, 40, 4, 16, 13, -16, 13], PAPER, { w: 4.6, shade: 0.45 });
    beak(o, 42, -5, 3);
    eye(o, 33, -7);
  });
  add('bird_wing', [-52, -84, 32, 8], (o) => {
    // Broad at the shoulder, bent at the wrist, with loose feathers along the back.
    const w = [14, 2, 14, 2, 20, -22, 12, -46, -10, -66, -44, -78, -44, -78, -32, -62, -38, -56, -27, -45, -32, -38, -22, -28, -26, -20, -17, -10, -14, 4, -14, 4];
    o.block(w, WING, { w: 4.2, shade: 0.25 }).within(w, () => void o.flat(poly(-60, -90, -8, -72, -22, -56, -60, -50), INK));
    o.line([10, -36, -4, -52, -20, -60], 3, [0.4, 0.4], PAPER).line([6, -14, -8, -22, -18, -26], 2.6, [0.6, 0.3]).line([8, -26, -8, -38, -22, -44], 2.6, [0.6, 0.3]);
  });
  add('feather', [-12, -18, 12, 18], (o) => void o.block([0, -14, 7, -4, 3, 10, 0, 15, -6, 4, -6, -6], PAPER, { w: 2.8, shade: 0 }).line([0, -10, 0, 14], 1.8));
}
