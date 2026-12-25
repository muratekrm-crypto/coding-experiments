// What the donut is made of below its sprinkles (job M7-22): the line where the glaze ended when it ran down the sides, and
// the sponge under it. Both are made once, here, and looked up by the frosting's shader (donut.ts), where they used to be
// nine noises worked out for every pixel of the donut.
//
// The drip line. Glaze that runs down stops in round drops: a wavy edge, and from it fingers of glaze of all lengths, each
// as wide as it is thick, round at its end, and round too in the corner where it leaves the edge. For each step round the ring the
// table holds how far down the glaze goes on the rim's side and on the hole's, and how steeply that changes.
//
// The sponge. Dough that has been fried has a skin with bumps, crumbs and open pores: a tile of 16 cells a side, mip-mapped,
// so that it holds up close by and calms down from afar. What changes slowly across the tile is taken out of it (levelled):
// across the hole of the donut a tile is a dozen pixels wide, and any lighter or darker patch in it came round again and again
// there and made the dough look woven. The slow change comes from the glaze's own swell instead, which never repeats (donut.ts).
//
// Everything closes round the ring, as ringnoise.ts asks: the table has the ring's length, the tile fits it a whole number of times.

import { DataTexture, DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping, UnsignedByteType } from 'three';
import { hash32, unit } from '../sim/hash.ts';
import { DV, GU, R_MAJOR, R_TUBE, V_MAX } from '../sim/geom.ts';

/** Steps of the drip line round the ring. */
export const DRIP_STEPS = GU;
/** Metres of glaze below the last row of sprinkles where there is no finger, about; the longest finger; and the radius of the glaze that stands in the corner where a finger leaves the edge. */
export const DRIP = { edge: 1.5, longest: 9, corner: 1.3 } as const;
/** Cells a side of the sponge's tile, and its texels. */
export const CRUMB_CELLS = 16;
export const CRUMB_SIZE = 256;

const CELL_H = R_TUBE * DV;
/** Metres a cell round the ring where the glaze ends, on the rim's side and on the hole's. */
const RIM_CELL = ((R_MAJOR + R_TUBE * Math.sin(V_MAX)) * Math.PI * 2) / GU;
const HOLE_CELL = ((R_MAJOR - R_TUBE * Math.sin(V_MAX)) * Math.PI * 2) / GU;

/** Random numbers in order, from a seed. */
export function dice(seed: number): () => number {
  let s = seed;
  return () => {
    s = hash32(s + 0x9e3779b9);
    return unit(s);
  };
}

/**
 * The line with every corner filled that a ball of radius r, rolled along it over the bare dough, cannot reach into: glaze runs into a
 * corner and stands in it round. (Pushed out by the ball, and back in by it.)
 */
export function filled(line: Float64Array, cell: number, r: number): Float64Array {
  const n = line.length;
  const reach = Math.floor(r / cell);
  const ball = Array.from({ length: reach + 1 }, (_, k) => Math.sqrt(r * r - (k * cell) ** 2));
  const push = (from: Float64Array, way: 1 | -1): Float64Array =>
    from.map((y, i) => {
      let out = way * y + r;
      for (let k = 1; k <= reach; k++) out = Math.max(out, way * from[(i + k) % n] + ball[k], way * from[(i + n - k) % n] + ball[k]);
      return way * out;
    });
  return push(push(line, 1), -1);
}

/** One side's line, metres below the last row at each step round the ring, `cell` metres apart. */
function dripSide(seed: number, cell: number): Float64Array {
  const n = DRIP_STEPS;
  const rnd = dice(seed);
  const line = new Float64Array(n);
  // the edge: long slow waves, whole numbers of them round the ring
  const waves: [number, number, number][] = [];
  for (const [k, a] of [[41, 0.34], [97, 0.26], [151, 0.18], [233, 0.12]] as const) waves.push([k, a, rnd() * Math.PI * 2]);
  for (let i = 0; i < n; i++) {
    let y = DRIP.edge;
    for (const [k, a, p] of waves) y += a * Math.sin((i / n) * k * Math.PI * 2 + p);
    line[i] = y;
  }
  // the fingers, one about every seven metres
  const fingers = Math.round((n * cell) / 7);
  for (let f = 0; f < fingers; f++) {
    const at = ((f + 0.5 + (rnd() - 0.5) * 0.8) / fingers) * n;
    const wide = 0.75 + 0.75 * rnd();
    const long = DRIP.edge + 0.4 + (DRIP.longest - DRIP.edge) * rnd() ** 2.4;
    const reach = Math.ceil((wide + 3) / cell);
    for (let k = -reach; k <= reach; k++) {
      const i = Math.floor(at) + k;
      const x = Math.abs(i - at) * cell;
      // a round end, then straight sides that spread a little toward the top
      const over = x - wide;
      const y = over < 0 ? long - wide + Math.sqrt(wide * wide - x * x) : long - wide - over * 9;
      const j = ((i % n) + n) % n;
      line[j] = Math.max(line[j], y);
    }
  }
  return filled(line, cell, DRIP.corner);
}

/** The drip line: per step round the ring, how many cell rows of glaze there are past the last on the rim's side and on the hole's, and how many more each has a cell further on. */
export function dripLine(): Float32Array {
  return lineTable(dripSide(4021, RIM_CELL), dripSide(977, HOLE_CELL));
}

/** A line on the rim's side and one on the hole's, metres below the last row at each step round the ring, as the shader reads them. */
export function lineTable(rim: Float64Array, hole: Float64Array): Float32Array {
  const n = DRIP_STEPS;
  const sides = [rim, hole];
  const out = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    sides.forEach((s, k) => {
      out[i * 4 + k] = s[i] / CELL_H;
      out[i * 4 + 2 + k] = (s[(i + 1) % n] - s[(i + n - 1) % n]) / (2 * CELL_H);
    });
  }
  return out;
}

export function dripTexture(): DataTexture {
  const from = dripLine();
  const half = new Uint16Array(from.length);
  for (let i = 0; i < from.length; i++) half[i] = DataUtils.toHalfFloat(from[i]);
  const t = new DataTexture(half, DRIP_STEPS, 1, RGBAFormat, HalfFloatType);
  t.wrapS = RepeatWrapping;
  t.minFilter = LinearFilter;
  t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Smooth noise 0..1 on a tile of N texels with `cells` lattice steps a side, which closes on itself; added to `out` times k. */
export function addNoise(out: Float32Array, cells: number, seed: number, k: number, N: number = CRUMB_SIZE): void {
  const at = new Float32Array(cells * cells);
  for (let i = 0; i < at.length; i++) at[i] = unit(hash32(seed + i * 7919));
  const step = cells / N;
  for (let y = 0; y < N; y++) {
    const fy = y * step;
    const j = Math.floor(fy);
    const ty = fy - j;
    const wy = ty * ty * (3 - 2 * ty);
    const r0 = j * cells;
    const r1 = ((j + 1) % cells) * cells;
    for (let x = 0; x < N; x++) {
      const fx = x * step;
      const i = Math.floor(fx);
      const tx = fx - i;
      const wx = tx * tx * (3 - 2 * tx);
      const i1 = (i + 1) % cells;
      const a = at[r0 + i] + (at[r0 + i1] - at[r0 + i]) * wx;
      const b = at[r1 + i] + (at[r1 + i1] - at[r1 + i]) * wx;
      out[y * N + x] += k * (a + (b - a) * wy);
    }
  }
}

/** What of a tile changes slowly across it, more than its mean: an even blur, three times over, of a sixteenth of its width (or R texels to either side). */
export function slowly(a: Float32Array, N: number = CRUMB_SIZE, reach: number = N / 32 - 2): Float32Array {
  const R = Math.floor(reach);
  let from = Float32Array.from(a);
  let to = new Float32Array(a.length);
  for (let pass = 0; pass < 6; pass++) {
    const step = pass % 2 === 0 ? 1 : N;
    const line = pass % 2 === 0 ? N : 1;
    for (let k = 0; k < N; k++) {
      const o = k * line;
      let sum = 0;
      for (let i = -R; i <= R; i++) sum += from[o + ((i + N) % N) * step];
      for (let i = 0; i < N; i++) {
        to[o + i * step] = sum / (2 * R + 1);
        sum += from[o + ((i + R + 1) % N) * step] - from[o + ((i - R + N) % N) * step];
      }
    }
    [from, to] = [to, from];
  }
  let mean = 0;
  for (let i = 0; i < from.length; i++) mean += from[i] / from.length;
  for (let i = 0; i < from.length; i++) from[i] -= mean;
  return from;
}

/** How dark a pore is, and how much of the dough's paleness is its tone (donut.ts): what of both changes slowly is taken out of the tone. */
export const DOUGH_LOOK = { pore: 0.45, least: 0.15, tone: 0.9 } as const;

/** The sponge's tile, RGBA: its slope both ways (128: level), how pale it is, how open (a pore). */
export function crumbBytes(): Uint8Array<ArrayBuffer> {
  const N = CRUMB_SIZE;
  const height = new Float32Array(N * N);
  addNoise(height, 16, 11, 0.42);
  addNoise(height, 32, 23, 0.33);
  addNoise(height, 64, 37, 0.25);
  const tone = new Float32Array(N * N);
  addNoise(tone, 24, 67, 0.55);
  addNoise(tone, 64, 83, 0.45);
  // pores: small round holes, a few bigger ones among them
  const pore = new Float32Array(N * N);
  const rnd = dice(1201);
  for (let k = 0; k < 420; k++) {
    const cx = rnd() * N;
    const cy = rnd() * N;
    const r = 1.3 + 3.4 * rnd() ** 3;
    const deep = 0.45 + 0.55 * rnd();
    const R = Math.ceil(r + 1.5);
    for (let y = -R; y <= R; y++) {
      for (let x = -R; x <= R; x++) {
        const px = Math.floor(cx) + x;
        const py = Math.floor(cy) + y;
        const d = Math.sqrt((px + 0.5 - cx) ** 2 + ((py + 0.5 - cy) * 1.25) ** 2);
        const w = Math.min(1, Math.max(0, r + 0.7 - d)) * deep;
        const o = (((py % N) + N) % N) * N + (((px % N) + N) % N);
        if (w > pore[o]) pore[o] = w;
      }
    }
  }
  for (let i = 0; i < height.length; i++) height[i] -= pore[i] * 0.5;
  const slope0 = slowly(height);
  const shade = new Float32Array(N * N);
  for (let i = 0; i < shade.length; i++) shade[i] = (DOUGH_LOOK.least + DOUGH_LOOK.tone * tone[i]) * (1 - DOUGH_LOOK.pore * pore[i]);
  const shade0 = slowly(shade);
  for (let i = 0; i < shade.length; i++) {
    height[i] -= slope0[i];
    tone[i] -= shade0[i] / DOUGH_LOOK.tone;
  }
  const out = new Uint8Array(N * N * 4);
  const slope = (d: number): number => Math.min(255, Math.max(0, Math.round(128 + d * 420)));
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const o = i * 4;
      out[o] = slope(height[y * N + ((x + N - 1) % N)] - height[y * N + ((x + 1) % N)]);
      out[o + 1] = slope(height[((y + N - 1) % N) * N + x] - height[((y + 1) % N) * N + x]);
      out[o + 2] = Math.min(255, Math.max(0, Math.round(tone[i] * 255)));
      out[o + 3] = Math.round(pore[i] * 255);
    }
  }
  return out;
}

export function crumbTexture(): DataTexture {
  const t = new DataTexture(crumbBytes(), CRUMB_SIZE, CRUMB_SIZE, RGBAFormat, UnsignedByteType);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
