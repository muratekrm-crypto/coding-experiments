import { THREE, U } from '../engine.js';
import { clamp, wrapPi, DEG, KT, FT, MAG_VAR, damp } from '../core/geo.js';
import { LANDMARKS } from './places.js';
import { fmtDist } from './chart.js';

// Everything written over the view while flying. Plain DOM, moved with transforms.
const $ = id => document.getElementById(id), nf = new Intl.NumberFormat('tr-TR'), P = new THREE.Vector4(), M = new THREE.Matrix4();
const POINTS = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];
const ZONES = ['#card', '#read', '#mini', '#msg', '#warn', '#tape', '#hdg', '.tools', '#stick', '.touch .right', '#keys'];
const put = (el, s) => { if (el._t !== s) { el._t = s; el.textContent = s; } }, show = (el, on) => { if (el._v !== on) { el._v = on; el.hidden = !on; } };

export class Hud {
  constructor(game) {
    this.g = game; this.root = $('hud'); this.tape = $('tape'); this.tg = this.tape.getContext('2d'); this.r = { ias: $('r-ias'), alt: $('r-alt'), vs: $('r-vs'), thr: $('r-thr'), flap: $('r-flap'), iu: $('u-ias'), au: $('u-alt'), vu: $('u-vs') }; this.card = { el: $('card'), title: $('c-title'), text: $('c-text'), sub: $('c-sub'), bar: $('c-bar'), nd: $('c-needles') };
    this.msg = $('msg'); this.warn = $('warn'); this.mark = $('mark'); this.arrow = $('arrow'); this.labels = LANDMARKS.map(l => { const el = document.createElement('div'); el.className = 'label'; el.hidden = true; const b = document.createElement('b'), i = document.createElement('i'); b.textContent = l.name; el.append(b, i); $('marks').append(el); return { l, el, i, a: 0, seen: false }; }); this.li = 0; this.queue = []; this.mt = 0; this.k = 0; this.level = 2; this.gaz = $('gaz'); this.gf = $('gaz-f'); this.hintEl = $('keys');
  }
  // short message under the compass; kind: '', 'uyari', 'tehlike', 'iyi'
  say(text, kind = '', secs = 2.6) { this.msg.className = 'msg ' + kind; put(this.msg, text); show(this.msg, true); this.under(); this.mt = secs; }
  units(metric) { this.metric = metric; put(this.r.iu, metric ? 'km/sa' : 'knot'); put(this.r.au, metric ? 'metre' : 'feet'); put(this.r.vu, metric ? 'm/sn' : 'ft/dk'); }

  project(x, y, z) { const e = this.g.engine, c = e.pos, rx = x - c.x, rz = z - c.z; P.set(rx, y - c.y - (rx * rx + rz * rz) * U.uCurve.value, rz, 1).applyMatrix4(M); const w = P.w; return [P.x / Math.abs(w || 1e-6), P.y / Math.abs(w || 1e-6), w]; }
  clearLine(x, y, z) { const c = this.g.engine.pos, W = this.g.world; for (let i = 1; i < 22; i++) { const t = i / 22; if (W.ground(c.x + (x - c.x) * t, c.z + (z - c.z) * t) > c.y + (y - c.y) * t + 6) return false; } return true; }

  update(dt) {
    const g = this.g, f = g.f, m = this.metric, e = g.engine, W = this.root.clientWidth, H = this.root.clientHeight; if (this.mt > 0) { this.mt -= dt; if (this.mt <= 0) show(this.msg, false); }
    M.multiplyMatrices(e.cam.projectionMatrix, e.cam.matrixWorldInverse); const full = this.level > 1, some = this.level > 0; this.k += dt;
    // numbers settle ten times a second, faster is unreadable
    if (this.k > 0.09) {
      this.k = 0; const R = this.r, ias = Math.max(0, m ? f.ias * 1.852 : f.ias), alt = f.pos[1] / (m ? 1 : FT); put(R.ias, ias < (m ? 20 : 12) && f.onGround ? '0' : String(Math.round(ias))); put(R.alt, nf.format(Math.max(0, Math.round((alt - (m ? 1.3 : 4)) / (m ? 1 : 10)) * (m ? 1 : 10)))); const vs = m ? f.vs : f.vs / FT * 60; put(R.vs, m ? (Math.abs(vs) < 0.1 ? '0' : (vs > 0 ? '+' : '−') + Math.abs(vs).toFixed(1).replace('.', ',')) : (Math.abs(vs) < 25 ? '0' : (vs > 0 ? '+' : '−') + nf.format(Math.round(Math.abs(vs) / 50) * 50))); put(R.thr, '%' + Math.round(f.ctl.thr * 100)); put(R.flap, f.ctl.flap ? f.ctl.flap * 10 + '°' : 'kapalı');
      this.root.classList.toggle('low', !f.onGround && f.ias < 52); const C = g.run?.card ?? g.freeCard?.(); show(this.card.el, !!C && some); if (C) { put(this.card.title, C.title); put(this.card.text, C.text || ''); show(this.card.text, !!C.text); put(this.card.sub, C.sub || ''); show(this.card.sub, !!C.sub); show(this.card.bar, C.bar !== null && C.bar !== undefined); this.card.bar.firstElementChild.style.transform = `scaleX(${clamp(C.bar || 0, 0, 1)})`; this.card.el.classList.toggle('time', !!C.time); show(this.card.nd, !!C.needles); if (C.needles) { const [a, b] = C.needles, k = this.card.nd.children; k[0].style.transform = `translateX(${clamp(a, -1, 1) * 26}px)`; k[1].style.transform = `translateY(${b === null ? 0 : clamp(-b, -1, 1) * 26}px)`; } }
      let w = ''; const agl = f.agl ?? 99; if (f.horn > 0.35 && !f.onGround) w = 'Hız düşük: burnu indir'; else if (f.ias > 158) w = 'Çok hızlı: burnu kaldır, gazı kes'; else if (!f.onGround && f.vs < -6 && agl < -f.vs * 9 && agl > 4 && !g.landing) w = 'Yere yaklaşıyorsun: kaldır'; put(this.warn, w || ' '); show(this.warn, !!w); show($('ap-on'), f.ap.on); if (this.gf) this.gf.style.transform = `scaleY(${f.ctl.thr})`; this.gaz.style.setProperty('--v', f.ctl.thr); show($('fren'), f.onGround); $('ap').classList.toggle('on', f.ap.on);
    }
    const pit = g.rig.mode === 'kokpit'; if (this.pit !== pit) { this.pit = pit; this.root.classList.toggle('pit', pit); }
    if (some) this.compass(f, W); show(this.tape, some); this.marker(dt, W, H); this.names(full && g.showLabels && !g.run?.gt, W, H, dt);
  }
  compass(f, W) {
    const c = this.tape, g = this.tg, d = Math.min(window.devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight; if (!w) return; if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); const hd = (f.hdg - MAG_VAR) / DEG, k = w / 100; g.textAlign = 'center'; g.shadowColor = 'rgba(10,20,30,.75)'; g.shadowBlur = 3; g.shadowOffsetY = 0.5;
    const a0 = Math.ceil((hd - 50) / 5) * 5; for (let a = a0; a < hd + 50; a += 5) { const x = w / 2 + (a - hd) * k, ed = clamp(1 - Math.abs(x - w / 2) / (w / 2), 0, 1), n = ((a % 360) + 360) % 360; g.globalAlpha = Math.min(1, ed * 3); g.fillStyle = '#fff'; const big = n % 45 === 0, mid = n % 10 === 0; g.fillRect(x - 0.6, h - (mid ? 9 : 5), 1.3, mid ? 9 : 5); if (big) { g.font = '700 16px "Barlow Semi Condensed", Barlow, Arial, sans-serif'; g.fillText(POINTS[n / 45], x, h - 14); } else if (n % 30 === 0) { g.font = '500 13px "Barlow Semi Condensed", Barlow, Arial, sans-serif'; g.fillText(String(n), x, h - 14); } }
    g.globalAlpha = 1; const mk = this.g.markerNow; if (mk) { const b = wrapPi(Math.atan2(mk.x - f.pos[0], -(mk.z - f.pos[2])) - f.hdg) / DEG, x = clamp(w / 2 + b * k, 7, w - 7); g.fillStyle = '#ff7a3d'; g.beginPath(); g.moveTo(x, h - 1); g.lineTo(x - 6, h - 11); g.lineTo(x + 6, h - 11); g.fill(); } g.shadowBlur = 0; put($('hdg'), String(((Math.round(hd) % 360) + 360) % 360 || 360).padStart(3, '0') + '°');
  }
  marker(dt, W, H) {
    const g = this.g, f = g.f, m = g.markerNow; show(this.mark, !!m && this.level > 0); if (!m || !this.level) { show(this.arrow, false); this.keep = null; return; } const [x, y, w] = this.project(m.x, m.y, m.z), top = this.floor || 96, bot = H - (g.input.touch ? 190 : 120), inb = w > 0 && Math.abs(x) < 0.94 && y < 1 && y > -1; let px = (x * 0.5 + 0.5) * W, py = (0.5 - y * 0.5) * H; show(this.arrow, !inb);
    if (!inb) { let ax = x, ay = y; if (w < 0) { const b = wrapPi(Math.atan2(m.x - f.pos[0], -(m.z - f.pos[2])) - f.hdg); ax = Math.sign(b || 1) * 2; ay = -0.1; } const cx = W / 2, cy = (top + bot) / 2, dx = ax * W, dy = -ay * H, s = Math.min((W / 2 - 46) / Math.abs(dx || 1e-3), ((bot - top) / 2) / Math.abs(dy || 1e-3)); px = cx + dx * s; py = cy + dy * s; this.arrow.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) rotate(${(Math.atan2(dy, dx) / DEG).toFixed(0)}deg)`; }
    py = clamp(py, top, bot); const mw = m.name.length * 4.6 + 12, up = !!m.up && !this.zones?.some(q => q[0] < px + mw && q[2] > px - mw && q[1] < py && q[3] > py - 66); this.keep = up ? [px - mw, py - 66, px + mw, py + 4] : [px - mw, py - 18, px + mw, py + 58]; this.mark.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`; this.mark.classList.toggle('edge', !inb); this.mark.classList.toggle('up', up); const d = Math.hypot(m.x - f.pos[0], m.z - f.pos[2]); put(this.mark.children[1], m.name); put(this.mark.children[2], fmtDist(d, this.metric)); void dt;
  }
  // in tall narrow windows card and strip sit in the middle column, so messages and the target marker start below them
  under() {
    const low = s => { const el = this.root.querySelector(s); return el.hidden ? 0 : el.getBoundingClientRect().bottom; }, tall = innerWidth <= 560 || (innerWidth <= 760 && innerHeight > innerWidth), b = Math.max(low('#card'), low('#read'));
    this.floor = tall ? b + (this.msg.hidden ? 34 : 66) : 96; const gap = Math.round(Math.max(12, b + 12 - low('#hdg'))); if (gap !== this.gap) { this.gap = gap; this.root.style.setProperty('--mt', gap + 'px'); }
  }
  names(on, W, H, dt) {
    if (!this.zones || (this.zk += dt) > 0.4) { this.zk = 0; this.under(); this.zones = ZONES.map(s => this.root.querySelector(s)).filter(el => el && !el.hidden).map(el => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }).filter(r => r[2] > r[0] + 1); }
    const g = this.g, c = g.engine.pos, mk = g.markerNow, used = [], hit = (r, x, y, w) => x + w > r[0] && x - w < r[2] && y > r[1] && y - 42 < r[3]; const it = this.labels[this.li = (this.li + 1) % this.labels.length]; it.seen = this.clearLine(it.l.x, it.l.y, it.l.z);
    for (const q of this.labels) { const l = q.l, d = Math.hypot(l.x - c.x, l.z - c.z); let a = on && q.seen && d < l.r && d > 250 && !(mk && Math.hypot(mk.x - l.x, mk.z - l.z) < 500) ? Math.min(1, (l.r - d) / (l.r * 0.15)) : 0, x = 0, y = 0; if (a > 0) { const p = this.project(l.x, l.y, l.z); if (p[2] <= 0 || Math.abs(p[0]) > 0.97 || p[1] > 0.86 || p[1] < -0.6) a = 0; else { x = (p[0] * 0.5 + 0.5) * W; y = (0.5 - p[1] * 0.5) * H; const w = l.name.length * 4 + 14; if (used.some(u => Math.abs(u[0] - x) < u[2] + w && Math.abs(u[1] - y) < 44) || this.zones.some(r => hit(r, x, y, w)) || (this.keep && hit(this.keep, x, y, w))) a = 0; else used.push([x, y, w]); } } q.a = a > 0 ? damp(q.a, a, 7, dt) : damp(q.a, 0, 14, dt); const vis = q.a > 0.03; if (q.el._v !== vis) { q.el._v = vis; q.el.hidden = !vis; } if (vis) { if (a > 0) q.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; q.el.style.opacity = q.a.toFixed(2); if (a > 0) put(q.i, fmtDist(d, this.metric)); } }
  }
}
