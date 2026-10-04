// In-race HUD. DOM/SVG only. `update(state)` is called every frame: it caches every displayed value and only touches the DOM when a
// value actually changes (the standings tower runs at 10 Hz, the minimap at 30 Hz, the live lap timer at 20 Hz).
import { h, html, setBadge, badgeVars, colorsFromHex, fmtLap, fmtClock, fmtGap, Txt, clamp } from './util.js';
import { ICON } from './icons.js';

const KPH_MPH = 0.621371;
const NLED = 10;
const TOWER_MAX = 22;
const MAP_W = 232, MAP_H = 112, MAP_PAD = 9;

const FLAGS = {
  green: { cls: 'green', title: 'Green flag', sub: 'Racing', ms: 3500 },
  yellow: { cls: 'yellow', title: 'Yellow flag', sub: 'Caution · no passing' },
  white: { cls: 'white', title: 'White flag', sub: 'Final lap' },
  checkered: { cls: 'checkered', title: 'Checkered flag', sub: 'Race finished' },
  red: { cls: 'red', title: 'Red flag', sub: 'Session stopped' },
  blue: { cls: 'blue', title: 'Blue flag', sub: 'Let faster cars through' },
  black: { cls: 'black', title: 'Black flag', sub: 'Report to pit road' },
};

function pol(c, r, deg) { const a = (deg * Math.PI) / 180; return [c + r * Math.cos(a), c + r * Math.sin(a)]; }
const DIAL = 232, DC = 116, DR = 88;
function arcPath() { const [x0, y0] = pol(DC, DR, 135), [x1, y1] = pol(DC, DR, 45); return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${DR} ${DR} 0 1 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`; }

/** short tower label: surname, or "THE KING" style nicknames */
export function towerName(name) {
  let n = String(name || '?').trim();
  const nick = n.match(/["“]([^"”]+)["”]/);
  if (nick && /^the\s/i.test(nick[1])) return nick[1].toUpperCase();
  n = n.replace(/["“][^"”]*["”]/g, '').replace(/\s+(jr|sr|ii|iii)\.?$/i, '').trim();
  const w = n.split(/\s+/);
  return (w[w.length - 1] || n).toUpperCase();
}

const CAR_SVG = `<svg viewBox="0 0 60 120" class="dm" aria-hidden="true">
<path class="dm-body" d="M30 4c11 0 17 6 18 17l3 22c1 4 1 8 0 12l-1 28c0 8-2 13-4 17-3 4-9 6-16 6s-13-2-16-6c-2-4-4-9-4-17l-1-28c-1-4-1-8 0-12l3-22C13 10 19 4 30 4z"/>
<path class="dm-glass" d="M20 44c4-3 16-3 20 0l2 12c-6 3-18 3-24 0z"/><path class="dm-glass" d="M21 78c6 2 12 2 18 0l-1 9c-5 2-11 2-16 0z"/>
<path class="z zf" d="M12 22C14 10 20 4 30 4s16 6 18 18c-6-4-12-6-18-6s-12 2-18 6z"/>
<path class="z zr" d="M14 98c5 3 11 4 16 4s11-1 16-4c-2 12-8 20-16 20s-14-8-16-20z"/>
<path class="z zl" d="M12 22c6-4 12-6 18-6v82c-6 0-12-1-16-4l-1-28c-1-4-1-8 0-12z"/>
<path class="z zd" d="M48 22c-6-4-12-6-18-6v82c6 0 12-1 16-4l1-28c1-4 1-8 0-12z"/>
</svg>`;

export class Hud {
  constructor(ui, layerEl, overlayEl) {
    this.ui = ui;
    this.track = ui.track;
    this.units = 'mph';
    this.visible = true;
    this.maxRows = 13;
    this.compact = false;
    this.last = null;
    this._c = {};            // value cache
    this._tTower = 0; this._tMap = 0; this._tCur = 0;
    this._byPos = []; this._idx = new Int16Array(TOWER_MAX);
    this.el = layerEl; this.overlay = overlayEl;
    this._flagTimer = 0; this._radioTimer = 0;
    this._build();
  }

  // ------------------------------------------------------------------ DOM
  _build() {
    const el = this.el;
    el.classList.add('pc-hud');
    el.innerHTML = `
<div class="hud-tl"><div class="tw">
  <div class="tw-h"><span class="tw-flag"></span><span class="tw-t">Standings</span><span class="tw-lap"></span></div>
  <div class="tw-rows"></div>
</div></div>

<div class="hud-tc"><div class="hud-btns"><button type="button" class="hb-pause" aria-label="Pause">II</button><button type="button" class="hb-pit" aria-label="Request pit stop">PIT</button></div><div class="lp">
  <div class="lp-a"><span class="lp-k">Lap</span><b class="lp-n">1</b><span class="lp-of">/ 10</span></div>
  <div class="lp-b"><span class="lp-ck">Elapsed</span><b class="lp-clk">0:00</b></div>
  <i class="lp-strip"></i>
</div></div>

<div class="hud-tr">
  <div class="mm"><svg class="mm-svg" viewBox="0 0 ${MAP_W} ${MAP_H}" aria-hidden="true"></svg><span class="mm-t">LAIS</span></div>
  <div class="tb">
    <div class="tb-r cur"><span class="k">Lap</span><b class="v">-:--.---</b></div>
    <div class="tb-r last"><span class="k">Last</span><b class="v">-:--.---</b><em class="d"></em></div>
    <div class="tb-r best"><span class="k">Best</span><b class="v">-:--.---</b></div>
  </div>
  <div class="gp">
    <div class="gp-r ahead"><span class="ar">▲</span><span class="nb sm"></span><span class="gn"></span><b class="gv"></b></div>
    <div class="gp-r behind"><span class="ar">▼</span><span class="nb sm"></span><span class="gn"></span><b class="gv"></b></div>
  </div>
</div>

<div class="hud-bl">
  <div class="st">
    <div class="st-car">
      <div class="ty fl"><b class="w">100</b><span class="bar"><i></i></span><em class="t">--°</em></div>
      <div class="ty fr"><b class="w">100</b><span class="bar"><i></i></span><em class="t">--°</em></div>
      ${CAR_SVG}
      <div class="ty rl"><b class="w">100</b><span class="bar"><i></i></span><em class="t">--°</em></div>
      <div class="ty rr"><b class="w">100</b><span class="bar"><i></i></span><em class="t">--°</em></div>
    </div>
    <div class="st-side">
      <div class="fuel"><span class="fi">${ICON.fuel}</span><span class="fb"><i></i></span><b class="fp">100</b></div>
      <div class="draft"><span class="di">${ICON.draft}</span>Draft</div>
    </div>
  </div>
</div>

<div class="hud-bc">
  <div class="pitb" hidden>
    <div class="pit-h"><span class="pit-k">Pit road</span><span class="pit-l">Limiter</span><span class="pit-v"><b>55</b><i>MPH</i></span></div>
    <div class="pit-bar"><i class="pit-fill"></i><u class="pit-mark"></u></div>
  </div>
  <div class="cl">
    <div class="pedal brk"><i></i><span>BRK</span></div>
    <div class="dial">
      <svg viewBox="0 0 ${DIAL} ${DIAL}" aria-hidden="true">
        <circle class="d-face" cx="${DC}" cy="${DC}" r="${DR + 18}"/>
        <path class="d-bg" d="${arcPath()}" pathLength="100"/>
        <path class="d-red" d="${arcPath()}" pathLength="100"/>
        <path class="d-fg" d="${arcPath()}" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
        <g class="d-ticks"></g>
      </svg>
      <div class="d-in">
        <div class="leds">${'<i></i>'.repeat(NLED)}</div>
        <div class="gear">N</div>
        <div class="spd"><b>0</b><span>MPH</span></div>
        <div class="steer"><i class="sk"></i><b class="latg">0.0G</b></div>
      </div>
    </div>
    <div class="pedal thr"><i></i><span>THR</span></div>
  </div>
</div>

<div class="hud-br">
  <div class="pos"><span class="pos-p">P</span><b class="pos-n">1</b><span class="pos-of">/ 1</span></div>
</div>`;

    const q = (s) => el.querySelector(s);
    const R = this.r = {};
    R.tw = q('.tw'); R.twRows = q('.tw-rows'); R.twFlag = q('.tw-flag'); R.twLap = new Txt(q('.tw-lap'), '');
    q('.hb-pause').addEventListener('click', () => this.ui.emit('pause'));
    q('.hb-pit').addEventListener('click', () => this.ui.emit('pit-request'));
    R.lp = q('.lp'); R.lpN = new Txt(q('.lp-n'), '1'); R.lpOf = new Txt(q('.lp-of'), '/ 10'); R.lpClk = new Txt(q('.lp-clk'), '0:00'); R.lpK = new Txt(q('.lp-k'), 'Lap'); R.lpCk = q('.lp-ck');
    R.mm = q('.mm-svg'); R.tb = q('.tb');
    R.cur = new Txt(q('.tb-r.cur .v'), '-:--.---'); R.last = new Txt(q('.tb-r.last .v'), '-:--.---'); R.best = new Txt(q('.tb-r.best .v'), '-:--.---'); R.lastD = new Txt(q('.tb-r.last .d'), '');
    R.lastRow = q('.tb-r.last'); R.bestRow = q('.tb-r.best');
    R.gpA = this._gapRow(q('.gp-r.ahead')); R.gpB = this._gapRow(q('.gp-r.behind')); R.gp = q('.gp');
    R.ty = ['fl', 'fr', 'rl', 'rr'].map((k) => { const e = q('.ty.' + k); return { e, w: new Txt(e.querySelector('.w'), '100'), t: new Txt(e.querySelector('.t'), '--°'), fill: e.querySelector('.bar i') }; });
    R.dm = q('.dm'); R.dz = { front: q('.zf'), rear: q('.zr'), left: q('.zl'), right: q('.zd') };
    R.fuel = q('.fuel'); R.fuelFill = q('.fb i'); R.fuelP = new Txt(q('.fp'), '100');
    R.draft = q('.draft');
    R.pit = q('.pitb'); R.pitV = new Txt(q('.pit-v b'), '55'); R.pitU = new Txt(q('.pit-v i'), 'MPH'); R.pitFill = q('.pit-fill'); R.pitMark = q('.pit-mark'); R.pitLim = q('.pit-l');
    R.dialSvg = q('.dial svg'); R.arcFg = q('.d-fg'); R.arcRed = q('.d-red'); R.ticks = q('.d-ticks'); R.leds = [...el.querySelectorAll('.leds i')];
    R.gear = new Txt(q('.gear'), 'N'); R.gearEl = q('.gear'); R.spd = new Txt(q('.spd b'), '0'); R.unit = new Txt(q('.spd span'), 'MPH');
    R.brk = q('.pedal.brk i'); R.thr = q('.pedal.thr i');
    R.sk = q('.sk'); R.lg = new Txt(q('.latg'), '0.0G'); R.dial = q('.dial');
    R.pos = new Txt(q('.pos-n'), '1'); R.posOf = new Txt(q('.pos-of'), '/ 1'); R.posBox = q('.pos'); R.posP = q('.pos-p');

    // tower rows
    R.rows = [];
    for (let i = 0; i < TOWER_MAX; i++) {
      const row = h('div', { class: 'tw-r', hidden: true }, h('span', { class: 'p' }), h('span', { class: 'nb sm' }), h('span', { class: 'n' }), h('span', { class: 'g' }));
      R.twRows.append(row);
      R.rows.push({ el: row, pos: -1, id: null, st: -1, gk: -99999, posT: new Txt(row.firstChild, ''), nb: row.children[1], nT: new Txt(row.children[2], ''), gT: new Txt(row.children[3], ''), cut: false });
    }

    // minimap
    this._buildMap();
    this._buildDialTicks(9000, 8200);

    // overlay: countdown, toasts, flag, radio
    const ov = this.overlay;
    ov.classList.add('pc-ovl');
    ov.innerHTML = `
<div class="cd" hidden><div class="cd-l"><i></i><i></i><i></i></div><div class="cd-n"></div></div>
<div class="flag" hidden><i class="fl-sw"></i><div class="fl-t"><b></b><span></span></div></div>
<div class="toasts"></div>
<div class="radio" hidden><span class="rd-i">${ICON.radio}</span><div class="rd-t"><b></b><span></span></div></div>`;
    R.cd = ov.querySelector('.cd'); R.cdN = ov.querySelector('.cd-n'); R.cdL = [...ov.querySelectorAll('.cd-l i')];
    R.flag = ov.querySelector('.flag'); R.flagT = ov.querySelector('.fl-t b'); R.flagS = ov.querySelector('.fl-t span');
    R.toasts = ov.querySelector('.toasts');
    R.radio = ov.querySelector('.radio'); R.radioS = ov.querySelector('.rd-t b'); R.radioT = ov.querySelector('.rd-t span');
  }

  _gapRow(e) { return { e, nb: e.querySelector('.nb'), n: new Txt(e.querySelector('.gn'), ''), v: new Txt(e.querySelector('.gv'), ''), id: null, k: -9 }; }

  /** swap the circuit (rebuilds the minimap polyline + pit lane) */
  setTrack(track) {
    this.track = track; this.r.mm.textContent = ''; this._buildMap();
    this._c.nrows = -1;
  }

  _buildMap() {
    const t = this.track, svg = this.r.mm;
    const NS = 'http://www.w3.org/2000/svg';
    const mk = (tag, a) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); return e; };
    this.map = { xs: null, ys: null, dots: [], n: 0 };
    if (!t || !t.X) return;
    const b = t.bounds, w = b.maxX - b.minX, hgt = b.maxZ - b.minZ;
    const sc = Math.min((MAP_W - 2 * MAP_PAD) / w, (MAP_H - 2 * MAP_PAD) / hgt);
    const ox = (MAP_W - w * sc) / 2, oy = (MAP_H - hgt * sc) / 2;
    const N = t.N, xs = new Float32Array(N + 1), ys = new Float32Array(N + 1);
    for (let i = 0; i <= N; i++) { const k = i % N; xs[i] = ox + (t.X[k] - b.minX) * sc; ys[i] = oy + (t.Z[k] - b.minZ) * sc; }
    this.map.xs = xs; this.map.ys = ys; this.map.ds = t.ds; this.map.N = N;
    let d = '';
    for (let i = 0; i < N; i += 3) d += (i ? 'L' : 'M') + xs[i].toFixed(1) + ' ' + ys[i].toFixed(1);
    d += 'Z';
    svg.append(mk('path', { d, class: 'mm-out' }), mk('path', { d, class: 'mm-in' }));
    // pit lane
    if (t.pit && t.sample) {
      const rel = t.pit.rel, tmp = {};
      let pd = '';
      for (let s = rel.laneStart, first = true; s <= rel.laneEnd; s += 12) {
        t.sample(t.wrapS(s), tmp);
        const x = (tmp.x + tmp.lx * t.pit.nLane - b.minX) * sc + ox, y = (tmp.z + tmp.lz * t.pit.nLane - b.minZ) * sc + oy;
        pd += (first ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1); first = false;
      }
      svg.append(mk('path', { d: pd, class: 'mm-pit' }));
    }
    // start/finish tick
    const sx = xs[0], sy = ys[0];
    const th = t.TH ? t.TH[0] : 0, nx = Math.cos(th), ny = -Math.sin(th); // left vector in (x,z)
    svg.append(mk('line', { x1: sx - nx * 4.5, y1: sy - ny * 4.5, x2: sx + nx * 4.5, y2: sy + ny * 4.5, class: 'mm-sf' }));
    const g = mk('g', { class: 'mm-dots' });
    for (let i = 0; i < 40; i++) { const c = mk('circle', { r: 2.1, cx: -10, cy: -10, class: 'dot' }); g.append(c); this.map.dots.push({ e: c, x: -99, y: -99, col: '' }); }
    svg.append(g);
    const pr = mk('circle', { r: 7.5, cx: -10, cy: -10, class: 'dot-ring' }), pd2 = mk('circle', { r: 4, cx: -10, cy: -10, class: 'dot-me' });
    svg.append(pr, pd2);
    this.map.pRing = pr; this.map.pDot = pd2; this.map.px = -99; this.map.py = -99;
  }

  _buildDialTicks(maxRpm, redline) {
    const g = this.r.ticks; g.textContent = '';
    const NS = 'http://www.w3.org/2000/svg';
    const n = Math.floor(maxRpm / 1000);
    for (let k = 0; k <= n; k++) {
      const f = (k * 1000) / maxRpm, deg = 135 + 270 * f, red = k * 1000 >= redline;
      const [x0, y0] = pol(DC, DR + 12, deg), [x1, y1] = pol(DC, DR + (k % 2 === 0 ? 20 : 17), deg);
      const l = document.createElementNS(NS, 'line');
      l.setAttribute('x1', x0.toFixed(1)); l.setAttribute('y1', y0.toFixed(1)); l.setAttribute('x2', x1.toFixed(1)); l.setAttribute('y2', y1.toFixed(1));
      l.setAttribute('class', 'tk' + (red ? ' red' : '')); g.append(l);
      if (k % 1 === 0) {
        const [tx, ty] = pol(DC, DR + 29, deg);
        const t = document.createElementNS(NS, 'text'); t.setAttribute('x', tx.toFixed(1)); t.setAttribute('y', (ty + 3.6).toFixed(1)); t.setAttribute('text-anchor', 'middle');
        t.setAttribute('class', 'tl' + (red ? ' red' : '')); t.textContent = String(k); g.append(t);
      }
    }
    const rf = clamp(redline / maxRpm, 0.5, 1);
    this.r.arcRed.setAttribute('stroke-dasharray', `0 ${(rf * 100).toFixed(2)} ${((1 - rf) * 100).toFixed(2)} 200`);
    this._c.max = maxRpm; this._c.red = redline;
  }

  // ------------------------------------------------------------------ public controls
  setVisible(v) { this.visible = !!v; this.el.style.display = v ? '' : 'none'; }
  setUnits(u) {
    u = u === 'kph' ? 'kph' : 'mph';
    if (u === this.units) return;
    this.units = u; this._c.spd = -1; this._c.pitq = -1;
    this.r.unit.set(u.toUpperCase()); this.r.pitU.set(u.toUpperCase());
    if (this.last) this.update(this.last);
  }
  /** called by UI on resize: how many tower rows fit */
  layout(W, H, fs, compact) {
    this.compact = compact;
    const em = H / fs; // visible height in em
    let rows = Math.floor((em - 17.5) / 1.78);
    rows = compact ? Math.min(rows, 8) : rows;
    this.maxRows = clamp(rows, 6, TOWER_MAX);
    this._c.nrows = -1; this._tTower = 0;
    if (this.last) this._tower(this.last, 1e9);
  }
  reset() {
    this.r.toasts.textContent = ''; this.r.radio.hidden = true; this.r.flag.hidden = true; this._flag = null; this.r.cd.hidden = true; this._cd = null;
    clearTimeout(this._flagTimer); clearTimeout(this._radioTimer); clearTimeout(this._cdT);
    this._c = { max: this._c.max, red: this._c.red }; this._tTower = this._tMap = this._tCur = 0; for (const r of this.r.rows) { r.id = null; r.pos = -1; r.st = -1; r.gk = -99999; r.el.hidden = true; } this.r.cdN.textContent = ''; }

  // ------------------------------------------------------------------ per-frame update
  update(state) {
    if (!state) return;
    this.last = state;
    const now = performance.now();
    const p = state.player, r = state.race;
    if (state.standings && now - this._tTower > 100) { this._tTower = now; this._tower(state, now); }
    if (p) this._player(p, r, now);
    if (r) this._race(r, p);
    if (state.cars && now - this._tMap > 33) { this._tMap = now; this._map(state.cars); }
  }

  _player(p, r, now) {
    const c = this._c, R = this.r;
    // ---- speed / gear / rpm
    const spd = ((this.units === 'mph' ? p.speedKph * KPH_MPH : p.speedKph) + 0.5) | 0;
    if (spd !== c.spd) { c.spd = spd; R.spd.set(String(spd < 0 ? -spd : spd)); }
    const g = p.gear | 0;
    if (g !== c.gear) { c.gear = g; R.gear.set(g === 0 ? 'N' : g < 0 ? 'R' : String(g)); }
    const max = p.maxRpm || 9000, red = p.redlineRpm || max * 0.92;
    if (max !== c.max || red !== c.red) this._buildDialTicks(max, red);
    const f = clamp(p.rpm / max, 0, 1);
    const rq = (f * 250 + 0.5) | 0;
    if (rq !== c.rq) { c.rq = rq; R.arcFg.setAttribute('stroke-dashoffset', (100 - rq * 0.4).toFixed(1)); }
    const rr = p.rpm / red;
    const heat = rr >= 0.985 ? 2 : rr >= 0.93 ? 1 : 0;
    if (heat !== c.heat) { c.heat = heat; R.dial.classList.toggle('warm', heat === 1); R.dial.classList.toggle('hot', heat === 2); }
    const lit = clamp(Math.floor(((rr - 0.8) / 0.2) * (NLED + 0.999)), 0, NLED);
    if (lit !== c.lit) { c.lit = lit; for (let i = 0; i < NLED; i++) R.leds[i].classList.toggle('on', i < lit); R.dial.classList.toggle('blink', lit >= NLED); }
    // ---- pedals / steer / g
    const tq = (p.throttle * 100 + 0.5) | 0; if (tq !== c.tq) { c.tq = tq; R.thr.style.transform = 'scaleY(' + tq / 100 + ')'; }
    const bq = (p.brake * 100 + 0.5) | 0; if (bq !== c.bq) { c.bq = bq; R.brk.style.transform = 'scaleY(' + bq / 100 + ')'; }
    const sq = ((clamp(p.steer, -1, 1) * 50 + 50) + 0.5) | 0; if (sq !== c.sq) { c.sq = sq; R.sk.style.left = sq + '%'; }
    const gq = Math.round(Math.abs(p.latG || 0) * 10); if (gq !== c.gq) { c.gq = gq; R.lg.set((gq / 10).toFixed(1) + 'G'); }
    // ---- fuel
    const fq = (clamp(p.fuelPct, 0, 1) * 200 + 0.5) | 0;
    if (fq !== c.fq) { c.fq = fq; R.fuelFill.style.transform = 'scaleX(' + fq / 200 + ')'; R.fuelP.set(String(Math.round(fq / 2))); R.fuel.classList.toggle('low', fq < 60); R.fuel.classList.toggle('crit', fq < 30); }
    // ---- tyres
    const wear = p.tireWear, temp = p.tireTemp;
    if (wear) for (let i = 0; i < 4; i++) {
      const t = R.ty[i], w = ((wear[i] ?? 1) * 100 + 0.5) | 0, tc = temp ? (((temp[i] ?? 80) / 2) | 0) : 0;
      if (w !== c['w' + i]) { c['w' + i] = w; t.w.set(String(w)); t.fill.style.transform = 'scaleY(' + w / 100 + ')'; t.e.classList.toggle('worn', w < 25); }
      if (tc !== c['t' + i]) { c['t' + i] = tc; t.t.set(tc * 2 + '°'); t.e.style.setProperty('--tc', tempColor(tc * 2)); }
    }
    // ---- damage
    const d = p.damage;
    if (d) { this._dmg('front', d.front); this._dmg('rear', d.rear); this._dmg('left', d.left); this._dmg('right', d.right); }
    // ---- draft
    const dr = p.drafting ? 1 : 0; if (dr !== c.draft) { c.draft = dr; R.draft.classList.toggle('on', !!dr); }
    // ---- pit limiter
    const pit = p.inPit ? 1 : 0;
    if (pit !== c.pit) { c.pit = pit; R.pit.hidden = !pit; R.dial.classList.toggle('inpit', !!pit); c.pitq = -1; }
    if (pit) {
      const lim = p.pitLimit || 88.6;
      const limU = ((this.units === 'mph' ? lim * KPH_MPH : lim) + 0.5) | 0;
      if (limU !== c.pitLim) { c.pitLim = limU; R.pitV.set(String(limU)); R.pitMark.style.left = (100 / 1.3).toFixed(1) + '%'; }
      const pq = (clamp(p.speedKph / (lim * 1.3), 0, 1) * 100 + 0.5) | 0;
      if (pq !== c.pitq) { c.pitq = pq; R.pitFill.style.width = pq + '%'; R.pit.classList.toggle('over', p.speedKph > lim * 1.015); }
      const lo = p.pitLimiterOn ? 1 : 0; if (lo !== c.pitOn) { c.pitOn = lo; R.pit.classList.toggle('lim', !!lo); }
    }
    // ---- timing board (cur lap at 20 Hz)
    if (now - this._tCur > 50) { this._tCur = now; R.cur.set(fmtLap(p.curLap)); }
    const lq = ((p.lastLap || 0) * 1000) | 0, bq2 = ((p.bestLap || 0) * 1000) | 0;
    if (lq !== c.last) { c.last = lq; R.last.set(fmtLap(p.lastLap)); c.lastT = true; this._lastDelta(p); }
    if (bq2 !== c.best) { c.best = bq2; R.best.set(fmtLap(p.bestLap)); this._lastDelta(p); }
    // ---- position / gaps
    const tt = r && r.mode === 'timetrial';
    if (tt !== c.tt) { c.tt = tt; this.el.classList.toggle('is-tt', !!tt); R.lpK.set(tt ? 'Lap' : 'Lap'); }
    const pos = p.position | 0, tot = p.total | 0;
    if (pos !== c.pos) { c.pos = pos; R.pos.set(String(pos)); R.posBox.classList.toggle('lead', pos === 1); }
    if (tot !== c.tot) { c.tot = tot; R.posOf.set('/ ' + tot); }
    this._gap(R.gpA, p.gapAhead, pos > 1 ? this._at(pos - 1) : null, true, pos);
    this._gap(R.gpB, p.gapBehind, tot && pos < tot ? this._at(pos + 1) : null, false, pos);
  }

  _at(position) { // standings entry at a given position (uses the cached sorted array)
    const bp = this._byPos; return bp[position - 1] || null;
  }

  _lastDelta(p) {
    const R = this.r, l = p.lastLap, b = p.bestLap;
    if (l > 0 && b > 0) {
      const d = l - b;
      R.lastD.set(Math.abs(d) < 0.0005 ? 'BEST' : (d > 0 ? '+' : '-') + Math.abs(d).toFixed(3));
      R.lastRow.classList.toggle('pb', Math.abs(d) < 0.0005);
    } else { R.lastD.set(''); R.lastRow.classList.remove('pb'); }
  }

  _gap(row, gap, entry, ahead, pos) {
    let k, text;
    if (ahead && pos <= 1) { k = -1; text = 'LEADER'; }
    else if (gap == null || !isFinite(gap)) { k = -2; text = '—'; }
    else { k = (gap * 100 + 0.5) | 0; text = null; }
    const id = entry ? entry.id : null;
    if (id !== row.id) {
      row.id = id; row.e.classList.toggle('none', !entry);
      if (entry) { setBadge(row.nb, this._colors(entry), entry.number); row.n.set(towerName(entry.name)); } else row.n.set('');
    }
    if (k !== row.k) { row.k = k; row.v.set(text !== null ? text : fmtGap(gap, '').replace(/^/, '')); }
  }

  _colors(e) { const r = this.ui.byId[e.id]; return r ? r.colors : colorsFromHex(e.color); }

  _dmg(zone, v) {
    const c = this._c, k = 'd' + zone, q = (clamp(v || 0, 0, 1) * 20 + 0.5) | 0;
    if (q === c[k]) return;
    c[k] = q;
    const d = q / 20;
    const z = this.r.dz[zone];
    z.style.fill = d < 0.02 ? 'rgba(47,224,123,.28)' : `hsla(${Math.round(120 - d * 125)},95%,52%,${(0.45 + d * 0.5).toFixed(2)})`;
  }

  _race(r, p) {
    const c = this._c, R = this.r;
    const lap = r.lap | 0, laps = r.laps | 0;
    const tt = r.mode === 'timetrial';
    if (lap !== c.lap) { c.lap = lap; R.lpN.set(String(lap)); }
    if (laps !== c.laps || tt !== c.ttl) { c.laps = laps; c.ttl = tt; R.lpOf.set(tt || !laps ? '' : '/ ' + laps); }
    const fin = laps > 0 && lap >= laps && !tt;
    if (fin !== c.fin) { c.fin = fin; R.lp.classList.toggle('final', fin); }
    const el = (r.elapsed | 0); if (el !== c.el) { c.el = el; R.lpClk.set(fmtClock(r.elapsed)); }
    R.twLap.set(tt ? 'TIME TRIAL' : (laps ? `LAP ${lap}/${laps}` : `LAP ${lap}`));
    if (r.flag !== c.flagState) { c.flagState = r.flag; this._setFlag(r.flag, true); }
  }

  // ------------------------------------------------------------------ standings tower
  _tower(state, now) {
    const st = state.standings, n = st.length, R = this.r;
    const bp = this._byPos; bp.length = n;
    let sorted = true;
    for (let i = 0; i < n; i++) { bp[i] = st[i]; if (i && st[i].position < st[i - 1].position) sorted = false; }
    if (!sorted) bp.sort(byPosition);
    let pi = 0;
    for (let i = 0; i < n; i++) if (bp[i].isPlayer) { pi = i; break; }
    const rows = Math.min(this.maxRows, n);
    const idx = this._idx;
    if (n <= rows || pi < rows - 3) { for (let i = 0; i < rows; i++) idx[i] = i; }
    else {
      idx[0] = 0;
      const w0 = clamp(pi - Math.floor((rows - 1) / 2), 1, n - (rows - 1));
      for (let i = 1; i < rows; i++) idx[i] = w0 + i - 1;
    }
    for (let i = 0; i < TOWER_MAX; i++) {
      const slot = R.rows[i];
      if (i >= rows) { if (slot.pos !== -2) { slot.pos = -2; slot.el.hidden = true; slot.id = null; slot.st = -1; } continue; }
      const e = bp[idx[i]];
      if (slot.pos === -2 || slot.el.hidden) { slot.el.hidden = false; slot.pos = -1; }
      if (slot.pos !== e.position) { slot.pos = e.position; slot.posT.set(String(e.position)); }
      if (slot.id !== e.id) { slot.id = e.id; setBadge(slot.nb, this._colors(e), e.number); slot.nT.set(towerName(e.name)); }
      let gk, gt = null;
      if (e.retired) { gk = -3; gt = 'OUT'; }
      else if (e.inPit) { gk = -4; gt = 'PIT'; }
      else if (e.position === 1) { gk = -1; gt = 'LEADER'; }
      else if (e.lapsDown > 0) { gk = 1000000 + e.lapsDown; gt = '+' + e.lapsDown + (e.lapsDown > 1 ? ' LAPS' : ' LAP'); }
      else { gk = (e.gap * 100 + 0.5) | 0; }
      if (gk !== slot.gk) { slot.gk = gk; slot.gT.set(gt !== null ? gt : fmtGap(e.gap)); }
      const flags = (e.isPlayer ? 1 : 0) | (e.inPit ? 2 : 0) | (e.retired ? 4 : 0) | (i === 1 && idx[1] !== 1 ? 8 : 0);
      if (flags !== slot.st) {
        slot.st = flags; const cl = slot.el.classList;
        cl.toggle('me', !!(flags & 1)); cl.toggle('pit', !!(flags & 2)); cl.toggle('out', !!(flags & 4)); cl.toggle('cut', !!(flags & 8));
      }
    }
  }

  // ------------------------------------------------------------------ minimap
  _map(cars) {
    const m = this.map; if (!m.xs) return;
    const n = Math.min(cars.length, 40), xs = m.xs, ys = m.ys, inv = 1 / m.ds, N = m.N;
    let slot = 0;
    for (let i = 0; i < n; i++) {
      const cr = cars[i];
      let f = cr.s * inv; f -= Math.floor(f / N) * N;
      const i0 = f | 0, t = f - i0;
      const x = xs[i0] + (xs[i0 + 1] - xs[i0]) * t, y = ys[i0] + (ys[i0 + 1] - ys[i0]) * t;
      if (cr.isPlayer) {
        if (Math.abs(x - m.px) > 0.1 || Math.abs(y - m.py) > 0.1) { m.px = x; m.py = y; m.pRing.setAttribute('cx', x.toFixed(1)); m.pRing.setAttribute('cy', y.toFixed(1)); m.pDot.setAttribute('cx', x.toFixed(1)); m.pDot.setAttribute('cy', y.toFixed(1)); }
        continue;
      }
      const d = m.dots[slot++];
      if (Math.abs(x - d.x) > 0.1 || Math.abs(y - d.y) > 0.1) { d.x = x; d.y = y; d.e.setAttribute('cx', x.toFixed(1)); d.e.setAttribute('cy', y.toFixed(1)); }
      if (cr.color !== d.col) { d.col = cr.color; d.e.setAttribute('fill', cr.color || '#fff'); }
    }
    for (let i = slot; i < m.n; i++) { const d = m.dots[i]; if (d.x !== -99) { d.x = -99; d.e.setAttribute('cx', -10); } }
    m.n = slot;
  }

  // ------------------------------------------------------------------ countdown / flags / toasts / radio
  setCountdown(v) {
    const R = this.r;
    if (v === null || v === undefined || v === false) { R.cd.hidden = true; this._cd = null; return; }
    if (v === this._cd) return;
    this._cd = v;
    R.cd.hidden = false;
    const go = typeof v === 'string';
    const num = go ? 3 : clamp(Number(v) | 0, 0, 3);
    const lit = go ? 3 : 4 - clamp(num, 1, 3); // 3 -> 1 light, 2 -> 2, 1 -> 3
    R.cdL.forEach((l, i) => { l.className = go ? 'g' : i < lit ? 'r' : ''; });
    R.cdN.textContent = go ? String(v).toUpperCase() : String(num);
    R.cdN.className = 'cd-n' + (go ? ' go' : '');
    R.cd.classList.remove('pop'); void R.cd.offsetWidth; R.cd.classList.add('pop');
    if (go) { clearTimeout(this._cdT); this._cdT = setTimeout(() => { if (this._cd === v) { R.cd.hidden = true; } }, 1600); }
  }

  showFlag(f) { this._setFlag(f, false); }
  _setFlag(f, fromState) {
    const R = this.r;
    const key = f && FLAGS[f] ? f : null;
    if (this._flag === key) return;
    this._flag = key;
    clearTimeout(this._flagTimer);
    R.lp.dataset.flag = key || 'none'; R.twFlag.dataset.flag = key || 'none';
    if (!key) { R.flag.hidden = true; return; }
    const F = FLAGS[key];
    R.flag.hidden = false; R.flag.className = 'flag ' + F.cls;
    R.flagT.textContent = F.title; R.flagS.textContent = F.sub;
    R.flag.classList.remove('pop'); void R.flag.offsetWidth; R.flag.classList.add('pop');
    if (F.ms) this._flagTimer = setTimeout(() => { R.flag.hidden = true; }, F.ms);
  }

  toast(text, kind = 'info', ms = 2600) {
    const box = this.r.toasts;
    const t = h('div', { class: 'toast ' + kind }, h('i'), h('span', null, String(text)));
    box.append(t);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, ms);
    return t;
  }

  radio(sender, text, ms = 5500) {
    const R = this.r;
    R.radioS.textContent = typeof sender === 'object' && sender ? sender.name : String(sender || 'Crew');
    R.radioT.textContent = String(text);
    R.radio.hidden = false; R.radio.classList.remove('pop'); void R.radio.offsetWidth; R.radio.classList.add('pop');
    clearTimeout(this._radioTimer);
    this._radioTimer = setTimeout(() => { R.radio.hidden = true; }, ms);
  }
}

function byPosition(a, b) { return a.position - b.position; }

/** tyre temperature (°C) -> colour: blue (cold) .. green (optimal 80-100) .. orange .. red (overheating) */
const _tc = new Map();
function tempColor(t) {
  let v = _tc.get(t);
  if (v) return v;
  const hue = t < 60 ? 205 : t < 85 ? 205 - ((t - 60) / 25) * 85 : t < 105 ? 120 - ((t - 85) / 20) * 70 : t < 125 ? 50 - ((t - 105) / 20) * 50 : 0;
  v = `hsl(${Math.round(hue)},88%,55%)`;
  _tc.set(t, v);
  return v;
}
