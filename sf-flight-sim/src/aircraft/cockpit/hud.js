// F/A-18 HUD symbology (conformal pitch ladder, velocity vector, speed/alt boxes, heading tape,
// bank scale, G/Mach/AoA) and DDI pages. Drawn white on black; the HUD material tints it green
// with additive blending.
import { Display } from './displays.js';

const KT = 1.943844, FT = 3.28084, D2R = Math.PI / 180, MAGVAR = 12.9;
const MONO = '"DejaVu Sans Mono", "Liberation Mono", Menlo, Consolas, monospace';
const T = (g, s, x, y, px, align = 'center', col = '#fff') => { g.font = `600 ${px}px ${MONO}`; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); };

export class HUD extends Display {
  /** @param {number} pxPerRad canvas pixels per radian at the boresight (d * px/m) */
  constructor(pxPerRad) { super(512, 30); this.k = pxPerRad; }
  paint(st) { const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); this.draw(g, 512, st); this.tex.needsUpdate = true; }
  draw(g, S, st) {
    const cx = 256, cy = 236, k = this.k;
    const pitch = (st.pitch || 0) * D2R, roll = (st.roll || 0) * D2R;
    const y = (a) => Math.tan(a) * k;
    g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 2.2;
    // pitch ladder (rotates about the boresight)
    g.save(); g.beginPath(); g.rect(40, 40, 432, 400); g.clip();
    g.translate(cx, cy); g.rotate(-roll);
    for (let p = -30; p <= 30; p += 5) {
      const dy = -y(p * D2R - pitch);
      if (Math.abs(dy) > 260) continue;
      if (p === 0) { g.setLineDash([]); g.beginPath(); g.moveTo(-200, dy); g.lineTo(-38, dy); g.moveTo(38, dy); g.lineTo(200, dy); g.stroke(); continue; }
      g.setLineDash(p < 0 ? [10, 7] : []);
      const w = 62, gap = 34, tick = p > 0 ? 10 : -10;
      g.beginPath(); g.moveTo(-gap - w, dy + tick); g.lineTo(-gap - w, dy); g.lineTo(-gap, dy); g.moveTo(gap, dy); g.lineTo(gap + w, dy); g.lineTo(gap + w, dy + tick); g.stroke();
      g.setLineDash([]);
      T(g, String(Math.abs(p)), -gap - w - 16, dy, 15); T(g, String(Math.abs(p)), gap + w + 16, dy, 15);
    }
    g.restore();
    // waterline (boresight "W")
    g.beginPath(); g.moveTo(cx - 26, cy); g.lineTo(cx - 14, cy); g.lineTo(cx - 7, cy + 9); g.lineTo(cx, cy); g.lineTo(cx + 7, cy + 9); g.lineTo(cx + 14, cy); g.lineTo(cx + 26, cy); g.stroke();
    // velocity vector
    const vx = cx - y((st.beta || 0) * D2R), vy = cy + y(Math.min(20, Math.max(-10, st.aoa || 0)) * D2R);
    g.beginPath(); g.arc(vx, vy, 9, 0, Math.PI * 2); g.moveTo(vx - 9, vy); g.lineTo(vx - 24, vy); g.moveTo(vx + 9, vy); g.lineTo(vx + 24, vy); g.moveTo(vx, vy - 9); g.lineTo(vx, vy - 19); g.stroke();
    // airspeed & altitude boxes
    const ias = Math.round((st.ias || 0) * KT), alt = Math.round((st.altitude || 0) * FT / 10) * 10;
    g.strokeRect(58, cy - 18, 78, 34); T(g, String(ias), 97, cy, 22);
    g.strokeRect(372, cy - 18, 96, 34); T(g, alt >= 1000 ? `${Math.floor(alt / 1000)},${String(alt % 1000).padStart(3, '0')}` : String(alt), 420, cy, 22);
    if (!st.onGround) T(g, (st.agl || 0) < 1500 ? `${Math.round((st.agl || 0) * FT)}R` : '', 420, cy + 34, 16);
    T(g, `α ${(st.aoa || 0).toFixed(1)}`, 60, cy + 44, 16, 'left');
    T(g, `M ${(st.mach || 0).toFixed(2)}`, 60, cy + 66, 16, 'left');
    T(g, `G ${(st.gLoad || 1).toFixed(1)}`, 60, cy + 88, 16, 'left');
    const vs = Math.round((st.vs || 0) * 196.85 / 10) * 10;
    T(g, `${vs > 0 ? '+' : ''}${vs}`, 420, cy - 36, 15);
    // heading tape (top)
    const hdg = ((st.heading || 0) - MAGVAR + 360) % 360;
    g.save(); g.beginPath(); g.rect(150, 30, 212, 50); g.clip();
    for (let h = Math.floor(hdg / 5) * 5 - 25; h <= hdg + 25; h += 5) {
      const x = cx + (h - hdg) * 8, hh = ((h % 360) + 360) % 360;
      g.beginPath(); g.moveTo(x, 70); g.lineTo(x, hh % 10 ? 62 : 56); g.stroke();
      if (hh % 10 === 0) T(g, String(hh / 10).padStart(2, '0'), x, 44, 16);
    }
    g.restore();
    g.beginPath(); g.moveTo(cx, 74); g.lineTo(cx - 7, 84); g.lineTo(cx + 7, 84); g.closePath(); g.stroke();
    // bank scale (bottom)
    const by = 400;
    for (const b of [-45, -30, -20, -10, 0, 10, 20, 30, 45]) { const a = b * D2R; g.beginPath(); g.moveTo(cx + Math.sin(a) * 70, by + Math.cos(a) * 70); g.lineTo(cx + Math.sin(a) * (b % 30 ? 78 : 84), by + Math.cos(a) * (b % 30 ? 78 : 84)); g.stroke(); }
    g.save(); g.translate(cx, by); g.rotate(roll); g.beginPath(); g.moveTo(0, 64); g.lineTo(-6, 54); g.lineTo(6, 54); g.closePath(); g.fill(); g.restore();
    if (st.controls?.gearPos > 0.5) T(g, 'GEAR', cx, cy + 120, 15);
    if ((st.engine?.afterburner || 0) > 0.05) T(g, 'AB', 470, cy + 88, 16, 'right');
  }
}

/** Left DDI: engine page. */
export class DDIEngine extends Display {
  constructor() { super(256, 5); }
  draw(g, S, st) {
    const e = st.engine || {}, n = e.n1 || 0;
    T(g, 'ENG', 128, 16, 16, 'center', '#9f9');
    const rows = [['RPM', n.toFixed(0), n.toFixed(0)], ['EGT', String(Math.round(420 + n * 3.4)), String(Math.round(418 + n * 3.4))], ['FF', String(Math.round(900 + n * 95)), String(Math.round(890 + n * 95))], ['NOZ', String(Math.round(20 + (e.afterburner || 0) * 70)), String(Math.round(20 + (e.afterburner || 0) * 70))], ['OIL', '48', '47']];
    rows.forEach(([l, a, b], i) => { const y = 56 + i * 36; T(g, a, 50, y, 18, 'center', '#9f9'); T(g, l, 128, y, 15, 'center', '#fff'); T(g, b, 206, y, 18, 'center', '#9f9'); });
    T(g, `FUEL ${Math.round((st.fuelKg ?? (st.fuel || 0.6) * 6500) * 2.2046)}`, 128, 238, 15, 'center', '#9f9');
  }
}

/** Right DDI: attitude/status page. */
export class DDIStatus extends Display {
  constructor() { super(256, 4); }
  draw(g, S, st) {
    T(g, 'SA', 128, 16, 16, 'center', '#9f9');
    g.strokeStyle = '#9f9'; g.lineWidth = 2; g.beginPath(); g.arc(128, 140, 90, 0, Math.PI * 2); g.stroke();
    const hdg = ((st.heading || 0) - MAGVAR) * D2R;
    for (let i = 0; i < 12; i++) { const a = i * 30 * D2R - hdg; g.beginPath(); g.moveTo(128 + Math.sin(a) * 90, 140 - Math.cos(a) * 90); g.lineTo(128 + Math.sin(a) * 80, 140 - Math.cos(a) * 80); g.stroke(); if (i % 3 === 0) T(g, ['N', 'E', 'S', 'W'][i / 3], 128 + Math.sin(a) * 68, 140 - Math.cos(a) * 68, 15, 'center', '#fff'); }
    g.fillStyle = '#9f9'; g.beginPath(); g.moveTo(128, 128); g.lineTo(120, 150); g.lineTo(136, 150); g.closePath(); g.fill();
    T(g, `${Math.round((st.tas || 0) * KT)} KT`, 30, 244, 14, 'left', '#9f9'); T(g, `${Math.round((st.altitude || 0) * FT)} FT`, 226, 244, 14, 'right', '#9f9');
  }
}
