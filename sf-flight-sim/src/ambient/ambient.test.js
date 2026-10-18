// Ambient system integration (Node, no WebGL): settings.traffic, exports, determinism, budget.
import { describe, it, expect, beforeAll } from 'vitest';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { EventBus } from '../core/bus.js';
import { World } from '../core/world.js';
import { latLonToLocal } from '../core/geo.js';
import { init } from './index.js';
import { loadWaterQuery } from './tools/planRoutes.mjs';
import { profileAllocations, probePlayer, poisonSharedShapes, cameraFlight, ALLOC_CASES } from './tools/allocLib.mjs';

const root = resolve(import.meta.dirname, '../..');
let terrain = null;

function mockCtx({ traffic = true, time = 14 } = {}) {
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
    settings: { timeOfDay: time, traffic, quality: 'high', wind: { speedKt: 8, fromDeg: 280 } },
    world,
    data: { binary: async (name) => new Uint8Array(readFileSync(resolve(root, 'public/data', name))).buffer },
    time: { dt: 1 / 30, elapsed: 0, frame: 0 },
    env: null,
    aircraft: null,
    landmarks: null,
    city: null,
  };
}

async function run(ctx, sys, frames, dt = 1 / 30) {
  for (let i = 0; i < frames; i++) {
    ctx.time.dt = dt;
    sys.update(dt, ctx);
  }
}

/** Steps (dt = 0, like the paused menu) until the time-sliced road network is ready. */
async function untilRoads(ctx, sys, max = 4000) {
  for (let i = 0; i < max && !ctx.ambient.roads?.state.built; i++) sys.update(0, ctx);
  sys.update(1 / 30, ctx);
}

beforeAll(async () => {
  ({ terrain } = await loadWaterQuery());
}, 60000);

describe('ambient system', () => {
  it('draws and exports nothing when traffic is off, and comes alive when switched on', async () => {
    const ctx = mockCtx({ traffic: false });
    const sys = await init(ctx);
    await run(ctx, sys, 20);
    expect(ctx.ambient.aircraft.length).toBe(0);
    expect(ctx.ambient.boats.length).toBe(0);
    const off = ctx.ambient.stats();
    expect(off.drawCalls).toBe(0);
    expect(off.cars).toBe(0);
    expect(ctx.scene.getObjectByName('ambient').visible).toBe(false);
    expect(ctx.world.collide(ctx.ambient.traffic.runways['SFO-28R'].x, 5, ctx.ambient.traffic.runways['SFO-28R'].z, 2000)).toBe(null);

    ctx.settings.traffic = true;
    ctx.bus.emit('settings:changed', { key: 'traffic', value: true });
    await run(ctx, sys, 20);
    await untilRoads(ctx, sys);
    const on = ctx.ambient.stats();
    expect(on.aircraft).toBeGreaterThanOrEqual(4);
    expect(on.boats).toBeGreaterThan(15);
    expect(on.cars).toBeGreaterThan(800);
    expect(on.drawCalls).toBeGreaterThan(8);
    expect(on.drawCalls).toBeLessThanOrEqual(40);
    const a = ctx.ambient.aircraft[0];
    for (const k of ['x', 'y', 'z', 'heading', 'type', 'callsign', 'airline', 'phase', 'runway']) expect(a).toHaveProperty(k);
    const b = ctx.ambient.boats[0];
    for (const k of ['x', 'y', 'z', 'heading', 'type', 'name', 'speed']) expect(b).toHaveProperty(k);
    ctx.ambient.dispose();
  }, 60000);

  it('is deterministic: same clock → same aircraft and boats', async () => {
    const c1 = mockCtx();
    const c2 = mockCtx();
    const s1 = await init(c1);
    const s2 = await init(c2);
    c1.ambient.setClock(5000);
    c2.ambient.setClock(5000);
    await run(c1, s1, 10);
    await run(c2, s2, 10);
    expect(c1.ambient.aircraft.map((a) => `${a.callsign}:${a.x.toFixed(3)},${a.y.toFixed(3)}`)).toEqual(c2.ambient.aircraft.map((a) => `${a.callsign}:${a.x.toFixed(3)},${a.y.toFixed(3)}`));
    expect(c1.ambient.boats.map((b) => `${b.x.toFixed(3)},${b.z.toFixed(3)}`)).toEqual(c2.ambient.boats.map((b) => `${b.x.toFixed(3)},${b.z.toFixed(3)}`));
    c1.ambient.dispose();
    c2.ambient.dispose();
  }, 60000);

  it('reuses its exported objects every frame (no per-frame allocation of entries)', async () => {
    const ctx = mockCtx();
    const sys = await init(ctx);
    await run(ctx, sys, 3);
    const list = ctx.ambient.aircraft;
    const first = list[0];
    const boats = ctx.ambient.boats;
    const b0 = boats[0];
    await run(ctx, sys, 5);
    expect(ctx.ambient.aircraft).toBe(list);
    expect(ctx.ambient.boats).toBe(boats);
    expect(list.includes(first)).toBe(true);
    expect(boats.includes(b0)).toBe(true);
    ctx.ambient.dispose();
  }, 60000);

  it('allocates no garbage per frame in steady state (day, night, dawn and dusk; player on a runway; hostile app-wide shapes)', async () => {
    // Sampling heap profiler with short-lived objects kept (no GC flags needed). Before the fixes the
    // update produced ~7–19 KB of garbage per frame, and ~4.4 KB at dawn/dusk (env.nightFactor
    // between 0 and 1: boat sampler boxing). The minimum over a few windows is taken so a one-off
    // JIT deopt/re-optimization inside a window cannot make the test flaky.
    // Node's V8 does not reproduce everything Chrome's mid tier (Maglev) boxes: after changing
    // per-frame code also run tools/chromeAllocProbe.mjs (real Chrome, --tier=maglev too).
    // The unbranded shapes of the per-frame objects exist with string fields (as other systems'
    // literals can make them in the full app): a lost brand key would box every float stored.
    const poison = poisonSharedShapes();
    for (const c of ALLOC_CASES) {
      const ctx = mockCtx({ time: c.time });
      ctx.env = c.env ? { ...c.env } : null;
      ctx.aircraft = probePlayer();
      const sys = await init(ctx);
      await untilRoads(ctx, sys);
      // the camera flies across the city (the road allocator re-runs every ~6 s, as in the app)
      const move = cameraFlight(ctx);
      const step = () => {
        move();
        sys.update(1 / 60, ctx);
      };
      for (let i = 0; i < 12000; i++) step(); // warm-up: let the JIT optimize the hot paths
      let best = Infinity;
      for (let w = 0; w < 3; w++) best = Math.min(best, (await profileAllocations(step, 1500)).perFrame);
      expect(best, `${c.name} (time ${c.time}): ${best.toFixed(1)} B/frame`).toBeLessThan(64);
      ctx.ambient.dispose();
      await new Promise((r) => setTimeout(r, 0)); // let the worker's RPC breathe on a loaded machine
    }
    expect(poison.length).toBeGreaterThan(10);
  }, 600000);

  it('follows the time of day: few airliners, no ferries / tour boats / tour flights at 03:00', async () => {
    const run1h = async (time) => {
      const ctx = mockCtx({ time });
      const sys = await init(ctx);
      const kinds = new Set();
      const calls = new Set();
      for (let T = 3600; T < 7200; T += 15) {
        ctx.ambient.setClock(T);
        sys.update(0, ctx);
        for (const b of ctx.ambient.boats) kinds.add(b.type);
        for (const a of ctx.ambient.aircraft) calls.add(`${a.phase === 'tour' ? 'tour' : 'sched'}:${a.callsign}`);
      }
      const st = ctx.ambient.traffic.stats;
      ctx.ambient.dispose();
      return { kinds, flown: st.spawned / (st.spawned + st.thinned), tours: [...calls].filter((c) => c.startsWith('tour:')).length };
    };
    const night = await run1h(3);
    const day = await run1h(14);
    expect(night.kinds.has('ferry')).toBe(false);
    expect(night.kinds.has('tour')).toBe(false);
    expect(night.kinds.has('anchored')).toBe(true); // the anchorage and the cargo trade never sleep
    expect(night.tours).toBe(0);
    expect(night.flown).toBeLessThan(0.35);
    expect(day.kinds.has('ferry')).toBe(true);
    expect(day.tours).toBe(3);
    expect(day.flown).toBeGreaterThan(0.6); // midday plateau (activityAt ≈ 0.6: ~3/4 of the peak schedule)
    expect(night.flown).toBeLessThan(day.flown / 3);
  }, 60000);

  it("reports a departure held short of the player's runway as phase 'hold' (off the runway)", async () => {
    const ctx = mockCtx();
    const sys = await init(ctx);
    const tr = ctx.ambient.traffic;
    // the schedule runs with nobody around until an 01L/01R departure is taxiing in
    let s = null;
    for (let T = 3600; T < 3600 + 7200 && !s; T += 2) {
      ctx.ambient.setClock(T);
      sys.update(0, ctx);
      s = tr.slots.find((x) => x.active && x.kind === 'dep' && x.local > 1 && x.local < x.tpl.marks.holdShort - 2);
    }
    expect(s).toBeTruthy();
    // the player taxis onto 28R, which 01L/01R cross: the departure stops at its hold-short line
    ctx.aircraft = probePlayer();
    for (let i = 0; i < 60 * 15; i++) sys.update(1 / 60, ctx);
    const e = ctx.ambient.aircraft.find((a) => a.callsign === s.callsign);
    expect(e?.phase).toBe('hold');
    const rw = tr.runways[s.runway];
    const lat = Math.abs(-(e.x - rw.x) * rw.dz + (e.z - rw.z) * rw.dx);
    expect(lat).toBeGreaterThan(rw.width / 2 + 40); // waits beside its runway, not on it
    ctx.ambient.dispose();
  }, 60000);

  it('switching traffic back on purges what froze onto the player: nothing solid on top of it (physics runs first)', async () => {
    // QA: traffic off → every movement freezes; the player taxis onto a frozen departure's line-up
    // point; traffic on → the next update republished the frozen AI as solid before any protection
    // tick, and world.collide hit it within 3 frames in 11 of 12 trials.
    let trials = 0;
    for (let trial = 0; trial < 4; trial++) {
      const ctx = mockCtx();
      const pos = new THREE.Vector3(-1500, 4, 900); // parked on the apron west of the runways
      ctx.aircraft = { config: { wingspan: 11, gearHeight: 1 }, state: { position: pos, velocity: new THREE.Vector3(), altitudeAGL: 0, heading: 0 } };
      const sys = await init(ctx);
      const tr = ctx.ambient.traffic;
      let s = null;
      for (let T = 3600 + trial * 900; T < 3600 + trial * 900 + 7200 && !s; T += 1) {
        ctx.ambient.setClock(T);
        sys.update(0, ctx);
        s = tr.slots.find((x) => x.active && x.kind === 'dep' && x.local > x.tpl.marks.lineup + 1 && x.local < x.tpl.marks.roll - 3);
      }
      expect(s).toBeTruthy();
      await run(ctx, sys, 7 + trial, 1 / 60); // (protection timer at some phase)
      const o = {};
      tr.sample(s, o);
      ctx.settings.traffic = false;
      ctx.bus.emit('settings:changed', { key: 'traffic', value: false });
      pos.set(o.x, o.y + 1.3, o.z); // taxied onto the frozen line-up point (same aircraft: no event)
      await run(ctx, sys, 600, 1 / 60);
      ctx.settings.traffic = true;
      ctx.bus.emit('settings:changed', { key: 'traffic', value: true });
      for (let f = 0; f < 3; f++) {
        expect(ctx.world.collide(pos.x, pos.y, pos.z, 5), `trial ${trial} frame ${f}`).toBe(null); // physics step first
        sys.update(1 / 60, ctx);
      }
      trials++;
      ctx.ambient.dispose();
    }
    expect(trials).toBe(4);
  }, 120000);

  it('sailboats at a fixed dusk factor are fully there or gone; a change of the time of day fades them over ~1.5 s', async () => {
    const ctx = mockCtx({ time: 18.9 });
    ctx.env = { nightFactor: 0.3 };
    const sys = await init(ctx);
    const mesh = ctx.ambient.boatsSystem.meshes.sail;
    const alphas = () => Array.from({ length: mesh.count }, (_, i) => mesh.geometry.attributes.iLivB.array[i * 4 + 3]);
    await run(ctx, sys, 5, 1 / 60);
    const all = mesh.count;
    expect(all).toBeGreaterThan(8);
    expect(alphas().every((a) => a === 1)).toBe(true);
    ctx.env.nightFactor = 0.446; // the 6.9 h preset's dawn level (time animated by env: a step here)
    await run(ctx, sys, 1, 1 / 60);
    expect(alphas().some((a) => a > 0 && a < 1)).toBe(true); // those heading home fade out…
    await run(ctx, sys, 120, 1 / 60);
    const left = alphas();
    expect(left.length).toBeGreaterThan(0.2 * all); // … the others stay, fully opaque
    expect(left.length).toBeLessThan(0.8 * all);
    expect(left.every((a) => a === 1)).toBe(true);
    await run(ctx, sys, 600, 1 / 60);
    expect(alphas()).toEqual(left.map(() => 1)); // and stay so
    ctx.ambient.dispose();
  }, 60000);

  it('AI aircraft and big hulls are solid obstacles', async () => {
    const ctx = mockCtx();
    const sys = await init(ctx);
    await run(ctx, sys, 3);
    const a = ctx.ambient.aircraft.find((e) => e.type !== 'ga' && e.type !== 'heli');
    expect(ctx.world.collide(a.x, a.y + 3, a.z, 1)?.name).toBe('traffic');
    const ship = ctx.ambient.boats.find((e) => e.type === 'ship' || e.type === 'anchored');
    expect(ctx.world.collide(ship.x, 8, ship.z, 1)?.name).toBe('boat');
    ctx.ambient.dispose();
  }, 60000);
});
