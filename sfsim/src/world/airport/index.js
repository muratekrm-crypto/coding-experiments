// F — San Francisco International (KSFO): pavement + FAA markings, apt.dat linear features, lights (runway,
// approach on piers over the Bay, PAPI, taxiway, beacon, guard lights), signs, tower, jet bridges, windsocks,
// ILS antennas, static airliners at gates; KOAK runway/approach lights. Physics surfaces for every pavement.
// API (engine.airport): getStands(), getTaxiNetwork(), getRunways(), stats, group.
import * as THREE from 'three';
import { ORDER } from '../../core/engine.js';
import { fetchJSON } from '../../core/net.js';
import { buildPavement, registerSurfaces } from './pavement.js';
import { LightSet, createLightField, COL } from './lights.js';
import { layoutRunwayLights, layoutApproach, layoutPapi, layoutLineLights, layoutGuardLights, runwayFrame } from './layout.js';

export async function create(engine, { onProgress } = {}) {
  const airport = engine.data?.airport;
  if (!airport?.runways?.length) { console.warn('[airport] no airport base data (engine.data.airport) — airport disabled'); onProgress?.(1); return null; }
  let fdata = null;
  try { fdata = await fetchJSON('models/airport/ksfo.json'); } catch (err) { console.warn('[airport] models/airport/ksfo.json missing — markings/lights along taxiways, signs and stands disabled', err?.message || err); }
  onProgress?.(0.1, 'airport: pavement');
  const tiles = engine.data?.tiles;
  const ground = tiles ? (x, z) => tiles.getHeight(x, z) : () => 0;
  const isWater = tiles ? (x, z) => tiles.isWater(x, z) : () => false;
  const group = new THREE.Group(); group.name = 'airport';
  engine.scene.add(group);
  const t0 = performance.now();
  const stats = { drawCalls: 0, triangles: 0, lights: 0, surfaces: 0, stands: 0, buildMs: 0 };

  // --- pavement, markings, surfaces
  const pave = buildPavement(engine, airport, fdata, ground, group);
  stats.surfaces = registerSurfaces(engine, airport, ground);
  onProgress?.(0.4, 'airport: lights');

  // --- lights
  const set = new LightSet(), piers = [];
  for (const rw of airport.runways) {
    layoutRunwayLights(set, rw, ground);
    for (const which of [0, 1]) layoutApproach(set, rw, which, ground, isWater, piers);
  }
  layoutPapi(set, airport.visualApproachLights, airport.runways, ground);
  if (fdata) { layoutLineLights(set, fdata.lightLines, ground); layoutGuardLights(set, fdata.lines, ground); }
  // rotating beacon (white / green, 12 rpm = 24 flashes/min)
  const beacon = fdata?.beacon || airport.beacon;
  if (beacon) set.add([beacon.x, ground(beacon.x, beacon.z) + 26, beacon.z], null, COL.strobe, 320, COL.green, 300, { size: 1.6, mode: 4, a: 0, b: 0.2, day: 0.25 });
  // KOAK: runway edge + threshold + approach lights only (cheap; seen across the Bay)
  const oak = new LightSet();
  for (const rw of airport.others?.KOAK?.runways || []) {
    layoutRunwayLights(oak, rw, ground, { koak: true });
    for (const which of [0, 1]) layoutApproach(oak, rw, which, ground, isWater, null, { koak: true });
  }

  const objects = { update() {}, meshes: [] };
  const extra = [];
  try {
    const { buildObjects } = await import('./objects.js');
    Object.assign(objects, await buildObjects(engine, { airport, fdata, ground, isWater, group, piers, lights: set, onProgress }));
  } catch (err) { console.warn('[airport] objects failed', err); }
  try {
    const { buildSigns } = await import('./signs.js');
    const s = buildSigns(engine, fdata?.signs || [], ground);
    if (s) { group.add(s.mesh); extra.push(s); }
  } catch (err) { console.warn('[airport] signs failed', err); }

  const field = createLightField(engine, set, { name: 'ksfo-lights' });
  if (field) group.add(field.mesh);
  const oakField = createLightField(engine, oak, { name: 'koak-lights', gain: 1.2 });
  if (oakField) engine.scene.add(oakField.mesh);
  stats.lights = set.count + oak.count;

  group.traverse((o) => { if (o.isMesh) { const g = o.geometry; stats.drawCalls++; const n = g.index ? g.index.count / 3 : (g.attributes.position?.count || 0) / 3; stats.triangles += n * (o.isInstancedMesh ? o.count : 1); } });
  stats.buildMs = Math.round(performance.now() - t0);
  stats.stands = (fdata?.stands || []).length;
  onProgress?.(1, 'airport');
  console.log(`[airport] built in ${stats.buildMs} ms: ${stats.drawCalls} meshes, ${Math.round(stats.triangles / 1000)}k tris, ${stats.lights} lights, ${stats.surfaces} surfaces`);

  const lightMats = [field?.material, oakField?.material].filter(Boolean);
  const env = engine.env;
  const sys = {
    name: 'airport', order: ORDER.WORLD, group, stats,
    update(dt, t) {
      const cam = engine.camera;
      const pa = (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)) / Math.max(1, engine.height || 540) / (cam.zoom || 1);
      const vis = env.weather?.visibility ?? 50000;
      const nf = env.nightFactor;
      // day: physical inverse-square falloff (no glare pile-up at the vanishing point); night: softened so lights carry across the Bay
      for (const m of lightMats) { const u = m.uniforms; u.uNight.value = nf; u.uPixelAngle.value = pa; u.uVis.value = 1; u.uFalloff.value = 2.0 - 0.75 * nf; }
      if (pave.lineMaterial) pave.lineMaterial.uniforms.uPixelAngle.value = pa;
      objects.update?.(dt, t, vis);
      for (const e of extra) e.update?.(dt, t);
    },
    /** Parking stands: [{ name, ref, x, z, y, heading (deg true, nose direction), size: 'medium'|'heavy', terminal, jetway, nose:{x,z} }] */
    getStands() {
      return (fdata?.stands || []).map((s) => ({ name: s.name, ref: s.ref, x: s.x, z: s.z, y: ground(s.x, s.z), heading: s.hdg, size: s.size, terminal: s.terminal, jetway: !!s.jetway, nose: s.nx !== undefined ? { x: s.nx, z: s.nz } : null, occupied: !!objects.occupied?.has(s.ref) }));
    },
    /** Taxi network from the apt.dat yellow centrelines (+ runway centrelines): { nodes: [{x,z,y}], edges: [[a,b,lengthM,kind]] } */
    getTaxiNetwork() { return taxiNetwork(airport, fdata, ground); },
    getRunways() { return airport.runways.map((rw) => { const f = runwayFrame(rw); return { id: rw.id, width: rw.width, length: f.L, ends: rw.ends.map((e) => ({ ident: e.ident, x: e.x, z: e.z, y: e.y, heading: e.heading, displaced: e.displaced })) }; }); },
    dispose() { engine.scene.remove(group); if (oakField) engine.scene.remove(oakField.mesh); },
  };
  return sys;
}

let _taxiCache = null;
function taxiNetwork(airport, fdata, ground) {
  if (_taxiCache) return _taxiCache;
  const nodes = [], edges = [];
  const T = fdata?.taxi || { nodes: [], edges: [] };
  for (const [x, z] of T.nodes) nodes.push({ x, z, y: ground(x, z), kind: 'taxi' });
  const len = (a, b) => Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z);
  for (const [a, b] of T.edges) edges.push([a, b, len(a, b), 'taxi']);
  const nTaxi = nodes.length;
  // runway centrelines (60 m nodes), connected to taxi nodes within 45 m of the centreline
  for (const rw of airport.runways) {
    const f = runwayFrame(rw), n = Math.max(2, Math.round(f.L / 60)), first = nodes.length;
    for (let i = 0; i <= n; i++) { const u = (i / n) * f.L, x = f.A.x + f.fx * u, z = f.A.z + f.fz * u; nodes.push({ x, z, y: ground(x, z), kind: 'runway', runway: rw.id }); if (i) edges.push([first + i - 1, first + i, len(first + i - 1, first + i), 'runway']); }
    for (let k = 0; k < nTaxi; k++) {
      const p = nodes[k], du = (p.x - f.A.x) * f.fx + (p.z - f.A.z) * f.fz, dv = (p.x - f.A.x) * f.rx + (p.z - f.A.z) * f.rz;
      if (du < -10 || du > f.L + 10 || Math.abs(dv) > 45) continue;
      const i = Math.max(0, Math.min(n, Math.round((du / f.L) * n)));
      edges.push([k, first + i, len(k, first + i), 'link']);
    }
  }
  _taxiCache = { nodes, edges };
  return _taxiCache;
}
