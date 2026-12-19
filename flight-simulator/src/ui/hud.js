// Head-up display drawn on a 2D canvas over the 3D view: pitch ladder and horizon, bank scale, flight-path marker,
// speed and altitude tapes, heading tape, vertical speed, engine / configuration panel, warnings and a moving map.
import { RUNWAY, CITY, cityLimit, LAKES, RIVER } from '../world/layout.js';

const cv = document.createElement('canvas'); cv.id = 'hud'; cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:5';
document.body.appendChild(cv);
const g = cv.getContext('2d');
let W = 0, H = 0, dpr = 1;
function fit() { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; }
addEventListener('resize', fit); fit();
export const hud = { visible: true, map: true, toast: '', toastT: 0, toastKind: '' };
export function toast(msg, kind = '', t = 3.5) { hud.toast = msg; hud.toastT = t; hud.toastKind = kind; }
export function clearHud() { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); }

const INK = 'rgba(236,244,240,0.95)', DIM = 'rgba(236,244,240,0.62)', GREEN = '#6ff0a8', AMBER = '#ffb547', RED = '#ff5b4f', PANEL = 'rgba(12,20,26,0.34)';
const font = (px, w = 600) => `${w} ${px}px "Inter","Segoe UI",system-ui,sans-serif`;
const mono = px => `600 ${px}px "JetBrains Mono","SFMono-Regular",Consolas,monospace`;

/** draw everything; P = flight state, extra = { camera, spec, paused, fps } */
export function drawHud(P, x) {
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  if (hud.toastT > 0) hud.toastT -= x.dt;
  if (!hud.visible) { drawToast(); return; }
  const cx = W / 2, cy = H * 0.47, s = Math.min(W, H) / 900;
  const pxPerDeg = (H / x.camera.fov) * (x.mode === 'cockpit' ? 1 : 1);
  g.lineWidth = 1.6 * s; g.strokeStyle = INK; g.fillStyle = INK; g.textBaseline = 'middle';
  // ---- attitude: horizon and pitch ladder (rotated by bank)
  const pitch = P.pitchAngle * 180 / Math.PI, bank = P.bank;
  const full = x.mode === 'cockpit';       // the full head-up display belongs in the cockpit; outside views get a compact strip
  if (full) {
    g.save(); g.translate(cx, cy); g.rotate(-bank);
    g.beginPath(); g.rect(-W * 0.22, -H * 0.3, W * 0.44, H * 0.6); g.clip();
    for (let d = -90; d <= 90; d += 5) {
      const y = (pitch - d) * pxPerDeg; if (Math.abs(y) > H * 0.3) continue;
      const len = d === 0 ? W * 0.2 : d % 10 === 0 ? 70 * s : 34 * s;
      g.strokeStyle = d === 0 ? INK : DIM; g.setLineDash(d < 0 ? [8 * s, 6 * s] : []);
      g.beginPath(); if (d === 0) { g.moveTo(-len, y); g.lineTo(-40 * s, y); g.moveTo(40 * s, y); g.lineTo(len, y); } else { g.moveTo(-len, y); g.lineTo(-18 * s, y); g.moveTo(18 * s, y); g.lineTo(len, y); } g.stroke();
      if (d !== 0 && d % 10 === 0) { g.setLineDash([]); g.font = font(11 * s); g.fillStyle = DIM; g.textAlign = 'right'; g.fillText(String(d), -len - 6 * s, y); g.textAlign = 'left'; g.fillText(String(d), len + 6 * s, y); }
    }
    g.setLineDash([]); g.restore();
    // aircraft symbol (fixed)
    g.strokeStyle = AMBER; g.lineWidth = 2.4 * s; g.beginPath(); g.moveTo(cx - 52 * s, cy); g.lineTo(cx - 20 * s, cy); g.lineTo(cx - 10 * s, cy + 10 * s); g.moveTo(cx + 52 * s, cy); g.lineTo(cx + 20 * s, cy); g.lineTo(cx + 10 * s, cy + 10 * s); g.stroke();
    g.beginPath(); g.arc(cx, cy, 2.5 * s, 0, Math.PI * 2); g.fillStyle = AMBER; g.fill();
    // flight path marker: where the aircraft is actually going
    if (P.tas > 15) {
      const fpy = cy + (pitch - P.gamma * 180 / Math.PI) * pxPerDeg, fpx = cx + (P.beta * 180 / Math.PI) * pxPerDeg * 0.9;
      g.strokeStyle = GREEN; g.lineWidth = 1.8 * s; g.beginPath(); g.arc(fpx, fpy, 7 * s, 0, Math.PI * 2);
      g.moveTo(fpx - 7 * s, fpy); g.lineTo(fpx - 18 * s, fpy); g.moveTo(fpx + 7 * s, fpy); g.lineTo(fpx + 18 * s, fpy); g.moveTo(fpx, fpy - 7 * s); g.lineTo(fpx, fpy - 14 * s); g.stroke();
    }
    // bank scale
    g.strokeStyle = DIM; g.lineWidth = 1.4 * s; const R = 150 * s;
    for (const a of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) { const r = a * Math.PI / 180 - Math.PI / 2, l = a % 30 === 0 ? 12 * s : 7 * s;
      g.beginPath(); g.moveTo(cx + Math.cos(r) * R, cy - 20 * s + Math.sin(r) * R); g.lineTo(cx + Math.cos(r) * (R + l), cy - 20 * s + Math.sin(r) * (R + l)); g.stroke(); }
    const br = -bank - Math.PI / 2; g.fillStyle = Math.abs(bank) > 1.05 ? AMBER : INK;
    g.beginPath(); g.moveTo(cx + Math.cos(br) * (R - 2 * s), cy - 20 * s + Math.sin(br) * (R - 2 * s)); g.lineTo(cx + Math.cos(br - 0.04) * (R - 13 * s), cy - 20 * s + Math.sin(br - 0.04) * (R - 13 * s)); g.lineTo(cx + Math.cos(br + 0.04) * (R - 13 * s), cy - 20 * s + Math.sin(br + 0.04) * (R - 13 * s)); g.fill();
  }
  // ---- speed tape (knots) and altitude tape (feet) in the cockpit; a compact readout strip in outside views
  const kt = P.ias * 1.94384, ft = P.pos.y * 3.28084, vsFpm = P.vs * 196.85;
  const spdCol = kt < P.perf.Vs * 1.94384 * 1.1 && !P.grounded ? AMBER : P.ias > P.perf.Vne ? RED : INK;
  if (full) {
    tape(W * 0.5 - 330 * s, cy, s, kt, 10, 'IAS KT', spdCol, true, [P.perf.Vs * 1.94384, P.perf.Vne * 1.94384]);
    tape(W * 0.5 + 330 * s, cy, s, ft, 100, 'ALT FT', INK, false);
    g.font = font(11 * s); g.fillStyle = DIM; g.textAlign = 'center';
    g.fillText(`GS ${Math.round(P.groundSpeed * 1.94384)}   M ${P.mach.toFixed(2)}`, W * 0.5 - 330 * s, cy + 150 * s);
    g.fillText(`RA ${Math.max(0, Math.round(P.agl * 3.28084))} FT   ${Math.round(P.pos.y)} M`, W * 0.5 + 330 * s, cy + 150 * s);
    g.textAlign = 'left'; g.font = mono(12 * s); g.fillStyle = Math.abs(vsFpm) > 3000 ? AMBER : INK;
    g.fillText(`${vsFpm >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(vsFpm / 10) * 10)} FPM`, W * 0.5 + 290 * s, cy - 150 * s);
  } else {
    const items = [['IAS KT', String(Math.round(kt)), spdCol], ['ALT FT', String(Math.round(ft)), INK], ['V/S FPM', (vsFpm >= 0 ? '+' : '−') + Math.abs(Math.round(vsFpm / 10) * 10), Math.abs(vsFpm) > 3000 ? AMBER : INK],
      ['GS KT', String(Math.round(P.groundSpeed * 1.94384)), INK], ['RA FT', String(Math.max(0, Math.round(P.agl * 3.28084))), P.agl < 60 && !P.grounded ? AMBER : INK]];
    const iw = 84 * s, sw = iw * items.length, sx0 = cx - sw / 2, sy = H - 62 * s;
    g.fillStyle = 'rgba(12,20,26,0.34)'; round(sx0, sy, sw, 44 * s, 10 * s); g.fill();
    items.forEach(([k, v, c], i) => { const ix = sx0 + iw * (i + 0.5);
      g.textAlign = 'center'; g.font = font(9.5 * s, 700); g.fillStyle = DIM; g.fillText(k, ix, sy + 13 * s);
      g.font = mono(16 * s); g.fillStyle = c; g.fillText(v, ix, sy + 30 * s); });
  }
  // ---- heading tape
  const fw = P.headingDeg;
  g.save(); g.beginPath(); g.rect(cx - 170 * s, 16 * s, 340 * s, 40 * s); g.clip(); g.strokeStyle = DIM; g.fillStyle = INK; g.font = font(12 * s); g.textAlign = 'center';
  for (let d = Math.floor(fw / 5) * 5 - 40; d <= fw + 40; d += 5) { const x0 = cx + (d - fw) * 4 * s, dd = ((d % 360) + 360) % 360;
    g.beginPath(); g.moveTo(x0, 46 * s); g.lineTo(x0, (d % 10 === 0 ? 38 : 42) * s); g.stroke();
    if (dd % 30 === 0) g.fillText(dd === 0 ? 'N' : dd === 90 ? 'E' : dd === 180 ? 'S' : dd === 270 ? 'W' : String(dd / 10).padStart(2, '0'), x0, 27 * s); }
  g.restore(); g.fillStyle = PANEL; round(cx - 26 * s, 50 * s, 52 * s, 20 * s, 4 * s); g.fill(); g.fillStyle = INK; g.font = mono(13 * s); g.textAlign = 'center'; g.fillText(String(Math.round(((fw % 360) + 360) % 360)).padStart(3, '0') + '°', cx, 60 * s);
  // ---- bottom panel: engine and configuration
  const px = 18 * s, py = H - 118 * s, pw = 372 * s, ph = 100 * s;
  g.fillStyle = PANEL; round(px, py, pw, ph, 10 * s); g.fill();
  g.font = font(11 * s, 700); g.textAlign = 'left'; g.fillStyle = DIM; g.fillText((x.spec.name + ' · ' + x.spec.like).toUpperCase(), px + 14 * s, py + 16 * s);
  bar(px + 14 * s, py + 34 * s, 104 * s, 10 * s, P.throttle, P.burner ? '#ff8a3d' : GREEN, 'THR ' + Math.round(P.throttle * 100) + '%' + (P.burner ? ' AB' : ''), s);
  bar(px + 14 * s, py + 58 * s, 104 * s, 10 * s, P.rpm, INK, (P.isJet ? 'N1 ' : 'RPM ') + Math.round(P.rpm * 100) + '%', s);
  g.font = mono(12 * s); g.fillStyle = INK;
  const flapsTxt = P.flaps === 0 ? 'UP' : P.flaps < 1 ? '½' : 'FULL';
  const gearTxt = !P.retractable ? 'FIXED' : P.gearT < 0.02 ? 'DOWN' : P.gearT > 0.98 ? 'UP' : 'TRANSIT';
  const col2 = px + 222 * s;
  kv('FLAPS', flapsTxt, col2, py + 34 * s, s); kv('GEAR', gearTxt, col2, py + 52 * s, s, gearTxt === 'DOWN' || gearTxt === 'FIXED' ? GREEN : gearTxt === 'TRANSIT' ? AMBER : INK);
  kv('G', P.g.toFixed(1), col2, py + 70 * s, s, Math.abs(P.g) > P.perf.gMax * 0.9 ? RED : INK); kv('AOA', (P.alpha * 180 / Math.PI).toFixed(1) + '°', col2 + 70 * s, py + 70 * s, s, P.stall ? RED : INK);
  kv('ASSIST', P.assist ? 'ON' : 'OFF', px + 14 * s, py + 84 * s, s, P.assist ? GREEN : AMBER); kv('BRK', P.brake > 0 ? 'ON' : P.spoiler > 0 ? 'SPD' : '—', px + 110 * s, py + 84 * s, s, P.brake > 0 || P.spoiler > 0 ? AMBER : INK);
  kv('CAM', x.mode.toUpperCase(), col2, py + 88 * s, s);
  // ---- warnings
  const warn = [];
  if (P.stall) warn.push(['STALL', RED]);
  if (P.ias > P.perf.Vne) warn.push(['OVERSPEED', RED]);
  if (!P.grounded && P.agl < 150 && P.vs < -12 && P.agl / -P.vs < 8) warn.push(['PULL UP', RED]);
  if (P.retractable && P.gearT > 0.5 && !P.grounded && P.agl < 120 && P.vs < -1 && P.ias < P.perf.Vs * 1.8) warn.push(['GEAR', AMBER]);
  if (Math.abs(P.g) > P.perf.gMax * 0.9) warn.push(['G LIMIT', AMBER]);
  warn.forEach(([t, c], i) => { if ((performance.now() / 350 | 0) % 2 === 0 || c === AMBER) { g.font = font(20 * s, 800); g.fillStyle = c; g.textAlign = 'center'; g.fillText(t, cx, full ? cy + 115 * s + i * 26 * s : H - 86 * s - i * 26 * s); } });
  if (x.paused) { g.font = font(28 * s, 800); g.fillStyle = INK; g.textAlign = 'center'; g.fillText('PAUSED', cx, H * 0.3); }
  // ---- moving map
  if (hud.map) minimap(W - 138 * s, H - 138 * s, 118 * s, P, s);
  drawToast();
}
function drawToast() {
  if (hud.toastT <= 0 || !hud.toast) return;
  const s = Math.min(W, H) / 900, a = Math.min(1, hud.toastT * 2);
  g.globalAlpha = a; g.font = font(16 * s, 700); const tw = g.measureText(hud.toast).width;
  g.fillStyle = hud.toastKind === 'bad' ? 'rgba(90,16,14,0.8)' : hud.toastKind === 'good' ? 'rgba(12,60,36,0.8)' : PANEL; round(W / 2 - tw / 2 - 18 * s, H * 0.16 - 18 * s, tw + 36 * s, 36 * s, 18 * s); g.fill();
  g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(hud.toast, W / 2, H * 0.16); g.globalAlpha = 1;
}
function tape(x, y, s, val, step, label, color, left, band) {
  const h = 240 * s, w = 66 * s, ppu = 5 * s / step * 10;
  g.save(); g.fillStyle = 'rgba(12,20,26,0.26)'; round(x - w / 2, y - h / 2, w, h, 8 * s); g.fill(); g.beginPath(); g.rect(x - w / 2, y - h / 2, w, h); g.clip();
  g.strokeStyle = DIM; g.fillStyle = DIM; g.font = font(11 * s); g.textAlign = left ? 'right' : 'left';
  const base = Math.floor(val / step) * step;
  for (let v = base - step * 8; v <= base + step * 8; v += step) { const yy = y - (v - val) * ppu; const major = v % (step * 2) === 0;
    g.beginPath(); if (left) { g.moveTo(x + w / 2, yy); g.lineTo(x + w / 2 - (major ? 10 : 6) * s, yy); } else { g.moveTo(x - w / 2, yy); g.lineTo(x - w / 2 + (major ? 10 : 6) * s, yy); } g.stroke();
    if (major && v >= 0) g.fillText(String(v), left ? x + w / 2 - 14 * s : x - w / 2 + 14 * s, yy); }
  if (band) { g.fillStyle = 'rgba(255,91,79,0.55)'; const yv = y - (band[0] - val) * ppu; g.fillRect(left ? x + w / 2 - 4 * s : x - w / 2, yv, 4 * s, h); const yn = y - (band[1] - val) * ppu; g.fillRect(left ? x + w / 2 - 4 * s : x - w / 2, y - h, 4 * s, yn - (y - h)); }
  g.restore();
  g.fillStyle = 'rgba(4,8,10,0.85)'; round(x - w / 2 - 4 * s, y - 14 * s, w + 8 * s, 28 * s, 5 * s); g.fill(); g.strokeStyle = color; g.lineWidth = 1.4 * s; g.stroke();
  g.fillStyle = color; g.font = mono(16 * s); g.textAlign = 'center'; g.fillText(String(Math.round(val)), x, y + 1 * s);
  g.fillStyle = DIM; g.font = font(10 * s, 700); g.fillText(label, x, y - h / 2 - 10 * s);
}
function bar(x, y, w, h, v, c, label, s) { g.fillStyle = 'rgba(255,255,255,0.12)'; round(x, y - h / 2, w, h, h / 2); g.fill(); g.fillStyle = c; round(x, y - h / 2, Math.max(h, w * Math.max(0, Math.min(1, v))), h, h / 2); g.fill();
  g.font = mono(11 * s); g.fillStyle = INK; g.textAlign = 'left'; g.fillText(label, x + w + 8 * s, y); }
function kv(k, v, x, y, s, c = INK) { g.font = font(10 * s, 700); g.fillStyle = DIM; g.textAlign = 'left'; g.fillText(k, x, y); const kw = g.measureText(k + ' ').width; g.font = mono(12 * s); g.fillStyle = c; g.fillText(v, x + kw, y); }
function round(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function minimap(x, y, r, P, s) {
  const range = 22000, k = r / range, hd = P.headingRad;
  g.save(); g.translate(x, y); g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fillStyle = 'rgba(12,20,26,0.3)'; g.fill(); g.clip();
  g.rotate(-hd); // heading up
  const T = (wx, wz) => [(wx - P.pos.x) * k, (wz - P.pos.z) * k];
  // city
  g.beginPath(); for (let i = 0; i <= 72; i++) { const a = i / 72 * Math.PI * 2, [px, py] = T(CITY.cx + Math.cos(a) * cityLimit(a), CITY.cz + Math.sin(a) * cityLimit(a)); i ? g.lineTo(px, py) : g.moveTo(px, py); }
  g.fillStyle = 'rgba(200,200,190,0.22)'; g.fill();
  // lakes and river
  g.fillStyle = 'rgba(90,150,200,0.55)'; for (const L of LAKES) { const [px, py] = T(L.x, L.z); g.beginPath(); g.arc(px, py, L.r * k, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = 'rgba(90,150,200,0.7)'; g.lineWidth = 1.5 * s; g.beginPath(); RIVER.pts.forEach(([wx, wz], i) => { const [px, py] = T(wx, wz); i ? g.lineTo(px, py) : g.moveTo(px, py); }); g.stroke();
  // runway
  const [ax, ay] = T(RUNWAY.x0, RUNWAY.z), [bx, by] = T(RUNWAY.x1, RUNWAY.z); g.strokeStyle = '#fff'; g.lineWidth = 3 * s; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
  g.restore();
  // own aircraft (always pointing up)
  g.save(); g.translate(x, y); g.fillStyle = AMBER; g.beginPath(); g.moveTo(0, -9 * s); g.lineTo(6 * s, 7 * s); g.lineTo(0, 3 * s); g.lineTo(-6 * s, 7 * s); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(236,244,240,0.3)'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
  g.fillStyle = DIM; g.font = font(10 * s, 700); g.textAlign = 'center'; g.fillText('N', Math.sin(-hd) * (r - 10 * s), -Math.cos(-hd) * (r - 10 * s)); g.fillText('22 KM · N hides', 0, r - 10 * s);
  g.restore();
}
