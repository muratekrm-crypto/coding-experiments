import { type PicAtlas } from '../../ink.ts';
import { Hand, ell, lumps, poly, quad, rrect } from '../kit.ts';
import { APRICOT, BRICK, BUTTER, DEEP, MINT, mix, PAPER, PINK, ROW_INK, SALMON, SHADE, SHUTTER, SKY, SUNFLOWER, TOMATO, TURQUOISE, WOOD } from './colors.ts';

const GLASS = mix(SUNFLOWER, PAPER, 0.45);
const LINE = 4.6;
const LEAF = mix(TURQUOISE, PAPER, 0.12);

/**
 * The row of houses behind the pavement, with their shops. Origin: middle of the foot. They are printed with a brown line and
 * a breath of sky over them, so that they stay behind. Signs are painted on: names are ours.
 */
export function paintHouses(at: PicAtlas<string>): void {
  const house = (name: string, w: number, h: number, draw: (o: Hand) => void, side = 26): void =>
    at.add(name, [-w / 2 - side, -h, w / 2 + side, 6], (p) => {
      const o = new Hand(p, ROW_INK, LINE, 0.8);
      draw(o);
      p.flecks(-w / 2 - side, -h, w + side * 2, h, 0.6);
      o.haze(-w / 2 - side, -h, w + side * 2, h + 8, SKY, 0.13);
    });

  /** Two lines on a shop board: what it is, and whose. */
  const sign = (o: Hand, x: number, y: number, w: number, h: number, big: string, small: string, bg: number, fg: number, sub: number): void => {
    o.board(x, y, w, h, bg, { r: 6 });
    o.text(big, x + w / 2, y + h * 0.6, h * 0.62, w - 40, fg, { shadow: 2.4, ink: ROW_INK });
    // The owner's name between two flourishes.
    const half = Math.min(w * 0.3, small.length * h * 0.085);
    o.text(small, x + w / 2, y + h * 0.88, h * 0.235, w * 0.62, sub, { font: 'Tabela Text' });
    for (const k of [-1, 1]) o.line([x + w / 2 + k * (half + 8), y + h * 0.8, x + w / 2 + k * (w / 2 - 14), y + h * 0.8], 2.2, [0.4, 1], sub);
  };
  const wall = (o: Hand, x: number, y: number, w: number, h: number, color: number, seed: number): void => {
    o.block(quad(x, y, w, h), color, { tone: (_x, yy) => 0.36 * Math.max(0, (yy - y - h * 0.45) / (h * 0.55)) }).wear(x + 10, y + 20, w - 30, h - 40, seed, mix(color, TOMATO, 0.3));
  };
  /** A dark doorway up some steps; whoever minds the shop stands in it. Middle x, height of the sill. */
  const doorway = (o: Hand, x: number, sill: number, w: number, h: number, frame: number): void => {
    const s = [x - w / 2, sill, x - w / 2, sill, x - w / 2, sill - h, x - w / 2, sill - h, x + w / 2, sill - h, x + w / 2, sill - h, x + w / 2, sill, x + w / 2, sill];
    o.flat(s, SHADE).p.line(s, LINE * 3.4, { color: ROW_INK, ends: [1, 1], closed: true, press: 0 }).line(s, LINE * 1.7, { color: frame, closed: true, press: 0 });
    // Beads instead of a door.
    for (let i = 0; i < 9; i++) {
      const bx = x - w / 2 + 9 + (i * (w - 18)) / 8;
      const len = 26 + 16 * Math.abs(i - 4);
      for (let k = 0; k * 8 < len; k++) o.flat(ell(bx, sill - h + 10 + k * 8, 3, 3.4, 0, 6), [PINK, SUNFLOWER, MINT][(i + k) % 3]!);
    }
    const n = Math.max(1, Math.round(-sill / 24));
    for (let i = 0; i < n; i++) o.box(x - w / 2 - 12 - i * 8, sill + i * (-sill / n), w + 24 + i * 16, -sill / n, BUTTER, { w: LINE * 0.8, shade: 0.3, slip: 0.4 });
  };

  // ---------------------------------------------------------------------------------------------------------- tea house
  house('tea', 470, 520, (o) => {
    wall(o, -225, -400, 450, 400, BUTTER, 2);
    // Upper floor: a wooden bay that leans out over the street.
    o.box(-150, -378, 236, 146, APRICOT, { shade: 0.4 });
    for (let i = 1; i < 9; i++) o.line([-150 + i * 26, -374, -150 + i * 26, -236], 1.8, [1, 1]);
    for (let i = 0; i < 3; i++) o.window(-136 + i * 74, -356, 56, 84, { glass: GLASS, frame: PAPER, arch: true, curtain: i === 1 ? PAPER : undefined, sill: false });
    o.block(poly(-164, -232, 100, -232, 84, -212, -148, -212), WOOD, { w: LINE * 0.8, shade: 0 });
    o.tiles(-246, -396, 492, 42, 30, BRICK);
    // Ground floor: one big quiet window and a door up the steps.
    o.window(-206, -148, 270, 128, { glass: mix(GLASS, SUNFLOWER, 0.35), frame: SHUTTER, sill: true });
    for (let i = 0; i < 6; i++) {
      const x = -180 + i * 42;
      const g = [x - 8, -40, x - 5, -28, x - 8, -18, x + 8, -18, x + 5, -28, x + 8, -40];
      o.flat(g, mix(TOMATO, SUNFLOWER, 0.15)).p.line(g, 2.4, { color: ROW_INK, closed: true });
    }
    doorway(o, 146, -58, 92, 142, SHUTTER);
    sign(o, -216, -212, 290, 60, 'ÇAY EVİ', 'BUHARLI BIYIK', TOMATO, SUNFLOWER, PAPER);
    // The house's pride: a double teapot on the roof, and it works.
    const pot = [-60, -432, -72, -456, -60, -478, -16, -480, -2, -456, -14, -432];
    o.line([-60, -434, -64, -420], 5, [1, 1]).line([-14, -434, -10, -420], 5, [1, 1]);
    o.line([-2, -464, 16, -468, 18, -446, -4, -440], 6, [1, 1]).block(pot, SHUTTER, { shade: 0.55 });
    o.block([-68, -464, -96, -482, -104, -480, -80, -444, -68, -442], SHUTTER, { w: LINE * 0.8, shade: 0.3 });
    o.block([-54, -480, -60, -492, -52, -506, -24, -506, -16, -492, -22, -480], PAPER, { shade: 0.4, w: LINE * 0.9 }).flat(ell(-38, -511, 5), ROW_INK);
  });

  // ------------------------------------------------------------------------------------------------------------- barber
  house('barber', 350, 520, (o) => {
    wall(o, -165, -420, 330, 420, SALMON, 5);
    o.box(-176, -434, 352, 20, PAPER, { shade: 0.2, w: LINE * 0.9 });
    o.tank(56, -434, 74, 44, PAPER).dish(-116, -434, 24, PAPER).aerial(-48, -434, 56);
    for (const x of [-132, 6]) o.window(x, -384, 62, 92, { glass: GLASS, frame: PAPER, curtain: PAPER, sill: false });
    o.balcony(-146, -308, 292, 48, ROW_INK, PAPER).cooler(92, -388, PAPER);
    for (const x of [-120, 100]) o.flat(lumps(x, -318, 26, 18, 7, 3), LEAF).p.line(lumps(x, -318, 26, 18, 7, 3), 3, { closed: true, color: ROW_INK });
    sign(o, -152, -236, 304, 62, 'BERBER', 'TEK MAKAS', PAPER, TOMATO, DEEP);
    // Moustache and scissors in the window.
    o.window(-146, -160, 176, 132, { glass: mix(GLASS, SUNFLOWER, 0.25), frame: TOMATO });
    const m = [-58, -98, -84, -112, -108, -100, -124, -106, -118, -84, -92, -78, -58, -88, -24, -78, 2, -84, 8, -106, -8, -100, -32, -112];
    o.p.fill(m, PAPER, { slip: 0, under: null }).fill(m.map((v, i) => (i % 2 ? v + 2 : v)), ROW_INK, { slip: 0, under: null });
    o.line([-70, -66, -42, -46], 4.4).line([-46, -66, -74, -46], 4.4);
    for (const x of [-79, -37]) o.p.line(ell(x, -42, 7, 6), 3.4, { closed: true, color: ROW_INK });
    doorway(o, 86, -28, 76, 128, PAPER);
    // The pole.
    const pole = rrect(132, -168, 22, 96, 9);
    o.flat(pole, PAPER).within(pole, () => {
      for (let i = 0; i < 6; i++) o.flat(poly(126, -160 + i * 26, 162, -182 + i * 26, 162, -172 + i * 26, 126, -150 + i * 26), i % 2 ? TURQUOISE : TOMATO);
    }).edge(pole, LINE * 0.9).block(ell(143, -176, 14, 10), SUNFLOWER, { w: LINE * 0.8, shade: 0 }).block(ell(143, -66, 14, 9), SUNFLOWER, { w: LINE * 0.8, shade: 0 });
  });

  // ------------------------------------------------------------------------------------------------------------- grocer
  house('grocer', 440, 500, (o) => {
    wall(o, -210, -390, 420, 390, APRICOT, 8);
    o.tiles(-228, -386, 456, 38, 26, BRICK);
    for (const [i, x] of [-160, -34, 92].entries()) o.window(x, -346, 60, 88, { glass: GLASS, frame: PAPER, shutters: i === 1 ? undefined : SHUTTER, pot: i === 1 ? undefined : PINK, curtain: i === 1 ? PINK : undefined });
    o.dish(170, -418, 24, PAPER, 1);
    o.flat(quad(-190, -150, 380, 150), SHADE);
    doorway(o, 142, -28, 84, 126, MINT);
    // Boxes of round things, in rows. The grocer is proud of the roundness.
    const fruit = [[TOMATO, SUNFLOWER], [mix(TURQUOISE, PAPER, 0.2), PINK], [SUNFLOWER, TOMATO]] as const;
    for (let r = 0; r < 3; r++) {
      const y = -88 + r * 32;
      for (let c = 0; c < 2; c++) {
        const x = -196 + c * 142 - r * 5;
        for (let i = 0; i < 6; i++) o.flat(ell(x + 14 + i * 22, y - 6, 12), fruit[(r + c) % 3]![c]!).p.line(ell(x + 14 + i * 22, y - 6, 12), 2.8, { closed: true, color: ROW_INK });
        o.box(x, y, 138, 26, mix(WOOD, SUNFLOWER, 0.35), { w: LINE * 0.75, shade: 0.2, slip: 0.4 });
      }
    }
    o.awning(-196, -204, 290, 74, 10, SHUTTER, PAPER);
    sign(o, -206, -258, 412, 58, 'MANAV', 'YUVARLAK NE VARSA', SUNFLOWER, TOMATO, DEEP);
  });

  // ------------------------------------------------------------------------------------------------------------- bakery
  house('bakery', 380, 540, (o) => {
    // Chimney first: it stands behind the gable.
    o.box(74, -506, 50, 130, BRICK, { shade: 0.4 }).box(66, -516, 66, 16, PAPER, { w: LINE * 0.8, shade: 0 });
    const gable = poly(-180, 0, -180, -350, -118, -350, -118, -398, -56, -398, -56, -440, 56, -440, 56, -398, 118, -398, 118, -350, 180, -350, 180, 0);
    o.block(gable, BUTTER, { tone: (_x, y) => 0.36 * Math.max(0, (y + 200) / 200) }).wear(-160, -330, 300, 300, 12, mix(BUTTER, TOMATO, 0.3));
    o.window(-34, -408, 68, 70, { glass: GLASS, frame: TOMATO, arch: true });
    for (const x of [-128, 66]) o.window(x, -324, 62, 82, { glass: GLASS, frame: TOMATO, shutters: undefined, curtain: PAPER, pot: TOMATO });
    sign(o, -166, -218, 332, 62, 'FIRIN', 'HAMUR HALA', TOMATO, PAPER, SUNFLOWER);
    // The mouth of the oven.
    const mouth = [-150, -28, -150, -28, -150, -96, -134, -132, -82, -148, -30, -132, -14, -96, -14, -28, -14, -28];
    o.flat(mouth, SHADE).within(mouth, () => { o.flat(ell(-82, -22, 72, 62), TOMATO).flat(ell(-82, -14, 52, 44), SUNFLOWER); });
    o.p.line(mouth, LINE * 3, { closed: true, press: 0, color: ROW_INK }).line(mouth, LINE * 1.5, { closed: true, press: 0, color: PAPER });
    for (let i = 0; i < 4; i++) o.block(ell(-134 + i * 34, -34, 20, 11), mix(SUNFLOWER, WOOD, 0.4), { w: LINE * 0.7, shade: 0.3, slip: 0.4 });
    o.box(-168, -26, 172, 26, PAPER, { w: LINE * 0.8, shade: 0.3 });
    doorway(o, 86, -26, 88, 118, TOMATO);
  });

  // ------------------------------------------------------------------------------------------------------------- tailor
  house('tailor', 320, 510, (o) => {
    wall(o, -150, -440, 300, 440, MINT, 15);
    o.box(-112, -420, 176, 176, mix(MINT, PAPER, 0.4), { shade: 0.35 });
    for (const x of [-98, -12]) o.window(x, -396, 62, 104, { glass: GLASS, frame: TOMATO, arch: true, curtain: x < -50 ? PINK : undefined, sill: false });
    o.block(poly(-122, -244, 74, -244, 58, -226, -106, -226), WOOD, { w: LINE * 0.8, shade: 0 });
    o.window(90, -392, 38, 92, { glass: GLASS, frame: TOMATO });
    o.tiles(-168, -436, 336, 46, 34, BRICK);
    sign(o, -138, -216, 276, 60, 'TERZİ', 'DAR KUMAŞ', DEEP, SUNFLOWER, PAPER);
    o.window(-130, -146, 140, 118, { glass: mix(GLASS, SUNFLOWER, 0.25), frame: PAPER });
    // A dress form that has met this tailor.
    const bust = [-72, -128, -88, -116, -90, -92, -76, -78, -90, -56, -30, -56, -44, -78, -30, -92, -32, -116, -48, -128];
    o.block(bust, PINK, { w: LINE * 0.8, shade: 0.4 }).line([-60, -56, -60, -34], 5, [1, 1]).line([-80, -32, -40, -32], 5, [1, 1]).flat(ell(-60, -132, 6), ROW_INK);
    for (let i = 0; i < 4; i++) o.line([-65, -114 + i * 14, -55, -112 + i * 14], 2.4, [1, 1]);
    doorway(o, 78, -26, 80, 120, TOMATO);
  });

  // -------------------------------------------------------------------------------------------------------- radio repair
  house('radio', 340, 460, (o) => {
    wall(o, -160, -330, 320, 330, SALMON, 21);
    o.box(-170, -344, 340, 20, PAPER, { shade: 0.2, w: LINE * 0.9 });
    // Everything on this roof listens to something else.
    o.aerial(-132, -344, 92).aerial(-62, -344, 60).aerial(108, -344, 80).dish(14, -344, 34, PAPER).dish(70, -344, 22, SHUTTER, 1).dish(-98, -344, 18, SHUTTER);
    for (const x of [-116, 40]) o.window(x, -304, 76, 66, { glass: GLASS, frame: PAPER, curtain: x > 0 ? MINT : undefined });
    sign(o, -150, -218, 300, 60, 'RADYO TAMİR', 'CIZIRTI KARDEŞLER', SUNFLOWER, DEEP, TOMATO);
    o.window(-142, -148, 180, 120, { glass: mix(GLASS, SUNFLOWER, 0.25), frame: SHUTTER });
    for (const [x, y, w, h, c] of [[-128, -70, 74, 42, WOOD], [-46, -76, 70, 48, TOMATO], [-104, -108, 60, 38, SHUTTER]] as const) {
      o.board(x, y, w, h, c, { r: 9, w: LINE * 0.75 }).flat(ell(x + h * 0.5, y + h / 2, h * 0.32), PAPER).p.line(ell(x + h * 0.5, y + h / 2, h * 0.32), 2.4, { closed: true, color: ROW_INK });
      o.line([x + h * 0.95, y + h * 0.35, x + w - 7, y + h * 0.35], 3.4, [1, 1], PAPER).flat(ell(x + w - 13, y + h * 0.7, 4.5), SUNFLOWER);
    }
    doorway(o, 98, -26, 80, 120, SHUTTER);
  });

  // ------------------------------------------------------------------------------------------------------------- flats
  house('flats', 330, 672, (o) => {
    wall(o, -150, -570, 300, 570, APRICOT, 31);
    o.box(-162, -584, 324, 20, PAPER, { shade: 0.2, w: LINE * 0.9 }).tank(-126, -584, 72, 44, PAPER).dish(26, -584, 22, PAPER).dish(66, -584, 26, PAPER).aerial(118, -584, 46);
    for (let r = 0; r < 4; r++) {
      const y = -544 + r * 112;
      o.window(-122, y, 78, 78, { glass: GLASS, frame: PAPER, curtain: r % 2 ? PINK : undefined, sill: false });
      o.balcony(-136, y + 44, 106, 42, ROW_INK, r % 2 ? SALMON : BUTTER);
      o.window(26, y + 6, 50, 64, { glass: GLASS, frame: PAPER, pot: r === 1 || r === 3 ? TOMATO : undefined, curtain: r === 2 ? MINT : undefined });
      if (r === 0 || r === 2) o.cooler(94, y + 30, PAPER);
    }
    const door = rrect(20, -96, 72, 96, 6);
    o.block(door, TOMATO, { shade: 0.4 }).box(32, -84, 48, 34, GLASS, { w: 3, shade: 0 }).board(-124, -92, 100, 56, PAPER, { w: LINE * 0.8 });
    o.text('KİRALIK', -74, -57, 24, 86, TOMATO).text('dar ama şirin', -74, -43, 12, 88, ROW_INK, { font: 'Tabela Text' });
  });

  // -------------------------------------------------------------------------------------------------- old wooden house
  house('wooden', 330, 560, (o) => {
    // Every floor a little wider than the one below: it leans over to hear better.
    const floor = (x0: number, x1: number, y0: number, y1: number, c: number): void => {
      const s = poly(x0, y0, x1, y0 - 3, x1, y1, x0, y1);
      o.block(s, c, { shade: 0.4 }).within(s, () => { for (let y = y0 + 13; y < y1; y += 13) o.line([x0, y, x1, y - 2], 1.8, [1, 1]); });
    };
    floor(-112, 112, -180, 0, SALMON);
    floor(-132, 134, -340, -180, BUTTER);
    floor(-150, 154, -484, -340, mix(TURQUOISE, PAPER, 0.44));
    for (const [y0, x0, x1] of [[-180, -132, 134], [-340, -150, 154]] as const) {
      o.block(poly(x0 - 6, y0 - 4, x1 + 6, y0 - 7, x1 - 6, y0 + 12, x0 + 8, y0 + 14), WOOD, { w: LINE * 0.8, shade: 0 });
      for (const x of [x0 + 22, x1 - 22]) o.line([x, y0 + 12, x + (x < 0 ? 18 : -18), y0 + 44], 7, [1, 0.6]);
    }
    for (const x of [-126, -28, 70]) o.window(x, -462, 56, 92, { glass: GLASS, frame: PAPER, curtain: x === -28 ? PINK : undefined });
    for (const x of [-104, 46]) o.window(x, -318, 58, 100, { glass: GLASS, frame: PAPER, shutters: undefined, pot: x > 0 ? TOMATO : PINK });
    o.window(-86, -142, 60, 92, { glass: GLASS, frame: PAPER, curtain: PAPER });
    const door = [18, 0, 18, 0, 18, -106, 30, -130, 54, -138, 78, -130, 90, -106, 90, 0, 90, 0];
    o.block(door, DEEP, { shade: 0.4 }).line([54, -134, 54, 0], 3, [1, 1]).flat(ell(46, -58, 4), SUNFLOWER).flat(ell(62, -58, 4), SUNFLOWER);
    o.tiles(-172, -480, 348, 50, 40, BRICK);
  });

  // ------------------------------------------------------------------------------------------ things between the houses
  // A lane that climbs away, in steps.
  house('stairs', 270, 380, (o) => {
    o.flat(quad(-120, -300, 240, 300), mix(SKY, PAPER, 0.3));
    for (let i = 9; i >= 0; i--) {
      const w = 208 - i * 11;
      const y = -i * 25;
      o.box(-w / 2 + i * 3, y - 27, w, 28, i % 2 ? BUTTER : PAPER, { w: LINE * 0.7, shade: 0.35, slip: 0.4 });
    }
    // Walls on both sides.
    o.block(poly(-128, 0, -128, -300, -64, -270, -84, 0), APRICOT, { shade: 0.3 }).block(poly(128, 0, 128, -330, 72, -276, 92, 0), SALMON, { shade: 0.5 });
    o.wear(-124, -250, 40, 220, 7, WOOD);
    o.line([-70, -262, -4, -300, 72, -272], 3, [1, 1]);
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.7) / 6.4;
      const x = -70 + 142 * t;
      const y = -262 - Math.sin(t * Math.PI) * 38 + t * -10;
      o.block(poly(x - 9, y, x + 9, y, x, y + 24), [TOMATO, PAPER, SHUTTER][i % 3]!, { w: 2.6, shade: 0, slip: 0.4 });
    }
  });
  // A garden wall with a gate; something grows behind it.
  house('garden', 420, 330, (o) => {
    for (const [x, y, r, s] of [[-110, -200, 88, 3], [60, -226, 104, 9]] as const) {
      const c = LEAF;
      o.line([x + 6, -100, x, y + 30], 13, [1, 1], WOOD);
      const crown = lumps(x, y, r, r * 0.86, 10, s, 0.1);
      o.block(crown, c, { shade: 0.6 });
      for (let i = 0; i < 9; i++) o.flat(ell(x + Math.cos(i * 2.4) * r * 0.62, y + Math.sin(i * 2.4) * r * 0.5, 9), i % 3 ? SUNFLOWER : mix(SUNFLOWER, TOMATO, 0.5)).p.line(ell(x + Math.cos(i * 2.4) * r * 0.62, y + Math.sin(i * 2.4) * r * 0.5, 9), 2.4, { closed: true, color: ROW_INK });
    }
    wall(o, -206, -132, 412, 132, BUTTER, 41);
    o.box(-214, -146, 428, 18, BRICK, { w: LINE * 0.9, shade: 0.3 });
    const gate = [-46, 0, -46, 0, -46, -112, -30, -148, 0, -162, 30, -148, 46, -112, 46, 0, 46, 0];
    o.block(gate, SHUTTER, { shade: 0.45, w: LINE * 1.2 }).line([0, -160, 0, 0], 3, [1, 1]);
    for (const x of [-30, -15, 15, 30]) o.line([x, -138, x, -6], 1.8, [1, 1]);
    o.flat(ell(-8, -70, 4), SUNFLOWER).flat(ell(8, -70, 4), SUNFLOWER);
  });
  // An upstairs door with its own small balcony: from up here one sees all queues. Origin: where the feet stand.
  at.add('perch', [-80, -190, 80, 40], (p) => {
    const o = new Hand(p, ROW_INK, LINE, 0.8);
    const s = [-40, 0, -40, 0, -40, -128, -26, -148, 0, -156, 26, -148, 40, -128, 40, 0, 40, 0];
    for (const k of [-1, 1]) {
      const x = k < 0 ? -76 : 48;
      o.box(x, -140, 28, 138, SHUTTER, { w: LINE * 0.8, shade: 0.3, slip: 0.6 });
      for (let i = 1; i < 8; i++) o.line([x + 4, -140 + i * 17, x + 24, -140 + i * 17], 1.8, [1, 1]);
    }
    o.flat(s, SHADE).within(s, () => {
      const c = [-44, -160, 10, -160, -6, -90, -30, -40, -44, -36];
      o.flat(c, mix(PINK, PAPER, 0.3)).line(c, 2.4, [1, 1]);
    });
    o.p.line(s, LINE * 2.6, { color: ROW_INK, closed: true, press: 0 }).line(s, LINE * 1.2, { color: PAPER, closed: true, press: 0 });
    for (const x of [-46, 46]) o.line([x, 6, x * 0.72, 34], 7, [1, 0.5]);
    o.box(-70, 0, 140, 13, PAPER, { w: LINE * 0.9, shade: 0 });
    o.haze(-80, -190, 160, 240, SKY, 0.13);
  });
  // Its railing, drawn over the one who leans there.
  at.add('rail', [-80, -66, 80, 12], (p) => {
    const o = new Hand(p, ROW_INK, LINE, 0.8);
    for (let i = 0; i <= 10; i++) {
      const x = -66 + i * 13.2;
      o.line([x, -50, x + (i % 2 ? 6 : -6), -24, x, 2], 3.4, [1, 1]);
    }
    o.line([-70, -51, 70, -51], 9, [1, 1]).line([-68, -52, 68, -52], 4, [1, 1], SHUTTER).line([-70, 2, 70, 2], 4, [1, 1]);
    for (const [x, c] of [[-44, TOMATO], [46, PINK]] as const) {
      o.box(x - 17, -46, 34, 17, mix(TOMATO, SUNFLOWER, 0.45), { w: 3, shade: 0, slip: 0.4 });
      for (let i = 0; i < 4; i++) o.flat(ell(x - 13 + i * 9, -51 - (i % 2) * 5, 6), i % 2 ? LEAF : c).p.line(ell(x - 13 + i * 9, -51 - (i % 2) * 5, 6), 2, { closed: true, color: ROW_INK });
    }
  });
  // The wall behind everything, for the gaps. 480 wide, joins itself.
  at.add('wall', [-240, -112, 240, 6], (p) => {
    const o = new Hand(p, ROW_INK, LINE, 0);
    const c = mix(APRICOT, SUNFLOWER, 0.3);
    o.flat(quad(-244, -92, 488, 100), c);
    p.tone(quad(-244, -92, 488, 100), mix(c, TOMATO, 0.4), (_x, y) => 0.6 * Math.max(0, (y + 70) / 70), { slip: 0 });
    o.wear(-230, -80, 440, 70, 51, mix(c, TOMATO, 0.4)).flat(quad(-244, -102, 488, 14), BRICK).line([-244, -102, 244, -102], LINE, [1, 1]).line([-244, -88, 244, -88], LINE * 0.7, [1, 1]);
    o.haze(-244, -112, 488, 120, SKY, 0.13);
  });
}
