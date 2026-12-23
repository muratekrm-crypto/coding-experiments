/** A seeded source of chance for sound. It is asked once a sample when it makes noise, so it stays a plain class with little in it. */
export class Random {
  private s: number;

  constructor(seed: number) {
    this.s = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  }

  /** 0 up to, but not including, 1 */
  next(): number {
    this.s = (this.s + 0x6d2b79f5) | 0;
    let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** -1 to 1 */
  swing(): number {
    return this.next() * 2 - 1;
  }

  between(a: number, b: number): number {
    return a + (b - a) * this.next();
  }

  /** `v`, give or take the share `spread` of it */
  near(v: number, spread: number): number {
    return v * (1 + this.swing() * spread);
  }

  /** Between a and b, each octave as likely as the next: how sizes and pitches are spread in nature. */
  size(a: number, b: number): number {
    return a * (b / a) ** this.next();
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  /** a whole number from a to b, both possible */
  whole(a: number, b: number): number {
    return a + Math.floor(this.next() * (b - a + 1));
  }

  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.next() * list.length)];
  }

  /** The time to the next of many events that know nothing of each other, `rate` of them a second. */
  wait(rate: number): number {
    return -Math.log(1 - this.next()) / rate;
  }

  /** Mostly small, seldom large: how hard twigs, crumbs and cracks go. 0 to 1. */
  force(): number {
    return this.next() ** 3;
  }

  fork(): Random {
    return new Random((this.next() * 4294967296) >>> 0);
  }
}
