// Piston Cup UI: DOM/CSS overlay (menus + HUD). See docs/UI.md for the full API.
import { h, html, numberBadge, fallbackRating, clamp } from './util.js';
import { installStyles } from './styles.js';
import { Nav } from './nav.js';
import { Hud } from './hud.js';
import { DEFAULTS, SCHEMA, loadState, saveState, sanitize, toOptions, normalize } from './settings.js';
import { createMain } from './screens/main.js';
import { createCarSelect } from './screens/carselect.js';
import { createSetup } from './screens/setup.js';
import { createControls } from './screens/controls.js';
import { createAbout } from './screens/about.js';
import { createPause } from './screens/pause.js';
import { createLoading } from './screens/loading.js';
import { createResults } from './screens/results.js';
import { icon } from './icons.js';

const MENU_SCREENS = new Set(['main', 'carselect', 'setup', 'controls', 'about', 'pause', 'results']);
const FACTORIES = { main: createMain, carselect: createCarSelect, setup: createSetup, controls: createControls, about: createAbout, pause: createPause, loading: createLoading, results: createResults };

export class UI {
  /**
   * @param {HTMLElement} rootEl  element to mount into (should be positioned, e.g. a full-screen div above the WebGL canvas)
   * @param {{roster:Array, track?:object}} opts
   */
  constructor(rootEl, opts = {}) {
    installStyles();
    this.roster = opts.roster || [];
    this.byId = Object.fromEntries(this.roster.map((r) => [r.id, r]));
    this.track = opts.track || null;
    this.trackName = (this.track && this.track.def && this.track.def.name) || 'Los Angeles International Speedway';
    const L = this.track ? this.track.length : 3219;
    this.lapSeconds = L / 80;                       // rough average lap time for the "est. time" line
    this.setupCtx = { mode: 'race', maxOpp: Math.max(0, this.roster.length - 1), lapMi: (L / 1609.344).toFixed(1), lapKm: (L / 1000).toFixed(2) };

    this.onAction = null;      // (type, payload) => void
    this.onSound = null;       // (name) => void   'click'|'confirm'|'back'|'hover'
    this._listeners = {};
    this._stack = [];
    this.cur = null; this.curName = '';
    this.screens = {};
    this.ratings = {};
    this._ratingCache = new Map();
    this.lastRaceOptions = null;
    this.mode = 'race';

    // ---- persisted state
    const saved = loadState();
    this.settings = sanitize(saved.settings);
    this.selectedId = this.byId[saved.carId] ? saved.carId : (this.roster[0] && this.roster[0].id);

    // ---- DOM
    this.root = h('div', { class: 'pc-ui', 'data-screen': 'none', 'data-input': 'kb' });
    this.menuLayer = h('div', { class: 'pc-layer pc-menus' });
    this.hudLayer = h('div', { class: 'pc-layer' });
    this.ovlLayer = h('div', { class: 'pc-layer' });
    this.modalLayer = h('div', { class: 'pc-layer pc-modals' });
    this.previewEl = h('div', { id: 'car-preview', 'aria-hidden': 'true' });
    this.root.append(this.hudLayer, this.ovlLayer, this.previewEl, this.menuLayer, this.modalLayer);
    rootEl.append(this.root);
    this.hud = new Hud(this, this.hudLayer, this.ovlLayer);
    this.hud.setUnits(this.settings.units);
    this.hud.setVisible(false);
    this.nav = new Nav(this);

    this._mkConfirm();
    this._onResize = () => this._resize();
    if (typeof ResizeObserver !== 'undefined') { this._ro = new ResizeObserver(this._onResize); this._ro.observe(this.root); }
    addEventListener('resize', this._onResize);
    this._resize();
    this.root.addEventListener('mouseover', (e) => this._hover(e));
    this.root.addEventListener('click', (e) => this._clicked(e));
    this.root.addEventListener('pointerdown', () => this._inputMode('kb'), { passive: true });
    addEventListener('gamepadconnected', () => { this._padPresent = true; });
    try { if (matchMedia('(prefers-reduced-motion: reduce)').matches) this.root.classList.add('reduced'); } catch (e) { /* ignore */ }
    try { if (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window) this.root.classList.add('touch'); } catch (e) { /* ignore */ }
  }

  // ================================================================== events
  on(type, fn) { (this._listeners[type] ||= []).push(fn); return this; }
  off(type, fn) { const a = this._listeners[type]; if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } return this; }
  emit(type, payload) {
    const a = this._listeners[type];
    if (a) for (const fn of a.slice()) { try { fn(payload); } catch (e) { console.error(e); } }
    if (this.onAction) { try { this.onAction(type, payload); } catch (e) { console.error(e); } }
  }
  _sound(name) { if (this.onSound) { try { this.onSound(name); } catch (e) { /* ignore */ } } }
  _inputMode(m) { if (this.root.dataset.input !== m) this.root.dataset.input = m; }

  // ================================================================== layout
  _resize() {
    const W = this.root.clientWidth || innerWidth, H = this.root.clientHeight || innerHeight;
    if (!W || !H) return;
    const k = Math.min(W / 80, H / 45);
    const fs = clamp(k, 8, 40);
    this.root.style.fontSize = fs.toFixed(3) + 'px';
    const c = this.root.classList;
    c.toggle('ui-sm', H < 600); c.toggle('ui-xs', H < 440); c.toggle('ui-43', W / H < 1.5); c.toggle('ui-tall', W / H < 1.2);
    const hudScale = H < 440 ? 1.28 : 1;
    this.hudLayer.style.fontSize = this.ovlLayer.style.fontSize = hudScale === 1 ? '' : hudScale + 'em';
    this.hud.layout(W, H, fs * hudScale, H < 440);
    this._W = W; this._H = H; this._fs = fs;
    this.emit('layout', { width: W, height: H, fontSize: fs });
    if (this.curName === 'carselect' || this.curName === 'main') requestAnimationFrame(() => this.emit('preview-rect', this.carPreviewRect));
  }

  /** DOMRect of the transparent `#car-preview` hole (zero size when the current screen has none). */
  get carPreviewRect() { return this.previewEl.getBoundingClientRect(); }
  /** true while an interactive menu screen is up (the game should ignore its own key handling then) */
  get menuOpen() { return MENU_SCREENS.has(this.curName) || this._modalOpen; }

  // ================================================================== screens
  _screen(name) {
    let s = this.screens[name];
    if (!s) {
      s = this.screens[name] = FACTORIES[name](this);
      this.menuLayer.append(s.root);
      if (name === 'main') s.setCar(this.byId[this.selectedId]);
    }
    return s;
  }

  /** switch to a screen. push: remember the previous one so `back` returns to it. */
  _go(name, arg, { push = false, noHistory = false } = {}) {
    const prev = this.cur;
    if (prev && this.curName === name && name !== 'setup' && name !== 'results') { /* refresh in place */ }
    if (push && this.curName && this.curName !== 'loading') this._stack.push({ name: this.curName, arg: this._curArg });
    else if (!push && !noHistory) this._stack.length = 0;
    if (prev) { prev.root.classList.remove('is-active'); if (prev.onHide) prev.onHide(); }
    const s = this._screen(name);
    this.cur = s; this.curName = name; this._curArg = arg;
    this.root.dataset.screen = name;
    if (s.onShow) s.onShow(arg);
    s.root.classList.add('is-active');
    if (s.scope) this.nav.setBase(s.scope); else this.nav.clear();
    this.emit('screen', { name });
    if (name === 'carselect') this.emit('open-carselect', { selectedId: this.selectedId });
    if (name === 'carselect' || name === 'main') requestAnimationFrame(() => this.emit('preview-rect', this.carPreviewRect));
    return s;
  }
  _back() {
    const e = this._stack.pop();
    if (e) { this._go(e.name, e.arg, { noHistory: true }); return; }
    if (this.curName === 'main') return;
    this._go('main');
  }

  showMainMenu() { this.hud.setVisible(false); this._go('main'); this.selectCar(this.selectedId, { silent: false, force: true }); }
  /** opts: { selectedId } */
  showCarSelect(opts = {}) {
    if (opts.selectedId && this.byId[opts.selectedId]) this.selectedId = opts.selectedId;
    this._go('carselect');
    this.selectCar(this.selectedId, { force: true });
  }
  /** defaults: partial settings merged in; opts: { mode:'race'|'timetrial' } */
  showRaceSetup(defaults, opts = {}) {
    if (defaults) { const o = defaults.options ? defaults.options : defaults; this.settings = sanitize({ ...this.settings, ...flatten(o) }); }
    this.mode = opts.mode === 'timetrial' ? 'timetrial' : 'race';
    this._go('setup', this.mode);
  }
  showSettings() { this._go('setup', 'settings'); }
  showControls() { this._go('controls'); }
  showAbout() { this._go('about'); }
  /** swap the circuit: rebuilds the minimap and the track facts on the About / Setup screens */
  setTrack(track) {
    this.track = track || null;
    this.trackName = (track && track.def && track.def.name) || this.trackName;
    const L = track ? track.length : 3219;
    this.lapSeconds = L / 80;
    Object.assign(this.setupCtx, { lapMi: (L / 1609.344).toFixed(1), lapKm: (L / 1000).toFixed(2) });
    this.hud.setTrack(this.track);
    const cur = this.curName, arg = this._curArg;
    for (const n of ['main', 'about', 'setup']) { const s = this.screens[n]; if (s) { s.root.remove(); delete this.screens[n]; } }
    if (this.cur && ['main', 'about', 'setup'].includes(cur)) { this.cur = null; this.curName = ''; this._go(cur, arg, { noHistory: true }); }
  }
  /** progress 0..1, status text. Stays up until hideLoading()/hideAll()/another show*. */
  showLoading(progress = 0, text) {
    if (this.curName !== 'loading') { this._go('loading', null, { push: false, noHistory: true }); }
    this.screens.loading.set(progress, text);
  }
  hideLoading() { if (this.curName === 'loading') this.hideAll(); }
  showPause(info) {
    const st = this.hud.last;
    const i = info || (st ? { mode: st.race && st.race.mode, lap: st.race && st.race.lap, laps: st.race && st.race.laps, position: st.player && st.player.position, total: st.player && st.player.total } : {});
    this._go('pause', i);
  }
  hidePause() { if (this.curName === 'pause') this.hideAll(); }
  /** results = {mode, laps, playerId, trackName?, rows:[{position,id,bestLap,totalTime,gap,lapsDown,points,dnf,isPlayer}]} */
  showResults(results) { this._go('results', results || { rows: [] }); }
  hideAll() {
    if (this.cur) { this.cur.root.classList.remove('is-active'); if (this.cur.onHide) this.cur.onHide(); }
    this.cur = null; this.curName = ''; this._stack.length = 0;
    this.root.dataset.screen = 'none';
    this.nav.clear();
    this._closeConfirm(false);
  }
  showHud(on = true) { this.hud.setVisible(on); }
  setCountdown(v) { this.hud.setCountdown(v); }
  showFlag(f) { this.hud.showFlag(f); }
  toast(text, kind = 'info', ms) { return this.hud.toast(text, kind, ms); }
  radio(sender, text, ms) { this.hud.radio(sender, text, ms); }
  setUnits(u) { this._setSilent('units', u); this.hud.setUnits(u); }

  // ================================================================== car + ratings
  /** map id -> {topSpeed, acceleration, handling, braking, stability} (0..100); missing ids fall back to racer.perf */
  setRatings(map) {
    this.ratings = { ...this.ratings, ...(map || {}) };
    this._ratingCache.clear();
    if (this.screens.carselect) this.screens.carselect.refreshRatings();
  }
  ratingFor(r) {
    const given = this.ratings[r.id];
    if (given) return given;
    let v = this._ratingCache.get(r.id);
    if (!v) { v = fallbackRating(r); this._ratingCache.set(r.id, v); }
    return v;
  }
  selectCar(id, { silent = false, force = false } = {}) {
    const r = this.byId[id]; if (!r) return;
    const changed = id !== this.selectedId;
    this.selectedId = id;
    if (this.screens.carselect) this.screens.carselect.setSelected(id);
    if (this.screens.main) this.screens.main.setCar(r);
    if (this.screens.setup && this.curName === 'setup') this.screens.setup.refresh();
    this._persist();
    if (!silent && (changed || force)) this.emit('select-car', { id, racer: r });
  }
  _confirmCar() {
    const r = this.byId[this.selectedId];
    this._persist();
    this._back();                       // first return to the previous screen, so a handler of 'confirm-car' can show something else
    this.emit('confirm-car', { id: r.id, racer: r });
  }

  // ================================================================== settings
  getSettings() { return { ...this.settings }; }
  /** structured options (same shape as the `start-race` payload minus mode/carId) */
  getOptions(mode = this.mode) { return toOptions(this.settings, this._optCtx(mode)); }
  _optCtx(mode = this.mode) { return { mode, carId: this.selectedId, maxOpp: this.setupCtx.maxOpp, tieIds: this.roster.filter((r) => r.inTieBreaker).map((r) => r.id) }; }
  _persist() { saveState({ v: 1, settings: this.settings, carId: this.selectedId }); }
  _set(key, value) {
    if (!(key in DEFAULTS) || this.settings[key] === value) return;
    this.settings[key] = value;
    normalize(this.settings, key, this.setupCtx);
    this._persist();
    if (key === 'units') this.hud.setUnits(value);
    if (this.screens.setup) this.screens.setup.refresh();
    this.emit('settings-changed', { key, value, settings: { ...this.settings }, options: this.getOptions() });
  }
  _setSilent(key, v) { if (key in DEFAULTS) { this.settings[key] = v; this._persist(); if (this.screens.setup) this.screens.setup.refresh(); } }
  /** programmatic change (e.g. game's mute key); emits settings-changed like a user edit */
  setSetting(key, value) { this._set(key, value); }
  _resetSettings() {
    const keep = this.settings.units;
    this.settings = { ...DEFAULTS };
    this._persist();
    this.hud.setUnits(this.settings.units);
    if (this.screens.setup) this.screens.setup.refresh();
    this.emit('settings-changed', { key: '*', value: null, settings: { ...this.settings }, options: this.getOptions() });
    this.toast('Settings reset to defaults', 'info', 1800);
    void keep;
  }

  // ================================================================== menu flows
  _mainAction(id) {
    switch (id) {
      case 'race': this.mode = 'race'; this._go('setup', 'race', { push: true }); break;
      case 'timetrial': this.mode = 'timetrial'; this._go('setup', 'timetrial', { push: true }); break;
      case 'car': this._go('carselect', null, { push: true }); this.selectCar(this.selectedId, { force: true }); break;
      case 'settings': this._go('setup', 'settings', { push: true }); break;
      case 'controls': this._go('controls', null, { push: true }); break;
      case 'about': this._go('about', null, { push: true }); break;
      default: break;
    }
  }
  _startRace() {
    const mode = this.curName === 'setup' ? this.screens.setup.root.dataset.mode : this.mode;
    const m = mode === 'timetrial' ? 'timetrial' : 'race';
    const opts = { mode: m, carId: this.selectedId, ...toOptions(this.settings, this._optCtx(m)) };
    this.lastRaceOptions = opts;
    this._persist();
    this.emit('start-race', opts);
  }
  _pauseAction(id) {
    switch (id) {
      case 'resume': this.hideAll(); this.emit('resume'); break;
      case 'restart':
        this.confirm({ title: 'Restart race?', text: 'Your current progress will be lost.', yes: 'Restart', no: 'Keep racing' }).then((ok) => { if (ok) { this.hideAll(); this.emit('restart'); } });
        break;
      case 'settings': this._go('setup', 'settings', { push: true }); break;
      case 'controls': this._go('controls', null, { push: true }); break;
      case 'quit':
        this.confirm({ title: 'Quit to menu?', text: 'The race will be abandoned.', yes: 'Quit', no: 'Stay' }).then((ok) => { if (ok) { this.showMainMenu(); this.emit('quit-to-menu'); } });
        break;
      default: break;
    }
  }
  _resultsAction(id) {
    if (id === 'race-again') this.emit('race-again', this.lastRaceOptions ? { ...this.lastRaceOptions } : { mode: 'race', carId: this.selectedId, ...this.getOptions('race') });
    else if (id === 'change-car') {
      this._go('setup', this.mode, { noHistory: false });          // confirm-car returns to the race setup
      this._go('carselect', null, { push: true }); this.selectCar(this.selectedId, { force: true }); this.emit('change-car');
    }
    else if (id === 'main-menu') { this.showMainMenu(); this.emit('main-menu'); }
  }

  // ================================================================== confirm modal
  _mkConfirm() {
    this._cf = { t: h('h3'), p: h('p'), yes: h('button', { class: 'btn primary nv', type: 'button', dataset: { snd: 'confirm' } }), no: h('button', { class: 'btn nv', type: 'button' }) };
    this._cfEl = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' },
      h('div', { class: 'box panel' }, h('div', { class: 'ph' }, this._cf.t), this._cf.p, h('div', { class: 'cf-btns' }, this._cf.no, this._cf.yes)));
    this.modalLayer.append(this._cfEl);
    this._cfScope = { root: this._cfEl, focus: () => this._cf.no, onBack: () => this._closeConfirm(false) };
    this._cf.yes.addEventListener('click', () => this._closeConfirm(true));
    this._cf.no.addEventListener('click', () => this._closeConfirm(false));
  }
  /** Promise<boolean> */
  confirm({ title = 'Are you sure?', text = '', yes = 'Yes', no = 'Cancel' } = {}) {
    return new Promise((resolve) => {
      this._closeConfirm(false);
      this._cfResolve = resolve;
      this._cf.t.textContent = title; this._cf.p.textContent = text; this._cf.yes.textContent = yes; this._cf.no.textContent = no;
      this._modalOpen = true;
      this._cfEl.classList.add('is-active');
      this.nav.pushModal(this._cfScope);
    });
  }
  _closeConfirm(v) {
    if (!this._modalOpen) return;
    this._modalOpen = false;
    this._cfEl.classList.remove('is-active');
    this.nav.popModal();
    const r = this._cfResolve; this._cfResolve = null; if (r) r(!!v);
  }

  // ================================================================== pointer helpers
  _hover(e) {
    if (!this.menuOpen) return;
    const el = e.target.closest && e.target.closest('.nv');
    if (!el || el === this.nav.focused) return;
    const sc = this.nav.scope; if (!sc || !sc.root.contains(el)) return;
    this.nav.focus(el, { mouse: true, scroll: false });
  }
  _clicked(e) {
    const el = e.target.closest && e.target.closest('.nv');
    if (!el) return;
    if (this.nav.scope && this.nav.scope.root.contains(el) && this.nav.focused !== el) this.nav.focus(el, { mouse: true, scroll: false, silent: true });
    if (!el.classList.contains('row') && !el.classList.contains('tab')) this._sound(el.dataset.snd || 'click');
  }

  dispose() {
    this.nav.dispose();
    if (this._ro) this._ro.disconnect();
    removeEventListener('resize', this._onResize);
    this.root.remove();
  }
}

/** accept either flat settings or the structured options object */
function flatten(o) {
  const out = { ...o };
  if (o.assists) Object.assign(out, o.assists);
  if (o.volumes) Object.assign(out, o.volumes);
  if (o.resolutionScale != null) out.resScale = o.resolutionScale;
  return out;
}
