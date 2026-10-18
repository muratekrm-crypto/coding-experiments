// Allocation measurement helpers for the ambient system (Node, no WebGL) — used by
// allocProbe.mjs (CLI) and ambient.test.js.
//
// Uses the inspector's sampling heap profiler with objects that a scavenge already collected KEPT
// in the profile (includeObjectsCollectedByMinor/MajorGC), so it measures garbage — what the
// "zero per-frame allocations" rule is about — not retained heap, and needs no GC flags.
// Allocations are attributed to the optimized function they happen in (after inlining).
import * as THREE from 'three';
import { Session } from 'node:inspector/promises';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EventBus } from '../../core/bus.js';
import { World } from '../../core/world.js';
import { latLonToLocal } from '../../core/geo.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

/** A Node-only engine context for the ambient system (no renderer). */
export function makeProbeCtx({ time = 14, terrain = null } = {}) {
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

/**
 * Runs `step` `frames` times under the sampling heap profiler and returns the bytes allocated per
 * frame (total, and per allocation site "fn file:line <- caller <- caller").
 * @param {() => void} step
 * @param {number} frames
 * @param {{interval?: number}} [opt] sampling interval, bytes
 * @returns {Promise<{perFrame: number, sites: Array<[string, number]>}>}
 */
export async function profileAllocations(step, frames, { interval = 64 } = {}) {
  const session = new Session();
  session.connect();
  try {
    await session.post('HeapProfiler.enable');
    await session.post('HeapProfiler.startSampling', { samplingInterval: interval, includeObjectsCollectedByMinorGC: true, includeObjectsCollectedByMajorGC: true });
    for (let i = 0; i < frames; i++) step();
    const { profile } = await session.post('HeapProfiler.stopSampling');
    const sites = new Map();
    const walk = (node, stack) => {
      const cf = node.callFrame;
      const here = `${cf.functionName || '(anon)'} ${cf.url.split('/').slice(-1)[0]}:${cf.lineNumber + 1}`;
      const st = [here, ...stack].slice(0, 3);
      // the profiler's own bookkeeping (inspector messages) is not ours
      if (node.selfSize > 0 && !st.some((f) => f.includes('inspector'))) {
        const k = st.join(' <- ');
        sites.set(k, (sites.get(k) ?? 0) + node.selfSize);
      }
      for (const c of node.children) walk(c, st);
    };
    walk(profile.head, []);
    let total = 0;
    for (const v of sites.values()) total += v;
    return { perFrame: total / frames, sites: [...sites].map(([k, v]) => [k, v / frames]).sort((a, b) => b[1] - a[1]) };
  } finally {
    session.disconnect();
  }
}

/**
 * Lighting cases for the allocation checks. `env: null` = no env system (night from the clock:
 * exactly 0 or 1); the twilight cases give an env with a fractional nightFactor like the real app
 * at dawn (6.9 h is the first N-key preset) and dusk — sailboats fading, nav lights coming on.
 */
export const ALLOC_CASES = Object.freeze([
  { name: 'day', time: 14, env: null },
  { name: 'night', time: 21.5, env: null },
  { name: 'dawn', time: 6.9, env: { nightFactor: 0.446 } },
  { name: 'dusk', time: 19.3, env: { nightFactor: 0.5 } },
]);

/** A player sitting on SFO 28R (exercises the runway-protection logic every 0.25 s). */
export function probePlayer() {
  return { state: { position: new THREE.Vector3(1890, 6, 841), velocity: new THREE.Vector3(), altitudeAGL: 0, heading: 297.8 } };
}

