import { type PicAtlas, toned } from '../../ink.ts';
import { ell, Hand, lumps, poly, quad, rrect } from '../kit.ts';
import { paintPuffs } from '../noon/animals.ts';
import { BUTTER, CORAL, DEEP, LEAF, MINT, mix, PAPER, PINK, SAND, SHADE, SHORE_INK, SKY, STONE, SUNFLOWER, TURQUOISE, WOOD } from './colors.ts';

const LINE = 4.6;
/** The railing joins itself after this. */
export const RAIL = 480;
/** Boards in the stand: where the balloons hang, in the stand's own units. */
export const BALLOONS = { cols: 7, rows: 3, x: -150, y: -236, dx: 50, dy: 52 } as const;

/**
 * The promenade: everything between the pavement and the water, printed in a deep sea colour instead of ink and with a breath of
 * sky over it. Origin: middle of the foot, on the line of the quay.
 */
export function paintShore(at: PicAtlas<string>): void {
  const put = (name: string, box: readonly [number, number, number, number], draw: (o: Hand) => void, scale = 1): void =>
    at.add(name, box, (p) => {
      const o = new Hand(p, SHORE_INK, LINE, 0.8);
      draw(o);
      p.flecks(box[0], box[1], box[2] - box[0], box[3] - box[1], 0.6);
      o.haze(box[0], box[1], box[2] - box[0], box[3] - box[1], SKY, 0.1);
    }, scale);
  const sign = (o: Hand, x: number, y: number, w: number, h: number, big: string, small: string, bg: number, fg: number, sub: number): void => {
    o.board(x, y, w, h, bg, { r: 6 });
    o.text(big, x + w / 2, y + h * 0.6, h * 0.62, w - 36, fg, { shadow: 2.4, ink: SHORE_INK });
    const half = Math.min(w * 0.3, small.length * h * 0.085);
    o.text(small, x + w / 2, y + h * 0.88, h * 0.235, w * 0.62, sub, { font: 'Tabela Text' });
    for (const k of [-1, 1]) o.line([x + w / 2 + k * (half + 8), y + h * 0.8, x + w / 2 + k * (w / 2 - 14), y + h * 0.8], 2.2, [0.4, 1], sub);
  };

  // ------------------------------------------------------------------------------------------------- quay and railing
  put('railing', [-RAIL / 2 - 4, -122, RAIL / 2 + 4, 34], (o) => {
    const e = RAIL / 2 + 8;
    // The edge of the quay, in large stones.
    o.flat(quad(-e, -14, e * 2, 50), STONE);
    o.p.tone(quad(-e, -14, e * 2, 50), toned(STONE), (_x, y) => 0.5 * Math.max(0, (y + 6) / 30), { slip: 0 });
    o.line([-e, -14, e, -14], LINE, [1, 1]);
    for (let x = -180; x < e; x += 120) o.line([x - 54, -12, x - 56, 30], 2.4, [1, 1]);
    // A low wall: whoever stands on the ledge behind it has no feet.
    o.flat(quad(-e, -46, e * 2, 32), mix(STONE, TURQUOISE, 0.2));
    o.p.tone(quad(-e, -46, e * 2, 32), mix(STONE, TURQUOISE, 0.45), (_x, y) => 0.6 * Math.max(0, (y + 38) / 24), { slip: 0 });
    o.line([-e, -46, e, -46], LINE, [1, 1]).line([-e, -14, e, -14], LINE, [1, 1]);
    // Bars in pairs, with a ring between: light on the water, nothing to look at.
    for (let i = 0; i < 16; i++) {
      const x = -225 + i * 30;
      if ((i + 2) % 4 === 0) continue;
      o.line([x, -92, x, -46], 5.6, [1, 1]).line([x, -92, x, -46], 1.9, [1, 1], PAPER);
    }
    for (const y of [-86]) o.line([-e, y, e, y], 7.4, [1, 1]).line([-e, y, e, y], 3, [1, 1], PAPER);
    o.line([-e, -103, e, -103], 15, [1, 1]).line([-e, -104, e, -104], 8, [1, 1], PAPER);
    for (let x = -180; x < e; x += 120) o.block(quad(x - 7, -108, 14, 96), PAPER, { w: 3.6, shade: 0.5 }).block(ell(x, -112, 8.5), SUNFLOWER, { w: 3.6, shade: 0.3 });
  });
  put('ring', [-34, -36, 34, 36], (o) => {
    o.p.line(ell(0, 0, 21), 20, { closed: true, press: 0, color: SHORE_INK }).line(ell(0, 0, 21), 12.5, { closed: true, press: 0, color: PAPER });
    for (let k = 0; k < 4; k++) {
      const a = 0.4 + (k * Math.PI) / 2;
      o.line([Math.cos(a) * 21, Math.sin(a) * 21, Math.cos(a + 0.4) * 21.6, Math.sin(a + 0.4) * 21.6, Math.cos(a + 0.7) * 21, Math.sin(a + 0.7) * 21], 12.5, [1, 1], CORAL);
    }
  }, 1.2);
  // Two globes on a post, and room for a string of pennants.
  put('lamp', [-70, -440, 70, 8], (o) => {
    o.line([0, 0, 0, -396], 12, [1, 1]).line([0, -4, 0, -394], 5, [1, 1], MINT);
    o.block([-17, 4, -17, 4, -12, -50, 12, -50, 17, 4, 17, 4], MINT, { shade: 0.4 });
    o.line([-44, -384, -40, -360, 0, -352, 40, -360, 44, -384], 8, [1, 1]).line([-44, -384, -40, -360, 0, -352, 40, -360, 44, -384], 3, [1, 1], MINT);
    for (const x of [-44, 44]) o.block(ell(x, -402, 19), BUTTER, { shade: 0.4 }).box(x - 9, -388, 18, 7, MINT, { w: 3, shade: 0 });
    o.block(ell(0, -404, 9), SUNFLOWER, { w: 3.6, shade: 0 });
  });
  put('bench', [-96, -84, 96, 8], (o) => {
    for (const x of [-66, 66]) o.line([x, -34, x + 6, 2], 9, [1, 1]).line([x, -34, x - 5, -78], 7, [1, 1]);
    for (let k = 0; k < 3; k++) o.box(-88, -78 + k * 14, 176, 10, CORAL, { w: 3.4, shade: 0.25, slip: 0.5 });
    o.box(-92, -36, 184, 11, CORAL, { w: 3.8, shade: 0.3, slip: 0.5 });
  });

  // ------------------------------------------------------------------------------------------------------------- beach
  put('sand', [-470, -150, 470, 10], (o) => {
    const s = [-466, 6, -440, -46, -380, -84, -270, -106, -120, -118, 40, -122, 200, -114, 330, -98, 420, -64, 462, 6];
    o.p.line(s, 17, { color: PAPER, uneven: 0.5 });
    o.flat(s, SAND).p.tone(s, toned(SAND), (x, y) => 0.4 * Math.max(0, (y + 60) / 60) + 0.12 * Math.max(0, x / 400), { slip: 0 });
    o.p.line(s, LINE * 0.8, { color: SHORE_INK, uneven: 0.4, ends: [0.3, 0.3] });
    for (let k = 0; k < 26; k++) o.line([-400 + k * 32, -34 - ((k * 37) % 52), -388 + k * 32, -31 - ((k * 37) % 52), -378 + k * 32, -34 - ((k * 37) % 52)], 2.4, [0.2, 0.2], mix(SAND, WOOD, 0.4));
  });
  // Four cabins and one long story behind every door.
  put('cabins', [-236, -284, 236, 8], (o) => {
    const c = [CORAL, SUNFLOWER, TURQUOISE, PINK];
    c.forEach((color, i) => {
      const x = -224 + i * 114;
      const wall = quad(x, -178, 104, 178);
      o.flat(wall, PAPER).within(wall, () => { for (let k = 0; k < 4; k++) o.flat(quad(x + k * 26, -180, 13, 184), color); });
      o.p.tone(wall, toned(PAPER), (_x, y) => 0.42 * Math.max(0, (y + 90) / 90), { slip: 0 });
      o.edge(wall);
      o.block(poly(x - 9, -174, x + 52, -232, x + 113, -174), i % 2 ? PAPER : color, { shade: 0.4 }).flat(ell(x + 52, -194, 8), i % 2 ? color : PAPER).p.line(ell(x + 52, -194, 8), 3, { closed: true, color: SHORE_INK });
      const door = quad(x + 27, -138, 50, 138);
      o.block(door, i % 2 ? color : PAPER, { shade: 0.35 });
      const d = [x + 52, -118, x + 60, -106, x + 52, -94, x + 44, -106];
      o.flat(d.flatMap((v, k) => (k % 2 ? [] : [v, d[k + 1]!, v, d[k + 1]!])), SHADE).flat(ell(x + 69, -64, 3.6), SHORE_INK);
      for (let k = 0; k < 3; k++) o.line([x + 34, -44 + k * 13, x + 70, -44 + k * 13], 2.2, [1, 1]);
      o.line([x + 52, -232, x + 52, -270], 3.6, [1, 1]).block(poly(x + 53, -270, x + 82, -260, x + 53, -249), i % 2 ? CORAL : SUNFLOWER, { w: 3, shade: 0 });
    });
    // Somebody is still in number three.
    o.block([112, -140, 112, -140, 146, -141, 146, -141, 143, -92, 143, -92, 130, -96, 116, -90, 116, -90], CORAL, { w: 3.6, shade: 0.3 }).line([114, -122, 144, -123], 4, [1, 1], PAPER).line([115, -108, 143, -109], 4, [1, 1], PAPER);
  });
  for (const [k, a, b] of [[0, CORAL, PAPER], [1, SUNFLOWER, PAPER]] as const) put(`umbrella${k}`, [-136, -262, 156, 8], (o) => {
    o.line([26, 0, -16, -236], 8, [1, 1]).line([26, 0, -16, -236], 3, [1, 1], BUTTER);
    // The cloth, tilted towards the sun.
    const n = 6;
    const at_ = (t: number, r: number): [number, number] => {
      const [x, y] = [-r * 122 * Math.cos(t * Math.PI), -r * 0 - 78 * (1 - r) * 1.1 - 18 * r * Math.sin(t * Math.PI)];
      return [x * 0.985 - y * -0.17 - 16 * 0.2, y * 0.985 + x * -0.17 - 162];
    };
    const tip = at_(0.5, 0);
    for (let i = 0; i < n; i++) {
      const [p0, p1, m] = [at_(i / n, 1), at_((i + 1) / n, 1), at_((i + 0.5) / n, 1)];
      const [q0, q1] = [at_(i / n, 0.6), at_((i + 1) / n, 0.6)];
      const s = [...tip, ...tip, q0[0], q0[1] - 14, ...p0, ...p0, m[0], m[1] + 16, ...p1, ...p1, q1[0], q1[1] - 14];
      const c = i % 2 ? b : a;
      o.flat(s, c, 0.5).p.tone(s, toned(c), (_x, y) => 0.5 * Math.max(0, (y + 214) / 60), { slip: 0 });
      o.p.line(s, LINE * 0.75, { closed: true, color: SHORE_INK, press: 0 });
    }
    o.block(ell(tip[0], tip[1] - 5, 6), a, { w: 3.4, shade: 0 });
    // A towel, sandals, and nobody.
    o.block([44, -8, 58, -18, 146, -18, 140, -4, 136, -2, 48, -2], k ? CORAL : MINT, { w: 3.6, shade: 0 });
    for (let i = 0; i < 3; i++) o.line([70 + i * 24, -17, 64 + i * 24, -3], 5, [1, 1], PAPER);
  });

  // ------------------------------------------------------------------------------------------------------- tea garden
  // A deck over the water under a roof of leaves. Tables and guests are drawn live, before it.
  put('garden', [-400, -372, 400, 10], (o) => {
    for (const x of [-350, -210, -70, 70, 210, 350]) o.line([x, -40, x, 8], 15, [1, 1]).line([x, -40, x, 8], 7, [1, 1], WOOD);
    o.box(-392, -64, 784, 26, mix(WOOD, SUNFLOWER, 0.4), { shade: 0.35 });
    for (let k = 1; k < 14; k++) o.line([-392 + k * 56, -62, -392 + k * 56, -40], 2.4, [1, 1]);
    for (const x of [-376, -126, 126, 376]) o.line([x, -60, x, -290], 15, [1, 1]).line([x, -60, x, -290], 7, [1, 1], PAPER);
    o.box(-396, -306, 792, 18, PAPER, { shade: 0.2 });
    // Leaves, heavy with shade; here and there a flower.
    const leaves: number[] = [];
    for (let k = 0; k <= 22; k++) leaves.push(-398 + k * 36, -302 + (k % 2 ? 26 : 6) + 7 * Math.sin(k * 2.2));
    for (let k = 18; k >= 0; k--) leaves.push(-392 + k * 43.5, -340 - (k % 2 ? 22 : 4) - 5 * Math.sin(k * 1.7));
    o.block(leaves, LEAF, { shade: 0.5 });
    for (let k = 0; k < 26; k++) o.flat(ell(-376 + k * 30, -322 + 15 * Math.sin(k * 2.6), 7.5), k % 3 ? PINK : PAPER).flat(ell(-376 + k * 30, -322 + 15 * Math.sin(k * 2.6), 2.6), SUNFLOWER);
    // Bulbs on a string.
    for (const x0 of [-376, -126, 126]) {
      const w = x0 === -126 ? 252 : 250;
      const line: number[] = [];
      for (let k = 0; k <= 8; k++) line.push(x0 + (k / 8) * w, -270 + 44 * 4 * (k / 8) * (1 - k / 8));
      o.line(line, 2.6, [1, 1]);
      for (let k = 1; k < 8; k++) o.block(ell(line[k * 2]!, line[k * 2 + 1]! + 9, 7, 8.5), [SUNFLOWER, CORAL, PAPER][k % 3]!, { w: 2.8, shade: 0, slip: 0.3 });
    }
    sign(o, -114, -300, 228, 62, 'ÇAY BAHÇESİ', 'DENİZE SIFIR', PAPER, CORAL, DEEP);
  });
  // The samovar: it has its own table.
  put('samovar', [-50, -176, 50, 8], (o) => {
    o.box(-42, -62, 84, 62, BUTTER, { shade: 0.3 }).box(-46, -70, 92, 12, WOOD, { w: 3.6, shade: 0 });
    o.block([-20, -72, -26, -92, -28, -118, -18, -136, 18, -136, 28, -118, 26, -92, 20, -72], SUNFLOWER, { shade: 0.6 }).line([-27, -112, 27, -112], 3, [1, 1]).line([26, -92, 40, -92, 40, -82], 5, [1, 1]);
    o.block([-15, -138, -18, -154, -8, -162, 10, -162, 18, -152, 15, -138], CORAL, { w: 3.6, shade: 0.3 }).line([17, -150, 30, -158], 4.6, [1, 0.7]).flat(ell(0, -166, 4), SHORE_INK);
  });
  put('table', [-64, -92, 64, 8], (o) => {
    o.line([0, -50, 0, -4], 9, [1, 1]).line([-22, 2, 0, -8, 22, 2], 7, [1, 1]);
    const cloth = [-54, -62, -54, -62, 54, -62, 54, -62, 60, -34, 60, -34, 40, -41, 20, -33, 0, -41, -20, -33, -40, -41, -60, -34, -60, -34];
    o.flat(cloth, PAPER).within(cloth, () => { for (let k = 0; k < 6; k++) o.flat(quad(-60 + k * 21, -64, 10, 34), CORAL); }).edge(cloth);
    for (const x of [-24, 20]) o.block([x - 7, -84, x - 4, -75, x - 7, -66, x + 7, -66, x + 4, -75, x + 7, -84], mix(CORAL, SUNFLOWER, 0.3), { w: 3, shade: 0 }).block(ell(x, -64, 12, 3.4), PAPER, { w: 2.8, shade: 0, slip: 0.2 });
  }, 1.1);

  // ---------------------------------------------------------------------------------------------------- balloon stand
  put('stand', [-226, -396, 226, 8], (o) => {
    o.box(-196, -300, 392, 300, SHADE, { shade: 0 });
    const back = quad(-184, -286, 368, 190);
    o.flat(back, mix(TURQUOISE, SHADE, 0.55)).p.tone(back, SHADE, (_x, y) => 0.5 * Math.max(0, 1 - (y + 286) / 70), { slip: 0 });
    for (const x of [-196, 196]) o.line([x, 0, x, -306], 15, [1, 1]).line([x, 0, x, -306], 7, [1, 1], PAPER);
    o.awning(-206, -330, 412, 62, 12, CORAL, PAPER);
    sign(o, -150, -390, 300, 66, 'HEP ISKA', 'VURANA BALON', SUNFLOWER, CORAL, DEEP);
  });
  // What the balloons are for. Before the owner, who keeps his hands on it.
  put('counter', [-218, -124, 218, 8], (o) => {
    o.box(-200, -92, 400, 92, PAPER, { shade: 0.4 });
    for (let k = 0; k < 7; k++) {
      const x = -172 + k * 57;
      const d = [x, -74, x + 22, -46, x, -18, x - 22, -46];
      o.flat(d.flatMap((v, i) => (i % 2 ? [] : [v, d[i + 1]!, v, d[i + 1]!])), k % 2 ? SUNFLOWER : CORAL);
    }
    o.box(-212, -102, 424, 14, WOOD, { w: 4, shade: 0.2 });
    // Two cork guns, chained to the counter and bent a little.
    for (const x of [-120, 30]) o.line([x, -106, x + 88, -110], 9, [1, 1]).line([x, -106, x + 88, -110], 3, [1, 1], MINT).block([x - 40, -98, x - 36, -112, x + 6, -112, x + 8, -103, x - 14, -102, x - 24, -96], WOOD, { w: 3.6, shade: 0.2 });
  });
  [CORAL, SUNFLOWER, PAPER].forEach((c, k) => put(`balloon${k}`, [-22, -28, 22, 30], (o) => {
    o.line([0, 20, 2, 28], 2.4, [1, 1]).block([0, 20, -14, 8, -18, -8, -10, -22, 0, -25, 10, -22, 18, -8, 14, 8], c, { w: 3.8, shade: 0.5 }).block(poly(-4, 24, 0, 18, 4, 24), c, { w: 2.6, shade: 0 }).line([-10, -10, -8, -16, -3, -19], 3.4, [0.3, 0.3], k === 2 ? MINT : PAPER);
  }, 1.1));
  put('bang', [-40, -40, 40, 40], (o) => {
    const s: number[] = [];
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2;
      const r = k % 2 ? 16 : 32 + 4 * Math.sin(k * 3);
      s.push(Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * r, Math.sin(a) * r);
    }
    o.block(s, PAPER, { w: 3.8, shade: 0 }).flat(ell(0, 0, 9), SUNFLOWER);
  });

  // ------------------------------------------------------------------------------------------------------ on the water
  // The boat that sells fish in bread. Origin: its waterline. The hull is a picture of its own, before the cook.
  put('fishboat', [-300, -400, 300, 8], (o) => {
    o.box(-196, -240, 392, 210, SHADE, { shade: 0 });
    const back = quad(-184, -226, 368, 120);
    o.flat(back, mix(DEEP, SHADE, 0.3));
    for (let k = 0; k < 7; k++) {
      // Fish in a row, heads down, none of them surprised.
      const x = -150 + k * 50;
      o.line([x, -226, x, -208], 2.2, [1, 1], PAPER).flat([x, -206, x - 9, -190, x - 7, -172, x, -160, x + 7, -172, x + 9, -190], MINT).flat(poly(x - 9, -214, x, -202, x + 9, -214), MINT).flat(ell(x - 2, -172, 2), SHADE);
    }
    for (const x of [-196, -64, 64, 196]) o.line([x, -40, x, -250], 12, [1, 1]).line([x, -40, x, -250], 5, [1, 1], SUNFLOWER);
    o.awning(-216, -296, 432, 70, 12, SUNFLOWER, PAPER);
    sign(o, -166, -362, 332, 68, 'BALIK EKMEK', 'KILÇIĞI BİZDE', PAPER, CORAL, DEEP);
    for (const x of [-206, 206]) o.line([x, -290, x, -374], 5, [1, 0.7]).block(poly(x + 2, -374, x + 42, -362, x + 2, -348), CORAL, { w: 3.4, shade: 0 });
  });
  put('fishhull', [-332, -170, 332, 34], (o) => {
    const hull = [-318, -160, -318, -160, -296, -108, -240, -96, 240, -96, 296, -108, 318, -160, 318, -160, 306, -70, 262, 0, 216, 26, -216, 26, -262, 0, -306, -70];
    o.flat(hull, DEEP).within(hull, () => {
      o.flat(quad(-330, -82, 660, 40), PAPER);
      for (let k = -6; k <= 6; k++) {
        const x = k * 48;
        const d = [x, -80, x + 20, -62, x, -44, x - 20, -62];
        o.flat(d.flatMap((v, i) => (i % 2 ? [] : [v, d[i + 1]!, v, d[i + 1]!])), k % 2 ? CORAL : SUNFLOWER).flat(ell(x + 24, -62, 3.6), DEEP);
      }
      o.p.tone(hull, toned(DEEP), (_x, y) => 0.6 * Math.max(0, (y + 40) / 50), { slip: 0 });
      o.line([-330, -84, 330, -84], 5, [1, 1], SUNFLOWER).line([-330, -40, 330, -40], 5, [1, 1], SUNFLOWER);
    }).edge(hull, LINE * 1.2);
    // Gunwale, grill, bread.
    o.box(-250, -112, 500, 16, WOOD, { w: 4, shade: 0.2 });
    o.box(60, -132, 118, 20, SHADE, { w: 4, shade: 0 });
    for (let k = 0; k < 4; k++) o.block(ell(80 + k * 26, -136, 13, 5), mix(MINT, WOOD, 0.35), { w: 2.8, shade: 0, slip: 0.2 });
    for (let k = 0; k < 4; k++) o.block(ell(-150 + k * 30, -120, 17, 9), mix(SUNFLOWER, WOOD, 0.35), { w: 3.2, shade: 0.3, slip: 0.4 });
    for (const x of [-226, 226]) o.block(ell(x, -10, 20, 20), CORAL, { w: 4, shade: 0.4 }).flat(ell(x, -10, 8), SHADE);
    o.line([-300, 28, -160, 32, 0, 28, 160, 32, 300, 28], 6, [0.3, 0.3], PAPER);
  });
  put('rowboat', [-130, -74, 130, 22], (o) => {
    const hull = [-122, -62, -122, -62, -80, -44, 80, -44, 122, -62, 122, -62, 84, 10, -84, 10];
    o.flat(quad(-90, -50, 180, 12), SHADE).block(hull, CORAL, { shade: 0.4 }).within(hull, () => void o.flat(quad(-130, -36, 260, 9), PAPER)).edge(hull);
    o.line([-40, -50, 30, -72], 6, [1, 1]).line([-114, 12, 0, 16, 114, 12], 5, [0.3, 0.3], PAPER);
  });

  // ------------------------------------------------------------------------------------------------------------ green
  // Stone pine: a parasol that grew by itself.
  put('pine', [-250, -560, 250, 8], (o) => {
    const trunk = [-20, 2, -20, 2, -10, -120, 14, -250, 60, -380, 84, -372, 44, -250, 22, -120, 24, 2, 24, 2];
    o.block(trunk, WOOD, { shade: 0.5 }).line([20, -250, -30, -330, -74, -390], 13, [1, 0.8]).line([20, -250, -30, -330, -74, -390], 6, [1, 0.8], WOOD);
    for (const [x, y, rx, ry, s] of [[-120, -410, 118, 52, 3], [140, -404, 104, 48, 6], [20, -462, 178, 74, 9]] as const) {
      const crown = lumps(x, y, rx, ry, 11, s, 0.1);
      o.block(crown, LEAF, { shade: 0.7 });
      for (let k = 0; k < 7; k++) o.line([x - rx * 0.7 + k * rx * 0.22, y - ry * 0.3, x - rx * 0.62 + k * rx * 0.22, y - ry * 0.52, x - rx * 0.5 + k * rx * 0.22, y - ry * 0.34], 3, [0.3, 0.3], mix(LEAF, PAPER, 0.3));
    }
  });
  // Oleanders in a long tub.
  put('oleander', [-130, -150, 130, 8], (o) => {
    for (const [x, r] of [[-74, 46], [0, 56], [76, 44]] as const) {
      o.block(lumps(x, -66 - r * 0.5, r * 1.1, r, 9, x + 80), LEAF, { shade: 0.6 });
      for (let k = 0; k < 6; k++) o.flat(ell(x + Math.cos(k * 2.4) * r * 0.66, -66 - r * 0.5 + Math.sin(k * 2.4) * r * 0.55, 7), k % 3 ? PINK : PAPER);
    }
    o.box(-116, -44, 232, 44, PAPER, { shade: 0.5 }).line([-104, -26, 104, -26], 3, [1, 1], CORAL);
  });

  // Hung on a line: pennants, bathing things, and fish that dry.
  const hung = (name: string, box: readonly [number, number, number, number], draw: (o: Hand) => void): void => at.add(name, box, (p) => draw(new Hand(p, SHORE_INK, 3.4, 0.5)), 1.1);
  [CORAL, SUNFLOWER, PAPER].forEach((c, k) => hung(`w_flag${k}`, [-20, -4, 20, 44], (o) => void o.block(poly(-16, 0, 16, 0, 0, 40), c, { shade: 0.3 })));
  hung('w_towel', [-46, -8, 46, 84], (o) => {
    const s = quad(-38, 0, 76, 74);
    o.block(s, PAPER, { shade: 0.3 }).within(s, () => { for (let i = 0; i < 4; i++) o.flat(quad(-38, 6 + i * 19, 76, 9), CORAL); }).edge(s);
  });
  hung('w_suit', [-30, -8, 30, 76], (o) => {
    const s = [-15, 0, -15, 0, -13, 16, -24, 24, -21, 44, -24, 66, -24, 66, -4, 68, 0, 56, 4, 68, 24, 66, 24, 66, 21, 44, 24, 24, 13, 16, 15, 0, 15, 0, 6, 14, -6, 14];
    o.block(s, PAPER, { shade: 0.2 }).within(s, () => { for (let i = 0; i < 4; i++) o.flat(quad(-30, 20 + i * 13, 60, 6), TURQUOISE); }).edge(s);
  });
  hung('w_fish', [-16, -8, 16, 62], (o) => void o.block([-3, 12, -11, 26, -8, 44, 0, 56, 8, 44, 11, 26, 3, 12, 10, 0, -10, 0], MINT, { shade: 0.4 }).flat(ell(-3, 44, 2.6), SHORE_INK).line([-7, 34, 7, 34], 2));

  paintPuffs(at, SHORE_INK);
  // What comes out of the sea when the whole quay jumps.
  put('c_fish', [-34, -22, 34, 22], (o) => void o.block([30, 0, 16, -13, -4, -13, -18, -3, -31, -14, -28, 0, -31, 14, -18, 3, -4, 13, 16, 13], SUNFLOWER, { shade: 0.4 }).flat(ell(18, -4, 3.6), SHORE_INK).line([6, -9, 2, 0, 6, 9], 3), 1.2);
  put('c_boot', [-32, -34, 32, 30], (o) => void o.block([-20, -28, 4, -28, 6, -2, 24, 4, 28, 22, -20, 22], WOOD, { shade: 0.5 }).line([-19, -16, 5, -16], 3).line([-20, 13, 26, 13], 3), 1.2);
  put('c_octo', [-34, -36, 34, 34], (o) => {
    for (let k = 0; k < 5; k++) o.line([-16 + k * 8, 2, -24 + k * 12, 16, -18 + k * 9, 28], 10, [1, 0.6]).line([-16 + k * 8, 2, -24 + k * 12, 16, -18 + k * 9, 28], 4.6, [1, 0.6], PINK);
    o.block([-19, 6, -21, -14, -10, -29, 10, -29, 21, -14, 19, 6], PINK, { shade: 0.4 });
    for (const x of [-8, 8]) o.flat(ell(x, -8, 6), PAPER).flat(ell(x, -7, 3), SHORE_INK);
  }, 1.2);
  // Water thrown over the railing.
  for (const k of [0, 1]) put(`splash${k}`, [-110, -230, 110, 10], (o) => {
    const s = k ? [-96, 6, -84, -70, -98, -128, -66, -96, -52, -170, -30, -110, -4, -212, 16, -118, 46, -180, 54, -94, 92, -134, 82, -62, 96, 6]
      : [-90, 6, -92, -60, -70, -44, -62, -112, -36, -62, -14, -140, 10, -66, 40, -118, 50, -50, 84, -72, 90, 6];
    o.block(s, PAPER, { shade: 0 }).p.tone(s, MINT, (_x, y) => 0.8 * Math.max(0, (y + 150) / 150), { slip: 0 });
    for (const [x, y, r] of k ? [[-84, -168, 8], [-22, -200, 6], [70, -196, 9], [98, -160, 6]] as const : [[-56, -140, 6], [28, -150, 8]] as const) o.block(ell(x, y, r, r * 1.2), PAPER, { w: 3.4, shade: 0 });
  });
}
