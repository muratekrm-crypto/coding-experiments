import { Container } from 'pixi.js';
import type { GameApp } from '../engine/app.ts';
import { curve, InkBatch, type Painter, rrect } from '../render/ink.ts';
import { INK, mix, PAPER, SUNFLOWER } from '../render/palette.ts';
import type { Hud } from '../ui/index.ts';
import { clamp01, outBack, type Rect } from '../ui/kit.ts';
import { Prints, widthOf, wrap } from '../ui/prints.ts';
import { SCALE } from './camera.ts';
import type { Spot, Stage } from './stage.ts';

/** The paper of the signs at night: see `CREAM` there. */
export const CARD = mix(PAPER, SUNFLOWER, 0.16);
const DISPLAY = 'Tabela Display';
const COMES = 0.26;
const GOES = 0.16;
/** The longest arrow, in units of `hud.scale`. */
const REACH = 360;
const [PADX, PADY, GAP] = [20, 13, 8];

export interface Row {
  text: string;
  /** Height of the letters, in units of `hud.scale`. */
  size: number;
  color?: number;
  font?: string;
  /** At the right end of the row. */
  right?: string;
  rightColor?: number;
  /** A stroke through it. */
  struck?: boolean;
  /** Instead of words: so many places, and so many of them are full. */
  pips?: readonly [full: number, all: number];
}
export interface Plate {
  rows: readonly Row[];
  /** Its upper left corner, on the screen. It never hangs out of the window. */
  x: number;
  y: number;
  /** At least so wide, in units of `hud.scale`. */
  least?: number;
  rot?: number;
  /** An arrow from its edge to there. */
  to?: Spot;
  bow?: number;
}
interface Hung {
  id: string;
  key: string;
  o: Plate;
  size: Rect;
  t: number;
  goes: boolean;
}

const heightOf = (r: Row): number => (r.pips ? r.size : r.size * 0.86);
/** How large it will be, in units of `hud.scale`. */
export function sizeOf(o: Pick<Plate, 'rows' | 'least'>): { w: number; h: number } {
  const wide = (r: Row): number => (r.pips ? 22 * r.pips[1] : widthOf(r.text, r.size, r.font ?? DISPLAY)) + (r.right ? 26 + widthOf(r.right, r.size, r.font ?? DISPLAY) : 0);
  return { w: Math.ceil(Math.max(o.least ?? 0, 2 * PADX + Math.max(...o.rows.map(wide)))), h: Math.ceil(2 * PADY + o.rows.reduce((h, r) => h + heightOf(r), 0) + GAP * (o.rows.length - 1)) };
}

/** Any stage, in the street or inside a parcel. */
type Seen = Pick<Stage, 'crowd' | 'see' | 'seeStreet' | 'zoom'>;

/** What nobody writes on if there is another place: whoever waits, and the bus down to its wheels. On the screen. */
export function facesOf(stage: Seen): Rect[] {
  const out: Rect[] = [];
  for (const p of stage.crowd.people.values()) {
    if (p.role !== 'queue') continue;
    const at = stage.seeStreet(p.bean.x, p.bean.y);
    const r = p.bean.a * 1.15 * SCALE * stage.zoom;
    out.push({ x: at.x - r, y: at.y - r, width: 2 * r, height: 2 * r });
  }
  const { body } = stage.crowd;
  const a = stage.see(body.rear, -body.h - 260);
  const c = stage.see(420, 0);
  out.push({ x: a.x, y: a.y, width: c.x - a.x, height: c.y - a.y });
  return out;
}

/**
 * Words on paper, as they hang there at night: whatever is written over a busy picture (cranes, windows, a crowd) stands on a card of its own. Under the bubbles, over the
 * signs. `show` as often as you like, `hide` once it is over.
 */
export class Plates {
  readonly view = new Container({ label: 'plates', eventMode: 'none' });
  private readonly prints = new Prints();
  private readonly lines = new InkBatch(null, 'plate arrows');
  private readonly pics = new InkBatch(this.prints.source, 'plates');
  private hung: Hung[] = [];
  private time = 0;

  constructor(private readonly app: GameApp, private readonly hud: Hud) {
    this.lines.boil = 0.3;
    this.pics.boil = 0;
    this.view.addChild(this.lines.view, this.pics.view);
    const words = hud.view.getChildByLabel('hud front');
    hud.view.addChildAt(this.view, words ? hud.view.getChildIndex(words) : hud.view.children.length);
  }

  show(id: string, o: Plate): void {
    const key = JSON.stringify([o.rows, o.least]);
    const v = this.app.visible;
    const s = this.hud.scale;
    let at = this.hung.find((h) => h.id === id && !h.goes);
    if (!at || at.key !== key) {
      // Other words on the same card: it does not go away for that.
      const { w, h } = sizeOf(o);
      const size = { x: 0, y: 0, width: w, height: h };
      if (at) Object.assign(at, { key, size });
      else this.hung.push((at = { id, key, o, size, t: 0, goes: false }));
    }
    at.o = o;
    at.size.x = Math.max(v.x + 10 * s, Math.min(v.x + v.width - at.size.width * s - 10 * s, o.x));
    at.size.y = Math.max(v.y + 10 * s, Math.min(v.y + v.height - at.size.height * s - 10 * s, o.y));
  }
  /**
   * One line of advice beside a crowd: on a card where neither faces nor signs are, as near as possible to what it is about. It looks for that place once, and
   * again only if the window has changed.
   */
  advise(id: string, text: string, stage: Seen, to: Spot, bow = 0.2, size = 36): void {
    const s = this.hud.scale;
    const { width, height } = this.app.visible;
    const key = `${text} ${Math.round(width)} ${Math.round(height)}`;
    const rows = wrap(text, 400, size, DISPLAY).map((t) => ({ text: t, size }));
    let at = this.has(id) ? this.places.get(id) : undefined;
    if (at?.key !== key) {
      const { w, h } = sizeOf({ rows });
      at = { key, ...this.hud.free((w + 24) * s, (h + 24) * s, to, facesOf(stage), true) };
      this.places.set(id, at);
    }
    this.show(id, { rows, x: at.x + 12 * s, y: at.y + 12 * s, to, bow });
  }
  private readonly places = new Map<string, Spot & { key: string }>();
  hide(id: string): void {
    for (const h of this.hung) if (h.id === id && !h.goes) [h.goes, h.t] = [true, GOES * clamp01(h.t / COMES)];
  }
  clear(): void {
    this.hung = [];
    this.view.visible = false;
  }
  has(id: string): boolean {
    return this.hung.some((h) => h.id === id && !h.goes);
  }
  /** What they cover, on the screen: nobody else puts anything there. */
  boxes(): Rect[] {
    const s = this.hud.scale;
    return this.hung.filter((h) => !h.goes).map(({ size: r }) => ({ x: r.x - 6 * s, y: r.y - 6 * s, width: (r.width + 12) * s, height: (r.height + 12) * s }));
  }

  frame(dt: number): void {
    this.time += dt;
    for (const h of this.hung) h.t += h.goes ? -dt : dt;
    this.hung = this.hung.filter((h) => !h.goes || h.t > 0);
    this.view.visible = this.hung.length > 0;
    if (!this.view.visible) return;
    this.prints.sharpen(this.app.scale * this.app.renderer.resolution * this.hud.scale);
    this.prints.draw(() => {
      this.lines.begin();
      this.pics.begin();
      for (const h of this.hung) this.draw(h);
      this.lines.end(this.time);
      this.pics.end(this.time);
    });
  }

  private draw({ key, o, size, t, goes }: Hung): void {
    const s = this.hud.scale;
    const { width: w, height: h } = size;
    const k = goes ? clamp01(t / GOES) : outBack(t / COMES, 1.4);
    const [cx, cy] = [size.x + (w / 2) * s, size.y + (h / 2) * s];
    const pic = this.prints.get(key, [-w / 2 - 8, -h / 2 - 8, w / 2 + 12, h / 2 + 14], (p) => paint(p, o.rows, w, h));
    if (o.to && !goes) this.arrow(o.to, o.bow ?? 0.2, { x: cx, y: cy, width: w * s, height: h * s }, clamp01((t - COMES) / 0.28));
    this.pics.pic(pic, { x: cx, y: cy, rot: o.rot ?? -0.012, sx: s * (0.86 + 0.14 * k), sy: s * Math.max(0.02, k) }, goes ? k : 1);
  }
  /** From the middle of the card, and the card hides its beginning. */
  private arrow(to: Spot, bow: number, { x, y, width, height }: Rect, drawn: number): void {
    if (drawn <= 0) return;
    const s = this.hud.scale;
    const side = Math.abs(to.x - x) > width / 2 + 30 * s;
    const [ax, ay] = side ? [x + Math.sign(to.x - x) * (width / 2 - 14 * s), y] : [x + Math.max(-0.35, Math.min(0.35, (to.x - x) / width)) * width, y + Math.sign(to.y - y) * (height / 2 - 14 * s)];
    // Somewhere far away it only points: no line across half the picture.
    const far = Math.min(1, (REACH * s) / Math.hypot(to.x - ax, to.y - ay));
    const [dx, dy] = [(to.x - ax) * far, (to.y - ay) * far];
    const tipAt = { x: ax + dx, y: ay + dy };
    const line = curve([ax, ay, ax + dx / 2 - dy * bow, ay + dy / 2 + dx * bow, tipAt.x, tipAt.y], false, 12);
    const n = Math.max(2, Math.ceil((line.length / 2) * drawn));
    const cut = line.slice(0, 2 * n);
    const [ex, ey, bx, by] = [cut[2 * n - 2]!, cut[2 * n - 1]!, cut[2 * n - 4]!, cut[2 * n - 3]!];
    const a = Math.atan2(ey - by, ex - bx);
    const tip = [2.55, -2.55].map((q) => [ex + Math.cos(a + q) * 26 * s, ey + Math.sin(a + q) * 26 * s] as const);
    for (const [wide, color] of [[17 * s, INK], [8 * s, CARD]] as const) {
      this.lines.ribbon(cut, wide, color);
      this.lines.ribbon([tip[0]![0], tip[0]![1], ex, ey, tip[1]![0], tip[1]![1]], wide, color);
      for (const p of [...tip, [ex, ey] as const]) this.lines.disc(p[0], p[1], wide / 2, color);
    }
  }

  state(): Record<string, unknown> {
    return Object.fromEntries(this.hung.filter((h) => !h.goes).map((h) => [h.id, { text: h.o.rows.map((r) => [r.text, r.right].filter(Boolean).join(' ')).join(' / '), ...h.size }]));
  }
}

function paint(p: Painter, rows: readonly Row[], w: number, h: number): void {
  p.solid(rrect(-w / 2, -h / 2, w, h, 10), CARD, 5, { shade: 0.22 });
  let y = -h / 2 + PADY;
  for (const r of rows) {
    const high = heightOf(r);
    const base = y + high * 0.88;
    const font = r.font ?? DISPLAY;
    const [x0, x1] = [-w / 2 + PADX, w / 2 - PADX];
    if (r.pips) {
      const [full, all] = r.pips;
      const step = Math.min(34, (x1 - x0 - (r.right ? widthOf(r.right, r.size, font) + 18 : 0)) / all);
      for (let i = 0; i < all; i++) {
        const box = rrect(x0 + i * step, y + high * 0.12, step - 7, high * 0.76, 4);
        if (i < full) p.solid(box, SUNFLOWER, 3.4, { slip: 0.3, shade: 0 }).line([x0 + i * step + (step - 7) / 2, y + high * 0.16, x0 + i * step + (step - 7) / 2, y + high * 0.84], 2.4, { ends: [1, 1] });
        else p.line(box, 2.8, { closed: true, color: mix(CARD, INK, 0.5) });
      }
    } else p.text(r.text, x0, base, r.size, r.color ?? INK, { font, align: 'left', slip: 0 });
    if (r.right) {
      const wide = widthOf(r.right, r.size, font);
      p.text(r.right, x1 - wide, base, r.size, r.rightColor ?? INK, { font, align: 'left', slip: 0 });
      if (r.struck) p.line([x1 - wide - 6, base - r.size * 0.18, x1 + 5, base - r.size * 0.5], 5, { color: r.rightColor ?? INK, ends: [0.8, 0.5] });
    }
    y += high + GAP;
  }
}
