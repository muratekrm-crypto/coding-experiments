import { Spring } from '../../engine/spring.ts';

/**
 * What the bus around us does to everything in it. Pure numbers; the layers read them.
 */
export class Body {
  /** Outer strain as it is shown, 0..1. */
  press = 0;
  /** > 0: the lining has risen after a load was folded. Goes a little below 0 on its way back. */
  readonly rise = new Spring(0, { freq: 1.1, damping: 0.34 });
  /** Hanging things: > 0 = they swing to the right. */
  readonly swing = new Spring(0, { freq: 1.25, damping: 0.16 });
  /** Loose things slide so far, in units. */
  readonly slide = new Spring(0, { freq: 1.5, damping: 0.5 });
  /** Trembles, 0..1. */
  quake = 0;
  /** A bang: light through every seam, 0..1. */
  flash = 0;
  /** A creak: one short jolt under strain. */
  creak = 0;
  /** Where and how long ago the last burst was. */
  burstX = 0;
  since = 99;
  private outer = 0;
  private inner = 0;
  private nextCreak = 2;

  /** `outer`, `inner`: speed of the bus around us and of ours, 0..1. `dice`: a number 0..1 for the next creak. */
  step(dt: number, o: { press: number; outer: number; inner: number; dice: () => number }): void {
    if (dt <= 0) return;
    const fade = (half: number): number => Math.pow(2, -dt / half);
    this.press += (o.press - this.press) * (1 - fade(0.09));
    this.quake *= fade(0.17);
    this.flash *= fade(0.14);
    this.creak *= fade(0.09);
    this.since += dt;
    // Who brakes throws everything forward: to the right.
    const push = (v: number, was: number): number => Math.max(-6, Math.min(6, (v - was) / dt));
    const a = -push(o.outer, this.outer);
    const b = -push(o.inner, this.inner);
    this.outer = o.outer;
    this.inner = o.inner;
    this.swing.target = 0.17 * a + 0.05 * b;
    this.slide.target = 26 * a;
    for (const s of [this.rise, this.swing, this.slide]) s.step(dt);
    if (this.press > 0.55 && (this.nextCreak -= dt * (0.4 + this.press)) <= 0) {
      this.nextCreak = 0.5 + 1.5 * o.dice();
      this.creak = 0.4 + 0.6 * this.press;
      this.swing.kick((o.dice() - 0.5) * 1.6);
    }
  }

  burst(x: number): void {
    this.quake = this.flash = 1;
    this.burstX = x;
    this.since = 0;
    this.swing.kick(7);
    this.rise.kick(3);
  }
  shock(k: number): void {
    this.quake = Math.max(this.quake, k);
    this.swing.kick(3 * k);
  }
  sigh(): void {
    this.rise.kick(9);
    this.swing.kick(-1.2);
  }
}

export interface Tumble {
  /** Up, turn, and how flat it is on landing. */
  y: number;
  rot: number;
  flat: number;
}

const rest: Tumble = { y: 0, rot: 0, flat: 0 };
/** Seconds until everything lies where it was. */
const LONG = 1.5;

/**
 * How a thing at distance `far` from a burst flies: up, over, down, a second little hop. `n` = any number that belongs to the thing,
 * `turns` = how many times it may turn round in the air (0: it only tips).
 */
export function tumble(since: number, far: number, n: number, size: number, turns: number): Tumble {
  const t = since - Math.min(0.45, Math.abs(far) / 5200);
  if (t <= 0 || t >= LONG) return rest;
  const h = Math.sin(n * 12.9898) * 43758.5453;
  const dice = h - Math.floor(h);
  const power = Math.max(0.12, 1 - Math.abs(far) / 3400) * size;
  const first = 0.62 + 0.16 * dice;
  const side = dice > 0.5 ? 1 : -1;
  if (t < first) {
    const p = t / first;
    const e = p * p * (3 - 2 * p);
    const turn = Math.round(turns * dice * 1.4);
    return { y: -210 * power * 4 * p * (1 - p), rot: side * (turn > 0 ? Math.PI * 2 * turn * e : 0.34 * power * Math.sin(p * Math.PI * 2)), flat: 0 };
  }
  const q = (t - first) / (LONG - first);
  const hop = Math.max(0, Math.sin(Math.min(1, q * 2.4) * Math.PI));
  return { y: -34 * power * hop, rot: side * 0.05 * power * Math.sin(q * 16) * (1 - q), flat: 0.2 * power * Math.cos(q * 20) * (1 - q) ** 3 };
}
