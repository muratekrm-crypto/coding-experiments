import { describe, it, expect } from 'vitest';
import { bridgeLanePaths, roadDataPaths, packPaths, allocateVehicles, vehicleAt, fallbackBridgePaths, roadDensity, roadSpeedFactor, LOOP_GAP, splitLongPaths, createVehicleSelector } from './roads.js';

/** Synthetic roads data in the src/data/roads.js shape. */
function makeRoads(polys) {
  const xs = [];
  const zs = [];
  const start = [];
  const length = [];
  for (const p of polys) {
    start.push(xs.length);
    length.push(p.pts.length);
    for (const [x, z] of p.pts) {
      xs.push(x);
      zs.push(z);
    }
  }
  const n = polys.length;
  return {
    count: n,
    cls: Uint8Array.from(polys.map((p) => p.cls)),
    isBridge: Uint8Array.from(polys.map((p) => p.bridge ?? 0)),
    isTunnel: Uint8Array.from(polys.map((p) => p.tunnel ?? 0)),
    isLink: Uint8Array.from(polys.map((p) => p.link ?? 0)),
    lanes: Uint8Array.from(polys.map((p) => p.lanes ?? 0)),
    start: Uint32Array.from(start),
    length: Uint32Array.from(length),
    xs: Float32Array.from(xs),
    zs: Float32Array.from(zs),
  };
}

/** Distance from (x, z) to a polyline. */
function distToPath(x, z, px, pz) {
  let best = Infinity;
  for (let i = 0; i < px.length - 1; i++) {
    const ax = px[i];
    const az = pz[i];
    const dx = px[i + 1] - ax;
    const dz = pz[i + 1] - az;
    const l2 = dx * dx + dz * dz;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

describe('road network', () => {
  const R = makeRoads([
    // a divided motorway: the north-bound carriageway split into three chained ways …
    { cls: 0, lanes: 3, pts: [[0, 0], [0, -800]] },
    { cls: 0, lanes: 3, pts: [[0, -800], [200, -1600]] },
    { cls: 0, lanes: 3, pts: [[200, -1600], [200, -2600]] },
    // … and its south-bound partner 30 m to the west (on the north-bound traffic's left)
    { cls: 0, lanes: 3, pts: [[-30, -1400], [-30, -200]] },
    // a two-way primary road chained from two ways (second one drawn backwards)
    { cls: 2, lanes: 2, pts: [[1000, 0], [2000, 0]] },
    { cls: 2, lanes: 2, pts: [[3000, 300], [2000, 0]] },
    // skipped: tunnel, ramp, residential, wet bridge
    { cls: 0, tunnel: 1, pts: [[5000, 0], [5000, -900]] },
    { cls: 0, link: 1, pts: [[6000, 0], [6000, -900]] },
    { cls: 5, pts: [[7000, 0], [7000, -900]] },
    { cls: 1, bridge: 1, pts: [[8000, 0], [8000, -900]] },
  ]);
  const isWater = (x) => x > 7500;
  const paths = roadDataPaths(R, { getHeight: () => 10, isWater });

  it('chains ways, skips tunnels/ramps/minor roads/bridges over water, splits two-way roads', () => {
    expect(paths.length).toBe(4); // 2 motorway carriageways + 2 directions of the primary
    const mw = paths.find((p) => p.cls === 0 && p.x.length === 4);
    expect(mw).toBeDefined();
    expect(mw.centred).toBe(true); // one-way carriageway in drawing order
    expect(mw.lanes).toBe(3);
    expect(mw.z[0]).toBe(0);
    const sb = paths.find((p) => p.cls === 0 && p.x.length === 2);
    expect(sb.z[0]).toBe(-1400); // partner keeps its own drawing direction (south-bound)
    const prim = paths.filter((p) => p.cls === 2);
    expect(prim.length).toBe(2);
    expect(prim[0].x.length).toBe(3);
    expect(prim[0].x[0]).toBe(prim[1].x.at(-1)); // opposite directions
    expect(prim[0].centred).toBe(false);
  });

  it('vehicles stay on their lanes at all times (CPU mirror of the GPU shader)', () => {
    const bridges = bridgeLanePaths(fallbackBridgePaths());
    const all = [...bridges, ...paths];
    const pack = packPaths(all, { step: 10 });
    const alloc = allocateVehicles(pack, { budget: 1500, seed: 3 });
    expect(alloc.count).toBeGreaterThan(300);
    expect(alloc.count).toBeLessThanOrEqual(1500);
    const out = {};
    for (const drive of [0, 17.3, 250, 3600]) {
      for (let i = 0; i < alloc.count; i += 7) {
        vehicleAt(pack, alloc, i, drive, out);
        if (!out.visible) continue;
        // find the owning path by its texel range
        const start = alloc.path[i * 4];
        const e = pack.entries.find((en) => en.start === start);
        const src = all[pack.entries.indexOf(e)];
        const lateral = Math.abs(alloc.car[i * 4 + 2]);
        const d = distToPath(out.x, out.z, src.x, src.z);
        expect(Math.abs(d - lateral)).toBeLessThan(1.0 + 0.02 * lateral);
        // height follows the deck / road
        expect(Number.isFinite(out.y)).toBe(true);
      }
    }
  });

  it('keeps spacing inside a lane (no overtaking: one speed per lane)', () => {
    const pack = packPaths(paths, { step: 10 });
    const alloc = allocateVehicles(pack, { budget: 400, seed: 9 });
    const byLane = new Map();
    for (let i = 0; i < alloc.count; i++) {
      const key = `${alloc.path[i * 4]}|${alloc.car[i * 4 + 2].toFixed(2)}`;
      const list = byLane.get(key) ?? [];
      list.push(i);
      byLane.set(key, list);
    }
    const out = {};
    for (const drive of [0, 100, 1000]) {
      for (const list of byLane.values()) {
        if (list.length < 2) continue;
        const speeds = new Set(list.map((i) => alloc.car[i * 4 + 1]));
        expect(speeds.size).toBe(1);
        const L = alloc.path[list[0] * 4 + 3] + LOOP_GAP;
        const s = list.map((i) => vehicleAt(pack, alloc, i, drive, out).s).sort((a, b) => a - b);
        const loopS = list.map((i) => ((alloc.car[i * 4] + alloc.car[i * 4 + 1] * drive) % L + L) % L).sort((a, b) => a - b);
        for (let k = 1; k < loopS.length; k++) expect(loopS[k] - loopS[k - 1]).toBeGreaterThan(4);
        expect(s.length).toBe(list.length);
      }
    }
  });

  it('bridge lanes spread over lanes around their polyline and keep deck height', () => {
    const bp = fallbackBridgePaths();
    const lanes = bridgeLanePaths(bp);
    expect(lanes.length).toBe(10);
    const gg = lanes.find((l) => l.name.startsWith('Golden'));
    expect(gg.lanes).toBe(3);
    expect(Math.min(...gg.y)).toBeGreaterThan(60);
  });

  it('density follows the time of day', () => {
    expect(roadDensity(3)).toBeLessThan(0.2);
    expect(roadDensity(8)).toBeGreaterThan(0.9);
    expect(roadDensity(17.5)).toBeGreaterThan(0.9);
    expect(roadSpeedFactor(17.5)).toBeLessThan(0.7);
    expect(roadSpeedFactor(13)).toBeGreaterThan(0.8);
  });
});

describe('camera-centred vehicle selection', () => {
  const east = { x: Float64Array.from([20000, 20000]), y: new Float64Array(2), z: Float64Array.from([0, -3000]), speed: 25, lanes: 2, laneWidth: 3.5, centred: true, cls: 0, bridge: false, name: '' };
  const west = { ...east, x: Float64Array.from([-20000, -20000]) };
  const pack = packPaths(splitLongPaths([east, west]), { step: 10 });

  it('fills the budget with the pieces nearest the camera, and keeps a piece’s vehicles identical', () => {
    const sel = createVehicleSelector(pack, { budget: 100, seed: 1 });
    sel.update(19000, -1500, true);
    expect(sel.count).toBeGreaterThan(90);
    const out = {};
    for (let i = 0; i < sel.count; i++) expect(vehicleAt(pack, sel, i, 0, out).x).toBeGreaterThan(19000);
    const snap = Array.from(sel.car.slice(0, sel.count * 4));
    // small camera moves do not re-select (no pops near the player)
    expect(sel.update(19300, -1400)).toBe(false);
    // flying across the Bay switches to the other road …
    expect(sel.update(-19000, -1500)).toBe(true);
    for (let i = 0; i < sel.count; i++) expect(vehicleAt(pack, sel, i, 0, out).x).toBeLessThan(-19000);
    // … and coming back restores exactly the same vehicles
    sel.update(19000, -1500);
    expect(Array.from(sel.car.slice(0, sel.count * 4))).toEqual(snap);
  });

  it('splits long paths into ≤ 4 km pieces that join end to start', () => {
    const long = { ...east, z: Float64Array.from([0, -9500]) };
    const pieces = splitLongPaths([long]);
    expect(pieces.length).toBe(3);
    for (let k = 1; k < pieces.length; k++) {
      expect(pieces[k].z[0]).toBeCloseTo(pieces[k - 1].z.at(-1), 6);
    }
  });
});
