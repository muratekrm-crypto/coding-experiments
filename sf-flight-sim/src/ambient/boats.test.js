import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { createBoatTraffic, buildFerryTrack, buildSailTrack, FERRY_ROUTES, SAIL_COURSES, BOAT_TYPES } from './boats.js';
import { wrap180 } from './track.js';
import { KT } from '../core/geo.js';

describe('ferries', () => {
  for (const route of FERRY_ROUTES) {
    it(`${route.name}: docks, dwells, cruises at ${route.kt} kt and loops seamlessly`, () => {
      const tr = buildFerryTrack(route);
      const o = {};
      let maxV = 0;
      let stoppedTime = 0;
      const dt = 1;
      for (let t = 0; t < tr.duration; t += dt) {
        tr.sample(t, o);
        maxV = Math.max(maxV, o.speed);
        if (o.speed < 0.01) stoppedTime += dt;
      }
      expect(maxV / KT).toBeGreaterThan(route.kt * 0.97);
      expect(maxV / KT).toBeLessThan(route.kt * 1.03);
      expect(stoppedTime).toBeGreaterThanOrEqual(route.dwell * 2 - 2);
      // seamless loop
      const a = {};
      const b = {};
      tr.sample(0, a);
      tr.sample(tr.duration, b);
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.01);
      expect(Math.abs(wrap180(a.heading - b.heading))).toBeLessThan(0.5);
      // no teleports: consecutive samples 1 s apart never move more than the cruise speed allows
      const p = {};
      tr.sample(0, p);
      for (let t = 1; t < tr.duration; t += 1) {
        tr.sample(t, o);
        expect(Math.hypot(o.x - p.x, o.z - p.z)).toBeLessThan(route.kt * KT * 1.05 + 0.01);
        p.x = o.x;
        p.z = o.z;
      }
    });
  }
});

describe('sailboats', () => {
  it('never point higher than ~40° into the wind (except briefly while tacking)', () => {
    for (const wind of [280, 250, 300]) {
      for (const c of SAIL_COURSES) {
        const tr = buildSailTrack(c, wind, 1);
        const o = {};
        let pinching = 0;
        let n = 0;
        let prevH = null;
        let turning = 0;
        for (let t = 0; t < tr.duration; t += 0.5) {
          tr.sample(t, o);
          const off = Math.abs(wrap180(wind - o.heading));
          const rate = prevH === null ? 0 : Math.abs(wrap180(o.heading - prevH)) / 0.5;
          prevH = o.heading;
          n++;
          if (rate > 2) {
            turning++;
            continue;
          }
          if (off < 38) pinching++;
        }
        expect(pinching / n).toBeLessThan(0.03);
        expect(turning / n).toBeLessThan(0.25);
      }
    }
  });

  it('heel and boom go to leeward', () => {
    const tr = buildSailTrack(SAIL_COURSES[0], 280, 1);
    const o = {};
    for (let t = 0; t < tr.duration; t += 3) {
      tr.sample(t, o);
      const rel = wrap180(280 - o.heading); // + = wind from starboard
      if (Math.abs(rel) < 35 || Math.abs(rel) > 155) continue; // skip tacks and gybes (boom crossing over)
      expect(Math.sign(o.heel)).toBe(-Math.sign(rel));
      expect(Math.sign(o.sail)).toBe(-Math.sign(rel));
    }
  });
});

describe('fleet', () => {
  it('is deterministic and bobs on the waves', () => {
    const a = createBoatTraffic({ seed: 4 });
    const b = createBoatTraffic({ seed: 4 });
    a.update(1234.5);
    b.update(1234.5);
    expect(a.count).toBe(b.count);
    expect(a.count).toBeGreaterThan(25);
    for (let i = 0; i < a.count; i++) {
      expect(a.boats[i].x).toBe(b.boats[i].x);
      expect(a.boats[i].roll).toBe(b.boats[i].roll);
      expect(Math.abs(a.boats[i].y)).toBeLessThan(1);
    }
    const types = new Set(a.boats.slice(0, a.count).map((x) => x.type));
    for (const t of ['ferry', 'smallferry', 'sailboat', 'container', 'tug']) expect(types.has(t)).toBe(true);
  });
});

// Regression guard on the REAL water mask (skipped when the terrain / landcover data files are absent).
const DATA = new URL('../../public/data/', import.meta.url).pathname;
const haveData = ['terrain.bin', 'terrain.json', 'landcover.png', 'landcover-hi.png'].every((f) => existsSync(DATA + f));
describe.skipIf(!haveData)('boats on the real Bay', () => {
  it('every boat track keeps its hull on the water (routes planned by tools/plan-boat-routes.mjs)', async () => {
    const { loadWaterGrid } = await import('./tools/watermask.mjs');
    const G = await loadWaterGrid({ cell: 20 });
    const wet = (x, z) => {
      const [i, j] = G.toCell(x, z);
      if (i < 0 || j < 0 || i >= G.W || j >= G.H) return true;
      return G.water[j * G.W + i] === 1;
    };
    const fleet = createBoatTraffic({ seed: 1 });
    const seen = new Set();
    const o = {};
    for (const m of fleet.members) {
      if (seen.has(m.track)) continue;
      seen.add(m.track);
      let aground = 0;
      const half = BOAT_TYPES[m.type].length * 0.45 * (m.type === 'smallferry' ? 0.74 : 1);
      for (let t = 0; t < m.track.duration; t += 2) {
        m.track.sample(t, o);
        const h = (o.heading * Math.PI) / 180;
        const fx = Math.sin(h);
        const fz = -Math.cos(h);
        const centreDry = !wet(o.x, o.z);
        const endsDry = !wet(o.x + fx * half, o.z + fz * half) && !wet(o.x - fx * half, o.z - fz * half);
        if (centreDry || endsDry) aground++;
      }
      expect(aground, `${m.name} aground samples`).toBe(0);
    }
  }, 60000);
});
