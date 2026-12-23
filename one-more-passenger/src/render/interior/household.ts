import type { Rng } from '../../engine/rng.ts';
import { Spring } from '../../engine/spring.ts';
import type { InkBatch } from '../ink.ts';
import { restRing, type Mood, type PersonDraw } from '../people.ts';
import { tumble } from './react.ts';
import type { Air, Halt, Here, Life, Lodger } from './types.ts';

export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const s3 = (t: number): number => t * t * (3 - 2 * t);

/** Light in the air: strongest in the middle, nothing at the rim. */
export function glow(b: InkBatch, x: number, y: number, rx: number, ry: number, color: number, alpha: number): void {
  const c = b.corner(x, y, 0, 0, 0, 0, 4, color, alpha, 0, 0, 0);
  const n = 14;
  for (let i = 0; i < n; i++) b.corner(x + Math.cos((i / n) * 6.2832) * rx, y + Math.sin((i / n) * 6.2832) * ry, 0, 0, 0, 0, 4, color, 0, 0, 0, 0);
  for (let i = 0; i < n; i++) b.tri(c, c + 1 + i, c + 1 + ((i + 1) % n));
}

/** What the worlds inside have in common: faces that see what happens, people who have moved in, and lint. */
export abstract class Household implements Life {
  /** 1 = somebody looks in, 0 = they are gone. */
  protected readonly peek = new Spring(1, { freq: 1.1, damping: 0.5 });
  protected readonly draws = new Map<Lodger, PersonDraw>();
  private readonly lint: { x: number; y: number; vy: number; t: number; k: number }[] = [];
  private mood: Mood | null = null;
  private moodFor = 0;
  private laugh = false;
  protected blink = 2;
  private hidden = 0;
  protected a!: Air;

  constructor(protected readonly rng: Rng) {}

  // ------------------------------------------------------------------------------------------------------------- events

  burst(): void {
    this.hidden = 0.9;
    this.feel('shocked', 1.1);
    this.laugh = true;
    this.dust(16, 0);
  }
  sigh(): void {
    this.feel('exhale', 1.3);
    this.dust(20, 1);
  }
  pop(): void {
    this.blink = Math.min(this.blink, 0);
  }
  honk(): void {
    this.blink = 0;
    this.feel('annoyed', 1.6);
  }
  pay(): void {
    this.feel('paying', 1.6);
  }
  settle(_stop: Halt, _place: number): void {}
  private feel(mood: Mood, seconds: number): void {
    this.mood = mood;
    this.moodFor = seconds;
    this.laugh = false;
  }
  /** Lint: comes down when things are shaken, goes up when the lining rises. */
  private dust(n: number, up: number): void {
    for (let i = 0; i < n && this.lint.length < 60; i++) this.lint.push({ x: this.rng.next(), y: up ? this.rng.range(0.5, 0.95) : this.rng.range(-0.05, 0.3), vy: up ? this.rng.range(-0.34, -0.12) : this.rng.range(0.08, 0.26), t: this.rng.range(0, 0.4), k: this.rng.int(2) });
  }

  update(a: Air): void {
    this.a = a;
    const { dt, body } = a;
    if (this.moodFor > 0 && (this.moodFor -= dt) <= 0) {
      if (this.laugh) this.feel('paying', 2.2);
      else this.mood = null;
    }
    this.blink -= dt;
    if (this.blink < -0.15) this.blink = this.rng.range(1.8, 4.5);
    this.hidden = Math.max(0, this.hidden - dt);
    // They are there when the big bus stands, and run beside it for a while when it drives.
    this.peek.target = a.outerSpeed > 0.06 || this.hidden > 0 ? 0 : 1;
    this.peek.step(dt);
    if (body.press > 0.5 && this.rng.chance(dt * 5 * body.press)) this.dust(1, 0);
    for (const l of this.lint) {
      l.t += dt;
      l.y += l.vy * dt;
      l.vy *= Math.pow(2, -dt / 1.6);
      l.x += 0.02 * Math.sin(l.t * 2.4 + l.k * 3) * dt;
    }
    for (let i = this.lint.length - 1; i >= 0; i--) if (this.lint[i]!.t > 3.2) this.lint.splice(i, 1);
  }

  folk(out: PersonDraw[], h: Here): void {
    const { body } = h;
    for (const { stop, x: ox, place } of h.near) stop.lodgers?.forEach((f, i) => {
      const x = f.x + ox;
      if (x < h.seen.x - 90 || x > h.seen.x + h.seen.width + 90) return;
      const legs = f.legs ?? 0;
      let d = this.draws.get(f);
      if (!d) {
        const ray = restRing(f.look, f.size);
        const pose = { id: 700 + this.draws.size, x: 0, y: 0, vx: 0, vy: 0, tilt: 0, rest: f.size, ray, squeeze: 0, wall: 0 };
        this.draws.set(f, (d = { pose, look: f.look, mood: 'calm', crowd: false, legs, arms: f.arms ?? 'hips' }));
      }
      const { pose } = d;
      const t = tumble(body.since, x - body.burstX, f.x, 0.62, 0);
      pose.x = x + body.slide.value * 0.5;
      pose.y = f.y - pose.ray[pose.ray.length / 4]! - f.size * 0.68 * legs + t.y;
      pose.tilt = 0.03 * Math.sin(h.time * 0.8 + i * 2 + place) - body.swing.value * 0.35 + t.rot * 0.7;
      d.mood = t.y < -20 ? 'flying' : (this.mood ?? (body.press > 0.8 ? 'squeezed' : (f.mood ?? 'calm')));
      d.lookAt = f.minds && !this.mood && body.press < 0.6 ? { x: x + f.minds[0], y: f.y + f.minds[1] } : h.eye;
      out.push(d);
    });
  }

  front(b: InkBatch, h: Here): void {
    const { seen, pics } = h;
    for (const l of this.lint) {
      const k = clamp01(l.t * 4) * clamp01((3.2 - l.t) * 2);
      b.pic(pics[`lint${l.k}`]!, { x: seen.x + l.x * seen.width, y: seen.y + l.y * seen.height, rot: l.t * 1.4 + l.x * 9, sx: 1.2 }, k);
    }
  }

  abstract outside(b: InkBatch, h: Here): void;
  abstract lining(h: Here): void;
  abstract far(b: InkBatch, h: Here): void;
  abstract town(b: InkBatch, h: Here): void;
  abstract row(b: InkBatch, h: Here): void;
  over(_b: InkBatch, _h: Here): void {}
  ground(_b: InkBatch, _h: Here): void {}
  abstract passing(b: InkBatch, h: Here): void;
}
