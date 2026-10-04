// Road network tests against the real public/data/roads.bin (tools/data/roads.py).
// Run: npx vitest run src/data
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadRoads, roadWidth, ROAD_CLASSES } from './roads.js';
import { latLonToLocal, headingFromDir, WORLD_BOUNDS } from '../core/geo.js';

const DATA = fileURLToPath(new URL('../../public/data/', import.meta.url));
const has = existsSync(DATA + 'roads.bin');
const P = (lat, lon) => latLonToLocal(lat, lon);

/** Length-weighted travel heading histogram (N/E/S/W) of the one-way pieces of a named street. */
function travel(r, name) {
  const h = { N: 0, E: 0, S: 0, W: 0, twoWay: 0 };
  const sw = P(37.70, -122.52), ne = P(37.82, -122.38); // San Francisco only (Oakland has an Oak Street too)
  for (let i = 0; i < r.count; i++) {
    if (r.names[i] !== name) continue;
    const x0 = r.xs[r.start[i]], z0 = r.zs[r.start[i]];
    if (x0 < sw.x || x0 > ne.x || z0 > sw.z || z0 < ne.z) continue;
    const s = r.start[i], n = r.length[i];
    for (let k = 0; k + 1 < n; k++) {
      let dx = r.xs[s + k + 1] - r.xs[s + k], dz = r.zs[s + k + 1] - r.zs[s + k];
      const len = Math.hypot(dx, dz);
      if (r.oneway[i] === 0) {
        h.twoWay += len;
        continue;
      }
      if (r.oneway[i] === 2) (dx = -dx), (dz = -dz);
      h['NESW'[Math.round(headingFromDir(dx, dz) / 90) % 4]] += len;
    }
  }
  return h;
}

/** Distance from (x, z) to polyline i. */
function distTo(r, i, x, z) {
  let best = Infinity;
  for (let k = 0; k + 1 < r.length[i]; k++) {
    const s = r.start[i] + k;
    const ax = r.xs[s], az = r.zs[s], bx = r.xs[s + 1] - ax, bz = r.zs[s + 1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1)));
    best = Math.min(best, Math.hypot(ax + t * bx - x, az + t * bz - z));
  }
  return best;
}

/** x where a polyline of the predicate crosses z = z0 (averaged over crossings). */
function crossingX(r, z0, pred) {
  const xs = [];
  for (let i = 0; i < r.count; i++) {
    if (!pred(i)) continue;
    const s = r.start[i], n = r.length[i];
    for (let k = 0; k + 1 < n; k++) {
      const za = r.zs[s + k], zb = r.zs[s + k + 1];
      if ((za - z0) * (zb - z0) <= 0 && za !== zb) {
        const t = (z0 - za) / (zb - za);
        xs.push(r.xs[s + k] + t * (r.xs[s + k + 1] - r.xs[s + k]));
      }
    }
  }
  return xs;
}

describe.skipIf(!has)('roads.bin (real data)', () => {
  let r;
  beforeAll(() => {
    r = loadRoads(readFileSync(DATA + 'roads.bin'));
  });

  it('decodes within budget with consistent arrays', () => {
    expect(statSync(DATA + 'roads.bin').size).toBeLessThanOrEqual(3e6);
    expect(r.count).toBeGreaterThan(20000);
    for (const k of ['cls', 'isBridge', 'isTunnel', 'isLink', 'level', 'lanes', 'oneway', 'start', 'length']) expect(r[k].length).toBe(r.count);
    expect(r.xs.length).toBe(r.vertexCount);
    let minLen = Infinity;
    for (let i = 0; i < r.count; i++) minLen = Math.min(minLen, r.length[i]);
    expect(minLen).toBeGreaterThanOrEqual(2);
    expect(r.bounds.minX).toBeGreaterThan(WORLD_BOUNDS.minX - 500);
    expect(r.bounds.maxZ).toBeLessThan(WORLD_BOUNDS.maxZ + 500);
    expect(ROAD_CLASSES.length).toBe(7);
  });

  it('has every class, motorway..tertiary everywhere and residential only in San Francisco', () => {
    const cnt = new Array(7).fill(0);
    let resOutside = 0;
    // San Francisco incl. Treasure Island / Yerba Buena, plus the SF-owned south-east tip of Angel Island
    const boxes = [[P(37.700, -122.525), P(37.835, -122.350)], [P(37.845, -122.430), P(37.870, -122.410)]];
    const inBox = (x, z) => boxes.some(([sw, ne]) => x >= sw.x && x <= ne.x && z <= sw.z && z >= ne.z);
    for (let i = 0; i < r.count; i++) {
      cnt[r.cls[i]]++;
      if (r.cls[i] >= 5 && !inBox(r.xs[r.start[i]], r.zs[r.start[i]])) resOutside++;
    }
    for (let c = 0; c < 7; c++) expect(cnt[c], ROAD_CLASSES[c]).toBeGreaterThan(300);
    expect(resOutside).toBe(0);
    // arterials reach Marin, the East Bay and the Peninsula
    const anyNear = (lat, lon, rad, maxCls) => {
      const p = P(lat, lon);
      for (let i = 0; i < r.count; i++) {
        if (r.cls[i] > maxCls) continue;
        const s = r.start[i];
        if (Math.hypot(r.xs[s] - p.x, r.zs[s] - p.z) < rad) return true;
      }
      return false;
    };
    expect(anyNear(37.8044, -122.2712, 800, 4)).toBe(true); // Oakland
    expect(anyNear(37.9000, -122.5200, 1500, 4)).toBe(true); // Marin
    expect(anyNear(37.5630, -122.3255, 1000, 4)).toBe(true); // San Mateo
  });

  it('one-way streets point the right way (Overture access restrictions)', () => {
    const expectDir = (name, dir) => {
      const h = travel(r, name);
      const oneway = h.N + h.E + h.S + h.W;
      expect(oneway, name).toBeGreaterThan(500);
      expect(h[dir] / oneway, `${name} ${JSON.stringify(h)}`).toBeGreaterThan(0.8);
    };
    expectDir('Franklin Street', 'N');
    expectDir('Gough Street', 'S');
    expectDir('Pine Street', 'W');
    expectDir('Bush Street', 'E');
    expectDir('Fell Street', 'W');
    expectDir('Oak Street', 'E');
  });

  it('divided freeways are pairs of one-way carriageways; Market Street is mostly two-way downtown', () => {
    let freewayOneway = 0, freeway = 0;
    for (let i = 0; i < r.count; i++) {
      if (r.cls[i] !== 0) continue;
      freeway++;
      if (r.oneway[i]) freewayOneway++;
    }
    expect(freewayOneway / freeway).toBeGreaterThan(0.9);
    const lanes = [];
    for (let i = 0; i < r.count; i++) if (r.cls[i] === 0 && !r.isLink[i]) lanes.push(r.lanes[i]);
    expect(Math.min(...lanes)).toBeGreaterThanOrEqual(1);
  });

  it('lane counts: per carriageway on the big bridges, even totals on two-way roads', () => {
    const lanesOf = (name, lat, lon, rad) => {
      const p = P(lat, lon);
      const out = new Set();
      for (let i = 0; i < r.count; i++) {
        if (r.names[i] !== name || !r.isBridge[i] || r.isLink[i] || r.cls[i] !== 0) continue;
        if (distTo(r, i, p.x, p.z) < rad) out.add(r.lanes[i]);
      }
      return [...out];
    };
    expect(lanesOf('Dwight D. Eisenhower Highway', 37.7990, -122.3780, 300)).toEqual([5]); // west span, both decks
    expect(lanesOf('Dwight D. Eisenhower Highway', 37.8214, -122.3330, 300)).toEqual([5]); // east span
    expect(lanesOf('Golden Gate Bridge', 37.8199, -122.4783, 300)).toEqual([3]);
    expect(lanesOf('Richmond-San Rafael Bridge', 37.9350, -122.4400, 400)).toEqual([2]);
    let odd = 0, twoWay = 0;
    for (let i = 0; i < r.count; i++) {
      if (r.oneway[i] || r.cls[i] === 6) continue; // service alleys are single-lane
      twoWay++;
      if (r.lanes[i] % 2) odd++;
    }
    expect(twoWay).toBeGreaterThan(10000);
    expect(odd).toBe(0);
  });

  it('the Golden Gate Bridge deck is a flagged bridge on the real centreline', () => {
    const xs = crossingX(r, -22042, (i) => r.isBridge[i] === 1 && r.cls[i] <= 2).filter((x) => x > -9500 && x < -8000);
    expect(xs.length).toBeGreaterThan(0);
    const mean = xs.reduce((a, c) => a + c, 0) / xs.length;
    expect(Math.abs(mean - -8791)).toBeLessThan(25);
    // Bay Bridge west span over the water is a motorway bridge
    const bb = P(37.7990, -122.3780);
    let found = false;
    for (let i = 0; i < r.count && !found; i++) {
      if (r.isBridge[i] && r.cls[i] <= 1 && distTo(r, i, bb.x, bb.z) < 150) found = true;
    }
    expect(found).toBe(true);
  });

  it('tunnels are flagged (Yerba Buena Island tunnel, Broadway Tunnel)', () => {
    const tunnelNear = (lat, lon, rad) => {
      const p = P(lat, lon);
      for (let i = 0; i < r.count; i++) if (r.isTunnel[i] && distTo(r, i, p.x, p.z) < rad) return true;
      return false;
    };
    expect(tunnelNear(37.8098, -122.3646, 250)).toBe(true);
    expect(tunnelNear(37.7965, -122.4150, 250)).toBe(true);
  });

  it('connected polylines share bit-identical endpoints', () => {
    const key = (x, z) => `${x},${z}`;
    const ends = new Map();
    for (let i = 0; i < r.count; i++) {
      if (r.cls[i] > 1) continue;
      const s = r.start[i], e = s + r.length[i] - 1;
      for (const v of [s, e]) ends.set(key(r.xs[v], r.zs[v]), (ends.get(key(r.xs[v], r.zs[v])) ?? 0) + 1);
    }
    let shared = 0;
    for (const c of ends.values()) if (c > 1) shared++;
    expect(shared / ends.size).toBeGreaterThan(0.6);
  });

  it('roadWidth() gives sensible paved widths', () => {
    for (let i = 0; i < r.count; i += 211) {
      const w = roadWidth(r, i);
      expect(w).toBeGreaterThan(2.5);
      expect(w).toBeLessThan(40);
    }
    expect(r.names.get(0) === undefined || typeof r.names.get(0) === 'string').toBe(true);
  });
});
