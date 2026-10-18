import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadRoads } from '../data/roads.js';
import { latLonToLocal } from '../core/geo.js';
import { buildRoadNetwork, carPose, STEP } from './roadNetwork.js';
import { createTrafficAllocator } from './trafficAlloc.js';
import { loadWaterQuery } from './tools/planRoutes.mjs';
import { profileAllocations } from './tools/allocLib.mjs';
import { setFlagsFromString } from 'node:v8';

const root = resolve(import.meta.dirname, '../..');
let roads = null;
let terrain = null;
let net = null;

/** A synthetic landmark bridge path (two directions, deck 60 m) between two existing chain ends. */
function fakeBridge(n0) {
  const c = n0.chains.find((k) => k.cls === 0 && k.centred && k.length > 3000);
  const o = (k) => [n0.data[(c.start + k) * 4], n0.data[(c.start + k) * 4 + 2]];
  const [ax, az] = o(Math.floor(c.count / 3));
  const [bx, bz] = o(Math.floor((2 * c.count) / 3));
  const lane = (from, to) => Array.from({ length: 21 }, (_, i) => ({ x: from[0] + ((to[0] - from[0]) * i) / 20, y: 60, z: from[1] + ((to[1] - from[1]) * i) / 20 }));
  return { test: { lanes: [lane([ax, az], [bx, bz]), lane([bx + 30, bz + 30], [ax + 30, az + 30])], lanesPerDirection: 3, laneWidth: 3.2, speedKmh: 70 } };
}

beforeAll(async () => {
  roads = loadRoads(readFileSync(resolve(root, 'public/data/roads.bin')));
  ({ terrain } = await loadWaterQuery());
  net = buildRoadNetwork(roads, { heightAt: terrain.getHeight, isWater: terrain.isWater });
}, 60000);

describe('road network', () => {
  it('builds freeway, trunk and primary chains with uniform sampling', () => {
    const cls = [0, 0, 0];
    for (const c of net.chains) {
      cls[c.cls] += c.length;
      expect(Math.abs(c.step - STEP)).toBeLessThan(STEP * 0.5);
      expect(c.length).toBeCloseTo(c.step * (c.count - 1), 3);
    }
    expect(cls[0] / 1000).toBeGreaterThan(400); // km of motorway carriageway
    expect(cls[1] / 1000).toBeGreaterThan(50);
    expect(cls[2] / 1000).toBeGreaterThan(400);
    expect(net.samples).toBeGreaterThan(50000);
  }, 60000);

  it('keeps cars on the road surface (never under the terrain) and off open water', () => {
    let wet = 0;
    let n = 0;
    for (const c of net.chains) {
      for (let k = 0; k < c.count; k += 3) {
        const o = (c.start + k) * 4;
        const x = net.data[o];
        const y = net.data[o + 1];
        const z = net.data[o + 2];
        expect(y).toBeGreaterThanOrEqual(terrain.getHeight(x, z) + 0.15); // road lift 0.5–0.6 m minus chord sag
        if (terrain.isWater(x, z)) wet++;
        n++;
      }
    }
    expect(wet / n).toBeLessThan(0.01); // only short creek crossings remain over water
  }, 60000);

  it('respects one-way flags (chains run along the permitted direction)', () => {
    // sample one-way motorway polylines and find the chain point nearest their midpoint
    let checked = 0;
    for (let i = 0; i < roads.count && checked < 150; i += 11) {
      if (roads.cls[i] !== 0 || !roads.oneway[i] || roads.isLink[i] || roads.isTunnel[i] || roads.isBridge[i]) continue;
      const s = roads.start[i];
      const n = roads.length[i];
      if (n < 2) continue;
      const k = Math.floor((n - 1) / 2);
      const ax = roads.xs[s + k];
      const az = roads.zs[s + k];
      const bx = roads.xs[s + k + 1];
      const bz = roads.zs[s + k + 1];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 20) continue;
      const sign = roads.oneway[i] === 2 ? -1 : 1;
      const dx = ((bx - ax) / L) * sign;
      const dz = ((bz - az) / L) * sign;
      const mx = (ax + bx) / 2;
      const mz = (az + bz) / 2;
      let best = null;
      let bd = 7;
      for (const c of net.chains) {
        if (Math.hypot(c.cx - mx, c.cz - mz) > c.r + 10) continue;
        for (let j = 0; j < c.count; j++) {
          const o = (c.start + j) * 4;
          const d = Math.hypot(net.data[o] - mx, net.data[o + 2] - mz);
          if (d < bd) {
            bd = d;
            best = net.data[o + 3];
          }
        }
      }
      if (best === null) continue;
      const fx = Math.sin(best);
      const fz = -Math.cos(best);
      expect(fx * dx + fz * dz).toBeGreaterThan(0.7);
      checked++;
    }
    expect(checked).toBeGreaterThan(40);
  }, 60000);

  it('splices landmark bridge lanes onto the approach roads', () => {
    const bp = fakeBridge(net);
    const n2 = buildRoadNetwork(roads, { heightAt: terrain.getHeight, isWater: terrain.isWater, bridgePaths: bp });
    const b = n2.chains.filter((c) => c.bridge === 'test');
    expect(b.length).toBe(2);
    expect(b[0].lanes).toBe(3);
    // the deck part keeps the landmark height
    const mid = (b[0].start + Math.floor(b[0].count / 2)) * 4;
    expect(n2.data[mid + 1]).toBeGreaterThan(30);
  }, 60000);
});

describe('traffic allocation', () => {
  const downtown = latLonToLocal(37.788, -122.4);

  it('fills the pool near the camera deterministically', () => {
    const a = createTrafficAllocator(net, { capacity: 3000, seed: 5 });
    const b = createTrafficAllocator(net, { capacity: 3000, seed: 5 });
    const na = a.allocate(net.data, downtown.x, downtown.z, 1);
    const nb = b.allocate(net.data, downtown.x, downtown.z, 1);
    expect(na).toBe(nb);
    expect(na).toBeGreaterThan(1500);
    expect(na).toBeLessThanOrEqual(3000);
    expect(Array.from(a.iCar.subarray(0, na * 4))).toEqual(Array.from(b.iCar.subarray(0, nb * 4)));
  }, 60000);

  it('thins out at night (density by time of day)', () => {
    const a = createTrafficAllocator(net, { capacity: 3000, seed: 5 });
    const day = a.allocate(net.data, downtown.x, downtown.z, 1);
    const night = a.allocate(net.data, downtown.x, downtown.z, 0.15);
    expect(night).toBeLessThan(day * 0.4);
  }, 60000);

  it('vehicles stay on their lane of the chain, and same-lane cars never overlap', () => {
    const a = createTrafficAllocator(net, { capacity: 3000, seed: 9 });
    const n = a.allocate(net.data, downtown.x, downtown.z, 1);
    const byChain = new Map();
    for (const c of net.chains) byChain.set(c.start, c);
    const o = {};
    const lanes = new Map();
    for (let i = 0; i < n; i++) {
      const c = byChain.get(a.iChain[i * 4]);
      const car = { phase: a.iCar[i * 4], speed: a.iCar[i * 4 + 1], offset: a.iCar[i * 4 + 2] };
      const s0 = a.iChain[i * 4 + 3];
      const W = a.iCar[i * 4 + 3];
      for (const t of [0, 77.7, 1234.5]) {
        carPose(net.data, c, car, s0, W, t, o);
        expect(o.s).toBeGreaterThanOrEqual(s0 - 1e-6);
        expect(o.s).toBeLessThanOrEqual(s0 + W + 1e-6);
        // lateral distance from the chain centreline equals the lane offset
        const f = Math.min(c.count - 1.0001, o.s / c.step);
        const k = Math.floor(f);
        const p = (c.start + k) * 4;
        const q = p + 4;
        const fr = f - k;
        const cx = net.data[p] + (net.data[q] - net.data[p]) * fr;
        const cz = net.data[p + 2] + (net.data[q + 2] - net.data[p + 2]) * fr;
        expect(Math.abs(Math.hypot(o.x - cx, o.z - cz) - Math.abs(car.offset))).toBeLessThan(0.05);
        expect(o.y).toBeCloseTo(net.data[p + 1] + (net.data[q + 1] - net.data[p + 1]) * fr, 3);
      }
      carPose(net.data, c, car, s0, W, 500, o);
      const key = `${c.start}|${car.offset}`;
      if (!lanes.has(key)) lanes.set(key, []);
      lanes.get(key).push({ s: o.s, v: car.speed });
    }
    for (const list of lanes.values()) {
      // one speed per lane → spacing is constant in time
      expect(new Set(list.map((e) => e.v.toFixed(5))).size).toBe(1);
      list.sort((p, q) => p.s - q.s);
      for (let i = 1; i < list.length; i++) expect(list[i].s - list[i - 1].s).toBeGreaterThan(6);
    }
  }, 60000);

  it('re-centring the window only moves cars at the far window edges', () => {
    const a = createTrafficAllocator(net, { capacity: 3000, seed: 3 });
    const p1 = latLonToLocal(37.775, -122.405);
    const p2 = latLonToLocal(37.779, -122.405); // ~450 m north
    const n1 = a.allocate(net.data, p1.x, p1.z, 1);
    const before = new Map();
    const byChain = new Map(net.chains.map((c) => [c.start, c]));
    const o = {};
    const key = (i) => `${a.iChain[i * 4]}|${a.iCar[i * 4]}|${a.iCar[i * 4 + 2]}`;
    for (let i = 0; i < n1; i++) {
      carPose(net.data, byChain.get(a.iChain[i * 4]), { phase: a.iCar[i * 4], speed: a.iCar[i * 4 + 1], offset: a.iCar[i * 4 + 2] }, a.iChain[i * 4 + 3], a.iCar[i * 4 + 3], 100, o);
      before.set(key(i), { x: o.x, z: o.z });
    }
    expect(a.state.q).toBeGreaterThanOrEqual(0);
    const n2 = a.allocate(net.data, p2.x, p2.z, 1);
    let near = 0;
    let moved = 0;
    for (let i = 0; i < n2; i++) {
      const b = before.get(key(i));
      if (!b) continue;
      carPose(net.data, byChain.get(a.iChain[i * 4]), { phase: a.iCar[i * 4], speed: a.iCar[i * 4 + 1], offset: a.iCar[i * 4 + 2] }, a.iChain[i * 4 + 3], a.iCar[i * 4 + 3], 100, o);
      if (Math.hypot(b.x - p2.x, b.z - p2.z) < 1500) {
        near++;
        if (Math.hypot(o.x - b.x, o.z - b.z) > 0.01) moved++;
      }
    }
    expect(near).toBeGreaterThan(100);
    expect(moved).toBe(0);
  }, 60000);

  // (last in this file: it disables optimization of allocate() for every allocator of the worker)
  it('stays allocation-free when allocate() itself runs unoptimized (as after a deopt in the app)', async () => {
    // allocate() runs every few seconds, so after a deoptimization it can run unoptimized for several
    // calls, and unoptimized code boxes every float it computes (~0.5 MB per call before it kept to
    // small integers and left the float work to helpers that V8 optimizes within one call)
    setFlagsFromString('--allow-natives-syntax');
    const neverOptimize = new Function('f', '%NeverOptimizeFunction(f)');
    const a = createTrafficAllocator(net, { capacity: 3000, seed: 4 });
    neverOptimize(a.allocate);
    a.warm(net.data, 0, 16);
    let k = 0;
    const step = () => {
      k++; // the camera crosses downtown, ~360 m per call; the density steps now and then
      a.allocate(net.data, downtown.x - 300 * (k % 40), downtown.z + 200 * (k % 40), k % 7 === 0 ? 0.85 : 0.9);
    };
    for (let i = 0; i < 150; i++) step();
    expect(a.state.count).toBeGreaterThan(500);
    let best = Infinity;
    for (let w = 0; w < 3; w++) best = Math.min(best, (await profileAllocations(step, 60)).perFrame);
    expect(best, `${best.toFixed(0)} B per allocate() call`).toBeLessThan(2048);
  }, 120000);
});
