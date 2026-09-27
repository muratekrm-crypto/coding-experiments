// Integrator: boots every system, wires the flight model to input and the world, runs the loop.
// Systems are loaded defensively so one broken system never takes the whole sim down.
import * as THREE from 'three';
import { createContext } from './core/context.js';
import { createAdaptiveResolution } from './core/perf.js';
import { installBase64BinFetch } from './core/bin-fetch.js';

if (import.meta.env.VITE_BIN_AS_B64) installBase64BinFetch();
import { getSpawn } from './world/airports/spawns.js';

const SYSTEMS = [
  // order matters: init order == update order
  ['env', () => import('./env/index.js')],
  ['terrain', () => import('./world/terrain/index.js')],
  ['airports', () => import('./world/airports/index.js')],
  ['city', () => import('./world/city/index.js')],
  ['landmarks', () => import('./world/landmarks/index.js')],
  ['aircraft', () => import('./aircraft/index.js')],
  ['camera', () => import('./camera/index.js')],
  ['ui', () => import('./ui/index.js')],
  ['audio', () => import('./audio/index.js')],
];

const params = new URLSearchParams(location.search);
const loadingEl = document.getElementById('loading');
const loadingBar = document.getElementById('loading-bar');
const loadingLabel = document.getElementById('loading-label');

function progress(label, fraction) {
  if (loadingLabel) loadingLabel.textContent = label;
  if (loadingBar) loadingBar.style.width = `${Math.round(fraction * 100)}%`;
}

async function boot() {
  const ctx = createContext({ canvas: document.getElementById('scene') });
  window.__sim = ctx; // debugging / automated tests
  ctx.bootTimings = {};
  ctx.bus.on('loading:progress', (p) => progress(p.label, p.fraction ?? 0));

  // URL overrides (handy for testing): ?aircraft=b737&spawn=golden-gate&time=19&fog=0.8&autostart=1
  if (params.has('aircraft')) ctx.settings.set('aircraftId', params.get('aircraft'));
  if (params.has('spawn')) ctx.settings.set('spawnId', params.get('spawn'));
  if (params.has('time')) ctx.settings.set('timeOfDay', Number(params.get('time')));
  if (params.has('fog')) ctx.settings.set('fog', Number(params.get('fog')));
  if (params.has('quality')) ctx.settings.set('quality', params.get('quality'));

  // --- flight model + input -------------------------------------------------------------
  const flight = await import('./flight/index.js');
  ctx.input = flight.createInput(ctx);

  function spawnAircraft() {
    const id = flight.AIRCRAFT[ctx.settings.aircraftId] ? ctx.settings.aircraftId : 'c172';
    const config = flight.AIRCRAFT[id];
    const sim = flight.createFlightSim({ config, world: ctx.world, bus: ctx.bus, settings: ctx.settings });
    sim.reset(getSpawn(ctx.settings.spawnId));
    ctx.aircraft = { id, config, sim, state: sim.state };
    ctx.input.reset?.(sim.state);
    ctx.bus.emit('aircraft:changed', ctx.aircraft);
  }

  // --- systems --------------------------------------------------------------------------
  const systems = [];
  for (let i = 0; i < SYSTEMS.length; i++) {
    const [name, load] = SYSTEMS[i];
    progress(`Loading ${name}…`, i / SYSTEMS.length);
    const t0 = performance.now();
    try {
      const mod = await load();
      const sys = (await mod.init?.(ctx)) ?? null;
      ctx.bootTimings[name] = Math.round(performance.now() - t0);
      if (sys) systems.push({ name, ...sys, update: sys.update?.bind(sys) });
    } catch (err) {
      console.error(`[main] system "${name}" failed to initialise`, err);
    }
    // aircraft needs terrain + airport surfaces to spawn on the ground
    if (name === 'airports') spawnAircraft();
  }
  if (!ctx.aircraft) spawnAircraft();
  progress('Ready', 1);

  ctx.bus.on('settings:changed', ({ key }) => {
    if (key === 'aircraftId' || key === 'spawnId') spawnAircraft();
  });
  ctx.bus.on('sim:reset', () => spawnAircraft());
  ctx.bus.on('sim:pause', () => (ctx.paused = true));
  ctx.bus.on('sim:resume', () => (ctx.paused = false));
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Backspace' && !e.repeat && !(e.target instanceof HTMLInputElement)) {
      e.preventDefault();
      ctx.bus.emit('sim:reset');
    }
  });

  loadingEl?.classList.add('hidden');
  const hasUi = systems.some((s) => s.name === 'ui');
  ctx.paused = hasUi && !params.has('autostart');
  ctx.bus.emit('sim:ready', ctx);

  ctx.bootTimings.total = Math.round(performance.now());
  // --- main loop ------------------------------------------------------------------------
  let wasCrashed = false;
  let last = performance.now();
  let fpsAcc = 0;
  let fpsFrames = 0;
  ctx.fps = 0;
  ctx.perf = createAdaptiveResolution(ctx);
  const loop = (now) => {
    requestAnimationFrame(loop);
    const rawDt = Math.max((now - last) / 1000, 0);
    const dt = Math.min(rawDt, 0.1);
    last = now;
    ctx.time.dt = dt;
    ctx.time.elapsed += dt;
    ctx.time.frame++;
    ctx.perf.update(rawDt);
    fpsAcc += rawDt;
    fpsFrames++;
    if (fpsAcc > 0.5) {
      ctx.fps = fpsFrames / fpsAcc;
      fpsAcc = 0;
      fpsFrames = 0;
    }

    if (!ctx.paused) ctx.input.update(dt); // menus open: keys must not move the controls
    const a = ctx.aircraft;
    if (!ctx.paused && a) {
      a.sim.update(dt, ctx.input.controls);
      if (a.state.crashed && !wasCrashed) {
        ctx.bus.emit('aircraft:crash', { reason: a.state.crashReason, state: a.state });
      }
      wasCrashed = a.state.crashed;
    }
    for (const s of systems) {
      try {
        s.update?.(ctx.paused ? 0 : dt, ctx);
      } catch (err) {
        console.error(`[main] system "${s.name}" update failed`, err);
        s.update = null; // don't spam the console every frame
      }
    }
    ctx.renderer.render(ctx.scene, ctx.camera);
  };
  requestAnimationFrame(loop);
}

boot().catch((err) => {
  console.error(err);
  progress(`Failed to start: ${err.message}`, 1);
});

export { THREE };
