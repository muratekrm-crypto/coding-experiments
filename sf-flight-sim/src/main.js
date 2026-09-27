// Integrator: boots every system, wires the flight model to input and the world, runs the loop.
// Systems load defensively: one broken system never takes the whole sim down.
import { createContext } from './core/context.js';
import { createAdaptiveResolution } from './core/perf.js';
import { getSpawn } from './world/airports/spawns.js';

// Init order == update order.
const SYSTEMS = [
  ['env', () => import('./env/index.js')],
  ['terrain', () => import('./world/terrain/index.js')],
  ['airports', () => import('./world/airports/index.js')],
  ['city', () => import('./world/city/index.js')],
  ['landmarks', () => import('./world/landmarks/index.js')],
  ['ambient', () => import('./ambient/index.js')],
  ['aircraft', () => import('./aircraft/index.js')],
  ['camera', () => import('./camera/index.js')],
  ['ui', () => import('./ui/index.js')],
  ['audio', () => import('./audio/index.js')],
];
const SPAWN_AFTER = 'landmarks'; // the player aircraft needs terrain, runways and obstacles in place

const params = new URLSearchParams(location.search);
const loadingEl = document.getElementById('loading');
const loadingBar = document.getElementById('loading-bar');
const loadingLabel = document.getElementById('loading-label');

function progress(label, fraction) {
  if (loadingLabel && label) loadingLabel.textContent = label;
  if (loadingBar && Number.isFinite(fraction)) loadingBar.style.width = `${Math.round(fraction * 100)}%`;
}

function fatal(message) {
  progress(message, 1);
  loadingEl?.classList.add('error');
}

async function boot() {
  const t0 = performance.now();
  const ctx = createContext({ canvas: document.getElementById('scene') });
  window.__sim = ctx; // debugging and automated tests
  ctx.bootTimings = {};
  ctx.manual = params.has('manual');

  // URL overrides for testing (the artifact host strips query strings, so players never see these):
  // ?autostart=1&aircraft=b737&spawn=golden-gate&time=19&fog=0.8&clouds=0.2&quality=low&lang=en&camera=cockpit&manual=1
  const num = (k) => (params.has(k) ? Number(params.get(k)) : undefined);
  if (params.has('aircraft')) ctx.settings.set('aircraftId', params.get('aircraft'));
  if (params.has('spawn')) ctx.settings.set('spawnId', params.get('spawn'));
  if (params.has('time')) ctx.settings.set('timeOfDay', num('time'));
  if (params.has('fog')) ctx.settings.set('fog', num('fog'));
  if (params.has('clouds')) ctx.settings.set('clouds', num('clouds'));
  if (params.has('quality')) ctx.settings.set('quality', params.get('quality'));
  if (params.has('lang')) ctx.settings.set('lang', params.get('lang'));
  if (params.has('traffic')) ctx.settings.set('traffic', params.get('traffic') !== '0');
  // First visit on a phone/tablet: start at low quality (the adaptive resolution and the settings
  // menu can raise it); desktop keeps 'high'.
  const touchDevice = (navigator.maxTouchPoints ?? 0) > 0 && window.matchMedia?.('(pointer: coarse)').matches;
  if (ctx.settings.firstRun && touchDevice && !params.has('quality')) ctx.settings.set('quality', 'low');

  ctx.canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    loadingEl?.classList.remove('hidden');
    fatal(ctx.settings.lang === 'en' ? 'The graphics context was lost — please reload the page.' : 'Grafik bağlamı kayboldu — lütfen sayfayı yenileyin.');
  });

  // loading bar: each system reports its own 0..1 progress inside its slice of the bar
  let slice = [0, 1];
  ctx.bus.on('loading:progress', (p) => {
    const f = p.fraction ?? 0;
    progress(p.label, slice[0] + (slice[1] - slice[0]) * Math.min(Math.max(f, 0), 1));
  });

  // --- flight model + input -----------------------------------------------------------
  const flight = await import('./flight/index.js');
  ctx.input = flight.createInput(ctx);

  let wasCrashed = false;
  function spawnAircraft() {
    const id = flight.AIRCRAFT[ctx.settings.aircraftId] ? ctx.settings.aircraftId : 'c172';
    const config = flight.AIRCRAFT[id];
    const sim = flight.createFlightSim({ config, world: ctx.world, bus: ctx.bus, settings: ctx.settings });
    sim.reset(getSpawn(ctx.settings.spawnId));
    ctx.aircraft = { id, config, sim, state: sim.state };
    ctx.input.reset?.(sim.state);
    wasCrashed = false;
    ctx.bus.emit('aircraft:changed', ctx.aircraft);
  }

  // --- systems ------------------------------------------------------------------------
  const systems = [];
  for (let i = 0; i < SYSTEMS.length; i++) {
    const [name, load] = SYSTEMS[i];
    slice = [i / SYSTEMS.length, (i + 1) / SYSTEMS.length];
    progress(`Loading ${name}…`, slice[0]);
    const ts = performance.now();
    try {
      const mod = await load();
      const sys = (await mod.init?.(ctx)) ?? null;
      if (sys) systems.push({ name, sys });
    } catch (err) {
      console.error(`[main] system "${name}" failed to initialise`, err);
    }
    ctx.bootTimings[name] = Math.round(performance.now() - ts);
    if (name === SPAWN_AFTER) spawnAircraft();
  }
  if (!ctx.aircraft) spawnAircraft();
  ctx.bootTimings.total = Math.round(performance.now() - t0);
  progress('Ready', 1);

  ctx.bus.on('settings:changed', ({ key }) => {
    if (key === 'aircraftId' || key === 'spawnId') spawnAircraft();
  });
  ctx.bus.on('sim:reset', () => spawnAircraft());
  ctx.bus.on('sim:pause', () => (ctx.paused = true));
  ctx.bus.on('sim:resume', () => (ctx.paused = false));
  window.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return;
    if (e.code === 'Backspace' && !e.repeat) {
      e.preventDefault();
      ctx.bus.emit('sim:reset');
    }
  });

  // --- frame --------------------------------------------------------------------------
  ctx.perf = createAdaptiveResolution(ctx);
  if (ctx.manual) ctx.perf.enabled = false;
  let fpsAcc = 0;
  let fpsFrames = 0;

  function update(dt, rawDt = dt, physics = true) {
    ctx.time.dt = dt;
    ctx.time.elapsed += dt;
    ctx.time.frame++;
    ctx.perf.update(rawDt);
    fpsAcc += rawDt;
    fpsFrames++;
    if (fpsAcc >= 0.5) {
      ctx.fps = fpsFrames / fpsAcc;
      fpsAcc = 0;
      fpsFrames = 0;
    }
    const a = ctx.aircraft;
    if (!ctx.paused) {
      ctx.input.update(dt); // menus open: keys must not move the controls
      if (a && physics) {
        a.sim.update(dt, ctx.input.controls);
        if (a.state.crashed && !wasCrashed) ctx.bus.emit('aircraft:crash', { reason: a.state.crashReason, state: a.state });
        wasCrashed = a.state.crashed;
      }
    }
    const sdt = ctx.paused ? 0 : dt;
    for (const entry of systems) {
      if (!entry.sys.update) continue;
      try {
        entry.sys.update(sdt, ctx);
      } catch (err) {
        console.error(`[main] system "${entry.name}" update failed — disabling its update`, err);
        entry.sys.update = null;
      }
    }
  }

  // Deterministic test hooks (used by tools/*.mjs):
  //   await __sim.debug.advance(seconds, dt, opts)  simulate without rendering
  //   await __sim.debug.frame(n, dt, opts)          update + render n frames
  // opts: { physics = true (false: the caller drives ctx.aircraft.state kinematically),
  //         beforeRender(ctx) (e.g. a scripted cinematic camera) }
  ctx.debug = {
    systems: () => systems.map((s) => s.name),
    async advance(seconds, dt = 1 / 60, { physics = true } = {}) {
      const n = Math.max(1, Math.round(seconds / dt));
      for (let i = 0; i < n; i++) update(dt, dt, physics);
      return ctx.time.frame;
    },
    async frame(n = 1, dt = 1 / 60, { physics = true, beforeRender } = {}) {
      for (let i = 0; i < n; i++) {
        update(dt, dt, physics);
        beforeRender?.(ctx);
        ctx.renderer.render(ctx.scene, ctx.camera);
      }
      return ctx.time.frame;
    },
  };

  loadingEl?.classList.add('hidden');
  const hasUi = systems.some((s) => s.name === 'ui');
  ctx.paused = hasUi && !params.has('autostart');
  ctx.bus.emit('sim:ready', ctx);
  ctx.ready = true;

  if (ctx.manual) return;
  let last = performance.now();
  const loop = (now) => {
    requestAnimationFrame(loop);
    const rawDt = Math.max((now - last) / 1000, 0);
    last = now;
    update(Math.min(rawDt, 0.1), rawDt);
    ctx.renderer.render(ctx.scene, ctx.camera);
  };
  requestAnimationFrame(loop);
}

boot().catch((err) => {
  console.error(err);
  fatal(`Failed to start: ${err.message}`);
});
