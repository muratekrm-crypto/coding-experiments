import { Engine, THREE, U } from '../engine.js';
import { buildWorld } from '../world/world.js';
import { PlaneModel } from '../aircraft/model.js';
import { Flight, rot, attitude } from '../sim/flight.js';
import { Rig, VIEWS } from './camera.js';
import { Input } from './input.js';
import { Air, WEATHER } from './weather.js';
import { Sound } from './audio.js';
import { Puffs, Rain } from './effects.js';
import { Hud } from './hud.js';
import { Menu } from './menu.js';
import { Chart, fmtDist } from './chart.js';
import { STARTS } from './places.js';
import { MISSIONS, ils, judge, softness, onRunway } from './missions.js';
import { store } from './store.js';
import { clamp, wrapPi, DEG, FT, KT, damp } from '../core/geo.js';
import { abs } from '../core/worker.js';
import { load } from '../core/net.js';
import { Tuner, choose, WORLD } from '../core/quality.js';

const $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms)), nextFrame = () => new Promise(requestAnimationFrame);
const HITS = [[0, 0, -2.3], [0, 0.6, 5], [-5.3, 0.95, 0], [5.3, 0.95, 0], [0, 0.9, 0]], CRASH = { bina: 'Binaya çarptın', 'köprü': 'Köprüye çarptın', gemi: 'Gemiye çarptın', 'yolcu uçağı': 'Yolcu uçağına çarptın', 'vinç': 'Liman vincine çarptın', direk: 'Direğe çarptın', hat: 'Elektrik hattına takıldın', tank: 'Tanka çarptın' };
const nf = new Intl.NumberFormat('tr-TR'), Q1 = new THREE.Quaternion();

class Game {
  constructor() { this.state = 'boot'; this.sound = new Sound(); this.hour = 10.2; this.weather = 'acik'; this.over = null; this.time = 0; this.mission = null; this.run = null; this.target = null; this.markerNow = null; this.trail = []; this.vit = { on: false, a: 0 }; this.perf = new Tuner((k, d) => { const e = this.engine; e.dyn = k; if (e.d !== d) e.detail(d); }); }
  get flying() { return this.state === 'fly'; }
  get live() { return this.state === 'fly'; }
  get metric() { return store.get('units') === 'metrik'; }

  // ---- loading ------------------------------------------------------------------
  async boot() {
    const bar = $('load-b'), txt = $('load-t'); let shown = 0; const chart = await this.loadImage('data/chart.webp').catch(() => null); this.chartImg = chart; const lc = new Chart($('load-c'), chart), path = [[3300, 17900], [5600, 15200], [7600, 10600], [6500, 4300], [4100, -1500], [900, -4350], [-2800, -4750], [-5159, -4412]], len = [0]; for (let i = 1; i < path.length; i++) len.push(len[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    const at = k => { const s = k * len[len.length - 1]; let i = 1; while (i < len.length - 1 && len[i] < s) i++; const f = (s - len[i - 1]) / (len[i] - len[i - 1]), a = path[i - 1], b = path[i]; return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, hdg: Math.atan2(b[0] - a[0], -(b[1] - a[1])), i }; };
    const paint = k => { const p = at(k); lc.cx = 1200; lc.cz = 6000; lc.span = 34000; if (lc.size()) lc.limit(); lc.plane = p; lc.trail = [...path.slice(0, p.i).flat(), p.x, p.z]; lc.draw(); }; const step = (k, label) => { shown = Math.max(shown, k); bar.style.transform = `scaleX(${shown})`; if (label) txt.textContent = label; paint(shown); }; this.loadStep = step; document.fonts?.ready.then(() => { if (this.state === 'boot') paint(shown); }); step(0.03, 'Arazi yükleniyor');
    const url = new URLSearchParams(location.search), q = url.get('q') || store.get('quality');
    const e = this.engine = new Engine($('view'), q, store.get('tuned'), this.alive()); if (url.get('scale')) { e.q.scale = +url.get('scale'); this.fixed = true; } else { e.resize(); this.perf.plan(e.full, e.can.now * 1e6, e.can); this.perf.stuck = () => this.pace(); e.onsize = () => this.perf.fit(e.full); } $('view').addEventListener('webglcontextlost', ev => { ev.preventDefault(); if (!document.hidden && performance.now() - this.since > 10000) this.weaker(); this.fatal('Ekran kartı bağlantısı koptu. Sayfayı yenileyince oyun yeniden açılır.'); }); this.pace(24);
    const names = { Arazi: 'Arazi yükleniyor', 'Şehir': 'Şehir kuruluyor' }; await e.load((k, l) => step(0.03 + 0.42 * k, names[l] || l)); await nextFrame(); let n = 0; const W = { 'Köprüler': 'Köprüler geriliyor', 'Simge yapılar': 'Kuleler dikiliyor', 'Havaalanları': 'Pist çizgileri boyanıyor', Trafik: 'Trafik salınıyor', Yollar: 'Sokak lambaları takılıyor' }; await buildWorld(e, l => step(0.45 + 0.04 * ++n, W[l])); this.world = e.world; await nextFrame();
    const w = this.world; this.air = new Air(e); const f = this.f = new Flight({ ground: w.surface, water: (x, z, y) => w.surface(x, z, y) < 0.4 && w.ground(x, z) < 0.4, wind: (x, y, z, o) => this.air.wind(x, y, z, o), soft: (x, z) => !this.paved(x, z) }); try { await Promise.race([Promise.all(['600 20px "Barlow Semi Condensed"', '700 20px "Barlow Condensed"'].map(f => document.fonts.load(f, 'ABÇĞİ 0123'))), wait(1500)]); } catch { } // the gauges are painted with these
    this.model = e.add(new PlaneModel(e, w)); this.rig = new Rig(e, this.model); this.puffs = new Puffs(e); this.rain = new Rain(e); w.jets.player = f;
    if (chart) { const t = new THREE.Texture(chart); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; this.model.gauges.u.tChart.value = t; } step(0.7, 'Uçak hangardan çıkıyor'); await nextFrame();
    this.hud = new Hud(this); this.input = new Input(this); this.menu = new Menu(this); this.menu.chartReady(chart); this.mini = new Chart($('mini-c'), chart, { mini: true }); this.mini.runways = w.airports.runways; this.big = new Chart($('big-c'), chart, { interactive: true, pick: (x, z) => { this.setTarget({ x, z, name: 'Hedef' }); this.big.draw(); } }); this.big.runways = w.airports.runways; this.bind(); this.applySettings();
    this.setWeather('acik'); this.setHour(this.hour); this.place(STARTS[0].orbit); this.state = 'warm'; e.warm = true; this.last = performance.now(); requestAnimationFrame(t => this.loop(t)); const t0 = performance.now(); let most = 1;
    while (performance.now() - t0 < (e.clip.bare ? 90000 : 25000)) { await wait(120); const b = e.busy(); most = Math.max(most, b); step(0.72 + 0.27 * (1 - b / most), 'Körfez beliriyor'); if (!b && performance.now() - t0 > 900) break; } step(1, 'Hazır'); await wait(150); e.warm = false; this.state = 'menu'; this.menu.open('serbest'); this.frameMenu(); $('load').classList.add('gone'); setTimeout(() => $('load').remove(), 900); this.perf.n = 0; this.restore();
  }
  loadImage(u) { return load(abs(u), 3).then(r => r.blob()).then(b => createImageBitmap(b)); }
  // A page that ends without a goodbye and is opened again at once was most likely stopped for its memory. While the game is in
  // view it leaves a mark every few seconds; a fresh one at the start means just that, and the game then asks for less for three days.
  alive() {
    if (Date.now() - (store.get('alive') || 0) < 20000) this.weaker(); const mark = () => { if (!document.hidden && this.state !== 'dead') store.set('alive', Date.now()); }, bye = () => store.set('alive', 0); this.since = performance.now(); mark(); setInterval(mark, 4000);
    addEventListener('pagehide', bye); addEventListener('pageshow', mark); document.addEventListener('visibilitychange', () => { this.since = performance.now(); if (document.hidden) bye(); else mark(); }); return this.fragile;
  }
  get fragile() { const f = store.get('fragile'); return f && Date.now() - f.t < 2592e5 ? f.n : 0; }
  weaker() { store.set('fragile', { t: Date.now(), n: this.fragile + 1 }); }
  fatal(msg) { this.state = 'dead'; store.set('alive', 0); let l = $('load'); if (!l) { l = document.createElement('div'); l.id = 'load'; l.className = 'load'; document.body.append(l); } l.classList.remove('gone'); l.innerHTML = '<div class="load-box"><h1>Körfez Pilotu</h1><p></p><button type="button" class="btn main">Yenile</button></div>'; l.querySelector('p').textContent = msg; l.querySelector('button').onclick = () => location.reload(); }
  paved(x, z) { for (const r of this.world.airports.runways) { const [s, t] = onRunway(r, x, z); if (s > -120 && s < r.len + 120 && Math.abs(t) < r.w / 2 + 6) return true; if (Math.abs(s - r.len / 2) < r.len / 2 + 900 && Math.abs(t) < 1400) return true; } return false; }

  bind() {
    document.addEventListener('click', e => { const b = e.target.closest('[data-cmd]'); if (b) { this.command(b.dataset.cmd); b.blur(); } }); $('mini').addEventListener('click', () => { this.command('map'); $('mini').blur(); }); $('big-x').addEventListener('click', () => this.command('map')); $('big-clear').addEventListener('click', () => { this.setTarget(null); this.big.draw(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.flying) this.pause(); if (document.hidden) this.sound.ctx?.suspend?.(); else { this.sound.ctx?.resume?.(); this.last = performance.now(); } }); addEventListener('resize', () => { if (this.state === 'map') this.big.draw(); if (this.state === 'menu') { this.menu.chart?.draw(); this.frameMenu(); } if (this.state === 'result') this.frameMenu('.sheet .box'); });
    addEventListener('pointerdown', () => { if (this.sound.ctx) this.sound.ctx.resume?.(); }, { passive: true });
  }
  frameMenu(sel = '.panel') { const p = document.querySelector(sel); if (!p || !this.rig) return; const r = p.getBoundingClientRect(), W = innerWidth, H = innerHeight; if (!r.width) return; this.rig.free = r.width > W * 0.8 ? [0, clamp(1 - r.top / H, 0, 0.9)] : [clamp(r.right / W, 0, 0.7), 0]; }
  applySettings() { this.hud.units(this.metric); this.showLabels = store.get('labels'); document.body.classList.toggle('mouse', !!store.get('mouse') && !this.input.touch); }
  reload() { try { location.reload(); } catch { /* host refused */ } }

  // ---- sky ----------------------------------------------------------------------
  setHour(h) { this.hour = h; this.engine.setTime(h); }
  setWeather(k, over = null) { this.weather = k; this.over = over; this.air.set(k, over || {}); this.rain.target = WEATHER[k].rain ? 1 : 0; }

  // ---- the show flight behind the menu --------------------------------------------
  place(o) { this.vit = { on: true, o, a: o.a, t: Math.random() * 40 }; this.rig.set('tur'); this.rig.first = true; this.model.pilot = true; this.engine.pipe.snap = 4; }
  showPlace(o) { if (this.state !== 'menu' || this.vit.o === o) return; this.veil(() => this.place(o), 1800); }
  async veil(fn, max = 3500, pace = false) { // hides the jump while the new place loads
    const id = this.veilId = (this.veilId || 0) + 1, v = $('fade'); v.classList.add('on'); await wait(230); if (pace) await this.pace(); if (id !== this.veilId) return false; fn(); this.engine.warm = true; const t = performance.now(); await wait(160); while (performance.now() - t < max && this.engine.busy() && id === this.veilId) await wait(80); if (id !== this.veilId) return false; this.engine.warm = false; this.engine.pipe.snap = 3; v.classList.remove('on'); return true;
  }
  vitrin(dt) {
    const V = this.vit, o = V.o, f = this.f, v = 52; V.t += dt; V.a += v / o.r * dt; const x = o.x + Math.sin(V.a) * o.r, z = o.z - Math.cos(V.a) * o.r; const want = Math.max(o.h, this.world.ground(x, z) + 160, this.engine.city.topAt(x, z, 1e4) + 90); V.y = V.y === undefined ? want : damp(V.y, want, 0.5, dt); const hd = V.a + Math.PI / 2, b = Math.atan(v * v / (9.81 * o.r));
    f.pos = [x, V.y, z]; f.q = attitude(hd, 0.035, b); f.vel = [Math.sin(hd) * v, 0, -Math.cos(hd) * v]; f.w = [0, 0, 0]; f.rpm = 2350; f.tas = v; f.flap = 0; f.d.a = f.d.e = f.d.r = 0; f.agl = V.y - this.world.ground(x, z); f.crashed = null; f.onGround = false; f.telemetry(0); f.horn = 0; f.wheelC = [0, 0, 0];
    this.rig.show = { cx: o.x, cz: o.z, t: V.t };
  }

  // ---- flights ----------------------------------------------------------------------
  async play({ mission = null, start = null }) {
    this.sound.start(); this.last = performance.now(); this.menu.closeSheet(); this.menu.close(); this.opts = { mission, start }; this.run?.dispose?.(); this.run = null; this.wreck = null; this.state = 'wait'; $('hud').hidden = true;
    const ok = await this.veil(() => {
      this.vit.on = false; this.mission = mission; this.model.pilot = true; if (mission) { this.setWeather(mission.weather, mission.over); this.setHour(mission.hour); this.run = mission.make(this); } const s = mission ? this.run.start : start, r = s.rwy ? (Array.isArray(s.rwy) ? this.world.airports.find(...s.rwy) : s.rwy) : null, at = s.at || s; this.target = null; this.trail = []; this.time = 0; this.puffs.clear(); this.puffs.burn = null; this.landing = !!(mission && this.run.r && !this.run.steps); this.sunk = 0;
      const f = this.f; f.easy = mission?.easy ? true : store.get('easy'); f.fuel = 150; if (r) f.reset({ x: r.x + r.dx * 45, z: r.z + r.dz * 45, y: r.elev + 1.3, hdg: r.hdg, ground: true, throttle: 0 }); else f.reset({ ...at, hdg: Math.abs(at.hdg) > 7 ? at.hdg * DEG : at.hdg }); if (!r && !f.easy) this.trimFor(); const night = U.uNight.value > 0.2; this.model.lights.land = night || this.landing; this.air.t = 0; this.air.agl = f.agl ?? 0; this.rig.set(r && !mission ? 'takip' : mission?.view || 'takip'); this.rig.first = true; this.model.pose(f, 0); this.hud.level = 2; this.markerNow = this.run?.marker || null; this.input.x = this.input.y = this.input.r = 0; this.input.k.clear(); const m = this.mini; m.route = this.run?.route || null; m.trail = null;
    }, 5000, true); if (!ok) return; this.state = 'fly'; $('hud').hidden = false; this.last = performance.now(); if (mission) this.hud.say(mission.name, '', 2.2); else this.hud.say(start.name, '', 2); if (!store.get('helped')) this.help(); this.perf.n = 0;
  }
  // finds hands-off trim for realistic mode by letting the assistant fly for a moment
  trimFor() { const f = this.f, p = [...f.pos], v = [...f.vel], q = [...f.q]; const thr = f.ctl.thr, tu = f.turb; f.turb = 0; f.easy = true; for (let i = 0; i < 360; i++) f.step(f.dt); const e = f.d.e, P = f.pitch; f.easy = false; f.turb = tu; f.pos = p; f.vel = v; f.q = q; f.w = [0, 0, 0]; if (Math.abs(f.bank) < 0.1) f.q = attitude(f.hdg, P, 0); f.ctl.thr = thr; f.ctl.trim = clamp(e / 0.5, -1, 1); f.events.length = 0; f.crashed = null; f.telemetry(0); }
  help() {
    store.set('helped', true); const el = $('keys'), T = this.input.touch, rows = T ? [['Sol çubuk', 'yön'], ['Sağ kol', 'gaz'], ['Göz', 'görünüm']] : [['W S', 'burun'], ['A D', 'yatış'], ['R F', 'gaz'], ['X Z', 'flap'], ['C', 'görünüm'], ['M', 'harita'], ['P', 'duraklat']]; el.replaceChildren(...rows.map(([k, v]) => { const s = document.createElement('span'), b = document.createElement('b'); b.textContent = k; s.append(b, ' ' + v); return s; })); el.hidden = false; clearTimeout(this.helpT); this.helpT = setTimeout(() => { el.hidden = true; }, 16000);
  }
  restart() { this.play(this.opts); }
  keepFlying() { this.menu.closeSheet(); this.run?.dispose?.(); this.run = null; this.mission = null; this.landing = false; this.mini.route = null; this.markerNow = null; this.state = 'fly'; $('hud').hidden = false; this.last = performance.now(); }
  toMenu() { this.wreck = null; this.menu.closeSheet(); $('hud').hidden = true; $('keys').hidden = true; this.run?.dispose?.(); this.run = null; this.state = 'wait'; const m = this.mission; this.mission = null; this.markerNow = null; this.veil(() => { this.f.crashed = null; this.puffs.clear(); this.puffs.burn = null; this.place(m ? m.orbit : this.menu.start.orbit); this.state = 'menu'; this.menu.open(m ? 'gorev' : 'serbest'); this.frameMenu(); }, 2600); }
  pause() { if (this.state !== 'fly') return; this.state = 'pause'; this.input.k.clear(); this.menu.pause(); }
  resume() { if (this.state !== 'pause') return; this.menu.closeSheet(); this.state = 'fly'; this.last = performance.now(); this.sound.start(); }
  finish(r) { if (this.state !== 'fly') return; const m = this.mission; if (m && r.medal && r.value !== undefined && !r.fail) r.record = store.record(m.id, r.value, r.medal, !!r.low) && m.id !== 'ilk'; this.state = 'result'; this.markerNow = null; $('keys').hidden = true; if (r.medal) this.sound.play('win'); if (this.landing && this.f.onGround) this.rig.set('son'); this.menu.result(r); this.frameMenu('.sheet .box'); }

  setTarget(t) { this.target = t; $('big-clear').hidden = !t; $('big-t').textContent = t ? `Hedef ${fmtDist(Math.hypot(t.x - this.f.pos[0], t.z - this.f.pos[2]), this.metric)} uzakta. Otomatik pilot oraya döner.` : 'Haritada bir yere dokun, hedef olsun.'; this.big.target = this.mini.target = t; }
  command(c) {
    const f = this.f, h = this.hud; if (c === 'pause') { if (this.state === 'pause') this.resume(); else if (this.state === 'map') this.command('map'); else this.pause(); return; }
    if (c === 'map') { if (this.state === 'fly') { this.state = 'map'; $('big').hidden = false; const b = this.big; b.plane = { x: f.pos[0], z: f.pos[2], hdg: f.hdg }; b.trail = this.trail; b.route = this.run?.route || null; b.cx = f.pos[0]; b.cz = f.pos[2]; b.span = 22000; if (b.size()) b.limit(); this.setTarget(this.target); b.draw(); } else if (this.state === 'map') { $('big').hidden = true; this.state = 'fly'; this.last = performance.now(); } return; }
    if (!this.flying) return; const lever = (n, a) => { const v = clamp(f.ctl.flap + n, 0, 3); if (v === f.ctl.flap) return; if (n > 0 && f.ias > 112) { h.say('Flap için çok hızlısın', 'uyari'); return; } f.ctl.flap = v; this.sound.play('lever'); h.say(v ? `Flap ${v * 10}°` : 'Flap kapalı', '', 1.3); void a; };
    if (c === 'flapDn') lever(1); else if (c === 'flapUp') lever(-1); else if (c === 'view') { h.say(this.rig.next(), '', 1.2); this.run?.onView?.(); } else if (/^v\d/.test(c)) { this.rig.set(VIEWS[+c[1]][0]); this.run?.onView?.(); } else if (c === 'hud') { h.level = (h.level + 2) % 3; this.hudLevel(); } else if (c === 'light') { this.model.lights.land = !this.model.lights.land; this.sound.play('lever'); h.say(this.model.lights.land ? 'İniş ışığı açık' : 'İniş ışığı kapalı', '', 1.3); }
    else if (c === 'labels') { store.set('labels', !store.get('labels')); this.applySettings(); h.say(this.showLabels ? 'Yer adları açık' : 'Yer adları kapalı', '', 1.3); } else if (c === 'mouse') { store.set('mouse', !store.get('mouse')); this.applySettings(); h.say(store.get('mouse') ? 'Fareyle uçuş açık' : 'Fareyle uçuş kapalı'); } else if (c === 'restart') this.restart();
    else if (c === 'ap') { if (f.ap.on) { f.ap.on = false; h.say('Otomatik pilot kapandı', '', 1.6); } else if (f.onGround || (f.agl ?? 0) < 45) h.say('Otomatik pilot için biraz yüksel', 'uyari'); else if (f.failed) h.say('Motor yok: otomatik pilot açılmaz', 'uyari'); else { f.ap.on = true; f.ap.alt = Math.max(f.pos[1], this.world.ground(f.pos[0], f.pos[2]) + 90); f.ap.hdg = f.hdg; if (f.ctl.thr < 0.55) f.ctl.thr = 0.7; h.say(this.guide() ? 'Otomatik pilot işarete uçuyor' : 'Otomatik pilot açık', 'iyi', 2); } } else if (c === 'apOff') { f.ap.on = false; h.say('Otomatik pilot kapandı', '', 1.6); }
  }
  hudLevel() { $('hud').classList.toggle('bare', this.hud.level === 0); $('hud').classList.toggle('some', this.hud.level === 1); }
  guide() { return this.target || (this.run && !this.landing && !this.run.gt ? this.run.marker : null); }

  // ---- every frame ---------------------------------------------------------------------
  events() {
    const f = this.f; for (const ev of f.events.splice(0)) {
      if (ev.type === 'touch') { const k = clamp(ev.vs / 2, 0.25, 1.2); if (ev.speed > 12) { this.sound.play('tyre', k); for (const p of [[-1.27, -1.42, 0.5], [1.27, -1.42, 0.5]]) { const v = rot(f.q, p); this.puffs.tyre(f.pos[0] + v[0], this.world.surface(f.pos[0] + v[0], f.pos[2] + v[2], f.pos[1]) + 0.05, f.pos[2] + v[2], k); } this.rig.shake = Math.max(this.rig.shake, ev.vs * 0.35); } this.run?.event?.(ev); if (!this.landing && ev.speed > 14) { let best = null; for (const r of this.world.airports.runways) { const [s, t] = onRunway(r, ev.x, ev.z); if (s > -10 && s < r.len && Math.abs(t) < r.w / 2 + 2 && Math.abs(wrapPi(ev.hdg - r.hdg)) < 1) best = r; } const v = ev.vs / FT * 60; this.hud.say(best ? `Pist ${best.id}: ${softness(v)}, ${nf.format(Math.round(v))} ft/dk` : `Teker yerde: ${softness(v)}`, v < 300 ? 'iyi' : 'uyari', 4); void judge; } }
      else if (ev.type === 'crash') this.crash(ev);
    }
  }
  crash(ev) { if (this.state !== 'fly') return; const wet = /Suya/.test(ev.why), f = this.f, soft = wet && ev.speed < 33 && Math.abs(f.vel[1]) < 3.2 && Math.abs(f.bank) < 0.3; this.sound.play(wet ? 'splash' : 'crash'); if (wet) this.puffs.splash(ev.x, ev.z, ev.speed); else this.puffs.fire(ev.x, ev.y, ev.z, ev.speed); const R = this.rig, S = R.spot, n = Math.max(1, Math.hypot(...f.vel)); if (R.mode === 'takip' || R.mode === 'gecis') S.copy(this.engine.pos); else S.set(f.pos[0] - f.vel[0] / n * 15, f.pos[1] - f.vel[1] / n * 15 + 3, f.pos[2] - f.vel[2] / n * 15); S.y = Math.max(S.y + 1.5, this.world.surface(S.x, S.z, S.y) + 2.5); R.free = null; R.set('kaza'); R.shake = 1.2; this.state = 'crash'; const k = wet ? 0.35 : /Yere|sert/.test(ev.why) ? 0.6 : /Gövde/.test(ev.why) ? 0.9 : -0.14; this.wreck = { t: 0, s: 0, wet, soft, why: ev.why, v: f.vel.map(a => a * k), q: new THREE.Quaternion(...f.q), hdg: f.hdg, lean: clamp(f.bank, -0.35, 0.35) * (soft ? 0.2 : 0.6), spin: [(Math.random() - 0.7) * 1.4, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 2.2], down: false }; f.vel = [0, 0, 0]; f.rpm = 0; f.tas = 0; $('keys').hidden = true; $('hud').classList.add('away'); }
  // what is left after an impact: it floats, slides or falls
  drift(dt) {
    const w = this.wreck, f = this.f; if (!w || dt <= 0) return; const W = this.world, v = w.v, p = f.pos, q = w.q, to = (pitch, bank, r) => q.slerp(Q1.set(...attitude(w.hdg, pitch, bank)), 1 - Math.exp(-r * dt)), slow = r => { const k = Math.exp(-r * dt); v[0] *= k; v[2] *= k; }; w.s += dt; p[0] += v[0] * dt; p[2] += v[2] * dt;
    if (w.wet) { slow(1.8); p[1] = damp(p[1], Math.max((w.soft ? -0.5 : -0.95) - w.s * (w.soft ? 0.025 : 0.1) + Math.sin(w.s * 1.4) * 0.06, -3.4), 3, dt); to(w.soft ? -0.05 : -0.2, w.lean + Math.sin(w.s * 0.8) * 0.03, 2.2); }
    else {
      v[1] -= 9.8 * dt; p[1] += v[1] * dt; const sea = W.surface(p[0], p[2], p[1]), gy = Math.max(sea, this.engine.city.topAt(p[0], p[2], p[1] + 2)) + 0.72;
      if (p[1] <= gy) { p[1] = gy; v[1] = 0; if (sea < 0.4 && W.ground(p[0], p[2]) < 0.4 && gy < 1.2) { w.wet = true; w.s = 0; this.puffs.splash(p[0], p[2], 30); this.puffs.burn = null; this.sound.play('splash'); } else { if (!w.down) { w.down = true; this.rig.shake = 0.6; } slow(2.4); to(-0.03, w.lean, 5); } }
      else if (!w.down) { q.multiply(Q1.set(w.spin[0] * dt / 2, w.spin[1] * dt / 2, w.spin[2] * dt / 2, 1)).normalize(); }
    }
    f.q = [q.x, q.y, q.z, q.w]; f.telemetry(0); f.hdg = w.hdg; f.track = w.hdg; f.pitch = -0.08; f.bank = 0; f.agl = p[1] - W.surface(p[0], p[2], p[1]); const b = this.puffs.burn; if (b) { b.x = p[0]; b.y = p[1]; b.z = p[2]; }
  }
  collide() { const f = this.f; if (f.crashed) return; const W = this.world, y0 = f.pos[1]; if (y0 - W.ground(f.pos[0], f.pos[2]) > 420) return; for (const p of HITS) { const v = rot(f.q, p, this.hv ||= [0, 0, 0]), why = W.hit(f.pos[0] + v[0], y0 + v[1], f.pos[2] + v[2]); if (why) { f.crash(CRASH[why] || 'Çarptın'); return; } } }
  nav() { // what the panel needles and the GPS point at
    const f = this.f, G = this.model.gauges, m = this.markerNow; if (this.run?.nav) { G.nav = this.run.nav; return; } let best = null, d = 22000; for (const r of this.world.airports.runways) { if (!r.ils) continue; const D = Math.hypot(r.x - f.pos[0], r.z - f.pos[2]); if (D > d || Math.abs(wrapPi(f.hdg - r.hdg)) > 0.7) continue; const q = ils(r, f); if (q.s > r.len * 0.5 || Math.abs(q.loc) > 6) continue; d = D; best = [r, q]; }
    const t = m || this.target; G.nav = best || t ? { name: t ? t.name.toLocaleUpperCase('tr') : best[0].icao.slice(1) + ' ' + best[0].id, x: t ? t.x : best[0].x, z: t ? t.z : best[0].z, loc: best ? best[1].loc : null, gs: best ? best[1].gs : null } : null;
  }
  edge(dt) { const [x, , z] = this.f.pos, [vx, , vz] = this.f.vel, R = Math.max(-26000 - x, x - 36000, -26000 - z, z - 36000), out = (x - 4000) * vx + (z - 4000) * vz > 0; if (R > 0 && (out || R > 9000)) { this.edgeT = (this.edgeT || 0) - dt; if (this.edgeT <= 0) { this.edgeT = 7; this.hud.say(R > 9000 ? 'Haritanın sonu: otomatik pilot geri dönüyor' : 'Haritanın kenarı: körfeze doğru dön', 'uyari', 4); } if (R > 9000) { const f = this.f; f.ap.on = true; f.ap.alt = Math.max(f.pos[1], 900); this.back = true; } } if (this.back) { this.f.ap.hdg = Math.atan2(2000 - x, -(4000 - z)); if (R < 4000) { this.back = false; this.f.ap.on = false; } } }

  loop(now) {
    if (this.state === 'dead') return; requestAnimationFrame(t => this.loop(t)); const raw = (now - this.last) / 1000; if (document.hidden || this.idle) { this.last = now; return; } const still = this.state === 'pause' || this.state === 'map' || this.state === 'result'; if (still && raw < 0.07 && this.state !== 'result') return; this.last = now; const dt = clamp(raw, 0, 0.1), e = this.engine, f = this.f, S = this.state, fly = S === 'fly'; if ((fly || S === 'menu') && !this.fixed) this.perf.frame(raw);
    this.input.update(fly ? dt : 0); if (fly) { this.time += dt; this.air.update(dt, f); const g = this.guide(); if (f.ap.on && g && !this.back) { f.ap.hdg = Math.atan2(g.x - f.pos[0], -(g.z - f.pos[2])); if (g.y && this.run) f.ap.alt = damp(f.ap.alt, Math.max(g.y + 120, 260), 0.2, dt); } f.update(dt); this.collide(); this.events(); if (this.state === 'fly') { this.run?.update(dt); this.edge(dt); } this.nav(); if ((this.trT = (this.trT || 0) - dt) < 0) { this.trT = 1.2; this.trail.push(f.pos[0], f.pos[2]); if (this.trail.length > 4000) this.trail.splice(0, 400); if (this.trail.length % 24 === 0) this.remember(); } }
    else if (S === 'result' && this.run && !f.crashed) { f.ctl.thr = this.landing ? 0 : f.ctl.thr; f.ctl.brake = this.landing ? 1 : 0; f.ctl.ail = f.ctl.ele = f.ctl.rud = 0; if (!f.onGround && !f.ap.on && !f.failed) { f.ap.on = true; f.ap.alt = Math.max(f.pos[1], 200); f.ap.hdg = f.hdg; } this.air.update(dt, f); f.update(dt); f.events.length = 0; if (f.crashed) f.crashed = null; }
    else if (S === 'result' && this.wreck) this.drift(dt); else if (S === 'crash') { const w = this.wreck; w.t += dt; this.drift(dt); if (w.t > 2.6) { this.state = 'result'; if (w.soft && this.mission?.id === 'motor') { const rec = store.record('motor', 40, 'bronz'); this.menu.result({ title: 'Suya indin', text: 'Uçak battı ama yumuşak indin, herkes botta. Bu da sayılır.', medal: 'bronz', rows: [], record: rec }); } else this.menu.result({ title: w.why, text: this.mission ? 'Görev burada bitti.' : 'Uçuş burada bitti.', fail: true, rows: [['Süre', Math.floor(this.time / 60) + ' dk ' + Math.floor(this.time % 60) + ' sn']] }); this.frameMenu('.sheet .box'); } }
    if (this.vit.on) this.vitrin(S === 'menu' || S === 'warm' || S === 'wait' ? dt : 0); this.markerNow = fly ? this.run?.marker || this.target && { ...this.target, y: this.world.ground(this.target.x, this.target.z) + 30 } || null : null;
    this.model.pose(f, still && S !== 'result' ? 0 : dt); this.model.group.visible = this.model.over.visible = true; this.rig.update(still && S !== 'result' ? 0 : dt, f); this.puffs.update(still && S !== 'result' ? 0 : dt, e.pos); this.rain.update(dt, e.pos, e, this.rig.mode === 'kokpit', this.rig.mode === 'gecis' || this.rig.mode === 'tur' ? null : f.vel); e.frame(still && S !== 'result' ? 0 : dt);
    if (fly) { this.hud.update(dt); if ((this.mnT = (this.mnT || 0) - 1) <= 0) { this.mnT = 4; const m = this.mini, r = this.run; m.plane = { x: f.pos[0], z: f.pos[2], hdg: f.hdg }; m.cx = f.pos[0]; m.cz = f.pos[2]; m.span = 9000 + clamp(f.pos[1], 0, 1500) * 5; m.target = r ? null : this.target; m.route = r?.route || null; m.draw(); } }
    const inside = this.rig.mode === 'kokpit', d = this.model.pos.distanceTo(e.pos); let dop = 1; if (fly && this.rig.mode === 'gecis') { const vr = (d - (this.pd ?? d)) / Math.max(dt, 1e-3); dop = clamp(340 / (340 + clamp(vr, -90, 90)), 0.75, 1.35); } this.pd = d; this.sound.update(dt, f, { inside, dist: d, doppler: dop, playing: fly || S === 'crash', rain: this.rain.k, marker: this.run?.marker2 || 0 });
  }
  // the screen's own pace, from a few frames in which nothing is drawn
  async pace(n = 9) { const a = []; this.idle = true; let t0 = await nextFrame(); while (a.length < n) { const t = await nextFrame(); a.push(t - t0); t0 = t; } this.idle = false; this.last = t0; if (!this.fixed) this.perf.pace(a.sort((x, y) => x - y)[n >> 2]); }
  // another quality without starting over, if this session has room for it
  regrade(name) { const e = this.engine, can = choose(name, e.gpu, e.touch, navigator.deviceMemory); if (can.top > e.room || this.fixed) return false; e.can = can; e.full = 0; e.resize(); this.perf.plan(e.full, can.now * 1e6, can); return true; }
  // what the tuner found, for the next visit
  remember() { const e = this.engine, p = this.perf; if (!this.fixed && !p.trial && store.get('quality') === 'auto') store.set('tuned', { gpu: e.gpu, mp: +(p.pixels / 1e6).toFixed(2), d: p.d, w: WORLD }); }
  restore() { try { const h = window.claude?.hot; if (h?.data?.start) { const s = STARTS.find(q => q.id === h.data.start); if (s) this.menu.pick(s, true); } h?.dispose?.(d => { d.start = this.menu.start.id; }); } catch { /* no hot reload here */ } }
}
const g = window.game = new Game(); window.THREE = THREE; window.U = U;
if (!document.createElement('canvas').getContext('webgl2')) g.fatal('Bu oyun için WebGL 2 gerekiyor. Tarayıcını güncelle ya da başka bir tarayıcı dene.');
else g.boot().catch(err => { console.error(err); g.fatal('Oyun yüklenemedi. Bağlantını kontrol edip yeniden dene.'); });
