import { away, type PicAtlas, toned } from '../../ink.ts';
import { ell, Hand, lumps, plate, poly, quad, rrect } from '../../street/kit.ts';
import { bean, dice } from '../bean.ts';
import { BLUSH, BRASS, BUTTER, CORAL, DAY, DAY_INK, DAY_RAY, DEEP, FAR_INK, GOLD, HAZE, INK, LEATHER, MINT, mix, PAPER, PINK, PLUM, ROSE, SUNFLOWER, TEAL, TOMATO, TURQUOISE, WINE } from './colors.ts';

/** The rows of people join themselves after this. */
export const CROWD = 960;
/** The rack on which the pile rides, too. */
export const RACK = 480;

type Box = readonly [number, number, number, number];

/** What is far away inside, and what is outside of the windows. */
export function paintFar(at: PicAtlas<string>): void {
  outside(at);
  const air = (k: number) => (c: number): number => mix(c, HAZE, k);
  const put = (name: string, box: Box, draw: (o: Hand) => void, o: { haze?: number; w?: number; ink?: number; scale?: number } = {}): void =>
    at.add(name, box, (p) => {
      const h = new Hand(p, o.ink ?? FAR_INK, o.w ?? 4.4, 0.7);
      draw(h);
      p.flecks(box[0], box[1], box[2] - box[0], box[3] - box[1], 0.5);
      if (o.haze) h.haze(box[0], box[1], box[2] - box[0], box[3] - box[1], HAZE, o.haze);
    }, o.scale ?? 1);

  // ---------------------------------------------------------------------------------------- everybody who came before you
  // Three rows; `life` lays them behind each other as hills. All of them look down at the little bus.
  for (let k = 0; k < 3; k++) at.add(`crowd${k}`, [0, -74, CROWD, 74], [0, 1].map((half) => (p) => {
    const o = new Hand(p, mix(FAR_INK, HAZE, 0.12), 3.2, 0.5);
    const n = 15;
    const list = Array.from({ length: n }, (_, i) => ({ i, x: ((i + 0.5 + 0.3 * (dice(i, k + 20) - 0.5)) * CROWD) / n, y: 13 * (dice(i, k + 30) - 0.5) - (i % 2 ? 9 : 0) })).sort((a, b) => a.y - b.y);
    list.slice(half ? 8 : 0, half ? n : 8).forEach(({ i, x, y }) => {
      const r = 31 + 6 * dice(i, k + 40);
      for (const dx of [-CROWD, 0, CROWD]) if (x + dx > -50 && x + dx < CROWD + 50) bean(o, x + dx, y, r, i * 7 + k * 101 + 3, { look: [0.5 * (dice(i, k + 50) - 0.5), 0.75], air: air(0.36), eyes: dice(i, k + 60) < 0.16 ? 'calm' : 'open' });
    });
  }));

  // --------------------------------------------------------------------------------------------------- on and over the wall
  // Half of a pair of curtains, tied back. Origin: the end of the rail over the window.
  put('curtain', [-34, -22, 176, 470], (o) => {
    const cloth = [0, 0, 0, 0, 150, 0, 150, 0, 146, 70, 118, 150, 66, 236, 34, 282, 40, 330, 62, 392, 72, 452, 72, 452, -12, 458, -12, 458, -16, 360, -8, 270, -14, 140];
    o.flat(cloth, SUNFLOWER, 0.6).within(cloth, () => {
      for (let i = 0; i < 5; i++) o.flat([18 + i * 32, -6, 34 + i * 32, -6, 26 + i * 26, 130, 10 + i * 7, 282, 6 + i * 16, 460, -4 + i * 16, 460, 2 + i * 7, 282, 12 + i * 25, 130], CORAL);
      o.p.tone(cloth, toned(SUNFLOWER), (x, y) => 0.55 * Math.max(0, 1 - Math.abs(y - 282) / 120) + 0.35 * Math.max(0, (x - 90) / 60) + 0.16, { slip: 0 });
    }).edge(cloth);
    for (const [a, b, c] of [[36, 30, 12], [74, 52, 22], [112, 80, 30]] as const) o.line([a, 6, b, 160, c, 268], 2.8, [0.5, 0.3]).line([c, 298, b * 0.7, 380, b * 0.6, 446], 2.8, [0.3, 0.5]);
    // The band that ties it, with a tassel.
    o.block([-20, 268, -20, 268, 38, 262, 48, 280, 42, 298, -18, 294, -18, 294], TURQUOISE, { w: 4, shade: 0.4 });
    o.line([8, 296, 6, 316], 4, [1, 1]).block([-2, 316, 14, 316, 18, 366, 6, 372, -8, 366], TOMATO, { w: 3.6, shade: 0.4 }).line([3, 322, 1, 364], 2, [1, 1]).line([10, 322, 12, 364], 2, [1, 1]);
    // Rail and rings.
    o.line([-30, -8, 172, -8], 13, [1, 1]).line([-30, -9, 172, -9], 6, [1, 1], BRASS);
    for (let i = 0; i < 5; i++) o.p.line(ell(8 + i * 34, -4, 9), 4, { closed: true, color: FAR_INK });
  }, { haze: 0.06 });
  // The sun of this sky: a lamp in the roof.
  put('lamp', [-150, -64, 150, 64], (o) => {
    o.block(ell(0, 0, 138, 52, 0, 18), BRASS, { shade: 0.4 }).flat(ell(0, 0, 118, 40, 0, 18), PAPER);
    o.p.tone(ell(0, 0, 118, 40, 0, 18), SUNFLOWER, (x, y) => 0.75 * Math.max(0, Math.hypot(x / 118, y / 40) - 0.35), { slip: 0 });
    o.p.line(ell(0, 0, 118, 40, 0, 18), 4, { closed: true, color: FAR_INK });
    for (let i = -3; i <= 3; i++) o.line([i * 30, -Math.sqrt(1 - (i / 4) ** 2) * 37, i * 34, Math.sqrt(1 - (i / 4) ** 2) * 37], 2, [1, 1], mix(SUNFLOWER, TOMATO, 0.3));
    for (const s of [-1, 1]) o.block(ell(s * 128, 0, 6), PAPER, { w: 3, shade: 0 });
  }, { scale: 1 });
  // The moon of this sky. It wards off looks, and there are many.
  put('charm', [-84, -14, 84, 330], (o) => {
    o.line([0, -12, 0, 44], 5, [1, 1], FAR_INK);
    o.block(ell(0, 110, 70, 72, 0, 16), DEEP, { w: 5.4, shade: 0.5 }).flat(ell(0, 108, 50, 51, 0, 14), PAPER).flat(ell(0, 108, 35, 36, 0, 12), TURQUOISE).flat(ell(0, 108, 17, 18, 0, 10), INK).flat(ell(-7, 101, 5, 5, 0, 8), PAPER);
    o.line([-48, 74, -34, 58, -14, 50], 6, [0.3, 0.3], MINT);
    o.block(ell(0, 40, 9), SUNFLOWER, { w: 4, shade: 0.3 }).block(ell(0, 190, 11), SUNFLOWER, { w: 4, shade: 0.4 });
    o.block([-13, 202, 13, 202, 25, 302, 25, 302, 9, 312, -9, 312, -25, 302, -25, 302], TOMATO, { shade: 0.5 });
    for (const x of [-9, 0, 9]) o.line([x * 0.6, 214, x * 1.4, 304], 2.4, [1, 1]);
    o.line([-13, 216, 13, 216], 6, [1, 1], SUNFLOWER);
  });

  // ------------------------------------------------------------------------------------------------------- luggage city
  put('tower0', [-160, -470, 160, 10], (o) => {
    trunk(o, -140, -104, 280, 104, WINE, SUNFLOWER, 3);
    trunk(o, -112, -198, 236, 94, TEAL, PAPER, 2);
    trunk(o, -126, -280, 222, 82, CORAL, SUNFLOWER, 2);
    trunk(o, -86, -366, 190, 86, BUTTER, TOMATO, 2);
    trunk(o, -60, -432, 130, 66, ROSE, PAPER, 1);
    o.block([-14, -432, -14, -432, -12, -466, 12, -466, 14, -432, 14, -432], TURQUOISE, { w: 3.4 });
  }, { haze: 0.44 });
  put('tower1', [-150, -400, 150, 10], (o) => {
    for (const [y, w, h, c, r] of [[0, 260, 92, ROSE, TURQUOISE], [-92, 222, 84, MINT, TOMATO], [-176, 240, 74, SUNFLOWER, WINE], [-250, 170, 78, BLUSH, TURQUOISE]] as const) {
      hatbox(o, 0, y, w, h, c, r);
      for (let i = 0; i < 3; i++) window_(o, (i - 1) * w * 0.27, y - h * 0.36, 11);
    }
    o.block([-40, -330, -58, -346, -28, -384, 24, -386, 54, -350, 40, -330], TOMATO, { w: 3.8 });
  }, { haze: 0.44 });
  // Backs of seats, row upon row, each with its little cloth.
  put('seats', [-250, -300, 250, 10], (o) => {
    for (const [x, c] of [[-168, WINE], [0, TEAL], [168, WINE]] as const) {
      o.block([x - 74, 4, x - 74, 4, x - 78, -190, x - 60, -256, x, -272, x + 60, -256, x + 78, -190, x + 74, 4, x + 74, 4], c, { shade: 0.45 });
      for (let i = 0; i < 9; i++) o.flat(ell(x - 50 + (i % 3) * 50, -170 + Math.floor(i / 3) * 50, 6), [SUNFLOWER, PINK, TOMATO][i % 3]!);
      const lace = [x - 48, -272, x - 48, -272, x + 48, -272, x + 48, -272, x + 48, -208, x + 32, -198, x + 16, -208, x, -198, x - 16, -208, x - 32, -198, x - 48, -208];
      o.block(lace, PAPER, { w: 3.4, shade: 0.2 });
    }
  }, { haze: 0.44 });
  put('bundle', [-150, -190, 150, 10], (o) => {
    const c = lumps(0, -74, 128, 78, 9, 4, 0.06);
    o.block(c, SUNFLOWER, { shade: 0.5 }).within(c, () => { for (let i = -4; i <= 4; i++) o.line([i * 34 - 60, -160, i * 34 + 40, 10], 9, [1, 1], CORAL).line([i * 34 + 60, -160, i * 34 - 40, 10], 4, [1, 1], CORAL); }).edge(c);
    o.block([-10, -140, -60, -176, -74, -150, -20, -128], SUNFLOWER, { w: 3.8 }).block([10, -140, 60, -180, 76, -152, 20, -128], SUNFLOWER, { w: 3.8 }).block(ell(0, -138, 17, 14), CORAL, { w: 3.8 });
  }, { haze: 0.44 });
  // The luggage rack over the seats: brass, with a net. On it drives the cart with the pile.
  put('rack', [-RACK / 2 - 3, -30, RACK / 2 + 3, 96], (o) => {
    const e = RACK / 2 + 8;
    for (let i = 0; i < 16; i++) {
      const x = -RACK / 2 + i * 30;
      o.line([x, 0, x + 15, 34, x, 68], 2.6, [1, 1], mix(FAR_INK, PINK, 0.1)).line([x + 30, 0, x + 15, 34, x + 30, 68], 2.6, [1, 1], mix(FAR_INK, PINK, 0.1));
    }
    for (const y of [0, 70]) o.line([-e, y, e, y], 15, [1, 1]).line([-e, y - 1, e, y - 1], 8, [1, 1], BRASS).line([-e, y - 3, e, y - 3], 2.4, [1, 1], PAPER);
    for (const x of [-120, 120]) o.block([x - 11, -8, x + 11, -8, x + 11, 78, x, 90, x - 11, 78], BRASS, { w: 3.8, shade: 0.4 });
  }, { haze: 0.16 });
  put('cart', [-262, -70, 262, 14], (o) => {
    o.line([228, -18, 252, -64], 9, [1, 1]).line([228, -18, 252, -64], 4, [1, 1], BRASS);
    o.block(plate(-240, -30, 480, 26, 8), WINE, { shade: 0.4 });
    for (let i = 0; i < 9; i++) o.flat(ell(-212 + i * 53, -17, 4), SUNFLOWER);
  }, { haze: 0.08 });
  // Its wheels are buttons.
  put('wheel', [-26, -26, 26, 26], (o) => {
    o.block(ell(0, 0, 22, 22, 0, 12), SUNFLOWER, { w: 4.4, shade: 0.3 }).p.line(ell(0, 0, 15, 15, 0, 12), 2.2, { closed: true, color: FAR_INK });
    for (let i = 0; i < 4; i++) o.flat(ell(Math.cos(i * 1.571 + 0.785) * 6.5, Math.sin(i * 1.571 + 0.785) * 6.5, 2.8, 2.8, 0, 7), FAR_INK);
  }, { scale: 1.2 });
  // A strap for those who stand: here it is a street lamp.
  put('strap', [-34, -8, 34, 104], (o) => {
    o.line([0, -8, 0, 26], 10, [1, 1]).line([0, -8, 0, 26], 4.6, [1, 1], CORAL);
    const t = poly(0, 22, 27, 84, -27, 84);
    o.p.line(t, 15, { closed: true, press: 0, color: FAR_INK }).line(t, 7.6, { closed: true, press: 0, color: GOLD });
    o.block(ell(0, 64, 9, 10), PAPER, { w: 2.6, shade: 0 });
  }, { haze: 0.1 });
  paintParcels(at, 1.3);
}

/** A lit window with a cross. */
export function window_(o: Hand, x: number, y: number, r: number, lit = true): void {
  o.block([x - r, y + r * 1.2, x - r, y + r * 1.2, x - r, y - r * 0.5, x, y - r * 1.4, x + r, y - r * 0.5, x + r, y + r * 1.2, x + r, y + r * 1.2], lit ? mix(SUNFLOWER, PAPER, 0.35) : WINE, { w: o.w * 0.75, shade: 0 });
  o.line([x, y - r * 1.2, x, y + r * 1.1], o.w * 0.4, [1, 1]).line([x - r, y, x + r, y], o.w * 0.4, [1, 1]);
}

/** A suitcase that lies on its side, with people living in it. (x, y) = upper left. */
export function trunk(o: Hand, x: number, y: number, w: number, h: number, color: number, strap: number, windows: number): void {
  const s = rrect(x, y, w, h, h * 0.16, 0.02);
  o.block(s, color, { shade: 0.45 });
  o.line([x + 3, y + h * 0.36, x + w - 3, y + h * 0.36], o.w * 0.7, [1, 1]);
  for (const k of [0.17, 0.83]) o.flat(quad(x + w * k - 8, y + 3, 16, h - 5), strap).line([x + w * k - 8, y + 3, x + w * k - 8, y + h - 3], o.w * 0.5, [1, 1]).line([x + w * k + 8, y + 3, x + w * k + 8, y + h - 3], o.w * 0.5, [1, 1]).block(rrect(x + w * k - 10, y + h * 0.27, 20, h * 0.2, 4), GOLD, { w: o.w * 0.6, shade: 0 });
  for (const [cx, cy, a, b] of [[x, y, 1, 1], [x + w, y, -1, 1], [x + w, y + h, -1, -1], [x, y + h, 1, -1]] as const) o.within(s, () => void o.flat(poly(cx, cy, cx + a * h * 0.26, cy, cx, cy + b * h * 0.26), LEATHER).line([cx + a * h * 0.26, cy, cx, cy + b * h * 0.26], o.w * 0.6, [1, 1]));
  o.p.line(s, o.w, { closed: true, color: o.ink });
  for (let i = 0; i < windows; i++) window_(o, x + w * (0.3 + (0.4 * (i + 0.5)) / windows), y + h * 0.7, h * 0.15);
}

/** (x, y) = middle of the foot. */
export function hatbox(o: Hand, x: number, y: number, w: number, h: number, color: number, ribbon: number): void {
  o.block([x - w / 2, y - h * 0.8, x - w / 2, y - h * 0.8, x + w / 2, y - h * 0.8, x + w / 2, y - h * 0.8, x + w / 2, y - 6, x, y + 3, x - w / 2, y - 6], color, { shade: 0.45 });
  for (let i = 1; i < 8; i += 2) o.flat(quad(x - w / 2 + (i * w) / 8, y - h * 0.74, w / 18, h * 0.7), mix(color, PAPER, 0.4));
  o.block([x - w / 2 - 7, y - h, x - w / 2 - 7, y - h, x + w / 2 + 7, y - h, x + w / 2 + 7, y - h, x + w / 2 + 7, y - h * 0.76, x, y - h * 0.68, x - w / 2 - 7, y - h * 0.76], ribbon, { shade: 0.35 });
}

/**
 * People, pressed, laced and labelled: `PARCELS` kinds of size `PARCEL`, see `pile.ts`. Origin: middle of the foot. `large`: to be seen from near, with
 * many more of them in there, and finer lines.
 */
export function paintParcels(at: PicAtlas<string>, scale: number, large = false): void {
  const fine = large ? 0.5 : 1;
  const wraps = [[TURQUOISE, PAPER], [SUNFLOWER, TOMATO], [TOMATO, PAPER], [MINT, WINE], [PINK, TURQUOISE]] as const;
  wraps.forEach(([a, b], k) => at.add(`parcel${k}`, [-62, -98, 62, 6], (p) => {
    const o = new Hand(p, INK, 3.6 * fine, 0.4 * fine);
    const s = [-50, -2, -54, -40, -48, -74, 0, -80, 48, -74, 54, -40, 50, -2, 0, 2];
    o.flat(s, WINE).within(s, () => {
      // Whoever is inside has found a way to look out.
      if (large) for (let i = 0; i < 24; i++) bean(o, -45 + (i % 6) * 18 + (Math.floor(i / 6) % 2 ? 4 : -4), -67 + Math.floor(i / 6) * 19, 10.2, k * 31 + i * 5 + 2, { flat: 0.9, body: false, eyes: (i + k) % 4 === 0 ? 'shut' : 'open', look: [((i * 7) % 3) - 1, ((i * 5) % 3) * 0.4 - 0.4] });
      else for (let i = 0; i < 6; i++) bean(o, -31 + (i % 3) * 31 + (i > 2 ? 5 : -4), i > 2 ? -56 : -20, 17.5, k * 31 + i * 5 + 2, { flat: 0.86, body: false, eyes: (i + k) % 3 === 0 ? 'shut' : 'open', look: [(i % 3) - 1, i > 2 ? -0.5 : 0.5] });
      for (const x of [-60, 34]) {
        const band = [x, -90, x, -90, x + 26, -90, x + 26, -90, x + (x < 0 ? 22 : 4), -44, x + 26, 10, x + 26, 10, x, 10, x, 10];
        o.flat(band, a);
        for (let i = 0; i < 6; i++) o.flat(poly(x + 13, -88 + i * 17, x + 21, -80 + i * 17, x + 13, -72 + i * 17, x + 5, -80 + i * 17), b);
        o.p.tone(band, toned(a), away(s, 0.5), { slip: 0 });
        o.p.line(band, 3 * fine, { closed: true, color: INK });
      }
    }).edge(s, 5 * (large ? 0.55 : 1));
    // String, once round each way, and a bow.
    for (const pts of [[-53, -39, 0, -36, 53, -39], [0, -79, 3, -40, 0, 0]]) o.line(pts, 6.4, [1, 1]).line(pts, 3, [1, 1], BUTTER);
    for (const f of [-1, 1]) o.p.line([0, -80, f * 18, -96, f * 25, -84, 0, -80], 6, { color: INK, ends: [1, 1] }).line([0, -80, f * 18, -96, f * 25, -84, 0, -80], 2.8, { color: BUTTER, ends: [1, 1] });
    // The label.
    const tag = [26, -34, 26, -34, 36, -44, 58, -36, 58, -36, 52, -14, 52, -14, 24, -22, 24, -22];
    o.block(tag, PAPER, { w: 3, shade: 0 }).line([33, -30, 49, -25], 2.6, [1, 1], TOMATO).line([32, -24, 44, -20], 2, [1, 1]);
  }, scale));
}

// ------------------------------------------------------------------------------------------------------------- outside

/** The street as those see it who sit inside: every single thing is far too large. In daylight, with a line of deep sea. */
function outside(at: PicAtlas<string>): void {
  const put = (name: string, box: Box, draw: (o: Hand) => void, scale = 1, haze = 0.1): void =>
    at.add(name, box, (p) => {
      const o = new Hand(p, DAY_INK, 7, 1);
      draw(o);
      p.flecks(box[0], box[1], box[2] - box[0], box[3] - box[1], 0.4);
      if (haze) o.haze(box[0], box[1], box[2] - box[0], box[3] - box[1], DAY, haze);
    }, scale);
  const fur = mix(PLUM, TURQUOISE, 0.12);
  // The street cat has a look at what is on today. Eyes at (±86, 0) are drawn live, with a radius of 62.
  put('out_cat', [-268, -238, 268, 214], (o) => {
    const head = [-196, -26, -196, -26, -214, -224, -214, -224, -84, -138, 0, -146, 84, -138, 214, -224, 214, -224, 196, -26, 196, -26, 178, 96, 86, 158, 0, 168, -86, 158, -178, 96];
    o.block(head, fur, { shade: 0.5 });
    for (const s of [-1, 1]) {
      o.flat([s * 182, -112, s * 190, -184, s * 118, -132], PINK).p.tone([s * 182, -112, s * 190, -184, s * 118, -132], toned(PINK), () => 0.35, { slip: 0 });
      for (let i = 0; i < 3; i++) o.line([s * (40 + i * 20), -128 + i * 2, s * (34 + i * 16), -92 + i * 4], 9, [1, 0.3], mix(fur, PINK, 0.35));
    }
    o.flat([0, -60, 24, 20, 84, 44, 78, 118, 0, 156, -78, 118, -84, 44, -24, 20], PAPER);
    o.p.tone([0, -60, 24, 20, 84, 44, 78, 118, 0, 156, -78, 118, -84, 44, -24, 20], toned(PAPER), (_x, y) => 0.5 * Math.max(0, (y - 70) / 80), { slip: 0 });
    o.block([-27, 28, 27, 28, 8, 56, -8, 56], PINK, { w: 6, shade: 0.4 }).line([0, 56, 0, 82, -44, 96], 7, [1, 0.5]).line([0, 82, 44, 96], 7, [1, 0.5]);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) o.line([s * 86, 58 + i * 20, s * 168, 40 + i * 32, s * 252, 48 + i * 46], 5, [1, 0.3], i === 1 ? DAY_INK : PAPER);
  });
  // Two paws on the lower edge of the window: it means to stay.
  put('out_paw', [-86, -76, 86, 66], (o) => {
    o.block([-64, 60, -76, -10, -46, -58, 0, -66, 46, -58, 76, -10, 64, 60], PAPER, { shade: 0.5 });
    for (const x of [-24, 22]) o.line([x, -58, x * 1.1, -8], 7, [1, 0.4]);
  });
  // A child with an ice cream, the nose flat on the glass. Eyes at (±78, -44), radius 50.
  put('out_child', [-250, -250, 250, 250], (o) => {
    const skin = mix(mix(PAPER, TOMATO, 0.2), SUNFLOWER, 0.24);
    o.block([-200, 260, -190, 130, 190, 130, 200, 260], TOMATO, { shade: 0.3 });
    o.block([0, -190, 150, -160, 196, -20, 170, 120, 0, 178, -170, 120, -196, -20, -150, -160], skin, { shade: 0.45 });
    o.block([-206, -60, -214, -150, -120, -236, 0, -246, 120, -236, 214, -150, 206, -60, 150, -130, 60, -120, 0, -146, -70, -118, -150, -130], mix(mix(INK, TOMATO, 0.5), SUNFLOWER, 0.16), { shade: 0.5 });
    // Pressed: a pale round spot where the nose is.
    o.block(ell(0, 34, 62, 52, 0, 12), mix(skin, PAPER, 0.3), { shade: 0.2 }).flat(ell(0, 30, 36, 28, 0, 10), mix(skin, PAPER, 0.75));
    for (const x of [-24, 24]) o.flat(ell(x, 56, 8, 11), DAY_INK);
    o.block([-66, 108, 0, 100, 66, 108, 40, 146, -40, 146], WINE, { w: 6, shade: 0 }).flat([-30, 134, 0, 122, 30, 134, 20, 144, -20, 144], CORAL).flat(quad(-22, 105, 20, 14), PAPER).flat(quad(4, 105, 18, 14), PAPER);
    for (const x of [-146, 146]) o.p.tone(ell(x, 64, 34, 28), TOMATO, () => 0.3, { slip: 0 });
    o.block(poly(150, 250, 176, 130, 240, 140, 206, 256), BUTTER, { shade: 0.4 }).block([140, 134, 150, 70, 200, 44, 246, 78, 248, 140, 196, 152], PINK, { shade: 0.4 }).line([164, 84, 184, 66], 8, [0.4, 0.3], PAPER);
  });
  // Somebody's grandmother is looking for somebody. Eyes at (±84, -30), radius 46, behind glasses.
  put('out_granny', [-260, -240, 260, 250], (o) => {
    const skin = mix(mix(PAPER, PINK, 0.42), SUNFLOWER, 0.1);
    const scarf = [0, -232, 170, -190, 236, -20, 214, 150, 90, 226, 0, 244, -90, 226, -214, 150, -236, -20, -170, -190];
    o.block(scarf, SUNFLOWER, { shade: 0.45 }).within(scarf, () => { for (let i = 0; i < 26; i++) { const [x, y] = [-220 + (i * 83) % 440, -210 + Math.floor((i * 83) / 440) * 92 + (i % 2) * 30]; for (let k = 0; k < 5; k++) o.flat(ell(x + Math.cos(k * 1.257) * 11, y + Math.sin(k * 1.257) * 11, 8, 8, 0, 7), TOMATO); o.flat(ell(x, y, 6, 6, 0, 7), PAPER); } }).edge(scarf);
    o.block([0, -160, 130, -130, 166, -10, 134, 122, 0, 168, -134, 122, -166, -10, -130, -130], skin, { shade: 0.5 });
    for (const s of [-1, 1]) o.p.line(ell(s * 84, -30, 63, 60, 0, 16), 15, { closed: true, press: 0, color: DAY_INK }).line(ell(s * 84, -30, 63, 60, 0, 16), 7, { closed: true, press: 0, color: TURQUOISE });
    o.line([-24, -42, 0, -52, 24, -42], 12, [1, 1]);
    o.block([-20, 0, 20, 0, 44, 60, 30, 84, 0, 88, -30, 84, -44, 60], skin, { shade: 0.6 }).block(ell(62, 100, 8), WINE, { w: 2, shade: 0 });
    o.line([-52, 122, -20, 112, 20, 112, 52, 122], 9, [0.4, 0.4]);
    for (const s of [-1, 1]) o.line([s * 126, 50, s * 112, 78, s * 118, 104], 5, [0.4, 0.4]).line([s * 40, -122, s * 88, -132, s * 128, -112], 12, [0.6, 0.4], mix(PAPER, INK, 0.3));
  });
  // A gull has noticed the simit tower. Eye at (30, -40), radius 34.
  put('out_gull', [-270, -190, 250, 250], (o) => {
    o.block([-120, 250, -150, 60, -120, -80, -20, -156, 90, -130, 130, -40, 110, 60, 160, 250], PAPER, { shade: 0.5 });
    o.block([-108, -70, -190, -50, -262, 10, -250, 54, -224, 60, -160, 24, -112, 10], SUNFLOWER, { shade: 0.45 }).line([-244, 16, -170, -14, -112, -26], 6, [0.6, 1]).flat(ell(-222, 44, 12, 9, 0.4), TOMATO);
    o.line([20, 150, 60, 120, 110, 116], 6, [0.4, 0.4], mix(TURQUOISE, PAPER, 0.4)).line([0, 200, 60, 164, 130, 160], 6, [0.4, 0.4], mix(TURQUOISE, PAPER, 0.4));
  });
  // The street itself, on its way past.
  put('out_lamp', [-90, -330, 90, 330], (o) => {
    o.line([0, 330, 0, -190], 40, [1, 1]).line([0, 330, 0, -190], 26, [1, 1], MINT).line([-6, 330, -6, -190], 6, [1, 1], PAPER);
    o.block([-50, -190, 50, -190, 30, -160, -30, -160], TEAL, { shade: 0.4 }).block(ell(0, -250, 66, 66, 0, 14), BUTTER, { shade: 0.45 }).line([-36, -270, -26, -292, -4, -300], 10, [0.4, 0.4], PAPER);
  }, 0.8, 0.16);
  put('out_house', [-330, -300, 330, 330], (o) => {
    o.box(-300, -240, 600, 600, PAPER, { shade: 0.35 }).tiles(-326, -236, 652, 60, 30, mix(TOMATO, SUNFLOWER, 0.2));
    for (const x of [-190, 60]) o.window(x, -110, 130, 190, { glass: mix(TURQUOISE, PAPER, 0.7), frame: PAPER, shutters: TURQUOISE, curtain: PINK });
  }, 0.6, 0.24);
  put('out_pine', [-300, -280, 300, 330], (o) => {
    o.block([-26, 330, -12, 60, -40, -60, 0, -70, 40, -60, 20, 60, 30, 330], mix(LEATHER, SUNFLOWER, 0.2), { shade: 0.5 });
    for (const [x, y, rx, ry, s] of [[-110, -90, 170, 92, 3], [126, -80, 160, 84, 6], [10, -170, 220, 104, 9]] as const) o.block(lumps(x, y, rx, ry, 11, s, 0.1), mix(TURQUOISE, INK, 0.24), { shade: 0.6 });
  }, 0.6, 0.2);
  put('out_cloud', [-190, -80, 190, 70], (o) => {
    const c = lumps(0, 0, 176, 60, 9, 5, 0.14);
    o.flat(c, PAPER).p.tone(c, DAY_RAY, (_x, y) => 0.7 * Math.max(0, (y + 10) / 60), { slip: 0 });
  }, 0.7, 0);
}
