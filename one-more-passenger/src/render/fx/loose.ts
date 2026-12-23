import type { Rng } from '../../engine/rng.ts';
import { clamp01 } from './ease.ts';

/** Hats, shoes and groceries that fly, bounce, come to rest and wait to be picked up. Pure physics; fx.ts draws them. */

export const PROPS = ['cap', 'strawhat', 'shoe', 'heel', 'bag', 'simit', 'melon', 'suitcase', 'hubcap', 'seat', 'spring'] as const;
export type PropKind = (typeof PROPS)[number];
type AnyKind = PropKind | 'slice';

interface Make {
  /** Half width and half height. */
  w: number;
  h: number;
  round?: boolean;
  bounce: number;
  /** 2 = may also rest upside down. */
  ways: 1 | 2;
}
export const PROP_SIZE: Record<AnyKind, Make> = {
  cap: { w: 48, h: 21, bounce: 0.28, ways: 1 },
  strawhat: { w: 60, h: 26, bounce: 0.3, ways: 1 },
  shoe: { w: 42, h: 23, bounce: 0.36, ways: 2 },
  heel: { w: 40, h: 26, bounce: 0.36, ways: 1 },
  bag: { w: 42, h: 32, bounce: 0.26, ways: 1 },
  simit: { w: 36, h: 36, round: true, bounce: 0.5, ways: 1 },
  melon: { w: 50, h: 45, round: true, bounce: 0.42, ways: 1 },
  slice: { w: 44, h: 34, bounce: 0.3, ways: 1 },
  suitcase: { w: 66, h: 45, bounce: 0.24, ways: 2 },
  hubcap: { w: 38, h: 38, round: true, bounce: 0.55, ways: 1 },
  seat: { w: 50, h: 59, bounce: 0.25, ways: 1 },
  spring: { w: 22, h: 40, bounce: 0.64, ways: 2 },
};

export interface LooseProp {
  readonly id: number;
  kind: AnyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  size: number;
  /** Height of the street where it lands. */
  ground: number;
  /** 'wait' = not thrown yet. */
  state: 'wait' | 'air' | 'floor' | 'rest' | 'gone';
  delay: number;
  /** Seconds at rest. */
  rested: number;
  /** Squash on landing: > 0 is flatter. */
  squash: number;
  squashV: number;
  /** A round thing that lies down: 0 upright .. 1 flat. */
  flat: number;
  hits: number;
}

export interface LooseEvents {
  /** Something hit the street. `speed` 0..1. */
  onLand?: (p: Readonly<LooseProp>, speed: number) => void;
}

const GRAVITY = 2700;
const SUB = 1 / 120;

export class LooseProps {
  /** Back to front. */
  readonly list: LooseProp[] = [];
  left = -Infinity;
  right = Infinity;
  private nextId = 1;
  private readonly spare: LooseProp[] = [];
  private unsorted = false;
  private readonly born: LooseProp[] = [];

  constructor(private readonly rng: Rng, private readonly max = 160) {}

  throw(kind: AnyKind, x: number, y: number, vx: number, vy: number, ground: number, delay = 0, size = 1): LooseProp {
    if (this.list.length + this.born.length >= this.max && this.list.length) this.spare.push(this.list.splice(this.oldest(), 1)[0]!);
    const p = this.spare.pop() ?? ({} as LooseProp);
    Object.assign(p, {
      id: this.nextId++, kind, x, y, vx, vy, ground, delay, size, rot: this.rng.range(-3, 3), vr: this.rng.range(4, 15) * (vx < 0 ? -1 : 1),
      state: delay > 0 ? 'wait' : 'air', rested: 0, squash: 0, squashV: 0, flat: 0, hits: 0,
    } satisfies Omit<LooseProp, never>);
    // Added after the step that made it, because a melon breaks in the middle of one.
    this.born.push(p);
    return p;
  }

  update(dt: number, ev: LooseEvents = {}): void {
    this.take();
    const n = Math.max(1, Math.ceil(dt / SUB - 1e-6));
    if (dt > 0) for (let i = 0; i < n; i++) for (const p of this.list) this.step(p, dt / n, ev);
    let j = 0;
    for (const p of this.list) {
      if (p.state === 'gone') this.spare.push(p);
      else this.list[j++] = p;
    }
    this.list.length = j;
    this.take();
  }

  /** Something at rest near a place, the nearest first. */
  at(x: number, y: number, reach = 30): LooseProp | null {
    let best: LooseProp | null = null;
    let near = Infinity;
    for (const p of this.list) {
      if (p.state !== 'rest') continue;
      const s = PROP_SIZE[p.kind];
      const d = Math.hypot(p.x - x, p.y - y) - Math.max(s.w, s.h) * p.size;
      if (d < reach && d < near) {
        near = d;
        best = p;
      }
    }
    return best;
  }

  get settled(): boolean {
    return this.born.length === 0 && this.list.every((p) => p.state === 'rest');
  }

  clear(): void {
    this.spare.push(...this.list, ...this.born);
    this.list.length = this.born.length = 0;
  }

  private take(): void {
    if (this.born.length) {
      this.list.push(...this.born);
      this.born.length = 0;
      this.unsorted = true;
    }
    if (this.unsorted) this.list.sort((a, b) => a.ground - b.ground || a.id - b.id);
    this.unsorted = false;
  }

  private oldest(): number {
    let best = 0;
    this.list.forEach((p, i) => {
      if (p.id < this.list[best]!.id) best = i;
    });
    return best;
  }

  private step(p: LooseProp, dt: number, ev: LooseEvents): void {
    if (p.state === 'gone') return;
    if (p.state === 'wait') {
      p.delay -= dt;
      if (p.delay > 0) return;
      p.state = 'air';
    }
    const m = PROP_SIZE[p.kind];
    // Squash rings out on a stiff spring.
    p.squashV += (-p.squash * 1500 - p.squashV * 24) * dt;
    p.squash += p.squashV * dt;
    if (p.state === 'rest') {
      p.rested += dt;
      p.y = p.ground - support(p);
      return;
    }
    p.x += p.vx * dt;
    if (p.x < this.left && p.vx < 0) this.wall(p, this.left);
    if (p.x > this.right && p.vx > 0) this.wall(p, this.right);
    if (p.state === 'air') {
      p.vy += GRAVITY * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      const under = support(p);
      if (p.y + under < p.ground || p.vy <= 0) return;
      p.y = p.ground - under;
      const hard = clamp01(p.vy / 1500);
      p.hits++;
      p.squashV += 3 + 10 * hard;
      ev.onLand?.(p, hard);
      if (p.kind === 'melon' && p.vy > 950 && p.hits === 1) {
        // Two halves fly on.
        for (const s of [-1, 1]) this.throw('slice', p.x + s * 20, p.y, p.vx * 0.35 + s * this.rng.range(120, 260), -this.rng.range(380, 620), p.ground + s * 0.01, 0, p.size);
        p.state = 'gone';
        return;
      }
      p.vy *= -m.bounce * this.rng.range(0.85, 1.15);
      p.vx *= m.round ? 0.8 : 0.6;
      p.vr = m.round ? p.vx / (m.w * p.size) : p.vr * -0.35 + p.vx * 0.006;
      if (p.vy > -150) {
        p.vy = 0;
        p.state = 'floor';
      }
      return;
    }
    // On the floor: round things roll and lie down, others tip on to their side and slide to a stop.
    if (m.round) {
      p.vx *= Math.exp(-1.7 * dt);
      p.rot += (p.vx / (m.w * p.size)) * dt;
      const lies = p.kind !== 'melon';
      if (Math.abs(p.vx) < 90 || !lies) {
        if (lies) p.flat = Math.min(1, p.flat + dt * 2.6);
        if (Math.abs(p.vx) < 14 && (p.flat === 1 || !lies)) this.stop(p);
        if (Math.abs(p.vx) < 90) p.vx *= Math.exp(-4 * dt);
      }
    } else {
      p.vx *= Math.exp(-7 * dt);
      const turn = (Math.PI * 2) / m.ways;
      const goal = Math.round(p.rot / turn) * turn;
      p.vr += ((goal - p.rot) * 420 - p.vr * 26) * dt;
      p.rot += p.vr * dt;
      if (Math.abs(p.vx) < 12 && Math.abs(p.rot - goal) < 0.012 && Math.abs(p.vr) < 0.3) {
        p.rot = goal;
        this.stop(p);
      }
    }
    p.y = p.ground - support(p);
  }

  private wall(p: LooseProp, x: number): void {
    p.x = x;
    p.vx *= -0.5;
    p.vr *= -0.6;
  }

  private stop(p: LooseProp): void {
    p.state = 'rest';
    p.vx = p.vy = p.vr = 0;
  }
}

/** How far down the thing reaches from its middle, the way it is turned now. */
export function support(p: Readonly<LooseProp>): number {
  const m = PROP_SIZE[p.kind];
  if (m.round) return m.h * p.size * (1 - p.flat * 0.66);
  return (Math.abs(Math.sin(p.rot)) * m.w + Math.abs(Math.cos(p.rot)) * m.h) * p.size;
}
