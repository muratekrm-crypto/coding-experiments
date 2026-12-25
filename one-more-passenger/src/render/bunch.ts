import { care } from '../engine/quality.ts';
import type { Body } from './gang.ts';
import type { InkBatch } from './ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TURQUOISE } from './palette.ts';
import { restRing, type Look, type Mood, type PersonDraw } from './people.ts';

/*
 * In a bus inside the bus there is no room for everybody to stand for themselves: one of them comes to the door and has all the others on their
 * back, tied up, and on the rope hangs a tag that says how many they are. Whoever looks can add up the tags: that is the number over the bus.
 */

interface Member {
  look: Look;
  /** Place round the one in front: angle, and distance in parts of the body; size, too. */
  a: number;
  d: number;
  r: number;
  ring: Float32Array;
  own: number;
  draw: PersonDraw;
}

/** So many heads look out from behind; the tag knows about the rest. */
const MOST = 9;
/** The one in front makes a little room for them. */
export const FRONT = 0.72;
/** Over the head and the shoulders, and the last ones beside the ears. */
const PLACES = [0, -0.54, 0.54, -1.08, 1.08, -1.6, 1.6, -2.12, 2.12] as const;
const ROPES = [mix(mix(PAPER, SUNFLOWER, 0.4), INK, 0.12), mix(PINK, PAPER, 0.2), mix(TURQUOISE, PAPER, 0.3), SUNFLOWER] as const;

/** Digits as one writes them on a tag, with one or two strokes, in a box of 10 × 16. */
const STROKES: Readonly<Record<string, readonly (readonly number[])[]>> = {
  '×': [[1, 5, 9, 14], [9, 5, 1, 14]],
  '0': [[5, 0.6, 1.4, 3, 1, 8, 1.6, 13, 5, 15.4, 8.4, 13, 9, 8, 8.6, 3, 5, 0.6]],
  '1': [[1.6, 4, 5.6, 0.8, 5.6, 8, 5.6, 15.4]],
  '2': [[1.2, 4, 3, 1.2, 6.4, 0.8, 8.6, 3.6, 7.4, 7.4, 1.2, 15, 9.2, 15]],
  '3': [[1.4, 1, 8.4, 1, 4.6, 6.4, 8.2, 8, 8.6, 12, 5.4, 15.2, 1.2, 13.8]],
  '4': [[6.4, 0.8, 1, 10.4, 9.4, 10.4], [7, 6.6, 7, 15.4]],
  '5': [[8.4, 1, 2.2, 1, 1.8, 7, 5.6, 6, 8.8, 9, 7.6, 14, 4, 15.4, 1.2, 13.8]],
  '6': [[7.8, 0.8, 3, 5.4, 1.2, 11, 3.4, 15, 7.4, 14.6, 8.8, 11, 6.4, 8, 1.8, 9.8]],
  '7': [[1, 1, 9, 1, 5.6, 8, 3.8, 15.4]],
  '8': [[5, 7.2, 1.8, 4.6, 3, 1, 7, 1, 8.2, 4.6, 5, 7.2, 1.2, 11, 3, 15.2, 7, 15.2, 8.8, 11, 5, 7.2]],
  '9': [[8.4, 6, 4.6, 8, 1.4, 5.4, 3, 1.4, 6.8, 1, 8.6, 5, 7.4, 11, 3, 15.4]],
  ',': [[3.4, 14, 2, 18]],
};
const WIDE: Readonly<Record<string, number>> = { '1': 8.6, ',': 5.6 };
const wide = (c: string): number => WIDE[c] ?? 11.6;

export class Bunch {
  readonly members: Member[] = [];
  private readonly rope: number;
  private text = '';
  private count = 0;

  /** `n` people altogether, the one in front too; `one` = what one of them looks like. */
  constructor(n: number, private readonly seed: number, one: (seed: number) => Look) {
    this.rope = ROPES[seed % ROPES.length]!;
    PLACES.forEach((side, i) => {
      const look: Look = { ...one(seed + 7 + i * 13), load: null, left: null, right: null, back: null };
      const r = 0.31 + 0.05 * ((i * 0.618034 + seed * 0.37) % 1);
      const pose = { id: 0, x: 0, y: 0, vx: 0, vy: 0, tilt: 0, rest: 10, ray: new Float32Array(28), squeeze: 0, wall: 0, midX: 0, midY: 0 };
      this.members.push({ look, a: -Math.PI / 2 + side + 0.12 * Math.sin(i * 5.3 + seed), d: 1.04 - 0.07 * (i % 2) + 0.05 * Math.sin(seed + i * 2.1), r, ring: restRing(look, 1), own: (i * 0.754877 + seed * 0.13) % 1, draw: { pose, look, mood: 'calm', crowd: false, legs: 0, arms: 'none', behind: true } });
    });
    this.people = n;
  }

  /** How many they are. When the bus around takes some of them away the tag is written anew. */
  get people(): number {
    return this.count;
  }
  set people(n: number) {
    if (n === this.count) return;
    this.count = n;
    this.text = tagText(n);
  }
  /** In a full bus those beside the ears are behind the neighbours: nobody misses them. */
  crowded = false;
  /** Heads that one can see besides the one in front. */
  private get heads(): number {
    return Math.max(0, Math.min(this.crowded ? 5 : MOST, care.heads, this.count - 1));
  }

  private id(bean: number, i: number): number {
    return 2e6 + bean * 16 + i;
  }
  /** For handing them from one `PeopleView` to another. */
  *ids(bean: number): Iterable<number> {
    for (let i = 0; i < MOST; i++) yield this.id(bean, i);
  }

  /** The others, into `out`: they belong behind everybody who stands in front. */
  draw(b: Body, o: { mood: Mood; lookAt: { x: number; y: number } | null }, time: number, out: PersonDraw[]): void {
    for (let i = this.heads - 1; i >= 0; i--) {
      const m = this.members[i]!;
      const { draw } = m;
      const pose = draw.pose as { id: number; x: number; y: number; vx: number; vy: number; tilt: number; rest: number; ray: Float32Array };
      const a = m.a + b.tilt;
      const at = along(b, a);
      const busy = 0.03 * b.rest * Math.sin(time * (2.3 + 2 * m.own) + m.own * 40);
      const far = at * m.d + busy;
      pose.id = this.id(b.id, i);
      pose.x = b.x + Math.cos(a) * far;
      pose.y = b.y + Math.sin(a) * far;
      pose.vx = b.vx;
      pose.vy = b.vy;
      pose.tilt = b.tilt + 0.2 * Math.cos(m.a) + 0.07 * Math.sin(time * 3 + m.own * 20);
      const size = (pose.rest = m.r * b.rest);
      const soft = 0.7 + 0.3 * Math.min(1.15, at / b.rest);
      for (let j = 0; j < 28; j++) pose.ray[j] = m.ring[j]! * size * soft;
      draw.mood = o.mood !== 'calm' && o.mood !== 'waiting' ? o.mood : m.own < 0.2 ? 'paying' : m.own < 0.45 ? 'waiting' : 'calm';
      draw.lookAt = m.own < 0.4 ? null : o.lookAt;
      out.push(draw);
    }
  }

  /** The rope that holds them, over the others and under the one in front. */
  tie(b: Body, ink: InkBatch): void {
    const n = this.heads;
    if (n === 0) return;
    // From the last one on the left to the last one on the right; two or three have a short one.
    const reach = Math.min(2.6, Math.abs(PLACES[n - 1]!) + 0.42);
    const line: number[] = [];
    const steps = Math.max(6, Math.round(reach * 13));
    for (let i = 0; i <= steps; i++) {
      const a = -Math.PI / 2 + b.tilt - reach + (2 * reach * i) / steps;
      const r = along(b, a) * (0.83 + 0.012 * Math.sin(i * 0.8 + this.seed));
      line.push(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r);
    }
    ink.ribbon(line, 8, INK);
    ink.ribbon(line, 3.6, this.rope);
  }

  /** The tag: over everybody. `low`: further down something else would cover it. */
  tag(b: Body, ink: InkBatch, time: number, low = Infinity): void {
    if (this.count < 2) return;
    const a = 0.86 + b.tilt;
    const r = along(b, a) * 0.84;
    const swing = -0.1 + 0.09 * Math.sin(time * 2.3 + this.seed) + Math.max(-0.4, Math.min(0.4, b.vx * 0.0006));
    paperTag(ink, this.text, b.x + Math.cos(a) * r, Math.min(low, b.y + Math.sin(a) * r), swing, { x: b.x + Math.cos(a - 0.5) * r * 1.06, y: b.y + Math.sin(a - 0.5) * r * 1.06 });
  }
}

/** What stands on the tag of so many people. */
export const tagText = (n: number): string => `×${String(n).replace(/\B(?=(\d{3})+$)/g, ',')}`;

/** A paper tag that hangs by its hole at x, y; the string goes to `from`. */
export function paperTag(ink: InkBatch, text: string, x: number, y: number, swing: number, from: { x: number; y: number }): void {
  const [c, s] = [Math.cos(swing), Math.sin(swing)];
  const H = 31;
  let long = 0;
  for (const ch of text) long += wide(ch);
  const k = 1.34;
  const W = long * k + 27;
  const p = (u: number, v: number): [number, number] => [x + c * u - s * v, y + s * u + c * v];
  // It hangs by its hole; the words begin beside it.
  const shape = (g: number): number[] => [...p(-9 - g, -7 - g * 0.4), ...p(-1, -H / 2 - g), ...p(W - 10 + g, -H / 2 - g), ...p(W - 9 + g, H / 2 + g), ...p(-1, H / 2 + g), ...p(-9 - g, 7 + g * 0.4)];
  ink.ribbon([from.x, from.y, x, y], 6, INK);
  ink.area(shape(4.2), INK);
  ink.area(shape(0), PAPER);
  ink.disc(x, y, 3.4, INK);
  brushed(ink, text, (u, v) => p(9 + u * k, v * k), 3.1, INK);
}

/** Digits with a brush. `at` says where a place of the writing goes: 16 high, v = 0 in the middle. Returns how long it is. */
export function brushed(ink: InkBatch, text: string, at: (u: number, v: number) => [number, number], w: number, color: number): number {
  let u = 0;
  for (const ch of text) {
    for (const stroke of STROKES[ch] ?? []) {
      const line: number[] = [];
      for (let i = 0; i < stroke.length; i += 2) line.push(...at(u + stroke[i]!, stroke[i + 1]! - 8));
      ink.ribbon(line, w, color);
    }
    u += wide(ch);
  }
  return u;
}

/** How far the body reaches at a world angle. */
function along(b: Body, a: number): number {
  const n = b.ray.length;
  const u = (((a / (Math.PI * 2)) * n) % n + n) % n;
  const i = Math.floor(u);
  return b.ray[i % n]! * (1 - (u - i)) + b.ray[(i + 1) % n]! * (u - i);
}
