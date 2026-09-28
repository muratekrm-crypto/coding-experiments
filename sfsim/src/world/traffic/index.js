// I — traffic / living world → engine.traffic (ORDER.TRAFFIC).
//   roads: instanced cars/trucks/buses streaming on A2's major-road graph + E's bridge lanes (lamps at night)
//   air:   AI airliners at SFO (28L/28R arrivals, taxi, stands, pushback, 01L/01R departures) with lights
//   boats: ferries, container ships + tugs, sailboats, motorboats with wakes, bobbing and night lights
// API: engine.traffic.{roads, air, boats, group, getStats(), setEnabled(bool)}; see docs/agents/I.md.
import * as THREE from 'three';
import { ORDER } from '../../core/engine.js';
import { buildRoutes, RoadTraffic, trafficDensity } from './roads.js';
import { AirTraffic } from './air.js';
import { BoatTraffic } from './boats.js';
import { DynamicLights } from './lights.js';

const MAX_CARS = 4000, MAX_HEAVY = 520;
/** Ring buffer of per-frame costs → robust median (EMA numbers are skewed by JIT / route-planning spikes). */
class Timer {
  constructor(n = 64) { this.a = new Float32Array(n); this.i = 0; this.n = 0; }
  push(ms) { this.a[this.i] = ms; this.i = (this.i + 1) % this.a.length; this.n = Math.min(this.n + 1, this.a.length); }
  median() { if (!this.n) return 0; const b = Array.from(this.a.subarray(0, this.n)).sort((x, y) => x - y); return +b[b.length >> 1].toFixed(3); }
  max() { let m = 0; for (let k = 0; k < this.n; k++) m = Math.max(m, this.a[k]); return +m.toFixed(3); }
}
const withTimeout = (p, ms, label) => Promise.race([p, new Promise((r) => setTimeout(() => { console.warn(`[traffic] ${label}: still loading after ${ms / 1000} s, continuing`); r(null); }, ms))]);

export async function create(engine, { onProgress } = {}) {
  const level = () => { const v = engine.settings.get('traffic'); return typeof v === 'number' ? Math.max(0, Math.min(1, v)) : 0.85; };
  const lv0 = level();
  const group = new THREE.Group(); group.name = 'I:traffic';
  const dyn = new DynamicLights(engine, 2400, 'trafficLights');
  group.add(dyn.mesh);
  let roads = null, air = null, boats = null;
  const t0 = performance.now();

  // ---------------------------------------------------------------- roads
  try {
    const city = engine.data?.city;
    const graph = city?.loadRoadGraph ? await withTimeout(Promise.resolve(city.loadRoadGraph()).catch((e) => { console.warn('[traffic] road graph failed', e); return null; }), 30000, 'road graph') : null;
    let lanes = [];
    try { lanes = engine.landmarks?.getLanePaths?.() || []; } catch (e) { console.warn('[traffic] lane paths failed', e); }
    if (graph || lanes.length) {
      const routes = buildRoutes(graph, lanes, (x, z) => engine.world.getTerrainHeight(x, z));
      roads = new RoadTraffic(engine, routes, { maxCars: MAX_CARS, maxHeavy: MAX_HEAVY });
      group.add(roads.group);
    } else console.warn('[traffic] no road graph / lane paths: road traffic off');
  } catch (err) { console.warn('[traffic] road traffic disabled', err); roads = null; }
  onProgress?.(0.4);

  // ---------------------------------------------------------------- air
  try {
    air = new AirTraffic(engine, dyn, { maxAgents: Math.round(4 + 8 * lv0), maxArrivals: Math.round(4 + 4 * lv0) });
    // models load in parallel; never block the boot for long (the airliners appear when ready)
    const ready = air.init().then((ok) => { if (ok) group.add(air.group); return ok; }).catch((err) => { console.warn('[traffic] air traffic disabled', err); return false; });
    await withTimeout(ready, 30000, 'airliners');
  } catch (err) { console.warn('[traffic] air traffic disabled', err); air = null; }
  onProgress?.(0.8);

  // ---------------------------------------------------------------- boats
  try {
    boats = new BoatTraffic(engine, dyn, { sailboats: Math.round(30 + 80 * lv0), motorboats: Math.round(6 + 10 * lv0) });
    group.add(boats.group);
    for (const m of [boats.mShip, boats.mFerry]) m.layers.enable(1);   // T's planar reflections (ultra)
  } catch (err) { console.warn('[traffic] boats disabled', err); boats = null; }
  onProgress?.(1);

  engine.scene.add(group);
  const buildMs = Math.round(performance.now() - t0);
  let enabled = true, lastSim = engine.time.simTime, cpuMs = 0;
  const timer = new Timer();
  if (roads) roads.timer = new Timer(); if (air) air.timer = new Timer(); if (boats) boats.timer = new Timer();
  const apply = () => {
    const lv = level();
    enabled = lv > 0.01; group.visible = enabled;
    if (roads) { roads.maxCars = Math.round(MAX_CARS * lv); roads.maxHeavy = Math.round(MAX_HEAVY * lv); roads.radiusScale = 0.5 + 0.5 * lv; }
  };
  apply();
  const onSettings = ({ key }) => { if (key === 'traffic' || key === 'quality') apply(); };
  engine.events.on('settings', onSettings);

  const sys = {
    name: 'traffic', order: ORDER.TRAFFIC, roads, air, boats, group, buildMs,
    update(dt) {
      const simT = engine.time.simTime, sdt = Math.max(0, simT - lastSim); lastSim = simT;
      if (!enabled) return;
      const t1 = performance.now();
      const cam = engine.camera; cam.updateMatrixWorld();
      const night = engine.env.nightFactor || 0;
      const dens = Math.min(1, trafficDensity(engine.env.timeOfDay ?? 12) * (0.35 + 0.65 * level()));
      dyn.begin();
      roads?.update(simT, cam.position, cam, dens, night);
      air?.update(sdt, simT);
      boats?.update(simT, cam.position, night, 16000);
      dyn.end();
      const ms = performance.now() - t1; cpuMs = cpuMs * 0.9 + ms * 0.1; timer.push(ms);
    },
    setEnabled(v) { enabled = !!v; group.visible = enabled; },
    getStats() {
      // ms = median of the last 64 frames; msMax = worst of them (route planning / time jumps)
      const sub = (x) => (x ? { ...x.stats, ms: x.timer.median(), msMax: x.timer.max() } : null);
      return { cpuMs: timer.median(), cpuMsMax: timer.max(), buildMs, lights: dyn.n, roads: sub(roads), air: sub(air), boats: sub(boats) };
    },
    dispose() {
      engine.events.off?.('settings', onSettings);
      engine.scene.remove(group);
      roads?.dispose(); air?.dispose(); boats?.dispose(); dyn.geometry.dispose(); dyn.material.dispose();
    },
  };
  console.log(`[traffic] ready in ${buildMs} ms: ${roads ? `${roads.stats.routes} routes / ${roads.stats.km} km / ${roads.stats.cars} car slots` : 'no roads'}, ${air ? `${air.types.length} liveries / ${air.agents.length} airliners / ${air.stands.length} stands` : 'no air'}, ${boats ? `${boats.stats.boats} boats` : 'no boats'}`);
  return sys;
}
