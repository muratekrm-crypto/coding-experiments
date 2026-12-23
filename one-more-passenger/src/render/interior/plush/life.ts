import type { Rng } from '../../../engine/rng.ts';
import type { InkBatch } from '../../ink.ts';
import { wrap } from '../../street/backdrop.ts';
import type { Plane } from '../plane.ts';
import { dice } from '../bean.ts';
import { tumble } from '../react.ts';
import { clamp01, glow, Household, s3 } from '../household.ts';
import type { Here } from '../types.ts';
import { BUTTER, CORAL, CREASE, DAY, DAY_RAY, HAZE, INK, mix, PAPER, PINK, PLUSH_INK, SUNFLOWER, TOMATO, TURQUOISE } from './colors.ts';
import { CROWD, RACK } from './far.ts';
import { COVE, nearer, PANE, PlushLining, SPACING } from './lining.ts';


/** Who looks in, window by window. */
const PEEKERS = ['cat', 'gull', 'child', 'granny', 'cat'] as const;
/** Eyes of each: half their distance, height, radius, colour of the lid. */
const EYES = {
  cat: { dx: 86, y: -4, r: 60, lid: mix(INK, TURQUOISE, 0.2), slant: 0.12 },
  child: { dx: 78, y: -44, r: 50, lid: mix(mix(PAPER, TOMATO, 0.2), SUNFLOWER, 0.24), slant: -0.1 },
  granny: { dx: 84, y: -30, r: 42, lid: mix(mix(PAPER, PINK, 0.42), SUNFLOWER, 0.1), slant: 0.05 },
  gull: { dx: 0, y: -40, r: 32, lid: PAPER, slant: 0 },
} as const;

/** Hills of people: height of the feet, how high they go, how far away. Far to near. */
const HILLS = [
  { y: 560, high: 92, depth: 0.22, wave: 0.0031, off: 0.4 }, { y: 612, high: 78, depth: 0.24, wave: 0.0036, off: 2.1 }, { y: 668, high: 62, depth: 0.26, wave: 0.0042, off: 4.4 },
  { y: 726, high: 46, depth: 0.285, wave: 0.0047, off: 1.2 }, { y: 788, high: 32, depth: 0.31, wave: 0.0052, off: 3.3 }, { y: 852, high: 20, depth: 0.335, wave: 0.006, off: 5.2 },
] as const;
const hill = (k: (typeof HILLS)[number], x: number): number => k.high * (0.55 * Math.sin(x * k.wave + k.off) + 0.45 * Math.sin(x * k.wave * 0.43 + k.off * 2.3));

const TOWN = 2520;
const CITY: readonly (readonly [string, number, number])[] = [
  ['tower0', 60, 0.98], ['seats', 420, 0.92], ['tower1', 800, 1], ['bundle', 1050, 1.1], ['tower0', 1330, 0.86], ['seats', 1700, 1], ['tower1', 2050, 0.9], ['bundle', 2300, 0.9],
];
/** Long straps that hang down before the houses. */
const STRAPS = [-880, 690, 1560, 2180] as const;

/** Everything that lives inside the bus. */
export class PlushLife extends Household {
  constructor(
    rng: Rng,
    private readonly wall: Plane<string>,
  ) {
    super(rng);
  }

  /** The lining rises with a breath and a sigh, and comes down on us when the bus is squeezed. */
  private get cove(): number {
    const { body, outerLungs } = this.a;
    return COVE + 22 - 58 * outerLungs - 46 * body.rise.value + 78 * body.press + 10 * body.creak;
  }
  private *panes(h: Here): Generator<{ k: number; x: number }> {
    const pan = h.run * 0.2;
    const from = Math.floor((h.seen.x + pan - PANE.x - 560) / SPACING);
    const to = Math.ceil((h.seen.x + h.seen.width + pan - PANE.x + 560) / SPACING);
    for (let k = from; k <= to; k++) yield { k, x: PANE.x + k * SPACING - pan };
  }

  // ------------------------------------------------------------------------------------------------ the street, from inside

  outside(b: InkBatch, h: Here): void {
    const { pics, seen, time, body } = h;
    const quad = (x: number, y: number, w: number, hh: number): number[] => [x, y, x + w, y, x + w, y + hh, x, y + hh];
    const top = PANE.y - PANE.h - 40;
    const tall = PANE.h * 2 + 80;
    b.area(quad(seen.x - 10, top, seen.width + 20, tall), DAY);
    const run = h.outerRun * 0.9;
    for (const { x } of this.panes(h)) {
      // A sun behind every window, as everywhere in this game.
      const [cx, cy] = [x + 60, PANE.y + 130];
      for (let i = 0; i < 9; i++) {
        const a = Math.PI + (i / 9) * Math.PI + 0.07 + 0.02 * Math.sin(time * 0.3);
        b.area([cx, cy, cx + Math.cos(a) * 470, cy + Math.sin(a) * 470, cx + Math.cos(a + 0.17) * 470, cy + Math.sin(a + 0.17) * 470], DAY_RAY);
      }
    }
    // Things that go by. They are as large as they look to a crumb.
    const go = (pic: string, at: number, y: number, period: number, speed: number, s: number): void => {
      const reach = pics[pic]!.box[2] * s + 60;
      let x = seen.x - reach + wrap(at - run * speed - seen.x + reach, period);
      for (; x - reach < seen.x + seen.width; x += period) b.pic(pics[pic]!, { x, y, sx: s });
    };
    for (let i = 0; i < 3; i++) go('out_cloud', 200 + i * 760 + time * (6 + i * 2), PANE.y - 110 + i * 34, 2300, 0.12, 1 + i * 0.16);
    go('out_house', 900, PANE.y + 130, 2700, 0.55, 0.9);
    go('out_pine', 2050, PANE.y + 90, 2700, 0.7, 0.9);
    go('out_lamp', 1440, PANE.y + 40, 2700, 1.15, 1);
    b.area(quad(seen.x - 10, PANE.y + 168, seen.width + 20, 80), mix(DAY, PAPER, 0.6));
    const away = 1 - this.peek.value;
    for (const { k, x } of this.panes(h)) {
      const who = PEEKERS[wrap(k, PEEKERS.length)]!;
      // The cat of the last window has climbed on the roof.
      const over = wrap(k, 5) === 4;
      const breath = 5 * Math.sin(time * 1.3 + k * 2);
      const px = x + (over ? 40 : -10) - away * 260;
      const py = PANE.y + (over ? -74 - away * 330 : 26 + away * 420) + breath * (over ? -1 : 1) + 14 * body.creak;
      const rot = (over ? Math.PI : 0) + 0.03 * Math.sin(time * 0.7 + k) + body.swing.value * 0.03;
      b.pic(pics[`out_${who}`]!, { x: px, y: py, rot, sx: 0.98 });
      const e = EYES[who];
      const c = Math.cos(rot);
      const s = Math.sin(rot);
      const shut = this.blink < 0 ? 1 - Math.abs(this.blink + 0.07) / 0.08 : 0;
      const scared = body.since < 1.6;
      for (const side of who === 'gull' ? [1] : [-1, 1]) {
        const lx = who === 'gull' ? 30 : side * e.dx;
        const [ex, ey] = [px + lx * c - e.y * s, py + lx * s + e.y * c];
        const dx = h.watch.x - ex;
        const dy = h.watch.y - ey;
        const d = Math.hypot(dx, dy) || 1;
        // In the frame of the head, which may hang upside down.
        const [ux, uy] = [(dx * c + dy * s) / d, (-dx * s + dy * c) / d];
        b.eye(ex, ey, e.r, e.r * 1.02, {
          top: Math.max(clamp01(shut) * 1, scared ? -0.4 : 0.16), low: clamp01(shut) * 0.6, lookX: ux * 0.44, lookY: uy * 0.42, pupil: scared ? 0.26 : who === 'cat' ? 0.5 + 0.06 * Math.sin(time * 0.9) : 0.4,
          slant: e.slant, line: 8, color: e.lid, rot, flip: side < 0,
        });
      }
      if (who === 'cat' && !over) for (const side of [-1, 1]) b.pic(pics.out_paw!, { x: px + side * 178, y: PANE.y + 172 + away * 260 + 3 * Math.max(0, Math.sin(time * 2.2 + side)), rot: side * 0.06, sx: 0.86 });
    }
  }

  lining(h: Here): void {
    const { body, outerLungs, time } = h;
    const strain = body.press;
    (this.wall as unknown as PlushLining).update(h.seen, {
      pan: h.run * 0.2, cove: this.cove, full: clamp01(outerLungs * 0.95 + strain * 0.4 + body.rise.value * 0.3), press: s3(clamp01(strain + 0.35 * body.creak)),
      glow: clamp01(0.1 + 0.1 * outerLungs + 0.75 * strain * strain * (0.85 + 0.15 * Math.sin(time * 17)) + body.flash), flash: body.flash, heat: clamp01((strain - 0.4) / 0.6), time,
    });
  }

  // --------------------------------------------------------------------------------------------- on the wall, and before it

  far(b: InkBatch, h: Here): void {
    const { pics, seen, time, body, lungs } = h;
    const { cove } = this;
    const swing = body.swing.value;
    const right = seen.x + seen.width;
    for (const { k, x } of this.panes(h)) {
      // The lamp hangs in the roof half way to the next window: the nearer the roof, the larger.
      const ly = cove - 44;
      const w = nearer(ly, cove);
      const lx = 960 + (x + SPACING / 2 - 960) * w;
      b.pic(pics.lamp!, { x: lx, y: ly, sx: w });
      // Light falls in, and what is in the air shows it.
      const beam = 0.13 + 0.05 * Math.sin(time * 0.4 + k) + 0.2 * body.flash;
      const put = (px: number, py: number, alpha: number): number => b.corner(px, py, 0, 0, 0, 0, 4, BUTTER, alpha, 0, 0, 0);
      const q = put(x - 250, PANE.y + PANE.h - 24, beam * 1.6);
      put(x + 250, PANE.y + PANE.h - 24, beam * 1.6);
      put(x + 30, 880, 0);
      put(x + 640, 880, 0);
      b.tri(q, q + 1, q + 2);
      b.tri(q + 1, q + 3, q + 2);
      // Two streaks on the glass.
      for (const [dx, wide] of [[-190, 44], [-120, 18]] as const) b.area([x + dx, PANE.y + 172, x + dx + 130, PANE.y - 178, x + dx + 130 + wide, PANE.y - 178, x + dx + wide, PANE.y + 172], PAPER, undefined, 0.2);
      for (const side of [-1, 1]) {
        const pic = pics.curtain!;
        const blow = 0.16 * (h.outerLungs - 0.5) + 0.05 * Math.sin(time * 1.1 + k + side) + 0.5 * swing + 0.16 * body.rise.value;
        b.bent(pic, 3, 6, (px, py, out) => {
          const t = clamp01(py / 460);
          out.x = x - side * 356 + side * px * 1.02 + blow * t * t * 170 + 4 * Math.sin(time * 1.6 + t * 4 + k) * t;
          out.y = PANE.y - PANE.h - 34 + py * 1.02 - Math.abs(blow) * t * 26;
        });
      }
      // Moons.
      if (wrap(k, 2) === 0) b.pic(pics.charm!, { x: x + SPACING / 2 + 96, y: cove + 44, rot: 0.06 * Math.sin(time * 0.9 + k) - swing * 1.1, sx: 0.82 });
    }
    // A garland of beads under the frieze: the one that runs round the roof outside.
    const step = 30;
    const loop = 6;
    const pan = h.run * 0.2;
    for (let i = Math.floor((seen.x + pan) / step) - 1; i * step - pan < right + step; i++) {
      const t = (wrap(i, loop) + 0.5) / loop;
      const hang = 4 * t * (1 - t);
      const y = cove + 58 + hang * (30 + 5 * Math.sin(time * 1.2 + Math.floor(i / loop)));
      b.disc(i * step - pan - swing * hang * 60, y, 10.5, [PINK, SUNFLOWER, PAPER][wrap(i, 3)]!, 3.4, 0.2, 0.4);
    }

    // Hills of people. They breathe, and when it bangs, a wave runs through them.
    HILLS.forEach((row, j) => {
      const off = h.run * row.depth;
      const from = Math.floor((seen.x + off) / CROWD);
      for (let c = from; c * CROWD - off < right; c++) {
        const pic = pics[`crowd${wrap(c + j, 3)}`]!;
        b.bent(pic, 15, 1, (px, py, out) => {
          const wx = c * CROWD + px;
          const x = wx - off;
          const air = 5.5 * Math.sin(time * 0.9 + wx * 0.006 + j) + 8 * (lungs - 0.5);
          const hop = tumble(body.since, x - body.burstX * 0.4 - 500, Math.round(wx / 64) + j * 9, 0.34, 0).y;
          out.x = x + 0.5 * body.slide.value * (0.4 + j * 0.1) - swing * 12;
          out.y = row.y - hill(row, wx) + py * (1 + 0.03 * (lungs - 0.5)) - air + hop - 26 * body.press - 22 * body.rise.value - 14 * (h.outerLungs - 0.5);
        });
      }
    });
    b.area([seen.x - 9, 900, right + 9, 900, right + 9, 960, seen.x - 9, 960], mix(HAZE, CREASE, 0.4));
    // Warm air between them and the houses.
    const a = b.corner(seen.x - 9, 600, 0, 0, 0, 0, 4, HAZE, 0, 0, 0, 0);
    b.corner(right + 9, 600, 0, 0, 0, 0, 4, HAZE, 0, 0, 0, 0);
    b.corner(seen.x - 9, 930, 0, 0, 0, 0, 4, HAZE, 0.5, 0, 0, 0);
    b.corner(right + 9, 930, 0, 0, 0, 0, 4, HAZE, 0.5, 0, 0, 0);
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
        b.pic(pics[pic]!, { x: x + body.slide.value * 0.4, y: 936 + t.y, rot: t.rot * 0.5 - body.swing.value * 0.03 + 0.02 * body.press * Math.sin(i * 2.3), sx: s, sy: s * (1 + 0.02 * (lungs - 0.5) - 0.05 * body.press + t.flat) });
      }
    });
    for (let i = Math.floor((seen.x + off) / RACK); i * RACK - off < right + RACK; i++) {
      const x = i * RACK - off;
      for (const dx of [-150, 30]) b.pic(pics.strap!, { x: x + dx, y: 726, rot: 0.05 * Math.sin(time * 1.2 + i * 1.7 + dx) - body.swing.value * 1.2, sx: 1.05 });
      b.pic(pics.rack!, { x, y: 655 });
    }
  }

  // ------------------------------------------------------------------------------------------------------------ the houses

  row(b: InkBatch, h: Here): void {
    const { seen, body, time } = h;
    // Straps for giants, from the roof down to where one could nearly reach them.
    for (const { x: ox, place } of h.near) STRAPS.forEach((at, i) => {
      const x = at + ox;
      if (x < seen.x - 200 || x > seen.x + seen.width + 200) return;
      const y0 = seen.y - 30;
      const long = 360 + 50 * dice(place, i) - 40 * body.press;
      const a = -body.swing.value * 0.75 + 0.03 * Math.sin(time * 0.9 + i * 2 + place);
      const [ex, ey] = [x - Math.sin(a) * -long * 0.9, long - Math.abs(a) * 60];
      const line: number[] = [];
      for (let k = 0; k <= 6; k++) {
        const t = k / 6;
        line.push(x + (ex - x) * t * t, y0 + (ey - y0) * t);
      }
      b.ribbon(line, 11, PLUSH_INK);
      b.ribbon(line, 6, CORAL);
      glow(b, ex, ey + 104, 150, 150, SUNFLOWER, 0.42 + 0.04 * Math.sin(time * 3.1 + i));
      b.pic(h.pics.bigstrap!, { x: ex, y: ey, rot: -a * 1.6, sx: 0.92 });
    });
  }

  override over(b: InkBatch, h: Here): void {
    // Whoever has been aboard for weeks.
    for (const { stop, x: ox } of h.near) for (const f of stop.lodgers ?? []) {
      if (f.mood !== 'asleep') continue;
      const d = this.draws.get(f);
      const x = f.x + ox;
      if (!d || x < h.seen.x - 120 || x > h.seen.x + h.seen.width + 120) continue;
      const { pose } = d;
      const sway = 0.03 * Math.sin(h.time * 1.4) - h.body.swing.value * 0.7;
      b.bent(h.pics.beard!, 2, 5, (px, py, o) => {
        const t = clamp01(py / 180);
        o.x = pose.x + px * 0.94 + sway * t * t * 150;
        o.y = pose.y + f.size * 0.6 + py * 0.94;
      });
    }
  }
  /** Close to the eye: tassels that whip past on the way, and the padding, when it has no other place to go. */
  passing(b: InkBatch, h: Here): void {
    const { pics, body, speed } = h;
    const s = h.fromScreen(1, 0).x - h.fromScreen(0, 0).x;
    if (speed > 0.02 && !h.clear) {
      const off = h.run * 1.5;
      for (const [at, k] of [[300, 1], [1500, 0.8], [2500, 1.2]] as const) {
        const x = h.seen.x - 200 * s + wrap(at - off - h.seen.x, 3600);
        if (x < h.seen.x + h.seen.width + 200 * s) b.pic(pics.tasselNear!, { x, y: h.seen.y - 60 * s, rot: 0.5 * speed, sx: s * k });
      }
    }
    const p = s3(clamp01((body.press - 0.28) / 0.72)) + 0.12 * body.creak * body.press;
    if (p <= 0.001) return;
    const push = p * (1 + 0.05 * Math.sin(h.time * 2.3));
    const { x, y, width, height } = h.seen;
    const pad = (px: number, py: number, rot: number, k: number, flip = 1, turn = 1): void => b.pic(pics.pad!, { x: px, y: py, rot, sx: k * s * flip, sy: k * s * turn });
    const tall = height / s / 1080;
    // Upper corners first: there nobody has anything to do.
    pad(x + (-250 + 170 * push) * s, y + (20 + 60 * push) * s, 0.5, 1.02 * tall);
    pad(x + width - (-250 + 150 * push) * s, y + (20 + 50 * push) * s, -0.5, 1.02 * tall, -1);
    pad(x + (-262 + 62 * push) * s, y + height * 0.56, 0, 1.05 * tall);
    pad(x + width - (-262 + 72 * push) * s, y + height * 0.5, 0, 1.05 * tall, -1);
    pad(x + width * 0.36, y + (-300 + 92 * push) * s, Math.PI / 2, 1.1 * tall);
    pad(x + width * 0.68, y + (-306 + 86 * push) * s, Math.PI / 2, 1.1 * tall, 1, -1);
  }
}

