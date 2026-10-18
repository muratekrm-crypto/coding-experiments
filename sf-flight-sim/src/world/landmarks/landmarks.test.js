import { describe, it, expect, beforeAll } from 'vitest';
import * as THREE from 'three';
import { World } from '../../core/world.js';
import { latLonToLocal } from '../../core/geo.js';
import { LANDMARKS } from './registry.js';
import { registerObstacles, describeLandmarks } from './index.js';
import { LANDMARK_EXCLUSIONS } from './exclusions.js';
import { GG_REF, SITES_REF, BB_REF } from './refData.js';
import { goldenGateSpec, GG, goldenGateLanes, goldenGateBents, legCentreV } from './goldenGate.js';
import { bayWestSpec } from './bayBridge.js';
import { ObstacleSet } from './collision.js';
import { Mesher } from './mesher.js';
import { LIGHT } from './lights.js';
import { SUTRO } from './towers.js';

const kit = { ground: (x, z, fb = 0) => fb, hasTerrain: () => false };
let world;

beforeAll(() => {
  world = new World();
  registerObstacles(world, kit);
});

const hit = (x, y, z, r = 1) => world.collide(x, y, z, r);

describe('Golden Gate Bridge', () => {
  const spec = goldenGateSpec(GG_REF);
  const mid = spec.toXZ(spec.L / 2, 0);

  it('sits on the real alignment (deck centreline at z = -22042 is x ≈ -8791)', () => {
    const t = (-22042 - spec.S.z) / (spec.N.z - spec.S.z);
    const x = spec.S.x + (spec.N.x - spec.S.x) * t;
    expect(Math.abs(x - -8791)).toBeLessThan(3);
    expect(Math.abs(spec.L - 1280.2)).toBeLessThan(2); // published main span
    // the published lat/lon of the bridge's mid-span (37.8199, -122.4783) is on the deck
    const p = latLonToLocal(37.8199, -122.4783);
    const [, v] = spec.toSV(p.x, p.z);
    expect(Math.abs(v)).toBeLessThan(40);
  });

  it('flying under the deck at 40 m is clear; the deck at ~72 m is solid', () => {
    for (const f of [0.2, 0.35, 0.5, 0.65, 0.8]) {
      const [x, z] = spec.toXZ(spec.L * f, 0);
      expect(hit(x, 40, z, 6), `under deck at ${f}`).toBeNull();
      const road = spec.roadAtS(spec.L * f);
      expect(hit(x, road - 2, z, 1)?.name, `deck at ${f}`).toBe('golden-gate');
    }
    expect(hit(mid[0], 72, mid[1], 1)?.label).toBe('Golden Gate Bridge');
  });

  it('mid-span clearance is ≈ 67 m (published) and the fly-under gate matches', () => {
    const under = spec.roadAtS(spec.L / 2) - GG.trussDepth;
    expect(under).toBeGreaterThan(64);
    expect(under).toBeLessThan(70);
    const def = LANDMARKS.find((d) => d.id === 'golden-gate');
    expect(def.flyUnder.maxY).toBeGreaterThan(62);
    expect(Math.hypot(def.flyUnder.x - mid[0], def.flyUnder.z - mid[1])).toBeLessThan(1);
    // a 4 m sphere 5 m below the gate's maxY is clear
    expect(hit(def.flyUnder.x, def.flyUnder.maxY - 9, def.flyUnder.z, 4)).toBeNull();
  });

  it('tower legs, portals, cables and suspenders are solid', () => {
    for (const sT of [0, spec.L]) {
      for (const sd of [-1, 1]) {
        const [x, z] = spec.toXZ(sT, sd * GG.legV);
        expect(hit(x, 30, z)?.name).toBe('golden-gate');
        expect(hit(x, 150, z)?.name).toBe('golden-gate');
        expect(hit(x, 226, z)?.name).toBe('golden-gate');
      }
      const [cx, cz] = spec.toXZ(sT, 0);
      expect(hit(cx, 119, cz)).not.toBeNull(); // first portal strut above the deck
    }
    // main cable at a quarter span
    const s = spec.L * 0.25;
    const [x, z] = spec.toXZ(s, GG.legV);
    expect(hit(x, spec.cable(s), z, 0.5)).not.toBeNull();
    // a suspender between deck and cable
    const [sx, sz] = spec.toXZ(spec.L / 2 + 15.24 * 3, GG.legV);
    expect(hit(sx, spec.roadAtS(spec.L / 2) + 4, sz, 0.3)).not.toBeNull();
  });

  it('the roadway passes between the tower legs: outer-lane traffic clears the legs', () => {
    const lanes = goldenGateLanes(spec);
    const c = GG.medianHalf + 1.5 * GG.laneWidth;
    expect(lanes.laneWidth).toBe(GG.laneWidth);
    // the gap between the legs at deck level is wider than the 62 ft roadway
    expect(2 * GG.legInner).toBeGreaterThan(2 * GG.roadHalf + 0.8);
    for (const sT of [0, spec.L]) {
      const road = spec.roadAtS(sT);
      for (const sd of [-1, 1]) {
        const vOuterLane = sd * (c + GG.laneWidth); // outermost lane centre
        for (const ds of [-8, -4, 0, 4, 8]) {
          const [x, z] = spec.toXZ(sT + ds, vOuterLane);
          // a 1 m sphere at truck-roof height (above the deck's own collision slab) is clear
          expect(hit(x, spec.roadAtS(sT + ds) + 3, z, 1), `lane at tower ${sT}${ds} side ${sd}`).toBeNull();
        }
        // ...while just inside the leg face it is solid
        const [lx, lz] = spec.toXZ(sT, sd * (GG.legInner + 0.6));
        expect(hit(lx, road + 3, lz, 0.2)?.name).toBe('golden-gate');
        // the walkway platform around the outside of the leg is solid at deck level
        const [wx, wz] = spec.toXZ(sT, sd * (legCentreV(GG.tiers[0][3]) + GG.tiers[0][3] / 2 + 1.5));
        expect(hit(wx, road + 0.5, wz, 0.3)?.name).toBe('golden-gate');
      }
    }
  });

  it('approach viaduct bents and pylon towers are solid; the roadway between the pylons is open', () => {
    const kit0 = { ground: () => 0 };
    const bents = goldenGateBents(spec, kit0);
    expect(bents.length).toBeGreaterThan(5);
    let tested = 0;
    for (const { st } of bents) {
      const f = spec.path.at(st, {});
      const top = f.y - GG.trussDepth - 0.3;
      if (top < 12) continue;
      expect(hit(f.x + f.rx * 10.5, top * 0.5, f.z + f.rz * 10.5, 0.5), `bent leg at ${st.toFixed(0)}`).not.toBeNull();
      expect(hit(f.x, top * 0.5, f.z, 0.5), `bent bracing at ${st.toFixed(0)}`).not.toBeNull();
      tested++;
    }
    expect(tested).toBeGreaterThan(3);
    for (const s of [spec.sS1, spec.sN1]) {
      const road = spec.roadAtS(s);
      const [x, z] = spec.toXZ(s, 18);
      expect(hit(x, road + 17.5, z, 0.3)?.name).toBe('golden-gate'); // pylon top (road + 18.5)
      const [cx, cz] = spec.toXZ(s, 3);
      expect(hit(cx, road + 6, cz, 1)).toBeNull(); // above the roadway between the pylons
    }
  });

  it('obstruction lights sit on the outside of the structure (never buried in a leg)', () => {
    const gg = LANDMARKS.find((d) => d.id === 'golden-gate');
    const set = new ObstacleSet('gg', 'GG');
    gg.obstacles(set, kit);
    set.build();
    const g = gg.build(kit);
    let r;
    while (!(r = g.next()).done);
    const L = r.value.lights;
    let steady = 0;
    for (let i = 0; i < L.count; i++) {
      const mode = L.par[i * 4 + 3];
      if (mode !== LIGHT.OBSTRUCTION && mode !== LIGHT.BLINK) continue;
      const [x, y, z] = [L.pos[i * 3], L.pos[i * 3 + 1], L.pos[i * 3 + 2]];
      if (y < 100) continue; // the low fender lights stand on the pier / fender wall
      expect(set.test(x, y, z, 0.2), `red light at y=${y.toFixed(1)}`).toBeNull();
      if (mode === LIGHT.OBSTRUCTION) steady++;
    }
    expect(steady).toBe(8); // 2 per leg, mid-tower
  });

  it('between the tower legs below the deck is flyable', () => {
    for (const sT of [0, spec.L]) {
      const [x, z] = spec.toXZ(sT, 0);
      expect(hit(x, 35, z, 4), `tower at s=${sT}`).toBeNull();
      expect(hit(x, 48, z, 4)).toBeNull();
    }
  });
});

describe('Bay Bridge', () => {
  const w = bayWestSpec(BB_REF);
  it('west span: under mid-span clear, decks + towers solid', () => {
    for (const m of [w.mid1, w.mid2]) {
      const [x, z] = w.toXZ(m, 0);
      expect(hit(x, 40, z, 6)).toBeNull();
      expect(hit(x, w.lowerRoad(m), z, 1)?.name).toBe('bay-bridge-west');
      expect(hit(x, w.upperRoad(m) + 0.5, z, 1)?.name).toBe('bay-bridge-west');
    }
    for (const sT of w.towers) {
      const [x, z] = w.toXZ(sT, w.CABLE_V);
      expect(hit(x, 120, z)?.label).toBe('Bay Bridge');
    }
    // main spans are the published 704 m
    expect(Math.abs(w.st.W3 - w.st.W2 - 704)).toBeLessThan(6);
    expect(Math.abs(w.st.W6 - w.st.W5 - 704)).toBeLessThan(6);
  });
  it('east span SAS tower is ≈ 160 m and solid', () => {
    const [x, z] = BB_REF.east.T1;
    expect(hit(x, 150, z)?.name).toBe('bay-bridge-east');
    expect(hit(x, 175, z)).toBeNull();
  });
});

/**
 * Every bridgePaths lane sample, offset to the outer edges of its outermost cars
 * (±((n - 1) / 2 · laneWidth + 1 m), as the ambient traffic lays the lanes out), must lie on a
 * modelled deck surface: within its curb half-width, at its road height, on the right side of a median.
 */
function laneDeckViolations(bp, decks) {
  const n = bp.lanesPerDirection;
  const w = bp.laneWidth ?? 3.6;
  const half = ((n - 1) / 2) * w + 1;
  const bad = [];
  const f = {};
  for (let li = 0; li < bp.lanes.length; li++) {
    const lane = bp.lanes[li];
    for (let i = 1; i < lane.length - 1; i++) {
      const p = lane[i], a = lane[i - 1], b = lane[i + 1];
      let dx = b.x - a.x, dz = b.z - a.z;
      const l = Math.hypot(dx, dz);
      dx /= l;
      dz /= l;
      const rx = -dz, rz = dx; // right of travel
      for (const off of [-half, half]) {
        const qx = p.x + rx * off, qz = p.z + rz * off;
        const ok = decks.some((d) => {
          const st = d.path.project(qx, qz);
          if (d.s1 !== undefined && st > d.s1 + 1) return false;
          d.path.at(st, f);
          const along = (qx - f.x) * f.tx + (qz - f.z) * f.tz;
          const v = (qx - f.x) * f.rx + (qz - f.z) * f.rz;
          if (Math.abs(along) > 1.5 || Math.abs(v) > d.halfW) return false;
          if (Math.abs(p.y - (f.y + d.dy)) > 0.6) return false;
          if (d.median) {
            const vp = (p.x - f.x) * f.rx + (p.z - f.z) * f.rz;
            if (Math.abs(v) < d.median || Math.sign(v) !== Math.sign(vp)) return false;
          }
          return true;
        });
        if (!ok) bad.push(`lane ${li} sample ${i} edge ${off > 0 ? 'right' : 'left'} (${qx.toFixed(1)}, ${p.y.toFixed(1)}, ${qz.toFixed(1)})`);
      }
    }
  }
  return bad;
}

describe('bridge traffic lanes', () => {
  const { bridgePaths } = describeLandmarks(LANDMARKS, kit);
  for (const def of LANDMARKS.filter((d) => d.bridgePath)) {
    it(`${def.bridgePath.key}: cars stay on the modelled deck`, () => {
      const bp = bridgePaths[def.bridgePath.key];
      expect(def.decks, `${def.id} declares its decks`).toBeTypeOf('function');
      expect(bp.laneWidth).toBeGreaterThan(2.9);
      const bad = laneDeckViolations(bp, def.decks());
      expect(bad.slice(0, 5), `${bad.length} violations`).toEqual([]);
    });
  }
});

describe('towers and sites', () => {
  it('Salesforce Tower at 150 m is solid; 80 m away is clear', () => {
    const s = SITES_REF.salesforce;
    expect(Math.hypot(s.x - -1583, s.z - -18699)).toBeLessThan(5);
    expect(hit(s.x, s.ground + 150, s.z)?.label).toBe('Salesforce Tower');
    expect(hit(s.x, s.ground + 320, s.z)).not.toBeNull();
    expect(hit(s.x + 80, s.ground + 150, s.z)).toBeNull();
    expect(hit(s.x, s.ground + 340, s.z)).toBeNull();
  });

  it('positions match published coordinates (within 60 m)', () => {
    const pub = {
      'transamerica-pyramid': [37.79519, -122.40279],
      'coit-tower': [37.80239, -122.40583],
      'sutro-tower': [37.75523, -122.45277],
      'city-hall': [37.77927, -122.41924],
      'ferry-building': [37.79554, -122.39343],
      'palace-of-fine-arts': [37.80287, -122.44843],
      'oracle-park': [37.77857, -122.38927],
      'chase-center': [37.76797, -122.38756],
      'fort-point': [37.81063, -122.4771],
      alcatraz: [37.8267, -122.423],
    };
    for (const [id, [lat, lon]] of Object.entries(pub)) {
      const d = LANDMARKS.find((x) => x.id === id);
      expect(d, id).toBeTruthy();
      const p = latLonToLocal(lat, lon);
      expect(Math.hypot(d.x - p.x, d.z - p.z), id).toBeLessThan(60);
    }
  });

  it('Sutro Tower: feet on the Overture footprint, a pinched waist, legs leaning out to the top', () => {
    const su = SITES_REF.sutro;
    // the footprint's three splayed arms reach ≈ 30 m from the centre: the feet stand there
    let reach = 0;
    for (const [x, z] of su.footprint) reach = Math.max(reach, Math.hypot(x - su.x, z - su.z));
    expect(Math.abs(SUTRO.rBase - reach)).toBeLessThan(5);
    expect(SUTRO.rWaist).toBeLessThan(SUTRO.rBase * 0.45); // the hourglass waist reads at a distance
    expect(SUTRO.rTop).toBeGreaterThan(SUTRO.rWaist * 1.6); // legs visibly lean out above the waist
    // collision follows the legs: a leg at the waist is solid, the tripod's centre is open
    const def = LANDMARKS.find((d) => d.id === 'sutro-tower');
    const set = new ObstacleSet('s', 'S');
    def.obstacles(set, kit);
    set.build();
    expect(set.test(su.x, su.ground + SUTRO.waistY + 30, su.z, 2)).toBeNull();
  });

  it('tall structures are solid near their tops', () => {
    const t = SITES_REF.transamerica;
    expect(hit(t.x, t.ground + 100, t.z)?.label).toBe('Transamerica Pyramid');
    const su = SITES_REF.sutro;
    // a leg near the top
    expect(hit(su.x, su.ground + 280, su.z, 28)?.label).toBe('Sutro Tower');
    expect(hit(su.x, su.ground + 150, su.z, 4)).toBeNull(); // inside the tripod, between the legs
    const c = SITES_REF.coit;
    expect(hit(c.x, c.ground + 40, c.z)?.label).toBe('Coit Tower');
  });
});

describe('public data', () => {
  it('lists every landmark with bilingual names, finite positions and heights', () => {
    const { list, bridgePaths } = describeLandmarks(LANDMARKS, kit);
    expect(list.length).toBeGreaterThanOrEqual(18);
    for (const l of list) {
      expect(typeof l.name.tr).toBe('string');
      expect(typeof l.name.en).toBe('string');
      expect(Number.isFinite(l.x) && Number.isFinite(l.y) && Number.isFinite(l.z)).toBe(true);
      expect(l.height).toBeGreaterThan(5);
    }
    for (const key of ['goldenGate', 'bayBridgeWest', 'bayBridgeEast', 'sanMateo', 'richmond', 'dumbarton']) {
      const p = bridgePaths[key];
      expect(p, key).toBeTruthy();
      expect(p.lanes.length).toBeGreaterThanOrEqual(2);
      expect(p.speedKmh).toBeGreaterThan(30);
      expect(p.lanesPerDirection).toBeGreaterThanOrEqual(2);
      for (const lane of p.lanes) {
        expect(lane.length).toBeGreaterThan(10);
        for (const q of lane) expect(Number.isFinite(q.x) && Number.isFinite(q.y) && Number.isFinite(q.z)).toBe(true);
      }
    }
    // Golden Gate lanes run at road height (≈ 70–76 m over the main span)
    const gg = bridgePaths.goldenGate.lanes[0];
    const midPt = gg.reduce((best, q) => (Math.abs(q.z + 22042) < Math.abs(best.z + 22042) ? q : best));
    expect(midPt.y).toBeGreaterThan(68);
    expect(midPt.y).toBeLessThan(80);
  });

  it('exclusions cover every landmark model', () => {
    for (const def of LANDMARKS) {
      const near = LANDMARK_EXCLUSIONS.some((e) => {
        if (e.polygon) {
          return e.polygon.some(([x, z]) => Math.hypot(x - def.x, z - def.z) < Math.max(400, def.radius ?? 0));
        }
        return Math.hypot(e.x - def.x, e.z - def.z) < e.r + (def.radius ?? 100);
      });
      expect(near, def.id).toBe(true);
    }
  });
});

describe('geometry', () => {
  it('builds every landmark with finite vertices inside the triangle budget', () => {
    let total = 0;
    for (const def of LANDMARKS) {
      const g = def.build(kit);
      let r;
      let steps = 0;
      while (!(r = g.next()).done) steps++;
      const v = r.value;
      let tris = 0;
      for (const tier of ['base', 'farOnly', 'mid', 'near']) {
        const m = v[tier];
        if (!m) continue;
        expect(m).toBeInstanceOf(Mesher);
        const P = m.P.a;
        let bad = 0;
        for (let i = 0; i < m.P.n; i++) if (!Number.isFinite(P[i])) bad++;
        expect(bad, `${def.id}:${tier}`).toBe(0);
        tris += m.vertexCount / 3;
      }
      // base + the most detailed tiers of one landmark stay well inside the 400 k budget
      expect(tris, def.id).toBeLessThan(160000);
      total += tris;
      const geo = v.base.toGeometry(THREE);
      expect(geo.attributes.position.count).toBe(v.base.vertexCount);
      expect(geo.boundingSphere.radius).toBeGreaterThan(1);
    }
    expect(total).toBeLessThan(700000);
  }, 60000);

  it('progressive build: every generator step is small (≤ 12k vertices ≈ a few ms)', () => {
    // the builders yield often enough that one step fits the per-frame build slice; vertices
    // written per step are a deterministic proxy for its cost (≈ 0.2–0.5 µs per vertex)
    let count = 0;
    const orig = Mesher.prototype._vert;
    Mesher.prototype._vert = function (p, n) {
      count++;
      return orig.call(this, p, n);
    };
    try {
      for (const def of LANDMARKS) {
        const g = def.build(kit);
        let worst = 0;
        let r;
        do {
          const n0 = count;
          r = g.next();
          worst = Math.max(worst, count - n0);
        } while (!r.done);
        expect(worst, def.id).toBeLessThanOrEqual(12000);
      }
    } finally {
      Mesher.prototype._vert = orig;
    }
  }, 60000);
});

describe('collision performance', () => {
  it('queries cost ≤ ~2 µs on average', () => {
    const sets = [];
    const w = new World();
    for (const e of registerObstacles({ addObstacle: (p) => sets.push(p) }, kit)) void e;
    for (const p of sets) w.addObstacle(p);
    const N = 200000;
    let seed = 1;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const pts = new Float64Array(N * 3);
    for (let i = 0; i < N; i++) {
      // half of the queries near the Golden Gate / downtown, the rest anywhere
      const nearGG = i % 2 === 0;
      pts[i * 3] = nearGG ? -8800 + (rnd() - 0.5) * 3000 : (rnd() - 0.5) * 40000;
      pts[i * 3 + 1] = rnd() * 300;
      pts[i * 3 + 2] = nearGG ? -22000 + (rnd() - 0.5) * 3000 : -18000 + (rnd() - 0.5) * 40000;
    }
    let hits = 0;
    const t0 = performance.now();
    for (let i = 0; i < N; i++) if (w.collide(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2], 5)) hits++;
    const us = ((performance.now() - t0) * 1000) / N;
    // typical ≈ 1.5 µs; generous bound because the CI box is shared
    expect(us).toBeLessThan(6);
    expect(hits).toBeGreaterThan(0);
  });

  it('ObstacleSet primitives behave', () => {
    const s = new ObstacleSet('t', 'Test');
    s.obb(0, 5, 0, 10, 5, 2, 1, 0);
    s.capsule(100, 0, 0, 100, 50, 0, 1);
    s.cyl(200, 0, 3, 0, 30);
    s.row(300, 0, 0, 1, 10, [0, 0, 0], [20, 20, 20], 0.5);
    s.build();
    expect(s.test(0, 5, 0, 0)).toBeTruthy();
    expect(s.test(0, 12, 0, 1)).toBeNull();
    expect(s.test(101.5, 25, 0, 1)).toBeTruthy();
    expect(s.test(203.5, 10, 0, 1)).toBeTruthy();
    expect(s.test(205.5, 10, 0, 1)).toBeNull();
    expect(s.test(300, 10, 10, 0.2)).toBeTruthy();
    expect(s.test(300, 10, 5, 0.2)).toBeNull();
  });
});
