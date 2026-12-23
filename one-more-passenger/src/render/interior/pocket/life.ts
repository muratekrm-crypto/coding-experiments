import type { Rng } from '../../../engine/rng.ts';
import type { InkBatch } from '../../ink.ts';
import { wrap } from '../../street/backdrop.ts';
import { dice } from '../bean.ts';
import { clamp01, glow, Household, s3 } from '../household.ts';
import type { Plane } from '../plane.ts';
import { tumble } from '../react.ts';
import type { Here } from '../types.ts';
import { BUTTER, DUSK, GOLD, INK, mix, PAPER, PINK, PLUM, POCKET_INK, ROSE, SUNFLOWER, TOMATO, TURQUOISE } from './colors.ts';
import { DUNE, RAIL } from './far.ts';
import { HOLE, PocketLining, SPACING, ZIP } from './lining.ts';

/** Who looks through the buttonholes: an eye by its skin and its iris, or a finger that feels for change. */
const PEEKERS = [
  { skin: mix(mix(SUNFLOWER, PINK, 0.42), PAPER, 0.24), iris: TURQUOISE, lid: ROSE },
  null,
  { skin: mix(mix(TOMATO, INK, 0.52), SUNFLOWER, 0.3), iris: mix(SUNFLOWER, TOMATO, 0.4), lid: mix(TURQUOISE, PAPER, 0.2) },
] as const;

const DUNES = [
  { y: 560, high: 70, depth: 0.22, wave: 0.0034, off: 0.9 }, { y: 634, high: 58, depth: 0.25, wave: 0.0041, off: 3.1 },
  { y: 716, high: 42, depth: 0.28, wave: 0.0046, off: 5.0 }, { y: 806, high: 26, depth: 0.32, wave: 0.0052, off: 1.6 },
] as const;
const hill = (k: (typeof DUNES)[number], x: number): number => k.high * (0.6 * Math.sin(x * k.wave + k.off) + 0.4 * Math.sin(x * k.wave * 0.41 + k.off * 2.7));

const TOWN = 2400;
const CITY: readonly (readonly [string, number, number])[] = [
  ['tower1', 40, 0.92], ['seats', 330, 0.9], ['tower0', 640, 1], ['bundle', 860, 1.1], ['tower1', 1180, 1.04], ['tower0', 1430, 0.84], ['seats', 1720, 1], ['bundle', 1990, 0.9], ['tower0', 2170, 0.94],
];
/** Matches burn along the ribbon, at these places after every stop, and before the houses. */
const TORCHES = [-430, 880, 1560, 2250, 2960, 3700] as const;
const STEP = 24;

/** Everything that lives in the pocket. */
export class PocketLife extends Household {
  constructor(
    rng: Rng,
    private readonly wall: Plane<string>,
  ) {
    super(rng);
  }

  private get zip(): number {
    const { body, outerLungs } = this.a;
    return ZIP + 14 - 42 * outerLungs - 40 * body.rise.value + 74 * body.press + 8 * body.creak;
  }
  /** How wide the holes are: they breathe, and narrow when it gets tight. */
  private get open(): number {
    const { body, outerLungs } = this.a;
    return Math.max(0.2, 0.86 + 0.16 * outerLungs + 0.12 * body.rise.value - 0.3 * body.press);
  }
  private *holes(h: Here): Generator<{ k: number; x: number }> {
    const pan = h.run * 0.2;
    const from = Math.floor((h.seen.x + pan - HOLE.x - 420) / SPACING);
    const to = Math.ceil((h.seen.x + h.seen.width + pan - HOLE.x + 420) / SPACING);
    for (let k = from; k <= to; k++) yield { k, x: HOLE.x + k * SPACING - pan };
  }

  // ------------------------------------------------------------------------------------------------------- the big ones

  outside(b: InkBatch, h: Here): void {
    const { pics, time, body } = h;
    const away = 1 - this.peek.value;
    const shut = this.blink < 0 ? 1 - Math.abs(this.blink + 0.075) / 0.085 : 0;
    const scared = body.since < 1.6;
    for (const { k, x } of this.holes(h)) {
      const { y, w } = HOLE;
      const all = [x - w - 30, y - 210, x + w + 30, y - 210, x + w + 30, y + 210, x - w - 30, y + 210];
      // Behind them lies the world one came from: pink, and lit.
      b.area(all, mix(PINK, PAPER, 0.24));
      const off = wrap(-h.outerRun * 0.4, 130);
      for (let i = -3; i <= 3; i++) for (let j = -1; j <= 1; j++) b.disc(x + i * 130 + off - (j & 1 ? 65 : 0), y + j * 84, 13, TOMATO, 4, 0.2, 0.4);
      const who = PEEKERS[wrap(k, PEEKERS.length)];
      if (!who) {
        // It bores itself in, feels about, and does not find what it wants.
        const feel = Math.sin(time * 1.9) * Math.sin(time * 0.53);
        b.pic(pics.finger!, { x: x + 90 * Math.sin(time * 0.8) + 26 * feel, y: y - 20 - away * 420 + 24 * Math.sin(time * 2.6), rot: 0.22 * feel + 0.16 * Math.sin(time * 0.8), sx: 1.2 });
        continue;
      }
      const cy = y + 6 + away * 500;
      const face: number[] = [x + w + 30, cy + 216, x - w - 30, cy + 216];
      for (let i = 0; i <= 14; i++) face.push(x - Math.cos((i / 14) * Math.PI) * (w + 30), cy - 130 - Math.sin((i / 14) * Math.PI) * 190);
      b.area(face, who.skin, (_x, yy) => 0.5 * Math.max(0, (yy - cy) / 216));
      // One only sees the brow when they leave.
      b.ribbon([x - 200, cy - 176, x - 110, cy - 214, x + 20, cy - 224, x + 130, cy - 206, x + 210, cy - 168], [8, 19, 23, 18, 6], INK);
      const dx = h.watch.x - x;
      const dy = h.watch.y - cy;
      const d = Math.hypot(dx, dy) || 1;
      const ex = x + (dx / d) * 84 * clamp01(d / 500) + 6 * Math.sin(time * 0.7 + k);
      const ey = cy + (dy / d) * 26;
      const [rx, ry] = [252, 134];
      const oval: number[] = [];
      for (let i = 0; i < 30; i++) oval.push(x + Math.cos((i / 30) * 6.2832) * rx, cy + Math.sin((i / 30) * 6.2832) * ry);
      b.area(oval, PAPER, (_x, yy) => 0.45 * Math.max(0, (cy - 20 - yy) / 110));
      const r = 92;
      b.disc(ex, ey, r, who.iris, 9, 0.1, 0.35);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * 6.2832 + 0.1;
        b.ribbon([ex + Math.cos(a) * r * 0.56, ey + Math.sin(a) * r * 0.56, ex + Math.cos(a) * r * 0.8, ey + Math.sin(a) * r * 0.8], 2.6, mix(who.iris, PAPER, 0.5));
      }
      const pupil = scared ? 24 : 42 + 4 * Math.sin(time * 0.9 + k);
      b.disc(ex, ey, pupil, INK);
      b.disc(ex - 30, ey - 32, 17, PAPER);
      b.disc(ex + 30, ey + 28, 8, PAPER);
      // Lids. They close from above, as lids do.
      const top = Math.max(scared ? 0 : 0.17, clamp01(shut));
      const low = 0.07 + 0.2 * clamp01(shut);
      const lid = (sign: number, k01: number): void => {
        const edge: number[] = [];
        let last = -1;
        for (let i = 0; i <= 20; i++) {
          const u = -1 + (i / 20) * 2;
          const arch = Math.sqrt(Math.max(0, 1 - u * u)) * ry;
          const yy = cy + sign * (arch - 2 * arch * k01);
          edge.push(x + u * rx, yy);
          const q = b.corner(x + u * (rx + (sign < 0 ? 22 : 40)), cy + (sign < 0 ? -20 - Math.sqrt(Math.max(0, 1 - u * u)) * ry * 1.22 : 216), 0, 0, 0, 0, 4, sign < 0 ? who.lid : who.skin, 1, 0, sign < 0 ? 0.05 : 0.5, 0);
          b.corner(x + u * rx, yy, 0, 0, 0, 0, 4, sign < 0 ? who.lid : who.skin, 1, 0, sign < 0 ? 0.5 : 0.12, 0);
          if (last >= 0) {
            b.tri(last, last + 1, q);
            b.tri(q, last + 1, q + 1);
          }
          last = q;
        }
        b.ribbon(edge, sign < 0 ? 9 : 5, POCKET_INK);
        if (sign < 0) for (let i = 2; i <= 18; i += 2) {
          const [px, py] = [edge[i * 2]!, edge[i * 2 + 1]!];
          const u = i / 10 - 1;
          const long = 40 - 10 * Math.abs(u);
          b.ribbon([px, py, px + u * 14, py - long * 0.6 * (1 - 1.6 * clamp01(shut)), px + u * 34, py - long * (1 - 2 * clamp01(shut))], [6, 5, 2], POCKET_INK);
        }
      };
      lid(1, low);
      lid(-1, top);
    }
  }

  lining(h: Here): void {
    const { body, outerLungs, time } = h;
    const strain = body.press;
    (this.wall as unknown as PocketLining).update(h.seen, {
      pan: h.run * 0.2, zip: this.zip, full: clamp01(outerLungs * 0.8 + strain * 0.4 + body.rise.value * 0.3), press: s3(clamp01(strain + 0.35 * body.creak)),
      glow: clamp01(0.16 + 0.12 * outerLungs + 0.75 * strain * strain * (0.85 + 0.15 * Math.sin(time * 17)) + body.flash), flash: body.flash, heat: clamp01((strain - 0.4) / 0.6), time,
      open: this.open, swing: body.swing.value + 0.12 * Math.sin(time * 0.5),
    });
  }

  // ------------------------------------------------------------------------------------------------- the town in the fluff

  far(b: InkBatch, h: Here): void {
    const { pics, seen, time, body, lungs } = h;
    const right = seen.x + seen.width;
    const swing = body.swing.value;
    for (const { k, x } of this.holes(h)) {
      // Light falls in on one side, dust in it.
      const put = (px: number, py: number, alpha: number): number => b.corner(px, py, 0, 0, 0, 0, 4, mix(PINK, PAPER, 0.4), alpha, 0, 0, 0);
      const k0 = 0.22 + 0.2 * body.flash;
      const q = put(x - 90, HOLE.y + 150, 0);
      put(x + 150, HOLE.y + 150, 0);
      put(x - 40, HOLE.y + 250, k0);
      put(x + 250, HOLE.y + 250, k0);
      put(x + 40, 880, 0);
      put(x + 560, 880, 0);
      for (const i of [0, 2]) {
        b.tri(q + i, q + i + 1, q + i + 2);
        b.tri(q + i + 1, q + i + 3, q + i + 2);
      }
      // Moon.
      const mx = x + SPACING / 2 + (k & 1 ? -78 : 0);
      const my = this.zip + 214 + (k & 1 ? 40 : 0);
      glow(b, mx, my, 250, 250, SUNFLOWER, 0.3 + 0.05 * Math.sin(time * 0.8 + k));
      if (k & 1) b.pic(pics.slider!, { x: x + SPACING / 2 + 78, y: this.zip, rot: 0, sx: 1 });
      if (k & 1) b.pic(pics.pull!, { x: x + SPACING / 2 + 78, y: this.zip + 34, rot: 0.05 * Math.sin(time * 1.1 + k) - swing * 1.1, sx: 1 });
      b.pic(pics.moon!, { x: mx, y: my, rot: 0.05 * Math.sin(time * 0.7 + k) - swing * 0.9, sx: k & 1 ? 0.8 : 1 });
    }
    // Threads with sequins hang down from the zip like stars.
    const pan = h.run * 0.2;
    const step = 62;
    for (let i = Math.floor((seen.x + pan) / step) - 1; i * step - pan < right + step; i++) {
      const n = wrap(i, 60);
      if (dice(n, 1) < 0.3) continue;
      const long = 30 + 190 * dice(n, 2) ** 2;
      const x = i * step - pan + 40 * (dice(n, 3) - 0.5);
      // None of them hangs before an eye.
      if (Math.abs(wrap(x + pan - HOLE.x + SPACING / 2, SPACING) - SPACING / 2) < HOLE.w - 10) continue;
      const y0 = this.zip + 58;
      const sx = x - swing * long * 0.9 + 3 * Math.sin(time * 1.1 + n);
      b.ribbon([x, y0, (x + sx) / 2 + 2, y0 + long * 0.5, sx, y0 + long], 1.7, mix(GOLD, DUSK, 0.2));
      const twinkle = 0.7 + 0.3 * Math.sin(time * 2 + n * 1.7);
      b.disc(sx, y0 + long + 6, 9, [SUNFLOWER, TURQUOISE, PINK][n % 3]!, 3, 0.6 * (1 - twinkle));
    }
    DUNES.forEach((row, j) => {
      const off = h.run * row.depth;
      for (let c = Math.floor((seen.x + off) / DUNE); c * DUNE - off < right; c++) {
        const pic = pics[`dune${j % 3}`]!;
        b.bent(pic, 13, 1, (px, py, out) => {
          const wx = c * DUNE + px;
          const x = wx - off;
          const hop = tumble(body.since, x - body.burstX * 0.4 - 500, Math.round(wx / 74) + j * 9, 0.3, 0).y;
          out.x = x + 0.5 * body.slide.value * (0.4 + j * 0.15) - swing * 9;
          out.y = row.y - hill(row, wx) + py * (1.05 + 0.04 * (lungs - 0.5)) - 3.5 * Math.sin(time * 0.7 + wx * 0.005 + j) - 8 * (lungs - 0.5) + hop - 22 * body.press - 20 * body.rise.value;
        });
      }
    });
    b.area([seen.x - 9, 870, right + 9, 870, right + 9, 960, seen.x - 9, 960], mix(DUSK, PLUM, 0.5));
    const a = b.corner(seen.x - 9, 560, 0, 0, 0, 0, 4, DUSK, 0, 0, 0, 0);
    b.corner(right + 9, 560, 0, 0, 0, 0, 4, DUSK, 0, 0, 0, 0);
    b.corner(seen.x - 9, 930, 0, 0, 0, 0, 4, DUSK, 0.6, 0, 0, 0);
    b.corner(right + 9, 930, 0, 0, 0, 0, 4, DUSK, 0.6, 0, 0, 0);
    b.tri(a, a + 1, a + 2);
    b.tri(a + 1, a + 3, a + 2);
  }

  town(b: InkBatch, h: Here): void {
    const { pics, seen, time, body, lungs } = h;
    const right = seen.x + seen.width;
    const off = h.run * 0.38;
    CITY.forEach(([pic, at, s], i) => {
      const reach = 260;
      let x = seen.x - reach + wrap(at - off - seen.x + reach, TOWN);
      for (; x - reach < right; x += TOWN) {
        const t = tumble(body.since, x - body.burstX, i * 3.1, 0.3, 0);
        b.pic(pics[pic]!, { x: x + body.slide.value * 0.4, y: 936 + t.y, rot: t.rot * 0.5 - body.swing.value * 0.03 + 0.02 * body.press * Math.sin(i * 2.3), sx: s, sy: s * (1 + 0.012 * (lungs - 0.5) - 0.04 * body.press + t.flat) });
      }
    });
    for (let i = Math.floor((seen.x + off) / RAIL); i * RAIL - off < right + RAIL; i++) {
      const x = i * RAIL - off;
      for (const dx of [-150, 40]) b.pic(pics.strap!, { x: x + dx, y: 740, rot: 0.05 * Math.sin(time * 1.2 + i * 1.7 + dx) - body.swing.value * 1.2, sx: 0.9 });
      b.pic(pics.rack!, { x, y: 655 });
    }
  }

  // ------------------------------------------------------------------------------------------------------------ the houses

  row(b: InkBatch, h: Here): void {
    // Every house throws its lamp light on the hem.
    for (const { stop, x: ox } of h.near) for (const i of stop.row) {
      if (i.back || i.pic === 'lint' || i.pic === 'crumb') continue;
      const x = i.x + ox;
      if (Math.abs(x - h.seen.x - h.seen.width / 2) < h.seen.width / 2 + 200) glow(b, x, 900, 210, 70, SUNFLOWER, 0.2);
    }
  }

  /** The road measures how far one has come. */
  override ground(b: InkBatch, h: Here): void {
    const { pics, seen, run, speed, time, body } = h;
    const k = clamp01(1 - (speed - 0.2) * 3);
    if (k > 0) {
      const every = STEP * 10;
      for (let i = Math.floor((seen.x + run) / every); i * every - run < seen.x + seen.width + every; i++) {
        const text = String(wrap(i, 100));
        for (let c = 0; c < text.length; c++) b.pic(pics[`n${text[c]}`]!, { x: i * every - run + (c - (text.length - 1) / 2) * 34, y: 1126, sx: 0.96 }, k);
      }
    }
    for (const { x: ox } of h.near) TORCHES.forEach((at, i) => {
      const x = at + ox;
      if (x < seen.x - 260 || x > seen.x + seen.width + 260) return;
      const t = tumble(body.since, x - body.burstX, at, 0.8, 0);
      const rot = t.rot * 0.6 - body.swing.value * 0.06;
      b.pic(pics.torch!, { x, y: 936 + t.y, rot });
      const [fx, fy] = [x + Math.sin(rot) * 236, 936 + t.y - Math.cos(rot) * 236];
      flame(b, fx, fy, 1, time * 1.0 + i * 2.1, -body.swing.value - speed * 0.7);
    });
  }

  passing(b: InkBatch, h: Here): void {
    const { pics, body, speed } = h;
    const s = h.fromScreen(1, 0).x - h.fromScreen(0, 0).x;
    if (speed > 0.02 && !h.clear) {
      const off = h.run * 1.5;
      for (const [at, k] of [[300, 1], [1100, 0.7], [1900, 1.2], [2700, 0.85]] as const) {
        const x = h.seen.x - 200 * s + wrap(at - off - h.seen.x, 3600);
        if (x < h.seen.x + h.seen.width + 200 * s) b.pic(pics.tasselNear!, { x, y: h.seen.y - 60 * s, rot: 0.5 * speed, sx: s * k });
      }
    }
    // It is tighter in here: a little of the lining is always in the picture.
    const p = 0.16 + 0.84 * s3(clamp01((body.press - 0.2) / 0.8)) + 0.12 * body.creak * body.press - 0.1 * body.rise.value;
    const push = p * (1 + 0.05 * Math.sin(h.time * 2.3)) + 0.03 * h.outerLungs;
    const { x, y, width, height } = h.seen;
    const pad = (px: number, py: number, rot: number, k: number, flip = 1, turn = 1): void => b.pic(pics.pad!, { x: px, y: py, rot, sx: k * s * flip, sy: k * s * turn });
    const tall = height / s / 1080;
    pad(x + (-280 + 190 * push) * s, y + (-10 + 80 * push) * s, 0.62, 1.02 * tall);
    pad(x + width - (-280 + 170 * push) * s, y + (-10 + 70 * push) * s, -0.62, 1.02 * tall, -1);
    if (push < 0.2) return;
    pad(x + (-290 + 74 * push) * s, y + height * 0.56, 0, 1.05 * tall);
    pad(x + width - (-290 + 96 * push) * s, y + height * 0.5, 0, 1.05 * tall, -1);
    pad(x + width * 0.36, y + (-320 + 110 * push) * s, Math.PI / 2, 1.1 * tall);
    pad(x + width * 0.68, y + (-326 + 104 * push) * s, Math.PI / 2, 1.1 * tall, 1, -1);
  }
}

/** A flame: three tongues in each other, and the light round it. */
function flame(b: InkBatch, x: number, y: number, s: number, t: number, wind: number): void {
  glow(b, x, y - 20, 330 * s, 300 * s, SUNFLOWER, 0.34 + 0.05 * Math.sin(t * 9) + 0.03 * Math.sin(t * 23));
  const tongue = (h: number, w: number, color: number, line: number): void => {
    const p: number[] = [];
    const r: number[] = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      const lick = Math.sin(t * 11 - u * 4) * 7 * u * u + wind * 60 * u * u;
      p.push(x + lick * s, y + (8 - h * u) * s);
      r.push(Math.max(0.6, w * s * Math.sin(Math.min(1, u * 1.05 + 0.2) ** 0.8 * Math.PI) ** 0.8));
    }
    b.ribbon(p, r.map((v) => v + line), POCKET_INK);
    b.ribbon(p, r, color);
  };
  tongue(74 + 6 * Math.sin(t * 7), 21, mix(SUNFLOWER, TOMATO, 0.62), 5);
  tongue(52 + 5 * Math.sin(t * 8 + 1), 14, SUNFLOWER, 0);
  tongue(30, 8, BUTTER, 0);
}
