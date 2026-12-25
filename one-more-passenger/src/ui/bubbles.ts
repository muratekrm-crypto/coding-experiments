import { Spring } from '../engine/spring.ts';
import { INK, PAPER, SUNFLOWER } from '../render/palette.ts';
import { clamp01, hash, type Desk, type Rect } from './kit.ts';
import { widthOf, wrap } from './prints.ts';

export interface SayOpts {
  /** Seconds. Default: long enough to read it. */
  hold?: number;
  /** Shouted: large letters in a jagged bubble. */
  loud?: boolean;
  /** Who speaks: a new line of the same one takes the place of the old. */
  who?: string;
  /** Half the width of the speaker's head: the bubble leaves the face alone. */
  head?: number;
  /** The better side: -1 = to the left of the mouth, 1 = to the right. For those who stand next to somebody. */
  lean?: number;
}

interface Bubble {
  text: string;
  lines: string[];
  loud: boolean;
  who: string;
  /** The mouth, and the middle of the bubble. */
  mx: number;
  my: number;
  x: number;
  y: number;
  w: number;
  h: number;
  s: number;
  age: number;
  hold: number;
  size: Spring;
  n: number;
  face: Rect | null;
}

const MOST = 3;
const LEAVE = 0.14;

/** What people say. Few at once and short; they look for a free place and keep off the door, the number and the cord. */
export class Bubbles {
  scale = 1;
  /** Never here. Filled by the Hud every frame. */
  readonly clear: Rect[] = [];
  /** The window. */
  visible: Rect = { x: 0, y: 0, width: 1920, height: 1080 };
  private readonly list: Bubble[] = [];
  private n = 0;

  /** `x, y`: the mouth that speaks. */
  say(text: string, x: number, y: number, o: SayOpts = {}): void {
    if (!text) return;
    const who = o.who ?? '';
    for (const b of this.list) if (who && b.who === who) b.age = Math.max(b.age, b.hold);
    const going = this.list.filter((b) => b.age < b.hold);
    if (going.length >= MOST) going[0]!.age = going[0]!.hold;
    const loud = o.loud ?? false;
    const size = loud ? 38 : 28;
    const lines = wrap(text, loud ? 300 : 290, size, loud ? 'Tabela Display' : undefined);
    const w = Math.max(...lines.map((l) => widthOf(l, size, loud ? 'Tabela Display' : undefined))) + (loud ? 96 : 52);
    const h = lines.length * size * 1.2 + (loud ? 64 : 34);
    const b: Bubble = { text, lines, loud, who, mx: x, my: y, x, y, w, h, s: this.scale, age: 0, hold: o.hold ?? 1.1 + text.length * 0.045, size: new Spring(0.3, { freq: 4.2, damping: 0.4 }), n: ++this.n, face: o.head ? { x: x - o.head, y: y - o.head * 1.5, width: o.head * 2, height: o.head * 2 } : null };
    b.size.target = 1;
    this.settle(b, o.lean ?? 0);
    this.list.push(b);
  }

  /** Where somebody is speaking now. */
  boxes(): Rect[] {
    return this.list.filter((b) => b.age < b.hold).map((b) => ({ x: b.x - (b.w * b.s) / 2, y: b.y - (b.h * b.s) / 2, width: b.w * b.s, height: b.h * b.s }));
  }

  /** Nobody says anything any more; or only this one does not. */
  hush(who?: string): void {
    for (const b of this.list) if (who === undefined || b.who === who) b.age = Math.max(b.age, b.hold);
  }

  private settle(b: Bubble, lean: number): void {
    const { s } = b;
    const [w, h] = [b.w * s, b.h * s];
    const v = this.visible;
    let least = Infinity;
    for (const up of [1, 1.7, 2.5, 3.4, -1]) for (const side of [0.32, -0.32, 0.62, -0.62, 0, 1, -1]) {
      const x = b.mx + side * w;
      const y = b.my - up * (h / 2 + 34 * s);
      const box = { x: x - w / 2 - 8, y: y - h / 2 - 8, width: w + 16, height: h + 16 };
      let cost = Math.hypot(x - b.mx, y - b.my) * 0.6 + (up < 0 ? 340 : 0) + 10 * hash(b.n + side) + Math.max(0, 0.3 - side * lean) * Math.abs(lean) * 130;
      const out = Math.max(0, v.x + 10 - box.x) + Math.max(0, box.x + box.width - v.x - v.width + 10) + Math.max(0, v.y + 10 - box.y) + Math.max(0, box.y + box.height - v.y - v.height + 10);
      cost += out * 30;
      for (const r of this.clear) cost += overlap(box, r) * 0.5;
      if (b.face) cost += overlap(box, b.face) * 0.35;
      for (const o of this.list) if (o.age < o.hold) cost += overlap(box, { x: o.x - (o.w * o.s) / 2, y: o.y - (o.h * o.s) / 2, width: o.w * o.s, height: o.h * o.s }) * 0.3;
      if (cost < least) {
        least = cost;
        b.x = x;
        b.y = y;
      }
    }
  }

  update(dt: number): void {
    for (const b of this.list) {
      b.age += dt;
      b.size.step(dt);
    }
    let j = 0;
    for (const b of this.list) if (b.age < b.hold + LEAVE) this.list[j++] = b;
    this.list.length = j;
  }

  draw(desk: Desk): void {
    for (const b of this.list) {
      const { w, h, loud } = b;
      const tx = (b.mx - b.x) / b.s;
      const ty = (b.my - b.y) / b.s;
      // The tail stops short of the mouth.
      const d = Math.hypot(tx, ty) || 1;
      const [ex, ey] = [tx - (tx / d) * 20, ty - (ty / d) * 20];
      const box = [Math.min(-w / 2 - 14, ex - 10), Math.min(-h / 2 - 14, ey - 10), Math.max(w / 2 + 18, ex + 12), Math.max(h / 2 + 18, ey + 12)] as const;
      const pic = desk.prints.get(`say:${b.n}`, box, (p) => {
        const s: number[] = [];
        const n = loud ? 26 : 22;
        const at = Math.atan2(ey * w, ex * h);
        // A round shape that runs out into the tail on the side of the mouth.
        for (let i = 0; i < n; i++) {
          const a = at + ((i + 0.5) / n) * Math.PI * 2;
          const c = Math.cos(a);
          const q = Math.sin(a);
          const k = loud ? (i % 2 ? 0.84 : 1.02 + 0.06 * hash(i + b.n)) : 1;
          const x = Math.sign(c) * Math.pow(Math.abs(c), 0.62) * (w / 2) * k;
          const y = Math.sign(q) * Math.pow(Math.abs(q), 0.62) * (h / 2) * k;
          s.push(x, y);
          if (loud) s.push(x, y);
        }
        const [ax, ay, bx, by] = [s[s.length - 2]!, s[s.length - 1]!, s[0]!, s[1]!];
        s.push(ax, ay, ax + (ex - ax) * 0.5 + 5, ay + (ey - ay) * 0.45, ex, ey, ex, ey, bx + (ex - bx) * 0.5, by + (ey - by) * 0.45, bx, by);
        p.solid(s, loud ? SUNFLOWER : PAPER, loud ? 7 : 6, { shade: 0.3 });
        const size = loud ? 38 : 28;
        const y0 = (-(b.lines.length - 1) * size * 1.2) / 2 + size * 0.31;
        b.lines.forEach((l, i) => p.text(l, 0, y0 + i * size * 1.2, size, INK, { font: loud ? 'Tabela Display' : 'Tabela Text' }));
      });
      const out = clamp01((b.age - b.hold) / LEAVE);
      const k = b.s * b.size.value * (1 - out * out);
      // It grows out of the mouth.
      desk.words.pic(pic, { x: b.mx + (b.x - b.mx) * (k / b.s), y: b.my + (b.y - b.my) * (k / b.s), rot: 0.012 * Math.sin(desk.time * 3 + b.n) + (loud ? 0.02 * Math.sin(desk.time * 34) * Math.exp(-b.age * 4) : 0), sx: k });
    }
  }
}

function overlap(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? 200 + w * h * 0.05 : 0;
}
