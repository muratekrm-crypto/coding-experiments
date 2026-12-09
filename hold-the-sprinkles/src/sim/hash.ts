// Integer hashing and the simulation's random source. All uint32 arithmetic,
// so the results are identical on every engine and can be mirrored in GLSL.

/** lowbias32: a well-mixed 32-bit integer hash. The GLSL copy lives in render/shaders. */
export function hash32(x: number): number {
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}

export function hash2(a: number, b: number): number {
  return hash32((Math.imul(a, 0x9e3779b1) ^ (b + 0x7f4a7c15)) >>> 0);
}

export function hash3(a: number, b: number, c: number): number {
  return hash32((hash2(a, b) ^ Math.imul(c, 0x85ebca6b)) >>> 0);
}

/** uint32 -> [0, 1) */
export function unit(h: number): number {
  return (h >>> 0) / 4294967296;
}

/**
 * Small counter-free PRNG (xoshiro128**). State is four uint32 words that live
 * in the saved game state, so replays continue the same sequence.
 */
export function rngSeed(state: Uint32Array, seed: number): void {
  // splitmix-style expansion of one word into four non-zero words
  let s = seed >>> 0;
  for (let i = 0; i < 4; i++) {
    s = (s + 0x9e3779b9) >>> 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
    state[i] = (z ^ (z >>> 16)) >>> 0;
  }
  if ((state[0] | state[1] | state[2] | state[3]) === 0) state[0] = 1;
}

export function rngNext(s: Uint32Array): number {
  const r = Math.imul(rotl(Math.imul(s[1], 5), 7), 9) >>> 0;
  const t = (s[1] << 9) >>> 0;
  s[2] ^= s[0];
  s[3] ^= s[1];
  s[1] ^= s[2];
  s[0] ^= s[3];
  s[2] ^= t;
  s[3] = rotl(s[3], 11);
  return r;
}

function rotl(x: number, k: number): number {
  return ((x << k) | (x >>> (32 - k))) >>> 0;
}

/** Uniform float in [0, 1). */
export function rngFloat(s: Uint32Array): number {
  return rngNext(s) / 4294967296;
}

/** Uniform integer in [0, n). */
export function rngInt(s: Uint32Array, n: number): number {
  return Math.floor(rngFloat(s) * n);
}

/** FNV-1a style running hash over bytes, kept in two 32-bit halves for a 64-bit digest. */
export class Digest {
  private a = 0x811c9dc5;
  private b = 0x01000193;

  u32(x: number): void {
    this.a = Math.imul(this.a ^ (x & 0xff), 0x01000193);
    this.a = Math.imul(this.a ^ ((x >>> 8) & 0xff), 0x01000193);
    this.a = Math.imul(this.a ^ ((x >>> 16) & 0xff), 0x01000193);
    this.a = Math.imul(this.a ^ ((x >>> 24) & 0xff), 0x01000193);
    this.b = (Math.imul(this.b ^ x, 0x85ebca6b) + 0x9e3779b9) | 0;
    this.b ^= this.b >>> 15;
  }

  /** Hash a double exactly, through its 64-bit pattern. */
  f64(x: number): void {
    F64[0] = x;
    this.u32(U32[0]);
    this.u32(U32[1]);
  }

  str(s: string): void {
    this.u32(s.length);
    for (let i = 0; i < s.length; i++) this.u32(s.charCodeAt(i));
  }

  u16s(arr: Uint16Array): void {
    let a = this.a;
    let b = this.b;
    for (let i = 0; i < arr.length; i++) {
      const x = arr[i];
      a = Math.imul(a ^ (x & 0xff), 0x01000193);
      a = Math.imul(a ^ (x >>> 8), 0x01000193);
      b = (Math.imul(b ^ x, 0x85ebca6b) + 0x9e3779b9) | 0;
    }
    this.a = a;
    this.b = b ^ (b >>> 15);
    this.u32(arr.length);
  }

  hex(): string {
    return (this.a >>> 0).toString(16).padStart(8, '0') + (this.b >>> 0).toString(16).padStart(8, '0');
  }
}

const F64 = new Float64Array(1);
const U32 = new Uint32Array(F64.buffer);

/** Number of set bits in a 16-bit value. */
export function popcount16(x: number): number {
  x = x - ((x >>> 1) & 0x5555);
  x = (x & 0x3333) + ((x >>> 2) & 0x3333);
  x = (x + (x >>> 4)) & 0x0f0f;
  return (x + (x >>> 8)) & 0x1f;
}
