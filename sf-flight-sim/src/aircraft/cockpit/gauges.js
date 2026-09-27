// Steam gauges for the C172 panel, drawn with Canvas2D into CanvasTextures.
// Each gauge caches its static dial face in an offscreen canvas; update() only blits the face
// and draws the moving parts (needles, cards), so a refresh costs ~0.1-0.3 ms + a 256² upload.

import * as THREE from 'three';
import { makeCanvas, FONT } from '../models/core/materials.js';

const KT = 1.943844, FT = 3.28084, FPM = 196.8504;
const D2R = Math.PI / 180;
const MAGVAR = 12.9;

function polar(cx, cy, r, a) { return [cx + Math.sin(a) * r, cy - Math.cos(a) * r]; }

function face(g, S) {
  const c = S / 2;
  const gr = g.createRadialGradient(c, c * 0.9, S * 0.05, c, c, S * 0.5);
  gr.addColorStop(0, '#1d1f22'); gr.addColorStop(1, '#0b0c0d');
  g.fillStyle = gr; g.beginPath(); g.arc(c, c, S * 0.47, 0, Math.PI * 2); g.fill();
}
function bezel(g, S) {
  const c = S / 2;
  g.lineWidth = S * 0.045; g.strokeStyle = '#050505'; g.beginPath(); g.arc(c, c, S * 0.475, 0, Math.PI * 2); g.stroke();
  const gr = g.createLinearGradient(0, 0, 0, S);
  gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.0)');
  g.fillStyle = gr; g.beginPath(); g.arc(c, c, S * 0.455, 0, Math.PI * 2); g.fill(); // glass sheen
}
function ticks(g, S, a0, a1, n, r0, r1, w, col = '#e9e9e4') {
  const c = S / 2; g.strokeStyle = col; g.lineWidth = w; g.beginPath();
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; const p = polar(c, c, r0 * S, a), q = polar(c, c, r1 * S, a); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); }
  g.stroke();
}
function arc(g, S, a0, a1, r, w, col) { const c = S / 2; g.strokeStyle = col; g.lineWidth = w * S; g.beginPath(); g.arc(c, c, r * S, a0 - Math.PI / 2, a1 - Math.PI / 2); g.stroke(); }
function text(g, t, x, y, px, col = '#eeeeea', w = 'bold', align = 'center') { g.font = `${w} ${px}px ${FONT}`; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y); }
function needle(g, S, a, len, w, tail = 0.12, col = '#f2f2ee') {
  const c = S / 2;
  g.save(); g.translate(c, c); g.rotate(a);
  g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = S * 0.02; g.shadowOffsetX = S * 0.008; g.shadowOffsetY = S * 0.01;
  g.fillStyle = col; g.beginPath();
  g.moveTo(-w * S / 2, tail * S); g.lineTo(-w * S * 0.45, -len * S * 0.8); g.lineTo(0, -len * S); g.lineTo(w * S * 0.45, -len * S * 0.8); g.lineTo(w * S / 2, tail * S); g.closePath(); g.fill();
  g.restore();
  g.fillStyle = '#222'; g.beginPath(); g.arc(c, c, S * 0.04, 0, Math.PI * 2); g.fill();
}

/** Base class: static face in `bg`, per-update drawing in `draw(state)`. */
class Gauge {
  constructor(size = 256, rate = 20) {
    this.S = size;
    this.canvas = makeCanvas(size, size);
    this.g = this.canvas.getContext('2d');
    this.bg = makeCanvas(size, size);
    this.rate = rate;
    this.acc = 1;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
  }
  paint(state) { const g = this.g; g.clearRect(0, 0, this.S, this.S); g.drawImage(this.bg, 0, 0); this.draw(g, this.S, state); bezel(g, this.S); this.tex.needsUpdate = true; }
}

export class ASI extends Gauge {
  constructor() {
    super(); const g = this.bg.getContext('2d'), S = this.S;
    this.ang = (v) => (20 + Math.min(200, Math.max(0, v)) / 200 * 320) * D2R;
    face(g, S);
    arc(g, S, this.ang(40), this.ang(85), 0.405, 0.03, '#f2f2f2');
    arc(g, S, this.ang(48), this.ang(129), 0.435, 0.03, '#1fa33a');
    arc(g, S, this.ang(129), this.ang(163), 0.435, 0.03, '#e8c21a');
    ticks(g, S, this.ang(163), this.ang(163), 1, 0.35, 0.455, S * 0.018, '#d11');
    for (let v = 40; v <= 200; v += 5) { const a = this.ang(v); ticks(g, S, a, a, 0, v % 10 ? 0.4 : 0.37, 0.45, v % 10 ? S * 0.006 : S * 0.011); }
    for (let v = 40; v <= 200; v += 20) { const p = polar(S / 2, S / 2, S * 0.29, this.ang(v)); text(g, String(v), p[0], p[1], S * 0.075); }
    text(g, 'AIRSPEED', S / 2, S * 0.37, S * 0.045, '#cfcfca', '600'); text(g, 'KNOTS', S / 2, S * 0.63, S * 0.05, '#cfcfca', '600');
  }
  draw(g, S, st) { needle(g, S, this.ang((st.ias || 0) * KT), 0.43, 0.035); }
}

export class AI extends Gauge {
  constructor() {
    super(256, 30); const g = this.bg.getContext('2d'), S = this.S;
    g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, S, S);
  }
  draw(g, S, st) {
    const c = S / 2, pitch = st.pitch || 0, roll = (st.roll || 0) * D2R, ppd = S * 0.0105;
    g.save(); g.beginPath(); g.arc(c, c, S * 0.455, 0, Math.PI * 2); g.clip();
    g.translate(c, c); g.rotate(-roll);
    g.save(); g.translate(0, Math.max(-40, Math.min(40, pitch)) * ppd);
    const sky = g.createLinearGradient(0, -S, 0, 0); sky.addColorStop(0, '#0d3f86'); sky.addColorStop(1, '#3f86cf');
    g.fillStyle = sky; g.fillRect(-S, -S * 1.5, S * 2, S * 1.5);
    const gnd = g.createLinearGradient(0, 0, 0, S); gnd.addColorStop(0, '#7a4f25'); gnd.addColorStop(1, '#3d2610');
    g.fillStyle = gnd; g.fillRect(-S, 0, S * 2, S * 1.5);
    g.strokeStyle = '#fff'; g.lineWidth = S * 0.012; g.beginPath(); g.moveTo(-S, 0); g.lineTo(S, 0); g.stroke();
    g.lineWidth = S * 0.007;
    for (let p = -30; p <= 30; p += 5) {
      if (!p) continue;
      const y = -p * ppd, w = p % 10 ? S * 0.07 : S * 0.14;
      g.beginPath(); g.moveTo(-w / 2, y); g.lineTo(w / 2, y); g.stroke();
      if (!(p % 10)) { text(g, String(Math.abs(p)), -w / 2 - S * 0.045, y, S * 0.05, '#fff'); text(g, String(Math.abs(p)), w / 2 + S * 0.045, y, S * 0.05, '#fff'); }
    }
    g.restore();
    // bank scale (rotates with the card)
    g.strokeStyle = '#fff'; g.lineWidth = S * 0.012;
    for (const b of [-60, -30, -20, -10, 10, 20, 30, 60]) { const a = b * D2R; const p = polar(0, 0, S * 0.36, a), q = polar(0, 0, S * (Math.abs(b) % 30 ? 0.4 : 0.43), a); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); }
    for (const b of [-45, 45]) { const p = polar(0, 0, S * 0.39, b * D2R); g.fillStyle = '#fff'; g.beginPath(); g.arc(p[0], p[1], S * 0.012, 0, 7); g.fill(); }
    g.fillStyle = '#fff'; g.beginPath(); const t0 = polar(0, 0, S * 0.36, 0); g.moveTo(t0[0], t0[1]); g.lineTo(t0[0] - S * 0.025, t0[1] - S * 0.05); g.lineTo(t0[0] + S * 0.025, t0[1] - S * 0.05); g.closePath(); g.fill();
    g.restore();
    // fixed parts: bank pointer, miniature airplane
    g.fillStyle = '#f0a020'; g.beginPath(); g.moveTo(c, c - S * 0.35); g.lineTo(c - S * 0.03, c - S * 0.29); g.lineTo(c + S * 0.03, c - S * 0.29); g.closePath(); g.fill();
    g.strokeStyle = '#f0a020'; g.lineWidth = S * 0.022; g.lineCap = 'round';
    g.beginPath(); g.moveTo(c - S * 0.22, c); g.lineTo(c - S * 0.08, c); g.lineTo(c - S * 0.04, c + S * 0.04); g.moveTo(c + S * 0.22, c); g.lineTo(c + S * 0.08, c); g.lineTo(c + S * 0.04, c + S * 0.04); g.stroke();
    g.fillStyle = '#f0a020'; g.beginPath(); g.arc(c, c, S * 0.018, 0, 7); g.fill();
    g.lineCap = 'butt';
    g.fillStyle = '#1a1a1a'; g.beginPath(); g.moveTo(c - S * 0.3, c + S * 0.46); g.quadraticCurveTo(c, c + S * 0.3, c + S * 0.3, c + S * 0.46); g.closePath(); g.fill();
  }
}

export class ALT extends Gauge {
  constructor() {
    super(); const g = this.bg.getContext('2d'), S = this.S;
    face(g, S);
    for (let i = 0; i < 50; i++) { const a = i / 50 * Math.PI * 2; ticks(g, S, a, a, 0, i % 5 ? 0.41 : 0.37, 0.45, i % 5 ? S * 0.006 : S * 0.012); }
    for (let i = 0; i < 10; i++) { const p = polar(S / 2, S / 2, S * 0.3, i / 10 * Math.PI * 2); text(g, String(i), p[0], p[1], S * 0.085); }
    text(g, 'ALT', S / 2, S * 0.34, S * 0.045, '#cfcfca', '600');
    g.fillStyle = '#000'; g.fillRect(S * 0.62, S * 0.46, S * 0.2, S * 0.08);
    text(g, '29.92', S * 0.72, S * 0.5, S * 0.05, '#fff', '600');
  }
  draw(g, S, st) {
    const ft = (st.altitude || 0) * FT;
    needle(g, S, (ft / 100000) * Math.PI * 2, 0.36, 0.012, 0.0, '#ddd');
    needle(g, S, (ft / 10000) * Math.PI * 2, 0.27, 0.05, 0.08);
    needle(g, S, (ft / 1000) * Math.PI * 2, 0.42, 0.03, 0.12);
  }
}

export class VSI extends Gauge {
  constructor() {
    super(); const g = this.bg.getContext('2d'), S = this.S;
    this.ang = (fpm) => (-90 + Math.max(-2000, Math.min(2000, fpm)) / 2000 * 170) * D2R;
    face(g, S);
    for (let f = -2000; f <= 2000; f += 100) { const a = this.ang(f); ticks(g, S, a, a, 0, f % 500 ? 0.41 : 0.37, 0.45, f % 500 ? S * 0.006 : S * 0.012); }
    for (const f of [0, 500, 1000, 1500, 2000, -500, -1000, -1500]) { const p = polar(S / 2, S / 2, S * 0.3, this.ang(f)); text(g, String(Math.abs(f / 100)), p[0], p[1], S * 0.075); }
    text(g, 'UP', S * 0.38, S * 0.33, S * 0.045, '#cfcfca'); text(g, 'DOWN', S * 0.4, S * 0.68, S * 0.045, '#cfcfca');
    text(g, 'VERTICAL SPEED', S / 2, S * 0.57, S * 0.035, '#cfcfca', '600'); text(g, '100 FEET PER MIN', S / 2, S * 0.62, S * 0.03, '#cfcfca', '600');
  }
  draw(g, S, st) { needle(g, S, this.ang((st.vs || 0) * FPM), 0.43, 0.035); }
}

export class HI extends Gauge {
  constructor() {
    super(); const g = this.bg.getContext('2d'), S = this.S;
    g.fillStyle = '#0b0c0d'; g.fillRect(0, 0, S, S);
    this.card = makeCanvas(S, S);
    const c = this.card.getContext('2d'), m = S / 2;
    face(c, S);
    for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2; ticks(c, S, a, a, 0, i % 2 ? 0.42 : 0.38, 0.45, i % 2 ? S * 0.006 : S * 0.011); }
    const lab = ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'];
    lab.forEach((t, i) => { c.save(); c.translate(m, m); c.rotate(i * 30 * D2R); text(c, t, 0, -S * 0.31, S * (t.length === 1 && /[NESW]/.test(t) ? 0.095 : 0.075), /[NESW]/.test(t) ? '#fff' : '#e6e6e0'); c.restore(); });
  }
  draw(g, S, st) {
    const hdg = ((st.heading || 0) - MAGVAR) * D2R, m = S / 2;
    g.save(); g.translate(m, m); g.rotate(-hdg); g.drawImage(this.card, -m, -m); g.restore();
    g.fillStyle = '#f0a020'; g.beginPath(); g.moveTo(m, S * 0.1); g.lineTo(m - S * 0.025, S * 0.04); g.lineTo(m + S * 0.025, S * 0.04); g.closePath(); g.fill();
    g.strokeStyle = '#f0a020'; g.lineWidth = S * 0.02; g.lineCap = 'round';
    g.beginPath(); g.moveTo(m, S * 0.36); g.lineTo(m, S * 0.66); g.moveTo(m - S * 0.14, S * 0.5); g.lineTo(m + S * 0.14, S * 0.5); g.moveTo(m - S * 0.06, S * 0.64); g.lineTo(m + S * 0.06, S * 0.64); g.stroke();
    g.lineCap = 'butt';
  }
}

export class TC extends Gauge {
  constructor() {
    super(); const g = this.bg.getContext('2d'), S = this.S;
    face(g, S);
    const m = S / 2;
    for (const a of [-90, -70, 70, 90]) ticks(g, S, a * D2R, a * D2R, 0, 0.36, 0.45, S * 0.018);
    text(g, 'L', S * 0.14, S * 0.64, S * 0.07); text(g, 'R', S * 0.86, S * 0.64, S * 0.07);
    text(g, 'TURN COORDINATOR', m, S * 0.25, S * 0.04, '#cfcfca', '600');
    text(g, '2 MIN', m, S * 0.84, S * 0.04, '#cfcfca', '600');
    g.fillStyle = '#e8e8e2'; g.beginPath(); g.moveTo(S * 0.28, S * 0.7); g.quadraticCurveTo(m, S * 0.8, S * 0.72, S * 0.7); g.lineTo(S * 0.72, S * 0.77); g.quadraticCurveTo(m, S * 0.87, S * 0.28, S * 0.77); g.closePath(); g.fill();
  }
  draw(g, S, st) {
    const m = S / 2;
    const rate = Number.isFinite(st.turnRate) ? st.turnRate : -((st.angularVelocity?.y || 0) * 57.3);
    const a = Math.max(-35, Math.min(35, rate / 3 * 20)) * D2R;
    g.save(); g.translate(m, m * 1.02); g.rotate(a);
    g.fillStyle = '#f4f4f0';
    g.fillRect(-S * 0.33, -S * 0.012, S * 0.66, S * 0.03); g.beginPath(); g.arc(0, 0, S * 0.045, 0, 7); g.fill(); g.fillRect(-S * 0.008, -S * 0.1, S * 0.016, S * 0.09);
    g.restore();
    let side = st.accel && Number.isFinite(st.accel.x) ? -st.accel.x / 9.81 : (st.beta || 0) * 0.05;
    side = Math.max(-1, Math.min(1, side * 3));
    const bx = m + side * S * 0.19, by = S * 0.8 - Math.abs(side) * S * 0.035;
    g.fillStyle = '#0c0c0c'; g.beginPath(); g.arc(bx, by, S * 0.035, 0, 7); g.fill();
    g.strokeStyle = '#222'; g.lineWidth = S * 0.01; g.beginPath(); g.moveTo(m - S * 0.05, S * 0.7); g.lineTo(m - S * 0.05, S * 0.86); g.moveTo(m + S * 0.05, S * 0.7); g.lineTo(m + S * 0.05, S * 0.86); g.stroke();
  }
}

export class TACH extends Gauge {
  constructor() {
    super(256, 15); const g = this.bg.getContext('2d'), S = this.S;
    this.ang = (r) => (-130 + Math.min(3500, Math.max(0, r)) / 3500 * 260) * D2R;
    face(g, S);
    arc(g, S, this.ang(2100), this.ang(2700), 0.43, 0.035, '#1fa33a');
    ticks(g, S, this.ang(2700), this.ang(2700), 0, 0.36, 0.46, S * 0.02, '#d11');
    for (let r = 0; r <= 3500; r += 100) { const a = this.ang(r); ticks(g, S, a, a, 0, r % 500 ? 0.41 : 0.37, 0.45, r % 500 ? S * 0.006 : S * 0.012); }
    for (let r = 0; r <= 35; r += 5) { const p = polar(S / 2, S / 2, S * 0.29, this.ang(r * 100)); text(g, String(r), p[0], p[1], S * 0.08); }
    text(g, 'RPM', S / 2, S * 0.36, S * 0.05, '#cfcfca', '600'); text(g, 'X100', S / 2, S * 0.64, S * 0.04, '#cfcfca', '600');
    g.fillStyle = '#000'; g.fillRect(S * 0.36, S * 0.7, S * 0.28, S * 0.075);
  }
  draw(g, S, st) {
    const r = st.engine?.rpm || 0;
    text(g, (1234.5 + (st.time || 0) / 3600).toFixed(1).padStart(6, '0'), S / 2, S * 0.738, S * 0.05, '#fff', '600');
    needle(g, S, this.ang(r), 0.43, 0.035);
  }
}

/** Fuel / oil cluster (rectangular). */
export class Cluster extends Gauge {
  constructor() {
    super(256, 4); const g = this.bg.getContext('2d'), S = this.S;
    g.fillStyle = '#0d0e10'; g.fillRect(0, 0, S, S);
    const names = [['FUEL QTY', 'L'], ['FUEL QTY', 'R'], ['OIL', 'TEMP'], ['OIL', 'PRESS']];
    names.forEach(([a, b], i) => {
      const x = (i % 2) * S / 2, y = Math.floor(i / 2) * S / 2;
      g.strokeStyle = '#2a2c30'; g.lineWidth = 3; g.strokeRect(x + 4, y + 4, S / 2 - 8, S / 2 - 8);
      text(g, a, x + S / 4, y + S * 0.34, S * 0.045, '#cfcfca', '600'); text(g, b, x + S / 4, y + S * 0.4, S * 0.045, '#cfcfca', '600');
      g.strokeStyle = '#1fa33a'; g.lineWidth = 6; g.beginPath(); g.arc(x + S / 4, y + S * 0.3, S * 0.17, -2.4, -0.74); g.stroke();
    });
  }
  draw(g, S, st) {
    const vals = [st.fuel ?? 0.7, st.fuel ?? 0.7, 0.55, 0.62];
    vals.forEach((v, i) => {
      const x = (i % 2) * S / 2, y = Math.floor(i / 2) * S / 2;
      const a = -2.4 + (-0.74 + 2.4) * Math.max(0, Math.min(1, v));
      g.strokeStyle = '#f2f2ee'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + S / 4, y + S * 0.3); g.lineTo(x + S / 4 + Math.cos(a) * S * 0.19, y + S * 0.3 + Math.sin(a) * S * 0.19); g.stroke();
    });
  }
}

/**
 * Round-robin refresh scheduler: at most `maxPerFrame` uploads per frame.
 * In external view gauges refresh at ~3 Hz.
 */
export class GaugeScheduler {
  constructor(list, maxPerFrame = 3) { this.list = list; this.max = maxPerFrame; this.i = 0; }
  update(state, dt, fast) {
    let n = 0;
    for (const gg of this.list) gg.acc += dt;
    for (let k = 0; k < this.list.length && n < this.max; k++) {
      const gg = this.list[(this.i + k) % this.list.length];
      const period = fast ? 1 / gg.rate : 0.35;
      if (gg.acc >= period) { gg.acc = 0; gg.paint(state); n++; }
    }
    this.i = (this.i + 1) % this.list.length;
  }
}
