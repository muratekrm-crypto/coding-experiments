#!/usr/bin/env node
// Per-frame allocation probe for the ambient system (Node, no WebGL).
//   node --max-semi-space-size=512 node_modules/vite-node/vite-node.mjs src/ambient/tools/allocProbe.mjs [frames]
// With a huge semi-space no scavenge runs inside a measurement window, so the growth of the V8
// used heap over N frames is exactly what those frames allocated. Prints bytes/frame for the whole
// update and for each subsystem.
import * as THREE from 'three';
import v8 from 'node:v8';
import { PerformanceObserver } from 'node:perf_hooks';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EventBus } from '../../core/bus.js';
import { World } from '../../core/world.js';
import { latLonToLocal } from '../../core/geo.js';
import { init } from '../index.js';
import { loadWaterQuery } from './planRoutes.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const FRAMES = Number(process.argv[2]) || 2000;

export async function makeProbeCtx({ time = 14, terrain = null } = {}) {
  const world = new World();
  world.terrain = terrain;
  const camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 150000);
  const p = latLonToLocal(37.79, -122.395);
  camera.position.set(p.x, 400, p.z);
  return {
    THREE,
    scene: new THREE.Scene(),
    camera,
    renderer: { domElement: { height: 540 } },
    bus: new EventBus(),
    settings: { timeOfDay: time, traffic: true, quality: 'high', wind: { speedKt: 8, fromDeg: 280 } },
    world,
    data: { binary: async (name) => new Uint8Array(readFileSync(resolve(root, 'public/data', name))).buffer },
    time: { dt: 1 / 60, elapsed: 0, frame: 0 },
    env: null,
    aircraft: null,
    landmarks: null,
    city: null,
  };
}

const used = () => v8.getHeapStatistics().used_heap_size;
let gcCount = 0;
new PerformanceObserver((list) => (gcCount += list.getEntries().length)).observe({ entryTypes: ['gc'] });
const tick = () => new Promise((r) => setImmediate(r));

/**
 * Bytes allocated per call of fn (median of the passes that saw no GC).
 * @returns {Promise<number>}
 */
export async function measureAlloc(n, fn, passes = 5) {
  const res = [];
  for (let pass = 0; pass < passes * 3 && res.length < passes; pass++) {
    await tick();
    const g0 = gcCount;
    const a = used();
    for (let i = 0; i < n; i++) fn(i);
    const b = used();
    await tick();
    if (gcCount === g0 && b >= a) res.push((b - a) / n);
  }
  res.sort((x, y) => x - y);
  return res.length ? res[res.length >> 1] : NaN;
}

async function measure(label, n, fn) {
  const v = await measureAlloc(n, fn);
  console.log(`${label.padEnd(22)} ${v.toFixed(1).padStart(9)} B/frame`);
  return v;
}

if (!process.env.VITEST) {
  const { terrain } = await loadWaterQuery();
  for (const time of [14, 21.5]) {
    const ctx = await makeProbeCtx({ time, terrain });
    // a player on the ground at SFO 28R so the protection logic runs too
    const rw = { x: 1890, z: 841 };
    ctx.aircraft = { state: { position: new THREE.Vector3(rw.x, 4 + 2, rw.z), velocity: new THREE.Vector3(), altitudeAGL: 0 } };
    const sys = await init(ctx);
    for (let i = 0; i < 6000 && !ctx.ambient.roads?.state.built; i++) sys.update(0, ctx);
    const dt = 1 / 60;
    for (let i = 0; i < 20000; i++) sys.update(dt, ctx); // warm-up (JIT)
    console.log(`--- time ${time}  (aircraft ${ctx.ambient.aircraft.length}, boats ${ctx.ambient.boats.length}, cars ${ctx.ambient.roads?.count})`);
    await measure('ambient update', FRAMES, () => sys.update(dt, ctx));
    const A = ctx.ambient;
    const F = A.frame;
    await measure('baseline (empty fn)', FRAMES, () => {});
    await measure('baseline (F.T += dt)', FRAMES, () => {
      F.T += dt;
    });
    const tr = A.boatsSystem.traffic;
    const sp = { t: 0.5, x: 0.5, y: 0.5, z: 0.5, hdg: 0.5, pitch: 0.5, roll: 0.5, speed: 0.5, alpha: 0.5, wake: 0.5, sail: 0.5, s: 1.5, moving: false, backing: false };
    const envp = { night: 0.5, windFromDeg: 280.5 };
    await measure('boat sampleAt ×all', FRAMES, () => {
      F.T += dt;
      for (let i = 0; i < tr.boats.length; i++) {
        sp.t = F.T;
        tr.sampleAt(tr.boats[i], sp, envp);
      }
    });
    await measure('boats.update', FRAMES, () => {
      F.T += dt;
      A.boatsSystem.update(F, A.boats);
    });
    await measure('birds.update', FRAMES, () => {
      F.T += dt;
      A.birds.update(F);
    });
    await measure('roads.update', FRAMES, () => {
      F.T += dt;
      A.roads.update(F);
    });
    await measure('air.step', FRAMES, () => {
      A.traffic.clock.T += dt;
      A.traffic.step();
    });
    await measure('air.guard', FRAMES, () => A.traffic.guard());
    ctx.ambient.dispose();
  }
}
