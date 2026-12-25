// What a bagel is made of below its seeds (job S-4): the line where the cream cheese ends down the sides, the cheese as the
// knife left it, and the crust it is wiped down to. Three tables like the donut's own (crust.ts), looked up by the ground's
// shader (donut.ts, under BAGEL), and made when a bagel is first served: a shift on the donut never makes them.
//
// The edge. Cream cheese does not run: where the donut's glaze hangs in fingers, it ends in slow broad lobes.
//
// The cheese. Laid on in strokes of a knife, each over the ones before it: a shallow trough with the cheese it pushed aside
// standing along both its edges and in a lip where the knife was lifted, and in it the fine lines a blade leaves. A tile of 32
// cells a side, read twice: as it is, and eight times as large, as the sweeps one sees from across the ring.
//
// The crust. A skin that was boiled before it was baked: it shines, it is toasted in patches, and small blisters stand in it.
// A tile of 16 cells, read twice as well: close by, and as patches metres wide.
//
// Tiles fit the ring a whole number of times (ringnoise.ts), and what changes slowly across one is taken out of it, as from
// the sponge: anything else would come round again and again from afar.

import { DataTexture, DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping, UnsignedByteType } from 'three';
import { DRIP_STEPS, addNoise, dice, filled, lineTable, slowly } from './crust.ts';

/** Metres of cheese below the last row of seeds, about; how far the lobes go either way of that; and how round a corner between two is. */
export const LOBES = { edge: 4, most: 2.4, corner: 3 } as const;

/** Cells a side of the cheese's tile and of the crust's, and texels a side of both. */
export const SPREAD_CELLS = 32;
export const CRUST_CELLS = 16;
export const BAGEL_SIZE = 512;
/** How many times as large either tile is laid for what is seen from farther off. */
export const LARGER = 8;
/** How steep the cheese and the crust can be (metres a metre): what a byte of the tiles' slopes stands for at its most. */
export const STEEPEST = { spread: 1.7, crust: 0.4 } as const;
/** How dark the crust is at the least and how much lighter at the most, times its zone's colour (about 1 on the whole); how far a patch metres wide goes either way of that; and how much lighter a blister is. */
export const CRUST_LOOK = { least: 0.84, tone: 0.32, patch: 0.3, blister: 0.12 } as const;

/** One side's edge, metres below the last row at each step round the ring, `cell` metres apart. */
function lobes(seed: number, cell: number): Float64Array {
  const n = DRIP_STEPS;
  const rnd = dice(seed);
  const waves: [number, number, number][] = [];
  for (const [k, a] of [[23, 0.42], [53, 0.33], [89, 0.2], [149, 0.09]] as const) waves.push([k, a * LOBES.most, rnd() * Math.PI * 2]);
  const line = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let y: number = LOBES.edge;
    for (const [k, a, p] of waves) y += a * Math.sin((i / n) * k * Math.PI * 2 + p);
    line[i] = Math.max(y, 0.35);
  }
  return filled(line, cell, LOBES.corner);
}

/** The cheese's edge, as crust.ts dripLine: cell rows of cheese past the last on the rim's side and on the hole's, and how these change. */
export function lobeLine(): Float32Array {
  return lineTable(lobes(6053, 0.35), lobes(3301, 0.18));
}

export function lobeTexture(): DataTexture {
  const from = lobeLine();
  const half = new Uint16Array(from.length);
  for (let i = 0; i < from.length; i++) half[i] = DataUtils.toHalfFloat(from[i]);
  const t = new DataTexture(half, DRIP_STEPS, 1, RGBAFormat, HalfFloatType);
  t.wrapS = RepeatWrapping;
  t.minFilter = LinearFilter;
  t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

const wrap = (i: number, n: number): number => ((i % n) + n) % n;
const ease = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A tile's heights averaged over (2r + 1) texels each way. */
function softer(a: Float32Array, r: number): Float32Array {
  const N = BAGEL_SIZE;
  let from = a;
  for (const step of [1, N]) {
    const line = step === 1 ? N : 1;
    const to = new Float32Array(a.length);
    for (let k = 0; k < N; k++) {
      const o = k * line;
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += from[o + wrap(i, N) * step];
      for (let i = 0; i < N; i++) {
        to[o + i * step] = sum / (2 * r + 1);
        sum += from[o + ((i + r + 1) % N) * step] - from[o + wrap(i - r, N) * step];
      }
    }
    from = to;
  }
  return from;
}

/** Slopes both ways (128: level), and two values of 0..1, as bytes. */
function pack(height: Float32Array, tall: number, steepest: number, b: Float32Array, a: Float32Array): Uint8Array<ArrayBuffer> {
  const N = BAGEL_SIZE;
  const out = new Uint8Array(N * N * 4);
  const byte = (x: number): number => Math.min(255, Math.max(0, Math.round(x)));
  // (heights and texels in texels: a slope is a height over a breadth)
  const slope = (d: number): number => byte(128 + ((d * tall) / 2 / steepest) * 127);
  for (let y = 0; y < N; y++) {
    const up = wrap(y - 1, N) * N;
    const down = ((y + 1) % N) * N;
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      out[i * 4] = slope(height[y * N + wrap(x - 1, N)] - height[y * N + ((x + 1) % N)]);
      out[i * 4 + 1] = slope(height[up + x] - height[down + x]);
      out[i * 4 + 2] = byte(b[i] * 255);
      out[i * 4 + 3] = byte(a[i] * 255);
    }
  }
  return out;
}

/** The cheese's tile, RGBA: its slope both ways (128: level), how high it stands, how thin it is there (a ridge). */
export function spreadBytes(): Uint8Array<ArrayBuffer> {
  const N = BAGEL_SIZE;
  const rnd = dice(7411);
  let height: Float32Array = new Float32Array(N * N).fill(0.5);
  for (let k = 0; k < 74; k++) {
    // a stroke: an arc about (cx, cy), so wide, from one angle to another
    const wide = 22 + 20 * rnd();
    const bend = wide * (2.1 + 4.5 * rnd() ** 2);
    const from = rnd() * Math.PI * 2;
    const long = Math.min(2.1, (150 + 130 * rnd()) / bend);
    const cx = rnd() * N;
    const cy = rnd() * N;
    const deep = 0.16 + 0.22 * rnd();
    const lines = Array.from({ length: 24 }, () => rnd() - 0.5);
    const reach = Math.ceil(bend + wide * 1.4);
    // (only what lies within its arc is looked at: a wedge about the way to its middle)
    const mx = Math.cos(from + long / 2);
    const my = Math.sin(from + long / 2);
    const wedge = Math.cos(Math.min(Math.PI / 2, long / 2 + (1.5 * wide) / bend));
    const least = (bend - wide * 1.4) ** 2;
    const most = (bend + wide * 1.4) ** 2;
    for (let y = -reach; y <= reach; y++) {
      for (let x = -reach; x <= reach; x++) {
        const rr = x * x + y * y;
        if (rr < least || rr > most) continue;
        const toward = x * mx + y * my;
        if (toward < 0 || toward * toward < wedge * wedge * rr) continue;
        const along = wrap(Math.atan2(y, x) - from, Math.PI * 2);
        const s = (Math.sqrt(rr) - bend) / wide;
        const t = along <= long + 0.35 * wide / bend ? along / long : (along - Math.PI * 2) / long;
        // (its ends are round, the first set down softly, the last lifted off with a lip)
        const past = Math.max(0, t - 1) * long * bend / wide;
        const before = Math.max(0, -t) * long * bend / wide;
        const off = Math.sqrt(s * s + past * past + before * before);
        if (off > 1.4) continue;
        const o = wrap(Math.floor(cy) + y, N) * N + wrap(Math.floor(cx) + x, N);
        const old = height[o];
        const l = (Math.min(0.999, Math.abs(s)) * Math.sign(s) * 0.5 + 0.5) * (lines.length - 1);
        const l0 = Math.floor(l);
        const fine = lines[l0] + (lines[Math.min(lines.length - 1, l0 + 1)] - lines[l0]) * (l - l0);
        const trough = old * 0.25 + 0.375 - deep * (1 - s * s) + 0.075 * fine;
        const inside = 1 - ease(0.72, 1, off);
        const pushed = (1 - ease(0, 0.4, Math.abs(off - 1))) * (0.1 + 0.34 * deep) * (0.6 + 0.8 * ease(0.2, 1, t)) * (t > 0.02 ? 1 : 0.2);
        height[o] = old + (trough - old) * inside + pushed;
      }
    }
  }
  height = softer(softer(height, 2), 2);
  const slow = slowly(height, N, N / 10);
  let low = Infinity;
  let high = -Infinity;
  for (let i = 0; i < height.length; i++) {
    height[i] -= 0.8 * slow[i];
    low = Math.min(low, height[i]);
    high = Math.max(high, height[i]);
  }
  const wide = softer(height, 9);
  const stands = new Float32Array(N * N);
  const thin = new Float32Array(N * N);
  for (let i = 0; i < height.length; i++) {
    stands[i] = (height[i] - low) / (high - low);
    thin[i] = Math.max(0, height[i] - wide[i]) * 4;
  }
  return pack(height, 82, STEEPEST.spread, stands, thin);
}

/** The crust's tile, RGBA: its slope both ways (128: level), how light it is baked, where a blister stands. */
export function crustBytes(): Uint8Array<ArrayBuffer> {
  const N = BAGEL_SIZE;
  const rnd = dice(2903);
  const height = new Float32Array(N * N);
  addNoise(height, 12, 311, 0.5, N);
  addNoise(height, 27, 331, 0.22, N);
  addNoise(height, 64, 353, 0.07, N);
  const tone = new Float32Array(N * N);
  addNoise(tone, 9, 401, 0.34, N);
  addNoise(tone, 23, 409, 0.3, N);
  addNoise(tone, 71, 419, 0.2, N);
  addNoise(tone, 170, 431, 0.16, N);
  const blister = new Float32Array(N * N);
  // blisters stand in crowds: a few wide places have most of them
  const crowds = Array.from({ length: 9 }, () => [rnd() * N, rnd() * N]);
  for (let k = 0; k < 330; k++) {
    const crowd = rnd() < 0.72 ? crowds[Math.floor(rnd() * crowds.length)] : null;
    const a = rnd() * Math.PI * 2;
    const far = 62 * Math.sqrt(-Math.log(1 - 0.98 * rnd()));
    const cx = crowd === null ? rnd() * N : crowd[0] + far * Math.cos(a);
    const cy = crowd === null ? rnd() * N : crowd[1] + far * Math.sin(a);
    const r = 1.8 + 7.5 * rnd() ** 3.4;
    const flat = 0.75 + 0.25 * rnd();
    const R = Math.ceil(r * 1.35);
    for (let y = -R; y <= R; y++) {
      for (let x = -R; x <= R; x++) {
        const px = Math.floor(cx) + x;
        const py = Math.floor(cy) + y;
        const d = Math.sqrt((px + 0.5 - cx) ** 2 + ((py + 0.5 - cy) / flat) ** 2) / r;
        if (d > 1.3) continue;
        const o = wrap(py, N) * N + wrap(px, N);
        const dome = Math.max(0, 1 - d * d);
        blister[o] = Math.max(blister[o], Math.min(1, dome * 1.8));
        // a round top, and a darker line where it leaves the crust
        height[o] = Math.max(height[o], height[o] * (1 - 0.6 * dome) + 0.03 * r * Math.sqrt(dome) + 0.2 * dome);
        tone[o] -= 0.1 * (1 - Math.min(1, Math.abs(d - 1) / 0.3));
      }
    }
  }
  const soft = softer(height, 1);
  const slope0 = slowly(soft, N, N / 12);
  const tone0 = slowly(tone, N, N / 12);
  let mean = 0;
  for (let i = 0; i < soft.length; i++) {
    soft[i] -= slope0[i];
    tone[i] -= tone0[i];
    mean += tone[i] / tone.length;
  }
  // (as light as its zone's colour says, on the whole: donut.ts goes round one half)
  for (let i = 0; i < tone.length; i++) tone[i] = 0.5 + (tone[i] - mean) * 1.5;
  return pack(soft, 6.5, STEEPEST.crust, tone, blister);
}

function tile(bytes: Uint8Array<ArrayBuffer>): DataTexture {
  const t = new DataTexture(bytes, BAGEL_SIZE, BAGEL_SIZE, RGBAFormat, UnsignedByteType);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
export const spreadTexture = (): DataTexture => tile(spreadBytes());
export const crustTexture = (): DataTexture => tile(crustBytes());
