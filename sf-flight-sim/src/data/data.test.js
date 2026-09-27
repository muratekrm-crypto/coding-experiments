// Integration tests against the REAL generated files in public/data (tools/data/*.py).
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { latLonToLocal, WORLD_BOUNDS, HI_BOUNDS, WORLD_LATLON, HI_LATLON } from '../core/geo.js';
import { loadLandcover } from './landcover.js';
import { loadBuildings, BUILDING_KIND } from './buildings.js';
import { loadRoads, ROAD_CLASS } from './roads.js';

const file = (name) => new URL(`../../public/data/${name}`, import.meta.url);
const read = (name) => {
  const b = readFileSync(file(name));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};
const json = (name) => JSON.parse(readFileSync(file(name), 'utf8'));
const size = (name) => statSync(file(name)).size;
const L = (lat, lon) => latLonToLocal(lat, lon);
const near = (a, b, eps) => Math.abs(a - b) <= eps;

/** Width/height from a baseline JPEG's SOF0/SOF2 marker. */
function jpegSize(buf) {
  const b = new Uint8Array(buf);
  let o = 2;
  while (o < b.length) {
    if (b[o] !== 0xff) throw new Error('bad JPEG marker');
    const m = b[o + 1];
    const len = (b[o + 2] << 8) | b[o + 3];
    if (m === 0xc0 || m === 0xc2) return { height: (b[o + 5] << 8) | b[o + 6], width: (b[o + 7] << 8) | b[o + 8] };
    o += 2 + len;
  }
  throw new Error('no SOF');
}

describe('imagery', () => {
  const meta = json('imagery.json');
  it('covers WORLD_BOUNDS / HI_BOUNDS exactly with ≤ 4096 px, ≤ 10 MB JPEGs', () => {
    for (const [key, B, LL] of [['base', WORLD_BOUNDS, WORLD_LATLON], ['hi', HI_BOUNDS, HI_LATLON]]) {
      const m = meta.images[key];
      for (const k of ['minX', 'maxX', 'minZ', 'maxZ']) expect(near(m.bounds[k], B[k], 0.01)).toBe(true);
      for (const k of ['south', 'north', 'west', 'east']) expect(near(m.latlon[k], LL[k], 1e-6)).toBe(true);
      const dims = jpegSize(read(m.file));
      expect(dims).toEqual({ width: m.width, height: m.height });
      expect(Math.max(m.width, m.height)).toBeLessThanOrEqual(4096);
      expect(size(m.file)).toBeLessThan(10e6);
      expect(near(m.pixelSizeX, (B.maxX - B.minX) / m.width, 1e-3)).toBe(true);
      expect(near(m.pixelSizeZ, (B.maxZ - B.minZ) / m.height, 1e-3)).toBe(true);
    }
    expect(meta.images.base.nominalResolution).toBe(20);
    expect(meta.images.hi.nominalResolution).toBe(10);
    expect(meta.attribution).toMatch(/Copernicus Sentinel data 2025/);
    expect(meta.dates.length).toBeGreaterThanOrEqual(5);
  });
});

describe('landcover', () => {
  let lc;
  beforeAll(() => {
    lc = loadLandcover(read('landcover.png'));
  });
  const at = (lat, lon) => {
    const p = L(lat, lon);
    return lc.sample(p.x, p.z);
  };
  it('has the documented grid', () => {
    const m = json('landcover.json');
    expect(lc.width).toBe(m.width);
    expect(lc.height).toBe(m.height);
    expect(lc.width).toBeGreaterThanOrEqual(2048);
    expect(lc.data.length).toBe(lc.width * lc.height * 4);
    expect(lc.bounds).toEqual(WORLD_BOUNDS);
  });
  it('knows where the water is', () => {
    expect(at(37.75, -122.35).water).toBeGreaterThan(0.99); // mid-bay
    expect(at(37.7, -122.6).water).toBeGreaterThan(0.99); // Pacific
    expect(at(37.8199, -122.4783).water).toBeGreaterThan(0.99); // under the Golden Gate Bridge
    expect(at(37.8078, -122.4230).water).toBeGreaterThan(0.5); // Aquatic Park cove
    expect(at(37.7190, -122.4950).water).toBeGreaterThan(0.9); // Lake Merced (South Lake)
    expect(at(37.8025, -122.2585).water).toBeGreaterThan(0.9); // Lake Merritt
    expect(at(37.5950, -122.4250).water).toBeGreaterThan(0.9); // San Andreas Lake
    const w = latLonToLocal(37.75, -122.35);
    expect(lc.isWater(w.x, w.z)).toBe(true);
  });
  it('keeps SFO, fill land and islands as land', () => {
    for (const [lat, lon] of [
      [37.6135, -122.3575], // SFO 28L/R east end (fill)
      [37.6280, -122.3930], // SFO 01L/R south end
      [37.6155, -122.3840], // SFO terminal area
      [37.7212, -122.2210], // OAK
      [37.8235, -122.3705], // Treasure Island
      [37.8267, -122.4230], // Alcatraz
      [37.7945, -122.3960], // Embarcadero Plaza (the Ferry Building itself stands on piers)
    ]) {
      const s = at(lat, lon);
      expect(s.water, `${lat},${lon}`).toBeLessThan(0.1);
      const p = L(lat, lon);
      expect(lc.isWater(p.x, p.z)).toBe(false);
    }
    // the Ocean Beach shoreline: land 150 m east of the water line, sea 150 m west
    expect(at(37.7600, -122.5085).water).toBeLessThan(0.1);
    expect(at(37.7600, -122.5140).water).toBeGreaterThan(0.9);
  });
  /** mean coverage over a lat/lon box (grid of samples) */
  const mean = (s, w, n, e) => {
    const acc = { water: 0, tree: 0, built: 0, grass: 0 };
    let k = 0;
    for (let lat = s; lat <= n; lat += (n - s) / 20) {
      for (let lon = w; lon <= e; lon += (e - w) / 20) {
        const v = at(lat, lon);
        for (const c in acc) acc[c] += v[c];
        k++;
      }
    }
    for (const c in acc) acc[c] /= k;
    return acc;
  };
  it('has trees in Golden Gate Park and the Presidio, city in downtown, grass on the headlands', () => {
    expect(mean(37.765, -122.510, 37.772, -122.455).tree).toBeGreaterThan(0.5); // GG Park
    expect(mean(37.788, -122.475, 37.800, -122.455).tree).toBeGreaterThan(0.5); // Presidio
    expect(mean(37.786, -122.404, 37.793, -122.396).built).toBeGreaterThan(0.85); // Financial District
    expect(mean(37.750, -122.505, 37.760, -122.485).built).toBeGreaterThan(0.6); // Outer Sunset
    const hl = mean(37.820, -122.530, 37.840, -122.490); // Marin Headlands (grass + coastal scrub)
    expect(hl.grass).toBeGreaterThan(0.25);
    expect(hl.built).toBeLessThan(0.1);
    expect(mean(37.60, -122.39, 37.63, -122.36).built).toBeGreaterThan(0.3); // SFO pavement
    // fractions stay within [0,1] and water excludes the land classes
    const s = at(37.75, -122.35);
    expect(s.tree + s.built + s.grass).toBeLessThan(0.02);
  });
  it('accepts pre-decoded pixels too', () => {
    const lc2 = loadLandcover({ width: lc.width, height: lc.height, data: lc.data });
    const p = L(37.7694, -122.4862);
    expect(lc2.sample(p.x, p.z)).toEqual(lc.sample(p.x, p.z));
  });
});

describe('buildings', { timeout: 30000 }, () => {
  let B;
  beforeAll(() => {
    B = loadBuildings(read('buildings.bin'));
  });
  const byName = (re) => {
    let best = -1;
    for (const [i, n] of B.names) if (re.test(n) && (best < 0 || B.height[i] > B.height[best])) best = i;
    return best;
  };
  it('is within budget and matches buildings.json', () => {
    const m = json('buildings.json');
    expect(size('buildings.bin')).toBeLessThanOrEqual(9e6);
    expect(B.count).toBe(m.count);
    expect(B.count).toBeGreaterThan(200000);
    expect(B.count).toBeLessThanOrEqual(262000);
    expect(B.xs.length).toBe(m.vertexCount);
    expect(B.start[B.count - 1] + B.length[B.count - 1]).toBe(B.xs.length);
  });
  it('has sane geometry: inside WORLD_BOUNDS, ≥ 3 vertices, CCW from above, no closing duplicate', () => {
    let notCCW = 0;
    let closing = 0;
    let short = 0;
    for (let i = 0; i < B.count; i++) {
      const s = B.start[i];
      const n = B.length[i];
      if (n < 3) short++;
      let area2 = 0;
      for (let k = 0; k < n; k++) {
        const a = s + k;
        const b = s + ((k + 1) % n);
        area2 += B.xs[a] * B.zs[b] - B.xs[b] * B.zs[a];
      }
      if (!(area2 < 0)) notCCW++;
      if (B.xs[s] === B.xs[s + n - 1] && B.zs[s] === B.zs[s + n - 1]) closing++;
    }
    expect({ notCCW, closing, short }).toEqual({ notCCW: 0, closing: 0, short: 0 });
    let outside = 0;
    for (let v = 0; v < B.xs.length; v++) {
      // footprints are kept when their centroid is inside; edge-straddlers may poke out a little
      if (B.xs[v] < WORLD_BOUNDS.minX - 500 || B.xs[v] > WORLD_BOUNDS.maxX + 500) outside++;
      if (B.zs[v] < WORLD_BOUNDS.minZ - 500 || B.zs[v] > WORLD_BOUNDS.maxZ + 500) outside++;
    }
    expect(outside).toBe(0);
    let centreOut = 0;
    for (let i = 0; i < B.count; i++) {
      if (B.cx[i] < WORLD_BOUNDS.minX || B.cx[i] > WORLD_BOUNDS.maxX || B.cz[i] < WORLD_BOUNDS.minZ || B.cz[i] > WORLD_BOUNDS.maxZ) centreOut++;
    }
    expect(centreOut).toBe(0);
    for (const k of ['minX', 'maxX', 'minZ', 'maxZ']) expect(Number.isFinite(B.bounds[k])).toBe(true);
  });
  it('has the famous towers at the right place and height', () => {
    const sf = byName(/^Salesforce Tower$/);
    expect(near(B.height[sf], 326, 3)).toBe(true);
    const p = L(37.7897, -122.3972);
    expect(Math.hypot(B.cx[sf] - p.x, B.cz[sf] - p.z)).toBeLessThan(80);
    expect(near(B.height[byName(/^Transamerica Pyramid$/)], 260, 3)).toBe(true);
    expect(near(B.height[byName(/^181 Fremont/)], 244, 4)).toBe(true);
    // nothing taller than Salesforce; no Sutro Tower / bridge towers
    let max = 0;
    for (let i = 0; i < B.count; i++) max = Math.max(max, B.height[i]);
    expect(max).toBeLessThan(330);
    expect(byName(/Sutro Tower/)).toBe(-1);
    const gg = L(37.8199, -122.4783);
    const nt = { x: -8737, z: -21389 };
    for (let i = 0; i < B.count; i++) {
      if (B.height[i] > 60) {
        expect(Math.hypot(B.cx[i] - gg.x, B.cz[i] - gg.z)).toBeGreaterThan(1500);
        expect(Math.hypot(B.cx[i] - nt.x, B.cz[i] - nt.z)).toBeGreaterThan(300);
      }
    }
  });
  it('has plausible heights, kinds and roof colours', () => {
    let low = 0;
    let kindBad = 0;
    const lum = [];
    let saturated = 0;
    for (let i = 0; i < B.count; i++) {
      if (B.height[i] - B.minHeight[i] < 0.95 || B.height[i] < 1.9) low++;
      if (B.kind[i] > 6) kindBad++;
      const r = B.roof[3 * i];
      const g = B.roof[3 * i + 1];
      const b = B.roof[3 * i + 2];
      lum.push(0.299 * r + 0.587 * g + 0.114 * b);
      const mx = Math.max(r, g, b);
      if (mx > 0 && (mx - Math.min(r, g, b)) / mx > 0.45) saturated++;
    }
    expect(kindBad).toBe(0);
    expect(low).toBe(0);
    lum.sort((a, b) => a - b);
    expect(lum[Math.floor(lum.length * 0.02)]).toBeGreaterThan(60); // deep shadows lifted
    expect(lum[Math.floor(lum.length * 0.5)]).toBeGreaterThan(100);
    expect(lum[Math.floor(lum.length * 0.5)]).toBeLessThan(215);
    expect(saturated / B.count).toBeLessThan(0.01);
    // SF rowhouses (Outer Sunset block) are 2-3 storeys, not 6 m sheds
    const c = L(37.7545, -122.4945);
    const hs = [];
    for (let i = 0; i < B.count; i++) if (Math.abs(B.cx[i] - c.x) < 250 && Math.abs(B.cz[i] - c.z) < 250) hs.push(B.height[i]);
    hs.sort((a, b) => a - b);
    expect(hs.length).toBeGreaterThan(100);
    expect(hs[hs.length >> 1]).toBeGreaterThanOrEqual(7.8);
    expect(hs[hs.length >> 1]).toBeLessThanOrEqual(12);
    // every kind is used
    const used = new Set(B.kind);
    for (const k of Object.values(BUILDING_KIND)) expect(used.has(k)).toBe(true);
    // SFO terminal buildings are 'transport'
    const t = L(37.6155, -122.3860);
    let transport = 0;
    for (let i = 0; i < B.count; i++) if (Math.hypot(B.cx[i] - t.x, B.cz[i] - t.z) < 400 && B.kind[i] === BUILDING_KIND.transport) transport++;
    expect(transport).toBeGreaterThan(5);
  });
});

describe('roads', { timeout: 30000 }, () => {
  let R;
  beforeAll(() => {
    R = loadRoads(read('roads.bin'));
  });
  it('is within budget and matches roads.json', () => {
    const m = json('roads.json');
    expect(size('roads.bin')).toBeLessThanOrEqual(3e6);
    expect(R.count).toBe(m.count);
    expect(R.xs.length).toBe(m.vertexCount);
    for (let i = 0; i < R.count; i++) {
      expect(R.length[i]).toBeGreaterThanOrEqual(2);
      expect(R.cls[i]).toBeLessThanOrEqual(6);
    }
    for (let v = 0; v < R.xs.length; v += 5) {
      expect(R.xs[v]).toBeGreaterThanOrEqual(WORLD_BOUNDS.minX - 1);
      expect(R.xs[v]).toBeLessThanOrEqual(WORLD_BOUNDS.maxX + 1);
      expect(R.zs[v]).toBeGreaterThanOrEqual(WORLD_BOUNDS.minZ - 1);
      expect(R.zs[v]).toBeLessThanOrEqual(WORLD_BOUNDS.maxZ + 1);
    }
  });
  /** distance from (x, z) to the nearest polyline satisfying pred */
  function nearest(x, z, pred) {
    let best = Infinity;
    let bi = -1;
    for (let i = 0; i < R.count; i++) {
      if (!pred(i)) continue;
      const s = R.start[i];
      for (let k = 0; k < R.length[i] - 1; k++) {
        const ax = R.xs[s + k];
        const az = R.zs[s + k];
        const dx = R.xs[s + k + 1] - ax;
        const dz = R.zs[s + k + 1] - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        const d = Math.hypot(ax + t * dx - x, az + t * dz - z);
        if (d < best) {
          best = d;
          bi = i;
        }
      }
    }
    return { d: best, i: bi };
  }
  it('has the Golden Gate Bridge as a motorway bridge and the Broadway tunnel', () => {
    const gg = L(37.8175, -122.4785); // on the deck, mid-span
    const r = nearest(gg.x, gg.z, (i) => R.isBridge[i] === 1);
    expect(r.d).toBeLessThan(40);
    expect([ROAD_CLASS.motorway, ROAD_CLASS.trunk]).toContain(R.cls[r.i]);
    const bb = L(37.7985, -122.3775); // Bay Bridge west span: two decks (levels 1 and 2)
    expect(nearest(bb.x, bb.z, (i) => R.isBridge[i] === 1 && R.cls[i] === ROAD_CLASS.motorway && R.level[i] === 1).d).toBeLessThan(40);
    expect(nearest(bb.x, bb.z, (i) => R.isBridge[i] === 1 && R.cls[i] === ROAD_CLASS.motorway && R.level[i] === 2).d).toBeLessThan(40);
    const bt = L(37.7970, -122.4150); // Broadway tunnel
    expect(nearest(bt.x, bt.z, (i) => R.isTunnel[i] === 1).d).toBeLessThan(60);
  });
  it('has one-way flags that point along the traffic direction', () => {
    let one = 0;
    let bad = 0;
    let mw = 0;
    let mwOne = 0;
    for (let i = 0; i < R.count; i++) {
      if (R.oneway[i] > 2) bad++;
      if (R.oneway[i]) one++;
      if (R.cls[i] === ROAD_CLASS.motorway && !R.isLink[i]) {
        mw++;
        if (R.oneway[i]) mwOne++;
      }
    }
    expect(bad).toBe(0);
    expect(one).toBeGreaterThan(2000);
    expect(mwOne / mw).toBeGreaterThan(0.9); // motorways are split one-way carriageways
    // length-weighted travel direction of one-way polylines of a named street
    const heading = (name) => {
      let dx = 0;
      let dz = 0;
      for (let i = 0; i < R.count; i++) {
        if (R.names[i] !== name || !R.oneway[i]) continue;
        const s = R.start[i];
        const e = s + R.length[i] - 1;
        const sign = R.oneway[i] === 2 ? -1 : 1;
        dx += sign * (R.xs[e] - R.xs[s]);
        dz += sign * (R.zs[e] - R.zs[s]);
      }
      return { dx, dz };
    };
    expect(heading('Fell Street').dx).toBeLessThan(-500); // westbound
    expect(heading('Oak Street').dx).toBeGreaterThan(500); // eastbound
    expect(heading('Franklin Street').dz).toBeLessThan(-500); // northbound (north = -z)
    expect(heading('Gough Street').dz).toBeGreaterThan(500); // southbound
    expect(heading('Pine Street').dx).toBeLessThan(-500); // westbound
    expect(heading('Bush Street').dx).toBeGreaterThan(500); // eastbound
    // Bay Bridge west span: upper deck (level 2) westbound to SF, lower deck (level 1) eastbound
    const bb = L(37.7985, -122.3775);
    const up = nearest(bb.x, bb.z, (i) => R.isBridge[i] === 1 && R.cls[i] === ROAD_CLASS.motorway && R.level[i] === 2);
    const lo = nearest(bb.x, bb.z, (i) => R.isBridge[i] === 1 && R.cls[i] === ROAD_CLASS.motorway && R.level[i] === 1);
    const dir = (i) => R.xs[R.start[i] + R.length[i] - 1] - R.xs[R.start[i]];
    expect(R.oneway[up.i]).toBe(1);
    expect(R.oneway[lo.i]).toBe(1);
    expect(dir(up.i)).toBeLessThan(0);
    expect(dir(lo.i)).toBeGreaterThan(0);
  });
  it('has SF residential streets, named streets and motorway links', () => {
    let res = 0;
    let links = 0;
    let market = 0;
    for (let i = 0; i < R.count; i++) {
      if (R.cls[i] === ROAD_CLASS.residential) res++;
      if (R.isLink[i]) links++;
      if (R.names[i] === 'Market Street') market++;
    }
    expect(res).toBeGreaterThan(1000);
    expect(links).toBeGreaterThan(300);
    expect(market).toBeGreaterThan(0);
    const sunset = L(37.7545, -122.4945);
    expect(nearest(sunset.x, sunset.z, (i) => R.cls[i] === ROAD_CLASS.residential).d).toBeLessThan(80);
    const us101 = L(37.6300, -122.4000); // Bayshore Freeway past SFO
    expect(nearest(us101.x, us101.z, (i) => R.cls[i] === ROAD_CLASS.motorway).d).toBeLessThan(150);
  });
});
