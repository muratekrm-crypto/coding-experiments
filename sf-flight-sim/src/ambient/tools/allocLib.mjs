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

/**
 * "Hostile" app-wide shapes. V8 shares hidden classes between ALL object literals with the same
 * property names in the same order — across modules — so when another system builds e.g. `{ s, x,
 * z }` or `{ x, y, z, … }` with a non-number in a field, that field turns tagged for every object of
 * the shape, ours included, and each float stored into it becomes a fresh heap number (the full app
 * made ~1.8 KB/frame of boat-sampler garbage this way; the sandbox none). The ambient per-frame
 * objects therefore start with a unique brand key; this creates the unbranded shapes they used to
 * have, with string fields, so a lost brand shows up as garbage in the allocation checks.
 * @returns {object[]} keep the result alive for the duration of the check
 */
export function poisonSharedShapes() {
  const p = 'poison';
  return [
    { s: p, x: p, z: p, hdg: p }, // track points
    { t: p, d: p, v: p }, // move profile
    { night: p, windFromDeg: p }, // boat env
    { t: p, x: p, y: p, z: p, hdg: p, pitch: p, roll: p, speed: p, alpha: p, wake: p, sail: p, s: p, moving: p, backing: p }, // boat pose
    { t: p, x: p, y: p, z: p, hdg: p, pitch: p, roll: p, gear: p, flaps: p, speed: p, flags: p, phase: p, vs: p, gy: p, alpha: p, seed: p }, // template sample
    { t: p, x: p, y: p, z: p, hdg: p, pitch: p, roll: p, s: p }, // gull pose
    { x: p, y: p, z: p, hdg: p, pitch: p, roll: p, s: p }, // pose for writePoseP
    { x: p, y: p, z: p, r: p, g: p, b: p, I: p, size: p, dx: p, dy: p, dz: p, pow: p }, // light
    { x: p, z: p, dx: p, dz: p, halfW: p, age: p, strength: p, wash: p }, // wake vertex pair
    { x: p, y: p, z: p, heading: p, type: p, model: p, name: p, speed: p, length: p, visible: p }, // boat entry
    { x: p, y: p, z: p, heading: p, type: p, callsign: p, airline: p, phase: p, runway: p, speed: p, alt: p, vs: p }, // aircraft entry
    { x: p, y: p, z: p, vx: p, vy: p, vz: p, agl: p, heading: p, acc: p, radius: p, gs: p }, // player
    { T: p, dt: p, night: p, activity: p, windFrom: p, hour: p, clockNight: p }, // frame
    { timer: p, dt: p },
    { updateMs: p },
    { T: p },
    { t: p },
    { k: p, start: p },
    { key: p, dist: p, time: p },
    { d: p, s: p },
    { d2: p, s: p },
    { boat: p, wakeAge: p, wakeK: p, entry: p, x: p, z: p, hdg: p, alpha: p },
    { active: p, id: p, stream: p, k: p, kind: p, type: p, runway: p, side: p, turn: p, start: p, delay: p, local: p, prevLocal: p, alpha: p, retireAt: p },
    { count: p, chains: p, demand: p, lastX: p, lastZ: p, lastDensity: p, truncated: p, q: p, scale: p },
  ];
}

/**
 * Camera motion for the allocation checks: returns move(), which flies the camera one 60 Hz frame
 * NW across the city at 51 m/s (the bay-tour C172) and jumps back every 8.5 km — so the road
 * allocator re-runs every ~6 s, as in the real app (QA measured its unoptimized calls there).
 * @param {{camera: import('three').Camera}} ctx
 * @returns {() => void}
 */
export function cameraFlight(ctx) {
  const cam = ctx.camera.position;
  const x0 = cam.x;
  const z0 = cam.z;
  const mv = { k: 0 };
  return () => {
    mv.k = mv.k + 1 === 10000 ? 0 : mv.k + 1;
    const d = mv.k * 0.85;
    cam.x = x0 - 0.8202 * d;
    cam.z = z0 - 0.5721 * d;
  };
}

/** A player sitting on SFO 28R (exercises the runway-protection logic every 0.25 s). */
export function probePlayer() {
  return { state: { position: new THREE.Vector3(1890, 6, 841), velocity: new THREE.Vector3(), altitudeAGL: 0, heading: 297.8 } };
}

