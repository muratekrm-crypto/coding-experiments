// UI system: start menu, HUD (glass PFD + systems), moving map, missions, pause / help / crash /
// results screens, toasts, touch controls. Everything lives in #ui-root (pointer-events: none at the
// root; interactive elements opt in). Turkish by default, English toggle.
//
// ctx.ui (scripting / debugging):
//   toast(text | {text, sub, icon, tone, key, duration, big}) · showStart({tab, missionId}) · hideStart()
//   fly({missionId}) · pause() · resume() · togglePause() · openMap() · closeMap() · toggleMap()
//   openHelp() · closeHelp() · startMission(id) · stopMission() · missions (definitions)
//   bestScores() · showCrash(reason) · showResults(d) · setLang(lang) · setTouch(on) · state()
//   hud · map · runner (internals)
import { injectStyles } from './styles.js';
import { h, isFormField } from './dom.js';
import { setLang, t, tl, getLang } from './i18n.js';
import { aircraftInfo, nextTimePreset, todPhaseKey } from './catalog.js';
import { fmtClock, fmtVs, unitLabels, MS_TO_FPM } from './units.js';
import { createHud } from './hud/index.js';
import { createMap } from './map/map.js';
import { createToasts } from './toasts.js';
import { createTouchControls } from './touch.js';
import { createStartMenu } from './menu.js';
import { createPauseMenu } from './pause.js';
import { createHelp } from './help.js';
import { createCrashScreen } from './crash.js';
import { createResults } from './results.js';
import { createMissionRunner } from './missions/index.js';
import { FALLBACK_RUNWAYS } from './missions/fallback-runways.js';
import { touchdownGrade } from './missions/scoring.js';

export async function init(ctx) {
  injectStyles();
  const params = new URLSearchParams(location.search);
  let root = document.getElementById('ui-root');
  if (!root) {
    root = h('div', { id: 'ui-root', style: 'position:fixed;inset:0;pointer-events:none' });
    document.body.appendChild(root);
  }
  root.textContent = '';
  if (ctx.manual) root.classList.add('no-anim');
  const applyLang = () => {
    setLang(ctx.settings.lang);
    root.lang = getLang();
    document.documentElement.lang = getLang();
  };
  applyLang();
  root.classList.toggle('no-blur', ctx.settings.quality === 'low');

  // ---- data sources (owned by other agents; all optional / late) ---------------------------
  const flight = await import('../flight/index.js').catch(() => null);
  const spawnsMod = await import('../world/airports/spawns.js').catch(() => null);
  const catalog = () => ctx.catalog?.aircraft ?? flight?.AIRCRAFT ?? null;
  const spawns = () => ctx.airports?.SPAWNS ?? spawnsMod?.SPAWNS ?? [];
  const runways = () => (ctx.airports?.RUNWAYS?.length ? ctx.airports.RUNWAYS : FALLBACK_RUNWAYS);
  const trafficList = () => {
    const a = ctx.ambient?.aircraft;
    return typeof a === 'function' ? a() : a;
  };
  let infoCfg = null;
  let infoCache = null;
  const info = () => {
    const id = ctx.aircraft?.id ?? ctx.settings.aircraftId;
    const cfg = ctx.aircraft?.config ?? catalog()?.[id] ?? null;
    if (!infoCache || infoCfg !== cfg || infoCache.id !== id) {
      infoCache = aircraftInfo(id, cfg);
      infoCfg = cfg;
    }
    return infoCache;
  };
  const localizeName = (name) => {
    const list = ctx.landmarks?.list;
    if (!Array.isArray(list)) return name;
    const n = String(name).toLowerCase();
    const hit = list.find((l) => tl(l.name, 'en').toLowerCase() === n || String(l.id).toLowerCase() === n);
    return hit ? tl(hit.name) : name;
  };

  // ---- state -------------------------------------------------------------------------------
  let touchOn = params.get('touch') === '1' || (params.get('touch') !== '0' && typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
  let started = false;
  let respawnedSinceMenu = false;
  let helpPausedSim = false;
  let lastSpeed = 0;
  let lastVs = 0;
  let lastFlightTime = 0;
  const prevFlags = { parkingBrake: null, lightsOn: null, speedbrake: null };
  let spawnGrace = 0;

  // ---- components (DOM order = stacking order) -----------------------------------------------
  let missions = null;
  let map = null;
  let toasts = null;
  let touch = null;
  const hud = createHud(ctx, {
    root,
    info,
    runways,
    missions: () => missions,
    touch: () => touchOn,
    onLayout: (L) => {
      map?.setSmallBox(L.map);
      toasts?.setPosition(L.toast);
      touch?.layout(L);
      layoutLargeMap();
    },
  });
  map = createMap(ctx, { root, runways, landmarks: () => ctx.landmarks?.list, missions: () => missions, traffic: trafficList, onClose: () => closeMap() });
  toasts = createToasts(root);
  touch = createTouchControls(ctx, { root, info, onMap: () => toggleMap(), onPause: () => togglePause() });
  missions = createMissionRunner(ctx, { info, runways, spawns, toast: missionToast, results: (d) => showResults(d) });
  const menu = createStartMenu(ctx, {
    root,
    catalog,
    spawns,
    missions: () => missions,
    onFly: (o) => fly(o),
    onContinue: () => continueFlight(),
    canContinue: () => started && !ctx.aircraft?.state?.crashed,
    onHelp: () => openHelp(),
  });
  const pauseMenu = createPauseMenu(ctx, {
    root,
    onResume: () => resume(),
    onRestart: () => {
      ctx.bus.emit('sim:reset');
      resume();
    },
    onHelp: () => openHelp(),
    onMenu: () => showStart(),
    onAbort: () => {
      missions.stop();
      resume();
    },
    mission: () => (missions.active && !missions.active.done ? missions.active : null),
  });
  const help = createHelp(ctx, { root, onClose: () => closeHelp() });
  const crash = createCrashScreen(ctx, {
    root,
    localizeName,
    onRetry: () => ctx.bus.emit('sim:reset'),
    onReplay: () => ctx.bus.emit('camera:set', { mode: 'replay' }),
    onMenu: () => {
      crash.hide();
      showStart();
    },
  });
  const results = createResults(ctx, {
    root,
    onRetry: () => {
      const id = missions.active?.id;
      results.hide();
      syncTouch();
      if (id) missions.start(id);
      ctx.bus.emit('sim:resume');
    },
    onContinue: () => {
      results.hide();
      syncTouch();
      missions.stop();
      ctx.bus.emit('sim:resume');
    },
    onMissions: () => {
      results.hide();
      missions.stop();
      showStart({ tab: 'missions' });
    },
  });
  const replayBanner = h('div', { class: 'sf-replay-banner sf-hidden' });
  root.appendChild(replayBanner);
  let replaying = false;
  const renderReplayBanner = () => {
    replayBanner.textContent = '';
    replayBanner.append(h('i'), t('crash.replaying'));
  };
  renderReplayBanner();
  touch.renderText();
  hud.relayout();
  hud.setVisible(ctx.settings.showHud);
  map.setVisible(ctx.settings.showHud);

  // ---- flows -----------------------------------------------------------------------------------
  function layoutLargeMap() {
    if (!map) return;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const phone = Math.min(W, H) < 560;
    if (phone) map.setLargeBox({ left: '8px', top: '8px', right: '8px', bottom: '8px', width: 'auto', height: 'auto' });
    else {
      const size = Math.min(W - 120, H - 80, 1100);
      map.setLargeBox({ left: `${Math.round((W - size * 1.25 > 40 ? (W - size * 1.25) / 2 : 40))}px`, top: `${Math.round((H - size) / 2)}px`, width: `${Math.round(Math.min(size * 1.25, W - 80))}px`, height: `${Math.round(size)}px`, right: 'auto', bottom: 'auto' });
    }
  }

  /** Touch controls only while actually flying (no menu / dialog on top). */
  function syncTouch() {
    touch.show(touchOn && started && !menu.open && !pauseMenu.open && !crash.open && !results.open && !help.open && !map.large);
    root.classList.toggle('is-touch', touchOn);
  }

  function showStart(opts = {}) {
    pauseMenu.hide();
    crash.hide();
    closeMap();
    respawnedSinceMenu = false;
    menu.show(opts);
    hud.show(false);
    syncTouch();
    map.setVisible(false);
    if (!ctx.paused) ctx.bus.emit('sim:pause');
  }

  function hideStart() {
    menu.hide();
    hud.show(true);
    syncTouch();
    map.setVisible(ctx.settings.showHud);
  }

  function fly({ missionId = null } = {}) {
    const wasStarted = started;
    started = true;
    hideStart();
    if (missionId) {
      missions.start(missionId);
    } else {
      if (missions.active || missions.pending) missions.stop();
      if (wasStarted && !respawnedSinceMenu) ctx.bus.emit('sim:reset');
    }
    ctx.bus.emit('sim:resume');
    if (!wasStarted && !missionId) toast({ text: t('toast.welcome'), sub: `I · ${t('hud.hint')}`, icon: 'plane', tone: 'accent', key: 'welcome', duration: 3500 });
  }

  function continueFlight() {
    hideStart();
    ctx.bus.emit('sim:resume');
  }

  function pause() {
    if (!started || menu.open || pauseMenu.open || results.open) return;
    closeMap();
    pauseMenu.show();
    syncTouch();
    if (!ctx.paused) ctx.bus.emit('sim:pause');
  }

  function resume() {
    pauseMenu.hide();
    if (help.open) closeHelp();
    syncTouch();
    if (!menu.open && !results.open) ctx.bus.emit('sim:resume');
  }

  function togglePause() {
    if (pauseMenu.open) resume();
    else pause();
  }

  function openHelp() {
    if (help.open) return;
    help.show();
    syncTouch();
    if (started && !ctx.paused && !menu.open) {
      helpPausedSim = true;
      ctx.bus.emit('sim:pause');
    }
  }

  function closeHelp() {
    help.hide();
    syncTouch();
    if (helpPausedSim) {
      helpPausedSim = false;
      if (!pauseMenu.open && !menu.open) ctx.bus.emit('sim:resume');
    }
  }

  function openMap() {
    if (menu.open) return;
    map.setLarge(true);
    syncTouch();
  }

  function closeMap() {
    if (!map.large) return;
    map.setLarge(false);
    syncTouch();
  }

  function toggleMap() {
    if (map.large) closeMap();
    else openMap();
  }

  function toggleHud() {
    ctx.settings.set('showHud', !ctx.settings.showHud);
  }

  function cycleTime() {
    const next = nextTimePreset(ctx.settings.timeOfDay);
    ctx.settings.set('timeOfDay', next);
    toast({ text: t('toast.time', { time: fmtClock(next), phase: t(todPhaseKey(next)) }), icon: next > 6.5 && next < 19.5 ? 'sun' : 'moon', key: 'time' });
  }

  function showResults(d) {
    closeMap();
    results.show(d);
    syncTouch();
    if (!ctx.paused) ctx.bus.emit('sim:pause');
  }

  function toast(o) {
    if (typeof o === 'string') o = { text: o };
    return toasts.show(o);
  }

  function missionToast(o) {
    if (o.kind === 'missionStart') toast({ text: t('toast.missionStart', { name: tl(o.def.name) }), icon: 'target', tone: 'accent', key: 'mission', duration: 3200 });
    else if (o.kind === 'ring') toast({ text: t('toast.ring', { n: o.index, total: o.total }), icon: 'check', tone: 'good', key: 'ring', duration: 1400 });
    else if (o.kind === 'ringMissed') toast({ text: t('toast.ringMissed'), icon: 'alert', tone: 'warn', key: 'ring', duration: 1800 });
  }

  function renderAllText() {
    applyLang();
    menu.render();
    pauseMenu.render();
    help.render();
    crash.render();
    results.render();
    map.renderText();
    touch.renderText();
    hud.renderText();
    renderReplayBanner();
  }

  // ---- bus ------------------------------------------------------------------------------------
  const bus = ctx.bus;
  bus.on('sim:ready', () => {
    if (ctx.paused) showStart();
    else {
      started = true;
      hideStart();
    }
  });
  bus.on('settings:changed', ({ key, value }) => {
    if (key === 'lang') renderAllText();
    else if (key === 'units') {
      menu.render();
      pauseMenu.sync(key, value);
    } else if (key === 'showHud') {
      hud.setVisible(!!value && !replaying);
      map.setVisible(!!value && !menu.open);
      if (!menu.open && !pauseMenu.open) toast({ text: t(value ? 'toast.hudOn' : 'toast.hudOff'), icon: value ? 'eye' : 'eyeOff', key: 'hud' });
      pauseMenu.sync(key, value);
      menu.sync(key, value);
    } else {
      if (key === 'quality') root.classList.toggle('no-blur', value === 'low');
      menu.sync(key, value);
      pauseMenu.sync(key, value);
    }
  });
  bus.on('aircraft:changed', () => {
    infoCache = null;
    crash.hide();
    if (started) syncTouch();
    touch.reset();
    spawnGrace = 1.5;
    prevFlags.parkingBrake = prevFlags.lightsOn = prevFlags.speedbrake = null;
    if (menu.open) respawnedSinceMenu = true;
    missions.onAircraftChanged();
  });
  bus.on('aircraft:crash', ({ reason, state } = {}) => {
    const m = missions.active && !missions.active.done ? missions.active.def : null;
    missions.onCrash();
    closeMap();
    crash.show({ reason, state, impactSpeed: lastSpeed, impactVs: lastVs, flightTime: lastFlightTime, mission: m });
    syncTouch();
  });
  bus.on('aircraft:gear', ({ down } = {}) => {
    if (spawnGrace > 0) return;
    toast({ text: t(down ? 'toast.gearDown' : 'toast.gearUp'), icon: 'gear', tone: down ? 'good' : '', key: 'gear' });
  });
  bus.on('aircraft:flaps', ({ detent } = {}) => {
    if (spawnGrace > 0) return;
    const det = info().flapDetents;
    const deg = det?.[detent] ?? detent;
    toast(detent > 0 ? { text: t('toast.flaps', { n: detent, deg }), icon: 'flaps', key: 'flaps' } : { text: t('toast.flapsUp'), icon: 'flaps', key: 'flaps' });
  });
  bus.on('aircraft:stall', ({ stall } = {}) => {
    if (stall) toast({ text: 'STALL', sub: t('toast.stall'), icon: 'alert', tone: 'bad', key: 'stall', duration: 2200 });
  });
  bus.on('aircraft:touchdown', (ev = {}) => {
    const s = ctx.aircraft?.state;
    missions.onTouchdown(ev);
    if (spawnGrace > 0 || (s && (s.time ?? 99) < 2)) return;
    const vs = ev.verticalSpeed ?? s?.verticalSpeed ?? 0;
    const fpm = Math.abs(vs * MS_TO_FPM);
    const grade = touchdownGrade(fpm);
    const tone = { butter: 'good', smooth: 'good', good: 'accent', firm: 'warn', hard: 'bad' }[grade];
    const units = ctx.settings.units;
    toast({ text: t(`td.${grade}`), sub: `${fmtVs(-Math.abs(vs), units)} ${unitLabels(units, getLang()).vs.toLowerCase()}`, icon: 'wheel', tone, key: 'touchdown', big: true, duration: 3600 });
  });
  bus.on('camera:mode', ({ mode } = {}) => {
    if (mode && ctx.cameraMode !== mode) ctx.cameraMode = mode;
    hud.relayout();
    if (mode && mode !== 'replay' && started && !menu.open) toast({ text: t(`cam.${mode}`), icon: 'camera', key: 'cam', duration: 1600 });
  });
  bus.on('replay:state', ({ active, empty } = {}) => {
    if (empty) return; // nothing recorded yet
    replaying = !!active;
    crash.setReplay(replaying && crash.open);
    // cinematic replay: instruments out of the way, a small banner instead
    hud.setVisible(!replaying && ctx.settings.showHud);
    map.setVisible(!replaying && ctx.settings.showHud && !menu.open);
    replayBanner.classList.toggle('sf-hidden', !replaying || crash.open);
    if (replaying) closeMap();
  });
  // mission radio (English phraseology via the audio system's speech, when available + callouts on)
  const say = (text, role = 'tower') => {
    if (ctx.settings.callouts) ctx.audio?.say?.(text, { role });
  };
  const DIGITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'niner'];
  const spell = (v) => String(v).split('').map((c) => DIGITS[+c] ?? c).join(' ');
  const rwySpoken = (id) => `${spell(parseInt(id, 10))}${/L$/.test(id) ? ' left' : /R$/.test(id) ? ' right' : ''}`;
  bus.on('mission:start', ({ id } = {}) => {
    const w = ctx.settings.wind ?? { fromDeg: 280, speedKt: 8 };
    const wind = `wind ${spell(String(Math.round(w.fromDeg / 10) * 10).padStart(3, '0'))} at ${spell(Math.round(w.speedKt))}`;
    const lines = {
      'gg-under': 'Golden Gate run, cleared. Descend through the gates and pass under mid-span.',
      alcatraz: 'Alcatraz circuit, cleared. Keep the island on your left.',
      'bay-bridge': 'Bay Bridge run, cleared. Under the west spans, watch the U-turn.',
      downtown: 'Downtown slalom, cleared. Mind the towers.',
      'sfo-28l': `Runway ${rwySpoken('28L')}, cleared to land, ${wind}.`,
    };
    if (lines[id]) say(lines[id], id === 'sfo-28l' ? 'tower' : 'approach');
  });
  bus.on('mission:complete', ({ id, result } = {}) => {
    if (id === 'sfo-28l') say(result?.stars >= 2 ? 'Nice landing. Welcome to San Francisco.' : 'Welcome to San Francisco.');
    else say(result?.stars >= 3 ? 'Course complete. Outstanding flying!' : 'Course complete. Nice flying!');
  });
  bus.on('viewport:resize', () => hud.relayout());
  window.addEventListener('resize', () => hud.relayout());

  // ---- keyboard ---------------------------------------------------------------------------------
  const focusVisibleButton = () => {
    const a = document.activeElement;
    if (!a || a === document.body || !root.contains(a) || a.offsetParent === null) return false;
    try {
      return a.tagName === 'BUTTON' && a.matches(':focus-visible');
    } catch {
      return false;
    }
  };
  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const code = e.code;
    const inField = isFormField(e.target);
    if (help.open) {
      if (code === 'Escape' || code === 'KeyI') {
        e.preventDefault();
        closeHelp();
      }
      return;
    }
    if (results.open) {
      if (code === 'Enter' && !focusVisibleButton()) {
        e.preventDefault();
        results.el.querySelector('[data-focus-id="r-retry"]')?.click();
      } else if (code === 'Escape') {
        e.preventDefault();
        results.el.querySelector('[data-focus-id="r-cont"]')?.click();
      }
      return;
    }
    if (menu.open) {
      // Enter always flies from the start menu (Space activates the focused card / tab / switch);
      // only buttons that opt in (continue) keep their own Enter.
      const self = document.activeElement?.dataset?.enter === 'self' && document.activeElement.offsetParent !== null;
      if (code === 'Enter' && !self && !(inField && e.target.type !== 'range')) {
        e.preventDefault();
        menu.fly();
      } else if (code === 'Escape' && started) {
        e.preventDefault();
        continueFlight();
      } else if (!inField && !e.repeat && code === 'KeyI') openHelp();
      else if (!inField && !e.repeat && code === 'KeyN') cycleTime();
      return;
    }
    if (inField && code !== 'Escape') return;
    if (e.repeat) return;
    switch (code) {
      case 'Escape':
        e.preventDefault();
        if (map.large) closeMap();
        else if (!crash.open) togglePause();
        break;
      case 'KeyP':
        if (!crash.open) togglePause();
        break;
      case 'KeyH':
        if (!pauseMenu.open) toggleHud();
        break;
      case 'KeyM':
        if (!pauseMenu.open) toggleMap();
        break;
      case 'KeyI':
        openHelp();
        break;
      case 'KeyN':
        cycleTime();
        break;
      case 'Enter':
        if (crash.open && !crash.replaying && !focusVisibleButton()) ctx.bus.emit('sim:reset');
        break;
      case 'Equal':
      case 'NumpadAdd':
        if (map.large) map.zoom(-1);
        break;
      case 'Minus':
      case 'NumpadSubtract':
        if (map.large) map.zoom(1);
        break;
      default:
    }
  });
  window.addEventListener('blur', () => {
    // release held touch axes (a finger lifted outside the window never sends pointerup)
    if (touch.shown) {
      touch.show(false);
      syncTouch();
    }
  });

  // ---- gamepad: Start = pause / resume, A or Start = FLY / retry, B closes help (edge-detected) -----
  const padPrev = new Uint8Array(17);
  function pollGamepad() {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : null;
    if (!pads) return;
    let a = false;
    let start = false;
    let b = false;
    for (const p of pads) {
      if (!p || p.mapping !== 'standard') continue;
      a ||= !!p.buttons[0]?.pressed;
      b ||= !!p.buttons[1]?.pressed;
      start ||= !!p.buttons[9]?.pressed;
    }
    const edge = (i, v) => {
      const e = v && !padPrev[i];
      padPrev[i] = v ? 1 : 0;
      return e;
    };
    const aE = edge(0, a);
    const bE = edge(1, b);
    const sE = edge(9, start);
    if (help.open) {
      if (bE || sE) closeHelp();
    } else if (results.open) {
      if (aE || sE) results.el.querySelector('[data-focus-id="r-retry"]')?.click();
    } else if (menu.open) {
      if (aE || sE) menu.fly();
    } else if (crash.open && !crash.replaying) {
      if (aE || sE) ctx.bus.emit('sim:reset');
    } else if (sE) togglePause();
    // (B is the gear button in flight: never used to leave a dialog, it would toggle the gear)
  }

  // ---- per-frame toasts from state polling ------------------------------------------------------
  function pollState(s) {
    const flag = (key, now, on, off, ic) => {
      const prev = prevFlags[key];
      prevFlags[key] = now;
      if (prev == null || prev === now || spawnGrace > 0) return;
      toast({ text: t(now ? on : off), icon: ic, key });
    };
    flag('parkingBrake', !!s.parkingBrake, 'toast.parkOn', 'toast.parkOff', 'brake');
    flag('lightsOn', !!s.lightsOn, 'toast.lightsOn', 'toast.lightsOff', 'lights');
    if (info().engine === 'jet') flag('speedbrake', (s.speedbrake ?? 0) > 0.05, 'toast.speedbrakeOn', 'toast.speedbrakeOff', 'speedbrake');
  }

  // ---- scripting handle ----------------------------------------------------------------------------
  ctx.ui = {
    toast,
    showStart,
    hideStart,
    fly,
    pause,
    resume,
    togglePause,
    openMap,
    closeMap,
    toggleMap,
    openHelp,
    closeHelp,
    startMission: (id) => {
      if (menu.open) fly({ missionId: id });
      else {
        started = true;
        missions.start(id);
      }
    },
    stopMission: () => missions.stop(),
    missions: missions.list,
    bestScores: () => Object.fromEntries(missions.list.map((m) => [m.id, missions.best(m.id)])),
    showCrash: (reason = 'Crashed', state = ctx.aircraft?.state) => crash.show({ reason, state, impactSpeed: lastSpeed, impactVs: lastVs, mission: null }),
    showResults,
    setLang: (lang) => ctx.settings.set('lang', lang),
    setTouch(on) {
      touchOn = !!on;
      syncTouch();
      hud.relayout();
    },
    state: () => ({
      started,
      menu: menu.open,
      menuTab: menu.tab,
      pause: pauseMenu.open,
      help: help.open,
      crash: crash.open,
      results: results.open,
      mapLarge: map.large,
      touch: touchOn,
      mission: missions.active ? { id: missions.active.id, index: missions.active.index, time: missions.active.time, done: missions.active.done } : null,
      warnings: hud.warnings.map((w) => w.id),
      approach: hud.approach ? { runway: hud.approach.runway?.id, locDots: hud.approach.locDots, gsDots: hud.approach.gsDots } : null,
      hudArea: hud.layout?.area,
    }),
    hud,
    map,
    runner: missions,
    menu,
  };

  syncTouch();

  // ---- system -------------------------------------------------------------------------------------
  return {
    update(dt) {
      const s = ctx.aircraft?.state;
      if (spawnGrace > 0) spawnGrace -= dt > 0 ? dt : 0;
      if (s && !s.crashed) {
        lastSpeed = s.groundSpeed ?? s.airspeed ?? 0;
        lastVs = s.verticalSpeed ?? 0;
        lastFlightTime = s.time ?? 0;
      }
      pollGamepad();
      missions.update(dt);
      if (!menu.open) {
        hud.update(dt);
        if (s) pollState(s);
      }
      map.update(dt);
      touch.update();
    },
  };
}
