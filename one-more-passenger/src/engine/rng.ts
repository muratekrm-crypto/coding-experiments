/**
 * Seeded random numbers (sfc32). Pure, so src/core may use it. The state is four integers that go straight into a save:
 * `rng.state` out, `Rng.from(state)` back in, and the future is the same.
 */
export type RngState = [number, number, number, number];

export class Rng {
  private a = 0;
  private b = 0;
  private c = 0;
  private d = 1;

  constructor(seed: number | string = 1) {
    const s = typeof seed === 'string' ? hash(seed) : seed;
    this.a = scramble(s ^ 0x9e3779b9);
    this.b = scramble(this.a ^ Math.floor(s / 4294967296));
    this.c = scramble(this.b ^ 0x243f6a88);
    for (let i = 0; i < 12; i++) this.u32();
  }

  static from(state: Readonly<RngState>): Rng {
    const r = new Rng(0);
    r.state = state;
    return r;
  }

  get state(): RngState {
    return [this.a >>> 0, this.b >>> 0, this.c >>> 0, this.d >>> 0];
  }

  set state(s: Readonly<RngState>) {
    [this.a, this.b, this.c, this.d] = [s[0] | 0, s[1] | 0, s[2] | 0, s[3] | 0];
  }

  /** A whole number, 0 to 2^32 - 1. */
  u32(): number {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return t >>> 0;
  }

  /** 0 <= x < 1 */
  next(): number {
    return this.u32() / 4294967296;
  }

  /** min <= x < max */
  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  /** A whole number, 0 <= x < n */
  int(n: number): number {
    return Math.floor(this.next() * n);
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  /** Bell curve. Always uses two draws. */
  normal(mean = 0, sd = 1): number {
    const r = Math.sqrt(-2 * Math.log(1 - this.next()));
    return mean + sd * r * Math.cos(2 * Math.PI * this.next());
  }

  pick<T>(list: readonly T[]): T {
    if (list.length === 0) throw new Error('Rng.pick: empty list');
    return list[this.int(list.length)]!;
  }

  /** One item, by weight. Items of weight 0 are never picked. */
  weighted<T>(list: readonly T[], weight: (item: T) => number): T {
    let total = 0;
    for (const item of list) total += Math.max(0, weight(item));
    if (!(total > 0)) throw new Error('Rng.weighted: nothing has a weight');
    let x = this.next() * total;
    let last: T | undefined;
    for (const item of list) {
      const w = Math.max(0, weight(item));
      if (w === 0) continue;
      last = item;
      x -= w;
      if (x < 0) return item;
    }
    return last as T;
  }

  /** Shuffles in place and returns the list. */
  shuffle<T>(list: T[]): T[] {
    for (let i = list.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      [list[i], list[j]] = [list[j]!, list[i]!];
    }
    return list;
  }

  /**
   * A separate stream (for example 'queue', 'faces'), so that one system's draws cannot shift another's.
   * It depends on this generator's present state and does not advance it: same state + same label = same stream.
   */
  fork(label: string): Rng {
    const h = hash(label);
    const r = new Rng(0);
    r.state = [scramble(this.a ^ h), scramble(this.b + h), scramble(this.c ^ (h >>> 7)), this.d];
    for (let i = 0; i < 12; i++) r.u32();
    return r;
  }
}

/** Text to a 32-bit number (FNV-1a). */
export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

function scramble(x: number): number {
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) | 0;
}
