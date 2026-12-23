import { STARTS } from './places.js';
import { MISSIONS, MEDAL } from './missions.js';
import { WEATHER } from './weather.js';
import { Chart } from './chart.js';
import { store } from './store.js';
import { PRESETS, software, gpuLabel } from '../core/quality.js';
import { DEG } from '../core/geo.js';

// The front page, pause sheet and result sheet.
export const h = (tag, a = {}, ...kids) => { const e = document.createElement(tag); for (const k in a) { const v = a[k]; if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k in e && k !== 'list' && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v); } e.append(...kids.flat().filter(q => q !== null && q !== undefined && q !== false)); return e; };
export const hhmm = t => { const m = Math.round(((t % 24) + 24) % 24 * 60 / 5) * 5 % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const partOf = t => t < 5.6 ? 'gece' : t < 6.6 ? 'gün doğumu' : t < 11 ? 'sabah' : t < 16 ? 'öğle' : t < 19.4 ? 'akşamüstü' : t < 20.9 ? 'gün batımı' : 'gece';
const SHORT = { acik: 'Açık', bulutlu: 'Bulutlu', sis: 'Sis', yagmur: 'Yağmur', ruzgar: 'Rüzgâr' };
const medal = m => h('span', { class: 'medal ' + m, title: MEDAL[m] });
const svg = id => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', '#' + id); s.append(u); return s; };

// time and weather controls, shared by the menu and the pause sheet
function skyControls(g, onChange) {
  const lab = h('output', { class: 'val' }), note = h('p', { class: 'note' }), sl = h('input', { type: 'range', min: '4.5', max: '23.5', step: '0.25', 'aria-label': 'Saat' }); const paint = () => { lab.textContent = `${hhmm(+sl.value)}, ${partOf(+sl.value)}`; sl.style.setProperty('--p', (sl.value - 4.5) / 19); };
  sl.value = g.hour; paint(); sl.addEventListener('input', () => { g.setHour(+sl.value); paint(); onChange?.(); }); const chips = Object.keys(SHORT).map(k => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(g.weather === k), onclick: () => { g.setWeather(k); sync(); onChange?.(); } }, SHORT[k])), keys = Object.keys(SHORT); const sync = () => { chips.forEach((c, i) => c.setAttribute('aria-pressed', String(keys[i] === g.weather))); note.textContent = WEATHER[g.weather]?.note || ''; }; sync();
  const el = h('div', { class: 'sky' }, h('div', { class: 'row' }, h('span', {}, 'Saat'), lab), sl, h('div', { class: 'row' }, h('span', {}, 'Hava')), h('div', { class: 'chips' }, chips), note); el.sync = () => { sl.value = g.hour; paint(); sync(); }; return el;
}
const toggle = (label, sub, get, set) => { const b = h('button', { type: 'button', class: 'tog', role: 'switch', 'aria-checked': String(!!get()), onclick: () => { set(!get()); b.setAttribute('aria-checked', String(!!get())); } }, h('span', {}, h('b', {}, label), sub ? h('small', {}, sub) : null), h('i')); return b; };

const KEYS = [['W / S ya da ↑ / ↓', 'Burnu indir / kaldır'], ['A / D ya da ← / →', 'Sola / sağa yat'], ['Q / E', 'Dümen (kuyruk)'], ['R / F', 'Gazı aç / kıs'], ['X / Z', 'Flap indir / kaldır'], ['Boşluk', 'Fren'], ['C, 1–4', 'Görünüm'], ['Fareyle sürükle', 'Etrafa bak'], ['O', 'Otomatik pilot'], ['M', 'Harita'], ['L', 'İniş ışığı'], ['T', 'Yer adları'], ['H', 'Göstergeleri gizle'], ['P / Esc', 'Duraklat']];
const PADS = [['Sol çubuk', 'Yatış ve yunuslama'], ['Sağ çubuk', 'Etrafa bak'], ['RT / LT', 'Gaz aç / kıs'], ['RB / LB', 'Dümen'], ['B / X', 'Flap indir / kaldır'], ['A', 'Fren'], ['Y', 'Görünüm'], ['Start', 'Duraklat']];
const table = (cap, rows) => h('div', { class: 'keytab' }, h('h3', {}, cap), h('dl', {}, rows.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))));

export class Menu {
  constructor(game) { this.g = game; this.el = document.getElementById('menu'); this.sheet = document.getElementById('sheet'); this.tab = 'serbest'; this.start = STARTS[0]; this.mission = MISSIONS[0]; this.freeSky = { hour: 10.2, weather: 'acik' }; this.build(); }
  build() {
    const g = this.g, tabs = [['serbest', 'Serbest uçuş'], ['gorev', 'Görevler'], ['ayar', 'Ayarlar']]; this.tabs = tabs.map(([id, t]) => h('button', { type: 'button', role: 'tab', id: 'tab-' + id, 'aria-controls': 'sec-' + id, onclick: () => { g.sound.play('click'); this.show(id); } }, t));
    this.canvas = h('canvas', { 'aria-label': 'Körfez haritası, başlangıç noktası seçimi' }); this.note = h('p', { class: 'note' }); this.places = STARTS.map(s => h('button', { type: 'button', class: 'place', onclick: () => this.pick(s) }, h('i'), s.name)); this.sky = skyControls(g, () => { this.freeSky = { hour: g.hour, weather: g.weather }; });
    const free = this.free = h('section', { id: 'sec-serbest', role: 'tabpanel', 'aria-labelledby': 'tab-serbest' }, h('div', { class: 'chart' }, this.canvas), this.note, h('div', { class: 'places' }, this.places), this.sky);
    this.rows = MISSIONS.map(m => { const best = h('span', { class: 'best' }), b = h('button', { type: 'button', class: 'mission', onclick: () => this.pickMission(m) }, h('span', { class: 'm-t' }, h('b', {}, m.name), h('small', {}, m.short)), best); b.best = best; return b; }); const miss = this.miss = h('section', { id: 'sec-gorev', role: 'tabpanel', 'aria-labelledby': 'tab-gorev' }, this.rows); const set = this.set = h('section', { id: 'sec-ayar', role: 'tabpanel', 'aria-labelledby': 'tab-ayar' }); this.settings(set);
    const seg = ['Kolay', 'Gerçekçi'].map((t, i) => h('button', { type: 'button', role: 'radio', onclick: () => { store.set('easy', i === 0); g.sound.play('click'); this.sync(); } }, t)); this.seg = seg; this.segNote = h('p', { class: 'note' }); this.go = h('button', { type: 'button', class: 'btn main', onclick: () => this.launch() }, 'Uçuşa başla'); this.scroll = h('div', { class: 'scroll' }, free, miss, set);
    this.el.append(h('div', { class: 'panel' }, h('header', {}, h('h1', {}, 'Körfez Pilotu'), h('p', {}, 'San Francisco Körfezi, gerçek arazi ve şehir verisiyle')), h('nav', { role: 'tablist' }, this.tabs), this.scroll, this.foot = h('footer', {}, h('div', { class: 'foot' }, h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Zorluk' }, seg), this.go), this.segNote, software(g.engine.gl) ? h('p', { class: 'note alert' }, 'Tarayıcın ekran kartını kullanmıyor, oyun çok yavaş akar. Tarayıcı ayarlarından donanım hızlandırmayı aç.') : null)));
  }
  settings(root) {
    const g = this.g, T = g.input.touch, q = h('select', { id: 'set-q' }, h('option', { value: 'auto' }, 'Otomatik'), Object.entries(PRESETS).map(([k, p]) => h('option', { value: k }, p.name))); q.value = store.get('quality'); const re = h('button', { type: 'button', class: 'btn', hidden: true, onclick: () => g.reload() }, 'Uygula ve yeniden yükle'); q.addEventListener('change', () => { store.set('quality', q.value); store.set('tuned', null); store.set('fragile', null); re.hidden = g.regrade(q.value); setTimeout(() => this.info(), 250); });
    this.now = h('p', { class: 'note now' }); setInterval(() => { if (!this.el.hidden && this.tab === 'ayar') this.info(); }, 1000);
    const units = h('select', { id: 'set-u' }, h('option', { value: 'havacilik' }, 'Havacılık (knot, feet)'), h('option', { value: 'metrik' }, 'Metrik (km/sa, metre)')); units.value = store.get('units'); units.addEventListener('change', () => { store.set('units', units.value); g.applySettings(); });
    const range = (id, label, key, min, max, step) => { const r = h('input', { type: 'range', id, min: String(min), max: String(max), step: String(step) }), p = () => r.style.setProperty('--p', (r.value - min) / (max - min)); r.value = store.get(key); p(); r.addEventListener('input', () => { store.set(key, +r.value); p(); g.applySettings(); }); return h('div', { class: 'field' }, h('label', { for: id }, label), r); };
    root.append(h('div', { class: 'field' }, h('label', { for: 'set-q' }, 'Görüntü kalitesi'), q), this.now, re, h('div', { class: 'field' }, h('label', { for: 'set-u' }, 'Birimler'), units), range('set-v', 'Ses', 'volume', 0, 1, 0.05), range('set-s', 'Kumanda hassasiyeti', 'sens', 0.5, 1.5, 0.05),
      toggle(T ? 'Çubuk yukarıdayken burun kalksın' : 'Yukarı tuşu burnu kaldırsın', 'Kapalıyken gerçek levye gibi: yukarı iter, burun iner', () => store.get('invert'), v => store.set('invert', v)), T ? '' : toggle('Fareyle uç', 'İmlecin ekrandaki yeri levye olur (Y tuşu)', () => store.get('mouse'), v => { store.set('mouse', v); g.applySettings(); }), toggle('Yer adlarını göster', '', () => store.get('labels'), v => { store.set('labels', v); g.applySettings(); }),
      T ? '' : table('Klavye', KEYS), table('Oyun kolu', PADS), h('div', { class: 'credits' }, h('h3', {}, 'Kaynaklar'), h('p', {}, 'Hava görüntüsü: USDA NAIP 2022 ve 2024. Arazi: USGS 3DEP. Binalar, yollar ve kıyılar: Overture Maps Foundation, © OpenStreetMap katkıcıları (ODbL). Ağaç yükseklikleri: Meta ve World Resources Institute (CC BY 4.0). Çizim: three.js (MIT). Gerçek seyrüsefer için kullanılmaz.')));
  }
  info() { // what is drawn right now
    const g = this.g, e = g.engine, p = e.pipe, c = e.canvas, k = Math.round(p.w * p.h / (c.width * c.height) * 100); this.now.textContent = `Şu an ${PRESETS[e.qname].name.toLocaleLowerCase('tr')} ayrıntı, ${p.w} × ${p.h} nokta, ${k > 97 ? 'ekranın tam keskinliği' : `ekran keskinliğinin yüzde ${k} kadarı`}, saniyede ${Math.round(1000 / g.perf.ema)} kare. Ekran kartı: ${software(e.gl) ? 'kullanılmıyor' : gpuLabel(e.gpu) || 'bilinmiyor'}.${g.fragile && store.get('quality') === 'auto' ? ' Tarayıcı son seferde kendiliğinden kapandı, büyük olasılıkla belleği yetmedi. Görüntü bu yüzden üç gün hafif tutuluyor; başka bir kalite seçip Otomatik ayara dönersen eski haline gelir.' : ''}`;
  }
  chartReady(img) {
    const c = this.chart = new Chart(this.canvas, img, { interactive: true, pick: (x, z) => { if (this.tab !== 'serbest') return; let b = null, d = 1e9; for (const p of c.pins) { const q = Math.hypot(p.x - x, p.z - z); if (q < d) { d = q; b = p; } } if (b && d * c.k < 34) this.pick(STARTS.find(s => s.id === b.id)); } }); c.runways = this.g.world.airports.runways;
    c.pins = STARTS.map(s => { const r = s.rwy && this.g.world.airports.find(...s.rwy); return { id: s.id, name: s.name, x: r ? r.x : s.at.x, z: r ? r.z : s.at.z, hdg: r ? r.hdg : s.at.hdg * DEG }; });
  }
  open(tab = this.tab) { this.el.hidden = false; this.show(tab); this.sync(); }
  close() { this.el.hidden = true; }
  show(tab) {
    this.tab = tab; for (const [i, id] of ['serbest', 'gorev', 'ayar'].entries()) this.tabs[i].setAttribute('aria-selected', String(id === tab)); this.free.hidden = tab !== 'serbest'; this.miss.hidden = tab !== 'gorev'; this.set.hidden = tab !== 'ayar'; this.foot.hidden = tab === 'ayar'; this.scroll.scrollTop = 0;
    if (tab === 'serbest') this.pick(this.start, true); else if (tab === 'gorev') this.pickMission(this.mission, true); this.sync();
  }
  pick(s, quiet) { const g = this.g, ch = this.start !== s; this.start = s; if (!quiet) g.sound.play('click'); this.note.textContent = s.note; if (g.weather !== this.freeSky.weather || g.over) g.setWeather(this.freeSky.weather); if (g.hour !== this.freeSky.hour) g.setHour(this.freeSky.hour); this.sky.sync(); g.showPlace(s.orbit); this.sync(); const c = this.chart; if (c) { c.sel = s.id; if (ch || !this.fitted) { this.fitted = true; c.cx = -200; c.cz = 11500; c.span = 40000; const p = c.pins.find(q => q.id === s.id); if (c.size()) { c.limit(); const [a, b] = c.toScreen(p.x, p.z); if (a < 20 || b < 20 || a > c.w - 20 || b > c.h - 20) { c.cx = p.x; c.cz = p.z; c.limit(); } } } c.draw(); } }
  pickMission(m, quiet) { const g = this.g; this.mission = m; if (!quiet) g.sound.play('click'); g.setWeather(m.weather, m.over); g.setHour(m.hour); g.showPlace(m.orbit); this.sync(); }
  sync() {
    const easy = store.get('easy'), T = this.tab; this.places.forEach((b, i) => b.setAttribute('aria-pressed', String(STARTS[i] === this.start))); this.rows.forEach((b, i) => { const m = MISSIONS[i], r = store.best(m.id); b.setAttribute('aria-pressed', String(m === this.mission)); b.best.replaceChildren(...(r ? [r.medal ? medal(r.medal) : '', h('small', {}, m.fmt(r.value))] : [])); }); const forced = T === 'gorev' && this.mission.easy; this.seg.forEach((b, i) => { b.setAttribute('aria-checked', String((forced ? 0 : easy ? 0 : 1) === i)); b.disabled = !!forced && i === 1; });
    this.segNote.textContent = easy || forced ? 'Kolay: uçak dengesini kendi korur, inişi yumuşatır.' : 'Gerçekçi: denge, dümen ve hız tamamen sende.'; this.go.textContent = T === 'gorev' ? 'Göreve başla' : 'Uçuşa başla';
  }
  launch() { this.g.sound.start(); if (this.tab === 'gorev') this.g.play({ mission: this.mission }); else this.g.play({ start: this.start }); }

  // ---- sheets ------------------------------------------------------------------
  closeSheet() { document.getElementById('hud').classList.remove('away'); this.sheet.hidden = true; this.sheet.replaceChildren(); }
  openSheet(cls, ...kids) { document.getElementById('hud').classList.toggle('away', cls.startsWith('result')); this.sheet.className = 'sheet ' + cls; this.sheet.replaceChildren(h('div', { class: 'box' }, kids)); this.sheet.hidden = false; this.sheet.querySelector('.btn.main')?.focus({ preventScroll: true }); }
  pause() {
    const g = this.g, btn = (t, f, c = '') => h('button', { type: 'button', class: 'btn ' + c, onclick: f }, t); this.openSheet('pause', h('h2', {}, 'Duraklatıldı'), h('div', { class: 'acts' }, btn('Devam et', () => g.resume(), 'main'), btn('Baştan başla', () => g.restart()), btn('Ana menü', () => g.toMenu())),
      g.mission ? null : skyControls(g), h('div', { class: 'togs' }, toggle('Sesi kapat', '', () => g.sound.muted, v => { g.sound.muted = v; }), toggle('İniş ışığı', '', () => g.model.lights.land, v => { g.model.lights.land = v; }), toggle('Kolay uçuş', 'Uçak kendini dengeler', () => store.get('easy'), v => { store.set('easy', v); g.f.easy = v || !!g.mission?.easy; }), toggle('Yer adlarını göster', '', () => store.get('labels'), v => { store.set('labels', v); g.applySettings(); })), g.input.touch ? null : table('Klavye', KEYS));
  }
  result(r) {
    const g = this.g, btn = (t, f, c = '') => h('button', { type: 'button', class: 'btn ' + c, onclick: f }, t), i = MISSIONS.indexOf(g.mission), next = i >= 0 && MISSIONS[i + 1];
    this.openSheet('result' + (r.fail ? ' fail' : ''), h('div', { class: 'res-h' }, r.medal && !r.fail ? h('span', { class: 'medal xl ' + r.medal }) : null, h('div', {}, h('h2', {}, r.title), r.text ? h('p', {}, r.text) : null, r.record ? h('p', { class: 'rec' }, 'Yeni rekorun') : null)),
      r.rows?.length ? h('dl', { class: 'res' }, r.rows.map(([k, v, s]) => h('div', {}, h('dt', {}, k), h('dd', {}, v), s === undefined ? null : h('span', { class: 'bar' }, h('i', { style: `transform:scaleX(${Math.max(0.02, s).toFixed(2)})` }))))) : null,
      h('div', { class: 'acts' }, btn('Tekrar uç', () => g.restart(), r.go ? '' : 'main'), r.go ? btn('Serbestçe devam et', () => g.keepFlying(), 'main') : null, next && r.medal && !r.go ? btn('Sıradaki: ' + next.name, () => { this.mission = next; g.play({ mission: next }); }) : null, btn('Ana menü', () => g.toMenu())));
  }
}
export { svg };
