// Boot sequence and main loop.
import * as THREE from 'three';
import { renderer, scene, camera, quality, resize, render, trackFrameTime } from './core/engine.js';
import { env, updateSky, updateAtmosphere, csm, envScene, debugEnvRT } from './render/atmosphere.js';
import { buildLandUse, LAND, landClass } from './world/landuse.js';
import { buildHeightGrid, buildTerrain, updateTerrain, heightAt } from './world/terrain.js';
import { planRoads, buildRoadMeshes, buildTraffic } from './world/roads.js';
import { buildCity, city } from './world/city.js';
import { buildAirport, airport } from './world/airport.js';
import { updateLights } from './render/lights.js';
import { buildWater } from './world/water.js';
import { updateForest, forestStats } from './world/forest.js';
import { buildCountryside, countryside } from './world/countryside.js';
import { finishBatches, updateBatchLOD, stats as batchStats } from './world/buildings.js';
import { el } from './core/util.js';

const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
async function step(label, frac, fn) { el('loadstep').textContent = label; el('loadbar').style.width = (frac * 100).toFixed(0) + '%'; await nextFrame(); return fn(); }

const state = { mode: 'boot', freeCam: { x: 0, y: 400, z: 2000, yaw: 0, pitch: -0.2 } };

async function boot() {
  resize(true);
  await step('terrain heights', 0.1, () => buildHeightGrid());
  await step('land cover and roads', 0.25, () => buildLandUse(planRoads));
  await step('ground', 0.4, () => buildTerrain());
  await step('water', 0.45, () => buildWater());
  await step('roads', 0.5, () => buildRoadMeshes());
  await step('city', 0.6, () => buildCity());
  await step('airport', 0.62, () => buildAirport());
  await step('villages and farms', 0.64, () => buildCountryside());
  await step('traffic', 0.65, () => { state.traffic = buildTraffic(city.streets); });
  await step('instancing', 0.68, () => finishBatches());
  await step('sky', 0.7, () => updateSky(true));
  await step('ready', 1, () => {});
  el('loading').remove();
  state.mode = 'free';
  requestAnimationFrame(frame);
}

let last = performance.now();
function frame(now) {
  const ms = now - last, dt = Math.min(ms / 1000, 0.05); last = now;
  if (state.mode === 'free') {
    const f = state.freeCam;
    camera.position.set(f.x, Math.max(f.y, heightAt(f.x, f.z) + 2), f.z);
    camera.rotation.set(f.pitch, f.yaw, 0);
  }
  camera.updateMatrixWorld();
  updateTerrain(camera.position);
  updateBatchLOD(camera.position);
  updateForest(camera.position);
  updateLights(camera, renderer);
  updateAtmosphere(dt);
  city.night(env.night);
  render();
  trackFrameTime(ms, dt);
  requestAnimationFrame(frame);
}

window.SIM = { THREE, renderer, scene, camera, quality, env, state, updateSky, updateTerrain, heightAt, csm, resize, envScene, debugEnvRT, city, airport, countryside, batchStats, forestStats, updateForest, LAND, landClass };
boot().catch(e => { console.error(e); el('loaderr').textContent = String(e && e.stack || e); });
