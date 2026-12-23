import { type PicAtlas, toned } from '../../ink.ts';
import { ell, Hand, lumps, poly, quad, rrect } from '../../street/kit.ts';
import { bean, dice } from '../bean.ts';
import { paintParcels } from '../plush/far.ts';
import { BRASS, BUTTER, CRUST, DEEP, DUSK, FAR_INK, GOLD, ICE, INK, LILAC, MINT, mix, PAPER, PINK, PLUM, ROSE, SEA, SUNFLOWER, TOMATO, TURQUOISE, WOOD } from './colors.ts';

/** The hills of fluff join themselves after this. */
export const DUNE = 960;
export const RAIL = 480;

type Box = readonly [number, number, number, number];

/** A round coin, seen from the front. */
export function coin(o: Hand, x: number, y: number, r: number, metal: number, no: string): void {
  o.block(ell(x, y, r, r, 0, 20), metal, { shade: 0.5 });
  o.p.line(ell(x, y, r * 0.8, r * 0.8, 0, 20), o.w * 0.6, { closed: true, press: 0, color: mix(metal, INK, 0.45) });
  for (let i = 0; i < 28; i++) o.flat(ell(x + Math.cos(i * 0.2244) * r * 0.9, y + Math.sin(i * 0.2244) * r * 0.9, r * 0.024), mix(metal, INK, 0.45));
  o.text(no, x, y + r * 0.34, r * 1.0, r * 1.2, mix(metal, PAPER, 0.7), { shadow: r * 0.05, ink: mix(metal, INK, 0.6) });
}
/** A button with four holes; people live behind them. */
export function knob(o: Hand, x: number, y: number, r: number, color: number, lit: number, thread = PAPER): void {
  o.block(ell(x, y, r, r, 0, 20), color, { shade: 0.5 });
  o.p.line(ell(x, y, r * 0.76, r * 0.76, 0, 20), o.w * 0.8, { closed: true, press: 0, color: o.ink });
  o.p.line(ell(x - r * 0.03, y - r * 0.03, r * 0.88, r * 0.88, 0, 20), r * 0.05, { closed: true, color: mix(color, PAPER, 0.5), press: 0.9 });
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const h = ell(x + sx * r * 0.27, y + sy * r * 0.27, r * 0.16, r * 0.16, 0, 12);
    o.flat(h, lit).p.line(h, o.w * 0.8, { closed: true, color: o.ink });
  }
  if (thread) for (const s of [-1, 1]) o.line([x - r * 0.2, y + s * r * 0.27, x + r * 0.2, y + s * r * 0.27], r * 0.09, [1, 1]).line([x - r * 0.2, y + s * r * 0.27, x + r * 0.2, y + s * r * 0.27], r * 0.045, [1, 1], thread);
}

/** What is far away in a pocket, and who looks into it. */
export function paintFar(at: PicAtlas<string>): void {
  const put = (name: string, box: Box, draw: (o: Hand) => void, o: { haze?: number; w?: number; scale?: number } = {}): void =>
    at.add(name, box, (p) => {
      const h = new Hand(p, FAR_INK, o.w ?? 4.4, 0.7);
      draw(h);
      p.flecks(box[0], box[1], box[2] - box[0], box[3] - box[1], 0.4);
      if (o.haze) h.haze(box[0], box[1], box[2] - box[0], box[3] - box[1], DUSK, o.haze);
    }, o.scale ?? 1);

  // A town at night on hills of fluff: everything that was ever lost in here has a light on.
  for (let k = 0; k < 3; k++) at.add(`dune${k}`, [0, -112, DUNE, 76], [0, 1].map((half) => (p) => {
    const o = new Hand(p, FAR_INK, 3.4, 0.5);
    const lit = [BUTTER, SUNFLOWER, mix(SUNFLOWER, TOMATO, 0.3)] as const;
    const n = 13;
    if (!half) {
      // Fluff: a long soft back with hairs on it.
      const back: number[] = [-20, 90];
      for (let i = -1; i <= 24; i++) back.push((i * DUNE) / 23, -14 - 16 * dice((i + 23) % 23, k + 3));
      back.push(DUNE + 20, 90);
      const c = [mix(DUSK, LILAC, 0.7), mix(DUSK, SEA, 0.8), mix(DUSK, mix(LILAC, TURQUOISE, 0.4), 0.8)][k]!;
      o.flat(back, c).p.tone(back, mix(c, INK, 0.5), (_x, y) => 0.7 * Math.max(0, (y + 10) / 80), { slip: 0 });
      for (let i = 0; i < 46; i++) {
        const x = (i + 0.5) * (DUNE / 46);
        const h = 14 + 22 * dice(i, k + 8);
        const l = (dice(i, k + 9) - 0.5) * 30;
        o.line([x, 0, x + l * 0.3, -10 - h * 0.7, x + l, -14 - h], 3, [1, 0.3], mix(c, PAPER, 0.3)).line([x + 9, 30, x + 9 + l * 0.3, 20 - h * 0.4, x + 9 + l, 14 - h * 0.5], 2.6, [0.5, 0.3], mix(c, PAPER, 0.2));
      }
    }
    for (let i = half ? 7 : 0; i < (half ? n : 7); i++) {
      const x = ((i + 0.5 + 0.4 * (dice(i, k + 20) - 0.5)) * DUNE) / n;
      const y = 6 - 22 * dice(i, k + 30);
      const kind = Math.floor(dice(i, k + 40) * 6);
      const c = [SEA, PLUM, LILAC, DEEP, MINT, mix(ROSE, INK, 0.3)][Math.floor(dice(i, k + 50) * 6)]!;
      const glass = lit[Math.floor(dice(i, k + 60) * 3)]!;
      const s = 0.8 + 0.4 * dice(i, k + 70);
      const w = 26 * s;
      if (kind <= 1) knob(o, x, y - 34 * s, 32 * s, c, glass, 0);
      else if (kind === 2) {
        o.box(x - w, y - 52 * s, w * 2, 62 * s, c, { shade: 0.4 }).box(x - w - 4, y - 62 * s, w * 2 + 8, 12 * s, mix(c, PAPER, 0.4), { shade: 0 });
        for (const dx of [-0.5, 0.45]) o.block(quad(x + dx * w - 6, y - 38 * s, 13, 17), glass, { w: 2.6, shade: 0 });
      } else if (kind === 3) {
        // A thimble.
        o.block([x - w, y + 8, x - w, y + 8, x - w * 0.8, y - 58 * s, x, y - 72 * s, x + w * 0.8, y - 58 * s, x + w, y + 8, x + w, y + 8], BRASS, { shade: 0.5 });
        for (let j = 0; j < 9; j++) o.flat(ell(x - w * 0.5 + (j % 3) * w * 0.5, y - 48 * s + Math.floor(j / 3) * 10, 2), FAR_INK);
        o.block(ell(x, y - 6, 8, 11), glass, { w: 2.6, shade: 0 });
      } else if (kind === 4) {
        // A stack of coins with a flag.
        for (let j = 0; j < 5; j++) o.box(x - w + (j % 2) * 4, y - j * 13 * s, w * 2, 13 * s, j % 2 ? BRASS : GOLD, { shade: 0.4, w: 3 });
        o.line([x, y - 56 * s, x, y - 90 * s], 3, [1, 1]).flat(poly(x, y - 90 * s, x + 20, y - 82 * s, x, y - 74 * s), TOMATO);
      } else {
        // Somebody with a lamp on the head who goes looking for the way out.
        bean(o, x, y - 20, 17 * s, i + k * 31, { look: [0.4, 0.3], air: (q) => mix(q, DUSK, 0.3) });
        o.flat(ell(x + 6, y - 20 - 20 * s, 7, 7, 0, 8), SUNFLOWER).p.line(ell(x + 6, y - 20 - 20 * s, 7, 7, 0, 8), 2.6, { closed: true, color: FAR_INK });
      }
    }
    if (half) o.haze(0, -112, DUNE, 190, DUSK, 0.24);
  }));

  // -------------------------------------------------------------------------------------------------------- on the lining
  // The moons are buttons that nobody has sewn on again. They hang by one thread.
  put('moon', [-92, -160, 92, 92], (o) => {
    o.line([0, -160, 4, -60, 0, 0], 6, [1, 1]).line([0, -160, 4, -60, 0, 0], 2.6, [1, 1], GOLD);
    knob(o, 0, 0, 80, BUTTER, DEEP, SUNFLOWER);
  }, { scale: 1 });
  // What opens the sky. Nobody down here is strong enough.
  put('slider', [-66, -66, 66, 66], (o) => {
    o.block([-50, -50, -50, -50, 0, -60, 50, -50, 50, -50, 44, 10, 26, 54, 0, 60, -26, 54, -44, 10], BRASS, { w: 6, shade: 0.5 });
    o.block([-24, -40, 24, -40, 18, 20, -18, 20], GOLD, { w: 5, shade: 0.4 }).line([-34, -36, -34, 4], 6, [0.5, 0.5], PAPER);
  });
  put('pull', [-52, -16, 52, 236], (o) => {
    o.p.line(ell(0, 14, 20, 24), 17, { closed: true, press: 0, color: FAR_INK }).line(ell(0, 14, 20, 24), 8, { closed: true, press: 0, color: BRASS });
    const tag = [-30, 44, -20, 34, 20, 34, 30, 44, 40, 186, 26, 220, 0, 228, -26, 220, -40, 186];
    o.block(tag, GOLD, { w: 6, shade: 0.5 }).block(ell(0, 60, 9), FAR_INK, { w: 2, shade: 0 });
    o.board(-26, 96, 52, 92, TOMATO, { w: 4, shade: 0.2, r: 6 }).text('34', 0, 158, 42, 44, PAPER, { shadow: 2, ink: FAR_INK });
  });
  // Sequins on the rail.
  put('strap', [-20, -140, 20, 34], (o) => {
    o.line([0, -140, 0, -8], 4, [1, 1], GOLD).block(ell(0, 10, 15, 18), SUNFLOWER, { w: 3.6, shade: 0.4 }).flat(ell(-4, 4, 4, 6), PAPER);
  });

  // ------------------------------------------------------------------------------------------------------ the next street
  put('tower0', [-90, -470, 90, 6], (o) => {
    // Small change, stacked by someone tidy.
    for (let i = 0; i < 17; i++) o.box(-68 + 7 * Math.sin(i * 2.3), -26 - i * 24, 136, 24, i % 3 ? BRASS : GOLD, { shade: 0.5 });
    for (const [x, y] of [[-30, -160], [20, -250], [-16, -346], [26, -90]] as const) o.block(quad(x, y, 22, 30), BUTTER, { w: 3.4, shade: 0 });
    coin(o, 0, -442, 26, mix(PAPER, TURQUOISE, 0.4), '1');
  }, { haze: 0.34 });
  put('tower1', [-120, -520, 120, 6], (o) => {
    // A key. Its door has been painted over years ago.
    o.block([-22, 0, -22, 0, -20, -300, 20, -300, 22, 0, 22, 0], MINT, { shade: 0.5 });
    for (const y of [-60, -108, -146]) o.box(20, y, 44, 26, MINT, { shade: 0.3 });
    o.block(ell(0, -396, 104, 104, 0, 18), MINT, { shade: 0.5 }).hole(ell(0, -396, 52, 52, 0, 14)).p.line(ell(0, -396, 52, 52, 0, 14), 4.4, { closed: true, color: FAR_INK });
    for (const y of [-40, -90, -140, -190, -240]) o.block(quad(-9, y, 18, 24), BUTTER, { w: 3.2, shade: 0 });
  }, { haze: 0.36 });
  put('seats', [-190, -300, 190, 6], (o) => {
    // A comb as a block of flats.
    o.block(rrect(-176, -290, 352, 86, 22), PLUM, { shade: 0.4 });
    for (let i = 0; i < 12; i++) o.block([-168 + i * 28.6, -210, -168 + i * 28.6, -210, -164 + i * 28.6, 0, -152 + i * 28.6, 0, -148 + i * 28.6, -210, -148 + i * 28.6, -210], PLUM, { w: 3.4, shade: 0.3 });
    for (let i = 0; i < 8; i++) o.block(quad(-150 + i * 39, -264, 20, 28), i % 3 ? BUTTER : SUNFLOWER, { w: 3, shade: 0 });
  }, { haze: 0.3 });
  put('bundle', [-110, -210, 110, 6], (o) => {
    // Chewing gum in silver paper: the opera house.
    const s = [-96, 0, -96, 0, -104, -80, -58, -150, -14, -196, 34, -166, 84, -120, 100, -50, 90, 0, 90, 0];
    o.block(s, ICE, { shade: 0.6 });
    for (const l of [[-60, -146, -30, -80, -70, -20], [-10, -190, 10, -100, -10, -10], [80, -116, 40, -70, 60, -10]]) o.line(l, 3, [1, 0.4]);
    for (const x of [-50, 4, 56]) o.block(ell(x, -26, 13, 20), SUNFLOWER, { w: 3.4, shade: 0 });
  }, { haze: 0.3 });
  // The rail of the pile: a ruler, on pins.
  put('rack', [-RAIL / 2 - 3, -26, RAIL / 2 + 3, 330], (o) => {
    for (const x of [-150, 90]) o.line([x, 0, x, 330], 11, [1, 1]).line([x, 0, x, 330], 5, [1, 1], ICE).block(ell(x, 22, 13), x < 0 ? ROSE : MINT, { w: 3.6, shade: 0.4 });
    const e = RAIL / 2 + 6;
    o.flat(quad(-e, -16, e * 2, 30), WOOD).p.tone(quad(-e, -16, e * 2, 30), toned(WOOD), (_x, y) => 0.5 * Math.max(0, (y + 2) / 16), { slip: 0 });
    o.line([-e, -16, e, -16], 4.6, [1, 1]).line([-e, 14, e, 14], 4.6, [1, 1]);
    for (let i = 0; i < 48; i++) o.line([-235 + i * 10, -15, -235 + i * 10, i % 5 ? -8 : -2], 2.2, [1, 1]);
    for (let i = 0; i < 9; i++) o.text(String(i + 1), -190 + i * 50, 10, 13, 20, FAR_INK, { font: 'Tabela Text' });
  }, { haze: 0.1 });
  // The cart of this world: a matchbox tray on four shirt buttons.
  put('cart', [-250, -36, 250, 12], (o) => {
    o.box(-240, -30, 480, 26, mix(WOOD, TURQUOISE, 0.24), { shade: 0.4 }).line([-236, -23, 236, -23], 3, [1, 1], PAPER);
    for (let i = 0; i < 9; i++) o.flat(poly(-210 + i * 52, -8, -198 + i * 52, -18, -186 + i * 52, -8), TOMATO);
  });
  put('wheel', [-26, -26, 26, 26], (o) => {
    knob(o, 0, 0, 22, MINT, FAR_INK, 0);
  });
  paintParcels(at, 1);

  // -------------------------------------------------------------------------------------------- who looks for small change
  // The tip of a finger. It has been told that there are keys in here.
  put('finger', [-150, -330, 150, 190], (o) => {
    const skin = mix(mix(SUNFLOWER, PINK, 0.42), PAPER, 0.24);
    const f = [-118, -340, -118, -340, -112, -60, -96, 90, -44, 168, 0, 180, 44, 168, 96, 90, 112, -60, 118, -340, 118, -340];
    o.block(f, skin, { shade: 0.6 });
    const nail = [-62, 30, -56, -10, -30, -28, 0, -32, 30, -28, 56, -10, 62, 30, 58, 104, 32, 150, 0, 160, -32, 150, -58, 104];
    o.block(nail, TURQUOISE, { shade: 0.35 }).line([-40, 20, -34, 96], 13, [0.4, 0.4], PAPER);
    o.line([-70, -110, 0, -96, 70, -112], 6, [0.4, 0.4]).line([-60, -138, 0, -126, 62, -140], 6, [0.4, 0.4]);
  }, { w: 8, scale: 0.9 });
}
