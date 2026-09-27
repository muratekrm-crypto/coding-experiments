// UI system: start menu, pause menu, glass-cockpit HUD, moving map, toasts, crash screen,
// FPS counter and touch controls. Everything is mounted inside #ui-root.
//
// init(ctx, opts?) — opts (sandbox/testing only): { aircraft: AIRCRAFT-like map, spawns: [...],
//   runways: RUNWAYS-like data, touch: boolean (force touch controls) }
// Exposes ctx.ui = { toast, showStart, fly, pause, resume, openMap, closeMap, crash, mode } for
// debugging / automated screenshots.
import { injectStyles } from './styles.js';
import { h } from './dom.js';
import { createT } from './i18n.js';
import { prefs } from './prefs.js';
import { createMenus } from './menus.js';
import { createHud } from './hud.js';
import { createMap } from './map.js';
import { createToasts, createCrashScreen, createFps } from './overlays.js';
import { createTouchControls } from './touch.js';
import { loadRunways, normalizeRunways } from './runways.js';
import { formatClock, nextTimePreset, touchdownRating, vsValue, vsUnit, groupInt } from './units.js';

const isTypingTarget = (el) => el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement || el?.isContentEditable;

export async function init(ctx, opts = {}) {
  injectStyles();
  let root = document.getElementById('ui-root');
  if (!root) {
    root = h('div', { id: 'ui-root', style: { position: 'fixed', inset: '0', pointerEvents: 'none' } });
    document.body.appendChild(root);
  }
  const t = createT(ctx.settings);

  // layers (z-order: hud < touch < modal)
  const hudLayer = h('div.sfui-layer.sfui-hud-layer');
  const touchLayer = h('div.sfui-layer');
  const modalLayer = h('div.sfui-layer');
  root.append(hudLayer, touchLayer, modalLayer);

  // ------------------------------------------------------------------ data sources
  let catalog = opts.aircraft ?? null;
  if (!catalog) {
    try {
      catalog = (await import('../flight/index.js')).AIRCRAFT;
    } catch {
      catalog = null;
    }
  }
  if (!catalog || !Object.keys(catalog).length) catalog = { c172: { id: 'c172', name: 'Cessna 172 Skyhawk' } };
  let spawns = opts.spawns ?? null;
  if (!spawns) {
    try {
      spawns = (await import('../world/airports/spawns.js')).SPAWNS;
    } catch {
      spawns = [];
    }
  }
  let runways = opts.runways ? normalizeRunways(opts.runways) : null;
  if (!runways?.length) {
    runways = null;
    loadRunways(ctx).then((r) => (runways = r)).catch(() => {});
  }
  const getRunways = () => runways;

  // ------------------------------------------------------------------ touch detection
  let touch = opts.touch ?? (window.matchMedia?.('(pointer: coarse)').matches && (navigator.maxTouchPoints ?? 0) > 0);
  const isTouch = () => !!touch;
  window.addEventListener(
    'touchstart',
    () => {
      if (!touch) {
        touch = true;
        relayout();
        refresh();
      }
    },
    { passive: true, once: true },
  );

  // ------------------------------------------------------------------ components
  let mode = 'boot'; // boot | start | flying | paused | crashed
  let fpsAllowed = true;
  const toasts = createToasts(hudLayer);
  const hud = createHud(ctx, { layer: hudLayer, t, getRunways, isTouch });
  const map = createMap(ctx, { layer: hudLayer, t, getRunways, onToggle: () => toggleMap() });
  const fps = createFps(hudLayer, t);
  const touchUi = createTouchControls(ctx, { layer: touchLayer, t, onPause: () => pause(), onMap: () => toggleMap() });
  const crash = createCrashScreen(ctx, {
    layer: modalLayer,
    t,
    onRetry: () => ctx.bus.emit('sim:reset'),
    onMenu: () => showStart(),
  });
  const menus = createMenus(ctx, {
    layer: modalLayer,
    t,
    getCatalog: () => catalog,
    getSpawns: () => spawns,
    prefs,
    onFly: () => fly({ fromStart: true }),
    onResume: () => resume(),
    onReset: () => {
      ctx.bus.emit('sim:reset');
      resume();
    },
    onMainMenu: () => showStart(),
  });

  // ------------------------------------------------------------------ state transitions
  function refreshFx() {
    root.classList.toggle('sfui-lowfx', ctx.settings.quality === 'low' || isTouch());
    // CSS text-transform: uppercase follows the element language (Turkish dotted/dotless i)
    root.lang = ctx.settings.lang === 'en' ? 'en' : 'tr';
  }

  function refresh() {
    refreshFx();
    const inFlight = mode === 'flying' || mode === 'paused';
    const hudOn = inFlight && ctx.settings.showHud !== false;
    hud.setVisible(hudOn);
    map.setSmallVisible(hudOn && !map.bigOpen);
    fps.el.classList.toggle('sfui-hidden', !fpsAllowed || mode === 'boot' || mode === 'start');
    hudLayer.classList.toggle('sfui-hidden', mode === 'boot');
    touchUi.setVisible(isTouch() && mode === 'flying');
  }

  function showStart() {
    crash.hide();
    map.closeBig();
    if (!ctx.paused) ctx.bus.emit('sim:pause');
    ctx.paused = true;
    mode = 'start';
    menus.showStart();
    refresh();
  }

  let flownOnce = false;
  function fly({ fromStart = false } = {}) {
    // back from "main menu" after a flight: start fresh at the selected spawn
    if (fromStart && flownOnce && !ctx.aircraft?.state?.onGround) ctx.bus.emit('sim:reset');
    if (fromStart && flownOnce && ctx.aircraft?.state?.crashed) ctx.bus.emit('sim:reset');
    flownOnce = true;
    menus.hideStart();
    menus.hidePause();
    mode = 'flying';
    ctx.bus.emit('sim:resume');
    ctx.paused = false;
    if (ctx.aircraft?.state?.crashed) showCrash(ctx.aircraft.state.crashReason, ctx.aircraft.state);
    refresh();
  }

  function pause(view) {
    if (mode === 'start' || mode === 'boot') return;
    crash.hide();
    map.closeBig();
    mode = 'paused';
    if (!ctx.paused) ctx.bus.emit('sim:pause');
    ctx.paused = true;
    menus.showPause(view);
    refresh();
  }

  function resume() {
    if (mode !== 'paused') return;
    fly();
  }

  function showCrash(reason, state) {
    mode = 'crashed';
    map.closeBig();
    crash.show(reason, state);
    refresh();
  }

  function toggleMap() {
    if (mode !== 'flying' && mode !== 'paused') return;
    if (map.bigOpen) map.closeBig();
    else {
      if (mode === 'paused') return;
      map.openBig();
    }
    refresh();
  }

  function relayout() {
    const rects = hud.layout();
    map.layout(rects.map);
    toasts.setTop(rects.toastTop ?? 14);
    fpsAllowed = rects.fps !== false;
    fps.el.classList.toggle('sfui-hidden', !fpsAllowed || mode === 'boot' || mode === 'start');
    if (isTouch()) {
      const W = window.innerWidth;
      const H = window.innerHeight;
      touchUi.layout(H >= W ? { top: rects.map.top, left: 8 } : { bottom: 22, center: true });
    }
  }

  // ------------------------------------------------------------------ keyboard
  window.addEventListener('keydown', (e) => {
    if (isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    const code = e.code;
    if (mode === 'start') {
      if ((code === 'Enter' || code === 'NumpadEnter') && !e.repeat) {
        if (e.target instanceof HTMLButtonElement && e.target !== document.body && !e.target.classList.contains('sfui-fly')) return;
        e.preventDefault();
        fly({ fromStart: true });
      }
      return;
    }
    if (e.repeat) return;
    if (code === 'Escape' || code === 'KeyP') {
      e.preventDefault();
      if (map.bigOpen && code === 'Escape') {
        toggleMap();
        return;
      }
      if (mode === 'paused') {
        if (!(code === 'Escape' && menus.back())) resume();
      } else if (mode === 'flying' || mode === 'crashed') pause();
      return;
    }
    if (mode === 'paused') return;
    if (code === 'KeyH') {
      const on = !(ctx.settings.showHud !== false);
      ctx.settings.set('showHud', on);
      toasts.show(t(on ? 'hud_on' : 'hud_off'), { key: 'hud', color: '#4fd1ff', ms: 1600 });
    } else if (code === 'KeyM') {
      toggleMap();
    } else if (code === 'KeyN') {
      const p = nextTimePreset(ctx.settings.timeOfDay ?? 12);
      ctx.settings.set('timeOfDay', p.h);
      toasts.show(t('time_set', { t: formatClock(p.h), band: t(p.key) }), { key: 'time', color: '#ffb35c', ms: 2000 });
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && mode === 'flying') pause();
  });

  // ------------------------------------------------------------------ bus events
  const bus = ctx.bus;
  let quietUntil = 0; // suppress spawn-time gear/flap/touchdown events
  const now = () => performance.now();

  bus.on('sim:ready', () => {
    relayout();
    map.ensureGenerated();
    if (ctx.paused) showStart();
    else {
      flownOnce = true;
      mode = 'flying';
      refresh();
    }
  });
  bus.on('sim:pause', () => {
    if (mode === 'flying') pause();
  });
  bus.on('sim:resume', () => {
    if (mode === 'paused' || mode === 'start') {
      menus.hideStart();
      menus.hidePause();
      mode = 'flying';
      refresh();
    }
  });
  const onRespawn = () => {
    quietUntil = now() + 1500;
    crash.hide();
    map.resetTrail();
    touchUi.reset();
    if (mode === 'crashed') {
      mode = 'flying';
      refresh();
    }
  };
  bus.on('sim:reset', onRespawn);
  bus.on('aircraft:changed', onRespawn);
  bus.on('aircraft:crash', ({ reason, state } = {}) => {
    if (mode === 'flying' || mode === 'paused') showCrash(reason, state ?? ctx.aircraft?.state);
  });
  bus.on('aircraft:gear', ({ down } = {}) => {
    if (now() < quietUntil || mode !== 'flying') return;
    toasts.show([t(down ? 'gear_down' : 'gear_up')], { key: 'gear', color: down ? '#3ce37a' : '#ffb020' });
  });
  bus.on('aircraft:flaps', ({ detent } = {}) => {
    if (now() < quietUntil || mode !== 'flying') return;
    const cfg = ctx.aircraft?.config;
    const det = cfg?.flapDetents;
    const i = Math.max(0, detent ?? 0);
    const lbl = cfg?.flapLabels?.[i];
    const deg = Array.isArray(det) ? det[Math.min(det.length - 1, i)] : detent;
    const v = lbl != null && !(i === 0 && /^0°?$/.test(String(lbl))) ? String(lbl) : !deg ? 'UP' : Array.isArray(det) ? `${deg}°` : String(deg);
    toasts.show([t('flaps', { v })], { key: 'flaps', color: '#4fd1ff' });
  });
  bus.on('aircraft:stall', ({ stall } = {}) => {
    if (!stall || now() < quietUntil || mode !== 'flying') return;
    toasts.show(['STALL'], { key: 'stall', color: '#ff3b30', ms: 1800 });
  });
  bus.on('aircraft:touchdown', ({ verticalSpeed = 0, groundSpeed = 0 } = {}) => {
    if (now() < quietUntil || mode !== 'flying' || ctx.aircraft?.state?.crashed) return;
    if (groundSpeed < 12) return;
    const units = ctx.settings.units;
    const v = vsValue(-Math.abs(verticalSpeed), units);
    const val = units === 'metric' ? `${v.toFixed(1)} ${vsUnit(units)}` : `${groupInt(v, ctx.settings.lang)} ${vsUnit(units)}`;
    const key = touchdownRating(verticalSpeed);
    const color = { td_butter: '#3ce37a', td_smooth: '#3ce37a', td_firm: '#ffb020', td_hard: '#ff7a45', td_ouch: '#ff3b30' }[key];
    toasts.show([`${t('touchdown')} `, h('b', val), ' — ', h('em', t(key))], { key: 'td', color, ms: 4000 });
  });
  bus.on('camera:mode', ({ mode: m } = {}) => {
    relayout(); // HUD is compact in cockpit view
    if (mode !== 'flying' || !m) return;
    const name = t(`cam_${m}`);
    toasts.show(t('camera', { m: name.startsWith('cam_') ? m : name }), { key: 'cam', color: '#c9d3de', ms: 1400 });
  });
  bus.on('settings:changed', ({ key } = {}) => {
    if (key === 'lang' || key === 'units') {
      refreshFx();
      menus.rerender();
      if (mode === 'crashed' && ctx.aircraft?.state) crash.show(ctx.aircraft.state.crashReason, ctx.aircraft.state);
    } else if (key === 'aircraftId' || key === 'spawnId') {
      menus.sync('aircraftId');
      menus.sync('spawnId');
    } else menus.sync(key);
    if (key === 'showHud' || key === 'quality') refresh();
  });
  bus.on('viewport:resize', relayout);
  window.addEventListener('resize', relayout);

  relayout();
  refresh();
  map.ensureGenerated(); // terrain initialises before the UI; no-op if it isn't there yet

  // ------------------------------------------------------------------ public api
  const api = {
    toast: (text, o) => toasts.show(text, o),
    showStart,
    fly,
    pause,
    resume,
    openMap: () => !map.bigOpen && toggleMap(),
    closeMap: () => map.bigOpen && toggleMap(),
    crash: (reason) => showCrash(reason, ctx.aircraft?.state),
    get mode() {
      return mode;
    },
    get mapReady() {
      return map.ready;
    },
    hud,
    map,
    relayout,
  };
  ctx.ui = api;

  return {
    update(dt) {
      hud.update(dt);
      map.update(dt);
      fps.update(dt, ctx.fps);
      touchUi.update(dt);
    },
    api,
  };
}

