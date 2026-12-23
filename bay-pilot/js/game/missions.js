import { DEG, FT, KT, clamp, wrapPi } from '../core/geo.js';
import { TOUR, GATES } from './places.js';
import { Gates } from './effects.js';
import { fmtDist } from './chart.js';

// Every mission is a small object the game asks for a card text, a marker and
// a verdict. card: {title, text, sub, bar, time}; marker: {x, y, z, name}.
const nf = new Intl.NumberFormat('tr-TR'), fpm = v => Math.round(v / FT * 60);
export const clock = s => { s = Math.max(0, s); const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + r.toFixed(1).padStart(4, '0').replace('.', ','); };
const medalOf = (score, [g, s, b]) => score >= g ? 'altin' : score >= s ? 'gumus' : score >= b ? 'bronz' : null;
export const MEDAL = { altin: 'Altın madalya', gumus: 'Gümüş madalya', bronz: 'Bronz madalya' };

// position relative to a runway: s metres past the threshold, t to the right of the centreline
export const onRunway = (r, x, z) => { const dx = x - r.x, dz = z - r.z; return [dx * r.dx + dz * r.dz, -dx * r.dz + dz * r.dx]; };
export const ils = (r, f) => { const [s, t] = onRunway(r, f.pos[0], f.pos[2]), h = f.pos[1] - 1.3 - r.elev, loc = -Math.atan2(t, Math.max(200, r.len - s + 300)) / (2.5 * DEG), g = s < 280 ? Math.atan2(h, 300 - s) : null; return { s, t, h, loc, gs: g === null ? null : -(g - 3 * DEG) / (0.7 * DEG) }; };
export const finalStart = (r, dist, { speed = 36, side = 0, up = 0, flaps = 1, throttle = 0.42 } = {}) => ({ x: r.x - r.dx * dist - r.dz * side, z: r.z - r.dz * dist + r.dx * side, y: r.elev + (dist + 300) * Math.tan(3 * DEG) + up, hdg: r.hdg, pitch: -0.02, speed, flaps, throttle });

// ---- learning to fly ---------------------------------------------------------
class Lesson {
  constructor(g) { this.g = g; this.i = 0; this.t = 0; this.ok = 0; const w = g.world, r = w.airports.find('KOAK', '28R'); this.r = r; this.start = { rwy: r }; this.goal = { x: 5417, z: -3914, y: 170, name: 'Körfez Köprüsü' }; this.views = 0;
    const T = g.input.touch, K = (k, t) => T ? t : k; this.steps = [
      { title: 'Gaza tam bas', text: K('R tuşunu basılı tut. F gazı azaltır.', 'Sağdaki gaz kolunu en üste sürükle.'), done: f => f.ctl.thr > 0.94, bar: f => f.ctl.thr },
      { title: 'Pistte hızlan', text: K('A ve D ile pistin ortasında kal. 55 knot’a kadar bekle.', 'Çubuğu sağa sola iterek pistin ortasında kal. 55 knot’a kadar bekle.'), done: f => f.ias > 54, bar: f => f.ias / 54 },
      { title: 'Burnu hafifçe kaldır', text: K('S tuşuna bas (ya da aşağı ok). Uçak kendisi havalanacak.', 'Çubuğu kendine doğru, aşağı çek. Uçak kendisi havalanacak.'), done: f => !f.onGround && this.h() > 9, bar: () => this.h() / 9 },
      { title: '1.000 feet’e tırman', text: 'Burun ufkun biraz üstünde kalsın. Hız 75 knot civarı iyi.', done: f => f.pos[1] > 1000 * FT, bar: f => f.pos[1] / (1000 * FT) },
      { title: 'Köprüye doğru dön', text: K('D ile sağa yat, işaret karşına gelince A ile düzelt.', 'Çubuğu sağa it, işaret karşına gelince bırak.'), marker: 1, done: f => Math.abs(this.off(f)) < 9 * DEG && Math.abs(f.bank) < 12 * DEG, hold: 0.8, bar: f => 1 - Math.abs(this.off(f)) / 0.9 },
      { title: 'Düz uçuşa geç', text: K('F ile gazı %70’e çek, burnu ufka indir. Tırmanma sıfıra yakın kalsın.', 'Gazı %70’e çek, burnu ufka indir. Tırmanma sıfıra yakın kalsın.'), marker: 1, done: f => f.ctl.thr < 0.86 && f.ctl.thr > 0.5 && Math.abs(f.vs) < 1.6, hold: 2.5, bar: f => 1 - Math.abs(f.vs) / 5 },
      { title: 'Görünümü değiştir', text: K('C tuşu kokpit, takip ve dış görünüm arasında geçer. Fareyle sürükleyerek etrafa bak.', 'Sağ üstteki göz düğmesine dokun. Ekranda parmağını sürükleyerek etrafa bak.'), marker: 1, done: () => this.views > 0 || this.t > 25 },
      { title: 'Otomatik pilotu aç', text: K('O tuşuna bas. Uçak yönünü ve irtifasını korur; kumandaya dokununca kapanır.', 'OP düğmesine dokun. Uçak yönünü ve irtifasını korur; çubuğu oynatınca kapanır.'), marker: 1, done: f => f.ap.on },
      { title: 'Körfez Köprüsü’ne uç', text: 'Bu kadar. Köprüye varınca ilk uçuşun tamam.', marker: 1, done: f => Math.hypot(this.goal.x - f.pos[0], this.goal.z - f.pos[2]) < 1500, sub: f => fmtDist(Math.hypot(this.goal.x - f.pos[0], this.goal.z - f.pos[2]), g.metric) + ' kaldı' }]; }
  h() { return this.g.f.pos[1] - this.r.elev - 1.3; }
  off(f) { return wrapPi(Math.atan2(this.goal.x - f.pos[0], -(this.goal.z - f.pos[2])) - f.track); }
  onView() { if (this.i === 6) this.views++; }
  update(dt) { const f = this.g.f, s = this.steps[this.i]; if (!s) return; this.t += dt; if (s.done(f)) this.ok += dt; else this.ok = 0; if (this.ok > (s.hold || 0) && this.t > 0.6) { this.i++; this.t = this.ok = 0; this.g.sound.play('step'); if (this.i >= this.steps.length) this.g.finish({ title: 'İlk uçuşun tamam', text: 'Kalkmayı, dönmeyi ve düz uçmayı biliyorsun. İstersen buradan şehre doğru serbestçe devam et.', medal: 'altin', value: 1, rows: [['Uçuş süresi', clock(this.g.time)]], go: true }); } }
  get card() { const s = this.steps[Math.min(this.i, this.steps.length - 1)], f = this.g.f; return { title: s.title, text: s.text, sub: s.sub ? s.sub(f) : `${Math.min(this.i + 1, this.steps.length)} / ${this.steps.length}`, bar: s.bar ? clamp(s.bar(f), 0, 1) : null }; }
  get marker() { return this.steps[this.i]?.marker ? this.goal : null; }
}

// ---- sightseeing -------------------------------------------------------------
class Tour {
  constructor(g) { this.g = g; this.i = 0; this.start = { x: 5450, y: 400, z: 350, hdg: 324 * DEG, speed: 54 }; this.route = TOUR.map(p => [p.x, p.z, false]); this.told = null; this.tt = 0; }
  update(dt) { const f = this.g.f, p = TOUR[this.i]; this.tt += dt; if (!p) { if (this.tt > 7) this.end(); return; } if (Math.hypot(p.x - f.pos[0], p.z - f.pos[2]) < p.near) { this.route[this.i][2] = true; this.told = p; this.tt = 0; this.i++; this.g.sound.play('gate'); } }
  end() { this.g.finish({ title: 'Şehir turu tamam', text: 'Dokuz durağın hepsini gördün.', medal: 'altin', value: this.g.time, low: true, rows: [['Süre', clock(this.g.time)], ['Durak', '9 / 9']], go: true }); }
  get card() { const p = TOUR[this.i], f = this.g.f; if (this.told && this.tt < (p ? 11 : 99)) return { title: this.told.name, text: this.told.text, sub: `${this.i} / ${TOUR.length}`, bar: this.i / TOUR.length }; return p ? { title: 'Sıradaki: ' + p.name, text: 'İşarete doğru uç, yakınından geç.', sub: fmtDist(Math.hypot(p.x - f.pos[0], p.z - f.pos[2]), this.g.metric), bar: this.i / TOUR.length } : null; }
  get marker() { const p = TOUR[this.i]; return p ? { x: p.x, y: p.y - 120, z: p.z, name: p.name } : null; }
}

// ---- air race ----------------------------------------------------------------
const HALF = 48, TOP = 75;
class Race {
  constructor(g) {
    this.g = g; this.t = 0; this.pen = 0; this.i = 0; this.go = false; this.miss = 0; const n = GATES.length; this.gates = GATES.map(([x, z, h]) => ({ x, z, h: h * DEG }));
    const a = this.gates[0]; this.start = { x: a.x - Math.sin(a.h) * 1500, z: a.z + Math.cos(a.h) * 1500, y: 95, hdg: a.h, speed: 60, throttle: 1 }; this.route = this.gates.map(q => [q.x, q.z, false]); this.gt = new Gates(g.engine, g.world); this.gt.build(this.gates, HALF); this.last = null; this.n = n; this.split = 0;
  }
  side(q, f) { const dx = f.pos[0] - q.x, dz = f.pos[2] - q.z; return [dx * Math.sin(q.h) - dz * Math.cos(q.h), dx * Math.cos(q.h) + dz * Math.sin(q.h)]; } // past the gate line, along it
  update(dt) {
    const f = this.g.f, q = this.gates[this.i]; this.gt.update(this.i); if (!q) return; if (this.go) this.t += dt; const [a, b] = this.side(q, f), p = this.last; this.last = [a, this.i];
    if (p && p[1] === this.i && p[0] < 0 && a >= 0 && Math.abs(b) < 700) {
      const k = a / Math.max(1e-3, a - p[0]) * dt, y = f.pos[1], inside = Math.abs(b) < HALF - 1, low = y < TOP; if (this.i === 0) { this.go = true; this.t = k; } this.route[this.i][2] = true;
      if (inside && low) this.g.sound.play('gate'); else { const s = inside ? 3 : 5; this.pen += s; this.miss++; this.g.sound.play('miss'); this.g.hud.say(inside ? `Çok yüksek: +${s} saniye` : `Kapıyı kaçırdın: +${s} saniye`, 'uyari'); }
      this.i++; this.last = null; if (this.i >= this.n) { const T = this.t - k + this.pen, m = T <= this.g.mission.gold ? 'altin' : T <= this.g.mission.silver ? 'gumus' : T <= this.g.mission.bronze ? 'bronz' : null; this.g.finish({ title: m ? MEDAL[m] : 'Yarış bitti', text: m ? '' : `Bronz için ${clock(this.g.mission.bronze)} altına inmen gerek.`, medal: m, value: T, low: true, rows: [['Süre', clock(this.t - k)], ['Ceza', this.pen ? `+${this.pen} sn (${this.miss} hata)` : 'yok'], ['Toplam', clock(T)], ['Altın süresi', clock(this.g.mission.gold)]] }); }
    }
  }
  get card() { const q = this.gates[Math.min(this.i, this.n - 1)], f = this.g.f; return { title: this.go ? clock(this.t + this.pen) : 'İlk kapı süreyi başlatır', time: this.go, text: this.i === 1 ? 'Körfez Köprüsü’nün altından geç.' : this.i === 11 ? 'Golden Gate’in altından geç.' : f.pos[1] > TOP ? 'Alçal: direklerin tepesinden aşağıda kal.' : 'İki direğin arasından, alçaktan geç.', sub: `Kapı ${Math.min(this.i + 1, this.n)} / ${this.n} · ${fmtDist(Math.hypot(q.x - f.pos[0], q.z - f.pos[2]), true)}`, bar: this.i / this.n }; }
  get marker() { const q = this.gates[this.i]; return q ? { x: q.x, y: 24, z: q.z, name: this.i === 1 ? 'Köprünün altı' : this.i === 11 ? 'Golden Gate' : `Kapı ${this.i + 1}` } : null; }
  dispose() { this.gt.clear(); }
}

// ---- landings ----------------------------------------------------------------
export function judge(r, ev, bounces) { // one touchdown against one runway
  const [s, t] = onRunway(r, ev.x, ev.z), on = s > -5 && s < r.len && Math.abs(t) < r.w / 2 + 1, v = fpm(ev.vs), a = Math.abs(wrapPi(ev.hdg - r.hdg)) / DEG, end = Math.min(1200, r.len * 0.65);
  const S1 = clamp(1 - (v - 130) / 470, 0, 1), S2 = clamp(1 - (Math.abs(t) - 1.2) / (r.w / 2 - 4), 0, 1), S3 = s < 0 ? 0 : s < 120 ? s / 120 : s < 520 ? 1 : clamp(1 - (s - 520) / (end - 520), 0, 1), S4 = clamp(1 - (a - 2.5) / 12, 0, 1); let score = 100 * (0.38 * S1 + 0.24 * S2 + 0.24 * S3 + 0.14 * S4) - 8 * bounces; if (!on) score = Math.min(score, 35);
  return { on, s, t, v, a, bounces, S1, S2, S3, S4, score: Math.max(0, Math.round(score)) };
}
export const softness = v => v < 90 ? 'tereyağı gibi' : v < 180 ? 'çok yumuşak' : v < 300 ? 'yumuşak' : v < 480 ? 'sertçe' : 'çok sert';
class Landing {
  constructor(g, o) { this.g = g; this.o = o; const r = this.r = g.world.airports.find(...o.rwy); this.start = finalStart(r, o.dist, o.from || {}); this.touch = null; this.b = 0; this.air = 0; this.td = 0; this.route = [[this.start.x, this.start.z, true], [r.x, r.z, false]]; this.name = 'Pist ' + r.id; this.flown = 0; this.min = 1e9; }
  event(ev) { if (ev.type !== 'touch') return; if (!this.touch || ev.vs > this.touch.vs) { if (this.touch) this.b++; this.touch = this.touch ? { ...this.touch, vs: Math.max(ev.vs, this.touch.vs) } : { ...ev }; } else this.b++; }
  update(dt) {
    const f = this.g.f; this.flown += dt; const q = ils(this.r, f); this.q = q; if (this.o.ils && q.s < 0) { this.marker2 = q.s > -7600 && q.s < -6900 ? 1 : q.s > -1200 && q.s < -900 ? 2 : 0; } else this.marker2 = 0;
    if (this.touch && f.onGround) { this.td += dt; if (f.gs < 3.5 || this.td > 32) this.end(); } if (!this.touch && q.s > this.r.len + 500 && !this.o.any) { this.g.finish({ title: 'Pisti geçtin', text: 'Bir dahaki sefere biraz daha erken alçal ve yavaşla.', rows: [], fail: true }); }
  }
  end() {
    const r = this.o.any ? this.nearest() : this.r, j = judge(r, this.touch, Math.min(this.b, 4)), m = j.on || this.o.any ? medalOf(j.score, [85, 70, 50]) : null, nm = this.g.metric; let score = j.score, medal = m;
    if (this.o.any) { score = j.on ? Math.round(60 + j.score * 0.4) : 45; medal = j.on ? (score >= 88 ? 'altin' : 'gumus') : 'bronz'; }
    this.g.finish({ title: medal ? MEDAL[medal] : j.on ? 'İniş tamam' : 'Pistin dışına indin', text: this.o.any && !j.on ? 'Pist değildi ama herkes sağ salim yerde.' : j.on ? `Teker koyuş ${softness(j.v)}.` : 'Tekerler pist dışında yere değdi.', medal, value: score, rows: [['Teker koyuş', nm ? (j.v * FT / 60).toFixed(1).replace('.', ',') + ' m/s' : nf.format(j.v) + ' ft/dk', j.S1], ['Merkez hattı', Math.abs(j.t).toFixed(1).replace('.', ',') + ' m ' + (j.t > 0 ? 'sağında' : 'solunda'), j.S2], ['Dokunuş noktası', `eşikten ${nf.format(Math.round(j.s))} m`, j.S3], ['Pistle açı', j.a.toFixed(1).replace('.', ',') + '°', j.S4], ...(this.b ? [['Sıçrama', String(this.b)]] : []), ['Puan', score + ' / 100']] });
  }
  nearest() { const f = this.g.f; let b = this.r, d = 1e9; for (const r of this.g.world.airports.runways) { const [s, t] = onRunway(r, f.pos[0], f.pos[2]), q = Math.abs(t) + Math.max(0, -s, s - r.len) + Math.abs(wrapPi(f.hdg - r.hdg)) * 40; if (q < d) { d = q; b = r; } } return b; }
  hint() {
    const f = this.g.f, q = this.q || ils(this.r, f), T = this.g.input.touch; if (this.touch) return f.onGround ? (T ? 'Yerdesin. FREN düğmesine bas ve dur.' : 'Yerdesin. Boşluk tuşuyla fren yap ve dur.') : 'Sıçradın. Burnu sabit tut, tekrar otur.'; if (q.h < 7 && q.s > -200) return 'Gazı kes, burnu yavaşça kaldır.'; if (f.ias > 82) return 'Hızlısın: gazı biraz azalt.'; if (f.ias < 54) return 'Yavaşsın: gaz ver, burnu indir.'; if (q.gs !== null && q.s < -350) { if (q.gs < -0.75) return 'Yüksektesin: gazı azalt, alçal.'; if (q.gs > 0.75) return 'Alçaktasın: biraz gaz ver.'; } if (Math.abs(q.t) > 40 + -q.s * 0.02) return q.t > 0 ? 'Pist solunda kalıyor: hafif sola.' : 'Pist sağında kalıyor: hafif sağa.'; if (f.ctl.flap < 2 && q.s > -2600) return T ? 'Flapları indir.' : 'X tuşuyla flapları indir.'; return this.o.hint || 'Güzel. Hızı 65 knot civarında tut.';
  }
  get card() { const f = this.g.f, q = this.q || ils(this.r, f); return { title: this.o.title || `${this.name} karşında`, text: this.hint(), sub: this.touch ? '' : q.s < 0 ? fmtDist(-q.s, this.g.metric) + ' kaldı' : 'pist altında', bar: this.touch ? null : clamp(1 + q.s / this.o.dist, 0, 1), needles: this.touch ? null : [q.loc, q.gs] }; }
  get marker() { const r = this.r, q = this.q; return this.touch || (q && q.s > -150) ? null : { x: r.x + r.dx * 300, y: r.elev, z: r.z + r.dz * 300, name: this.name, up: true }; }
  get nav() { const q = this.q || ils(this.r, this.g.f); return { name: this.r.icao.slice(1) + ' ' + this.r.id, x: this.r.x, z: this.r.z, loc: q.loc, gs: q.gs }; }
}
class Deadstick extends Landing {
  constructor(g, o) { super(g, o); this.start = o.start; this.route = null; this.when = 9; }
  update(dt) { const f = this.g.f; if (!f.failed && this.flown > this.when) { f.failed = true; this.g.sound.play('cough'); this.g.hud.say('Motor durdu', 'tehlike', 4); } const r = this.r; this.range = Math.max(0, f.pos[1] - r.elev - 20) * 8.6; this.dist = Math.hypot(r.x - f.pos[0], r.z - f.pos[2]); super.update(dt); }
  hint() { const f = this.g.f; if (!f.failed) return 'Alameda üzerindesin, her şey yolunda.'; if (this.touch) return super.hint(); if (f.ias > 80) return 'Hız fazla: burnu biraz kaldır, 68 knot’ta süzül.'; if (f.ias < 60) return 'Burnu indir: 68 knot’un altına düşme.'; if (this.dist > this.range * 1.02) return 'Pist uzak kalıyor. Körfez kıyısında düz bir yer seç.'; return this.dist < this.range * 0.62 ? 'Yüksektesin: flap aç ya da S çizerek alçal.' : 'İyi gidiyorsun. Oakland’da piste yetişirsin.'; }
  get card() { const f = this.g.f; return { title: f.failed ? 'Motorsuz süzülüş' : 'Oakland’a dönüş', text: this.hint(), sub: f.failed && !this.touch ? `Pist ${fmtDist(this.dist, this.g.metric)} · menzil ${fmtDist(this.range, this.g.metric)}` : '', bar: null }; }
  get marker() { return this.touch ? null : { x: this.r.x + this.r.dx * 250, y: this.r.elev, z: this.r.z + this.r.dz * 250, name: 'Oakland ' + this.name.toLowerCase(), up: true }; }
}

// best: how the result is written on the list
const pts = v => v + ' puan', secs = v => clock(v);
export const MISSIONS = [
  { id: 'ilk', name: 'İlk uçuş', short: 'Kalkış, dönüş, düz uçuş. Adım adım anlatır.', weather: 'acik', hour: 10.2, easy: true, view: 'takip', make: g => new Lesson(g), orbit: { x: 18000, z: 6000, y: 10, r: 1300, h: 230, a: 1.4 }, map: [[17800, 5700], [5417, -3914]], fmt: () => 'tamamlandı' },
  { id: 'tur', name: 'Şehir turu', short: 'Dokuz ünlü yer, kısa hikâyeleriyle.', weather: 'acik', hour: 17.6, view: 'takip', make: g => new Tour(g), orbit: { x: 900, z: -1500, y: 150, r: 2600, h: 620, a: 0.7 }, map: TOUR.map(p => [p.x, p.z]), route: TOUR.map(p => [p.x, p.z]), fmt: secs },
  { id: 'yaris', name: 'Körfez hava yarışı', short: 'İki köprünün altından, Alcatraz’ın çevresinden 13 kapı.', weather: 'acik', hour: 18.6, view: 'takip', make: g => new Race(g), gold: 312, silver: 340, bronze: 390, orbit: { x: -264, z: -5183, y: 25, r: 900, h: 170, a: 4.0 }, map: GATES.map(p => [p[0], p[1]]), route: GATES.map(p => [p[0], p[1]]), fmt: secs },
  { id: 'sfo', name: 'SFO’ya iniş', short: 'Sakin havada 28R pistine son yaklaşma.', weather: 'acik', hour: 15.4, view: 'kokpit', make: g => new Landing(g, { rwy: ['KSFO', '28R'], dist: 4600, from: { flaps: 1 } }), orbit: { x: 5300, z: 18400, y: 10, r: 1200, h: 170, a: 2.0 }, map: [[5454, 18433], [9900, 20800], [2343, 16788]], fmt: pts },
  { id: 'yan', name: 'Okyanustan yan rüzgâr', short: 'Half Moon Bay, soldan 14 knot ve hamleler.', weather: 'bulutlu', hour: 18.2, over: { wind: [236, 14], gust: 4, turb: 0.7, wave: 0.6 }, view: 'kokpit', make: g => new Landing(g, { rwy: ['KHAF', '30'], dist: 3800, from: { flaps: 1 }, hint: 'Burnu rüzgâra dönük tut, inerken pistle hizala.' }), orbit: { x: -7150, z: 29600, y: 20, r: 1300, h: 210, a: 4.2 }, map: [[-7670, 29029], [-6633, 30142], [-4000, 33000]], fmt: pts },
  { id: 'gece', name: 'Gece inişi', short: 'Oakland 30’a, pist ışıklarını izleyerek.', weather: 'acik', hour: 22.2, view: 'kokpit', make: g => new Landing(g, { rwy: ['KOAK', '30'], dist: 5200, from: { flaps: 1 }, hint: 'Pistin solundaki dört ışık: iki beyaz, iki kırmızı doğru açı.' }), orbit: { x: 16900, z: 7700, y: 10, r: 1700, h: 240, a: 2.4 }, map: [[15670, 6653], [18123, 8713], [22000, 12000]], fmt: pts },
  { id: 'ils', name: 'Bulutun içinden', short: 'Taban 400 ft. Göstergeyi izle, pist son anda çıkar.', weather: 'alcak', hour: 9.5, view: 'kokpit', make: g => new Landing(g, { rwy: ['KSFO', '28R'], dist: 8200, ils: true, title: 'Aletle yaklaşma 28R', from: { flaps: 1, speed: 38, side: 60, up: 10 }, hint: 'İbreleri ortada tut. Hız 65–70 knot.' }), orbit: { x: 5300, z: 18400, y: 10, r: 900, h: 95, a: 2.0 }, map: [[2343, 16788], [5454, 18433], [12700, 22200]], fmt: pts },
  { id: 'motor', name: 'Motor sustu', short: '3.000 ft’te motor duruyor. Oakland’a süzül.', weather: 'acik', hour: 13.2, view: 'takip', make: g => new Deadstick(g, { rwy: ['KOAK', '12'], dist: 6800, any: true, start: { x: 9900, y: 915, z: 1500, hdg: 128 * DEG, speed: 50 } }), orbit: { x: 16200, z: 7000, y: 10, r: 1700, h: 420, a: 5.4 }, map: [[9900, 1500], [18000, 8000]], fmt: pts },
];
