import { Spring } from '../../../engine/spring.ts';

// Small helpers of the scenes at the stops.

export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const out = (t: number): number => 1 - (1 - clamp01(t)) ** 3;
export const back = (t: number): number => 1 + 2.7 * (clamp01(t) - 1) ** 3 + 1.7 * (clamp01(t) - 1) ** 2;
export const hash = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** Counts up from an event. */
export class Since {
  t = 9;
  start(): void {
    this.t = 0;
  }
  run(dt: number): number {
    return (this.t += dt);
  }
}

/** A knock that dies away: for things that jump when something happens to them. It swings about as far as the kick says. */
export class Jolt {
  private readonly s: Spring;
  constructor(private readonly freq = 5, damping = 0.25) {
    this.s = new Spring(0, { freq, damping });
  }
  get value(): number {
    return this.s.value;
  }
  kick(k: number): void {
    this.s.kick(k * 2 * Math.PI * this.freq * 1.3);
  }
  step(dt: number): void {
    this.s.step(dt);
  }
}
export const jolt = (): Jolt => new Jolt();
