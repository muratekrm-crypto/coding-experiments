// In-flight HUD: minimal MSFS-like telemetry bar (bottom centre; top on touch devices) + optional compact
// PFD (attitude, speed and altitude tapes, heading) in external views. Reads engine.aircraft.player.state
// (agent P) and tolerates any missing field. Text updates are throttled and diffed (no layout thrash).
import { MAG_VAR } from '../core/geo.js';
import { h } from './dom.js';
import { t, fmtInt, fmtTime } from './i18n.js';

const KT = 1 / 0.514444, FTM = 1 / 0.3048, FPM = 196.850394;
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const first = (v) => (Array.isArray(v) ? num(v[0]) : num(v));
const avg = (v) => { if (!Array.isArray(v)) return num(v); let s = 0, n = 0; for (const x of v) if (num(x) !== null) { s += x; n++; } return n ? s / n : null; };

export function flapsLabel(typeId, cmd) {
  if (num(cmd) === null) return '—';
  if (cmd < 0.02) return t('hud.up');
  if (typeId === 'c172p') return `${Math.round(cmd * 3) * 10}°`;
  if (typeId === 'a320') return ['0', '1', '2', '3', 'FULL'][Math.max(0, Math.min(4, Math.round(cmd * 4)))];
  return `${Math.round(cmd * 100)}%`;
}

export class Hud {
  constructor(ui, parent) {
    this.ui = ui; this.engine = ui.engine; this.acc = 0; this.visible = false; this.cache = new Map();
    const cell = (k, labelKey, unitKey) => {
      const v = h('span.hx-hud-num', { text: '—' }), u = unitKey ? h('span.hx-hud-unit', { i18n: unitKey }) : null;
      const el = h(`div.hx-hud-cell.c-${k}`, h('div.hx-hud-k', { i18n: labelKey }), h('div.hx-hud-v', v, u));
      return { el, v };
    };
    this.c = {
      ias: cell('ias', 'hud.ias', 'hud.kt'), alt: cell('alt', 'hud.alt', 'hud.ft'), vs: cell('vs', 'hud.vs', 'hud.fpm'), hdg: cell('hdg', 'hud.hdg'),
      thr: cell('thr', 'hud.thr'), flaps: cell('flaps', 'hud.flaps'), gear: cell('gear', 'hud.gear'), time: cell('time', 'sum.time'),
    };
    this.thrBar = h('div.hx-hud-thrbar', h('div.hx-hud-thrfill'));
    this.c.thr.el.appendChild(this.thrBar);
    this.pill = {
      pb: h('div.hx-pill', { i18n: 'hud.pbrake' }), br: h('div.hx-pill', { i18n: 'hud.brakes' }), sb: h('div.hx-pill', { i18n: 'hud.sbrake' }),
      ap: h('div.hx-pill', { i18n: 'hud.ap' }), ab: h('div.hx-pill.warm', { i18n: 'hud.ab' }), stall: h('div.hx-pill.danger', { i18n: 'hud.stall' }),
      paused: h('div.hx-pill.info', { i18n: 'hud.paused' }),
    };
    this.rate = h('span.hx-hud-rate');
    this.c.time.el.querySelector('.hx-hud-v').appendChild(this.rate);
    this.bar = h('div.hx-hud-bar.hx-glass',
      this.c.ias.el, this.c.alt.el, this.c.vs.el, this.c.hdg.el, h('div.hx-hud-sep'),
      this.c.thr.el, this.c.flaps.el, this.c.gear.el, h('div.hx-hud-sep'),
      h('div.hx-hud-pills', Object.values(this.pill)), h('div.hx-hud-sep.s-time'), this.c.time.el);
    this.pfd = new MiniPfd();
    this.el = h('div.hx-hud', this.pfd.el, this.bar);
    parent.appendChild(this.el);
  }
  setVisible(v) { if (v !== this.visible) { this.visible = v; this.el.classList.toggle('on', v); } }
  _set(key, el, text) { if (this.cache.get(key) !== text) { this.cache.set(key, text); el.textContent = text; } }
  _cls(key, el, cls, on) { const k = key + cls; if (this.cache.get(k) !== on) { this.cache.set(k, on); el.classList.toggle(cls, on); } }
  update(dt) {
    if (!this.visible) return;
    const e = this.engine, pl = e.aircraft?.player, s = pl?.state;
    const external = e.cameraRig?.mode && e.cameraRig.mode !== 'cockpit';
    const tapes = !!s && external && e.settings.get('hudTapes') !== false && !this.ui.touchMode;
    this.pfd.setVisible(tapes);
    if (tapes) this.pfd.update(dt, s, pl);
    this.acc += dt;
    if (this.acc < 1 / 12) return;
    this.acc = 0;
    const c = this.c;
    const ias = num(s?.ias), alt = num(s?.altitudeMSL), vs = num(s?.verticalSpeed), hdg = num(s?.heading);
    this._set('ias', c.ias.v, ias === null ? '—' : String(Math.max(0, Math.round(ias * KT))));
    this._set('alt', c.alt.v, alt === null ? '—' : fmtInt(Math.round((alt * FTM) / 10) * 10));
    const fpm = vs === null ? null : Math.round((vs * FPM) / 10) * 10;
    this._set('vs', c.vs.v, fpm === null ? '—' : fpm === 0 ? '0' : `${fpm > 0 ? '+' : '−'}${fmtInt(Math.abs(fpm))}`);
    this._set('hdg', c.hdg.v, hdg === null ? '—' : `${String(Math.round(((hdg - MAG_VAR) % 360 + 360) % 360) || 360).padStart(3, '0')}°`);
    const thr = avg(s?.throttle) ?? num(pl?.controls?.throttle);
    this._set('thr', c.thr.v, thr === null ? '—' : `${Math.round(thr * 100)}%`);
    const tf = Math.max(0, Math.min(1, thr ?? 0));
    if (this.cache.get('thrw') !== tf) { this.cache.set('thrw', tf); this.thrBar.firstChild.style.transform = `scaleX(${tf.toFixed(3)})`; }
    this._cls('ab', this.pill.ab, 'on', !!s?.afterburner);
    this._set('flaps', c.flaps.v, flapsLabel(pl?.id || pl?.type?.id, num(s?.flapsCmd) ?? num(s?.flapsPos)));
    const gpos = num(s?.gearPos), fixed = pl?.type?.id === 'c172p' || pl?.id === 'c172p';
    let gear = '—', gcls = '';
    if (fixed) { gear = t('hud.fixed'); gcls = 'dim'; }
    else if (gpos !== null && gpos > 0.02 && gpos < 0.98) { gear = t('hud.transit'); gcls = 'warn'; }
    else if (s && (s.gearDown !== undefined || gpos !== null)) { const down = gpos !== null ? gpos >= 0.98 : !!s.gearDown; gear = t(down ? 'hud.down' : 'hud.up'); gcls = down ? 'ok' : ''; }
    this._set('gear', c.gear.v, gear);
    for (const k of ['ok', 'warn', 'dim']) this._cls('gear', c.gear.el, k, gcls === k);
    this._cls('pb', this.pill.pb, 'on', !!s?.parkingBrake);
    this._cls('br', this.pill.br, 'on', !s?.parkingBrake && (num(s?.brakes) ?? 0) > 0.1);
    this._cls('sb', this.pill.sb, 'on', (num(s?.speedbrake) ?? 0) > 0.05);
    const ap = !!(s?.autopilot ?? pl?.autopilot?.engaged ?? pl?.autopilot?.enabled ?? pl?.controls?.autopilot);
    this._cls('ap', this.pill.ap, 'on', ap);
    this._cls('stall', this.pill.stall, 'on', !!s?.stallWarning);
    this._cls('paused', this.pill.paused, 'on', !!e.time.paused);
    this._set('time', c.time.v, fmtTime(e.env?.timeOfDay ?? 12));
    const ts = e.time.timeScale ?? 1, flow = e.settings.get('timeFlow') ?? 1;
    this._set('rate', this.rate, ts !== 1 ? ` ×${ts}` : flow === 0 ? ' ■' : flow > 1 ? ` ▸×${flow}` : '');
    this._cls('vsc', c.vs.el, 'warn', fpm !== null && s?.onGround === false && (num(s?.altitudeAGL) ?? 999) < 150 && fpm < -1000);
  }
  relocalize() { this.cache.clear(); }
}

/** Compact G1000-style PFD on a 2D canvas: attitude + speed/altitude tapes + heading. ~30 Hz. */
class MiniPfd {
  constructor() {
    this.canvas = h('canvas.hx-pfd-canvas');
    this.el = h('div.hx-pfd.hx-glass', this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.visible = false; this.acc = 1; this.w = 0; this.hh = 0;
  }
  setVisible(v) { if (v !== this.visible) { this.visible = v; this.el.classList.toggle('on', v); } }
  update(dt, s) {
    this.acc += dt; if (this.acc < 1 / 30) return; this.acc = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1), cw = this.el.clientWidth || 280, ch = this.el.clientHeight || 160;
    if (this.w !== Math.round(cw * dpr) || this.hh !== Math.round(ch * dpr)) { this.w = this.canvas.width = Math.round(cw * dpr); this.hh = this.canvas.height = Math.round(ch * dpr); }
    const g = this.ctx; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, cw, ch);
    const pitch = num(s.pitch) ?? 0, roll = num(s.roll) ?? 0, ias = (num(s.ias) ?? 0) * KT, alt = (num(s.altitudeMSL) ?? 0) * FTM;
    const hdg = (((num(s.heading) ?? 0) - MAG_VAR) % 360 + 360) % 360, vs = (num(s.verticalSpeed) ?? 0) * FPM;
    const tapeW = 46, altW = 58, ax = tapeW + 6, aw = cw - tapeW - altW - 12, ay = 6, ah = ch - 30, cx = ax + aw / 2, cy = ay + ah / 2;
    const pxDeg = ah / 40;                       // 40° of pitch visible
    // Attitude
    g.save(); roundRect(g, ax, ay, aw, ah, 6); g.clip();
    g.translate(cx, cy); g.rotate((-roll * Math.PI) / 180); g.translate(0, pitch * pxDeg);
    const R = Math.hypot(aw, ah);
    g.fillStyle = '#2f6fb3'; g.fillRect(-R, -R * 2, R * 2, R * 2);
    g.fillStyle = '#6b4a2b'; g.fillRect(-R, 0, R * 2, R * 2);
    g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-R, 0); g.lineTo(R, 0); g.stroke();
    g.lineWidth = 1; g.font = '600 9px system-ui, sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle';
    for (let p = -30; p <= 30; p += 5) {
      if (!p) continue;
      const y = -p * pxDeg, w = p % 10 === 0 ? 26 : 12;
      if (Math.abs(p - pitch) > 22) continue;
      g.beginPath(); g.moveTo(-w, y); g.lineTo(w, y); g.stroke();
      if (p % 10 === 0) { g.fillText(String(Math.abs(p)), w + 4, y); }
    }
    g.restore();
    // Roll scale + pointer
    g.save(); g.translate(cx, cy); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.2;
    const rr = Math.min(aw, ah) * 0.46;
    for (const a of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) {
      const r = (a - 90) * Math.PI / 180, l = a % 30 === 0 ? 7 : 4;
      g.beginPath(); g.moveTo(Math.cos(r) * rr, Math.sin(r) * rr); g.lineTo(Math.cos(r) * (rr + l), Math.sin(r) * (rr + l)); g.stroke();
    }
    g.rotate((-roll * Math.PI) / 180); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -rr + 1); g.lineTo(-5, -rr + 9); g.lineTo(5, -rr + 9); g.closePath(); g.fill();
    g.restore();
    // Aircraft symbol
    g.strokeStyle = '#ffd24a'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - 34, cy); g.lineTo(cx - 12, cy); g.lineTo(cx - 6, cy + 6); g.moveTo(cx + 34, cy); g.lineTo(cx + 12, cy); g.lineTo(cx + 6, cy + 6); g.stroke();
    g.fillStyle = '#ffd24a'; g.fillRect(cx - 2, cy - 2, 4, 4);
    // Tapes
    tape(g, 4, ay, tapeW, ah, ias, 10, (v) => (v < 0 ? '' : String(v)), 'left');
    tape(g, cw - altW - 4, ay, altW, ah, alt, 100, (v) => fmtInt(v), 'right', vs);
    // Heading readout
    g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const hs = `${String(Math.round(hdg) || 360).padStart(3, '0')}°`;
    g.fillStyle = 'rgba(0,0,0,.55)'; roundRect(g, cx - 26, ch - 21, 52, 17, 4); g.fill();
    g.fillStyle = '#fff'; g.fillText(hs, cx, ch - 12.5);
  }
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function tape(g, x, y, w, hgt, value, step, fmt, side, trend) {
  g.save(); roundRect(g, x, y, w, hgt, 5); g.fillStyle = 'rgba(8,12,18,.55)'; g.fill(); g.clip();
  const cy = y + hgt / 2, pxU = side === 'left' ? 2.2 : 0.12;
  g.font = '600 10px system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,.85)'; g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1;
  g.textBaseline = 'middle'; g.textAlign = side === 'left' ? 'right' : 'left';
  const range = hgt / 2 / pxU, lo = Math.floor((value - range) / step) * step, hi = value + range;
  for (let v = lo; v <= hi; v += step) {
    const yy = cy - (v - value) * pxU;
    const major = Math.round(v / step) % 2 === 0;
    if (side === 'left') { g.beginPath(); g.moveTo(x + w - (major ? 8 : 4), yy); g.lineTo(x + w, yy); g.stroke(); if (major) g.fillText(fmt(Math.round(v)), x + w - 11, yy); }
    else { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + (major ? 8 : 4), yy); g.stroke(); if (major) g.fillText(fmt(Math.round(v)), x + 11, yy); }
  }
  if (trend !== undefined) { const ty = Math.max(-hgt / 2, Math.min(hgt / 2, -(trend / 10) * pxU * 0.6)); g.strokeStyle = '#ff5ad1'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 2, cy); g.lineTo(x + 2, cy + ty); g.stroke(); }
  g.restore();
  // value box
  const bw = w + 2, bh = 20, bx = x - 1;
  g.fillStyle = '#05080d'; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.2;
  roundRect(g, bx, cy - bh / 2, bw, bh, 4); g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.font = '700 12px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(side === 'left' ? String(Math.max(0, Math.round(value))) : fmtInt(Math.round(value / 10) * 10), bx + bw / 2, cy + 0.5);
}
