// Terrain unit tests: codec, real-data sanity heights, flatten zones, water, throughput and the
// CDLOD crack-free invariants. Run: npx vitest run src/world/terrain
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { inflate, decodeTerrain, decodeTerrainAsync } from './codec.js';
import { rasterizePolygon } from './zones.js';
import { buildWaterMasks, conformCoast } from './heightfield.js';
import { jobDetailTexture, jobDetailTextures, jobCanopyTexture, jobGrassTexture, jobPrepare, CANOPY_SHADOW_ELEVATIONS, packRGBA4 } from './jobs.js';
import {
  gridFunctionsGLSL,
  NODE_TEX_W,
  VERTEX_PARS,
  VERTEX_MAIN,
  FRAGMENT_PARS,
  DETAIL_LAYERS,
  TERRAIN_SAMPLERS,
  TYPICAL_EXTERNAL_SAMPLERS,
  samplerPlan,
} from './shaders.js';
import { ATLAS_GUTTER, atlasLayout, buildHeightAtlas, composeLayers, halfFloor, halfToFloat } from './atlas.js';
import { jobUrbanTexture, URBAN_TILE_M } from './urban.js';
import { BC1_PAD, compressImageBC1, decodeBC1, downsampleRGBA, encodeBC1 } from './bc1.js';
import { RGTC_PAD, compressShadingRGTC, decodeBC5, encodeBC5 } from './rgtc.js';
import { loadTerrainData, polygonSignedDistance, bakeFlattenZones } from './heightfield.js';
import { buildBoundsPyramids, nodeBounds, computeShadingMap } from './prep.js';
import { createLodSelector, morphVertex, LOD_DEFAULTS } from './cdlod.js';
import { LOD_QUALITY } from './mesh.js';
import { latLonToLocal } from '../../core/geo.js';
import { FLATTEN_ZONES } from '../airports/flatten.js';

const DATA = fileURLToPath(new URL('../../../public/data/', import.meta.url));
const hasData = existsSync(DATA + 'terrain.bin');
const local = (lat, lon) => latLonToLocal(lat, lon);

describe('inflate', () => {
  it('round-trips zlib streams of every block type', () => {
    const rnd = (n, seed) => {
      const a = new Uint8Array(n);
      let s = seed;
      for (let i = 0; i < n; i++) {
        s = (s * 1103515245 + 12345) >>> 0;
        a[i] = s >>> 24;
      }
      return a;
    };
    const text = new TextEncoder().encode('the quick brown fog rolls through the golden gate '.repeat(500));
    const smooth = new Uint8Array(200000).map((_, i) => (Math.sin(i / 50) * 40 + 128) | 0);
    for (const src of [new Uint8Array(0), rnd(70000, 1), text, smooth, rnd(10, 7)]) {
      for (const level of [0, 1, 6, 9]) {
        const z = deflateSync(src, { level });
        const out = inflate(new Uint8Array(z.buffer, z.byteOffset, z.length));
        expect(out.length).toBe(src.length);
        expect(Buffer.from(out).equals(Buffer.from(src))).toBe(true);
      }
    }
  });
});

describe('flatten-zone rasterisation', () => {
  const poly = [[0, 0], [400, 30], [520, 260], [300, 420], [260, 200], [40, 330], [-60, 120]]; // concave
  it('matches the brute-force signed distance (inside + band)', () => {
    const r = { x0: -200, z0: -150, dx: 7, dz: 9, W: 140, H: 90 };
    const seen = new Map();
    rasterizePolygon(poly, r, 60, (i, j, d) => seen.set(j * r.W + i, d));
    for (let j = 0; j < r.H; j++) {
      for (let i = 0; i < r.W; i++) {
        const x = r.x0 + (i + 0.5) * r.dx;
        const z = r.z0 + (j + 0.5) * r.dz;
        const sd = polygonSignedDistance(poly, x, z);
        const got = seen.get(j * r.W + i);
        if (sd < 0) expect(got).toBe(-1);
        else if (sd < 60 - 1e-6) expect(got).toBeCloseTo(sd, 6);
        else expect(got).toBeUndefined();
      }
    }
  });

  it('packs land cover into RGBA4 (R in the top nibble, rounded, water contour preserved)', () => {
    const src = new Uint8Array([255, 0, 128, 17, 0, 255, 8, 9, 127, 128, 246, 247]);
    const p = packRGBA4(src);
    expect(p).toBeInstanceOf(Uint16Array);
    expect(p.length).toBe(3);
    const un = (v, k) => ((v >> (12 - 4 * k)) & 15) / 15;
    for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) expect(Math.abs(un(p[i], k) - src[i * 4 + k] / 255)).toBeLessThanOrEqual(1 / 30 + 1e-9);
    expect(un(p[0], 0)).toBe(1); // full water stays exactly 1, land exactly 0
    expect(un(p[1], 0)).toBe(0);
  });

  it('forces flatten zones dry in the water masks', () => {
    const W = 50;
    const data = new Uint8Array(W * W * 4);
    for (let i = 0; i < W * W; i++) data[i * 4] = 255; // all water
    const [m] = buildWaterMasks([{ width: W, height: W, data, bounds: { minX: 0, maxX: 500, minZ: 0, maxZ: 500 } }], [
      { polygon: [[100, 100], [300, 100], [300, 300], [100, 300]], height: 3 },
    ]);
    expect(m.mask[25 * W + 25]).toBe(255 * 0); // centre of the zone: dry
    expect(m.mask[20 * W + 20]).toBe(0);
    expect(m.mask[5 * W + 5]).toBe(255); // far outside: water
  });
});

describe('detail texture + shader generation', () => {
  it('is deterministic, tileable and mean-centred', () => {
    const a = jobDetailTexture(64);
    const b = jobDetailTexture(64);
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true);
    const mean = [0, 0, 0, 0];
    for (let i = 0; i < 64 * 64; i++) for (let c = 0; c < 4; c++) mean[c] += a[i * 4 + c] / (64 * 64 * 255);
    for (const c of [0, 2, 3]) expect(Math.abs(mean[c] - 0.5)).toBeLessThan(0.08);
    // tileable: the jump across the wrap is no bigger than typical neighbour steps
    const step = (x0, y0, x1, y1, c) => Math.abs(a[(y0 * 64 + x0) * 4 + c] - a[(y1 * 64 + x1) * 4 + c]);
    for (const c of [0, 2, 3]) {
      let inner = 0;
      let wrap = 0;
      for (let y = 0; y < 64; y++) {
        inner += step(31, y, 32, y, c);
        wrap += step(63, y, 0, y, c);
      }
      expect(wrap).toBeLessThan(inner * 2.5 + 64);
    }
  });

  it('canopy + grass textures: closed irregular canopy, mean-centred slopes (flat at a distance)', () => {
    for (const t of [jobCanopyTexture(256), jobGrassTexture(256)]) {
      const n = t.size * t.size;
      let sx = 0;
      let sz = 0;
      for (let i = 0; i < n; i++) {
        sx += t.data[i * 4 + 2] / 255;
        sz += t.data[i * 4 + 3] / 255;
      }
      expect(Math.abs(sx / n - 0.5)).toBeLessThan(0.01);
      expect(Math.abs(sz / n - 0.5)).toBeLessThan(0.01);
    }
    const c = jobCanopyTexture(256);
    let covered = 0;
    let mean = 0;
    const sizes = new Set();
    for (let i = 0; i < 256 * 256; i++) {
      const h = c.data[i * 4] / 255;
      mean += h;
      if (h > 0.25) covered++; // crowns (the understorey in the gaps stays below ~0.2)
      sizes.add(c.data[i * 4 + 1]);
    }
    expect(Math.abs(mean / 65536 - c.meanHeight)).toBeLessThan(1e-6);
    // mostly closed, but with gaps / clearings (not a uniform field of discs)
    expect(covered / 65536).toBeGreaterThan(0.65);
    expect(covered / 65536).toBeLessThan(0.95);
    expect(sizes.size).toBeGreaterThan(50); // per-crown tones vary
    // mean cast-shadow table (divided out by the shader): long shadows at a low sun, none overhead
    const sm = Array.from(c.shadowMean);
    expect(sm.length).toBe(CANOPY_SHADOW_ELEVATIONS.length);
    for (let i = 1; i < sm.length; i++) expect(sm[i]).toBeLessThanOrEqual(sm[i - 1] + 1e-6);
    expect(sm[0]).toBeGreaterThan(0.2);
    expect(sm[0]).toBeLessThan(0.7);
    expect(sm[sm.length - 1]).toBeLessThan(0.01);
  });

  it('GLSL smoothstep calls have ordered edges (edge0 < edge1; GLSL leaves the rest undefined)', () => {
    const src = [VERTEX_PARS, VERTEX_MAIN, FRAGMENT_PARS, gridFunctionsGLSL(3, { withHeight: true, withShading: true })].join('\n');
    let n = 0;
    for (const m of src.matchAll(/\b(smoothstep|tBelow)\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,/g)) {
      n++;
      expect(Number(m[2]), m[0]).toBeLessThan(Number(m[3]));
    }
    expect(n).toBeGreaterThan(20);
    // every smoothstep has literal edges (or is the tBelow helper itself), so the check above is complete
    const all = [...src.matchAll(/\bsmoothstep\(([^,]+),([^,]+),/g)].filter((m) => !/^\s*-?[\d.]+\s*$/.test(m[1]) || !/^\s*-?[\d.]+\s*$/.test(m[2]));
    expect(all.map((m) => m[0])).toEqual(['smoothstep(lo, hi,']);
  });

  it("photo calibration: the shader's tInvACES is the exact inverse of three's ACESFilmicToneMapping", async () => {
    const { ShaderChunk } = await import('three');
    // column-major GLSL mat3 literals -> (m, v) => m * v
    const mats = (src, re) => [...src.matchAll(re)].map((m) => m[1].split(',').map(Number));
    const mul = (m, v) => [0, 1, 2].map((r) => m[r] * v[0] + m[3 + r] * v[1] + m[6 + r] * v[2]);
    const aces = ShaderChunk.tonemapping_pars_fragment;
    const vecs = [...aces.slice(aces.indexOf('vec3 ACESFilmicToneMapping')).matchAll(/vec3\(\s*([-\d.]+),\s*([-\d.]+),\s*([-\d.]+)\s*\)/g)]
      .slice(0, 6)
      .map((m) => [Number(m[1]), Number(m[2]), Number(m[3])]);
    const IN = vecs.slice(0, 3).flat();
    const OUT = vecs.slice(3, 6).flat();
    const rrt = (v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
    const toneMap = (c) => mul(OUT, mul(IN, c.map((x) => x / 0.6)).map(rrt)).map((x) => Math.min(1, Math.max(0, x)));
    const [OUT_INV, IN_INV] = mats(FRAGMENT_PARS, /const mat3 \w+_INV = mat3\(([^)]*)\)/g);
    expect(OUT_INV?.length).toBe(9);
    expect(IN_INV?.length).toBe(9);
    const inv = (c) => {
      const y = mul(OUT_INV, c).map((x) => Math.min(0.985, Math.max(0, x)));
      const v = y.map((q) => {
        const A = 1 - 0.983729 * q;
        const B = 0.0245786 - 0.432951 * q;
        const C = -(0.000090537 + 0.238081 * q);
        return (-B + Math.sqrt(Math.max(B * B - 4 * A * C, 0))) / (2 * A);
      });
      return mul(IN_INV, v).map((x) => Math.max(x, 0) * 0.6);
    };
    // greys and typical imagery colours (woods, dry grass, roofs, water, sand) round-trip
    for (const c of [[0.02, 0.02, 0.02], [0.18, 0.18, 0.18], [0.6, 0.6, 0.6], [0.064, 0.07, 0.041], [0.21, 0.16, 0.088], [0.45, 0.4, 0.35], [0.05, 0.1, 0.1], [0.55, 0.47, 0.33]]) {
      const back = toneMap(inv(c));
      for (let k = 0; k < 3; k++) expect(back[k]).toBeCloseTo(c[k], 3);
    }
  });

  it('conformCoast: low water under the sea, land above it, lakes and hills untouched, idempotent', () => {
    const W = 40;
    const grid = { minX: 0, minZ: 0, spacing: 10, width: W, height: W, data: new Float32Array(W * W) };
    // west half water (mask 255), east half land (0); heights: a 1 m pond-like flat, a -0.2 m beach,
    // a 12 m hill and a 5 m "lake" on the water side
    const mask = new Uint8Array(W * W);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) mask[j * W + i] = i < 20 ? 255 : 0;
    const set = (i, j, h) => (grid.data[j * W + i] = h);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) set(i, j, i < 20 ? 1.0 : -0.2);
    set(5, 5, 5); // lake surface above +3 m: left alone
    set(30, 30, 12);
    const masks = [{ width: W, height: W, mask, bounds: { minX: 0, maxX: 400, minZ: 0, maxZ: 400 } }];
    const r = conformCoast([grid], masks);
    expect(r.lowered).toBeGreaterThan(0);
    expect(r.lifted).toBeGreaterThan(0);
    expect(grid.data[10 * W + 5]).toBeLessThanOrEqual(-0.3); // wet ground pushed under the sea
    expect(grid.data[5 * W + 5]).toBe(5);
    expect(grid.data[10 * W + 35]).toBeGreaterThanOrEqual(0.4); // low land lifted above it
    expect(grid.data[30 * W + 30]).toBe(12);
    const copy = grid.data.slice();
    expect(conformCoast([grid], masks)).toEqual({ lowered: 0, lifted: 0 });
    expect(grid.data).toEqual(copy);
  });

  it('golden hour: the straw hue floor eases from ~36 deg (day) to ~26 deg (sun low), off at night', async () => {
    const THREE = await import('three');
    const { updateLighting, STRAW_HUE } = await import('./index.js');
    const u = {
      uInvTone: { value: 0 },
      uStraw: { value: 0 },
      uStrawHue: { value: 0 },
      uWB: { value: new THREE.Vector3() },
      uSunShare: { value: 0 },
      uSunXZ: { value: new THREE.Vector3() },
      uCanopyShadowMean: { value: 0 },
    };
    const env = (elev, night) => ({
      nightFactor: night,
      sunElevation: elev,
      sun: { color: new THREE.Color(1, 0.75, 0.5), intensity: 3, visible: true },
      hemi: { color: new THREE.Color(0.6, 0.7, 0.9), intensity: 1 },
      sunDirection: new THREE.Vector3(0.6, Math.sin((elev * Math.PI) / 180), 0.4),
    });
    updateLighting(u, { env: env(55, 0) });
    expect(u.uStrawHue.value).toBeCloseTo(STRAW_HUE.day, 5);
    expect(u.uStraw.value).toBe(1);
    updateLighting(u, { env: env(3, 0) });
    expect(u.uStrawHue.value).toBeCloseTo(STRAW_HUE.low, 5); // golden light keeps the hills warm
    expect(u.uWB.value.toArray()).toEqual([1, 1, 1]); // and is not white-balanced away
    updateLighting(u, { env: env(12, 0) });
    expect(u.uStrawHue.value).toBeGreaterThan(STRAW_HUE.low);
    expect(u.uStrawHue.value).toBeLessThan(STRAW_HUE.day);
    updateLighting(u, { env: env(-12, 1) });
    expect(u.uStraw.value).toBe(0);
    // the floors in degrees of hue (green share of red - blue x 60): ~36 by day, ~26 with the sun low
    expect(STRAW_HUE.day * 60).toBeCloseTo(36, 0);
    expect(STRAW_HUE.low * 60).toBeGreaterThan(24);
    expect(STRAW_HUE.low * 60).toBeLessThan(28);
  });

  it('generates the composite for 1..3 grids', () => {
    for (const n of [1, 2, 3]) {
      const g = gridFunctionsGLSL(n, { withHeight: true, withShading: true });
      expect(g).toContain('float terrainHeight(vec2 p)');
      expect(g).toContain('vec4 terrainShading(vec2 p, vec2 dpx, vec2 dpy)');
      expect(g.match(/texelFetch/g).length).toBe(4 * n);
      expect(g.match(/tShadeFetch\(\(/g).length).toBe(n); // ONE shading atlas, one lookup per tile
      expect(preprocess(g).match(/textureGrad\(tN,/g).length).toBe(1); // RGBA8: one fetch
      expect(preprocess(`#define TERRAIN_SHADING_RG\n${g}`).match(/textureGrad\(tN,/g).length).toBe(2); // RGTC2: 2 layers
      expect(gridFunctionsGLSL(n, { withHeight: true })).not.toMatch(/tN/); // the vertex stage never samples it
    }
    expect(NODE_TEX_W % 2).toBe(0);
  });

  it('urban cells: mean-centred offsets + brightness, crisp small cells, no seams or lattice', () => {
    for (const size of [256, 512]) {
      const u = jobUrbanTexture(size);
      const S = u.size;
      const ch = (c) => {
        let m = 0;
        let v = 0;
        for (let i = 0; i < S * S; i++) m += u.data[i * 4 + c] / 255;
        m /= S * S;
        for (let i = 0; i < S * S; i++) v += (u.data[i * 4 + c] / 255 - m) ** 2;
        return { mean: m, std: Math.sqrt(v / (S * S)) };
      };
      // offsets: no drift of the imagery (mean 0), spread over the whole range (uniform: std 0.29)
      for (const c of [0, 1]) {
        expect(Math.abs(ch(c).mean - 0.5)).toBeLessThan(0.004);
        expect(ch(c).std).toBeGreaterThan(0.22);
      }
      // brightness: mean-preserving
      expect(Math.abs(ch(2).mean - 0.5)).toBeLessThan(0.004);
      expect(ch(2).std).toBeGreaterThan(0.15);
      // crisp cells of metres, not texels or blocks: share of neighbours in another cell (wrapping)
      let edges = 0;
      let wrapEdges = 0;
      const id = (x, y) => {
        const o = (((y + S) % S) * S + ((x + S) % S)) * 4;
        return u.data[o] * 65536 + u.data[o + 1] * 256 + u.data[o + 2];
      };
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) edges += id(x, y) !== id(x + 1, y);
      for (let y = 0; y < S; y++) wrapEdges += id(S - 1, y) !== id(0, y);
      const edgeShare = edges / (S * S);
      const metresPerTexel = URBAN_TILE_M / S;
      const meanCellWidth = metresPerTexel / edgeShare; // m between cell edges along a row
      expect(meanCellWidth).toBeGreaterThan(1.5);
      expect(meanCellWidth).toBeLessThan(8);
      // the tile seam is no different from any other column (cells wrap around it)
      expect(wrapEdges / S).toBeLessThan(edgeShare * 1.6);
      // no row / column bias (a lattice or seam would show as stripes repeating every tile: a row along
      // one shared edge or cell would sit near 0 or 1; random cells of up to 24 m keep it within ~0.2)
      for (let k = 0; k < S; k++) {
        let row = 0;
        let col = 0;
        for (let j = 0; j < S; j++) {
          row += u.data[(k * S + j) * 4] / 255;
          col += u.data[(j * S + k) * 4 + 1] / 255;
        }
        expect(Math.abs(row / S - 0.5)).toBeLessThan(0.3);
        expect(Math.abs(col / S - 0.5)).toBeLessThan(0.3);
      }
    }
  });

  it('detail, canopy, grass and urban are the layers of one array texture (one texture unit)', () => {
    const d = jobDetailTextures(64);
    const n = 64 * 64 * 4;
    expect(d.depth).toBe(4);
    expect(d.data.length).toBe(4 * n);
    const layer = (k) => Buffer.from(d.data.subarray(k * n, (k + 1) * n));
    expect(layer(DETAIL_LAYERS.detail).equals(Buffer.from(jobDetailTexture(64)))).toBe(true);
    expect(layer(DETAIL_LAYERS.canopy).equals(Buffer.from(jobCanopyTexture(64).data))).toBe(true);
    expect(layer(DETAIL_LAYERS.grass).equals(Buffer.from(jobGrassTexture(64).data))).toBe(true);
    expect(layer(DETAIL_LAYERS.urban).equals(Buffer.from(jobUrbanTexture(64).data))).toBe(true);
    expect(d.canopyShadowMean.length).toBe(CANOPY_SHADOW_ELEVATIONS.length);
  });
});

describe('texture atlases (texture-unit budget)', () => {
  it('halfFloor: the largest half-float <= v (GPU heights never above the CPU ones)', () => {
    let s = 3;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    const vals = [0, -0, 1e-9, -1e-9, 0.5, 0.4, -0.3, 3.85, 783.4, -114.8, -3000, 1287.5, 6e-5, -6e-5];
    for (let i = 0; i < 20000; i++) vals.push((rnd() - 0.3) * (rnd() < 0.5 ? 8 : 4000));
    for (const v0 of vals) {
      const v = Math.fround(v0);
      const h = halfFloor(v);
      expect(halfToFloat(h)).toBeLessThanOrEqual(v);
      const up = h & 0x8000 ? (h === 0x8000 ? 1 : h - 1) : h + 1; // next half toward +Infinity
      expect(halfToFloat(up)).toBeGreaterThan(v);
    }
    // precision where it matters: <= 2 mm on airfields / beaches, <= 0.5 m on the highest summit
    expect(3.85 - halfToFloat(halfFloor(3.85))).toBeLessThan(0.002);
    expect(1287.5 - halfToFloat(halfFloor(1287.4))).toBeLessThanOrEqual(1);
  });

  it('packs every grid into one atlas: tiles + gutters do not overlap, fit 4096, edges replicated', () => {
    const dims = [[1683, 2890], [1624, 1892], [1024, 1024]]; // terrain.bin's grids
    const L = atlasLayout(dims, ATLAS_GUTTER, 4096);
    expect(L.width).toBeLessThanOrEqual(4096);
    expect(L.height).toBeLessThanOrEqual(4096);
    const g = ATLAS_GUTTER;
    const boxes = L.tiles.map((t) => [t.x - g, t.y - g, t.x + t.w + g, t.y + t.h + g]);
    for (const [x0, y0, x1, y1] of boxes) {
      expect(x0).toBeGreaterThanOrEqual(0);
      expect(y0).toBeGreaterThanOrEqual(0);
      expect(x1).toBeLessThanOrEqual(L.width);
      expect(y1).toBeLessThanOrEqual(L.height);
    }
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const [a, b] = [boxes[i], boxes[j]];
        expect(Math.min(a[2], b[2]) > Math.max(a[0], b[0]) && Math.min(a[3], b[3]) > Math.max(a[1], b[1])).toBe(false);
      }
    // jobPrepare on small synthetic grids: tiles hold each grid's shading map / half heights exactly,
    // gutters repeat the edge texels (clamp-to-edge inside the atlas)
    const mk = (W, H, sp, x0, f) => ({ name: `g${sp}`, minX: x0, minZ: x0, spacing: sp, width: W, height: H, data: Float32Array.from({ length: W * H }, (_, i) => f(i % W, (i / W) | 0)) });
    const grids = [mk(40, 30, 10, 0, (x, y) => 3 + Math.sin(x / 5) * 20 + y * 0.37), mk(30, 50, 30, -300, (x, y) => -8 + x * y * 0.05), mk(20, 20, 240, -2400, (x, y) => (x - y) * 4.1)];
    const prep = jobPrepare(grids.map((gr) => ({ ...gr, data: gr.data.slice() })), null, { maxSize: 4096 });
    const { layout } = prep;
    expect(prep.heights.length).toBe(layout.width * layout.height);
    expect(prep.shading.length).toBe(layout.width * layout.height * 4);
    grids.forEach((gr, k) => {
      const t = layout.tiles[k];
      const sm = computeShadingMap(gr);
      for (const [i, j] of [[0, 0], [gr.width - 1, 0], [5, 7], [gr.width - 1, gr.height - 1], [0, gr.height - 1]]) {
        expect(prep.heights[(t.y + j) * layout.width + t.x + i]).toBe(halfFloor(gr.data[j * gr.width + i]));
        for (let c = 0; c < 4; c++) expect(prep.shading[((t.y + j) * layout.width + t.x + i) * 4 + c]).toBe(sm[(j * gr.width + i) * 4 + c]);
      }
      // gutter: g texels left of the first column / below the last row repeat the edge
      for (let c = 0; c < 4; c++) {
        expect(prep.shading[((t.y + 3) * layout.width + t.x - g) * 4 + c]).toBe(sm[(3 * gr.width) * 4 + c]);
        expect(prep.shading[((t.y + gr.height - 1 + g) * layout.width + t.x + 2) * 4 + c]).toBe(sm[((gr.height - 1) * gr.width + 2) * 4 + c]);
      }
    });
    // land-cover layers: padded with the raster's own edge texels
    const lc = composeLayers([{ width: 3, height: 2, data: new Uint16Array([1, 2, 3, 4, 5, 6]) }, null, { width: 2, height: 3, data: new Uint16Array([7, 8, 9, 10, 11, 12]) }], 1);
    expect([lc.width, lc.height, lc.depth]).toEqual([3, 3, 3]);
    expect(Array.from(lc.data)).toEqual([1, 2, 3, 4, 5, 6, 4, 5, 6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 7, 8, 8, 9, 10, 10, 11, 12, 12]);
    expect(lc.scale[0]).toEqual([1, 2 / 3]);
    expect(lc.scale[2]).toEqual([2 / 3, 1]);
  });

  it('the terrain program fits 16 texture units next to fog, IBL, BRDF LUT and a shadow map', async () => {
    const THREE = await import('three');
    const { createTerrainMaterial, externalSamplers } = await import('./material.js');
    // env replaces the fog chunks with its own (4 samplers, in a uniform struct)
    const saved = { v: THREE.ShaderChunk.fog_pars_vertex, f: THREE.ShaderChunk.fog_pars_fragment };
    const envFog = 'struct EnvFog { float enabled; sampler2D lut; sampler2D field; sampler2D noise; vec4 rect; sampler2D cloudMap; };\nuniform EnvFog envFog;\nvec3 envSkyLUT(sampler2D lut, vec3 d) { return d; }';
    THREE.ShaderChunk.fog_pars_vertex = envFog;
    THREE.ShaderChunk.fog_pars_fragment = envFog;
    try {
      const compile = (maxTextures, params = {}) => {
        const mat = createTerrainMaterial({}, 3);
        const shader = {
          uniforms: {},
          vertexShader: '#include <common>\n#include <beginnormal_vertex>\n#include <begin_vertex>\n',
          fragmentShader: ['common', 'map_fragment', 'roughnessmap_fragment', 'normal_fragment_begin', 'emissivemap_fragment', 'aomap_fragment', 'opaque_fragment'].map((c) => `#include <${c}>`).join('\n'),
          fog: true,
          envMap: true,
          shadowMapEnabled: true,
          numDirLightShadows: 1,
          ...params,
        };
        mat.onBeforeCompile(shader, { capabilities: { maxTextures } });
        const used = (src) => {
          const code = preprocess(src);
          const decl = [...code.matchAll(/uniform\s+(?:(?:highp|mediump|lowp)\s+)?(sampler\w+)\s+(\w+)\s*;/g)].map((m) => m[2]);
          const body = code.replace(/uniform\s+[^;]*;/g, '');
          // every sampler the code references is declared (a compiled-out map leaves no reference)
          for (const name of ['tNodes', 'tH', 'tN', 'tLc', 'tImgHi', 'tImgBase', 'tImgFar', 'tDet']) if (new RegExp(`\\b${name}\\b`).test(body)) expect(decl, name).toContain(name);
          return decl.filter((n) => new RegExp(`\\b${n}\\b`).test(body));
        };
        const vertex = used(shader.vertexShader);
        const fragment = used(shader.fragmentShader);
        return { vertex, fragment, all: new Set([...vertex, ...fragment]), external: externalSamplers(shader), plan: mat.userData.samplerPlan };
      };
      const full = compile(16);
      expect(full.external).toBe(TYPICAL_EXTERNAL_SAMPLERS); // 4 fog + envMap + dfgLUT + 1 shadow map
      expect(full.plan.defines).toEqual([]);
      expect([...full.all].sort()).toEqual(['tDet', 'tH', 'tImgBase', 'tImgFar', 'tImgHi', 'tLc', 'tN', 'tNodes']);
      expect(full.vertex.sort()).toEqual([...TERRAIN_SAMPLERS.vertex].sort());
      expect(full.fragment.sort()).toEqual([...TERRAIN_SAMPLERS.fragment].sort());
      // D3D11 / Metal: 16 per stage, and three warns when a program's units exceed MAX_TEXTURE_IMAGE_UNITS
      expect(full.fragment.length + full.external).toBeLessThanOrEqual(16);
      expect(full.all.size + full.external).toBeLessThanOrEqual(16);
      // fewer units (or more shadow maps / fog maps): optional maps are compiled out until it fits
      const r14 = compile(14);
      expect(r14.plan.defines).toEqual(['TERRAIN_NO_FAR_MAP']);
      expect(r14.all.has('tImgFar')).toBe(false);
      expect(r14.all.size + r14.external).toBeLessThanOrEqual(14);
      const r13 = compile(16, { numSpotLightShadows: 2, numSpotLightMaps: 1 });
      expect(r13.external).toBe(10);
      expect(r13.plan.defines).toEqual(['TERRAIN_NO_FAR_MAP', 'TERRAIN_NO_DETAIL']);
      expect(r13.all.size + r13.external).toBeLessThanOrEqual(16);
      expect(samplerPlan(16, TYPICAL_EXTERNAL_SAMPLERS).units).toBe(15);
      // the RGTC2 shading atlas (a 2-layer array) is still ONE unit, declared alike in both stages
      const rg = (() => {
        const mat = createTerrainMaterial({ tN: { value: { isCompressedArrayTexture: true } } }, 3);
        const shader = {
          uniforms: {},
          vertexShader: '#include <common>\n#include <beginnormal_vertex>\n#include <begin_vertex>\n',
          fragmentShader: ['common', 'map_fragment'].map((c) => `#include <${c}>`).join('\n'),
          fog: true,
          envMap: true,
          shadowMapEnabled: true,
          numDirLightShadows: 1,
        };
        mat.onBeforeCompile(shader, { capabilities: { maxTextures: 16 } });
        return { vs: preprocess(shader.vertexShader), fs: preprocess(shader.fragmentShader), key: mat.customProgramCacheKey() };
      })();
      for (const src of [rg.vs, rg.fs]) {
        expect(src).toMatch(/uniform sampler2DArray tN;/);
        expect(src).not.toMatch(/uniform sampler2D tN;/);
      }
      expect(rg.key).toMatch(/-rg$/);
    } finally {
      THREE.ShaderChunk.fog_pars_vertex = saved.v;
      THREE.ShaderChunk.fog_pars_fragment = saved.f;
    }
  });
});

describe('BC1 imagery compression (GPU memory)', () => {
  const psnr = (a, b, W, H, w = W, h = H) => {
    let se = 0;
    let n = 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        for (let c = 0; c < 3; c++) {
          const d = a[(y * W + x) * 4 + c] - b[(y * W + x) * 4 + c];
          se += d * d;
          n++;
        }
    return se ? 10 * Math.log10((255 * 255 * n) / se) : Infinity;
  };
  const image = (W, H, f) => {
    const out = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const [r, g, b] = f(x, y);
        out.set([r, g, b, 255], (y * W + x) * 4);
      }
    return out;
  };

  it('every block is in 4-colour mode (c0 > c1: never the 3-colour mode with its black entry)', () => {
    let s = 9;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    // noise, flat colours (incl. black / white / grey), soft gradients, two-colour edges
    const W = 64;
    const img = image(W, W, (x, y) => {
      const q = ((x >> 4) + 4 * (y >> 4)) % 4;
      if (q === 0) return [rnd() * 255, rnd() * 255, rnd() * 255];
      if (q === 1) return [(x >> 2) * 17 % 256, 0, 255 - ((y >> 2) * 13) % 256];
      if (q === 2) return [x * 4, y * 4, 128];
      return x % 8 < 4 ? [12, 80, 30] : [230, 220, 200];
    });
    const enc = encodeBC1(img, W, W);
    expect(enc.length).toBe((W / 4) * (W / 4) * 8);
    for (let b = 0; b < enc.length; b += 8) {
      const c0 = enc[b] | (enc[b + 1] << 8);
      const c1 = enc[b + 2] | (enc[b + 3] << 8);
      const bits = enc[b + 4] | (enc[b + 5] << 8) | (enc[b + 6] << 16) | (enc[b + 7] << 24);
      // c0 == c1 is allowed only with all indices 0 (decodes as c0 in either mode)
      expect(c0 > c1 || (c0 === c1 && bits === 0)).toBe(true);
    }
    // quality outside the pure-noise cells (random RGB has no colour line to fit: format check only)
    const dec = decodeBC1(enc, W, W);
    const keep = (a) => a.map((v, i) => ((((i >> 2) % W) >> 4) + 4 * ((((i >> 2) / W) | 0) >> 4)) % 4 === 0 ? 0 : v);
    expect(psnr(keep(img), keep(dec), W, W)).toBeGreaterThan(32);
  });

  it('flat colours are near-exact, smooth imagery-like gradients high quality', () => {
    const W = 32;
    for (const c of [[0, 0, 0], [255, 255, 255], [37, 91, 140], [200, 170, 120], [61, 66, 40]]) {
      const img = image(W, W, () => c);
      const dec = decodeBC1(encodeBC1(img, W, W), W, W);
      for (let i = 0; i < W * W; i++) for (let k = 0; k < 3; k++) expect(Math.abs(dec[i * 4 + k] - c[k])).toBeLessThanOrEqual(2);
    }
    const g = image(W, W, (x, y) => [60 + x * 3, 80 + y * 2, 50 + x + y]);
    expect(psnr(g, decodeBC1(encodeBC1(g, W, W), W, W), W, W)).toBeGreaterThan(40);
  });

  it('pads to multiples of 256 with edge texels, mips in linear light, every level a multiple of 4', () => {
    const w = 300;
    const h = 260;
    const img = image(w, h, (x, y) => (x < w - 1 ? [(x * 7) % 256, (y * 5) % 256, 90] : [250, 20, 200]));
    const res = compressImageBC1(img, w, h);
    expect(res.width % BC1_PAD).toBe(0);
    expect(res.height % BC1_PAD).toBe(0);
    expect([res.width, res.height, res.srcWidth, res.srcHeight]).toEqual([512, 512, w, h]);
    let lw = res.width;
    let lh = res.height;
    for (const m of res.mipmaps) {
      expect([m.width, m.height]).toEqual([lw, lh]);
      expect(m.width % 4 + (m.height % 4)).toBe(0);
      expect(m.data.length).toBe((m.width / 4) * (m.height / 4) * 8);
      lw >>= 1;
      lh >>= 1;
    }
    expect(res.mipmaps.length).toBe(8); // 512 .. 4
    // the padding repeats the last column (clamp-to-edge at the data's edge)
    const dec = decodeBC1(res.mipmaps[0].data, res.width, res.height);
    for (const x of [w + 3, w + 100, res.width - 1]) {
      const o = (10 * res.width + x) * 4;
      expect(Math.abs(dec[o] - 250) + Math.abs(dec[o + 1] - 20) + Math.abs(dec[o + 2] - 200)).toBeLessThan(12);
    }
    // linear-light box filter: black + white average to sRGB 188, not 128
    const bw = image(2, 2, (x) => (x ? [255, 255, 255] : [0, 0, 0]));
    expect(downsampleRGBA(bw, 2, 2)[0]).toBe(188);
  });
});

describe('RGTC2 shading atlas (GPU memory)', () => {
  it('BC5 keeps two channels within half a level step; flat blocks exact', () => {
    const W = 64;
    const src = new Uint8Array(W * W * 4);
    for (let y = 0; y < W; y++)
      for (let x = 0; x < W; x++) {
        const o = (y * W + x) * 4;
        src[o] = 128 + Math.round(60 * Math.sin(x / 9) * Math.cos(y / 13)); // smooth "normal x"
        src[o + 1] = y < 32 ? 77 : (x * 37 + y * 11) % 256; // flat half, rough half
        src[o + 2] = 200;
        src[o + 3] = 5;
      }
    const dec = decodeBC5(encodeBC5(src, W, W, 0, 1), W, W);
    for (let by = 0; by < W; by += 4)
      for (let bx = 0; bx < W; bx += 4)
        for (const c of [0, 1]) {
          let lo = 255;
          let hi = 0;
          for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) ((lo = Math.min(lo, src[((by + y) * W + bx + x) * 4 + c])), (hi = Math.max(hi, src[((by + y) * W + bx + x) * 4 + c])));
          for (let y = 0; y < 4; y++)
            for (let x = 0; x < 4; x++) {
              const o = ((by + y) * W + bx + x) * 4;
              expect(Math.abs(dec[o + c] - src[o + c])).toBeLessThanOrEqual((hi - lo) / 14 + 0.5);
            }
        }
  });

  it('two layers (normal.xz, cavities), padded to multiples of 256, mips while multiples of 4', () => {
    const w = 300;
    const h = 270;
    const src = new Uint8Array(w * h * 4);
    for (let i = 0; i < w * h; i++) src.set([100 + (i % 7), 150, 30 + (i % 3), 220], i * 4);
    const res = compressShadingRGTC(src, w, h);
    expect([res.width, res.height, res.depth]).toEqual([512, 512, 2]);
    expect(res.width % RGTC_PAD + (res.height % RGTC_PAD)).toBe(0);
    expect(res.mipmaps.length).toBe(8);
    for (const m of res.mipmaps) {
      expect(m.width % 4 + (m.height % 4)).toBe(0);
      expect(m.data.length).toBe((m.width / 4) * (m.height / 4) * 16 * 2);
    }
    const L0 = res.mipmaps[0];
    const n = L0.data.length / 2;
    const a = decodeBC5(L0.data.subarray(0, n), res.width, res.height);
    const b = decodeBC5(L0.data.subarray(n), res.width, res.height);
    for (const [x, y] of [[0, 0], [17, 5], [w - 1, h - 1]]) {
      const s = (y * w + x) * 4;
      const o = (y * res.width + x) * 4;
      expect(Math.abs(a[o] - src[s])).toBeLessThanOrEqual(1);
      expect(a[o + 1]).toBe(150);
      expect(Math.abs(b[o] - src[s + 2])).toBeLessThanOrEqual(1);
      expect(b[o + 1]).toBe(220);
    }
  });
});

/** Minimal GLSL preprocessor for the test: #define / #ifdef / #ifndef / #else / #endif. */
function preprocess(src) {
  const defs = new Set();
  const out = [];
  const stack = [];
  let active = true;
  for (const line of src.split('\n')) {
    const t = line.trim();
    let m;
    if ((m = t.match(/^#define\s+(\w+)/))) {
      if (active) defs.add(m[1]);
    } else if ((m = t.match(/^#if(n?)def\s+(\w+)/))) {
      const cond = m[1] ? !defs.has(m[2]) : defs.has(m[2]);
      stack.push({ parent: active, cond });
      active = active && cond;
      continue;
    } else if (t.startsWith('#else')) {
      const top = stack[stack.length - 1];
      active = top.parent && !top.cond;
      continue;
    } else if (t.startsWith('#endif')) {
      active = stack.pop().parent;
      continue;
    }
    if (active) out.push(line);
  }
  return out.join('\n');
}

describe.runIf(hasData)('terrain data', () => {
  let t;
  let meta;
  let buf;
  beforeAll(async () => {
    buf = readFileSync(DATA + 'terrain.bin');
    meta = JSON.parse(readFileSync(DATA + 'terrain.json', 'utf8'));
    let landcover = null;
    if (existsSync(DATA + 'landcover.png')) {
      try {
        const { loadLandcover } = await import('../../data/landcover.js');
        landcover = [];
        for (const name of ['landcover.png', 'landcover-hi.png']) {
          if (!existsSync(DATA + name)) continue;
          const m = JSON.parse(readFileSync(DATA + name.replace('.png', '.json'), 'utf8'));
          landcover.push(await loadLandcover(readFileSync(DATA + name), { meta: m, bounds: m.bounds }));
        }
      } catch (e) {
        console.warn('landcover unavailable for the test:', e.message);
      }
    }
    t = loadTerrainData(buf, meta, { landcover });
  }, 60000);

  const peak = (lat, lon, r) => {
    const c = local(lat, lon);
    let best = -Infinity;
    for (let dz = -r; dz <= r; dz += 5) for (let dx = -r; dx <= r; dx += 5) best = Math.max(best, t.getHeight(c.x + dx, c.z + dz));
    return best;
  };
  const trough = (lat, lon, r) => {
    const c = local(lat, lon);
    let best = Infinity;
    for (let dz = -r; dz <= r; dz += 10) for (let dx = -r; dx <= r; dx += 10) best = Math.min(best, t.getHeight(c.x + dx, c.z + dz));
    return best;
  };

  it('native-inflate decode == JS decode', async () => {
    const a = decodeTerrain(buf, meta);
    const b = await decodeTerrainAsync(buf, meta);
    for (let k = 0; k < a.length; k++) {
      expect(b[k].name).toBe(a[k].name);
      expect(Buffer.from(b[k].data.buffer).equals(Buffer.from(a[k].data.buffer))).toBe(true);
    }
  }, 60000);

  it('is within the 9 MB .bin budget', () => {
    expect(buf.length).toBeLessThanOrEqual(9 * 1024 * 1024);
    expect(meta.grids.map((g) => g.name).sort()).toEqual(['base', 'far', 'hi']);
  });

  it('has real heights at known landmarks', () => {
    expect(peak(37.752, -122.4475, 300)).toBeGreaterThan(265); // Twin Peaks ~280
    expect(peak(37.752, -122.4475, 300)).toBeLessThan(295);
    expect(peak(37.7383, -122.4545, 200)).toBeGreaterThan(268); // Mt Davidson ~283
    expect(peak(37.9293, -122.5776, 250)).toBeGreaterThan(740); // Mt Tam East Peak ~780
    expect(peak(37.6855, -122.4335, 600)).toBeGreaterThan(370); // San Bruno Mtn ~400
    expect(peak(37.8817, -121.9142, 600)).toBeGreaterThan(1000); // Mt Diablo (FAR grid)
    expect(trough(37.817, -122.478, 600)).toBeLessThan(-80); // Golden Gate channel ~-100
    const bay = local(37.72, -122.32);
    expect(t.getHeight(bay.x, bay.z)).toBeLessThan(-3);
    expect(t.getHeight(bay.x, bay.z)).toBeGreaterThan(-20);
    const pacific = local(37.75, -122.8); // west of the map
    expect(t.getHeight(pacific.x, pacific.z)).toBeLessThan(-15);
    expect(peak(37.699, -123.0026, 600)).toBeGreaterThan(95); // SE Farallon, Tower Hill 109 m (FAR grid)
    expect(peak(37.699, -123.0026, 600)).toBeLessThan(115);
  });

  it('rendered coastline and physics agree: no wet ground just above the sea', () => {
    // GPU: terrain cut where land cover says water and the (true) height < 0.5 m; World.groundAt: water
    // when isWater && h < 0.5 m — the same rule. The data must not hold open water standing a little
    // above the sea (0.5..3 m: salt ponds, marsh) away from shores (everything within 30 m also water):
    // conformCoast pushes it under. Lakes higher up (> 3 m) are real terrain for both. Whole BASE grid
    // (incl. the South Bay salt ponds); a handful of raised features in water (levees, the Sutro Baths
    // ruins) are ground for both sides.
    if (!t.hasLandcover) return;
    const off = [];
    for (let dz = -30; dz <= 30; dz += 10) for (let dx = -30; dx <= 30; dx += 10) if (dx || dz) off.push([dx, dz]);
    for (const [b, minWet, maxBad] of [
      [t.hiBounds, 50000, 0],
      [t.bounds, 400000, 10],
    ]) {
      let wet = 0;
      let bad = 0;
      for (let z = b.minZ + 600; z < b.maxZ - 600; z += 40) {
        for (let x = b.minX + 600; x < b.maxX - 600; x += 40) {
          if (!t.isWater(x, z)) continue;
          wet++;
          const h = t.getHeight(x, z);
          if (h < 0.5 || h >= 3) continue;
          if (off.every(([dx, dz]) => t.isWater(x + dx, z + dz))) bad++;
        }
      }
      expect(wet).toBeGreaterThan(minWet);
      expect(bad).toBeLessThanOrEqual(maxBad);
    }
    // the QA's example: South Bay salt ponds are open water under the sea surface
    const sp = local(37.5, -122.2);
    expect(t.isWater(sp.x, sp.z)).toBe(true);
    expect(t.getHeight(sp.x, sp.z)).toBeLessThan(0.5);
  }, 60000);

  it('bakes the airport flatten zones (exactly flat, dry)', () => {
    for (const zone of FLATTEN_ZONES) {
      // a grid of points well inside the polygon
      let n = 0;
      let xs = 0;
      let zs = 0;
      for (const [x, z] of zone.polygon) {
        xs += x;
        zs += z;
        n++;
      }
      const cx = xs / n;
      const cz = zs / n;
      if (polygonSignedDistance(zone.polygon, cx, cz) > -50) continue;
      for (let i = -3; i <= 3; i++) {
        for (let j = -3; j <= 3; j++) {
          const x = cx + i * 37;
          const z = cz + j * 29;
          if (polygonSignedDistance(zone.polygon, x, z) > -1) continue;
          expect(t.getHeight(x, z)).toBeCloseTo(zone.height, 3);
          expect(t.isWater(x, z)).toBe(false);
        }
      }
    }
    const sfo = local(37.6213, -122.379);
    expect(t.getHeight(sfo.x, sfo.z)).toBeGreaterThan(1.5);
    expect(t.getHeight(sfo.x, sfo.z)).toBeLessThan(5.5);
    expect(t.isWater(sfo.x, sfo.z)).toBe(false);
  });

  it('seawall blend: no dry strip around a Bay-fill zone', () => {
    // synthetic zone on open water: just outside the dilated core the ground must drop below the sea
    const g = { minX: 0, minZ: 0, spacing: 10, width: 200, height: 200, data: new Float32Array(200 * 200).fill(-3) };
    bakeFlattenZones(g, [{ polygon: [[500, 500], [1500, 500], [1500, 1500], [500, 1500]], height: 4, blend: 150 }]);
    const at = (x, z) => g.data[Math.floor(z / 10) * 200 + Math.floor(x / 10)];
    expect(at(1000, 1000)).toBe(4);
    expect(at(1505, 1000)).toBe(4); // dilated core (1.5 texels)
    expect(at(1545, 1000)).toBeLessThan(0); // < 3 texels outside: under water already
    expect(at(1700, 1000)).toBeLessThan(-1.4);
  });

  it('answers isWater from land cover / height', () => {
    const bay = local(37.72, -122.32);
    expect(t.isWater(bay.x, bay.z)).toBe(true);
    const tp = local(37.752, -122.4475);
    expect(t.isWater(tp.x, tp.z)).toBe(false);
    const gg = local(37.817, -122.478);
    expect(t.isWater(gg.x, gg.z)).toBe(true);
    const ocean = local(37.7, -123.3); // beyond land cover: height fallback
    expect(t.isWater(ocean.x, ocean.z)).toBe(true);
    const diablo = local(37.8817, -121.9142);
    expect(t.isWater(diablo.x, diablo.z)).toBe(false);
  });

  it('returns unit normals (up on the flat airfield)', () => {
    const n = { x: 0, y: 0, z: 0 };
    const sfo = local(37.6213, -122.379);
    t.getNormal(sfo.x, sfo.z, n);
    expect(n.y).toBeCloseTo(1, 4);
    const slope = local(37.7525, -122.4465);
    t.getNormal(slope.x, slope.z, n);
    expect(Math.hypot(n.x, n.y, n.z)).toBeCloseTo(1, 6);
    expect(n.y).toBeLessThan(0.999);
  });

  it('is continuous across grid seams', () => {
    // walk across the HI->BASE and BASE->FAR boundaries in 1 m steps: no jumps
    const hi = t.grids[0];
    const base = t.grids[1];
    for (const [x0, x1, z] of [
      [hi.minX - 400, hi.minX + 400, -15000],
      [base.minX + base.width * base.spacing - 800, base.minX + base.width * base.spacing + 200, 0],
    ]) {
      let prev = t.getHeight(x0, z);
      for (let x = x0 + 1; x <= x1; x += 1) {
        const h = t.getHeight(x, z);
        expect(Math.abs(h - prev)).toBeLessThan(5);
        prev = h;
      }
    }
  });

  it('specialised getHeight == generic composite (incl. seams and beyond the data)', () => {
    let s = 99;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    const fb = t.farBounds;
    for (let i = 0; i < 200000; i++) {
      const x = fb.minX - 5000 + rnd() * (fb.maxX - fb.minX + 10000);
      const z = fb.minZ - 5000 + rnd() * (fb.maxZ - fb.minZ + 10000);
      const a = t.getHeight(x, z);
      const b = t.getHeightGeneric(x, z);
      if (Math.abs(a - b) > 1e-6) throw new Error(`mismatch at ${x},${z}: ${a} vs ${b}`);
    }
    // dense walk across the HI and BASE edges
    for (const g of t.grids.slice(0, 2)) {
      for (let x = g.minX - 600; x < g.minX + 600; x += 3.7) {
        const z = g.minZ + g.height * g.spacing * 0.5;
        expect(Math.abs(t.getHeight(x, z) - t.getHeightGeneric(x, z))).toBeLessThan(1e-6);
      }
    }
  });

  it('GPU height atlas twins getHeight: never above it, within half-float precision', () => {
    // shaders.js terrainHeight emulated on the half-float atlas (texelFetch + bilinear + grid blend)
    const grids = t.grids;
    const n = grids.length;
    const layout = atlasLayout(grids.map((g) => [g.width, g.height]));
    const atlas = buildHeightAtlas(grids, layout);
    const weight = (g, x, z) => {
      const fx = (x - g.minX) / g.spacing - 0.5;
      const fz = (z - g.minZ) / g.spacing - 0.5;
      const d = Math.min(fx, fz, g.width - 1 - fx, g.height - 1 - fz);
      if (d <= 0) return 0;
      if (d >= 16) return 1;
      const q = d / 16;
      return q * q * (3 - 2 * q);
    };
    const tile = (k, x, z) => {
      const g = grids[k];
      const T = layout.tiles[k];
      const fx = Math.min(Math.max((x - g.minX) / g.spacing - 0.5, 0), g.width - 1);
      const fz = Math.min(Math.max((z - g.minZ) / g.spacing - 0.5, 0), g.height - 1);
      const ix = Math.min(Math.floor(fx), g.width - 2);
      const iz = Math.min(Math.floor(fz), g.height - 2);
      const at = (i, j) => halfToFloat(atlas[(T.y + iz + j) * layout.width + T.x + ix + i]);
      const h0 = at(0, 0) + (at(1, 0) - at(0, 0)) * (fx - ix);
      return h0 + (at(0, 1) + (at(1, 1) - at(0, 1)) * (fx - ix) - h0) * (fz - iz);
    };
    const gpu = (x, z) => {
      const w0 = weight(grids[0], x, z);
      if (w0 >= 1) return tile(0, x, z);
      let v = tile(n - 1, x, z);
      for (let k = n - 2; k >= 1; k--) {
        const w = weight(grids[k], x, z);
        if (w >= 1) v = tile(k, x, z);
        else if (w > 0) v += (tile(k, x, z) - v) * w;
      }
      if (w0 > 0) v += (tile(0, x, z) - v) * w0;
      return v;
    };
    let s = 77;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    const fb = t.farBounds;
    const b = t.bounds;
    let rel = 0;
    let low = 0;
    let nLow = 0;
    let worstLow = 0;
    const N = 60000;
    for (let i = 0; i < N; i++) {
      // half the points over the BASE extent (HI + seams), half over the FAR grid (deep Pacific incl.)
      const box = i & 1 ? fb : b;
      const x = box.minX + rnd() * (box.maxX - box.minX);
      const z = box.minZ + rnd() * (box.maxZ - box.minZ);
      const c = t.getHeight(x, z);
      const g = gpu(x, z);
      if (!(g <= c + 1e-4)) throw new Error(`GPU above CPU at ${x},${z}: ${g} > ${c}`);
      if (!(c - g <= (Math.abs(c) + 40) / 1024)) throw new Error(`GPU too far below at ${x},${z}: ${g} vs ${c}`);
      rel += (c - g) / Math.max(Math.abs(c), 1);
      if (Math.abs(c) < 20) {
        low += c - g;
        nLow++;
        worstLow = Math.max(worstLow, c - g);
      }
    }
    expect(rel / N).toBeLessThan(2 ** -10); // ~ half a half-float step on average
    expect(low / nLow).toBeLessThan(0.005); // shores, airfields, the Bay: millimetres
    // flush with the airfields (runways are drawn at the zone height): at most ~2 mm below
    const sfo = local(37.6213, -122.379);
    expect(t.getHeight(sfo.x, sfo.z) - gpu(sfo.x, sfo.z)).toBeGreaterThanOrEqual(0);
    expect(t.getHeight(sfo.x, sfo.z) - gpu(sfo.x, sfo.z)).toBeLessThan(0.002);
    console.log(`GPU height atlas: mean relative error ${(rel / N).toExponential(2)}; |h| < 20 m: mean ${((low / nLow) * 1000).toFixed(2)} mm, worst ${(worstLow * 1000).toFixed(1)} mm below getHeight`);
  }, 60000);

  it('answers >= 5 M getHeight queries per second', () => {
    // (a) the contract's workload: 1000 random straight paths of 1000 samples 4 m apart (physics,
    //     draping and look-ahead probes are spatially coherent) -> >= 5 M/s;
    // (b) random-ORDER queries inside local 3 km areas (AI traffic, placement) -> measured in short
    //     slices interleaved with (a), so each pair sees the same load: the median ratio must stay
    //     >= 0.25 (a random-access regression fails; a busy shared CPU, which slows both, does not);
    // (c) uniformly random points over the whole map (cache-hostile, memory-bound): logged only.
    const N = 1_000_000;
    const M = 250_000;
    const ax = new Float64Array(N);
    const az = new Float64Array(N);
    const lx = new Float64Array(N);
    const lz = new Float64Array(N);
    const rx = new Float64Array(N);
    const rz = new Float64Array(N);
    let s = 12345;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    for (let p = 0; p < 1000; p++) {
      const x0 = -24000 + rnd() * 48000;
      const z0 = -37000 + rnd() * 56000;
      const h = rnd() * Math.PI * 2;
      const bx = -24000 + rnd() * 45000;
      const bz = -37000 + rnd() * 53000;
      for (let i = 0; i < 1000; i++) {
        ax[p * 1000 + i] = x0 + Math.sin(h) * i * 4;
        az[p * 1000 + i] = z0 - Math.cos(h) * i * 4;
        lx[p * 1000 + i] = bx + rnd() * 3000;
        lz[p * 1000 + i] = bz + rnd() * 3000;
      }
    }
    for (let i = 0; i < N; i++) {
      rx[i] = -24000 + rnd() * 48000;
      rz[i] = -37000 + rnd() * 56000;
    }
    let sink = 0;
    const rate = (xs, zs, off, n) => {
      const t0 = performance.now();
      for (let i = off; i < off + n; i++) sink += t.getHeight(xs[i], zs[i]);
      return n / ((performance.now() - t0) / 1000);
    };
    let coherent = 0;
    let local = 0;
    const ratios = [];
    for (let run = 0; run < 16; run++) {
      const off = (run % 4) * M;
      const c = rate(ax, az, off, M);
      const l = rate(lx, lz, off, M);
      coherent = Math.max(coherent, c);
      local = Math.max(local, l);
      ratios.push(l / c);
    }
    let random = 0;
    for (let run = 0; run < 3; run++) random = Math.max(random, rate(rx, rz, 0, N));
    expect(Number.isFinite(sink)).toBe(true);
    ratios.sort((a, b) => a - b);
    const median = ratios[ratios.length >> 1];
    console.log(
      `getHeight: ${(coherent / 1e6).toFixed(1)} M/s along paths, ${(local / 1e6).toFixed(1)} M/s random order in 3 km areas ` +
        `(median paired ratio ${median.toFixed(2)}), ${(random / 1e6).toFixed(1)} M/s uniformly random over the map`,
    );
    expect(coherent).toBeGreaterThan(5e6); // the contract's 5 M/s, on the realistic workload
    expect(median).toBeGreaterThan(0.25);
  }, 60000);

  it('builds conservative node bounds and shading maps', () => {
    const p = buildBoundsPyramids(t.grids, { rootX: LOD_DEFAULTS.rootX, rootZ: LOD_DEFAULTS.rootZ, rootSize: LOD_DEFAULTS.rootSize, fineCell: 128, coarseCell: 1024 });
    const out = [0, 0];
    const tp = local(37.752, -122.4475);
    for (const size of [128, 256, 1024, 4096, 65536]) {
      const x0 = LOD_DEFAULTS.rootX + Math.floor((tp.x - LOD_DEFAULTS.rootX) / size) * size;
      const z0 = LOD_DEFAULTS.rootZ + Math.floor((tp.z - LOD_DEFAULTS.rootZ) / size) * size;
      nodeBounds(p, x0, z0, size, out);
      for (let i = 0; i < 200; i++) {
        const h = t.getHeight(x0 + Math.random() * size, z0 + Math.random() * size);
        expect(h).toBeGreaterThanOrEqual(out[0] - 1e-3);
        expect(h).toBeLessThanOrEqual(out[1] + 1e-3);
      }
    }
    const far = t.grids[t.grids.length - 1];
    const sm = computeShadingMap({ ...far });
    expect(sm.length).toBe(far.width * far.height * 4);
  });

  describe('CDLOD selection', () => {
    let p;
    beforeAll(() => {
      p = buildBoundsPyramids(t.grids, { rootX: LOD_DEFAULTS.rootX, rootZ: LOD_DEFAULTS.rootZ, rootSize: LOD_DEFAULTS.rootSize, fineCell: 128, coarseCell: 1024 });
    });

    const cams = [
      { name: 'SFO runway', ...local(37.6135, -122.3571), y: 6 },
      { name: 'Golden Gate 100 m', ...local(37.8199, -122.4783), y: 100 },
      { name: 'Twin Peaks 320 m', ...local(37.752, -122.4475), y: 320 },
      { name: 'Marin cliffs 150 m', ...local(37.8275, -122.499), y: 150 },
      { name: 'downtown 600 m', ...local(37.79, -122.40), y: 600 },
      { name: 'Mt Tam 900 m', ...local(37.9293, -122.5776), y: 900 },
      { name: 'cruise 3000 m', x: 5000, z: -10000, y: 3000 },
      { name: 'outside the map', x: 60000, z: 30000, y: 500 },
    ];

    // every quality's range factor (mesh.js LOD_QUALITY) is exercised by some camera
    const rfs = Object.values(LOD_QUALITY).map((q) => q.rangeFactor);
    it.each(cams.map((c, i) => ({ ...c, rf: rfs[i % rfs.length] })))('is crack-free and covers the root ($name, range x$rf)', (cam) => {
      const sel = createLodSelector({ rangeFactor: cam.rf, bounds: (x, z, s, out) => nodeBounds(p, x, z, s, out) });
      const n = sel.select(cam.x, cam.y, cam.z, null);
      expect(sel.overflow).toBe(0);
      const nodes = sel.nodes;
      const N = sel.gridN;
      // coverage: areas sum to the root, no overlaps
      let area = 0;
      for (let i = 0; i < n; i++) area += nodes[i * 8 + 2] ** 2;
      expect(area / sel.rootSize ** 2).toBeCloseTo(1, 9);
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const ax = nodes[i * 8], az = nodes[i * 8 + 1], as = nodes[i * 8 + 2];
          const bx = nodes[j * 8], bz = nodes[j * 8 + 1], bs = nodes[j * 8 + 2];
          const ox = Math.min(ax + as, bx + bs) - Math.max(ax, bx);
          const oz = Math.min(az + as, bz + bs) - Math.max(az, bz);
          expect(ox > 1e-6 && oz > 1e-6).toBe(false);
        }
      }
      // shared edges: identical morphed vertex sets (no T-junctions / cracks); levels differ <= 1
      const hf = (x, z) => t.getHeight(x, z);
      const v = { x: 0, y: 0, z: 0, k: 0 };
      const edgeVerts = (k, vertical, line, lo, hi) => {
        const o = k * 8;
        const x0 = nodes[o], z0 = nodes[o + 1], s = nodes[o + 2];
        const M = nodes[o + 7] ? N / 2 : N; // half-density quadrants use the (N/2)² mesh
        expect(s / M).toBeCloseTo(nodes[o + 3], 9);
        const pts = new Map();
        for (let g = 0; g <= M; g++) {
          const gx = vertical ? (Math.abs(line - x0) < 1e-6 ? 0 : M) : g;
          const gz = vertical ? g : Math.abs(line - z0) < 1e-6 ? 0 : M;
          morphVertex(nodes, k, gx, gz, M, cam, hf, sel.rootX, sel.rootZ, v);
          const tpos = vertical ? v.z : v.x;
          if (tpos < lo - 1e-6 || tpos > hi + 1e-6) continue;
          pts.set(tpos.toFixed(4), v.y);
        }
        void s;
        return pts;
      };
      let shared = 0;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          if (i === j) continue;
          const ax = nodes[i * 8], az = nodes[i * 8 + 1], as = nodes[i * 8 + 2];
          const bx = nodes[j * 8], bz = nodes[j * 8 + 1], bs = nodes[j * 8 + 2];
          // a's right edge == b's left edge
          if (Math.abs(ax + as - bx) < 1e-6) {
            const lo = Math.max(az, bz);
            const hi = Math.min(az + as, bz + bs);
            if (hi - lo > 1e-6) {
              shared++;
              expect(Math.abs(nodes[i * 8 + 6] - nodes[j * 8 + 6])).toBeLessThanOrEqual(1);
              const pa = edgeVerts(i, true, ax + as, lo, hi);
              const pb = edgeVerts(j, true, bx, lo, hi);
              expect([...pa.keys()].sort()).toEqual([...pb.keys()].sort());
              for (const [key, y] of pa) expect(Math.abs(y - pb.get(key))).toBeLessThan(1e-6);
            }
          }
          // a's bottom (south) edge == b's top edge
          if (Math.abs(az + as - bz) < 1e-6) {
            const lo = Math.max(ax, bx);
            const hi = Math.min(ax + as, bx + bs);
            if (hi - lo > 1e-6) {
              shared++;
              expect(Math.abs(nodes[i * 8 + 6] - nodes[j * 8 + 6])).toBeLessThanOrEqual(1);
              const pa = edgeVerts(i, false, az + as, lo, hi);
              const pb = edgeVerts(j, false, bz, lo, hi);
              expect([...pa.keys()].sort()).toEqual([...pb.keys()].sort());
              for (const [key, y] of pa) expect(Math.abs(y - pb.get(key))).toBeLessThan(1e-6);
            }
          }
        }
      }
      expect(shared).toBeGreaterThan(10);
      // triangle budget (whole 360° selection, before frustum culling)
      const tris = (n - sel.halfCount) * N * N * 2 + (sel.halfCount * N * N) / 2;
      expect(tris).toBeLessThan(1_500_000 * 2);
    }, 120000);
  });
});
