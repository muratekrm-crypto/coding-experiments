// Bootstrap: creates the engine, loads world data, initialises every subsystem in
// dependency order, shows the main menu and starts the flight.
//
// URL parameters (all optional; handy for tests / screenshots):
//   autostart=1          skip the main menu
//   aircraft=c172|a320|f18
//   spawn=sfo-01r|sfo-28r|sfo-28l-final|goldengate|downtown|alcatraz
//   time=16.5            local hour (PDT)
//   weather=clear|fewClouds|scattered|overcast|karlFog
//   camera=cockpit|chase|orbit|flyby|free
//   quality=low|medium|high|ultra
//   test=1               deterministic-ish test mode (preserveDrawingBuffer, renderScale 1, no menu animations)
//   pos=x,y,z  look=x,y,z   put the camera at a fixed world position looking at a point (free camera)
//   only=terrain,city,...    debug: initialise only the listed world modules (terrain,water,landmarks,airport,city,clouds,traffic)
//   paused=1             start paused (frozen physics)

import * as THREE from 'three';
import { Engine, ORDER } from './core/engine.js';
import { resolveSpawn } from './core/spawns.js';
import { nextFrame } from './core/net.js';

function parseParams(search) {
  const q = new URLSearchParams(search);
  const p = {};
  for (const [k, v] of q) p[k] = v;
  const num = (k) => (p[k] !== undefined && p[k] !== '' && !Number.isNaN(Number(p[k])) ? Number(p[k]) : undefined);
  const vec = (k) => (p[k] ? p[k].split(',').map(Number) : undefined);
  return {
    ...p,
    autostart: p.autostart === '1' || p.autostart === 'true',
    test: p.test === '1' || p.test === 'true',
    paused: p.paused === '1',
    time: num('time'),
    pos: vec('pos'),
    look: vec('look'),
    only: p.only ? new Set(p.only.split(',')) : null,
  };
}

const params = parseParams(location.search);
const canvas = document.getElementById('gl');
const uiRoot = document.getElementById('ui-root');
const engine = new Engine({ canvas, uiRoot, params });
const sim = { engine, THREE, ready: false, phase: 'boot', loadErrors: [] };
window.__sim = sim;

async function tryImport(label, importer) {
  try {
    return await importer();
  } catch (err) {
    console.error(`[main] module "${label}" failed to load`, err);
    sim.loadErrors.push({ module: label, message: String(err?.message || err) });
    return null;
  }
}

async function tryCreate(label, mod, slot, progress) {
  if (!mod?.create) return null;
  try {
    const sys = await mod.create(engine, { onProgress: progress });
    if (sys) {
      if (!sys.name) sys.name = label;
      engine.addSystem(sys);
      if (slot) engine[slot] = sys;
    }
    return sys;
  } catch (err) {
    console.error(`[main] module "${label}" create() failed`, err);
    sim.loadErrors.push({ module: label, message: String(err?.message || err), stack: err?.stack });
    return null;
  }
}

const want = (name) => !params.only || params.only.has(name);

// Fallback loading indicator (replaced by the UI module's loading screen).
const fallbackLoading = {
  el: null,
  show() { this.el = Object.assign(document.createElement('div'), { style: 'position:fixed;left:24px;bottom:24px;color:#cfe3ff;font:14px system-ui' }); uiRoot.appendChild(this.el); },
  setProgress(p, label) { if (this.el) this.el.textContent = `${Math.round(p * 100)}% ${label || ''}`; },
  hide() { this.el?.remove(); },
};

async function boot() {
  sim.phase = 'loading';
  // 1) UI first (loading screen)
  const uiMod = await tryImport('ui', () => import('./ui/index.js'));
  await tryCreate('ui', uiMod, 'ui');
  const loading = engine.ui?.loading || fallbackLoading;
  loading.show();

  // Progress bookkeeping: each stage gets a slice of the bar.
  const stages = [
    ['data', 0.40], ['pipeline', 0.03], ['sky', 0.04], ['terrain', 0.08], ['water', 0.03], ['landmarks', 0.06],
    ['airport', 0.05], ['city', 0.14], ['clouds', 0.04], ['traffic', 0.02], ['aircraft', 0.05], ['camera', 0.01], ['audio', 0.01], ['warmup', 0.06],
  ];
  const total = stages.reduce((a, s) => a + s[1], 0);
  let base = 0;
  const stageProgress = (name) => {
    const w = (stages.find((s) => s[0] === name)?.[1] || 0.01) / total;
    const b = base;
    base += w;
    return (f, label) => loading.setProgress(Math.min(1, b + w * Math.max(0, Math.min(1, f ?? 0))), label || name);
  };

  // 2) World data
  const dataMod = await tryImport('data', () => import('./data/index.js'));
  const pData = stageProgress('data');
  if (dataMod?.loadWorldData) {
    try { engine.data = await dataMod.loadWorldData(engine, pData); } catch (err) {
      console.error('[main] world data failed', err);
      sim.loadErrors.push({ module: 'data', message: String(err?.message || err) });
    }
  }
  await nextFrame();

  // 3) Rendering core + environment
  await tryCreate('pipeline', await tryImport('pipeline', () => import('./render/pipeline/index.js')), 'pipeline', stageProgress('pipeline'));
  // The pipeline system is also the renderer entry point:
  await tryCreate('sky', await tryImport('sky', () => import('./render/sky/index.js')), 'sky', stageProgress('sky'));
  await nextFrame();

  // 4) World
  if (want('terrain')) await tryCreate('terrain', await tryImport('terrain', () => import('./world/terrain/index.js')), 'terrain', stageProgress('terrain')); else stageProgress('terrain');
  if (want('water')) await tryCreate('water', await tryImport('water', () => import('./world/water/index.js')), 'water', stageProgress('water')); else stageProgress('water');
  await nextFrame();
  if (want('landmarks')) await tryCreate('landmarks', await tryImport('landmarks', () => import('./world/landmarks/index.js')), 'landmarks', stageProgress('landmarks')); else stageProgress('landmarks');
  if (want('airport')) await tryCreate('airport', await tryImport('airport', () => import('./world/airport/index.js')), 'airport', stageProgress('airport')); else stageProgress('airport');
  await nextFrame();
  if (want('city')) await tryCreate('city', await tryImport('city', () => import('./world/city/index.js')), 'city', stageProgress('city')); else stageProgress('city');
  if (want('clouds')) await tryCreate('clouds', await tryImport('clouds', () => import('./render/clouds/index.js')), 'clouds', stageProgress('clouds')); else stageProgress('clouds');
  if (want('traffic')) await tryCreate('traffic', await tryImport('traffic', () => import('./world/traffic/index.js')), 'traffic', stageProgress('traffic')); else stageProgress('traffic');
  await nextFrame();

  // 5) Player aircraft, camera, audio
  await tryCreate('aircraft', await tryImport('aircraft', () => import('./aircraft/index.js')), 'aircraft', stageProgress('aircraft'));
  await tryCreate('camera', await tryImport('camera', () => import('./camera/index.js')), 'cameraRig', stageProgress('camera'));
  await tryCreate('audio', await tryImport('audio', () => import('./audio/index.js')), 'audio', stageProgress('audio'));

  // 6) Warm-up: compile shaders, let streaming systems build around the default spawn.
  const pWarm = stageProgress('warmup');
  engine.startFlight = startFlight;
  const defaults = {
    aircraft: params.aircraft || 'c172',
    spawn: params.spawn || 'sfo-01r',
    time: params.time ?? 17.25,
    weather: params.weather || 'fewClouds',
    camera: params.camera || 'chase',
  };
  await startFlight(defaults, { silent: true });
  engine.setPaused(true);
  engine.start();
  for (let i = 0; i < 4; i++) { pWarm(i / 4, 'shaders'); await nextFrame(); }
  try { engine.renderer.compile(engine.scene, engine.camera); } catch (e) { console.warn('[main] compile warmup failed', e); }
  pWarm(1, 'ready');
  loading.hide();
  sim.phase = 'menu';

  // 7) Menu or autostart
  if (params.autostart || !engine.ui?.showMainMenu) {
    await startFlight(defaults);
  } else {
    const choice = await engine.ui.showMainMenu(defaults);
    await startFlight({ ...defaults, ...choice });
  }
  if (params.paused) engine.setPaused(true);
  // Let a few frames render before declaring ready (tests wait for this).
  for (let i = 0; i < 3; i++) await nextFrame();
  sim.ready = true;
  sim.phase = 'flying';
  engine.ready = true;
  engine.events.emit('ready', {});
}

/**
 * Start (or restart) a flight. opts = { aircraft, spawn, time, weather, camera }.
 * Emits 'spawn' with the resolved spawn so every subsystem can re-center / pre-stream.
 */
async function startFlight(opts, { silent = false } = {}) {
  if (opts.time !== undefined && engine.sky?.setTimeOfDay) engine.sky.setTimeOfDay(opts.time);
  if (opts.weather && engine.clouds?.setWeather) engine.clouds.setWeather(opts.weather);
  const spawn = resolveSpawn(engine, opts.spawn);
  engine.currentFlight = { ...opts, spawn };
  if (engine.aircraft?.spawn) engine.aircraft.spawn(opts.aircraft, spawn);
  if (engine.cameraRig?.setMode) engine.cameraRig.setMode(opts.camera || 'chase', { instant: true });
  if (params.pos && engine.cameraRig?.setFree) {
    engine.cameraRig.setFree(new THREE.Vector3(...params.pos), params.look ? new THREE.Vector3(...params.look) : null);
  } else if (params.pos) {
    engine.camera.position.set(...params.pos);
    if (params.look) engine.camera.lookAt(...params.look);
  }
  engine.events.emit('spawn', { ...opts, spawn, silent });
  if (!silent) engine.setPaused(false);
}

// Minimal free camera used only when no camera module is present (keeps the scene viewable).
engine.addSystem({
  name: 'fallback-camera',
  order: ORDER.CAMERA + 1,
  update() {
    if (engine.cameraRig) return;
    const p = engine.aircraft?.player?.state?.position;
    if (p && !params.pos) {
      engine.camera.position.set(p.x - 40, p.y + 15, p.z + 40);
      engine.camera.lookAt(p);
    }
  },
});

boot().catch((err) => {
  console.error('[main] boot failed', err);
  sim.loadErrors.push({ module: 'boot', message: String(err?.message || err), stack: err?.stack });
  sim.phase = 'error';
});
