// UI system (owner: ui). Mounts inside #ui-root (pointer-events: none at the root):
//   start menu · pause / settings / help · canvas HUD (glass PFD, engine & systems, cockpit data strip)
//   · warnings · moving map · missions (3D rings, mission HUD, results) · crash screen · toasts
//   · FPS counter · touch controls.
// ctx.ui = { toast, showStart, fly, pause, resume, openMap, closeMap, toggleMap, startMission,
//            abortMission, showHelp, closeHelp, state(), … } — the debug/scripting handle.
import * as THREE from 'three';
import { h, isTypingTarget, prefersReducedMotion } from './dom.js';
import { injectStyles } from './styles.js';
import { createI18n } from './i18n.js';
import { computeHudLayout, hudCoverage, PFD_W, PILL_W, PILL_H, PILL_GAP, ANN_W, ANN_GAP, ANN_H, TOAST_ROW } from './hud-layout.js';
import { HudRenderer } from './hud.js';
import { createHudData } from './hud-data.js';
import { selectApproach, refreshApproach } from './approach.js';
import { evaluateWarnings, createWarningLatch, predictImpact, warningInputs, WARNINGS } from './warnings.js';
import { createMap } from './map.js';
import { createMenu } from './menu.js';
import { pauseScreen, helpScreen, crashScreen, resultsScreen } from './screens.js';
import { createToasts } from './toasts.js';
import { createTouch } from './touch.js';
import { createMissionRunner } from './mission-runner.js';
import { MISSIONS, touchdownGrade } from './missions.js';
import { MISSION_ICONS } from './icons.js';
import { richText } from './widgets.js';
import { fmtClock, fmtTimer, fmtDist, toVs, isMetric } from './format.js';
import { todKey } from './menu.js';
import { loadJSON, saveJSON } from './storage.js';
import { FPM, KT, NM } from '../core/geo.js';

const TIME_PRESETS = [6.9, 9, 12.5, 16.5, 18.6, 19.4, 22.5];
const HINT_KEY = 'sf-flight-sim:ui:firstFlight:v1';

/** Touch-first device (phones/tablets) or ?touch=1 / ?touch=0 override. */
function detectTouch(params) {
  if (params.has('touch')) return params.get('touch') !== '0';
  try {
    return (navigator.maxTouchPoints ?? 0) > 0 && !!window.matchMedia?.('(pointer: coarse)').matches;
  } catch {
    return false;
  }
}

/** Reads env(safe-area-inset-*) in px. */
function readSafeArea() {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.appendChild(probe);
  const cs = getComputedStyle(probe);
  const out = { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
  probe.remove();
  return out;
}

export async function init(ctx) {
  const tInit = performance.now();
  const { bus, settings } = ctx;
  const params = new URLSearchParams(location.search);
  injectStyles();
  let host = document.getElementById('ui-root');
  if (!host) {
    host = document.createElement('div');
    host.id = 'ui-root';
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none';
    document.body.appendChild(host);
  }
  const { t, loc, lang } = createI18n(settings);
  const touch = detectTouch(params);
  const reduced = prefersReducedMotion();
  const root = h('div', { class: `sfui${reduced ? ' reduced' : ''}${touch ? ' touch' : ''}`, lang: lang() });
  host.appendChild(root);

  // --- data from other systems (defensive: they are built in parallel) ------------------------
  const mods = {};
  await Promise.all([
    import('../flight/aircraft-configs.js').then((m) => (mods.AIRCRAFT = m.AIRCRAFT)).catch(() => null),
    import('../world/airports/spawns.js').then((m) => (mods.SPAWNS = m.SPAWNS)).catch(() => null),
    import('../world/airports/runways.js').then((m) => (mods.RUNWAYS = m.RUNWAYS)).catch(() => null),
    import('../world/landmarks/refData.js').then((m) => (mods.refData = m)).catch(() => null),
  ]);
  const tImports = performance.now();

  // --- layers -------------------------------------------------------------------------------------
  const hudCanvas = h('canvas', { class: 'sfui-hud', 'aria-hidden': 'true' });
  const hud = new HudRenderer(hudCanvas);
  const layer = h('div', { class: 'sfui-layer' });
  const overlay = h('div', { class: 'sfui-layer' });
  const fpsEl = h('div', { class: 'sfui-fps', 'aria-hidden': 'true' });
  const warnEl = h('div', { class: 'sfui-warn', role: 'alert', 'aria-live': 'assertive' });
  const badgeEl = h('div', { class: 'sfui-badge', style: 'display:none' });
  const mhudEl = h('div', { class: 'sfui-mhud', style: 'display:none', 'aria-live': 'off' });
  layer.append(fpsEl, warnEl, mhudEl, badgeEl);
  root.append(hudCanvas, layer);

  const hudData = createHudData();
  const latch = createWarningLatch(1.0);
  let approach = null;
  let approachAcc = 1;
  let impactAcc = 1;
  let impactTime = Infinity;
  // warnings: reused input/output objects (no allocation per frame); `shown` = ids on screen
  const warnIn = {};
  const warnIds = [];
  const NO_WARNINGS = [];
  let warnActive = NO_WARNINGS;
  const shown = [];
  let warnDirty = true; // re-render the band (new max-width after a relayout)
  const warnBox = { w: 0, h: 0, rows: 0 }; // measured band (CSS px) while annunciators show
  let warnExtra = 0; // px the stack under the band moves down while the band needs more rows than reserved
  const approachAc = { x: 0, y: 0, z: 0, trackDeg: 0, onGround: false, groundSpeed: 0 };
  const approachOpts = { missionRunway: null, reuse: true };
  let layout = null;
  const lay = { W: -1, H: -1, dpr: -1, cockpit: null };
  let safe = { t: 0, r: 0, b: 0, l: 0 };
  let modal = null; // { type, el?, onKey?, focus?, rebuild? }
  let helpReturn = null;
  let crashTimer = -1;
  let crashInfo = null;
  let replay = false;
  let lastNow = performance.now();
  let fpsAcc = 0.5;
  let warnTop = -1;
  let spawnGuard = 0; // seconds: suppress gear/flaps toasts right after a (re)spawn
  let fhint = null;
  let fhintLife = 0;
  const last = { speed: 0, vs: 0, time: 0 };
  const marker = { on: false, x: 0, y: 0, r: 0, angle: 0, label: '', labelKey: NaN, color: '#ff7438', cx: 0, cy: 0, rx: 0, ry: 0 };
  const v3 = new THREE.Vector3();
  const mhudCache = { key: '', tenth: -1, label: null, name: null, w: 0, h: 0, distLen: -1, level: 0 };
  let toastTop = 0;
  // screen boxes the mission marker keeps clear of (reused objects; see buildOccluders)
  const occ = [];
  for (let i = 0; i < 24; i++) occ.push({ x: 0, y: 0, w: 0, h: 0 });
  let nOcc = 0;

  // --- shared ui object (components talk to the system through it) -------------------------------
  const ui = {
    ctx,
    bus,
    settings,
    t,
    loc,
    lang,
    touch,
    layers: { overlay, layer },
    refData: mods.refData ? { GG_REF: mods.refData.GG_REF, ...mods.refData } : null,
    aircraftList() {
      const src = mods.AIRCRAFT ?? (ctx.aircraft?.config ? { [ctx.aircraft.id]: ctx.aircraft.config } : {});
      const order = ['c172', 'b737', 'fa18'];
      return Object.values(src)
        .filter((a) => a && a.id)
        .sort((a, b) => (order.indexOf(a.id) + 99) % 99 - (order.indexOf(b.id) + 99) % 99);
    },
    spawnList() {
      return mods.SPAWNS ?? ctx.airports?.SPAWNS ?? [{ id: settings.spawnId, name: { tr: settings.spawnId, en: settings.spawnId }, onGround: true }];
    },
    missionList: () => MISSIONS,
    bestScore: (id, ac) => mission.best(id, ac),
    runways() {
      return ctx.airports?.RUNWAYS ?? mods.RUNWAYS ?? [];
    },
    findRunway(id, ap = 'SFO') {
      return ui.runways().find((r) => r.id === id && (r.airport ?? 'SFO') === ap) ?? null;
    },
    aircraftName() {
      return ctx.aircraft?.config?.name ?? ctx.aircraft?.id ?? '';
    },
    toast(text, opts) {
      toasts.show(text, opts);
    },
    dismissToast(key) {
      toasts.dismiss(key);
    },
    // flow ------------------------------------------------------------------------------------------
    fly(p = {}) {
      mission.abort();
      const aircraftId = p.aircraftId ?? settings.aircraftId;
      const spawnId = p.spawnId ?? settings.spawnId;
      const changed = aircraftId !== settings.aircraftId || spawnId !== settings.spawnId;
      if (spawnId !== settings.spawnId) settings.set('spawnId', spawnId);
      if (aircraftId !== settings.aircraftId) settings.set('aircraftId', aircraftId);
      const s = ctx.aircraft?.state;
      if (!changed && s && (s.crashed || (s.time ?? 0) > 0.25)) bus.emit('sim:reset');
      closeModal();
      resumeSim();
      maybeFirstFlightHint();
      bus.emit('ui:fly', { aircraftId, spawnId });
    },
    startMission(id, { aircraftId } = {}) {
      if (aircraftId && aircraftId !== settings.aircraftId) settings.set('aircraftId', aircraftId);
      closeModal();
      if (!mission.start(id)) {
        toasts.show(t('mission.unavailable'), { kind: 'bad' });
        openMenu();
        return false;
      }
      resumeSim();
      return true;
    },
    restartMission(id) {
      closeModal();
      if (mission.restart(id)) resumeSim();
      else ui.openMainMenu();
    },
    abortMission() {
      mission.abort();
      closeModal();
      bus.emit('sim:reset');
      resumeSim();
    },
    keepFlying() {
      mission.abort();
      closeModal();
      resumeSim();
    },
    pause() {
      if (modal) return;
      openModal('pause', () => pauseScreen(ui));
      pauseSim();
    },
    resume() {
      closeModal();
      resumeSim();
    },
    restart() {
      closeModal();
      if (mission.active) mission.restart();
      else bus.emit('sim:reset');
      resumeSim();
    },
    showPause(opts = {}) {
      openModal('pause', () => pauseScreen(ui, opts));
      pauseSim();
    },
    showHelp() {
      helpReturn = modal?.type === 'pause' || modal?.type === 'menu' ? modal.type : null;
      const wasPaused = ctx.paused;
      openModal('help', () => helpScreen(ui));
      if (!wasPaused) pauseSim();
      modal.resumeOnClose = !wasPaused;
    },
    closeHelp() {
      const resumeAfter = modal?.resumeOnClose;
      closeModal();
      if (helpReturn === 'pause') ui.showPause();
      else if (helpReturn === 'menu') openMenu({ keepPending: true });
      else if (resumeAfter) resumeSim();
      helpReturn = null;
    },
    openMainMenu() {
      mission.abort();
      crashTimer = -1;
      openMenu();
    },
    showResults(res) {
      toasts.clear();
      openModal('results', () => resultsScreen(ui, res));
      pauseSim();
    },
    retryAfterCrash() {
      closeModal();
      crashTimer = -1;
      if (mission.lastFailed) {
        const id = mission.lastFailed;
        mission.restart(id);
      } else bus.emit('sim:reset');
      resumeSim();
    },
    toggleMap() {
      if (map.mode === 'hidden') map.setMode('small');
      else map.toggleSize();
    },
    /** Teleports the player aircraft to an ad-hoc spawn (missions). */
    respawnAt(spawn) {
      const a = ctx.aircraft;
      if (!a?.sim) return;
      a.sim.reset(spawn);
      ctx.input?.reset?.(a.state);
      bus.emit('aircraft:changed', a);
    },
  };

  ui.relayout = (force) => relayout(force);
  const toasts = createToasts(layer);
  const map = createMap(ui);
  layer.append(map.el);
  const mission = createMissionRunner(ui);
  ui.mission = mission;
  const menu = createMenu(ui);
  const touchUi = touch ? createTouch(ui) : null;
  if (touchUi) layer.append(touchUi.el);
  root.append(overlay);

  // --- modal handling -------------------------------------------------------------------------------
  function openModal(type, build) {
    closeModal();
    const scr = build();
    modal = { type, build, ...scr };
    overlay.append(scr.el);
    requestAnimationFrame(() => modal?.focus?.());
    updateVisibility();
  }
  function closeModal() {
    if (!modal) return;
    if (modal.type === 'menu') menu.close();
    else modal.el?.remove();
    modal = null;
    updateVisibility();
  }
  function openMenu(opts) {
    closeModal();
    toasts.clear();
    modal = { type: 'menu' };
    menu.open(opts);
    pauseSim();
    updateVisibility();
  }
  function rebuildModal() {
    if (!modal) return;
    if (modal.type === 'menu') {
      menu.render();
      return;
    }
    const { type, build, resumeOnClose } = modal;
    modal.el?.remove();
    const scr = build();
    modal = { type, build, resumeOnClose, ...scr };
    overlay.append(scr.el);
    scr.el.querySelector('.sfui-card')?.style.setProperty('animation', 'none');
    scr.el.style.animation = 'none';
  }
  function pauseSim() {
    if (!ctx.paused) bus.emit('sim:pause');
    ctx.paused = true;
  }
  function resumeSim() {
    if (ctx.paused) bus.emit('sim:resume');
    ctx.paused = false;
  }

  // --- first-flight hint (in flight, once per browser) ---------------------------------------------
  function maybeFirstFlightHint() {
    // touch devices get the same hints on the start menu card (no room in flight)
    if (touch || loadJSON(HINT_KEY, false)) return;
    buildHint();
    fhintLife = 32;
    saveJSON(HINT_KEY, true);
    relayout(true);
    updateVisibility();
  }
  /** (Re)builds the in-flight first-flight hint in the current language. */
  function buildHint() {
    const spawn = ui.spawnList().find((s) => s.id === settings.spawnId);
    const cfg = ctx.aircraft?.config;
    const vars = { vr: Math.round(cfg?.vSpeeds?.vr ?? 55), unit: 'kt' };
    if (isMetric(settings.units)) {
      vars.vr = Math.round((cfg?.vSpeeds?.vr ?? 55) * KT * 3.6);
      vars.unit = 'km/h';
    }
    const keys = spawn?.onGround === false ? ['hint.a1', 'hint.a2', 'hint.a3'] : ['hint.g1', 'hint.g2', cfg?.retractableGear ? 'hint.g3gear' : 'hint.g3'];
    const old = fhint;
    fhint = h(
      'div',
      { class: 'sfui-fhint', role: 'note' },
      h('b', null, t('hint.title')),
      keys.map((k) => h('div', null, ...richText(t(k, vars)))),
    );
    if (old) old.replaceWith(fhint);
    else layer.append(fhint);
  }
  /** Rebuilds a visible hint after the aircraft, spawn or units changed (it names Vr and the keys). */
  function refreshHint() {
    if (!fhint) return;
    buildHint();
    relayout(true);
  }
  /** Fades the hint out (time up, airborne, or a mission took over the top of the screen). */
  function dismissHint() {
    if (!fhint) return;
    const el = fhint;
    fhint = null;
    el.classList.add('out');
    setTimeout(() => el.remove(), 700);
  }

  // --- layout -----------------------------------------------------------------------------------------
  function relayout(force = false) {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const cockpit = ctx.cameraMode === 'cockpit';
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    if (!force && W === lay.W && H === lay.H && dpr === lay.dpr && cockpit === lay.cockpit) return;
    if (W !== lay.W || H !== lay.H || !layout) safe = readSafeArea();
    lay.W = W;
    lay.H = H;
    lay.dpr = dpr;
    lay.cockpit = cockpit;
    layout = computeHudLayout({ width: W, height: H, cockpit, touch, safe });
    hud.resize(W, H, dpr);
    map.position(layout.map);
    // annunciators (band width and count from the layout)
    warnEl.className = `sfui-warn${layout.warn.dir === 'up' ? ' up' : ''}`;
    warnEl.style.left = `${layout.warn.x}px`;
    warnEl.style.maxWidth = `${layout.warn.maxW}px`;
    warnTop = -1;
    warnDirty = true; // re-render + re-measure in the new band width
    placeWarnings();
    // mission pill / replay badge / toasts: the stack column
    const st = layout.stack;
    for (const el of [mhudEl, badgeEl]) {
      el.style.left = `${st.x}px`;
      el.style.maxWidth = `${st.maxW}px`;
    }
    mhudEl.classList.toggle('compact', layout.mode === 'top' || layout.mode === 'strip' || st.maxW < 420);
    mhudCache.key = ''; // rebuild + re-fit the mission pill (compact or not, new slot width) on its next update
    if (!layout.stackUnderWarn) warnExtra = 0;
    positionStack();
    touchUi?.layout(W, H, layout, safe);
    fpsEl.style.left = `${layout.fps.x}px`;
    fpsEl.style.top = `${layout.fps.y}px`;
    if (fhint) {
      const y = layout.mode === 'corner' ? layout.map.y + layout.map.h + 12 : 44 + safe.t;
      fhint.style.top = `${y}px`;
      fhint.style.left = `${12 + safe.l}px`;
    }
    updateVisibility();
  }
  /** Annunciators sit above the PFD (desktop) / under the PFD (corner) — clear of the approach pill. */
  function placeWarnings() {
    if (!layout) return;
    let y = layout.warn.y;
    if (approach && layout.pfd && !layout.pillReserved) {
      const pill = 30 * layout.pfd.scale;
      y += layout.warn.dir === 'up' ? -pill : pill;
    }
    if (y !== warnTop) {
      warnTop = y;
      warnEl.style.top = `${Math.round(y)}px`;
    }
  }
  /** Top of the mission pill / replay badge: the stack moves down while the band above it wraps. */
  const stackY = () => (layout ? layout.stack.y + warnExtra : 0);
  /** Places the mission pill + replay badge and the toasts under them. */
  function positionStack() {
    if (!layout) return;
    const y = `${stackY()}px`;
    if (mhudEl.style.top !== y) mhudEl.style.top = y;
    if (badgeEl.style.top !== y) badgeEl.style.top = y;
    positionTopStack();
  }
  function positionTopStack() {
    if (!layout) return;
    const pill = mhudEl.style.display !== 'none' || badgeEl.style.display !== 'none';
    const st = layout.stack;
    toastTop = stackY() + (pill ? 50 : 0);
    toasts.position(toastTop, st.x, st.maxW);
    // each extra annunciator row takes the room of one toast row (ANN_H + gap = TOAST_ROW); the
    // height cap keeps two-line toasts (narrow phone columns) off the touch controls under the stack
    const extraRows = Math.ceil(warnExtra / TOAST_ROW - 0.01);
    const space = pill ? st.toastSpaceWithPill : st.toastSpace;
    toasts.setMax(Math.max(0, (pill ? st.toastsWithPill ?? 3 : st.toasts ?? 3) - extraRows), Number.isFinite(space) ? space - warnExtra : Infinity);
  }
  /** The in-flight hint card only has room on desktop-like layouts. */
  const hintFits = () => !!layout && (layout.mode === 'full' || layout.mode === 'corner');

  function updateVisibility() {
    const inMenu = modal?.type === 'menu';
    const showHud = !inMenu && settings.showHud !== false;
    hudCanvas.style.display = showHud ? '' : 'none';
    if (!showHud) hud.clear();
    const mapOn = showHud && !replay && modal?.type !== 'crash';
    map.el.style.display = mapOn ? '' : 'none';
    fpsEl.style.display = inMenu ? 'none' : '';
    warnEl.style.display = inMenu ? 'none' : '';
    touchUi?.setVisible(!modal && !(ctx.aircraft?.state?.crashed));
    if (fhint) fhint.style.display = modal || !hintFits() ? 'none' : '';
    root.classList.toggle('modal-open', !!modal);
  }

  // --- HUD frame ---------------------------------------------------------------------------------------
  function computeMarker(target, W, H, distOverride = null) {
    const cam = ctx.camera;
    if (!target || !cam) return null;
    cam.updateMatrixWorld();
    v3.set(target.x, target.y, target.z).applyMatrix4(cam.matrixWorldInverse);
    const behind = v3.z > -1;
    const dist = distOverride ?? v3.length();
    marker.cx = W / 2;
    marker.cy = H / 2;
    marker.rx = W * 0.38;
    marker.ry = H * 0.34;
    // distance label: rebuilt only when the shown value changes (0.1 below 10 km / 10 NM)
    const metric = isMetric(settings.units);
    const digits = dist < (metric ? 10000 : 18520) ? 1 : 0;
    const key = dist > 0 ? Math.round((dist / (metric ? 1000 : NM)) * (digits ? 10 : 1)) * 4 + digits * 2 + (metric ? 1 : 0) : -1;
    if (key !== marker.labelKey) {
      marker.labelKey = key;
      marker.label = dist > 0 ? fmtDist(dist, settings.units, digits) : '';
    }
    marker.color = target.kind === 'finish' ? '#ffc94d' : target.kind === 'land' ? '#ff63e0' : '#ff7438';
    if (!behind) {
      const fy = Math.tan(((cam.fov ?? 60) * Math.PI) / 360);
      const fx = fy * (cam.aspect ?? W / H);
      const nx = v3.x / (-v3.z * fx);
      const ny = v3.y / (-v3.z * fy);
      if (Math.abs(nx) < 0.94 && Math.abs(ny) < 0.9) {
        marker.on = true;
        marker.x = (nx + 1) * 0.5 * W;
        marker.y = (1 - ny) * 0.5 * H;
        marker.r = ((target.radius ?? 30) / (-v3.z * fy)) * (H / 2);
        return marker;
      }
    }
    marker.on = false;
    let ax = v3.x;
    let ay = -v3.y;
    if (behind && Math.hypot(ax, ay) < 1e-3) ay = 1;
    marker.angle = Math.atan2(ay, ax);
    return marker;
  }

  const mhudParts = { name: null, prog: null, timer: null, dist: null };
  function updateMissionHud(info) {
    if (!info) {
      if (mhudEl.style.display !== 'none') {
        mhudEl.style.display = 'none';
        positionTopStack();
      }
      mhudCache.key = '';
      return;
    }
    // text changes at most 10× a second (the timer shows tenths): no string building in between
    const tenth = Math.floor(info.time * 10);
    if (mhudCache.key && tenth === mhudCache.tenth && info.label === mhudCache.label && info.name === mhudCache.name) return;
    const relabel = !mhudCache.key || info.label !== mhudCache.label || info.name !== mhudCache.name;
    mhudCache.tenth = tenth;
    mhudCache.label = info.label;
    mhudCache.name = info.name;
    const units = settings.units;
    const dist = info.dist != null ? fmtDist(info.dist, units, 1) : '';
    const timer = fmtTimer(info.time);
    const key = `${loc(info.name)}|${info.label}|${timer}|${dist}`;
    if (key === mhudCache.key) return;
    if (!mhudCache.key || mhudEl.style.display === 'none') {
      mhudParts.name = h('span', { class: 'name' });
      mhudParts.prog = h('span', { class: 'prog' });
      mhudParts.timer = h('span', { class: 'timer num' });
      mhudParts.dist = h('span', { class: 'dist num' });
      mhudEl.replaceChildren(
        h('span', { class: 'ic', html: MISSION_ICONS[info.icon] ?? MISSION_ICONS.bridge, style: 'color:#fff' }),
        mhudParts.name,
        h('span', { class: 'sep' }),
        mhudParts.prog,
        h('span', { class: 'sep' }),
        mhudParts.timer,
        mhudParts.dist,
      );
      mhudEl.querySelector('.ic svg')?.setAttribute('style', 'stroke:#fff;fill:none;stroke-width:2.2');
      mhudEl.style.display = '';
      positionTopStack();
    }
    const fresh = !mhudCache.key;
    mhudCache.key = key;
    if (relabel || fresh) mhudParts.name.textContent = loc(info.name);
    mhudParts.timer.textContent = timer;
    mhudParts.dist.textContent = dist;
    // the pill's content only changes width with its label / the distance digits: re-fit it then
    if (relabel || fresh || dist.length !== mhudCache.distLen) {
      mhudCache.distLen = dist.length;
      fitMissionPill(info);
    }
  }
  /**
   * Makes the mission pill fit its slot (layout.stack.maxW — narrow beside the small map on phones):
   * level 0 = full label + distance, 1 = short label ('28L', '3/5') + distance, 2 = short label only,
   * 3 = even that does not fit: the short label may ellipsize ('squeeze', last resort). Below level 3
   * the progress label never shrinks (CSS flex: none) — only the mission name gives way — so a
   * sub-pixel squeeze can no longer cut '1/5' off "Halka 1/5". Runs on relabel / slot or digit-count
   * changes only (a few forced layouts of this one element), never per frame.
   */
  function fitMissionPill(info) {
    const short = info.short || info.label;
    const prog = mhudParts.prog;
    mhudEl.classList.remove('squeeze');
    let level = 0;
    for (; level < 3; level++) {
      const text = level === 0 ? info.label : short;
      if (prog.textContent !== text) prog.textContent = text;
      mhudEl.classList.toggle('nodist', level === 2);
      if (pillFits(prog)) break;
    }
    if (level === 3) mhudEl.classList.add('squeeze');
    mhudCache.level = level;
    mhudCache.w = mhudEl.offsetWidth;
    mhudCache.h = mhudEl.offsetHeight;
  }
  let pillRange = null;
  /** No overflow of the pill and the progress label's text (fractional px) inside its box. */
  function pillFits(prog) {
    if (mhudEl.scrollWidth > mhudEl.clientWidth) return false;
    pillRange ??= document.createRange();
    pillRange.selectNodeContents(prog);
    return pillRange.getBoundingClientRect().width <= prog.getBoundingClientRect().width + 0.01;
  }

  // --- marker occluders -----------------------------------------------------------------------------
  function occAdd(x, y, w, hh) {
    if (nOcc >= occ.length || !(w > 0 && hh > 0)) return;
    const r = occ[nOcc++];
    r.x = x;
    r.y = y;
    r.w = w;
    r.h = hh;
  }
  function occRect(r, pad) {
    if (r) occAdd(r.x - pad, r.y - pad, r.w + 2 * pad, r.h + 2 * pad);
  }
  /**
   * Screen boxes (CSS px) the mission marker must not hide under: instrument panels, the approach
   * pill, the annunciators, the mission pill + toasts, the small map, the FPS counter and the touch
   * controls. Rebuilt every frame from numbers we already have (no DOM reads, no allocation).
   */
  function buildOccluders() {
    nOcc = 0;
    const L = layout;
    if (!L) return;
    occRect(L.pfd, 4);
    occRect(L.engine, 4);
    occRect(L.strip, 4);
    if (approach && L.pfd) {
      const s = L.pfd.scale;
      if (L.pillReserved && L.pill) occRect(L.pill, 3);
      else {
        const y = L.mode === 'full' ? L.pfd.y - (PILL_GAP + PILL_H) * s : L.pfd.y + L.pfd.h + PILL_GAP * s;
        occAdd(L.pfd.x + ((PFD_W - PILL_W) / 2) * s - 3, y - 3, PILL_W * s + 6, PILL_H * s + 6);
      }
    }
    if (map.mode === 'small' && map.el.style.display !== 'none') occRect(L.map, 4);
    if (fpsEl.style.display !== 'none') occRect(L.fps, 2);
    if (shown.length && L.warn) {
      // the band as measured when it was rendered (it may wrap into several rows)
      const w = warnBox.w || shown.length * (ANN_W + ANN_GAP);
      const bh = warnBox.h || ANN_H;
      occAdd(L.warn.x - w / 2 - 2, (L.warn.dir === 'up' ? warnTop - bh : warnTop) - 3, w + 4, bh + 6);
    }
    const st = L.stack;
    if (st && mhudEl.style.display !== 'none') occAdd(st.x - mhudCache.w / 2 - 4, stackY() - 3, mhudCache.w + 8, mhudCache.h + 6);
    const nt = toasts.count;
    if (st && nt) occAdd(st.x - st.maxW / 2, toastTop - 3, st.maxW, nt * TOAST_ROW + 6);
    if (L.buttons) {
      occRect(L.buttons.pause, 4);
      occRect(L.buttons.map, 4);
    }
    const c = touchUi ? L.controls : null;
    if (c) {
      occRect(c.stick, 4);
      occRect(c.label, 2);
      occRect(c.throttle, 4);
      occRect(c.brake, 4);
      for (let i = 0; i < c.buttons.length; i++) occRect(c.buttons[i], 4);
    }
  }

  function updateWarnings(dt, s, cfg) {
    if (!s || modal?.type === 'menu') {
      if (shown.length) renderWarnings(NO_WARNINGS, 0);
      warnActive = NO_WARNINGS;
      return;
    }
    impactAcc += dt;
    if (impactAcc >= 0.1) {
      impactAcc = 0;
      const v = s.velocity;
      const hit = v && !s.onGround ? predictImpact(ctx.world, s.position.x, s.position.y, s.position.z, v.x, v.y, v.z, cfg?.gearHeight ?? 1.5, 8) : null;
      impactTime = hit ? hit.time : Infinity;
    }
    const vref = cfg?.vSpeeds?.vref ?? 0;
    const landingConfig = (s.gearPosition ?? (s.gearDown ? 1 : 0)) > 0.9 && ((s.flaps ?? 0) > 0.05 || (s.ias ?? 0) / KT < vref * 1.3 || !!approach);
    warningInputs(s, cfg, null, warnIn);
    warnIn.impactTime = impactTime;
    warnIn.impactSuppressed = landingConfig;
    const ids = s.crashed ? NO_WARNINGS : evaluateWarnings(warnIn, warnIds);
    warnActive = latch.update(ids, dt > 0 ? dt : 0);
    // every active warning is drawn (priority order); the band wraps when they do not fit one row
    const n = warnActive.length;
    let same = n === shown.length && !warnDirty;
    for (let i = 0; same && i < n; i++) same = shown[i] === warnActive[i];
    if (!same) renderWarnings(warnActive, n);
  }
  /** Rebuilds the annunciator band (only when the shown set or the layout changes) and measures it. */
  function renderWarnings(ids, n) {
    shown.length = 0;
    for (let i = 0; i < n; i++) shown.push(ids[i]);
    warnDirty = false;
    warnEl.replaceChildren(...shown.map((id) => h('div', { class: `sfui-ann ${WARNINGS[id].level}` }, WARNINGS[id].text)));
    measureWarnBand();
  }
  /**
   * Measures the rendered band (one forced layout per change of the warning set). When it needs more
   * rows than the layout reserved (wide labels, four or more warnings), the mission pill and the
   * toasts under it move down by the extra rows instead of being covered.
   */
  function measureWarnBand() {
    const first = warnEl.firstElementChild;
    if (!first || warnEl.style.display === 'none') {
      warnBox.w = 0;
      warnBox.h = 0;
      warnBox.rows = 0;
      setWarnExtra(0);
      return;
    }
    warnBox.w = warnEl.offsetWidth;
    warnBox.h = warnEl.offsetHeight;
    const rowH = first.offsetHeight + ANN_GAP;
    warnBox.rows = Math.max(1, Math.round((warnBox.h + ANN_GAP) / rowH));
    const extra = layout?.stackUnderWarn ? Math.max(0, warnBox.rows - (layout.warn.rows ?? 1)) : 0;
    setWarnExtra(extra * rowH);
  }
  function setWarnExtra(px) {
    if (px === warnExtra) return;
    warnExtra = px;
    positionStack();
  }

  // --- events -------------------------------------------------------------------------------------------
  bus.on('sim:ready', () => {
    relayout(true);
    if (ctx.paused) openMenu();
    else updateVisibility();
  });
  bus.on('sim:pause', () => {
    ctx.paused = true;
  });
  bus.on('viewport:resize', () => relayout());
  window.addEventListener('resize', () => relayout());
  bus.on('camera:mode', () => relayout());
  bus.on('replay:state', (e) => {
    replay = !!e?.active;
    badgeEl.textContent = t('hud.replay');
    badgeEl.style.display = replay ? '' : 'none';
    updateVisibility();
    positionTopStack();
  });
  bus.on('settings:changed', ({ key }) => {
    if (key === 'lang') {
      root.lang = lang();
      document.documentElement.lang = lang();
      rebuildModal();
      map.refreshText();
      touchUi?.refreshText();
      refreshHint();
      mhudCache.key = '';
      if (replay) badgeEl.textContent = t('hud.replay');
    } else if (key === 'units') {
      if (modal?.type === 'menu') menu.render();
      refreshHint();
      mhudCache.key = '';
    } else if (key === 'showHud') {
      updateVisibility();
    }
  });
  bus.on('aircraft:changed', () => {
    hudData.reset();
    latch.reset();
    approach = null;
    approachAcc = 1;
    impactTime = Infinity;
    spawnGuard = 0.8;
    crashTimer = -1;
    crashInfo = null;
    map.resetTrail();
    mission.onAircraftChanged();
    touchUi?.reset();
    if (modal?.type === 'crash') closeModal();
    // a re-fly with another aircraft / spawn: the hint's Vr, gear line and ground/air variant follow
    refreshHint();
    updateVisibility();
  });
  // a mission owns the top of the screen (pill, toasts) and gives its own guidance
  bus.on('mission:start', () => dismissHint());
  bus.on('sim:reset', () => {
    if (mission.active || mission.lastFailed) mission.requestRestart();
  });
  bus.on('aircraft:crash', (e) => {
    mission.onCrash();
    const cs = e?.state ?? ctx.aircraft?.state;
    // the flight model zeroes the velocity on impact: use the last pre-crash frame when we have one
    const pre = last.time > 0 && Math.abs((cs?.time ?? 0) - last.time) < 2;
    crashInfo = {
      reason: e?.reason ?? cs?.crashReason,
      state: { impactSpeed: pre ? last.speed : cs?.groundSpeed ?? 0, impactVs: pre ? last.vs : cs?.verticalSpeed ?? 0 },
      flightTime: pre ? last.time : cs?.time ?? 0,
    };
    crashTimer = 1.4;
    toasts.clear();
    updateVisibility();
  });
  bus.on('aircraft:gear', (e) => {
    if (spawnGuard > 0 || !ctx.aircraft?.config?.retractableGear) return;
    toasts.show(t(e?.down ? 'toast.gearDown' : 'toast.gearUp'), { key: 'gear', duration: 2 });
  });
  bus.on('aircraft:flaps', (e) => {
    if (spawnGuard > 0) return;
    const cfg = ctx.aircraft?.config;
    const det = e?.detent ?? 0;
    const angle = e?.angle ?? cfg?.flapDetents?.[det] ?? 0;
    const label = cfg?.flapLabels?.[det];
    toasts.show(angle > 0 ? t('toast.flaps', { v: label && label !== 'UP' ? label : `${Math.round(angle)}°` }) : t('toast.flapsUp'), { key: 'flaps', duration: 1.8 });
  });
  bus.on('aircraft:stall', (e) => {
    if (e?.stall && !ctx.aircraft?.state?.onGround) toasts.show(t('toast.stall'), { kind: 'bad', key: 'stall', duration: 3 });
  });
  bus.on('aircraft:touchdown', (e) => {
    mission.onTouchdown(e);
    if (spawnGuard > 0) return;
    const vs = e?.verticalSpeed ?? 0;
    const fpm = Math.max(0, -vs / FPM);
    const grade = touchdownGrade(fpm);
    const v = isMetric(settings.units) ? `${Math.abs(toVs(vs, 'metric')).toFixed(1)} m/s` : `${Math.round(fpm / 10) * 10} fpm`;
    const kind = grade === 'butter' || grade === 'smooth' ? 'good' : grade === 'firm' ? '' : 'warn';
    toasts.show(t('toast.touchdown', { v, grade: t(`grade.${grade}`) }), { kind, key: 'touchdown', duration: 3.2 });
  });

  // --- keyboard -------------------------------------------------------------------------------------------
  /** Keeps Tab / Shift+Tab focus inside the open dialog. */
  function trapFocus(e) {
    const box = modal?.type === 'menu' ? menu.el : modal?.el;
    if (!box) return;
    const items = [...box.querySelectorAll('button, [href], input, select, [tabindex]:not([tabindex="-1"])')].filter((n) => !n.disabled && n.tabIndex >= 0 && n.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const lastEl = items[items.length - 1];
    const inside = box.contains(document.activeElement);
    if (e.shiftKey && (document.activeElement === first || !inside)) {
      e.preventDefault();
      lastEl.focus();
    } else if (!e.shiftKey && (document.activeElement === lastEl || !inside)) {
      e.preventDefault();
      first.focus();
    }
  }

  function onKeyDown(e) {
    if (e.key === 'Tab' && modal) {
      trapFocus(e);
      return;
    }
    if (e.defaultPrevented && e.code !== 'Escape') return;
    const target = e.target;
    const isRange = target instanceof HTMLInputElement && target.type === 'range';
    if (isTypingTarget(target) && !isRange) return;
    if (isRange && !['Escape', 'Enter', 'NumpadEnter'].includes(e.code)) return;
    if (e.repeat && !['Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract'].includes(e.code)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (modal) {
      if (modal.onKey?.(e)) return;
      if (modal.type === 'menu' && (e.code === 'Enter' || e.code === 'NumpadEnter') && !(target instanceof HTMLButtonElement)) {
        e.preventDefault();
        ui.fly({ ...menu.pending });
      } else if (e.code === 'KeyI' && (modal.type === 'menu' || modal.type === 'pause')) ui.showHelp();
      return;
    }
    if (crashTimer > 0 || ctx.aircraft?.state?.crashed) {
      if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        ui.retryAfterCrash();
        return;
      }
    }
    switch (e.code) {
      case 'Escape':
      case 'KeyP':
        e.preventDefault();
        ui.pause();
        break;
      case 'KeyH':
        settings.set('showHud', !settings.showHud);
        if (!settings.showHud) toasts.show(t('toast.hudOff'), { key: 'hud', duration: 2.2 });
        else toasts.clear();
        break;
      case 'KeyM':
        if (e.shiftKey) {
          map.setMode(map.mode === 'hidden' ? 'small' : 'hidden');
          if (map.mode === 'hidden') toasts.show(t('toast.mapOff'), { key: 'map', duration: 2 });
        } else ui.toggleMap();
        break;
      case 'KeyI':
        ui.showHelp();
        break;
      case 'KeyN': {
        const cur = settings.timeOfDay ?? 12;
        const next = TIME_PRESETS.find((p) => p > cur + 0.05) ?? TIME_PRESETS[0];
        settings.set('timeOfDay', next);
        toasts.show(t('toast.time', { v: `${fmtClock(next)} · ${t(todKey(next))}` }), { key: 'time', duration: 2.4 });
        break;
      }
      case 'Equal':
      case 'NumpadAdd':
        if (map.mode !== 'hidden') map.zoom(-1);
        break;
      case 'Minus':
      case 'NumpadSubtract':
        if (map.mode !== 'hidden') map.zoom(1);
        break;
      default:
        break;
    }
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('blur', () => {
    // a backgrounded tab mid-flight: offer the pause screen when the player returns
    if (!modal && !ctx.manual && ctx.ready && !ctx.paused && !ctx.aircraft?.state?.crashed && !touch) ui.pause();
  });

  // --- public handle ----------------------------------------------------------------------------------------
  const api = {
    toast: (text, opts) => toasts.show(text, opts),
    showStart: (opts) => openMenu(opts),
    fly: (opts) => ui.fly(opts),
    pause: () => ui.pause(),
    resume: () => ui.resume(),
    openMap: () => map.setMode('large'),
    closeMap: () => map.setMode('small'),
    toggleMap: () => ui.toggleMap(),
    startMission: (id, opts) => ui.startMission(id, opts),
    abortMission: () => ui.abortMission(),
    showHelp: () => ui.showHelp(),
    closeHelp: () => ui.closeHelp(),
    showPause: (opts) => ui.showPause(opts),
    showCrash: (info) => {
      crashInfo = info;
      crashTimer = 0.001;
    },
    showResults: (res) => ui.showResults(res),
    missions: MISSIONS,
    mission,
    map,
    menu,
    get modal() {
      return modal?.type ?? null;
    },
    get approach() {
      return approach;
    },
    /** Active warning ids, priority order (all of them are drawn; the band wraps when needed). */
    get warnings() {
      return [...warnActive];
    },
    /** The drawn annunciator band: { w, h, rows } (CSS px) and how far it pushes the stack down. */
    get warnBand() {
      return { ...warnBox, shown: shown.length, extra: warnExtra };
    },
    /** Mission pill fit level: 0 full label, 1 short label, 2 short label without the distance, 3 short label cut (last resort). */
    get missionPillLevel() {
      return mhudCache.level;
    },
    get layout() {
      return layout;
    },
    /** Toast texts on screen, oldest first. */
    get toasts() {
      return toasts.texts;
    },
    /** Mission marker drawn last frame: { kind: none|brackets|pointer, x, y, lx, ly } (CSS px). */
    get marker() {
      return { ...hud.lastMarker };
    },
    /** Fraction of the viewport covered by HUD panels + small map. */
    coverage() {
      if (!layout) return 0;
      const W = window.innerWidth;
      const H = window.innerHeight;
      let c = hudCoverage(layout, W, H);
      if (map.mode === 'small' && layout.map) c += (layout.map.w * layout.map.h) / (W * H);
      return c;
    },
    state: () => ({ modal: modal?.type ?? null, mission: mission.phase, approach: approach?.key ?? null, warnings: api.warnings, map: map.mode, touch, layout: layout?.mode }),
  };
  ctx.ui = api;

  relayout(true);
  updateVisibility();
  // init cost: waiting for the (normally already loaded) data modules vs building the UI
  api.initMs = { imports: Math.round(tImports - tInit), build: Math.round(performance.now() - tImports) };
  ctx.bus.emit('loading:progress', { label: 'UI', fraction: 1 });

  return {
    update(dt) {
      const now = performance.now();
      const rdt = ctx.manual ? 1 / 60 : Math.min(0.1, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;
      relayout();
      const a = ctx.aircraft;
      const s = a?.state;
      const cfg = a?.config;
      if (spawnGuard > 0) spawnGuard -= rdt;
      if (s && !s.crashed) {
        last.speed = s.groundSpeed ?? 0;
        last.vs = s.verticalSpeed ?? 0;
        last.time = s.time ?? 0;
      }
      // data + approach selection (10 Hz) + warnings
      const d = hudData.update(s, cfg, settings.units, dt);
      approachAcc += dt > 0 ? dt : rdt;
      if (s && approachAcc >= 0.1) {
        approachAcc = 0;
        approachAc.x = s.position.x;
        approachAc.y = s.position.y;
        approachAc.z = s.position.z;
        approachAc.trackDeg = d.track;
        approachAc.onGround = !!s.onGround;
        approachAc.groundSpeed = d.gs;
        approachOpts.missionRunway = mission.active ? mission.course?.landing?.key ?? null : null;
        approach = selectApproach(ui.runways(), approachAc, approach, approachOpts);
      } else if (approach && s) {
        // keep the deviation live between selections (in place, no allocation)
        refreshApproach(approach, s.position.x, s.position.y, s.position.z);
      }
      d.approach = approach;
      placeWarnings();
      updateWarnings(dt, s, cfg);
      // missions
      mission.update(dt);
      // the REPLAY badge takes the mission pill's place at the top of the stack while it plays
      const info = modal?.type === 'menu' || replay ? null : mission.hud();
      updateMissionHud(info);
      // HUD canvas
      const hudOn = hudCanvas.style.display !== 'none';
      if (hudOn && layout) {
        const showInstr = !replay && modal?.type !== 'crash' && !!s;
        const m = info?.target && !replay ? computeMarker(info.target, window.innerWidth, window.innerHeight, info.dist) : null;
        if (m) buildOccluders();
        hud.draw(showInstr ? d : null, layout, m, occ, m ? nOcc : 0);
      }
      // map
      map.update(dt, hudOn && map.el.style.display !== 'none');
      // toasts / hint / touch
      toasts.update(rdt);
      if (fhint && !modal) {
        fhintLife -= rdt;
        if (s && !s.onGround && (s.altitudeAGL ?? 0) > 150) fhintLife = Math.min(fhintLife, 6);
        if (fhintLife <= 0) dismissHint();
      }
      touchUi?.update();
      // crash screen after a short delay (let the camera show what happened)
      if (crashTimer > 0) {
        crashTimer -= rdt;
        if (crashTimer <= 0) {
          crashTimer = -1;
          const info2 = crashInfo ?? { reason: s?.crashReason, state: {}, flightTime: s?.time ?? 0 };
          openModal('crash', () => crashScreen(ui, info2));
        }
      }
      // FPS (2 Hz)
      fpsAcc += rdt;
      if (fpsAcc >= 0.5) {
        fpsAcc = 0;
        const fps = ctx.fps || 0;
        fpsEl.textContent = `${Math.round(fps)} FPS`;
        fpsEl.classList.toggle('low', fps > 0 && fps < 30);
      }
    },
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      mission.dispose();
      root.remove();
    },
  };
}
