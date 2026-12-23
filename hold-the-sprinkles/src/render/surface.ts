// What things are made of. Everything built with the mesh builder (build.ts) says of each part which kind of
// surface it is, and the one material (solid.ts) draws it so: brushed steel by its streaks and its long
// highlight, enamel by its clear coat over a slightly uneven paint, wood by its grain, rubber by having none.
//
// The fine detail of the kinds is one small texture with a layer a kind, made here in code when the first
// material is: the tilt of the surface, how light it is, how worn. It repeats, it is laid on in the model's own
// measure (TILE: metres a repeat along the grain and across it), and its mipmaps average it away before it gets
// finer than a pixel, so nothing shimmers and a thing far off is its plain colour.

import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping, UnsignedByteType } from 'three';

/**
 * The kinds of surface. `plain` is what `color()` gives: a flat colour and a gloss, metal above 0.8, as everything
 * was before there were kinds.
 */
export const KIND = {
  plain: 0,
  /** Polished metal: chrome trim, bell domes, the balls on posts. */
  chrome: 1,
  /** Brushed steel, streaked along the grain. */
  steel: 2,
  /** Brass and gold: warm, a little tarnished where the hand does not reach. */
  brass: 3,
  /** Enamel paint on sheet steel: a clear coat, a little orange peel, lighter where an edge has worn. */
  enamel: 4,
  /** Hard moulded plastic (and lacquered bakelite). */
  plastic: 5,
  /** Rubber: dark, soft, finely pebbled. */
  rubber: 6,
  /** Varnished wood, its grain along the part. */
  wood: 7,
  /** The sawn end of a plank or a dowel: rings. */
  endgrain: 8,
  /** Paper and card: fibres, and light comes through from behind. */
  paper: 9,
  /** Woven cloth, felt, baize. */
  cloth: 10,
  /** Glass over something dark or lit: the colour is what is behind it. */
  glass: 11,
  /** Bristles, combed along the grain. */
  bristle: 12,
  /** Hammered enamel: the dimpled paint of machine housings. */
  hammered: 13,
  /** Slate or chalkboard paint, wiped more often than washed. */
  slate: 14,
  /** Knurled metal: a fine grid of points for the fingers. */
  knurl: 15,
} as const;

export type Kind = keyof typeof KIND;
export const KINDS = 16;

/** Metres a repeat of each kind's detail: along the grain, and across it. */
export const TILE: Readonly<Record<Kind, readonly [number, number]>> = {
  plain: [1, 1],
  chrome: [0.3, 0.3],
  steel: [0.14, 0.024],
  brass: [0.16, 0.12],
  enamel: [0.16, 0.16],
  plastic: [0.03, 0.03],
  rubber: [0.022, 0.022],
  wood: [0.55, 0.15],
  endgrain: [0.15, 0.15],
  paper: [0.12, 0.12],
  cloth: [0.05, 0.05],
  glass: [1, 1],
  bristle: [0.09, 0.022],
  hammered: [0.09, 0.09],
  slate: [0.5, 0.5],
  knurl: [0.012, 0.012],
};

/** The gloss each kind has when none is given. */
export const GLOSS: Readonly<Record<Kind, number>> = {
  plain: 0.3,
  chrome: 0.96,
  steel: 0.7,
  brass: 0.85,
  enamel: 0.85,
  plastic: 0.6,
  rubber: 0.25,
  wood: 0.45,
  endgrain: 0.2,
  paper: 0.1,
  cloth: 0.1,
  glass: 0.95,
  bristle: 0.3,
  hammered: 0.7,
  slate: 0.12,
  knurl: 0.6,
};

/** How far each kind's detail tips the surface at its steepest (the slope): the texture keeps the shape, this its strength. */
export const TILT: Readonly<Record<Kind, number>> = {
  plain: 0,
  chrome: 0.012,
  steel: 0.09,
  brass: 0.05,
  enamel: 0.011,
  plastic: 0.05,
  rubber: 0.4,
  wood: 0.12,
  endgrain: 0.08,
  paper: 0.08,
  cloth: 0.5,
  glass: 0.006,
  bristle: 0.45,
  hammered: 0.26,
  slate: 0.05,
  knurl: 0.75,
};

/** Texels a side of a layer (a power of two). */
const N = 128;

/** A small fixed-seed generator, so the detail is the same in every game and every picture. */
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), a | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth noise that repeats: `px` by `py` random values (0..1) a side, eased between. */
function noise(px: number, py: number, seed: number): Float32Array {
  const rnd = prng(seed);
  const lattice = new Float32Array(px * py);
  for (let i = 0; i < lattice.length; i++) lattice[i] = rnd();
  const out = new Float32Array(N * N);
  // where each column falls in the lattice, once
  const ix = new Uint16Array(N);
  const jx = new Uint16Array(N);
  const fx = new Float32Array(N);
  for (let x = 0; x < N; x++) {
    const q = (x * px) / N;
    ix[x] = Math.floor(q);
    jx[x] = (ix[x] + 1) % px;
    const f = q - ix[x];
    fx[x] = f * f * (3 - 2 * f);
  }
  for (let y = 0; y < N; y++) {
    const q = (y * py) / N;
    const a = Math.floor(q) * px;
    const b = ((Math.floor(q) + 1) % py) * px;
    const f = q - Math.floor(q);
    const fy = f * f * (3 - 2 * f);
    for (let x = 0; x < N; x++) {
      const t = lattice[a + ix[x]] + (lattice[a + jx[x]] - lattice[a + ix[x]]) * fx[x];
      const u = lattice[b + ix[x]] + (lattice[b + jx[x]] - lattice[b + ix[x]]) * fx[x];
      out[y * N + x] = t + (u - t) * fy;
    }
  }
  return out;
}

/**
 * The detail texture's bytes, a layer a kind, x along the grain and y across it. Red and green: the tilt of the
 * surface along and across (128: none); blue: how light it is (128: as it is); alpha: the wear, high where paint
 * goes first. Written into `out` a layer a step.
 */
function* grow(out: Uint8Array): Generator<undefined, void> {
  /** Write a kind's layer from its height (its steepest slope is kept as the largest number there is; TILT says how much that is), its lightness and its wear. */
  const h = new Float32Array(N * N);
  const sx = new Float32Array(N * N);
  const sy = new Float32Array(N * N);
  const layer = (k: number, height: (i: number, x: number, y: number) => number, light: (i: number, h: number) => number, wear?: Float32Array): void => {
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) h[i] = height(i, x, y);
    let most = 1e-9;
    for (let y = 0, i = 0; y < N; y++) {
      const row = y * N;
      const up = ((y + N - 1) & (N - 1)) * N;
      const down = ((y + 1) & (N - 1)) * N;
      for (let x = 0; x < N; x++, i++) {
        const dx = h[row + ((x + N - 1) & (N - 1))] - h[row + ((x + 1) & (N - 1))];
        const dy = h[up + x] - h[down + x];
        sx[i] = dx;
        sy[i] = dy;
        if (dx > most) most = dx;
        else if (-dx > most) most = -dx;
        if (dy > most) most = dy;
        else if (-dy > most) most = -dy;
      }
    }
    const tilt = 127 / most;
    // (a typed array rounds down and keeps the low byte: every value here is within 0..255)
    let o = k * N * N * 4;
    for (let i = 0; i < N * N; i++, o += 4) {
      out[o] = 128.5 + sx[i] * tilt;
      out[o + 1] = 128.5 + sy[i] * tilt;
      out[o + 2] = Math.min(255, Math.max(0, light(i, h[i]) * 127.5 + 0.5));
      out[o + 3] = wear ? wear[i] * 255 : 128;
    }
  };
  const flat = (): number => 0;
  const same = (): number => 1;

  const soft = noise(4, 4, 11);
  const fine = noise(64, 64, 12);
  const mid = noise(16, 16, 13);
  const peel = noise(22, 22, 14);
  // the wear of paint: large patches, with a ragged edge
  const chips = new Float32Array(N * N);
  for (let i = 0; i < chips.length; i++) chips[i] = 0.5 * soft[i] + 0.3 * mid[i] + 0.2 * fine[i];
  // brushing: long streaks, each row its own, two widths
  const streak = noise(4, N, 21);
  const streak2 = noise(7, 48, 22);

  layer(KIND.plain, flat, same);
  yield;
  layer(KIND.chrome, (i) => soft[i], (i) => 0.97 + 0.06 * mid[i], chips);
  yield;
  layer(KIND.steel, (i) => 0.72 * streak[i] + 0.28 * streak2[i], (i, h) => 0.88 + 0.24 * h + 0.06 * (soft[i] - 0.5), chips);
  yield;
  layer(KIND.brass, (i) => 0.5 * streak2[i] + 0.5 * soft[i], (i) => 0.78 + 0.26 * chips[i] + 0.12 * streak2[i], chips);
  yield;
  layer(KIND.enamel, (i) => peel[i], (i) => 0.975 + 0.05 * soft[i], chips);
  yield;
  layer(KIND.plastic, (i) => fine[i], same, chips);
  yield;
  layer(KIND.rubber, (i) => fine[i] * (0.4 + mid[i]), (_i, h) => 0.78 + 0.4 * h, chips);
  yield;

  // wood: year rings cut lengthwise, wandering a little, with fine dark pores along them
  const wander = noise(3, 5, 31);
  const wander2 = noise(6, 9, 32);
  const pores = noise(12, N, 33);
  const board = (i: number, y: number): number => {
    const v = (y / N) * 7 + (wander[i] - 0.5) * 2.6 + (wander2[i] - 0.5) * 0.7;
    const r = v - Math.floor(v);
    // the late wood of each ring: a dark line that comes slowly and ends at once
    return r * r * (1 - Math.max(0, r - 0.93) / 0.07);
  };
  const rings = new Float32Array(N * N);
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) rings[i] = board(i, y);
  layer(KIND.wood, (i) => -rings[i] * 0.5 - (pores[i] > 0.72 ? pores[i] - 0.72 : 0) * 1.6, (i) => 1.12 - 0.42 * rings[i] - (pores[i] > 0.7 ? (pores[i] - 0.7) * 1.1 : 0) + 0.1 * (streak2[i] - 0.5), chips);
  yield;
  layer(
    KIND.endgrain,
    (_i, x, y) => {
      const r = Math.hypot(x - N * 0.5, y - N * 0.72) / 7 + (soft[_i] - 0.5) * 1.4;
      return -(r - Math.floor(r));
    },
    (i, h) => 0.92 + 0.34 * h + 0.18 * (fine[i] - 0.5),
    chips,
  );
  yield;
  layer(KIND.paper, (i) => 0.7 * fine[i] + 0.6 * mid[i], (i) => 0.965 + 0.05 * fine[i] + 0.02 * soft[i], chips);
  yield;
  // a plain weave, 16 threads a repeat, alternately over and under
  layer(
    KIND.cloth,
    (i, x, y) => {
      const a = (x / N) * 16;
      const b = (y / N) * 16;
      const over = (Math.floor(a) + Math.floor(b)) % 2 === 0;
      const p = Math.sin((a % 1) * Math.PI);
      const q = Math.sin((b % 1) * Math.PI);
      return (over ? q * (0.6 + 0.4 * p) : p * (0.6 + 0.4 * q)) + 0.25 * fine[i];
    },
    (i, h) => 0.72 + 0.36 * h + 0.1 * (soft[i] - 0.5),
    chips,
  );
  yield;
  layer(KIND.glass, (i) => soft[i], same, chips);
  yield;
  const hair = noise(3, 40, 41);
  const hair2 = noise(5, 90, 42);
  layer(KIND.bristle, (i) => hair[i] + 0.5 * hair2[i], (i) => 0.72 + 0.46 * hair[i] + 0.24 * hair2[i], chips);
  yield;
  // hammered paint: shallow round dimples that touch
  const dimple = noise(18, 18, 51);
  const dimple2 = noise(26, 26, 52);
  layer(KIND.hammered, (i) => Math.abs(dimple[i] - 0.5) * 1.6 + 0.5 * Math.abs(dimple2[i] - 0.5), (i, h) => 0.9 + 0.16 * h + 0.03 * soft[i], chips);
  yield;
  const wiped = noise(3, 6, 61);
  const wiped2 = noise(5, 14, 62);
  layer(KIND.slate, (i) => fine[i], (i) => 0.86 + 0.34 * wiped[i] * wiped2[i] + 0.14 * wiped[i], chips);
  yield;
  // knurling: crossed grooves, 8 a repeat, with points between
  layer(
    KIND.knurl,
    (_i, x, y) => {
      const a = ((x + y) / N) * 8;
      const b = ((x - y + N) / N) * 8;
      const t = (q: number): number => 1 - Math.abs((q - Math.floor(q)) * 2 - 1);
      return Math.min(t(a), t(b), 0.6);
    },
    (_i, h) => 0.45 + 1.0 * h,
    chips,
  );
  yield;
}

/** All of it at once. */
export function grainBytes(): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(N * N * 4 * KINDS);
  for (const _ of grow(out));
  return out;
}

let shared: DataArrayTexture | null = null;
let growing: Generator<undefined, void> | null = null;

/** Make another layer of the detail texture: called once a frame, so that it is all there within a third of a second, behind the title. True while there is more. */
export function growGrain(): boolean {
  if (!growing) return false;
  if (!growing.next().done) return true;
  growing = null;
  shared!.needsUpdate = true;
  return false;
}

/** Make what is left of it now: play begins, and everything close by shows it. */
export function finishGrain(): void {
  while (growGrain());
}

/** The detail texture, shared by every material: plain all over at first (growGrain). */
export function grainTexture(): DataArrayTexture {
  if (shared) return shared;
  const bytes = new Uint8Array(N * N * 4 * KINDS).fill(128);
  growing = grow(bytes);
  const t = new DataArrayTexture(bytes, N, N, KINDS);
  t.format = RGBAFormat;
  t.type = UnsignedByteType;
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  shared = t;
  return t;
}
