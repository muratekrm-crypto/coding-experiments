import { describe, it, expect, beforeAll } from 'vitest';
import routesData from './data/routes.json';
import { ROUTE_DEFS } from './boatRoutes.js';
import { createBoatTraffic, Track } from './boatTraffic.js';
import { loadWaterQuery, hullPoints, minSeparation } from './tools/planRoutes.mjs';
import { scanConflicts } from './tools/boatConflicts.mjs';
import { HYPER } from './boatTraffic.js';

let water = null;
beforeAll(async () => {
  water = await loadWaterQuery(); // real terrain.bin + land-cover rasters (public loaders)
}, 60000);

describe('planned boat routes', () => {
  it('cover every route definition', () => {
    for (const d of ROUTE_DEFS) expect(routesData.routes[d.id], d.id).toBeTruthy();
  }, 60000);

  it('keep sailboat loops and anchored ships clear of the powered lanes', () => {
    for (const [id, r] of Object.entries(routesData.routes)) {
      if (r.kind === 'sail') expect(minSeparation(r, routesData.routes).d, id).toBeGreaterThan(150);
      if (r.kind === 'anchored') expect(minSeparation(r, routesData.routes).d, id).toBeGreaterThan(400);
    }
  }, 60000);

  it('tracks are smooth (no kinks sharper than the boat can turn)', () => {
    for (const [id, r] of Object.entries(routesData.routes)) {
      if (r.kind === 'anchored') continue;
      const t = new Track(r.points, r.loop);
      const o1 = {};
      const o2 = {};
      for (let s = 20; s < t.length - 20; s += 10) {
        t.at(s, o1);
        t.at(s + 10, o2);
        const dh = Math.abs(((o2.hdg - o1.hdg + 540) % 360) - 180);
        expect(dh, `${id} @ ${s}`).toBeLessThan(15); // ≤ 1.5°/m ⇒ radius ≥ ~38 m (tightest: dock approaches)
      }
    }
  }, 60000);
});

describe('boat traffic', () => {
  const traffic = createBoatTraffic(routesData, { seed: 20260927 });

  it('has ferries, tour boats, ships, tugs, sailboats and anchored ships', () => {
    const kinds = new Set(traffic.boats.map((b) => b.kind));
    for (const k of ['ferry', 'tour', 'ship', 'tug', 'sail', 'anchored']) expect(kinds.has(k), k).toBe(true);
    expect(traffic.boats.length).toBeGreaterThan(25);
  }, 60000);

  it('every hull stays on water through a full cycle (docking, backing out and pivoting included)', () => {
    const o = {};
    let checked = 0;
    for (const b of traffic.boats) {
      const period = b.route.period;
      const step = Math.max(1, period / 4000);
      for (let T = 0; T < period; T += step) {
        traffic.sample(b, T, o);
        if (o.alpha < 0.02) continue;
        const h = (o.hdg * Math.PI) / 180;
        const pts = hullPoints(o.x, o.z, Math.sin(h), -Math.cos(h), b.hull, 0.9);
        for (const [x, z] of pts) {
          if (!water.isWater(x, z)) throw new Error(`${b.id} hull on land at T=${T.toFixed(0)} (${x.toFixed(0)}, ${z.toFixed(0)})`);
        }
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(50000);
  }, 60000);

  it('is deterministic and seekable', () => {
    const t2 = createBoatTraffic(routesData, { seed: 20260927 });
    const a = {};
    const c = {};
    for (let i = 0; i < traffic.boats.length; i++) {
      for (const T of [0, 1234.5, 98765.4]) {
        traffic.sample(traffic.boats[i], T, a);
        t2.sample(t2.boats[i], T, c);
        expect(c.x).toBe(a.x);
        expect(c.z).toBe(a.z);
        expect(c.hdg).toBe(a.hdg);
      }
    }
  }, 60000);

  it('ferries cruise fast, slow down to dock, dwell and turn around', () => {
    const f = traffic.boats.find((b) => b.route.id === 'sf-sausalito');
    const o = {};
    let maxV = 0;
    let docked = 0;
    let prev = null;
    let maxJump = 0;
    for (let T = 0; T < f.route.period; T += 1) {
      traffic.sample(f, T, o);
      maxV = Math.max(maxV, o.speed);
      if (Math.abs(o.speed) < 0.01) docked++;
      if (prev) {
        maxJump = Math.max(maxJump, Math.hypot(o.x - prev.x, o.z - prev.z));
        const dh = Math.abs(((o.hdg - prev.hdg + 540) % 360) - 180);
        expect(dh).toBeLessThan(15); // no heading pops (pivots are smooth; tightest dock approaches)
      }
      prev = { x: o.x, z: o.z, hdg: o.hdg };
    }
    expect(maxV).toBeGreaterThan(12);
    expect(maxV).toBeLessThan(13);
    expect(maxJump).toBeLessThan(13.1); // continuous: never faster than cruise
    expect(docked).toBeGreaterThan(2 * f.route.dwell - 5);
  }, 60000);

  it('sailboats heel and trim to the wind, and stay in port at night', () => {
    const s = traffic.boats.find((b) => b.kind === 'sail');
    const o = {};
    traffic.sample(s, 100, o, { night: 0, windFromDeg: 280 });
    expect(o.alpha).toBe(1);
    expect(Math.abs(o.roll)).toBeGreaterThan(3);
    expect(Math.abs(o.sail)).toBeGreaterThan(0.1);
    traffic.sample(s, 100, o, { night: 1, windFromDeg: 280 });
    expect(o.alpha).toBe(0);
  }, 60000);

  it('at a fixed dusk/dawn time every sailboat is either there or in port (no half-dissolved ghosts); the fleet thins out as night falls', () => {
    // QA: at the 6.9 h preset (night factor 0.446) every sailboat sat at alpha 0.52 indefinitely — a
    // dithered see-through hull under full-strength nav lights.
    const sails = traffic.boats.filter((b) => b.kind === 'sail');
    expect(sails.length).toBeGreaterThan(8);
    const o = {};
    let prev = Infinity;
    const present = {};
    for (const night of [0, 0.3, 0.35, 0.38, 0.42, 0.446, 0.48, 0.5, 0.53, 0.55, 0.6, 1]) {
      let n = 0;
      for (const b of sails) {
        traffic.sample(b, 1234, o, { night, windFromDeg: 280 });
        expect(o.alpha === 0 || o.alpha === 1, `${b.id} at night ${night}: alpha ${o.alpha}`).toBe(true);
        n += o.alpha;
      }
      expect(n, `night ${night}`).toBeLessThanOrEqual(prev);
      prev = n;
      present[night] = n;
    }
    expect(present[0.35]).toBe(sails.length);
    expect(present[0.55]).toBe(0);
    expect(present[0.446]).toBeGreaterThan(0.2 * sails.length); // dawn preset: some out, some home
    expect(present[0.446]).toBeLessThan(0.8 * sails.length);
  }, 60000);

  it('no two hulls ever overlap (periodic schedule, one hyper-period scanned)', () => {
    for (const b of traffic.boats) if (b.route.legs) expect(HYPER % b.route.period, b.id).toBeLessThan(1e-6 * HYPER + 1e-6 + (HYPER % b.route.period > b.route.period - 1e-6 ? b.route.period : 0));
    const conflicts = scanConflicts(routesData, { step: 1.5, pad: 2 });
    expect(conflicts.map((c) => `${c.a}×${c.b}@${c.t}`)).toEqual([]);
  }, 60000);

  it('hulls move continuously: no sideways jumps at the end of a turn-around (every boat, 0.25 s steps)', () => {
    // QA: the container ship jumped 10 m sideways when the pivot (on the centreline) handed over to
    // the keep-to-starboard lane. A hull may only move as fast as it sails (+ the lane blend).
    const o = {};
    for (const b of traffic.boats) {
      if (b.kind === 'anchored') continue;
      const period = b.route.period;
      let px = NaN;
      let pz = NaN;
      let pv = 0;
      let worst = 0;
      let at = 0;
      for (let T = 0; T <= period; T += 0.25) {
        traffic.sample(b, T, o);
        const v = Math.abs(o.speed);
        if (o.alpha > 0.02 && Number.isFinite(px)) {
          const d = Math.hypot(o.x - px, o.z - pz);
          const allowed = 0.25 * (1.4 * Math.max(v, pv) + 0.5) + 0.2;
          if (d - allowed > worst) {
            worst = d - allowed;
            at = T;
          }
        }
        px = o.x;
        pz = o.z;
        pv = v;
      }
      expect(worst, `${b.id} jumps ${worst.toFixed(2)} m beyond its speed at T=${at}`).toBeLessThan(0.01);
    }
  }, 120000);

  it('ships fade out at the offshore end and never fade inside the Bay', () => {
    const ship = traffic.boats.find((b) => b.kind === 'ship');
    const o = {};
    for (let T = 0; T < ship.route.period; T += 5) {
      traffic.sample(ship, T, o);
      if (o.alpha < 0.99) expect(o.x).toBeLessThan(-15000); // west of the Golden Gate (x ≈ −8800)
    }
  }, 60000);
});
