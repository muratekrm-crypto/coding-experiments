import type { InkBatch } from './ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from './palette.ts';
import { CAST, makeLook, restRing, SKIN, type Kind, type Look, type Mood, type PersonDraw, type Piece } from './people.ts';

/**
 * Several people who go in as one: for the squeeze engine a single soft body, for the eye a bundle of friends, tied up with whatever was at
 * hand. Every one of them is drawn, so that whoever counts them finds the number that the rules have.
 */
export type GangKind = 'bundle' | 'family' | 'team' | 'party' | 'brass';

interface Member {
  look: Look;
  /** Place in the bundle, as an angle and a part of its radius; and their size, in parts of it, too. */
  a: number;
  d: number;
  r: number;
  ring: Float32Array;
  own: number;
  draw: PersonDraw;
  pose: { id: number; x: number; y: number; vx: number; vy: number; tilt: number; rest: number; ray: Float32Array; squeeze: number; wall: number; midX: number; midY: number };
}

export interface Body {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  tilt: number;
  rest: number;
  ray: ArrayLike<number>;
}

const wear = (cell: string, a: number, b: number): Piece => ({ cell, a, b });
const PLUM = mix(INK, TOMATO, 0.4);
const NAVY = mix(TURQUOISE, INK, 0.5);
const BRASS = mix(SUNFLOWER, mix(TOMATO, INK, 0.4), 0.2);
const ROPE = mix(mix(PAPER, SUNFLOWER, 0.4), INK, 0.12);
const LEATHER = mix(mix(SUNFLOWER, TOMATO, 0.5), INK, 0.3);
const from = (name: string, seed: number, o: Partial<Look> = {}): Look => ({ ...CAST[name]!, seed: (seed * 0.618034) % 1, left: null, right: null, back: null, ...o });
const bare = (l: Look): Look => ({ ...l, load: null, left: null, right: null, back: null });

const child = (seed: number): Look => {
  const hair = [wear('h_spiky', mix(INK, TOMATO, 0.4), SUNFLOWER), wear('h_bunches', mix(INK, PINK, 0.15), TOMATO), wear('h_bob', mix(SUNFLOWER, INK, 0.3), PAPER), wear('h_curly', mix(INK, TOMATO, 0.5), PINK)][seed % 4]!;
  return from('student', seed, {
    kind: 'regular', hair, hairColor: hair.a, glasses: null, bags: false, skin: [SKIN.peach, SKIN.olive, SKIN.rose][seed % 3]!, clothes: wear('w_stripes', [SUNFLOWER, PINK, TOMATO][seed % 3]!, PAPER), sleeves: SUNFLOWER, trousers: TURQUOISE,
    nose: 'n_button', noseSize: 0.85, eyeSize: 1.22, lid: 0.04, mouth: 'm_grin', browTilt: 0, wide: 0.9, tall: 1.0, pear: 0.06,
  });
};
const CASTS: Record<Exclude<GangKind, 'bundle'>, (i: number, seed: number) => Look> = {
  family: (i, s) => (i === 0 ? from('uncle', s, { left: null }) : i === 1 ? from('curls', s) : child(s + i * 5)),
  // The goalkeeper is the yellow one.
  team: (i, s) => {
    const l = bare(makeLook('regular', s + i * 31));
    const keeper = i === 10;
    return {
      ...l, hat: keeper ? wear('c_cap', SUNFLOWER, INK) : null, hair: keeper ? null : (l.hair ?? from('worker', 1).hair ?? wear('h_crop', mix(INK, TOMATO, 0.3), INK)), glasses: null, neck: null, ears: true,
      clothes: keeper ? wear('w_track', SUNFLOWER, INK) : wear('w_stripes', TURQUOISE, PAPER), sleeves: keeper ? SUNFLOWER : TURQUOISE, trousers: PAPER, shoes: wear('f_trainer', INK, PAPER), beard: l.beard?.cell === 's_beard' ? null : l.beard, wide: Math.min(1.02, l.wide),
    };
  },
  party: (i, s) => {
    if (i === 0) return from('curls', s, { hair: null, hat: wear('c_hijab', PAPER, PINK), clothes: wear('w_dots', PAPER, mix(PAPER, PINK, 0.4)), sleeves: PAPER, trousers: PAPER, shoes: wear('f_heel', PAPER, PINK), skin: SKIN.peach, rings: null, ears: false, wide: 1.1, tall: 1.16, pear: 0.3, mouth: 'm_grin' });
    if (i === 1) return from('slick', s, { clothes: wear('w_suit', INK, PAPER), sleeves: INK, trousers: INK });
    const l = bare(makeLook(i % 7 === 3 ? 'auntie' : 'regular', s + i * 17));
    return i % 3 === 0 ? { ...l, clothes: wear('w_suit', [PLUM, NAVY, PINK][i % 3]!, PAPER) } : { ...l, clothes: wear(i % 2 ? 'w_dots' : 'w_leaves', [PINK, SUNFLOWER, TURQUOISE, TOMATO][i % 4]!, PAPER) };
  },
  brass: (i, s) => {
    const l = bare(makeLook('regular', s + i * 23));
    return { ...l, hair: null, hat: wear('c_driver', TOMATO, SUNFLOWER), glasses: i % 6 === 0 ? l.glasses : null, neck: null, clothes: wear('w_suit', TOMATO, SUNFLOWER), sleeves: TOMATO, trousers: NAVY };
  },
};

/** Radius of each one when `n` share a bundle. */
export const shareOf = (n: number): number => (n <= 1 ? 1 : Math.min(0.66, 1.2 / Math.sqrt(n + 0.6)));
/** How large the body of so many is, when one alone has 1. */
export const bulk = (n: number): number => Math.pow(Math.max(1, n), 0.27);

type Tailor = (seed: number) => Look;
const looksOf = (kind: GangKind, one: Tailor, n: number, seed: number): Look[] => Array.from({ length: n }, (_, i) => {
  if (kind !== 'bundle') return CASTS[kind](i, seed);
  const l = one(seed + i * 13);
  // Only the outermost carry something, or nobody would have a face.
  return i % 3 === 0 ? l : { ...l, back: null, load: i % 2 ? null : l.load, left: null };
});

/** One of them, to stand for all. null = this is no group. */
export const oneOf = (kind: string): Look | null => (kind in CASTS ? CASTS[kind as keyof typeof CASTS](kind === 'brass' ? 1 : 0, 11) : null);

export class Gang {
  readonly members: Member[] = [];
  readonly kind: GangKind;
  /** The squeeze engine knows nobody larger than a wrestler: so much larger than their body they are drawn in the street. */
  readonly swell: number;
  private readonly seed: number;
  private readonly tie: number;

  /** `of` = the kind that the rules give them; `one` = what one of them looks like, if they are nobody's bundle. */
  constructor(of: string, n: number, seed: number, one: Tailor = (s) => makeLook(of as Kind, s)) {
    this.kind = of === 'family' || of === 'team' || of === 'party' || of === 'brass' ? of : 'bundle';
    this.seed = seed;
    this.swell = Math.max(1, (56 * bulk(n)) / 80);
    this.tie = [ROPE, mix(PINK, PAPER, 0.2), mix(TURQUOISE, PAPER, 0.3), SUNFLOWER][seed % 4]!;
    const looks = looksOf(this.kind, one, n, seed);
    const r = shareOf(n);
    const small = (i: number): number => (this.kind === 'family' && i > 1 ? 0.76 : this.kind === 'party' && i === 0 ? 1.5 : 1);
    looks.forEach((look, i) => {
      // Like the seeds of a sunflower; the first of them in the middle of a large bundle, at the front of a small one.
      const d = n === 1 ? 0 : n < 6 ? 0.5 : Math.sqrt((i + 0.35) / n) * (1 - 0.55 * r);
      const a = n < 6 ? (i / n) * Math.PI * 2 + (n === 2 ? 0 : -Math.PI / 2 + Math.PI / n) : i * 2.399963 + seed;
      const size = r * small(i) * (0.95 + 0.1 * ((i * 0.618) % 1));
      const pose = { id: 0, x: 0, y: 0, vx: 0, vy: 0, tilt: 0, rest: 10, ray: new Float32Array(28), squeeze: 0, wall: 0, midX: 0, midY: 0 };
      this.members.push({ look, a, d, r: size, ring: restRing(look, 1), own: (i * 0.754877 + seed * 0.13) % 1, pose, draw: { pose, look, mood: 'calm', crowd: false, legs: 0, arms: 'none' } });
    });
  }

  private id(bean: number, i: number): number {
    return 1e6 + bean * 64 + i;
  }
  /** All ids of a body, for handing them from one `PeopleView` to another. */
  *ids(bean: number): Iterable<number> {
    for (let i = 0; i < this.members.length; i++) yield this.id(bean, i);
  }

  /** Put everybody where the soft body is, back to front, and into `out`. `legs` 0..1: whether they stand. */
  draw(b: Body, o: { mood: Mood; lookAt: { x: number; y: number } | null; legs: number; ground: number; from?: number }, time: number, out: PersonDraw[]): void {
    const n = b.ray.length;
    const from = out.length;
    const at = (a: number): number => {
      const u = (((a / (Math.PI * 2)) * n) % n + n) % n;
      const i = Math.floor(u);
      return b.ray[i % n]! * (1 - (u - i)) + b.ray[(i + 1) % n]! * (u - i);
    };
    this.members.forEach((m, i) => {
      const { pose, draw } = m;
      const a = m.a + b.tilt;
      const reach = at(a) * m.d;
      const busy = 0.035 * b.rest * Math.sin(time * (2.3 + 2 * m.own) + m.own * 40);
      pose.id = this.id(b.id, i);
      pose.x = b.x + Math.cos(a) * reach + busy;
      pose.y = b.y + Math.sin(a) * reach + 0.6 * busy;
      pose.vx = b.vx;
      pose.vy = b.vy;
      pose.tilt = b.tilt * 0.8 + 0.16 * Math.sin(m.own * 60) + 0.05 * Math.sin(time * 3 + m.own * 20);
      const size = (pose.rest = m.r * b.rest);
      if (pose.x + size * 1.8 < (o.from ?? -Infinity)) return;
      // They give way as the bundle does.
      for (let j = 0; j < 28; j++) {
        const w = (j / 28) * Math.PI * 2;
        const k = at(w) / b.rest;
        pose.ray[j] = m.ring[j]! * size * (0.62 + 0.38 * k);
      }
      // Whoever is at the bottom has the ground to stand on, or what is left of it.
      const low = o.ground - pose.y - pose.ray[7]!;
      draw.legs = o.legs * Math.max(0, Math.min(1, low / (0.68 * size) < 1.35 ? 1 : 0));
      if (draw.legs > 0) draw.legs = Math.min(1.25, Math.max(0.2, low / (0.68 * size)));
      draw.mood = o.mood !== 'calm' && o.mood !== 'waiting' ? o.mood : m.own < 0.2 ? 'paying' : m.own < 0.45 ? 'waiting' : 'calm';
      draw.lookAt = m.own < 0.25 ? null : o.lookAt;
      draw.arms = m.d * b.rest > b.rest * 0.42 && Math.cos(a) * Math.sign(m.own - 0.5) > 0.2 && (o.mood === 'flying' || m.own > 0.7) ? 'flail' : 'none';
      out.push(draw);
    });
    // Those further down stand before the others.
    const mine = out.splice(from).sort((p, q) => p.pose.y - q.pose.y);
    out.push(...mine);
  }

  /** What holds them together, and what they have brought. Over the people. */
  tieUp(b: Body, ink: InkBatch, time: number): void {
    const n = b.ray.length;
    const at = (a: number, k: number): [number, number] => {
      const u = (((a / (Math.PI * 2)) * n) % n + n) % n;
      const i = Math.floor(u);
      const r = (b.ray[i % n]! * (1 - (u - i)) + b.ray[(i + 1) % n]! * (u - i)) * k;
      return [b.x + Math.cos(a) * r, b.y + Math.sin(a) * r];
    };
    const R = b.rest;
    const t = b.tilt;
    const many = this.members.length;
    // A rope round their middle: from the left edge to the right one, over the bellies.
    const rope = (from: number, to: number, sag: number, wide: number, color: number): void => {
      const [x0, y0] = at(t + from, 1.02);
      const [x1, y1] = at(t + to, 1.02);
      const line: number[] = [];
      for (let i = 0; i <= 10; i++) {
        const u = i / 10;
        const dip = Math.sin(u * Math.PI) * sag * R;
        line.push(x0 + (x1 - x0) * u - Math.sin(t) * dip, y0 + (y1 - y0) * u + Math.cos(t) * dip);
      }
      ink.ribbon(line, wide + 5.5, INK);
      ink.ribbon(line, wide, color);
    };
    const bow = (x: number, y: number, s: number, color: number): void => {
      for (const side of [-1, 1]) {
        const w = 1 + 0.12 * Math.sin(time * 5 + side);
        for (const [grow, c] of [[3, INK], [0, color]] as const) ink.area([x, y, x + side * (9 * s + grow), y - 9 * s * w - grow, x + side * (22 * s + grow), y - 11 * s * w - grow, x + side * (24 * s + grow), y + 7 * s * w + grow, x + side * (9 * s + grow), y + 7 * s * w + grow], c);
      }
      ink.disc(x, y, 6.5 * s + 2.6, INK);
      ink.disc(x, y, 6.5 * s, color);
    };
    const mid = Math.PI;
    if (this.kind === 'bundle') {
      const high = 0.34;
      rope(mid - high, high, 0.16, 7, this.tie);
      if (many > 6) rope(mid + 0.42, -0.42, 0.12, 7, this.tie);
      const [x, y] = at(t + 0.9, 0.42);
      bow(x, y, 0.95, this.tie);
    } else if (this.kind === 'team') {
      // A fan's scarf, and the ball that belongs to eleven men.
      rope(mid - 0.3, 0.3, 0.18, 14, PAPER);
      const [x0, y0] = at(t + mid - 0.3, 1);
      const [x1, y1] = at(t + 0.3, 1);
      for (let i = 1; i < 10; i += 2) {
        const u = i / 10;
        const dip = Math.sin(u * Math.PI) * 0.18 * R;
        ink.disc(x0 + (x1 - x0) * u - Math.sin(t) * dip, y0 + (y1 - y0) * u + Math.cos(t) * dip, 6.4, TURQUOISE);
      }
      const hop = 0.5 * R * Math.abs(Math.sin(time * 3.1 + this.seed));
      const [bx, by] = [b.x + 0.35 * R, b.y - 1.22 * R - hop];
      ink.disc(bx, by, 0.24 * R + 4, INK);
      ink.disc(bx, by, 0.24 * R, PAPER);
      const spin = time * 4;
      ink.disc(bx, by, 0.085 * R, INK);
      for (let i = 0; i < 5; i++) {
        const w = spin + (i / 5) * Math.PI * 2;
        ink.ribbon([bx + Math.cos(w) * 0.09 * R, by + Math.sin(w) * 0.09 * R, bx + Math.cos(w) * 0.17 * R, by + Math.sin(w) * 0.17 * R], 3.4, INK);
        ink.disc(bx + Math.cos(w) * 0.2 * R, by + Math.sin(w) * 0.2 * R, 0.045 * R, INK);
      }
    } else if (this.kind === 'family') {
      // The basket gets a seat.
      const [x, y] = [b.x + 0.5 * R * Math.cos(t) - 0.55 * R * Math.sin(t), b.y + 0.55 * R * Math.cos(t) + 0.5 * R * Math.sin(t)];
      const s = 0.36 * R;
      const handle: number[] = [];
      for (let i = 0; i <= 8; i++) handle.push(x - Math.cos((i / 8) * Math.PI) * 0.7 * s, y - Math.sin((i / 8) * Math.PI) * 0.95 * s);
      ink.ribbon(handle, 8, INK);
      ink.ribbon(handle, 3.6, LEATHER);
      ink.disc(x - 0.3 * s, y - 0.12 * s, 0.34 * s + 3, INK);
      ink.disc(x - 0.3 * s, y - 0.12 * s, 0.34 * s, TOMATO);
      ink.area([x - s - 4, y - 0.12 * s - 4, x + s + 4, y - 0.12 * s - 4, x + 0.78 * s + 4, y + 0.8 * s + 4, x - 0.78 * s - 4, y + 0.8 * s + 4], INK);
      ink.area([x - s, y - 0.12 * s, x + s, y - 0.12 * s, x + 0.78 * s, y + 0.8 * s, x - 0.78 * s, y + 0.8 * s], mix(SUNFLOWER, LEATHER, 0.4));
      ink.area([x - s, y - 0.14 * s, x + 0.5 * s, y - 0.14 * s, x + 0.1 * s, y + 0.34 * s, x - 0.7 * s, y + 0.3 * s], PAPER);
      for (const i of [0, 1, 2]) ink.disc(x + (-0.62 + 0.36 * i) * s, y + 0.06 * s, 0.075 * s, TOMATO);
    } else if (this.kind === 'party') {
      rope(mid - 0.12, 0.12, 0.2, 10, mix(PINK, PAPER, 0.25));
      const [x, y] = at(t + 1.2, 0.5);
      bow(x, y, 1.5, PINK);
      // The cake travels standing.
      const [cx, cy] = [b.x + 0.1 * R * Math.sin(time * 2.2), b.y - 1.16 * R];
      for (const [i, w] of [0.36, 0.25, 0.14].entries()) {
        const h = 0.17 * R;
        const [l, top] = [cx + 0.03 * R * i * Math.sin(time * 2.2 + 0.7) - w * R, cy - h * (i + 1)];
        ink.area([l - 4, top - 4, l + 2 * w * R + 4, top - 4, l + 2 * w * R + 4, top + h + 4, l - 4, top + h + 4], INK);
        ink.area([l, top, l + 2 * w * R, top, l + 2 * w * R, top + h, l, top + h], PAPER);
        for (let j = 0; j < 6 - 2 * i; j++) ink.disc(l + ((j + 0.5) / (6 - 2 * i)) * 2 * w * R, top + 0.03 * R, 0.045 * R, PINK);
      }
    } else {
      // Horns stick out all round, and over all of them the tuba.
      rope(mid - 0.2, 0.2, 0.16, 9, SUNFLOWER);
      const beat = 0.06 * Math.max(0, Math.sin(time * 6.28));
      const horn = (x: number, y: number, a: number, s: number): void => {
        const [c, d] = [Math.cos(a), Math.sin(a)];
        const p = (u: number, v: number): [number, number] => [x + (c * u - d * v) * s, y + (d * u + c * v) * s];
        for (const [g, col] of [[4.4 / s, INK], [0, BRASS]] as const) {
          ink.area([...p(-0.1 - g, -0.05 - g), ...p(0.5, -0.07 - g), ...p(0.8, -0.14 - g), ...p(1 + g, -0.34 - g), ...p(1 + g, 0.34 + g), ...p(0.8, 0.14 + g), ...p(0.5, 0.07 + g), ...p(-0.1 - g, 0.05 + g)], col);
        }
        ink.ribbon([...p(1, -0.32), ...p(1.03, 0), ...p(1, 0.32)], 5, mix(BRASS, PAPER, 0.5));
      };
      for (const [i, a] of [-2.7, -0.42, -2.25].entries()) {
        const [x, y] = at(a, 0.86);
        horn(x, y, a + 0.12 * Math.sin(time * 3 + i), 0.62 * R * (1 + beat * (i % 2)));
      }
      const [tx, ty] = [b.x + 0.12 * R, b.y - 0.86 * R];
      const big = 0.62 * R * (1 + beat);
      const coil: number[] = [];
      for (let i = 0; i <= 18; i++) {
        const w = 0.6 + (i / 18) * 5.2;
        coil.push(tx + Math.cos(w) * 0.36 * R, ty + Math.sin(w) * 0.3 * R);
      }
      ink.ribbon(coil, 0.2 * R + 9, INK);
      ink.ribbon(coil, 0.2 * R, BRASS);
      horn(tx + 0.1 * R, ty - 0.2 * R, -1.32 + 0.06 * Math.sin(time * 3), big * 1.25);
    }
  }
}
