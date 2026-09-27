// Glass-cockpit displays drawn with Canvas2D: Airbus PFD, ND, E/WD, SD, MCDU and FCU.
// Each display has paint(state) + rate (Hz) so GaugeScheduler (gauges.js) can refresh it.
import * as THREE from 'three';
import { makeCanvas, FONT } from '../models/core/materials.js';
import { lonLatToLocal, PLACES } from '../../core/geo.js';

const KT = 1.943844, FT = 3.28084, FPM = 196.8504, D2R = Math.PI / 180, MAGVAR = 12.9;
const MONO = '"DejaVu Sans Mono", "Liberation Mono", Menlo, Consolas, monospace';
const C = { green: '#35e06a', cyan: '#3fd6ff', amber: '#ffae20', white: '#f4f4f4', magenta: '#ff5ef0', yellow: '#ffe23a', red: '#ff3b30', grey: '#6b7178' };

export class Display {
  constructor(size = 512, rate = 15) {
    this.S = size; this.rate = rate; this.acc = 1;
    this.canvas = makeCanvas(size, size);
    this.g = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
  }
  paint(state) { const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, this.S, this.S); this.draw(g, this.S, state); this.tex.needsUpdate = true; }
}
const T = (g, s, x, y, px, col = C.white, align = 'center', font = MONO, w = '600') => { g.font = `${w} ${px}px ${font}`; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); };
const L = (g, x0, y0, x1, y1, col, w = 2) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };

// ------------------------------------------------------------------------------------ PFD
export class PFD extends Display {
  constructor() { super(512, 20); }
  draw(g, S, st) {
    const ias = (st.ias || 0) * KT, alt = (st.altitude || 0) * FT, vs = (st.vs || 0) * FPM;
    const pitch = st.pitch || 0, roll = (st.roll || 0) * D2R, hdg = ((st.heading || 0) - MAGVAR + 360) % 360;
    const cx = 250, cy = 250, ppd = 7.2;
    // attitude
    g.save(); g.beginPath(); g.rect(120, 90, 262, 290); g.clip();
    g.translate(cx, cy); g.rotate(-roll); g.translate(0, pitch * ppd);
    g.fillStyle = '#2c7fd6'; g.fillRect(-400, -800, 800, 800);
    g.fillStyle = '#8a5a26'; g.fillRect(-400, 0, 800, 800);
    L(g, -400, 0, 400, 0, C.white, 2.5);
    for (let p = -30; p <= 30; p += 2.5) {
      if (!p) continue;
      const y = -p * ppd, w = p % 10 === 0 ? 70 : p % 5 === 0 ? 38 : 18;
      L(g, -w / 2, y, w / 2, y, C.white, 2);
      if (p % 10 === 0) { T(g, String(Math.abs(p)), -w / 2 - 18, y, 16); T(g, String(Math.abs(p)), w / 2 + 18, y, 16); }
    }
    g.restore();
    // bank scale + roll index
    g.save(); g.translate(cx, cy);
    g.strokeStyle = C.white; g.lineWidth = 2;
    for (const b of [-45, -30, -20, -10, 0, 10, 20, 30, 45]) { const a = b * D2R; const r0 = 118, r1 = b % 30 === 0 ? 134 : 126; g.beginPath(); g.moveTo(Math.sin(a) * r0, -Math.cos(a) * r0); g.lineTo(Math.sin(a) * r1, -Math.cos(a) * r1); g.stroke(); }
    g.rotate(-roll);
    g.fillStyle = C.yellow; g.beginPath(); g.moveTo(0, -116); g.lineTo(-10, -100); g.lineTo(10, -100); g.closePath(); g.fill();
    g.restore();
    // aircraft symbol
    g.fillStyle = '#000'; g.strokeStyle = C.yellow; g.lineWidth = 3;
    for (const s of [-1, 1]) { g.fillRect(cx + s * 40 - (s < 0 ? 40 : 0), cy - 4, 40, 8); g.strokeRect(cx + s * 40 - (s < 0 ? 40 : 0), cy - 4, 40, 8); }
    g.fillRect(cx - 5, cy - 5, 10, 10); g.strokeRect(cx - 5, cy - 5, 10, 10);
    // speed tape
    g.fillStyle = '#3b4148'; g.fillRect(40, 90, 70, 290);
    g.save(); g.beginPath(); g.rect(40, 90, 70, 290); g.clip();
    const spx = 3.6;
    for (let v = Math.floor((ias - 45) / 10) * 10; v <= ias + 45; v += 10) {
      if (v < 30) continue;
      const y = cy - (v - ias) * spx;
      L(g, 96, y, 110, y, C.white, 2);
      if (v % 20 === 0) T(g, String(v).padStart(3, ' '), 70, y, 20);
    }
    g.restore();
    L(g, 38, cy, 118, cy, C.yellow, 3);
    g.fillStyle = C.yellow; g.beginPath(); g.moveTo(112, cy); g.lineTo(122, cy - 7); g.lineTo(122, cy + 7); g.closePath(); g.fill();
    // altitude tape
    g.fillStyle = '#3b4148'; g.fillRect(395, 90, 62, 290);
    g.save(); g.beginPath(); g.rect(395, 90, 62, 290); g.clip();
    const apx = 0.36;
    for (let a = Math.floor((alt - 450) / 100) * 100; a <= alt + 450; a += 100) {
      const y = cy - (a - alt) * apx;
      L(g, 395, y, 406, y, C.white, 2);
      if (a % 500 === 0) T(g, String(Math.round(a / 100)).padStart(3, '0'), 430, y, 18);
    }
    g.restore();
    g.fillStyle = '#000'; g.fillRect(398, cy - 18, 70, 36); g.strokeStyle = C.yellow; g.lineWidth = 2; g.strokeRect(398, cy - 18, 70, 36);
    T(g, String(Math.round(alt / 10) * 10).padStart(5, ' '), 433, cy, 20, C.green);
    // VSI
    g.fillStyle = '#3b4148'; g.fillRect(470, 130, 30, 210);
    const vy = cy - Math.max(-1, Math.min(1, vs / 2000)) * 95;
    L(g, 500, cy, 472, vy, C.green, 3);
    if (Math.abs(vs) > 200) T(g, String(Math.round(Math.abs(vs) / 100)).padStart(2, '0'), 486, vs > 0 ? 122 : 350, 15, C.green);
    // heading tape
    g.fillStyle = '#3b4148'; g.fillRect(140, 420, 222, 40);
    g.save(); g.beginPath(); g.rect(140, 420, 222, 40); g.clip();
    for (let h = Math.floor(hdg / 5) * 5 - 30; h <= hdg + 30; h += 5) {
      const x = cx - (hdg - h) * 5.5, hh = ((h % 360) + 360) % 360;
      L(g, x, 420, x, hh % 10 ? 428 : 434, C.white, 2);
      if (hh % 10 === 0) T(g, String(hh / 10).padStart(2, '0'), x, 446, 16);
    }
    g.restore();
    L(g, cx, 414, cx, 440, C.yellow, 3);
    // FMA
    g.strokeStyle = C.grey; g.lineWidth = 1.5;
    for (const x of [110, 210, 310, 400]) L(g, x, 8, x, 70, C.grey, 1.5);
    T(g, st.onGround ? 'MAN' : 'SPEED', 60, 22, 17, C.green); T(g, st.onGround ? 'TOGA' : '', 60, 44, 15, C.white);
    T(g, st.controls?.autopilot?.on ? 'ALT' : 'V/S', 160, 22, 17, C.green); T(g, st.controls?.autopilot?.on ? '' : `${vs >= 0 ? '+' : ''}${Math.round(vs / 100) * 100}`, 160, 44, 15, C.cyan);
    T(g, st.controls?.autopilot?.on ? 'HDG' : 'NAV', 260, 22, 17, C.green);
    T(g, 'CAT 3', 355, 22, 15, C.white); T(g, 'DUAL', 355, 44, 15, C.white);
    T(g, st.controls?.autopilot?.on ? 'AP1' : '', 455, 18, 15, C.white); T(g, '1FD2', 455, 38, 15, C.white); T(g, 'A/THR', 455, 58, 15, C.cyan);
    // mach / QNH
    T(g, `.${String(Math.round((st.mach || 0) * 1000)).padStart(3, '0')}`, 75, 405, 17, C.green);
    T(g, 'QNH 1013', 430, 405, 15, C.cyan);
    if (st.warnings?.stall || st.stall) T(g, 'STALL', cx, 330, 26, C.red, 'center', MONO, '700');
  }
}

// ------------------------------------------------------------------------------------ ND
const WPTS = [['KSFO', 'sfo'], ['GGB', 'goldenGateCenter'], ['OAK', 'oaklandDowntown'], ['SAU', 'sausalito'], ['ALCTZ', 'alcatraz'], ['BAYBR', 'bayBridgeWestAnch']]
  .map(([n, k]) => { const p = PLACES[k]; const l = lonLatToLocal(p.lon, p.lat); return { n, x: l.x, z: l.z }; });

export class ND extends Display {
  constructor() { super(512, 10); }
  draw(g, S, st) {
    const hdgT = st.heading || 0, hdg = ((hdgT - MAGVAR) + 360) % 360;
    const cx = 256, cy = 400, R = 300;
    T(g, `GS ${Math.round((st.gs || 0) * KT)}  TAS ${Math.round((st.tas || 0) * KT)}`, 12, 20, 17, C.white, 'left');
    const w = st.wind || null;
    T(g, w ? `${Math.round(w.dir || 0)}°/${Math.round(w.speed || 0)}` : '290°/8', 12, 44, 16, C.green, 'left');
    T(g, 'KOAK', 500, 20, 17, C.white, 'right'); T(g, '14.2NM', 500, 42, 16, C.green, 'right');
    // compass arc
    g.save(); g.beginPath(); g.rect(0, 60, S, S - 60); g.clip();
    g.translate(cx, cy); g.strokeStyle = C.white; g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, R, -Math.PI / 2 - 0.9, -Math.PI / 2 + 0.9); g.stroke();
    for (let h = 0; h < 360; h += 5) {
      const a = (h - hdg) * D2R; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 0.95) continue;
      const r1 = R - (h % 10 ? 10 : 18);
      L(g, Math.sin(a) * R, -Math.cos(a) * R, Math.sin(a) * r1, -Math.cos(a) * r1, C.white, 2);
      if (h % 30 === 0) { g.save(); g.rotate(a); T(g, String(h / 10), 0, -R + 34, 20); g.restore(); }
    }
    // range rings
    g.setLineDash([6, 8]); g.strokeStyle = 'rgba(255,255,255,0.6)';
    g.beginPath(); g.arc(0, 0, R / 2, -Math.PI / 2 - 0.9, -Math.PI / 2 + 0.9); g.stroke(); g.setLineDash([]);
    T(g, '10', -R / 2 * Math.sin(0.9) - 12, -R / 2 * Math.cos(0.9), 14, C.cyan);
    // waypoints (range 20 NM on the outer arc)
    const px = st.position?.x ?? 0, pz = st.position?.z ?? 0;
    const k = R / (20 * 1852), ht = hdgT * D2R;
    for (const wp of WPTS) {
      const dx = wp.x - px, dz = wp.z - pz;
      const east = dx, north = -dz;
      const fwd = east * Math.sin(ht) + north * Math.cos(ht), right = east * Math.cos(ht) - north * Math.sin(ht);
      const x = right * k, y = -fwd * k;
      if (y > 40 || Math.hypot(x, y) > R) continue;
      g.strokeStyle = C.magenta; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 7, y); g.lineTo(x, y + 7); g.lineTo(x - 7, y); g.closePath(); g.stroke();
      T(g, wp.n, x + 12, y, 15, C.magenta, 'left');
    }
    g.restore();
    // own aircraft + lubber
    g.strokeStyle = C.yellow; g.lineWidth = 4; g.beginPath(); g.moveTo(cx, cy - 20); g.lineTo(cx, cy + 20); g.moveTo(cx - 22, cy - 4); g.lineTo(cx + 22, cy - 4); g.moveTo(cx - 9, cy + 16); g.lineTo(cx + 9, cy + 16); g.stroke();
    L(g, cx, cy - R - 16, cx, cy - R + 4, C.yellow, 4);
    g.fillStyle = '#000'; g.fillRect(cx - 34, 70, 68, 30); g.strokeStyle = C.white; g.lineWidth = 2; g.strokeRect(cx - 34, 70, 68, 30);
    T(g, String(Math.round(hdg) % 360).padStart(3, '0'), cx, 86, 20, C.white);
  }
}

// ------------------------------------------------------------------------------------ E/WD
export class EWD extends Display {
  constructor(def) { super(512, 8); this.def = def; }
  draw(g, S, st) {
    const n1 = st.engine?.n1 || 0;
    for (const [i, x] of [[0, 130], [1, 380]]) {
      const cy = 110, R = 72;
      g.strokeStyle = C.white; g.lineWidth = 3; g.beginPath(); g.arc(x, cy, R, Math.PI * 0.8, Math.PI * 2.05); g.stroke();
      g.strokeStyle = C.red; g.beginPath(); g.arc(x, cy, R, Math.PI * 2.0, Math.PI * 2.1); g.stroke();
      const a = Math.PI * 0.8 + (Math.min(110, n1) / 110) * Math.PI * 1.25;
      L(g, x, cy, x + Math.cos(a) * (R + 6), cy + Math.sin(a) * (R + 6), C.green, 4);
      g.fillStyle = '#000'; g.fillRect(x - 6, cy + 18, 76, 32); g.strokeStyle = C.grey; g.lineWidth = 1.5; g.strokeRect(x - 6, cy + 18, 76, 32);
      T(g, n1.toFixed(1), x + 32, cy + 34, 22, C.green);
      // EGT mini arc
      const ey = 250;
      g.strokeStyle = C.white; g.lineWidth = 3; g.beginPath(); g.arc(x, ey, 44, Math.PI, Math.PI * 1.9); g.stroke();
      const egt = 400 + n1 * 4.2;
      const b = Math.PI + (egt / 1100) * Math.PI * 0.9;
      L(g, x, ey, x + Math.cos(b) * 50, ey + Math.sin(b) * 50, C.green, 4);
      T(g, String(Math.round(egt / 5) * 5), x, ey + 20, 20, C.green);
      T(g, (n1 * 0.93 + 8).toFixed(1), x, 318, 20, C.green);
      T(g, String(Math.round(300 + n1 * 28)), x, 350, 20, C.green);
      void i;
    }
    T(g, 'N1', 256, 100, 18, C.white); T(g, '%', 256, 124, 16, C.cyan); T(g, 'EGT', 256, 244, 18, C.white); T(g, '°C', 256, 268, 16, C.cyan);
    T(g, 'N2', 256, 318, 18, C.white); T(g, 'FF', 256, 350, 18, C.white); T(g, 'KG/H', 256, 372, 14, C.cyan);
    // flaps / slats
    const f = st.controls?.flapsPos ?? st.surfaces?.flaps ?? 0;
    const names = this.def?.flaps?.names || ['0', '1', '2', '3', 'FULL'];
    const idx = Math.round(f * (names.length - 1));
    T(g, 'S', 330, 410, 16, C.white); T(g, 'F', 470, 410, 16, C.white);
    g.strokeStyle = C.white; g.lineWidth = 3; g.beginPath(); g.moveTo(340, 430); g.lineTo(360, 420); g.lineTo(440, 420); g.lineTo(460, 430); g.stroke();
    g.fillStyle = C.green; g.beginPath(); g.arc(340 - f * 40, 430 + f * 14, 5, 0, 7); g.fill(); g.beginPath(); g.arc(460 + f * 40, 430 + f * 14, 5, 0, 7); g.fill();
    T(g, idx ? names[idx] : '', 400, 460, 20, C.green);
    // memo
    const memo = [];
    if (st.lights?.landing) memo.push(['LDG LT', C.green]);
    if (st.controls?.spoilers > 0.05 || st.surfaces?.spoilers > 0.05) memo.push(['SPEED BRK', C.green]);
    if ((st.controls?.parkingBrake || 0) > 0) memo.push(['PARK BRK', C.green]);
    memo.push(['SEAT BELTS', C.green], ['NO SMOKING', C.green]);
    memo.slice(0, 4).forEach(([t, c], i) => T(g, t, 20, 410 + i * 24, 17, c, 'left'));
    T(g, `FOB: ${Math.round((st.fuelKg ?? (st.fuel || 0.6) * 18700) / 10) * 10} KG`, 20, 500, 16, C.cyan, 'left');
  }
}

// ------------------------------------------------------------------------------------ SD (lower ECAM, WHEEL page-ish)
export class SD extends Display {
  constructor() { super(512, 3); }
  draw(g, S, st) {
    T(g, 'WHEEL', 256, 28, 22, C.white); L(g, 200, 44, 312, 44, C.white, 2);
    const gp = st.controls?.gearPos ?? 1;
    const gearBox = (x, y, lbl) => {
      g.strokeStyle = gp > 0.99 ? C.green : gp < 0.01 ? C.grey : C.red; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x - 22, y); g.lineTo(x, y + 26); g.lineTo(x + 22, y); g.stroke(); T(g, lbl, x, y - 14, 14, C.white);
    };
    gearBox(256, 110, 'NOSE'); gearBox(150, 220, 'LH'); gearBox(362, 220, 'RH');
    (st.wheels || []).forEach((w, i) => { T(g, `${Math.round(150 + (w?.compression || 0) * 90)}`, [256, 150, 362][i] ?? 256, [160, 270, 270][i] ?? 160, 16, C.green); });
    T(g, 'BRAKES', 256, 330, 16, C.white);
    L(g, 0, 400, 512, 400, C.white, 1.5);
    const tat = Math.round(15 - (st.altitude || 0) * 0.0065);
    T(g, `TAT ${tat >= 0 ? '+' : ''}${tat} °C`, 20, 430, 16, C.green, 'left');
    T(g, `SAT ${tat >= 0 ? '+' : ''}${tat - 2} °C`, 20, 456, 16, C.green, 'left');
    const d = new Date(); T(g, `${String(d.getUTCHours()).padStart(2, '0')} H ${String(d.getUTCMinutes()).padStart(2, '0')}`, 256, 456, 18, C.green);
    T(g, 'GW 64200 KG', 492, 430, 16, C.green, 'right');
  }
}

// ------------------------------------------------------------------------------------ MCDU / FCU (static-ish)
export function paintMCDU() {
  const d = new Display(256, 0.5);
  d.draw = (g) => {
    T(g, 'F-PLN', 128, 18, 14, C.white);
    const lines = [['KSFO', '28R', C.green], ['SFO', '-----', C.green], ['GGB', '/5000', C.green], ['ALCTZ', '/3500', C.green], ['OAK', '/2000', C.green], ['KOAK', '30', C.white]];
    lines.forEach(([a, b, c], i) => { T(g, a, 12, 46 + i * 30, 15, c, 'left'); T(g, b, 244, 46 + i * 30, 15, C.cyan, 'right'); });
    T(g, 'DEST   TIME  DIST  EFOB', 128, 236, 11, C.white);
  };
  d.paint({});
  return d;
}

export function paintFCU() {
  const c = makeCanvas(1024, 128), g = c.getContext('2d');
  g.fillStyle = '#56626d'; g.fillRect(0, 0, 1024, 128);
  const win = (x, w, txt, lbl) => {
    g.fillStyle = '#0b0b0b'; g.fillRect(x, 34, w, 50);
    T(g, txt, x + w / 2, 60, 34, '#ff9a2e', 'center', MONO, '700');
    T(g, lbl, x + w / 2, 20, 18, '#f0f0f0', 'center', FONT, '600');
  };
  win(40, 150, '250', 'SPD  MACH'); win(260, 150, '280', 'HDG    LAT'); win(520, 220, '05000', 'ALT'); win(800, 170, '-----', 'V/S   FPA');
  for (const x of [115, 335, 630, 885]) { g.fillStyle = '#2b3036'; g.beginPath(); g.arc(x, 108, 14, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function paintOverhead() {
  const c = makeCanvas(512, 512), g = c.getContext('2d');
  g.fillStyle = '#5b6874'; g.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 9; r++) {
    g.strokeStyle = '#3d4750'; g.lineWidth = 2; g.strokeRect(12, 12 + r * 55, 488, 50);
    for (let k = 0; k < 9; k++) {
      const x = 30 + k * 53, y = 26 + r * 55;
      g.fillStyle = '#20252a'; g.fillRect(x, y, 30, 22);
      if ((r * 7 + k * 3) % 5 === 0) { g.fillStyle = '#f0f0f0'; g.fillRect(x + 4, y + 13, 22, 6); }
      if ((r * 5 + k) % 7 === 0) { g.fillStyle = '#ffae20'; g.fillRect(x + 4, y + 3, 22, 6); }
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
