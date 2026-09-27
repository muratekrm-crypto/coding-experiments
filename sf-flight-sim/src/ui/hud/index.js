// HUD manager: glass PFD + engine/systems panel (Canvas 2D), warnings, mission guidance (status bar,
// screen-space target marker), FPS counter, first-flight key hint. Owns the HUD layout for desktop,
// cockpit (compact), phone portrait/landscape and touch.
import { h, setText, setClass, fitCanvas, clamp, angleDiff } from '../dom.js';
import { t, getLang } from '../i18n.js';
import { icon } from '../art.js';
import { kbd } from '../controls.js';
import { headingFromDir } from '../../core/geo.js';
import { toSpeed, toAlt, fmtVs, fmtHeading, fmtDist, fmtTime, unitLabels, MS_TO_KT, M_TO_FT, MS_TO_FPM, toDist } from '../units.js';
import { drawPFD, drawDataStrip, PFD_W, PFD_H, STRIP_H } from './pfd.js';
import { drawEnginePanel, drawEngineStrip, ENG_W, ENG_H } from './engine.js';
import { evaluateWarnings, timeToImpact } from './warnings.js';
import { selectApproach } from './ils.js';

const MAP_BASE = 212;

/** Width of the cockpit data strip (CSS px). */
export const STRIP_W = 470;

/**
 * Pure layout computation.
 *   desktop external views : PFD bottom-centre (≈ 87 % scale at 1280×720), systems panel bottom-left,
 *                            map bottom-right — together ≤ ~18 % of the screen
 *   desktop cockpit ≥1100px: small PFD in the lower-left corner (over the side window) + minimal
 *                            engine strip above it, map top-right: the 3D instrument panel stays clear
 *   cockpit, narrow / touch: no PFD — a compact data strip at the top (IAS/ALT/VS/HDG/THR/ILS)
 *   phones / small windows : portrait = PFD on top; landscape = PFD bottom-centre + top strips
 * @returns {{k:number, pfd:{x,y}|null, strip:{x,y,w,h}|null, eng:object|null, map:{x,y,size}|null,
 *   toast:{bottom?:number, top?:number}, warnTop:number, mhud:{top,compact}, fps:object, buttons:object,
 *   hint:boolean, area:number}}
 */
export function computeLayout(w, h, { cockpit = false, touch = false } = {}) {
  const portrait = h > w;
  const small = Math.min(w, h) < 560;
  const R = Math.round;
  const L = {
    k: 1,
    pfd: null,
    strip: null,
    eng: null,
    map: null,
    toast: {},
    warnTop: R(h * 0.19),
    mhud: { top: 12, compact: false },
    fps: { top: 10, right: 12 },
    buttons: { top: 10, right: 12 },
    hint: !touch,
  };
  const topStrip = (y, maxW) => {
    const sw = Math.max(300, Math.min(STRIP_W, maxW));
    L.strip = { x: R((w - sw) / 2), y, w: sw, h: STRIP_H };
    L.hint = false;
    return y + STRIP_H;
  };
  if (small && portrait) {
    const k = Math.min(1, (w - 12) / PFD_W);
    L.k = k;
    L.pfd = { x: R((w - PFD_W * k) / 2), y: 8 };
    const stripY = R(8 + PFD_H * k + 6);
    L.eng = { strip: true, x: L.pfd.x, y: stripY, w: R(PFD_W * k), h: 34, k: 1 };
    const rowY = stripY + 34 + 8;
    L.buttons = { top: rowY, right: 10 };
    L.fps = { top: rowY + 12, left: 12 };
    L.mhud = { top: rowY + (touch ? 52 : 0), compact: true };
    L.warnTop = L.mhud.top + 60;
    L.toast = { top: R(Math.max(h * 0.47, L.warnTop + 70)) };
    L.hint = false;
  } else if (small) {
    L.buttons = { top: 8, right: 12 };
    L.hint = false;
    if (cockpit) {
      const bottom = topStrip(8, w - (touch ? 330 : 190));
      L.mhud = { top: bottom + 8, compact: true };
      L.warnTop = L.mhud.top + 56;
      L.fps = { top: 12, left: 12 };
      if (!touch) {
        const size = R(Math.min(h * 0.3, 150));
        L.map = { x: w - size - 12, y: 12, size };
      }
      L.toast = { top: L.warnTop + 110 };
    } else {
      // phones keep a larger PFD (touch, arm's length); small desktop windows stay ≤ ~18 % coverage
      const k = clamp(((h - 20) / PFD_H) * 0.6, 0.62, touch ? 0.8 : 0.74);
      L.k = k;
      L.pfd = { x: R((w - PFD_W * k) / 2), y: R(h - PFD_H * k - 6) };
      L.eng = { strip: true, x: 10, y: 8, w: Math.max(200, Math.min(330, R((w - 290) / 2 - 14))), h: 32, k: 1 };
      L.mhud = { top: 8, compact: true };
      L.fps = { top: 46, left: 12 };
      L.warnTop = 52;
      L.toast = { bottom: R(PFD_H * k + 16) };
      if (!touch) {
        // small desktop window: map in the bottom-right corner when it fits beside the PFD
        const room = w - (L.pfd.x + PFD_W * k) - 24;
        const size = R(Math.min(150, room, h * 0.27));
        if (size >= 110) L.map = { x: w - size - 12, y: h - size - 10, size };
      }
    }
  } else if (cockpit) {
    const base = clamp(Math.min(w / 1400, h / 790), 0.72, 1.25);
    const size = R(MAP_BASE * base * 0.8);
    L.map = { x: w - size - 14, y: 14, size };
    L.fps = { top: 14 + size + 8, right: 14 };
    if (w >= 1100 && !touch) {
      const k = base * 0.74;
      L.k = k;
      L.pfd = { x: 14, y: R(h - PFD_H * k - 14) };
      L.eng = { strip: true, x: 14, y: L.pfd.y - 32 - 6, w: R(PFD_W * k), h: 32, k: 1 };
      L.toast = { top: L.warnTop + 120 };
    } else {
      const bottom = topStrip(12, w - 2 * size - 70);
      L.mhud = { top: bottom + 8, compact: false };
      L.warnTop = Math.max(L.warnTop, L.mhud.top + 62);
      L.toast = { top: L.warnTop + 120 };
      if (touch) L.map = null; // the touch buttons live in the top-right corner
    }
  } else {
    // external views (chase, orbit, tower, fly-by)
    let base = clamp(Math.min(w / 1400, h / 790), 0.72, 1.25);
    // make sure PFD + engine panel + map fit side by side
    base = Math.min(base, (w - 64) / (PFD_W + ENG_W + MAP_BASE + 16));
    const k = base;
    L.k = k;
    L.pfd = { x: R((w - PFD_W * k) / 2), y: R(h - PFD_H * k - 14) };
    const ke = base * 0.94;
    const size = R(MAP_BASE * base * 0.95);
    if (touch) {
      L.eng = { strip: false, k: ke * 0.85, x: 14, y: 14 };
      L.map = { x: w - size - 14, y: 70, size };
      L.fps = { top: 14 + R(ENG_H * ke * 0.85) + 8, left: 16 };
    } else {
      L.eng = { strip: false, k: ke, x: 16, y: R(h - ENG_H * ke - 14) };
      L.map = { x: w - size - 16, y: h - size - 14, size };
    }
    L.toast = { bottom: R(PFD_H * k + 30) };
  }
  // screen coverage of the persistent HUD panels
  let area = L.pfd ? PFD_W * L.k * PFD_H * L.k : 0;
  if (L.strip) area += L.strip.w * L.strip.h;
  if (L.eng) area += L.eng.strip ? L.eng.w * L.eng.h : ENG_W * L.eng.k * ENG_H * L.eng.k;
  if (L.map) area += L.map.size * L.map.size;
  L.area = area / (w * h);
  return L;
}

/**
 * @param {object} ctx
 * @param {{ root:HTMLElement, info:()=>object, runways:()=>object[], missions:()=>object, touch:()=>boolean,
 *   onLayout:(L:object)=>void }} deps
 */
export function createHud(ctx, deps) {
  const el = h('div', { class: 'sf-hud', 'aria-hidden': 'true' });
  const pfdWrap = h('div', { class: 'sf-glass' });
  const pfdCanvas = h('canvas');
  pfdWrap.appendChild(pfdCanvas);
  const engWrap = h('div', { class: 'sf-glass' });
  const engCanvas = h('canvas');
  engWrap.appendChild(engCanvas);
  const stripWrap = h('div', { class: 'sf-glass sf-hidden', style: { borderRadius: '12px' } });
  const stripCanvas = h('canvas');
  stripWrap.appendChild(stripCanvas);
  const warnBox = h('div', { class: 'sf-warnings', role: 'alert', 'aria-live': 'assertive' });
  const fpsEl = h('div', { class: 'sf-fps' });
  const hintEl = h('div', { class: 'sf-keyhint' });
  // mission status bar + target marker
  const mName = h('span');
  const mArrow = icon('chevron', 'sf-mhud-arrow');
  mArrow.style.transform = 'rotate(-90deg)';
  const cell = (k) => {
    const v = h('div', { class: 'sf-mhud-v' });
    const kk = h('div', { class: 'sf-mhud-k' }, k);
    return { el: h('div', { class: 'sf-mhud-cell' }, kk, v), v, k: kk };
  };
  const cRing = cell('');
  const cTime = cell('');
  const cDist = cell('');
  const mhud = h('div', { class: 'sf-mhud sf-hidden' }, h('div', { class: 'sf-mhud-name' }, icon('target'), mName), cRing.el, cTime.el, cDist.el, h('div', { class: 'sf-mhud-cell' }, mArrow));
  const tLabel = h('div', { class: 'sf-target-label' });
  const target = h('div', { class: 'sf-target sf-hidden' });
  target.innerHTML = `<svg viewBox="-26 -26 52 52">
    <g class="bracket" fill="none" stroke="#ff6a3d" stroke-width="3" stroke-linecap="round">
      <path d="M-22-11v-11h11M11-22h11v11M22 11v11h-11M-11 22h-11v-11"/>
      <circle r="3" fill="#ff6a3d" stroke="none"/>
    </g>
    <g class="edge"><path d="M-9-13L13 0-9 13-3 0z" fill="#ff6a3d" stroke="#1a0904" stroke-width="1.5" stroke-linejoin="round"/></g>
  </svg>`;
  target.appendChild(tLabel);
  const targetSvg = target.firstElementChild;
  el.append(target, pfdWrap, engWrap, stripWrap, warnBox, mhud, fpsEl, hintEl);
  deps.root.appendChild(el);

  let layout = null;
  let visible = true;
  let hintTimer = 0;
  let hintShown = false;
  const tmp = { x: 0, y: 0, z: 0 };
  const V = new ctx.THREE.Vector3();
  const warnings = [];
  let warnKey = '';
  let warnT = 0;
  let ilsT = 0;
  let tti = Infinity;
  let approach = null;
  const approachOut = {};
  let prevIas = null;
  let trend = 0;
  const probeScratch = { height: 0, type: 'ground', friction: 0.8 };
  const pfdData = { units: 'imperial', bugs: [], info: [], modes: [] };
  const bugR = { v: 0, label: 'R' };
  const bugRef = { v: 0, label: 'REF' };
  const infoTrk = ['TRK', ''];
  const infoTas = ['TAS', ''];
  const infoWind = ['WIND', ''];
  const MODE_ASSIST = { text: 'ASSIST', color: '#3ee08b' };
  const engData = {};
  let fpsT = 0;
  let engT = 0;

  function relayout() {
    const w = window.innerWidth;
    const hh = window.innerHeight;
    const L = computeLayout(w, hh, { cockpit: ctx.cameraMode === 'cockpit', touch: deps.touch() });
    layout = L;
    engT = 0;
    if (L.pfd) {
      pfdWrap.classList.remove('sf-hidden');
      const pw = Math.round(PFD_W * L.k);
      const ph = Math.round(PFD_H * L.k);
      Object.assign(pfdWrap.style, { left: `${L.pfd.x}px`, top: `${L.pfd.y}px`, width: `${pw}px`, height: `${ph}px` });
      fitCanvas(pfdCanvas, pw, ph);
    } else pfdWrap.classList.add('sf-hidden');
    if (L.strip) {
      stripWrap.classList.remove('sf-hidden');
      Object.assign(stripWrap.style, { left: `${L.strip.x}px`, top: `${L.strip.y}px`, width: `${L.strip.w}px`, height: `${L.strip.h}px` });
      fitCanvas(stripCanvas, L.strip.w, L.strip.h);
    } else stripWrap.classList.add('sf-hidden');
    if (L.eng) {
      engWrap.classList.remove('sf-hidden');
      const ew = L.eng.strip ? L.eng.w : Math.round(ENG_W * L.eng.k);
      const eh = L.eng.strip ? L.eng.h : Math.round(ENG_H * L.eng.k);
      Object.assign(engWrap.style, { left: `${L.eng.x}px`, top: `${L.eng.y}px`, width: `${ew}px`, height: `${eh}px`, borderRadius: L.eng.strip ? '10px' : '14px' });
      fitCanvas(engCanvas, ew, eh);
    } else engWrap.classList.add('sf-hidden');
    mhud.style.top = `${L.mhud.top}px`;
    mhud.classList.toggle('compact', !!L.mhud.compact);
    warnBox.style.top = `${L.warnTop}px`;
    Object.assign(fpsEl.style, { top: `${L.fps.top}px`, left: L.fps.left != null ? `${L.fps.left}px` : 'auto', right: L.fps.right != null ? `${L.fps.right}px` : 'auto' });
    renderHint();
    deps.onLayout?.(L);
  }

  function renderHint() {
    hintEl.textContent = '';
    const item = (key, txt) => h('span', null, kbd(key), txt);
    hintEl.append(item('I', t('hud.hint')), item('M', t('hud.hintMap')), item('Esc', t('hud.hintMenu')));
    hintEl.classList.toggle('sf-hidden', !layout?.hint);
  }

  // ---- data --------------------------------------------------------------------------------
  function makePfdData(s, info, dt) {
    const units = ctx.settings.units;
    const lang = getLang();
    const lbl = unitLabels(units, lang);
    const d = pfdData;
    d.units = units;
    d.speedUnit = lbl.speed;
    d.altUnit = lbl.alt;
    d.vsUnit = lbl.vs;
    const iasMs = s.ias ?? s.airspeed ?? 0;
    d.ias = toSpeed(iasMs, units);
    // speed trend (m/s², low-passed); resets on teleports / respawns
    if (dt > 0 && prevIas != null && Math.abs(iasMs - prevIas) < 25) {
      const acc = (iasMs - prevIas) / dt;
      trend += (acc - trend) * Math.min(1, dt / 0.8);
    } else if (dt > 0) trend = 0;
    if (dt > 0) prevIas = iasMs;
    d.iasTrend = toSpeed(trend * 10, units);
    d.pitch = s.pitch ?? 0;
    d.roll = s.roll ?? 0;
    d.heading = s.heading ?? 0;
    d.headingText = fmtHeading(d.heading);
    d.slip = s.sideslip ?? 0;
    const v = s.velocity;
    const hs = v ? Math.hypot(v.x, v.z) : 0;
    if (v && hs > 3) {
      d.track = headingFromDir(v.x, v.z);
      d.drift = angleDiff(d.track, d.heading);
    } else {
      d.track = null;
      d.drift = 0;
    }
    d.fpa = v && Math.hypot(hs, v.y) > 12 && !s.onGround ? (Math.atan2(v.y, hs) * 180) / Math.PI : null;
    const altM = s.altitudeMSL ?? s.position?.y ?? 0;
    const aglM = s.altitudeAGL ?? altM;
    d.alt = toAlt(altM, units);
    d.groundAlt = toAlt(altM - aglM, units);
    d.ra = aglM * M_TO_FT < 2500 ? Math.max(0, Math.round(toAlt(aglM, units))) : null;
    d.raLow = false;
    d.vsFpm = (s.verticalSpeed ?? 0) * MS_TO_FPM;
    d.vsText = fmtVs(s.verticalSpeed ?? 0, units);
    const vs = info.vSpeeds;
    const flapsOut = (s.flaps ?? 0) > 0.05;
    const stall = flapsOut ? vs.stall : (vs.stallClean ?? vs.stall);
    d.vStall = stall ? toSpeed(stall / MS_TO_KT, units) : 0;
    d.vne = vs.vne ? toSpeed(vs.vne / MS_TO_KT, units) : 0;
    d.bugs.length = 0;
    if (vs.vr) {
      bugR.v = toSpeed(vs.vr / MS_TO_KT, units);
      d.bugs.push(bugR);
    }
    if (vs.vref) {
      bugRef.v = toSpeed(vs.vref / MS_TO_KT, units);
      d.bugs.push(bugRef);
    }
    d.speedWarn = !!s.stallWarning || (vs.vne > 0 && iasMs * MS_TO_KT > vs.vne);
    d.vsWarn = warnings.some((w) => w.id === 'sinkRate' || w.id === 'pullUp');
    d.gs = String(Math.round(toSpeed(s.groundSpeed ?? hs, units)));
    d.mach = info.engine === 'jet' && (s.mach ?? 0) > 0.3 ? s.mach.toFixed(2) : null;
    d.ils = approach ? approachInfo(approach, units, lbl) : null;
    // top strip when no approach: track, TAS, wind (reused pairs: no per-frame arrays)
    d.info.length = 0;
    if (d.track != null) {
      infoTrk[1] = fmtHeading(d.track);
      d.info.push(infoTrk);
    }
    infoTas[1] = String(Math.round(toSpeed(s.airspeed ?? iasMs, units)));
    d.info.push(infoTas);
    const wv = s.wind;
    let wFrom = ctx.settings.wind?.fromDeg;
    let wKt = ctx.settings.wind?.speedKt;
    if (wv && Number.isFinite(wv.x)) {
      const ws = Math.hypot(wv.x, wv.z);
      wKt = ws * MS_TO_KT;
      wFrom = ws > 0.2 ? headingFromDir(-wv.x, -wv.z) : 0;
    }
    if (wKt != null) {
      infoWind[1] = `${fmtHeading(wFrom ?? 0)}°/${Math.round(units === 'metric' ? wKt * 1.852 : wKt)}`;
      d.info.push(infoWind);
    }
    d.modes.length = 0;
    if (ctx.settings.flightAssist) d.modes.push(MODE_ASSIST);
    const tgt = deps.missions()?.target?.(tmp);
    d.targetBearing = tgt ? headingFromDir(tgt.x - s.position.x, tgt.z - s.position.z) : null;
    return d;
  }

  function approachInfo(a, units, lbl) {
    const o = (approachInfo.o ??= {});
    o.locValid = a.locValid;
    o.gsValid = a.gsValid;
    o.locDots = a.locDots;
    o.gsDots = a.gsDots;
    o.hasIls = a.hasIls;
    o.ident = a.hasIls ? `${a.ident}` : a.ident;
    o.freq = a.freq;
    o.papi = a.papi;
    o.dme = fmtDist(a.distM, units);
    o.dmeUnit = lbl.dist;
    return o;
  }

  function makeEngineData(s, info) {
    const e = engData;
    e.short = info.short;
    e.engine = info.engine;
    e.engineCount = info.engineCount;
    e.engineLabel = info.engine === 'jet' ? `${info.engineCount}× JET` : 'PISTON';
    e.maxRpm = info.maxRpm;
    const r = s.engineRpm ?? s.throttle ?? 0;
    e.rpm = r * info.maxRpm;
    e.n1 = r * 100;
    e.afterburner = s.afterburner ?? 0;
    e.hasAB = !!info.afterburner || info.id === 'fa18';
    e.throttle = s.throttle ?? 0;
    e.flapDetents = info.flapDetents?.length ? info.flapDetents : [0, 1];
    e.flapsFrac = clamp(s.flaps ?? 0, 0, 1);
    const maxFlap = e.flapDetents[e.flapDetents.length - 1] || 30;
    e.flapsAngle = s.flapsAngle ?? e.flapsFrac * maxFlap;
    e.gearPos = s.gearPosition ?? (s.gearDown ? 1 : 0);
    e.retractable = !!info.retractableGear;
    e.brake = s.brake ?? 0;
    e.parking = !!s.parkingBrake;
    e.speedbrake = s.speedbrake ?? 0;
    e.hasSpeedbrake = info.engine === 'jet';
    e.trim = s.trim ?? 0;
    e.g = s.gForce ?? 1;
    e.gWarn = info.category === 'fighter' ? Math.abs(e.g) > 7 : Math.abs(e.g) > 2.8 || e.g < -0.5;
    e.aoa = s.aoa ?? 0;
    e.aoaWarn = !!s.stallWarning;
    e.lights = !!s.lightsOn;
    e.assist = !!ctx.settings.flightAssist;
    return e;
  }

  // ---- warnings ------------------------------------------------------------------------------
  function updateWarnings(s, info) {
    const agl = s.altitudeAGL ?? 1e4;
    const landingConfig = (s.gearPosition ?? (s.gearDown ? 1 : 0)) > 0.9 && (s.flaps ?? 0) > 0.05;
    const window = landingConfig ? 12 : 25;
    const gearHeight = ctx.aircraft?.config?.gearHeight ?? 1.5;
    tti = s.onGround || !s.velocity ? Infinity : timeToImpact(ctx.world, s.position, s.velocity, { window, clearance: landingConfig ? 4 : 18, gearHeight }, probeScratch);
    const vs = info.vSpeeds;
    evaluateWarnings(
      {
        onGround: !!s.onGround,
        crashed: !!s.crashed,
        aglFt: agl * M_TO_FT,
        vsFpm: (s.verticalSpeed ?? 0) * MS_TO_FPM,
        iasKt: (s.ias ?? s.airspeed ?? 0) * MS_TO_KT,
        vneKt: vs.vne,
        vrefKt: vs.vref,
        roll: s.roll ?? 0,
        stallWarning: !!s.stallWarning,
        gearPosition: s.gearPosition ?? (s.gearDown ? 1 : 0),
        retractable: !!info.retractableGear,
        aerobatic: info.category === 'fighter',
        timeToImpact: tti,
        lookAhead: window,
      },
      warnings,
    );
    const top = [];
    const w = warnings.find((x) => x.level === 'warning');
    const c = warnings.find((x) => x.level === 'caution');
    if (w) top.push(w);
    if (c) top.push(c);
    const key = top.map((x) => x.id).join(',') + getLang();
    if (key !== warnKey) {
      warnKey = key;
      warnBox.textContent = '';
      for (const x of top) warnBox.appendChild(h('div', { class: `sf-warn ${x.level}` }, x.text, h('small', null, t(x.hint))));
      ctx.bus.emit('ui:warnings', { ids: top.map((x) => x.id) });
    }
  }

  // ---- mission status + target marker -----------------------------------------------------
  function updateMission(s) {
    const m = deps.missions?.();
    const a = m?.active;
    const show = !!a && !a.done && visible;
    setClass(mhud, 'sf-hidden', !show);
    if (!show) {
      setClass(target, 'sf-hidden', true);
      return;
    }
    const units = ctx.settings.units;
    const lbl = unitLabels(units, getLang());
    setText(mName, tlName(a.def));
    const tgt = m.target(tmp);
    if (a.kind === 'rings') {
      setText(cRing.k, t('mission.ring'));
      setText(cRing.v, `${Math.min(a.index + 1, a.rings.length)}/${a.rings.length}`);
    } else {
      setText(cRing.k, t('mission.land'));
      setText(cRing.v, a.runway?.id ?? '28L');
    }
    setText(cTime.k, t('mission.time'));
    setText(cTime.v, fmtTime(a.time));
    setText(cDist.k, t('mission.dist'));
    if (tgt) {
      const dx = tgt.x - s.position.x;
      const dy = tgt.y - s.position.y;
      const dz = tgt.z - s.position.z;
      const dist = Math.hypot(dx, dy, dz);
      const dtext = distText(dist, units, lbl);
      setText(cDist.v, dtext);
      const rel = angleDiff(headingFromDir(dx, dz), s.heading ?? 0);
      mArrow.style.transform = `rotate(${(rel - 90).toFixed(1)}deg)`;
      placeTarget(tgt, dtext);
    } else {
      setText(cDist.v, '—');
      setClass(target, 'sf-hidden', true);
    }
  }

  function tlName(def) {
    const n = def?.name;
    return typeof n === 'string' ? n : (n?.[getLang()] ?? n?.en ?? '');
  }

  function distText(m, units, lbl) {
    if (units === 'metric') return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${fmtDist(m, units)} km`;
    return `${toDist(m, units) < 10 ? toDist(m, units).toFixed(1) : Math.round(toDist(m, units))} ${lbl.dist}`;
  }

  function placeTarget(tgt, dtext) {
    const cam = ctx.camera;
    const W = window.innerWidth;
    const H = window.innerHeight;
    V.set(tgt.x, tgt.y, tgt.z).applyMatrix4(cam.matrixWorldInverse);
    const cx = V.x;
    const cy = V.y;
    const inFront = V.z < -1;
    V.applyMatrix4(cam.projectionMatrix);
    let sx;
    let sy;
    let edge = false;
    let ang = 0;
    if (inFront && Math.abs(V.x) < 0.94 && Math.abs(V.y) < 0.9) {
      sx = ((V.x + 1) / 2) * W;
      sy = ((1 - V.y) / 2) * H;
    } else {
      edge = true;
      let dx = cx;
      let dy = cy;
      if (inFront) {
        dx = V.x;
        dy = V.y;
      }
      if (Math.hypot(dx, dy) < 1e-6) dy = -1;
      const n = Math.hypot(dx, dy);
      dx /= n;
      dy /= n;
      const rx = W / 2 - 46;
      const ry = H / 2 - 56;
      const f = 1 / Math.max(Math.abs(dx) / rx, Math.abs(dy) / ry);
      sx = W / 2 + dx * f;
      sy = H / 2 - dy * f;
      ang = Math.atan2(-dy, dx);
    }
    setClass(target, 'sf-hidden', false);
    setClass(target, 'at-edge', edge);
    target.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
    targetSvg.style.transform = edge ? `rotate(${ang.toFixed(3)}rad)` : '';
    setText(tLabel, dtext);
  }

  // ---- per frame ----------------------------------------------------------------------------
  function update(dt) {
    const s = ctx.aircraft?.state;
    if (!s || !s.position) return;
    const info = deps.info();
    // 10 Hz warnings, 5 Hz approach selection
    warnT -= dt > 0 ? dt : 0;
    if (warnT <= 0 || dt === 0) {
      warnT = 0.1;
      updateWarnings(s, info);
    }
    ilsT -= dt > 0 ? dt : 0;
    if (ilsT <= 0) {
      ilsT = 0.2;
      const rw = deps.runways();
      const m = deps.missions?.()?.active;
      const preferred = m && m.kind === 'landing' && !m.done ? m.runway : null;
      // track (not heading) decides alignment: a crab angle in a crosswind must not drop guidance
      const v = s.velocity;
      const trk = v && Math.hypot(v.x, v.z) > 15 ? headingFromDir(v.x, v.z) : (s.heading ?? 0);
      approach = rw?.length && !s.crashed ? selectApproach(rw, s.position.x, s.position.y, s.position.z, trk, approach?.runway, approachOut, preferred) : null;
      if (approach && s.onGround && (s.groundSpeed ?? 0) < 15) approach = null;
    }
    if (visible) {
      const d = makePfdData(s, info, dt);
      if (layout.pfd) {
        const g = pfdCanvas.getContext('2d');
        const r = pfdCanvas.width / (PFD_W * layout.k);
        g.setTransform(r, 0, 0, r, 0, 0);
        drawPFD(g, d, layout.k);
      }
      if (layout.strip) {
        const gs = stripCanvas.getContext('2d');
        const rs = stripCanvas.width / layout.strip.w;
        gs.setTransform(rs, 0, 0, rs, 0, 0);
        drawDataStrip(gs, d, makeEngineData(s, info), layout.strip.w, layout.strip.h);
      }
      engT -= dt > 0 ? dt : 1 / 60;
      if (layout.eng && engT <= 0) {
        engT = 1 / 30; // systems change slowly: 30 Hz is plenty
        const ge = engCanvas.getContext('2d');
        const re = engCanvas.width / parseFloat(engCanvas.style.width || '1');
        ge.setTransform(re, 0, 0, re, 0, 0);
        const e = makeEngineData(s, info);
        if (layout.eng.strip) drawEngineStrip(ge, e, layout.eng.w, layout.eng.h);
        else drawEnginePanel(ge, e, layout.eng.k);
      }
    }
    updateMission(s);
    // FPS (2 Hz)
    fpsT -= Math.max(dt, 1 / 60);
    if (fpsT <= 0) {
      fpsT = 0.5;
      const f = Math.round(ctx.fps || 0);
      setText(fpsEl, f ? `${f} FPS` : '— FPS');
      fpsEl.className = `sf-fps ${f >= 50 ? 'ok' : f >= 30 ? 'meh' : f ? 'bad' : ''}`;
    }
    // first-flight key hint fades after ~25 s of flying
    if (hintShown && dt > 0) {
      hintTimer += dt;
      if (hintTimer > 25) setClass(hintEl, 'faded', true);
    }
  }

  function setVisible(v) {
    visible = v;
    for (const e of [pfdWrap, engWrap, stripWrap, fpsEl, hintEl]) e.style.visibility = v ? '' : 'hidden';
    if (v && layout && !layout.eng) engWrap.classList.add('sf-hidden');
  }

  relayout();
  return {
    el,
    relayout,
    update,
    setVisible,
    /** Shows the HUD layer at all (hidden behind the start menu). */
    show(on) {
      el.style.display = on ? '' : 'none';
      if (on && !hintShown) {
        hintShown = true;
        hintTimer = 0;
      }
    },
    get layout() {
      return layout;
    },
    get approach() {
      return approach;
    },
    get warnings() {
      return warnings;
    },
    get timeToImpact() {
      return tti;
    },
    renderText() {
      warnKey = '';
      renderHint();
    },
  };
}
