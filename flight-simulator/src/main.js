// Boot sequence, hangar ↔ flight modes and the main loop.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { renderer, scene, camera, quality, resize, render, trackFrameTime } from './core/engine.js';
import { env, updateSky, updateAtmosphere, csm, setShadowQuality } from './render/atmosphere.js';
import { updateLights } from './render/lights.js';
import { initClouds, updateClouds, clouds, WEATHER } from './render/clouds.js';
import { buildLandUse, LAND, landClass, SURF } from './world/landuse.js';
import { buildHeightGrid, buildTerrain, updateTerrain, heightAt } from './world/terrain.js';
import { planRoads, buildRoadMeshes, buildTraffic } from './world/roads.js';
import { buildCity, city } from './world/city.js';
import { buildAirport, airport, STAND_X, onPavement } from './world/airport.js';
import { buildWater } from './world/water.js';
import { updateForest, forestStats } from './world/forest.js';
import { buildCountryside, countryside } from './world/countryside.js';
import { finishBatches, updateBatchLOD, stats as batchStats } from './world/buildings.js';
import { RUNWAY, CITY } from './world/layout.js';
import { FLEET } from './aircraft/fleet.js';
import { buildAircraft, animateAircraft } from './aircraft/build.js';
import { createFlight, spawn, stepFlight, estimate } from './sim/flight.js';
import { getUpgrades } from './sim/upgrades.js';
import { key, shift, sticks, onKey, bindMouse, consumeMouse, input } from './ui/input.js';
import { cam, CAMS, updateCamera, sizeOf } from './ui/camera.js';
import { drawHud, toast, clearHud, hud } from './ui/hud.js';
import { hangar, showHangar, select, toggleHelp } from './ui/hangar.js';
import { updateAudio, setMuted, isMuted, chirp } from './ui/audio.js';
import { el } from './core/util.js';

const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
async function step(label, frac, fn) { el('loadstep').textContent = label; el('loadbar').style.width = (frac * 100).toFixed(0) + '%'; await nextFrame(); return fn(); }

const state = { mode: 'boot', ac: null, P: null, paused: false, orbit: 0, crashShown: false, tdShown: null, display: new THREE.Vector3(300, 0, -505) };

/* ---------------- parked aircraft (merged into a few meshes each) ---------------- */
function parkAircraft(id, x, z, yaw) {
  const spec = FLEET.find(f => f.id === id), ac = buildAircraft(spec, { lights: false, parked: true });
  const g = Math.min(...ac.gearPoints.map(p => p.y));
  ac.root.position.set(x, 0.1 - g, z); ac.root.rotation.y = yaw; ac.root.updateMatrixWorld(true);
  const byMat = new Map();
  ac.root.traverse(o => { if (!o.isMesh || !o.visible || o.material.transparent) return; const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    geo.applyMatrix4(o.matrixWorld); if (!byMat.has(o.material)) byMat.set(o.material, []); byMat.get(o.material).push(geo); });
  for (const [mat, list] of byMat) { const merged = mergeGeometries(list); if (!merged) continue; const m = new THREE.Mesh(merged, mat); m.castShadow = true; m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'parked-' + id; scene.add(m); }
  airport.boxes.push({ x, z, w: spec.dims.span * 0.9, d: spec.dims.L * 0.9, h: spec.dims.H * 0.8 });
}

async function boot() {
  resize(true);
  await step('clouds', 0.03, () => initClouds());
  await step('terrain heights', 0.06, () => buildHeightGrid());
  await step('land cover and roads', 0.18, () => buildLandUse(planRoads));
  await step('ground', 0.3, () => buildTerrain());
  await step('lakes and river', 0.36, () => buildWater());
  await step('roads', 0.42, () => buildRoadMeshes());
  await step('city', 0.52, () => buildCity());
  await step('airport', 0.6, () => buildAirport());
  await step('villages and farms', 0.66, () => buildCountryside());
  await step('traffic', 0.7, () => { state.traffic = buildTraffic(city.streets); });
  await step('parked aircraft', 0.76, () => {
    const park = [['atlas', 1], ['heron', 2], ['atlas', 3], ['comet', 5], ['titan', 7]];
    for (const [id, k] of park) parkAircraft(id, STAND_X[k], -545 + FLEET.find(f => f.id === id).dims.L * 0.45, 0);
    parkAircraft('skylark', 470, -520, Math.PI * 0.85); parkAircraft('kestrel', 440, -505, Math.PI * 0.8);
  });
  await step('instancing', 0.84, () => finishBatches());
  await step('sky', 0.9, () => updateSky(true));
  await step('warming up shaders', 0.96, async () => { camera.position.set(300, 30, -420); camera.lookAt(300, 0, -505); updateTerrain(camera.position, -1); updateForest(camera.position, -1); render(); });
  el('loading').remove();
  bindMouse(renderer.domElement);
  enterHangar();
  requestAnimationFrame(frame);
}

/* ---------------- hangar ---------------- */
function showDisplayAircraft(spec) {
  if (state.ac) { scene.remove(state.ac.root); }
  const ac = buildAircraft(spec); const g = Math.min(...ac.gearPoints.map(p => p.y));
  ac.root.position.set(state.display.x, 0.1 - g, state.display.z); ac.root.rotation.y = -Math.PI * 0.2; scene.add(ac.root);
  state.ac = ac; state.P = null;
  animateAircraft(ac, { roll: 0, pitch: 0, yaw: 0, flaps: 0, throttle: 0, rpm: 0, gearT: 0, steer: 0 }, 0.016);
}
function enterHangar() {
  state.mode = 'hangar'; state.P = null; clearHud(); showHangar(true, env.time); toggleHelp(false);
  showDisplayAircraft(FLEET[hangar.sel]);
}
hangar.onSelect = spec => { if (state.mode === 'hangar') showDisplayAircraft(spec); };
hangar.onTime = t => { env.time = t; updateSky(true); };
hangar.onFly = () => fly();
hangar.onWeather = w => { clouds.coverage = WEATHER[w]; };

/* ---------------- flight ---------------- */
function startPosition() {
  const s = hangar.start, spec = FLEET[hangar.sel];
  if (s === 'approach') return { x: RUNWAY.x0 - 3000, z: 0, heading: 90, alt: 3000 * Math.tan(3 * Math.PI / 180) + 15, speed: spec.perf.Vs * Math.sqrt(spec.perf.clmax / (spec.perf.clmax + 0.65)) * 1.3, approach: true };
  if (s === 'cruise') return { x: -6000, z: 3000, heading: 70, alt: 1500, speed: Math.min(spec.perf.Vcruise, spec.perf.Vne * 0.8) };
  if (s === 'city') return { x: CITY.cx - 9000, z: CITY.cz + 2500, heading: 80, alt: 900, speed: Math.min(spec.perf.Vcruise, spec.perf.Vne * 0.8) };
  return { x: RUNWAY.x0 + 30 + spec.dims.L * 0.5, z: 0, heading: 90, alt: 0 };
}
function fly() {
  const spec = FLEET[hangar.sel];
  if (!state.ac || state.ac.spec !== spec) showDisplayAircraft(spec);
  const ac = state.ac, P = createFlight(spec, getUpgrades(spec.id), ac.gearPoints);
  const sp = startPosition(); spawn(P, sp);
  if (sp.approach) { P.flaps = P.flapsT = 1; P.gearDown = true; P.gearT = 0; P.throttle = P.rpm = P.isJet ? 0.45 : 0.4; }
  P.assist = state.assist ?? true;
  state.P = P; state.mode = 'fly'; state.crashShown = false; state.tdShown = null; state.paused = false; state.start = sp;
  cam.init = false; cam.flyby = null; showHangar(false); toggleHelp(false);
  ac.root.rotation.set(0, 0, 0);
  toast(`${spec.name} — ${sp.alt ? 'airborne' : 'runway 09, cleared for take-off'} · H for controls`, '', 4);
}
function restart() { if (state.mode !== 'fly') return; const spec = FLEET[hangar.sel]; const P = createFlight(spec, getUpgrades(spec.id), state.ac.gearPoints); spawn(P, state.start);
  if (state.start.approach) { P.flaps = P.flapsT = 1; P.throttle = P.rpm = P.isJet ? 0.45 : 0.4; } P.assist = state.P ? state.P.assist : true; state.P = P; state.crashShown = false; cam.init = false; cam.flyby = null; }

/* world collisions: buildings, water */
const tipL = new THREE.Vector3(), tipR = new THREE.Vector3();
const world = {
  lastHit: '',
  hit(P) {
    const b = P.spec.dims.span / 2;
    tipR.set(b, 0, 0).applyQuaternion(P.q).add(P.pos); tipL.set(-b, 0, 0).applyQuaternion(P.q).add(P.pos);
    for (const p of [P.pos, tipL, tipR]) {
      if (city.hit(p.x, p.y, p.z)) { world.lastHit = 'flew into a building'; return true; }
      if (airport.hit(p.x, p.y, p.z)) { world.lastHit = 'hit an airport building'; return true; }
      if (countryside.hit(p.x, p.y, p.z)) { world.lastHit = 'hit a building'; return true; }
    }
    if (P.agl < 1.2 && !onPavement(P.pos.x, P.pos.z) && landClass(P.pos.x, P.pos.z).surf === SURF.WATER) { world.lastHit = 'ditched in the water'; return true; }
    return false;
  },
};

onKey(code => {
  if (code === 'KeyH') toggleHelp();
  if (code === 'KeyM') { setMuted(!isMuted()); toast(isMuted() ? 'Sound off' : 'Sound on'); }
  if (code === 'KeyW') { const k = Object.keys(WEATHER), i = (k.findIndex(n => WEATHER[n] === clouds.coverage) + 1) % k.length; clouds.coverage = WEATHER[k[i]]; hangar.weather = k[i]; toast('Weather: ' + k[i]); }
  if (code === 'KeyT' || code === 'KeyY') { env.time = ((env.time + (code === 'KeyT' ? 1 : -1)) % 24 + 24) % 24; updateSky(true); toast('Time ' + String(Math.floor(env.time)).padStart(2, '0') + ':' + String(Math.round(env.time % 1 * 60)).padStart(2, '0')); }
  if (state.mode === 'hangar') {
    if (code === 'ArrowLeft') select(hangar.sel - 1);
    if (code === 'ArrowRight') select(hangar.sel + 1);
    if (code === 'Enter') fly();
    return;
  }
  if (state.mode !== 'fly') return;
  const P = state.P;
  if (code === 'Escape') enterHangar();
  if (code === 'KeyR') restart();
  if (code === 'KeyP') state.paused = !state.paused;
  if (code === 'KeyV') hud.visible = !hud.visible;
  if (code === 'KeyN') { hud.map = !hud.map; toast(hud.map ? 'Map on' : 'Map off'); }
  if (code === 'KeyC') { cam.mode = CAMS[(CAMS.indexOf(cam.mode) + 1) % CAMS.length]; cam.init = false; cam.flyby = null; camera.fov = 55; toast('Camera: ' + cam.mode); }
  if (code === 'KeyI') { input.invert = !input.invert; toast('Pitch ' + (input.invert ? 'inverted' : 'normal')); }
  if (!P || P.crashed) return;
  if (code === 'KeyA') { P.assist = !P.assist; state.assist = P.assist; toast('Flight assist ' + (P.assist ? 'ON' : 'OFF')); }
  if (code === 'KeyF') { P.flaps = P.flaps === 0 ? 0.5 : P.flaps < 1 ? 1 : 0; toast('Flaps ' + (P.flaps === 0 ? 'up' : P.flaps < 1 ? 'half' : 'full')); }
  if (code === 'KeyG') {
    if (!P.retractable) toast('Fixed landing gear');
    else if (P.grounded && P.gearDown) toast('Gear stays down on the ground');
    else { P.gearDown = !P.gearDown; toast(P.gearDown ? 'Gear down' : 'Gear up'); }
  }
});

/* ---------------- main loop ---------------- */
/* errors never stop the loop: show them on screen (so a problem is visible instead of a frozen or black view) */
const errBox = document.createElement('div'); errBox.id = 'errbox'; errBox.hidden = true;
errBox.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:60;max-width:min(680px,calc(100% - 32px));padding:10px 14px;border-radius:12px;background:rgba(90,16,14,.88);color:#fff;font:12px/1.4 system-ui,sans-serif;white-space:pre-wrap;pointer-events:none';
document.body.appendChild(errBox);
let errShown = '', errTimer = 0;
export function showError(e) {
  const msg = String((e && (e.stack || e.message)) || e).split('\n').slice(0, 3).join('\n');
  console.error(e); if (msg === errShown) return; errShown = msg;
  errBox.textContent = 'Something went wrong — the simulator keeps running.\n' + msg; errBox.hidden = false;
  clearTimeout(errTimer); errTimer = setTimeout(() => { errBox.hidden = true; errShown = ''; }, 12000);
}
addEventListener('error', e => showError(e.error || e.message));
addEventListener('unhandledrejection', e => showError(e.reason));
renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); showError('The graphics card reset the 3D view (WebGL context lost). Reloading…'); setTimeout(() => location.reload(), 2500); });

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  try { frameBody(now); } catch (e) { showError(e); }
}
function frameBody(now) {
  const ms = now - last, dt = Math.max(0, Math.min(ms / 1000, 0.05)); last = now;
  const mouse = consumeMouse();
  if (state.mode === 'free' && state.freeCam) {        // scripted / debug camera
    const f = state.freeCam; camera.position.set(f.x, Math.max(f.y, heightAt(f.x, f.z) + 1), f.z); camera.rotation.set(f.pitch, f.yaw, 0, 'YXZ'); camera.fov = 55; camera.near = 0.5; camera.updateProjectionMatrix(); clearHud();
  } else if (state.mode === 'hangar' && state.ac) {
    state.orbit += dt * 0.12;
    const size = sizeOf(state.ac.spec), d = size * 1.25 + 8, c = state.ac.root.position;
    const yaw = state.orbit + (mouse.dx || 0) * 0; cam.yaw = yaw;
    camera.fov = 45; camera.near = 0.3;
    camera.position.set(c.x + Math.sin(yaw) * d, Math.max(2, size * 0.22 + 1.5), c.z + Math.cos(yaw) * d);
    camera.lookAt(c.x, c.y + size * 0.03, c.z); camera.updateProjectionMatrix();
    for (const pr of state.ac.parts.props) pr.spin.rotation.z += dt * 0.25;
  } else if (state.mode === 'fly' && state.P) {
    const P = state.P, ac = state.ac;
    if (!state.paused && !P.crashed) {
      const st = sticks();
      P.ctrl.pitch += (st.pitch - P.ctrl.pitch) * Math.min(1, dt * 7);
      P.ctrl.roll += (st.roll - P.ctrl.roll) * Math.min(1, dt * 7);
      P.steer += (st.roll - P.steer) * Math.min(1, dt * 3);
      if (key('Space')) P.throttle = Math.min(1, P.throttle + dt * 0.55);
      P.brake = 0; P.spoiler = 0;
      if (shift()) {
        if (P.grounded) { P.brake = 1; P.throttle = Math.max(0, P.throttle - dt * 0.9); }
        else if (P.throttle > 0.001) P.throttle = Math.max(0, P.throttle - dt * 0.55); else P.spoiler = 1;
      }
      const n = 5; for (let i = 0; i < n && !P.crashed; i++) stepFlight(P, dt / n, world);
      if (P.touchdown && state.tdShown !== P.touchdown) {
        state.tdShown = P.touchdown; const vs = P.touchdown.vs;
        const rating = vs < 0.8 ? 'butter!' : vs < 1.6 ? 'smooth' : vs < 2.6 ? 'firm' : 'hard';
        toast(`Touchdown ${vs.toFixed(1)} m/s · ${Math.round(vs * 196.85)} fpm — ${rating}${P.onRunway ? '' : ' (off-runway)'}`, vs < 2.6 ? 'good' : '', 4); chirp();
      }
    }
    if (P.tailStrike && state.tailShown !== P.tailStrike) { state.tailShown = P.tailStrike; toast('Tail strike! Less pitch on rotation and flare', 'bad', 3); }
    if (P.crashed && !state.crashShown) { state.crashShown = true; toast('CRASH — ' + P.crashed + '.  R to restart · Esc for the hangar', 'bad', 1e9); }
    ac.root.position.copy(P.pos); ac.root.quaternion.copy(P.q);
    animateAircraft(ac, { roll: P.surf.roll, pitch: P.surf.pitch, yaw: P.surf.yaw, flaps: P.flapsT, throttle: P.throttle, rpm: state.paused ? 0 : P.rpm, gearT: P.gearT, steer: P.steer, groundSpeed: P.groundSpeed, cockpit: cam.mode === 'cockpit', engineOn: !P.crashed && (!P.spec.perf.glider || P.rpm > 0.02) }, state.paused ? 0 : dt);
    updateCamera(camera, P, ac, dt, mouse);
    const cockpit = cam.mode === 'cockpit';
    ac.root.traverse(o => { if (o.isMesh && o.geometry.type === 'CapsuleGeometry') o.visible = !cockpit; });
    drawHud(P, { camera, spec: ac.spec, mode: cam.mode, paused: state.paused, dt });
    updateAudio(state.paused ? null : P, camera.position.distanceTo(P.pos), cockpit);
  }
  camera.updateMatrixWorld();
  updateTerrain(camera.position);
  updateBatchLOD(camera.position);
  updateForest(camera.position);
  updateLights(camera, renderer);
  updateAtmosphere(state.paused ? 0 : dt);
  updateClouds(state.paused ? 0 : dt);
  city.night(env.night);
  render();
  trackFrameTime(ms, dt, lvl => setShadowQuality(lvl));
}

window.SIM = { THREE, renderer, scene, camera, quality, env, state, updateSky, updateTerrain, updateForest, heightAt, csm, resize, clouds, city, airport, countryside, batchStats, forestStats, LAND, landClass, FLEET, hangar, select, fly, enterHangar, cam, hud, estimate, stepFlight, setShadowQuality, dev: { createFlight, spawn, stepFlight, buildAircraft, getUpgrades, world } };
boot().catch(e => { console.error(e); el('loaderr').textContent = String(e && e.stack || e); });
