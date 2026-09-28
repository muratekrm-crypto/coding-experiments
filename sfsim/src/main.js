// Bootstrap: engine, world data, subsystems in dependency order, menu, flight start.
// URL params (tests/screenshots): autostart=1 aircraft=c172p|a320|f16 spawn=<id> time=17.5
//   weather=<preset> camera=cockpit|chase|orbit|flyby|free quality=low|medium|high|ultra test=1
//   pos=x,y,z look=x,y,z only=terrain,water,... paused=1
import * as THREE from 'three';
import { Engine, ORDER } from './core/engine.js';
import { resolveSpawn } from './core/spawns.js';
import { initFileMap, nextFrame } from './core/net.js';

function parseParams(search) {
  const q = new URLSearchParams(search), p = {};
  for (const [k, v] of q) p[k] = v;
  const num = (k) => (p[k] !== undefined && p[k] !== '' && !Number.isNaN(Number(p[k])) ? Number(p[k]) : undefined);
  const vec = (k) => (p[k] ? p[k].split(',').map(Number) : undefined);
  return { ...p, autostart: p.autostart === '1', test: p.test === '1', paused: p.paused === '1', time: num('time'), pos: vec('pos'), look: vec('look'), only: p.only ? new Set(p.only.split(',')) : null };
}

const params = parseParams(location.search);
const engine = new Engine({ canvas: document.getElementById('gl'), uiRoot: document.getElementById('ui-root'), params });
const sim = { engine, THREE, ready: false, phase: 'boot', loadErrors: [] };
window.__sim = sim;

async function tryImport(label, fn) { try { return await fn(); } catch (err) { console.error(`[main] import ${label} failed`, err); sim.loadErrors.push({ module: label, message: String(err?.message || err) }); return null; } }
async function tryCreate(label, mod, slot, onProgress) {
  if (!mod?.create) return null;
  try {
    const sys = await mod.create(engine, { onProgress });
    if (sys) { sys.name ||= label; engine.addSystem(sys); if (slot) engine[slot] = sys; }
    return sys;
  } catch (err) { console.error(`[main] ${label}.create failed`, err); sim.loadErrors.push({ module: label, message: String(err?.message || err), stack: err?.stack }); return null; }
}
const want = (n) => !params.only || params.only.has(n);
const fallbackLoading = { el: null, show() { this.el = Object.assign(document.createElement('div'), { style: 'position:fixed;left:24px;bottom:24px;color:#cfe3ff;font:14px system-ui' }); engine.uiRoot.appendChild(this.el); }, setProgress(p, l) { if (this.el) this.el.textContent = `${Math.round(p * 100)}% ${l || ''}`; }, hide() { this.el?.remove(); } };

async function boot() {
  sim.phase = 'loading';
  await initFileMap();
  await tryCreate('ui', await tryImport('ui', () => import('./ui/index.js')), 'ui');
  const loading = engine.ui?.loading || fallbackLoading;
  loading.show();
  const stages = [['data', 0.35], ['pipeline', 0.03], ['sky', 0.04], ['terrain', 0.08], ['water', 0.03], ['landmarks', 0.06], ['airport', 0.05], ['city', 0.12], ['photoreal', 0.01], ['clouds', 0.04], ['traffic', 0.02], ['aircraft', 0.10], ['camera', 0.01], ['audio', 0.01], ['warmup', 0.05]];
  const total = stages.reduce((a, s) => a + s[1], 0);
  let base = 0;
  const t0 = performance.now();
  sim.bootLog = [];
  const stage = (name) => {
    const w = (stages.find((s) => s[0] === name)?.[1] || 0.01) / total, b = base; base += w;
    const entry = { stage: name, t: Math.round(performance.now() - t0) }; sim.bootLog.push(entry); sim.bootStage = name;
    if (params.test) console.log(`[boot] ${name} +${entry.t} ms`);
    return (f, label) => loading.setProgress(Math.min(1, b + w * Math.max(0, Math.min(1, f ?? 0))), label || name);
  };

  const dataMod = await tryImport('data', () => import('./data/index.js'));
  const pData = stage('data');
  if (dataMod?.loadWorldData) { try { engine.data = await dataMod.loadWorldData(engine, pData); } catch (err) { console.error('[main] data failed', err); sim.loadErrors.push({ module: 'data', message: String(err?.message || err) }); } }
  await nextFrame();
  await tryCreate('pipeline', await tryImport('pipeline', () => import('./render/post/index.js')), 'pipeline', stage('pipeline'));
  await tryCreate('sky', await tryImport('sky', () => import('./render/sky/index.js')), 'sky', stage('sky'));
  const world = [['terrain', () => import('./world/terrain/index.js')], ['water', () => import('./world/water/index.js')], ['landmarks', () => import('./world/landmarks/index.js')],
    ['airport', () => import('./world/airport/index.js')], ['city', () => import('./world/city/index.js')], ['photoreal', () => import('./world/photoreal/index.js')],
    ['clouds', () => import('./render/clouds/index.js')], ['traffic', () => import('./world/traffic/index.js')]];
  for (const [name, imp] of world) {
    const p = stage(name);
    if (want(name)) await tryCreate(name, await tryImport(name, imp), name, p);
    await nextFrame();
  }
  await tryCreate('aircraft', await tryImport('aircraft', () => import('./aircraft/index.js')), 'aircraft', stage('aircraft'));
  await tryCreate('camera', await tryImport('camera', () => import('./camera/index.js')), 'cameraRig', stage('camera'));
  await tryCreate('audio', await tryImport('audio', () => import('./audio/index.js')), 'audio', stage('audio'));

  const pWarm = stage('warmup');
  engine.startFlight = startFlight;
  const defaults = { aircraft: params.aircraft || 'c172p', spawn: params.spawn || 'sfo-01r', time: params.time ?? 17.25, weather: params.weather || 'fewClouds', camera: params.camera || 'chase' };
  sim.bootSub = 'warm-startFlight';
  await safeStartFlight(defaults, { silent: true });
  engine.setPaused(true);
  sim.bootSub = 'warm-frames';
  engine.start();
  for (let i = 0; i < 4; i++) { pWarm(i / 4, 'shaders'); await nextFrame(); }
  sim.bootSub = 'warm-compile';
  try { engine.renderer.compile(engine.scene, engine.camera); } catch (e) { console.warn('[main] compile warm-up failed', e); }
  sim.bootSub = 'menu';
  pWarm(1, 'ready');
  loading.hide();
  sim.phase = 'menu';
  if (params.autostart || !engine.ui?.showMainMenu) await safeStartFlight(defaults);
  else await safeStartFlight({ ...defaults, ...(await engine.ui.showMainMenu(defaults)) });
  if (params.paused) engine.setPaused(true);
  sim.bootSub = 'final-frames';
  for (let i = 0; i < 3; i++) await nextFrame();
  sim.ready = true; sim.phase = 'flying'; engine.ready = true;
  sim.bootLog.push({ stage: 'ready', t: Math.round(performance.now() - t0) });
  if (params.test) console.log(`[boot] ready +${Math.round(performance.now() - t0)} ms`);
  engine.events.emit('ready', {});
}

/** Boot-time flight start that never takes the whole app down (e.g. if the flight model cannot start). */
async function safeStartFlight(opts, flags) {
  try { await startFlight(opts, flags); } catch (err) {
    console.error('[main] startFlight failed', err);
    sim.loadErrors.push({ module: 'startFlight', message: String(err?.message || err) });
    engine.events.emit('toast', { text: 'Flight could not start: ' + String(err?.message || err).slice(0, 120) });
    if (!flags?.silent) engine.setPaused(false);
  }
}

/** (Re)start a flight: opts = { aircraft, spawn, time, weather, camera }. */
async function startFlight(opts, { silent = false } = {}) {
  if (opts.time !== undefined) engine.sky?.setTimeOfDay?.(opts.time);
  if (opts.weather) engine.clouds?.setWeather?.(opts.weather);
  const spawn = resolveSpawn(engine, opts.spawn);
  engine.currentFlight = { ...opts, spawn };
  sim.flightSub = 'aircraft.spawn';
  if (engine.aircraft?.spawn) await engine.aircraft.spawn(opts.aircraft, spawn);
  sim.flightSub = 'camera';
  engine.cameraRig?.setMode?.(opts.camera || 'chase', { instant: true });
  if (params.pos) {
    const pos = new THREE.Vector3(...params.pos), look = params.look ? new THREE.Vector3(...params.look) : null;
    if (engine.cameraRig?.setFree) engine.cameraRig.setFree(pos, look); else { engine.camera.position.copy(pos); if (look) engine.camera.lookAt(look); }
  }
  engine.events.emit('spawn', { ...opts, spawn, silent });
  sim.flightSub = 'done';
  if (!silent) engine.setPaused(false);
}

engine.addSystem({ name: 'fallback-camera', order: ORDER.CAMERA + 1, update() {
  if (engine.cameraRig || params.pos) return;
  const p = engine.aircraft?.player?.pose?.position;
  if (p) { engine.camera.position.set(p.x - 40, p.y + 15, p.z + 40); engine.camera.lookAt(p); }
} });

boot().catch((err) => { console.error('[main] boot failed', err); sim.loadErrors.push({ module: 'boot', message: String(err?.message || err) }); sim.phase = 'error'; });
