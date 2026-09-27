import { describe, it, expect, beforeAll } from 'vitest';
import * as THREE from 'three';
import { World } from '../../core/world.js';
import { EventBus } from '../../core/bus.js';
import { latLonToLocal } from '../../core/geo.js';
import { GOLDEN_GATE, BAY_BRIDGE, BUILDINGS } from './refData.js';
import { goldenGateGeometry } from './goldenGate.js';
import { bayBridgeGeometry } from './bayBridge.js';
import { LANDMARK_EXCLUSIONS, isExcluded } from './exclusions.js';
import { init } from './index.js';

function makeCtx() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 150000);
  scene.add(camera);
  return {
    THREE,
    scene,
    camera,
    bus: new EventBus(),
    world: new World(),
    settings: { spawnId: 'golden-gate', quality: 'low' },
    env: null,
    manual: true,
    time: { elapsed: 0, dt: 0, frame: 0 },
  };
}

let ctx;
let system;
let gg;
let bb;
beforeAll(async () => {
  ctx = makeCtx();
  system = await init(ctx);
  system.update(1 / 60, ctx); // manual mode: finishes every pending build
  gg = goldenGateGeometry(null);
  bb = bayBridgeGeometry(null);
}, 60000);

const hit = (x, y, z, r = 1) => ctx.world.collide(x, y, z, r);
const ggAt = (s, y, t, r = 1) => {
  const p = gg.frame.toWorld(s, y, t);
  return hit(p.x, p.y, p.z, r);
};

describe('reference geometry', () => {
  it('Golden Gate main span and tower positions match published data', () => {
    expect(gg.sT * 2).toBeGreaterThan(1278);
    expect(gg.sT * 2).toBeLessThan(1283); // 4,200 ft = 1280.2 m
    const mid = gg.frame.toWorld(0, 0, 0);
    const ref = latLonToLocal(37.8199, -122.4783); // CONTRACTS handy mid-span
    expect(Math.hypot(mid.x - ref.x, mid.z - ref.z)).toBeLessThan(50);
    // bridge axis bearing ~ 354.7° (SSE-NNW)
    const bearing = (Math.atan2(gg.frame.ux, -gg.frame.uz) * 180) / Math.PI;
    expect(((bearing + 360) % 360) - 354.7).toBeLessThan(1);
  });

  it('Golden Gate deck, cable and clearance figures', () => {
    expect(gg.roadY(0)).toBeCloseTo(75.4, 1);
    // truss bottom at mid-span ≈ 220 ft clearance
    const bottom = gg.roadY(0) + gg.deck.bottomChord - gg.deck.chordH / 2;
    expect(bottom).toBeGreaterThan(66);
    expect(bottom).toBeLessThan(68.5);
    expect(gg.cableY(gg.sT)).toBeCloseTo(224.3, 1);
    expect(gg.cableY(gg.sT) - gg.cableY(0)).toBeCloseTo(GOLDEN_GATE.cableSag, 1);
    expect(gg.stations.length).toBe(83 + 44);
  });

  it('Bay Bridge west span layout (main spans 704 m, W4 midway)', () => {
    const S = bb.S;
    expect(S.W3 - S.W2).toBeGreaterThan(700);
    expect(S.W3 - S.W2).toBeLessThan(709);
    expect(S.W6 - S.W5).toBeGreaterThan(700);
    expect(Math.abs(S.W4)).toBeLessThan(5);
    expect(bb.upper((S.W2 + S.W3) / 2) - bb.deckGap - 1.9).toBeGreaterThan(66); // 220 ft clearance
  });

  it('landmark list positions are near their reference coordinates', () => {
    const byId = Object.fromEntries(ctx.landmarks.list.map((l) => [l.id, l]));
    const sf = latLonToLocal(37.7897, -122.3972);
    expect(Math.hypot(byId.salesforce.x - sf.x, byId.salesforce.z - sf.z)).toBeLessThan(40);
    const ta = latLonToLocal(37.7952, -122.4028);
    expect(Math.hypot(byId.transamerica.x - ta.x, byId.transamerica.z - ta.z)).toBeLessThan(40);
    const su = latLonToLocal(37.7552, -122.4528);
    expect(Math.hypot(byId.sutro.x - su.x, byId.sutro.z - su.z)).toBeLessThan(40);
    const al = latLonToLocal(37.8267, -122.423);
    expect(Math.hypot(byId.alcatraz.x - al.x, byId.alcatraz.z - al.z)).toBeLessThan(60);
    expect(byId.salesforce.height).toBe(326);
    expect(byId.sutro.height).toBe(298);
  });
});

describe('ctx.landmarks contract', () => {
  it('exposes list, bridgePaths and exclusions', () => {
    const L = ctx.landmarks;
    expect(L.list.length).toBeGreaterThanOrEqual(18);
    for (const l of L.list) {
      expect(typeof l.id).toBe('string');
      expect(l.name.tr).toBeTruthy();
      expect(l.name.en).toBeTruthy();
      for (const k of ['x', 'y', 'z', 'height']) expect(Number.isFinite(l[k])).toBe(true);
    }
    for (const key of ['goldenGate', 'bayBridgeWest', 'bayBridgeEast', 'sanMateo', 'richmond', 'dumbarton']) {
      const p = L.bridgePaths[key];
      expect(p, key).toBeTruthy();
      expect(p.speedKmh).toBeGreaterThan(30);
      expect(Number.isInteger(p.lanesPerDirection) && p.lanesPerDirection >= 2).toBe(true);
      expect(p.lanes.length).toBeGreaterThanOrEqual(2);
      for (const lane of p.lanes) {
        expect(lane.length).toBeGreaterThan(5);
        for (const q of lane) for (const k of ['x', 'y', 'z']) expect(Number.isFinite(q[k])).toBe(true);
      }
    }
    expect(L.exclusions).toBe(LANDMARK_EXCLUSIONS);
    expect(L.exclusions.length).toBeGreaterThan(15);
  });

  it('traffic lanes ride on the deck surface (not inside it, not floating)', () => {
    for (const key of ['goldenGate', 'bayBridgeWest', 'bayBridgeEast', 'richmond', 'dumbarton', 'sanMateo']) {
      const lanes = ctx.landmarks.bridgePaths[key].lanes;
      for (const lane of lanes) {
        let inside = 0;
        let checked = 0;
        for (let i = 3; i < lane.length - 3; i += 5) {
          const q = lane[i];
          checked++;
          if (hit(q.x, q.y - 0.6, q.z, 0.2)) inside++;
        }
        // the road surface sits on top of the deck structure along the whole lane
        expect(inside / checked, key).toBeGreaterThan(0.8);
      }
    }
  });

  it('every landmark built with near geometry and LOD bookkeeping', () => {
    expect(system.pending).toBe(0);
    const s = ctx.landmarks.stats();
    expect(s.calls).toBeGreaterThan(20);
  });
});

describe('obstacles', () => {
  it('flying under the Golden Gate deck is clear, the deck is solid', () => {
    expect(ggAt(0, 40, 0, 6)).toBeNull();
    expect(ggAt(300, 45, 0, 6)).toBeNull();
    expect(ggAt(-500, 30, 8, 6)).toBeNull();
    const deck = ggAt(0, 72, 0, 1);
    expect(deck?.name).toBe('goldenGate');
    expect(deck?.label).toBe('Golden Gate Bridge');
    expect(ggAt(200, gg.roadY(200) - 4, 12, 1)).not.toBeNull();
  });

  it('tower legs and struts are solid, the portal openings are not', () => {
    const sT = gg.sT;
    for (const sgn of [-1, 1]) {
      expect(ggAt(sgn * sT, 100, 13.78)).not.toBeNull(); // leg
      expect(ggAt(sgn * sT, 200, -13.78)).not.toBeNull(); // leg, upper band
      expect(ggAt(sgn * sT, 116, 0)).not.toBeNull(); // portal strut
      expect(ggAt(sgn * sT, 100, 0, 4)).toBeNull(); // portal above the deck
      expect(ggAt(sgn * sT, 138, 0, 4)).toBeNull();
      expect(ggAt(sgn * sT, 18, 0, 3)).toBeNull(); // between the legs below the deck
      expect(ggAt(sgn * sT, 56, 0, 2.5)).toBeNull(); // just under the deck
      expect(ggAt(sgn * sT, 8, 0)).not.toBeNull(); // pier
    }
  });

  it('main cables and suspenders are solid', () => {
    expect(ggAt(0, gg.cableY(0), gg.tCable, 0.5)).not.toBeNull();
    expect(ggAt(-400, gg.cableY(-400), -gg.tCable, 0.5)).not.toBeNull();
    const s = 20 * 15.24;
    expect(ggAt(s + 0.28, (gg.roadY(s) + gg.cableY(s)) / 2, gg.tCable, 0.3)).not.toBeNull();
    expect(ggAt(s + 7.6, (gg.roadY(s) + gg.cableY(s)) / 2, gg.tCable, 0.3)).toBeNull();
    expect(ggAt(0, 150, 0, 5)).toBeNull(); // high above mid-span, between the cables
  });

  it('Salesforce Tower and other towers are solid; open sky is not', () => {
    const sf = latLonToLocal(...BUILDINGS.salesforce.pos);
    const h = hit(sf.x, 150, sf.z, 2);
    expect(h?.name).toBe('salesforce');
    expect(h?.label).toBe('Salesforce Tower');
    expect(hit(sf.x, 360, sf.z, 2)).toBeNull();
    const ta = latLonToLocal(...BUILDINGS.transamerica.pos);
    expect(hit(ta.x, 12 + 100, ta.z, 2)?.name).toBe('transamerica');
    const su = ctx.landmarks.list.find((l) => l.id === 'sutro');
    expect(hit(su.x - 17.8, su.y + 290, su.z, 2)?.name).toBe('sutro'); // west antenna mast
    expect(hit(su.x, su.y + 230, su.z, 2)?.name).toBe('sutro'); // top platform
    expect(hit(su.x, su.y + 290, su.z, 2)).toBeNull(); // between the three masts
    expect(hit(su.x, su.y + 60, su.z, 2)).toBeNull(); // open centre between the legs
    expect(hit(-20000, 500, 5000, 5)).toBeNull();
  });

  it('Bay Bridge towers, deck and cables collide; the main span clearance is open', () => {
    const f = bb.frame;
    const w3 = f.toWorld(bb.S.W3, 120, 10.06);
    expect(hit(w3.x, w3.y, w3.z)?.name).toBe('bayBridge');
    const mid = (bb.S.W2 + bb.S.W3) / 2;
    const under = f.toWorld(mid, 40, 0);
    expect(hit(under.x, under.y, under.z, 5)).toBeNull();
    const deck = f.toWorld(mid, bb.upper(mid) - 4, 0);
    expect(hit(deck.x, deck.y, deck.z)?.name).toBe('bayBridge');
    const cab = f.toWorld(mid, bb.cableY(mid), -10.06);
    expect(hit(cab.x, cab.y, cab.z, 0.5)?.name).toBe('bayBridge');
    const sas = bb.sas.toWorld(0, 120, 0);
    expect(hit(sas.x, sas.y, sas.z)?.name).toBe('bayBridgeEast');
  });

  it('queries are fast (≤ ~2 µs average over the Bay Area)', () => {
    const N = 100000;
    let seed = 1;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const pts = new Float64Array(N * 3);
    for (let i = 0; i < N; i++) {
      pts[i * 3] = -12000 + rnd() * 20000;
      pts[i * 3 + 1] = rnd() * 400;
      pts[i * 3 + 2] = -26000 + rnd() * 12000;
    }
    const t0 = performance.now();
    let n = 0;
    for (let i = 0; i < N; i++) if (ctx.world.collide(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2], 2)) n++;
    const us = ((performance.now() - t0) * 1000) / N;
    expect(us).toBeLessThan(4); // generous for shared CI machines; typically well below 1 µs
    expect(n).toBeGreaterThanOrEqual(0);
  });
});

describe('exclusions', () => {
  it('cover the modelled footprints and nothing unrelated', () => {
    const sf = latLonToLocal(...BUILDINGS.salesforce.pos);
    expect(isExcluded(sf.x, sf.z)).toBe('salesforce');
    const ch = latLonToLocal(...BUILDINGS.cityHall.pos);
    expect(isExcluded(ch.x, ch.z)).toBe('cityHall');
    const w3 = latLonToLocal(...BAY_BRIDGE.towers.W3);
    expect(isExcluded(w3.x, w3.z)).toBe('bayBridge-W3');
    const random = latLonToLocal(37.76, -122.43); // Mission District
    expect(isExcluded(random.x, random.z)).toBeNull();
  });
});
