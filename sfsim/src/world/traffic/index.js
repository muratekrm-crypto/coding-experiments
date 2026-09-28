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
    const graph = city?.loadRoadGraph ? await city.loadRoadGraph().catch((e) => { console.warn('[traffic] road graph failed', e); return null; }) : null;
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
    air = new AirTraffic(engine, dyn, { maxAgents: Math.round(6 + 12 * lv0) });
    if (await air.init()) group.add(air.group); else air = null;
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
      cpuMs = cpuMs * 0.9 + (performance.now() - t1) * 0.1;
    },
    setEnabled(v) { enabled = !!v; group.visible = enabled; },
    getStats() {
      return { cpuMs: +cpuMs.toFixed(3), buildMs, lights: dyn.n, roads: roads ? { ...roads.stats, ms: +roads.stats.ms.toFixed(3) } : null,
        air: air ? { ...air.stats, ms: +air.stats.ms.toFixed(3) } : null, boats: boats ? { ...boats.stats, ms: +boats.stats.ms.toFixed(3) } : null };
    },
    dispose() {
      engine.events.off?.('settings', onSettings);
      engine.scene.remove(group);
      roads?.dispose(); air?.dispose(); boats?.dispose(); dyn.geometry.dispose(); dyn.material.dispose();
    },
  };
  console.log(`[traffic] ready in ${buildMs} ms: ${roads ? `${roads.stats.routes} routes / ${roads.stats.km} km / ${roads.stats.cars} car slots` : 'no roads'}, ${air ? `${air.types.length} liveries / ${air.agents.length} airliners / ${air.stands.length} free stands` : 'no air'}, ${boats ? `${boats.stats.boats} boats` : 'no boats'}`);
  return sys;
}
