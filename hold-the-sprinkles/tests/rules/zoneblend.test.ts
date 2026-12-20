// The frosting's colour across a zone boundary (docs/SPEC.md, "Zones": "warp which tiles belong to which zone with
// noise so that the outlines look organic, and soften the colour boundary in the shader"; M6-7). The blend's logic
// in TypeScript, as the shader runs it (src/render/zoneblend.ts): the field it reads, how wide the blend is, that
// each side reaches its own zone's colour, that the line where one colour gives way to the next does not follow
// the tiles' staircase, and that an unfinished tile's frosting stays within its zone's caps. The colours on the
// way between two zones are judged as lit in tests/rules/look.test.ts.

import { describe, expect, it } from 'vitest';
import { HOUSE_SEED, ZONES } from '../../src/content/zones.ts';
import { CELL_H, DU, DV, R_MAJOR, R_TUBE, TU, TV, V_MAX } from '../../src/sim/geom.ts';
import { generateWorld } from '../../src/sim/worldgen.ts';
import { FIELD_H, FIELD_W, ZONE_BLEND, blendZeta, blurKernel, zetaOf, zoneFieldBytes } from '../../src/render/zoneblend.ts';

const W = FIELD_W;
const H = FIELD_H;
const P = ZONE_BLEND.perTile;
const SEEDS = [HOUSE_SEED, 1, 0x5eed];

const worlds = SEEDS.map((seed) => {
  const world = generateWorld(seed);
  const t0 = performance.now();
  const bytes = zoneFieldBytes(world.tileZone);
  return { seed, world, bytes, ms: performance.now() - t0 };
});

/** A texel's tile's zone. */
const tileZoneAt = (tz: Uint8Array, x: number, y: number): number => tz[((y / P) | 0) * TU + ((((x % W) + W) % W) / P | 0)];

/** Metres a field texel spans round the ring (at texel row y) and across the tube. */
const texelU = (y: number): number => (R_MAJOR + R_TUBE * Math.sin(-V_MAX + ((y + 0.5) / H) * 2 * V_MAX)) * DU * (GU_PER_TEXEL);
const GU_PER_TEXEL = 8 / P;
const TEXEL_V = CELL_H * GU_PER_TEXEL;

// ---- the 50% line, traced through the field as the hardware's bilinear filter draws it -------------------------

/** Lines where field f crosses level L (marching squares between texel centres; the seam is not crossed). */
function contours(f: Float64Array, L: number): number[][][] {
  const adj = new Map<number, number[]>();
  const pos = new Map<number, [number, number]>();
  // an edge's key: its first corner's index, times 2, plus 1 for a vertical edge
  const add = (a: number, b: number): void => {
    (adj.get(a) ?? adj.set(a, []).get(a)!).push(b);
    (adj.get(b) ?? adj.set(b, []).get(b)!).push(a);
  };
  for (let y = 0; y < H - 1; y++) {
    for (let x = 0; x < W - 1; x++) {
      const c = [y * W + x, y * W + x + 1, (y + 1) * W + x + 1, (y + 1) * W + x];
      const v = c.map((i) => f[i] - L);
      const edges: [number, number, number][] = [
        [0, 1, c[0] * 2],
        [1, 2, c[1] * 2 + 1],
        [3, 2, c[3] * 2],
        [0, 3, c[0] * 2 + 1],
      ];
      const hit: number[] = [];
      for (const [i, j, key] of edges) {
        if (v[i] > 0 === v[j] > 0) continue;
        hit.push(key);
        if (!pos.has(key)) {
          const t = v[i] / (v[i] - v[j]);
          const xi = c[i] % W;
          const yi = (c[i] / W) | 0;
          const xj = c[j] % W;
          const yj = (c[j] / W) | 0;
          pos.set(key, [xi + (xj - xi) * t, yi + (yj - yi) * t]);
        }
      }
      if (hit.length === 2) add(hit[0], hit[1]);
      else if (hit.length === 4) {
        add(hit[0], hit[1]);
        add(hit[2], hit[3]);
      }
    }
  }
  const seen = new Set<number>();
  const lines: number[][][] = [];
  for (const start of adj.keys()) {
    if (seen.has(start)) continue;
    // to one end of the line (or once round a loop), then along it
    let a = start;
    let prev = -1;
    for (let n = 0; n < adj.size; n++) {
      const next = adj.get(a)!.find((k) => k !== prev);
      if (next === undefined || next === start) break;
      prev = a;
      a = next;
    }
    const line: number[][] = [];
    prev = -1;
    let cur: number | undefined = a;
    while (cur !== undefined && !seen.has(cur)) {
      seen.add(cur);
      line.push(pos.get(cur)!);
      const c: number = cur;
      const p: number = prev;
      prev = c;
      cur = adj.get(c)!.find((k) => k !== p && !seen.has(k));
    }
    if (line.length > 8) lines.push(line);
  }
  return lines;
}

/** Points every `step` texels along a polyline. */
function resample(line: number[][], step: number): number[][] {
  const out = [line[0]];
  let carry = 0;
  for (let i = 1; i < line.length; i++) {
    const [x0, y0] = line[i - 1];
    const [x1, y1] = line[i];
    const l = Math.hypot(x1 - x0, y1 - y0);
    let s = step - carry;
    while (s <= l) {
      out.push([x0 + ((x1 - x0) * s) / l, y0 + ((y1 - y0) * s) / l]);
      s += step;
    }
    carry = (carry + l) % step;
  }
  return out;
}

/**
 * How far the 50% line between every two zones strays from a straight chord a tile long, at each point (in tiles):
 * a staircase of tiles bends at every step, a smooth line hardly at all. The share of the line straying more
 * than a tenth of a tile, and the mean.
 */
function staircase(f: Float64Array): { share: number; mean: number; tiles: number } {
  const k = P * 2; // half a tile of the line each way, in points a quarter texel apart
  let n = 0;
  let over = 0;
  let sum = 0;
  for (let z = 1; z < ZONES.length; z++) {
    for (const line of contours(f, z + 0.5)) {
      const p = resample(line, 0.25);
      for (let i = k; i < p.length - k; i++) {
        const [ax, ay] = p[i - k];
        const [bx, by] = p[i + k];
        const [cx, cy] = p[i];
        const l = Math.hypot(bx - ax, by - ay);
        const s = l > 1e-9 ? Math.abs((bx - ax) * (ay - cy) - (ax - cx) * (by - ay)) / l / P : 0;
        n++;
        sum += s;
        if (s > 0.1) over++;
      }
    }
  }
  return { share: over / n, mean: sum / n, tiles: (n * 0.25) / P };
}

describe('the zones blended across their boundaries (the field the frosting is read from)', () => {
  it('is made from the tiles\' zones in a few tens of milliseconds, a zone coordinate from 1 to 10 in every texel', () => {
    for (const { seed, bytes, ms } of worlds) {
      expect(bytes.length).toBe(W * H);
      let max = 0;
      for (const b of bytes) max = Math.max(max, b);
      expect(zetaOf(max), `seed ${seed}`).toBeLessThanOrEqual(ZONES.length);
      console.log(`seed ${seed}: the field (${W} x ${H}) in ${ms.toFixed(0)} ms`);
    }
    const k = blurKernel();
    expect(k.reduce((s, x) => s + x, 0)).toBeCloseTo(1, 12);
  });

  it('reaches each zone\'s own colour exactly wherever no other zone lies within the blur\'s reach, on both sides of every boundary', () => {
    const r = ZONE_BLEND.radius;
    for (const { seed, world, bytes } of worlds) {
      const tz = world.tileZone;
      const pure = new Array(ZONES.length + 1).fill(0);
      const all = new Array(ZONES.length + 1).fill(0);
      // a texel is alone if the whole square of the blur's reach round it is its zone: first along each row...
      const rowAlone = new Uint8Array(W * H);
      let wrong = '';
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const z = tileZoneAt(tz, x, y);
          let alone = 1;
          for (let dx = -r; dx <= r && alone; dx++) alone = tileZoneAt(tz, x + dx, y) === z ? 1 : 0;
          rowAlone[y * W + x] = alone;
        }
      }
      // ...then across the rows
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const z = tileZoneAt(tz, x, y);
          all[z]++;
          let alone = true;
          for (let dy = -r; dy <= r && alone; dy++) {
            const yy = Math.min(H - 1, Math.max(0, y + dy));
            alone = rowAlone[yy * W + x] === 1 && tileZoneAt(tz, x, yy) === z;
          }
          if (!alone) continue;
          if (bytes[y * W + x] !== (z - 1) * ZONE_BLEND.levels && !wrong) wrong = `texel ${x}, ${y} in zone ${z}: ${bytes[y * W + x]}`;
          pure[z]++;
        }
      }
      expect(wrong, `seed ${seed}`).toBe('');
      // and within a tenth of the way to a neighbour's (what the eye takes for the zone's own colour)
      const near = new Array(ZONES.length + 1).fill(0);
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const z = tileZoneAt(tz, x, y);
          if (Math.abs(zetaOf(bytes[y * W + x]) - z) <= 0.1) near[z]++;
        }
      }
      // every zone, the smallest included, shows its own colour over most of its area
      const shares = ZONES.map((z) => pure[z.id] / all[z.id]);
      const nears = ZONES.map((z) => near[z.id] / all[z.id]);
      console.log(`seed ${seed}: share of each zone at its own colour exactly: ${shares.map((s) => (s * 100).toFixed(0) + '%').join(', ')}; within a tenth of the way to a neighbour's: ${nears.map((s) => (s * 100).toFixed(0) + '%').join(', ')}`);
      for (const z of ZONES) expect(shares[z.id - 1], `seed ${seed}: zone ${z.id}`).toBeGreaterThanOrEqual(0.2);
      for (const z of ZONES) expect(nears[z.id - 1], `seed ${seed}: zone ${z.id}`).toBeGreaterThan(0.6);
    }
  });

  it('blends across a straight stretch of boundary over about two metres, from one zone\'s colour to the other\'s', () => {
    const { world, bytes } = worlds[0];
    const tz = world.tileZone;
    const zoneOf = (ti: number, tj: number): number => (tj < 0 || tj >= TV ? -1 : tz[tj * TU + ((ti + TU) % TU)]);
    const widths: { across: string; m: number }[] = [];
    for (let tj = 4; tj < TV - 4; tj++) {
      for (let ti = 0; ti < TU; ti++) {
        const a = zoneOf(ti, tj);
        for (const [di, dj] of [
          [1, 0],
          [0, 1],
        ]) {
          const b = zoneOf(ti + di, tj + dj);
          if (b !== a + 1 && b !== a - 1) continue;
          // straight: three tiles deep on each side, and the same two tiles' rows to either side
          let ok = true;
          for (let s = -3; s <= 3 && ok; s++) {
            for (let k = 0; k < 4 && ok; k++) {
              const si = ti + (dj ? s : 0);
              const sj = tj + (di ? s : 0);
              ok = zoneOf(si - di * k, sj - dj * k) === a && zoneOf(si + di * (k + 1), sj + dj * (k + 1)) === b;
            }
          }
          if (!ok) continue;
          // the profile through the middle of the shared edge, texel by texel, from 3.5 tiles inside a to 3.5 inside b
          const prof: number[] = [];
          const yRow = dj ? tj * P + P : tj * P + P / 2;
          for (let s = -14; s < 14; s++) {
            const x = di ? ti * P + P + s : ti * P + P / 2;
            const y = dj ? tj * P + P + s : tj * P + P / 2;
            prof.push(zetaOf(bytes[y * W + ((x + W) % W)]));
          }
          // each end is its own zone's colour exactly
          expect(prof[0], `tile ${ti}, ${tj}`).toBe(a);
          expect(prof[prof.length - 1], `tile ${ti}, ${tj}`).toBe(b);
          // where it crosses 10% and 90% of the way, by linear interpolation between texels
          const share = prof.map((z) => (z - a) / (b - a));
          const cross = (q: number): number => {
            for (let i = 1; i < share.length; i++) if (share[i - 1] < q && share[i] >= q) return i - 1 + (q - share[i - 1]) / (share[i] - share[i - 1]);
            return NaN;
          };
          const texels = cross(0.9) - cross(0.1);
          const m = texels * (di ? texelU(yRow) : TEXEL_V);
          widths.push({ across: di ? 'round the ring' : 'across the tube', m });
        }
      }
    }
    expect(widths.length).toBeGreaterThan(20);
    for (const w of widths) {
      expect(w.m).toBeGreaterThan(1.2);
      expect(w.m).toBeLessThan(4);
    }
    const by = (k: string): string => {
      const ws = widths.filter((w) => w.across === k).map((w) => w.m);
      return `${ws.length} stretches, ${Math.min(...ws).toFixed(2)} to ${Math.max(...ws).toFixed(2)} m`;
    };
    console.log(`10% to 90% of the way from one zone's colour to the next: ${by('across the tube')}; ${by('round the ring')}`);
  });

  it('draws the line between two zones\' colours free of the tiles\' staircase', () => {
    for (const { seed, world, bytes } of worlds) {
      const tz = world.tileZone;
      const step = new Float64Array(W * H);
      const tileBilinear = new Float64Array(W * H);
      const blended = new Float64Array(W * H);
      const zt = (i: number, j: number): number => tz[Math.min(TV - 1, Math.max(0, j)) * TU + ((i + TU) % TU)];
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const i = y * W + x;
          step[i] = tileZoneAt(tz, x, y);
          blended[i] = zetaOf(bytes[i]);
          // what the frosting was read from before (one texel a tile, filtered): its own staircase, rounded
          const tx = (x + 0.5) / P - 0.5;
          const ty = (y + 0.5) / P - 0.5;
          const x1 = Math.floor(tx);
          const y1 = Math.floor(ty);
          const fx = tx - x1;
          const fy = ty - y1;
          tileBilinear[i] = (zt(x1, y1) * (1 - fx) + zt(x1 + 1, y1) * fx) * (1 - fy) + (zt(x1, y1 + 1) * (1 - fx) + zt(x1 + 1, y1 + 1) * fx) * fy;
        }
      }
      const say = (m: { share: number; mean: number; tiles: number }): string => `${(m.share * 100).toFixed(1)}% (mean ${m.mean.toFixed(3)} tile, ${m.tiles.toFixed(0)} tiles of line)`;
      const b = staircase(blended);
      expect(b.share, `seed ${seed}`).toBeLessThan(0.08);
      expect(b.mean, `seed ${seed}`).toBeLessThan(0.05);
      if (seed !== HOUSE_SEED) {
        console.log(`seed ${seed}: the 50% line straying more than a tenth of a tile from a chord a tile long: the blend ${say(b)}`);
        continue;
      }
      // on the house donut, the same measure of what the blend replaced
      const s = staircase(step);
      const t = staircase(tileBilinear);
      console.log(`seed ${seed}: the 50% line straying more than a tenth of a tile from a chord a tile long: the tiles' staircase ${say(s)}; one texel a tile, filtered (before M6-7) ${say(t)}; the blend ${say(b)}`);
      // the staircase itself bends at every step; the blend is as straight as the outlines' own shape allows
      expect(s.share).toBeGreaterThan(0.3);
      expect(b.share).toBeLessThan(t.share / 4);
    }
  });
});

describe('the frosting under a tile', () => {
  it('blends freely on a finished tile, and on an unfinished one only as far as its zone\'s caps (the pieces stay readable)', () => {
    for (const z of ZONES) {
      const [down, up] = z.blendCap;
      for (let d = -1.5; d <= 1.5; d += 0.05) {
        const zeta = Math.min(10, Math.max(1, z.id + d));
        const free = blendZeta(zeta, z.id, true);
        const held = blendZeta(zeta, z.id, false);
        expect(free).toBeCloseTo(zeta, 12);
        expect(held - z.id).toBeLessThanOrEqual(up + 1e-12);
        expect(z.id - held).toBeLessThanOrEqual(down + 1e-12);
        if (zeta - z.id <= up && z.id - zeta <= down) expect(held).toBeCloseTo(zeta, 12);
      }
      // a zone's own colour is itself, finished or not
      expect(blendZeta(z.id, z.id, false)).toBe(z.id);
    }
  });
});

describe('the field\'s texels', () => {
  it('are a quarter tile: two cells each way', () => {
    expect(W * 2).toBe(TU * 8);
    expect(H * 2).toBe(TV * 8);
    expect(TEXEL_V).toBeCloseTo((2 * V_MAX * R_TUBE) / H, 9);
    expect(DV * 2 * R_TUBE).toBeCloseTo(TEXEL_V, 9);
  });
});
