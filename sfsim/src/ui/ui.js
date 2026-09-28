// UI controller (agent H): loading screen, main menu, pause menu, settings/controls/credits sheets, HUD,
// toasts, crash overlay, quick help, performance readout, keyboard + gamepad menu navigation, touch integration.
// States: loading -> menu -> flight <-> paused. Menus switch engine.input.flightEnabled/cameraEnabled off.
import { ORDER } from '../core/engine.js';
import { h, icon } from './dom.js';
import { t, setLang, getLang, applyI18n, fmtTime, fmtInt } from './i18n.js';
import { LoadingScreen } from './loading.js';
import { Toasts } from './toasts.js';
import { Hud, flapsLabel } from './hud.js';
import { buildFlightSetup, aircraftName, spawnShort, segmented } from './setup.js';
import { buildSettings } from './settings.js';
import { buildControlsSheet, buildQuickHelp } from './help.js';
import { buildCreditsSheet } from './credits.js';
import { moveFocus, stepRange, PadNav } from './nav.js';
import { TouchSkin } from './touchskin.js';

const isText = (el) => el && ((el.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button'].includes(el.type)) || el.tagName === 'TEXTAREA' || el.isContentEditable);

export class UI {
  constructor(engine) {
    this.name = 'ui'; this.order = ORDER.UI; this.engine = engine;
    this.state = 'boot'; this.sheet = null; this.menu = null; this.pauseEl = null; this.crashed = false; this.touchMode = false;
    this.assistDefaults = { rudder: true, trim: true, brakes: true };   // agent P: assists default on
    this._off = []; this._watchPrev = null; this._watchGrace = 2; this._dbgAcc = 1;
    setLang(engine.settings.get('language'));
    const L = this.layers = {
      hud: h('div.hx-layer.hx-l-hud'), menu: h('div.hx-layer.hx-l-menu'), overlay: h('div.hx-layer.hx-l-overlay'),
      sheet: h('div.hx-layer.hx-l-sheet'), loading: h('div.hx-layer.hx-l-loading'),
    };
    this.fadeEl = h('div.hx-fade', h('div.hx-fade-inner', h('div.hx-spinner'), h('div.hx-fade-label')));
    this.root = h('div.hx-root', L.hud, L.overlay, L.menu, L.sheet, this.fadeEl, L.loading);
    engine.uiRoot.appendChild(this.root);
    this.loading = new LoadingScreen(this);
    this.toasts = new Toasts(L.overlay);
    this.hud = new Hud(this, L.hud);
    this.padNav = new PadNav();
    this.touch = new TouchSkin(this);
    this.dbg = h('div.hx-debug', { hidden: true });
    this.crashEl = h('div.hx-crash', { hidden: true });
    L.overlay.append(this.dbg, this.crashEl);
    this.quick = null;

    const on = (type, fn) => this._off.push(engine.events.on(type, fn));
    on('settings', ({ key, value }) => this._onSetting(key, value));
    on('toast', (p) => this.toast(typeof p === 'string' ? p : p?.text, { icon: p?.icon, ms: p?.ms }));
    on('view', ({ mode, instant } = {}) => { if (this.state === 'flight' && !instant) this.toast(t('toast.view', { v: t('view.' + mode) || mode }), { icon: 'camera', key: 'view' }); });
    on('crash', (p) => this._showCrash(p?.reason));
    on('reset', () => this._hideCrash());
    on('spawn', (p) => { this._hideCrash(); this._watchGrace = 2; this._watchPrev = null; if (!p?.silent) this._flightStarted(); });
    on('aircraftLoaded', () => { this._watchGrace = 2; this._watchPrev = null; });
    on('ready', () => { if (this.state === 'boot' || this.state === 'loading') this._setState('flight'); });
    const onKey = (e) => this._onKey(e);
    window.addEventListener('keydown', onKey);
    this._off.push(() => window.removeEventListener('keydown', onKey));
    this._onSetting('showFps', engine.settings.get('showFps'));
    this._setState('loading');
  }

  // ------------------------------------------------------------------ state
  _setState(s) {
    this.state = s;
    for (const k of ['loading', 'menu', 'flight', 'paused']) this.root.classList.toggle('hx-s-' + k, k === s);
    const flying = s === 'flight';
    const inp = this.engine.input;
    if (inp) { inp.flightEnabled = flying; inp.cameraEnabled = flying; }
    if (!flying) this._closeQuickHelp();
  }
  get menuOpen() { return this.state === 'menu' || this.state === 'paused' || !!this.sheet; }
  toast(text, opts) { if (text && this.state !== 'loading') this.toasts.show(String(text), opts); }

  // ------------------------------------------------------------------ main menu
  showMainMenu(defaults = {}) {
    return new Promise((resolve) => {
      this._setState('menu');
      try { this.engine.cameraRig?.setShowcase?.(true); } catch (e) { console.warn('[ui] showcase', e); }
      const setup = buildFlightSetup(this, { initial: defaults, mode: 'main', onFly: (sel) => {
        if (this._flying) return;
        this._flying = true;
        this.fade(true, t('menu.preparing'));
        setTimeout(() => {
          this._closeMainMenu();
          resolve({ aircraft: sel.aircraft, spawn: sel.spawn, time: sel.time, weather: sel.weather, camera: sel.camera || defaults.camera || 'chase' });
          setTimeout(() => { if (this.fadeEl.classList.contains('on')) this._flightStarted(); }, 20000);
        }, 240);
      } });
      const langSeg = segmented([{ value: 'en', text: 'EN' }, { value: 'tr', text: 'TR' }], () => getLang(), (v) => this.engine.settings.set('language', v), 'hx-seg-sm');
      const top = (key, ic, fn) => h('button.hx-top-btn', { type: 'button', i18nTitle: key, on: { click: fn } }, icon(ic), h('span', { i18n: key }));
      const header = h('div.hx-menu-top',
        h('div.hx-brand.hx-brand-sm', h('div.hx-logo', icon('plane')), h('div', h('div.hx-brand-title', { i18n: 'brand.title' }), h('div.hx-brand-sub', { i18n: 'brand.sub' }))),
        h('div.hx-top-actions', langSeg.el,
          top('top.settings', 'sliders', () => this.openSheet('settings')),
          top('top.controls', 'keyboard', () => this.openSheet('controls')),
          top('top.credits', 'info', () => this.openSheet('credits'))));
      this.menu = { setup, langSeg, el: h('div.hx-menu', h('div.hx-menu-shade'), header, setup.el) };
      this.layers.menu.appendChild(this.menu.el);
      requestAnimationFrame(() => this.menu?.el.classList.add('on'));
    });
  }
  _closeMainMenu() {
    if (!this.menu) return;
    const el = this.menu.el; this.menu.setup.destroy?.(); this.menu = null;
    this.closeSheet();
    el.classList.remove('on'); setTimeout(() => el.remove(), 300);
    try { this.engine.cameraRig?.setShowcase?.(false); } catch { /**/ }
  }
  _flightStarted() {
    this._flying = false;
    if (this.menu) this._closeMainMenu();
    this._closePause();
    this.closeSheet();
    this._setState('flight');
    this.fade(false);
  }
  fade(on, label = '') {
    this.fadeEl.querySelector('.hx-fade-label').textContent = label;
    this.fadeEl.classList.toggle('on', !!on);
  }

  // ------------------------------------------------------------------ pause
  openPause() {
    if (this.state !== 'flight') return;
    this._closeQuickHelp();
    this.engine.setPaused(true);
    this._setState('paused');
    const btn = (key, ic, fn, cls = '') => h(`button.hx-pm-btn${cls}`, { type: 'button', on: { click: fn } }, icon(ic), h('span', { i18n: key }));
    const cf = this.engine.currentFlight || {};
    const info = h('div.hx-pause-flight',
      h('div', { text: aircraftName(this.engine.aircraft?.player?.id || cf.aircraft) }),
      h('div.hx-dim', { text: `${spawnShort(cf.spawn?.id || cf.spawn)} · ${fmtTime(this.engine.env?.timeOfDay ?? cf.time ?? 12)}` }));
    const muteBtn = h('button.hx-icon-btn', { type: 'button', i18nTitle: 'set.mute', on: { click: () => { this.toggleMute(); muteBtn.replaceChildren(icon(this.engine.settings.get('muted') ? 'mute' : 'volume')); } } },
      icon(this.engine.settings.get('muted') ? 'mute' : 'volume'));
    const col = h('div.hx-pause-col.hx-glass',
      h('div.hx-pause-head', h('div.hx-pause-title', { i18n: 'pause.title' }), info),
      h('div.hx-pm-list',
        btn('pause.resume', 'play', () => this.resume(), '.primary'),
        btn('pause.restart', 'restart', () => this.restart()),
        btn('pause.newFlight', 'plane', () => this.openSheet('newflight')),
        h('div.hx-pm-sep'),
        btn('pause.settings', 'sliders', () => this.openSheet('settings')),
        btn('pause.controls', 'keyboard', () => this.openSheet('controls')),
        btn('pause.credits', 'info', () => this.openSheet('credits'))),
      h('div.hx-pause-foot', muteBtn, h('div.hx-pause-hint', { i18n: 'pause.hint' })));
    this.pauseEl = h('div.hx-pause', h('div.hx-pause-shade'), col);
    this.layers.menu.appendChild(this.pauseEl);
    requestAnimationFrame(() => this.pauseEl?.classList.add('on'));
  }
  _closePause() {
    if (!this.pauseEl) return;
    const el = this.pauseEl; this.pauseEl = null;
    el.classList.remove('on'); setTimeout(() => el.remove(), 250);
  }
  resume() {
    this.closeSheet();
    this._closePause();
    if (this.state === 'paused') { this._setState('flight'); this.engine.setPaused(false); }
  }
  restart() {
    this.closeSheet(); this._closePause(); this._hideCrash();
    this._setState('flight');
    const e = this.engine;
    try {
      if (e.aircraft?.reset) { e.aircraft.reset(); e.setPaused(false); }
      else if (e.startFlight) this._startFlight({});
      else e.setPaused(false);
    } catch (err) { console.warn('[ui] restart failed', err); e.setPaused(false); }
  }
  _startFlight(sel) {
    const e = this.engine, cf = e.currentFlight || {};
    const opts = { aircraft: sel.aircraft || e.aircraft?.player?.id || cf.aircraft || 'c172p', spawn: sel.spawn || cf.spawn?.id || cf.spawn || 'sfo-01r',
      time: sel.time ?? e.env?.timeOfDay ?? cf.time, weather: sel.weather || e.env?.weatherPreset || cf.weather, camera: e.cameraRig?.mode || cf.camera || 'chase' };
    this.fade(true, t('menu.preparing'));
    Promise.resolve().then(() => e.startFlight(opts)).catch((err) => { console.warn('[ui] startFlight failed', err); this._flightStarted(); e.setPaused(false); });
  }

  // ------------------------------------------------------------------ sheets
  openSheet(name) {
    if (this.sheet?.name === name) return;
    this.closeSheet(true);
    this._closeQuickHelp();
    let api, wide = false;
    if (name === 'settings') api = buildSettings(this);
    else if (name === 'controls') api = buildControlsSheet(this);
    else if (name === 'credits') api = buildCreditsSheet(this);
    else if (name === 'newflight') {
      const e = this.engine, cf = e.currentFlight || {};
      this._previewRestore = { time: e.env?.timeOfDay, weather: e.env?.weatherPreset };
      api = buildFlightSetup(this, { mode: 'pause', initial: { aircraft: e.aircraft?.player?.id || cf.aircraft, spawn: cf.spawn?.id || cf.spawn, time: e.env?.timeOfDay ?? cf.time,
        weather: e.env?.weatherPreset || cf.weather, camera: e.cameraRig?.mode || cf.camera }, onFly: (sel) => { this._previewRestore = null; this.closeSheet(); this._closePause(); this._startFlight(sel); } });
      wide = true;
    } else return;
    const close = h('button.hx-sheet-close', { type: 'button', i18nTitle: 'ui.close', on: { click: () => this.closeSheet() } }, icon('x'));
    const card = h(`div.hx-sheet-card.hx-glass${wide ? '.wide' : ''}`, close, api.el);
    const el = h(`div.hx-sheet${wide ? '.wide' : ''}`, { on: { pointerdown: (ev) => { if (ev.target === el) this.closeSheet(); } } }, card);
    this.layers.sheet.appendChild(el);
    this.sheet = { name, api, el };
    this.root.classList.add('hx-has-sheet');
    const inp = this.engine.input; if (inp) { inp.flightEnabled = false; inp.cameraEnabled = false; }
    requestAnimationFrame(() => el.classList.add('on'));
  }
  closeSheet(immediate = false) {
    const s = this.sheet; if (!s) return;
    this.sheet = null;
    this.root.classList.remove('hx-has-sheet');
    s.api.destroy?.();
    if (s.name === 'newflight' && this._previewRestore) {
      const r = this._previewRestore; this._previewRestore = null;
      try { if (r.time !== undefined) this.engine.sky?.setTimeOfDay?.(r.time); if (r.weather) this.engine.clouds?.setWeather?.(r.weather); } catch { /**/ }
    }
    s.el.classList.remove('on');
    if (immediate) s.el.remove(); else setTimeout(() => s.el.remove(), 220);
    if (this.state === 'flight') { const inp = this.engine.input; if (inp) { inp.flightEnabled = true; inp.cameraEnabled = true; } }
  }
  back() {
    if (this.quick) return this._closeQuickHelp();
    if (this.sheet) return this.closeSheet();
    if (this.state === 'paused') return this.resume();
    return undefined;
  }

  // ------------------------------------------------------------------ in-flight helpers
  toggleHud() {
    const v = this.engine.settings.get('showHud') === false;
    this.engine.settings.set('showHud', v);
    this.toast(t(v ? 'toast.hudOn' : 'toast.hudOff'), { key: 'hud' });
  }
  toggleMute() {
    const m = !this.engine.settings.get('muted');
    this.engine.settings.set('muted', m);
    this.toast(t(m ? 'toast.muted' : 'toast.unmuted'), { icon: m ? 'mute' : 'volume', key: 'mute' });
  }
  shiftTime(dh) {
    const e = this.engine;
    const cur = e.env?.timeOfDay ?? 12, nt = (((cur + dh) % 24) + 24) % 24;
    try { if (e.sky?.setTimeOfDay) e.sky.setTimeOfDay(nt); else if (e.env) e.env.timeOfDay = nt; } catch (err) { console.warn('[ui] setTimeOfDay', err); }
    this.toast(t('toast.time', { t: fmtTime(nt) }), { icon: nt > 6.5 && nt < 19.5 ? 'sun' : 'moon', key: 'time' });
  }
  toggleDebug() { this.engine.settings.set('showFps', !this.engine.settings.get('showFps')); }
  toggleHelp() { if (this.quick) this._closeQuickHelp(); else { this.quick = buildQuickHelp(this); this.layers.overlay.appendChild(this.quick); requestAnimationFrame(() => this.quick?.classList.add('on')); } }
  _closeQuickHelp() { const q = this.quick; if (!q) return; this.quick = null; q.classList.remove('on'); setTimeout(() => q.remove(), 200); }

  _showCrash(reason) {
    if (this.crashed) return;
    this.crashed = true;
    const r = String(reason || '');
    const map = [[/water|ditch|sea|bay/i, 'crash.water'], [/building/i, 'crash.building'], [/bridge|tower|cable|struct|collid|obstacle/i, 'crash.structure'],
      [/overspeed|overstress|g-?load/i, 'crash.overspeed'], [/gear/i, 'crash.gear'], [/ground|terrain|impact|crash/i, 'crash.ground']];
    const hit = map.find(([re]) => re.test(r));
    const title = hit ? t(hit[1]) : (r || t('crash.reason'));
    const touch = this.touchMode;
    this.crashEl.replaceChildren(h('div.hx-crash-card.hx-glass',
      h('div.hx-crash-icon', icon('alert')),
      h('div.hx-crash-title', { i18n: 'crash.title' }),
      h('div.hx-crash-reason', { text: title }),
      r && hit && r.toLowerCase() !== title.toLowerCase() ? h('div.hx-crash-detail', { text: r }) : null,
      h('div.hx-crash-actions',
        h('button.hx-btn.primary', { type: 'button', on: { click: () => this.restart() } }, icon('restart'), h('span', { i18n: 'crash.restart' })),
        h('button.hx-btn', { type: 'button', on: { click: () => { if (this.state === 'flight') { this.openPause(); this.openSheet('newflight'); } } } }, icon('plane'), h('span', { i18n: 'crash.newFlight' }))),
      touch ? null : h('div.hx-crash-hint', keyHint(t('crash.hint')))));
    this.crashEl.hidden = false;
    requestAnimationFrame(() => this.crashEl.classList.add('on'));
  }
  _hideCrash() { if (!this.crashed) return; this.crashed = false; this.crashEl.classList.remove('on'); this.crashEl.hidden = true; }

  // ------------------------------------------------------------------ input
  _navRoot() { return this.sheet?.el || this.pauseEl || this.menu?.el || null; }
  _onKey(e) {
    const code = e.code;
    if (isText(e.target) && code !== 'Escape') return;
    if (this.state === 'loading' || this.state === 'boot') return;
    if (this.menuOpen) {
      if (code === 'Escape' || (code === 'KeyP' && this.state === 'paused' && !this.sheet)) { e.preventDefault(); this.back(); return; }
      const dirs = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
      const a = document.activeElement;
      if (dirs[code]) {
        if (a?.type === 'range' && (code === 'ArrowLeft' || code === 'ArrowRight')) return;   // native slider step
        e.preventDefault(); moveFocus(this._navRoot(), dirs[code]); return;
      }
      if (code === 'Tab') { e.preventDefault(); moveFocus(this._navRoot(), e.shiftKey ? 'prev' : 'next'); return; }
      if ((code === 'Enter' || code === 'NumpadEnter' || code === 'Space') && a && a.tagName === 'BUTTON' && this._navRoot()?.contains(a)) { e.preventDefault(); a.click(); return; }
      if (code === 'Enter' && this.state === 'menu' && !this.sheet && this.menu && (!a || a === document.body || a.id === 'gl')) { e.preventDefault(); this.menu.setup.flyBtn.click(); }
      return;
    }
    if (this.state !== 'flight' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    switch (code) {
      case 'Escape': case 'KeyP': e.preventDefault(); if (this.quick) this._closeQuickHelp(); else this.openPause(); break;
      case 'Tab': e.preventDefault(); this.toggleHud(); break;
      case 'KeyH': this.toggleHelp(); break;
      case 'KeyM': this.toggleMute(); break;
      case 'KeyO': this.shiftTime(e.shiftKey ? -0.5 : 0.5); break;
      case 'Backquote': this.toggleDebug(); break;
      default: break;
    }
  }
  _pad(dt) {
    const gp = this.engine.input?.gamepad;
    if (!this.menuOpen) {
      this.padNav.poll(null, dt);
      if (this.state === 'flight' && gp?.pressed?.(9)) this.openPause();
      return;
    }
    for (const act of this.padNav.poll(gp, dt)) {
      const root = this._navRoot(), a = document.activeElement;
      if (act === 'ok') { if (a && root?.contains(a) && a.tagName === 'BUTTON') a.click(); else moveFocus(root, 'down'); }
      else if (act === 'back') this.back();
      else if (act === 'start') { if (this.state === 'paused') this.resume(); else if (this.state === 'menu' && this.menu && !this.sheet) this.menu.setup.flyBtn.click(); }
      else if (act === 'tabL' || act === 'tabR') {
        const tabs = [...(root?.querySelectorAll('.hx-tab') || [])]; const i = tabs.findIndex((x) => x.classList.contains('on'));
        if (tabs.length) tabs[(i + (act === 'tabR' ? 1 : -1) + tabs.length) % tabs.length].click();
      } else if ((act === 'left' || act === 'right') && a?.type === 'range' && root?.contains(a)) stepRange(a, act === 'right' ? 1 : -1);
      else moveFocus(root, act);
    }
  }

  // ------------------------------------------------------------------ settings reactions
  _onSetting(key, value) {
    if (key === 'language') this.relocalize(value);
    else if (key === 'showFps') { this.dbg.hidden = !value; this._dbgAcc = 1; }
  }
  relocalize(lang) {
    setLang(lang || this.engine.settings.get('language'));
    applyI18n(this.root);
    this.loading.relocalize();
    this.hud.relocalize();
    this.menu?.setup.relocalize(); this.menu?.langSeg.refresh();
    this.sheet?.api.relocalize?.();
    if (this.quick) { this._closeQuickHelp(); }
  }

  // ------------------------------------------------------------------ per-frame
  _watch(dt) {
    const pl = this.engine.aircraft?.player, s = pl?.state;
    if (!s || this.state !== 'flight') { this._watchPrev = null; return; }
    if (!this.crashed && s.crashed) this._showCrash(s.crashReason);
    const typeId = pl.id || pl.type?.id;
    const cur = { flaps: flapsLabel(typeId, typeof s.flapsCmd === 'number' ? s.flapsCmd : s.flapsPos), gear: s.gearDown, pb: !!s.parkingBrake,
      sb: (s.speedbrake ?? 0) > 0.05, ap: !!(s.autopilot ?? pl.autopilot?.engaged ?? pl.autopilot?.enabled),
      lights: pl.lights ? !!(pl.lights.nav || pl.lights.landing || pl.lights.beacon) : undefined, eng: Array.isArray(s.engineRunning) ? !!s.engineRunning[0] : undefined };
    const prev = this._watchPrev; this._watchPrev = cur;
    if (this._watchGrace > 0) { this._watchGrace -= dt; return; }
    if (!prev) return;
    if (cur.flaps !== prev.flaps && cur.flaps !== '—') this.toast(cur.flaps === t('hud.up') ? t('toast.flapsUp') : t('toast.flaps', { v: cur.flaps }), { key: 'flaps' });
    if (cur.gear !== prev.gear && typeof cur.gear === 'boolean' && typeId !== 'c172p') this.toast(t(cur.gear ? 'toast.gearDown' : 'toast.gearUp'), { key: 'gear' });
    if (cur.pb !== prev.pb) this.toast(t(cur.pb ? 'toast.pbOn' : 'toast.pbOff'), { key: 'pb' });
    if (cur.sb !== prev.sb) this.toast(t(cur.sb ? 'toast.sbOn' : 'toast.sbOff'), { key: 'sb' });
    if (cur.ap !== prev.ap) this.toast(t(cur.ap ? 'toast.apOn' : 'toast.apOff'), { key: 'ap', tone: cur.ap ? '' : 'warn' });
    if (cur.lights !== undefined && prev.lights !== undefined && cur.lights !== prev.lights) this.toast(t(cur.lights ? 'toast.lightsOn' : 'toast.lightsOff'), { key: 'lights' });
    if (cur.eng !== undefined && prev.eng !== undefined && cur.eng !== prev.eng) this.toast(t(cur.eng ? 'toast.engOn' : 'toast.engOff'), { key: 'eng' });
  }
  _debug(dt) {
    if (this.dbg.hidden) return;
    this._dbgAcc += dt; if (this._dbgAcc < 0.25) return; this._dbgAcc = 0;
    const e = this.engine, st = e.stats, ri = e.renderer.info, c = e.camera.position, s = e.aircraft?.player?.state;
    const lines = [
      `${st.fps.toFixed(0)} fps · ${st.frameMs.toFixed(1)} ms · cpu ${st.cpuMs.toFixed(1)} ms · scale ${(st.dynScale ?? 1).toFixed(2)}`,
      `draws ${ri.render.calls} · tris ${(ri.render.triangles / 1e6).toFixed(2)} M · geo ${ri.memory.geometries} · tex ${ri.memory.textures}`,
      `cam ${e.cameraRig?.mode || '—'} · ${c.x.toFixed(0)}, ${c.y.toFixed(0)}, ${c.z.toFixed(0)} · fov ${e.camera.fov.toFixed(0)}°`,
      s ? `ias ${((s.ias ?? 0) / 0.514444).toFixed(0)} kt · alt ${fmtInt((s.altitudeMSL ?? 0) / 0.3048)} ft · agl ${fmtInt((s.altitudeAGL ?? 0) / 0.3048)} ft · g ${(s.gLoad ?? 1).toFixed(2)}` : 'no aircraft',
      `errors ${e.errors.length}${e.errors.length ? ' · ' + e.errors[e.errors.length - 1].where : ''}`,
    ];
    this.dbg.textContent = lines.join('\n');
  }
  update(dt) {
    this.touch.update();
    this._pad(dt);
    const e = this.engine;
    const ck = e.cameraRig?.mode === 'cockpit';
    if (ck !== this._ck) { this._ck = ck; this.root.classList.toggle('hx-view-cockpit', ck); }
    const hudOn = this.state === 'flight' && e.settings.get('showHud') !== false && !this.crashed && !!e.aircraft?.player;
    this.hud.setVisible(hudOn);
    this.hud.update(dt);
    this._watch(dt);
    this._debug(dt);
  }
  setTouchMode(on) { this.touchMode = on; this.root.classList.toggle('hx-touch', on); }
  dispose() { for (const f of this._off) f(); this.root.remove(); }
}

function keyHint(text) {
  // "Press R to restart" -> highlight single capital letters as key caps.
  const parts = text.split(/\b([A-Z])\b/);
  return parts.map((p, i) => (i % 2 ? h('kbd.hx-kbd', { text: p }) : document.createTextNode(p)));
}
