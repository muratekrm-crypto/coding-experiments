// Terrain data tests: real public/data/terrain.bin from disk.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { latLonToLocal, WORLD_BOUNDS } from '../../core/geo.js';
import { FLATTEN_ZONES } from '../airports/flatten.js';
import { createTerrainData, flattenWeight } from './data.js';

const dataDir = fileURLToPath(new URL('../../../public/data/', import.meta.url));
const toArrayBuffer = (buf) => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

/** Minimal PNG decoder (8-bit RGBA / RGB, non-interlaced) — enough for landcover.png. */
function decodePng(buf) {
  let p = 8;
  let width = 0;
  let height = 0;
  let colorType = 0;
  const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p);
    const type = buf.toString('ascii', p + 4, p + 8);
    const body = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      colorType = body[9];
      if (body[8] !== 8 || body[12] !== 0) throw new Error('unsupported PNG');
    } else if (type === 'IDAT') idat.push(body);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : 0;
  if (!bpp) throw new Error('unsupported PNG colour type');
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * bpp;
  const out = new Uint8Array(width * height * 4);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const cur = new Uint8Array(stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      let v = line[i];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const pp = a + b - c;
        const pa = Math.abs(pp - a);
        const pb = Math.abs(pp - b);
        const pc = Math.abs(pp - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[i] = v & 255;
    }
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      out[o] = cur[x * bpp];
      out[o + 1] = cur[x * bpp + 1];
      out[o + 2] = cur[x * bpp + 2];
      out[o + 3] = bpp === 4 ? cur[x * bpp + 3] : 255;
    }
    prev = cur;
  }
  return { width, height, rgba: out };
}

function loadLandcover() {
  if (!existsSync(dataDir + 'landcover.png') || !existsSync(dataDir + 'landcover.json')) return null;
  const meta = JSON.parse(readFileSync(dataDir + 'landcover.json', 'utf8'));
  const img = decodePng(readFileSync(dataDir + 'landcover.png'));
  return { width: img.width, height: img.height, bounds: meta.bounds ?? WORLD_BOUNDS, rgba: img.rgba };
}

const at = (lat, lon) => latLonToLocal(lat, lon);

let t; // with landcover (if present)
let tPlain; // height-only water fallback, no flatten zones

beforeAll(async () => {
  const meta = JSON.parse(readFileSync(dataDir + 'terrain.json', 'utf8'));
  const bin = toArrayBuffer(readFileSync(dataDir + 'terrain.bin'));
  t = await createTerrainData(bin, meta, { flattenZones: FLATTEN_ZONES, landcover: loadLandcover() });
  tPlain = await createTerrainData(bin.slice(0), meta, { flattenZones: [] });
}, 60000);

describe('terrain data', () => {
  it('covers WORLD_BOUNDS', () => {
    expect(t.bounds.minX).toBeCloseTo(WORLD_BOUNDS.minX, 3);
    expect(t.bounds.maxZ).toBeCloseTo(WORLD_BOUNDS.maxZ, 3);
    expect(t.far.minX).toBeLessThan(-100000);
    expect(t.far.maxX).toBeGreaterThan(100000);
  });

  const peak = (lat, lon, r = 250) => {
    const p = at(lat, lon);
    let best = -Infinity;
    for (let dz = -r; dz <= r; dz += 10) for (let dx = -r; dx <= r; dx += 10) best = Math.max(best, t.getHeight(p.x + dx, p.z + dz));
    return best;
  };

  it('has real summit heights', () => {
    expect(peak(37.7544, -122.4477, 400)).toBeGreaterThan(260); // Twin Peaks ~280
    expect(peak(37.7544, -122.4477, 400)).toBeLessThan(300);
    expect(peak(37.7383, -122.4546)).toBeGreaterThan(265); // Mt Davidson ~283
    expect(peak(37.7383, -122.4546)).toBeLessThan(300);
    expect(peak(37.9291, -122.578)).toBeGreaterThan(740); // Mt Tam East Peak ~780
    expect(peak(37.9291, -122.578)).toBeLessThan(800);
    expect(peak(37.6878, -122.4337, 600)).toBeGreaterThan(370); // San Bruno Mtn ~400
    expect(peak(37.6878, -122.4337, 600)).toBeLessThan(420);
  });

  it('has bathymetry', () => {
    const gg = at(37.8185, -122.478);
    expect(t.getHeight(gg.x, gg.z)).toBeLessThan(-80); // Golden Gate channel ~ -100
    expect(t.getHeight(gg.x, gg.z)).toBeGreaterThan(-125);
    const bay = at(37.75, -122.35);
    expect(t.getHeight(bay.x, bay.z)).toBeLessThan(-3);
    expect(t.getHeight(bay.x, bay.z)).toBeGreaterThan(-25);
    const pacific = at(37.7, -122.9); // west of the map (far grid)
    expect(t.getHeight(pacific.x, pacific.z)).toBeLessThan(-20);
    expect(t.getHeight(-500000, 0)).toBeLessThan(0); // way outside: clamped ocean edge
    expect(Number.isFinite(t.getHeight(NaN, 0))).toBe(true);
  });

  it('applies the SFO flatten zone', () => {
    const zone = FLATTEN_ZONES[0];
    const sfo = at(37.6213, -122.379);
    expect(t.getHeight(sfo.x, sfo.z)).toBeCloseTo(zone.height, 3);
    // every vertex-ish point inside the polygon is exactly flat
    let maxErr = 0;
    for (let z = sfo.z - 1500; z <= sfo.z + 1500; z += 37) {
      for (let x = sfo.x - 2000; x <= sfo.x + 2000; x += 41) {
        if (flattenWeight({ ...zone, blend: 0 }, x, z) === 1) {
          // bilinear cell corners must all be inside for exactness: stay 20 m from the edge
          const inZone = (a, b) => flattenWeight({ ...zone, blend: 0 }, a, b) === 1;
          if (inZone(x + 32, z + 32) && inZone(x - 32, z - 32) && inZone(x + 32, z - 32) && inZone(x - 32, z + 32)) {
            maxErr = Math.max(maxErr, Math.abs(t.getHeight(x, z) - zone.height));
          }
        }
      }
    }
    expect(maxErr).toBeLessThan(1e-3);
    expect(t.isWater(sfo.x, sfo.z)).toBe(false);
    expect(tPlain.getHeight(sfo.x, sfo.z)).not.toBeCloseTo(zone.height, 3);
  });

  it('knows water from land', () => {
    for (const tt of [t, tPlain]) {
      const bay = at(37.75, -122.35);
      expect(tt.isWater(bay.x, bay.z)).toBe(true);
      const downtown = at(37.7897, -122.3972); // Salesforce Tower
      expect(tt.isWater(downtown.x, downtown.z)).toBe(false);
      const pacific = at(37.75, -122.6);
      expect(tt.isWater(pacific.x, pacific.z)).toBe(true);
      const twin = at(37.7516, -122.4477);
      expect(tt.isWater(twin.x, twin.z)).toBe(false);
      expect(tt.isWater(-80000, 0)).toBe(true); // open Pacific outside the mask
    }
  });

  it('is continuous across level borders', () => {
    // walk across the hi/base and base/far borders and check there are no steps
    const lines = [
      [t.hi.minX, (t.hi.minZ + t.hi.maxZ) / 2, 1, 0],
      [t.hi.maxX, t.hi.minZ + 3000, 1, 0],
      [(t.hi.minX + t.hi.maxX) / 2 + 777, t.hi.minZ, 0, 1],
      [t.base.maxX, -10000, 1, 0],
      [-5000, t.base.minZ, 0, 1],
    ];
    for (const [x0, z0, ux, uz] of lines) {
      let prev = t.getHeight(x0 - ux * 5, z0 - uz * 5);
      for (let s = -4.9; s <= 5; s += 0.1) {
        const h = t.getHeight(x0 + ux * s, z0 + uz * s);
        expect(Math.abs(h - prev)).toBeLessThan(0.5);
        prev = h;
      }
    }
  });

  it('normals point up', () => {
    const p = at(37.7516, -122.4477);
    const n = t.getNormal(p.x + 200, p.z);
    expect(n.y).toBeGreaterThan(0.5);
    expect(Math.hypot(n.x, n.y, n.z)).toBeCloseTo(1, 5);
  });

  it('getHeight is fast (>= 5M queries/s)', () => {
    const N = 2_000_000;
    const xs = new Float64Array(4096);
    const zs = new Float64Array(4096);
    for (let i = 0; i < 4096; i++) {
      xs[i] = -30000 + Math.random() * 60000;
      zs[i] = -40000 + Math.random() * 60000;
    }
    const gh = t.getHeight;
    let acc = 0;
    for (let i = 0; i < 200000; i++) acc += gh(xs[i & 4095], zs[i & 4095]); // warm up
    const t0 = performance.now();
    for (let i = 0; i < N; i++) acc += gh(xs[i & 4095], zs[i & 4095]);
    const dt = (performance.now() - t0) / 1000;
    const rate = N / dt;
    console.log(`getHeight: ${(rate / 1e6).toFixed(1)} M queries/s (checksum ${acc.toFixed(0)})`);
    expect(rate).toBeGreaterThan(5e6);
    const t1 = performance.now();
    for (let i = 0; i < N; i++) acc += t.isWater(xs[i & 4095], zs[i & 4095]) ? 1 : 0;
    const rateW = N / ((performance.now() - t1) / 1000);
    console.log(`isWater: ${(rateW / 1e6).toFixed(1)} M queries/s`);
    expect(rateW).toBeGreaterThan(5e6);
  });
});
