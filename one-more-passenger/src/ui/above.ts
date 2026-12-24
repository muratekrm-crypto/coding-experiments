import { approach, Spring } from '../engine/spring.ts';
import { rrect, type InkBatch, type Painter } from '../render/ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../render/palette.ts';
import { clamp01, drawNumber, inRect, lerp, numberWidth, ramp, type Desk, type Rect } from './kit.ts';
import { short, type AboveView } from './model.ts';
import { tube as paintTube } from './parts/pictures3.ts';
import { widthOf } from './prints.ts';

/** The board: origin in its middle, and its gable points to where it speaks of. */
const W = 352;
const TOP = -82;
const FOOT = 62;
/** The scale along its foot: from here to there, and so high. */
const SCALE = { x0: -34, x1: 158, y: 42 } as const;
const RUBBER = mix(PINK, TOMATO, 0.18);

/** One bus further out, and how it is swinging there. */
class Plate {
  view: AboveView | null = null;
  readonly rect: Rect = { x: 0, y: 0, width: 0, height: 0 };
  /** 0 = up in the flies … 1 = in its place. */
  readonly there = new Spring(0, { freq: 2, damping: 0.55 });
  readonly swing = new Spring(0, { freq: 1.2, damping: 0.14 });
  readonly gulp = new Spring(0, { freq: 3, damping: 0.25 });
  readonly at = { x: 1075, y: 90, scale: 1 };
  strain = 0;
  shown = 0;
  /** Where the nail was before it got room again, and how long ago. */
  was = 0;
  eased = 9;
}

/**
 * For whoever is inside: how the buses around are doing. One little board for each hangs in the middle above the bus, with a gable that
 * points up and out: how many are in there, and a bus whose belly swells and flushes as it gets tight. A click on it is the way out.
 */
export class Above {
  readonly plates = [new Plate(), new Plate()] as const;
  /** Which of them is under the pointer. */
  hot = -1;
  /** 0..1: go up now. */
  call = 0;
  /** The speaking tube below the outermost board. */
  readonly tube = { hot: false, at: { x: 0, y: 0, r: 0 }, hum: 0, hop: new Spring(0, { freq: 4, damping: 0.2 }) };
  private time = 0;

  update(dt: number, list: readonly AboveView[], call: number): void {
    this.time += dt;
    this.call = approach(this.call, call, 0.12, dt);
    this.tube.hum = approach(this.tube.hum, list[0]?.tube ?? 0, 0.15, dt);
    this.tube.hop.step(dt);
    this.plates.forEach((p, i) => {
      const v = list[i] ?? null;
      p.there.target = v ? 1 : 0;
      p.there.step(dt);
      if (v) {
        if (!p.view || p.view.level !== v.level) p.shown = v.count;
        else if (v.count > p.view.count) p.gulp.kick(Math.min(9, 2 + 0.25 * (v.count - p.view.count)));
        else if (v.count < p.view.count * 0.6) p.swing.kick(3);
        p.view = v;
      }
      const now = p.view;
      if (!now) return;
      const before = p.strain;
      p.strain = approach(p.strain, v ? now.strain : 0, 0.1, dt);
      p.eased += dt;
      if (v && before - now.strain > 0.05 && p.eased > 0.8) {
        p.was = before;
        p.eased = 0;
        p.swing.kick(2.4);
        p.gulp.kick(-8);
      }
      p.shown = Math.abs(p.shown - now.count) < 1 ? now.count : approach(p.shown, now.count, 0.05, dt);
      p.swing.step(dt);
      p.gulp.step(dt);
    });
  }

  /** The bus of this level has let go of its breath, or has been shaken. */
  jolt(level: number, k: number): void {
    for (const p of this.plates) if (p.view?.level === level) {
      p.swing.kick(4 * k);
      p.gulp.kick(-10 * k);
    }
  }

  /** Somebody shouts into it. */
  speak(): void {
    this.tube.hop.kick(12);
    this.plates[0].swing.kick(3);
  }

  /** Which bus one would go to from here, or whose driver one would call (`tube.hot`); null = none. */
  hit(x: number, y: number): number | null {
    const { tube, plates } = this;
    const first = plates[0];
    tube.hot = first.view?.tube != null && first.there.target > 0 && first.there.value > 0.5 && Math.hypot(x - tube.at.x, y - tube.at.y) < tube.at.r;
    if (tube.hot) {
      this.hot = -1;
      return 0;
    }
    const i = this.plates.findIndex((p) => p.there.target > 0 && p.there.value > 0.5 && inRect(p.rect, x, y, 4));
    this.hot = i;
    return i < 0 ? null : this.plates[i]!.view!.level;
  }
  /** What they cover. */
  get rects(): Rect[] {
    const { at } = this.tube;
    const all = this.plates.filter((p) => p.there.value > 0.1).map((p) => p.rect);
    if (all.length > 0 && this.plates[0].view?.tube != null) all.push({ x: at.x - at.r, y: at.y - at.r, width: 2.6 * at.r, height: 2 * at.r });
    return all;
  }

  draw(desk: Desk): void {
    this.plates.forEach((p, i) => p.view && p.there.value > 0.01 && this.one(desk, p, p.view, i));
  }

  private one(desk: Desk, plate: Plate, v: AboveView, i: number): void {
    const { back: b, backPrint, front, art } = desk;
    const t = this.time;
    const hot = this.hot === i;
    const { strain } = plate;
    const s = plate.at.scale * (hot ? 1.07 : 1);
    const fear = v.scream ? 1 : ramp(strain, 0.84, 1);
    const nerve = fear * (v.scream ? 5 : 2.4);
    const x = plate.at.x + nerve * Math.sin(t * 57);
    const up = plate.there.value;
    // It bobs when it wants to be looked at.
    const bob = this.call * 7 * Math.abs(Math.sin(t * 5.2));
    const y = plate.at.y - (1 - up) * 260 * s - bob * s + nerve * 0.7 * Math.sin(t * 66);
    const a = 0.05 * plate.swing.value + 0.012 * Math.sin(t * 0.8 + i);
    const [cos, sin] = [Math.cos(a), Math.sin(a)];
    const P = (px: number, py: number): [number, number] => [x + (px * cos - py * sin) * s, y + (px * sin + py * cos) * s];
    for (const px of [-104, 104]) {
      const [x1, y1] = P(px, -40);
      const rod = [x1 + 2 * s, y1 - 300 * s, x1, y1];
      b.ribbon(rod, 6 * s, INK);
      b.ribbon(rod, 2.6 * s, mix(PAPER, TURQUOISE, 0.35));
    }
    if (v.tube !== null) this.pipe(desk, P, a, s, v.tube);
    const lit = v.scream ? Math.sin(t * 17) > 0 : fear > 0.5 && Math.sin(t * 9) > 0.2;
    const board = desk.prints.get(`above:${v.level}:${lit ? 1 : 0}`, [-W / 2 - 12, TOP - 12, W / 2 + 12, FOOT + 12], (p) => paint(p, v.name, lit));
    backPrint.pic(board, { x, y, rot: a, sx: s });
    Object.assign(plate.rect, { x: x - (W / 2 + 26) * s, y: y + TOP * s, width: (W + 32) * s, height: (FOOT - TOP + 6) * s });

    // How tight it is there: a nail runs along the scale.
    const [nx, ny] = P(lerp(SCALE.x0 + 4, SCALE.x1 - 4, clamp01(strain)), SCALE.y);
    // Room again: what it has won shines for a while.
    if (plate.eased < 2.2) {
      const [wx, wy] = P(lerp(SCALE.x0 + 4, SCALE.x1 - 4, clamp01(plate.was)), SCALE.y);
      const k = Math.min(1, (2.2 - plate.eased) * 2) * (0.8 + 0.2 * Math.sin(t * 16));
      front.ribbon([nx, ny, wx, wy], 19 * s * k, INK);
      front.ribbon([nx, ny, wx, wy], 12 * s * k, PAPER);
    }
    front.ribbon([nx, ny - 13 * s, nx, ny + 11 * s], 9 * s, INK);
    front.ribbon([nx, ny - 11 * s, nx, ny + 9 * s], 4 * s, PAPER);

    const text = short(Math.round(plate.shown));
    const size = Math.min(68, (68 * 192) / Math.max(1, numberWidth(art, text, 68)));
    const [tx, ty] = P(-36, 25);
    drawNumber(front, art, 'n', text, tx, ty, size * s, { rot: a });
    this.bus(front, P, s, v, plate, fear);

    // The way there.
    if (this.call > 0.05 || hot) {
      const k = Math.max(this.call, hot ? 0.8 : 0);
      for (let j = 0; j < 2; j++) {
        const [cx, cy] = P(140, TOP + 14 - 17 * j - 5 * Math.sin(t * 7 - j * 0.9));
        const v2 = [cx - 17 * s, cy + 9 * s, cx, cy - 7 * s, cx + 17 * s, cy + 9 * s];
        front.ribbon(v2, 14 * s * k, INK);
        front.ribbon(v2, 7 * s * k, SUNFLOWER);
      }
    }
  }

  /** From below the board comes the tube through which its driver can be called. It hums when it would be time. */
  private pipe(desk: Desk, P: (x: number, y: number) => [number, number], a: number, s: number, use: number): void {
    const { tube, time: t } = this;
    const { hum } = tube;
    const [x, y] = P(-66, FOOT + 78 + 5 * tube.hop.value);
    const k = s * (1.05 + (tube.hot ? 0.12 : 0) + 0.05 * hum * Math.sin(t * 8));
    const rot = a + 0.07 * hum * Math.sin(t * 13);
    desk.backPrint.pic(desk.prints.get('above:tube', [-46, -96, 46, 26], paintTube), { x, y, rot, sx: k });
    Object.assign(tube.at, { x: x - 12 * k, y: y - 10 * k, r: 50 * k });
    // Its key, as long as it is good for something.
    const key = use > 0 ? Math.max(hum, tube.hot ? 1 : 0) : 0;
    if (key < 0.05) return;
    const tin = desk.prints.get('above:key', [-26, -25, 26, 25], (p) => void p.solid(rrect(-19, -18, 38, 36, 8), PAPER, 5, { shade: 0.35, slip: 0.4 }).text('T', 0, 9, 27, INK, { font: 'Tabela Text', slip: 0 }));
    desk.backPrint.pic(tin, { x: x + 52 * k, y: y - 6 * k, rot: 0.06, sx: s * key });
  }

  /** The bus as one would draw it on a napkin: a cab with eyes, and behind it a belly. */
  private bus(b: InkBatch, P: (x: number, y: number) => [number, number], s: number, v: AboveView, plate: Plate, fear: number): void {
    const t = this.time;
    const full = clamp01(v.fill);
    const swell = 1 + 0.035 * Math.sin(t * 2.3) + 0.045 * plate.gulp.value;
    const r = lerp(28, 56, Math.max(0.55 * full, plate.strain)) * swell;
    const lift = v.riding ? 2.4 * Math.abs(Math.sin(t * 13)) : 0;
    const [mx, my] = [-124, 34 - r * 0.8 - lift];
    const color = mix(RUBBER, TOMATO, ramp(plate.strain, 0.45, 1));
    const blob = (grow: number): number[] => {
      const out: number[] = [];
      for (let i = 0; i < 20; i++) {
        const w = (i / 20) * Math.PI * 2;
        const k = r + grow + 1.3 * Math.sin(w * 3 + t * 2.2) + fear * 1.6 * Math.sin(w * 5 + t * 31);
        const [px, py] = P(mx + Math.cos(w) * k * 1.12, Math.min(37 + grow * 0.4 - lift, my + Math.sin(w) * k));
        out.push(px, py);
      }
      return out;
    };
    // Wheels, belly, cab.
    for (const wx of [-150, -76]) {
      const [cx, cy] = P(wx, 40);
      b.disc(cx, cy, 13 * s, INK);
      b.disc(cx, cy, 4.8 * s, PAPER);
    }
    b.area(blob(5), INK);
    b.area(blob(0), color);
    const [gx, gy] = P(mx - r * 0.42, my - r * 0.45);
    b.disc(gx, gy, r * 0.2 * s, mix(PAPER, color, 0.3));
    const cab = (g: number): number[] => [...P(-94 - g, 36 + g - lift), ...P(-94 - g, -14 - g - lift), ...P(-68 + g * 0.6, -14 - g - lift), ...P(-50 + g, 6 - g * 0.5 - lift), ...P(-50 + g, 36 + g - lift)];
    b.area(cab(4.5), INK);
    b.area(cab(0), TOMATO);
    const wide = 1 + 0.35 * fear;
    for (const [ex, k] of [[-77, 1], [-59, 0.92]] as const) {
      const [cx, cy] = P(ex, -2 - lift);
      b.disc(cx, cy, 11.4 * k * wide * s, INK);
      b.disc(cx, cy, 8.2 * k * wide * s, PAPER);
      b.disc(cx + 2 * s, cy + (1 - 2 * fear) * s, 3.4 * s, INK);
    }
    // Sweat.
    if (fear > 0.1) for (let i = 0; i < 3; i++) {
      const u = (t * 1.6 + i / 3) % 1;
      const [dx, dy] = P(-124 + (i - 1) * 50, my - r - 2 - 20 * Math.sin(u * Math.PI));
      b.disc(dx, dy, 5 * (1 - u) * s, INK);
      b.disc(dx, dy, 3 * (1 - u) * s, TURQUOISE);
    }
  }
}

function paint(p: Painter, name: string, lit: boolean): void {
  const [x0, x1] = [-W / 2, W / 2];
  const tin = lit ? TOMATO : TURQUOISE;
  p.solid([x0, -36, x0, -36, -10, TOP, 10, TOP, x1, -38, x1, -38, x1 - 3, FOOT, x1 - 3, FOOT, x0 + 3, FOOT - 2, x0 + 3, FOOT - 2], tin, 7, { shade: 0.4 });
  p.line([x0 + 10, -29, -8, TOP + 11, 8, TOP + 11, x1 - 10, -31, x1 - 12, FOOT - 10, x0 + 12, FOOT - 11], 3.2, { closed: true, press: 0, color: PAPER });
  p.text(name, 0, -41, Math.min(20, (20 * 130) / widthOf(name, 23, 'Tabela Display')), lit ? PAPER : SUNFLOWER, { shadow: 2 });
  // Calm, careful, no.
  const { x0: a, x1: b, y } = SCALE;
  p.line([a, y, b, y], 15, { ends: [1, 1] });
  for (const [from, to, color] of [[0, 0.5, mix(TURQUOISE, PAPER, 0.55)], [0.5, 0.82, SUNFLOWER], [0.82, 1, mix(TOMATO, PINK, lit ? 0.5 : 0.1)]] as const) p.line([lerp(a, b, from) + 1.5, y, lerp(a, b, to) - 1.5, y], 8, { ends: [1, 1], color, press: 0 });
  p.flecks(x0, TOP, W, FOOT - TOP, 0.6);
}
