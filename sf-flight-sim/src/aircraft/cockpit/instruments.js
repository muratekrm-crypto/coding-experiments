// 2D-canvas painters for the cockpit instruments: C172 steam gauges, 737 glass displays (PFD, ND,
// EICAS, MCP) and the Hornet's HUD + DDIs. All take a CanvasRenderingContext2D, a box and the
// instrument data computed once per refresh by instrumentData().
import * as THREE from 'three';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const KT = 1.943844; // m/s -> kt
const FT = 3.28084;
const _e = new THREE.Euler();

/** Instrument values (aviation units) from the shown pose + visual state (+ live state when not replaying). */
export function instrumentData(out, vs, pose, live, dt) {
  _e.setFromQuaternion(pose.quaternion, 'YXZ');
  const hdg = ((-_e.y / DEG) % 360 + 360) % 360;
  if (out.heading !== undefined && dt > 0) {
    let dh = hdg - out.heading;
    if (dh > 180) dh -= 360;
    if (dh < -180) dh += 360;
    out.turnRate += (dh / dt - out.turnRate) * Math.min(1, dt * 3);
  } else out.turnRate = 0;
  out.heading = hdg;
  out.pitch = _e.x / DEG;
  out.roll = -_e.z / DEG;
  const tas = vs.airspeed ?? 0;
  out.ias = (live?.ias ?? tas) * KT;
  out.tas = tas * KT;
  out.gs = (vs.groundSpeed ?? 0) * KT;
  out.alt = (pose.position.y ?? 0) * FT;
  out.vs = (vs.verticalSpeed ?? 0) * FT * 60;
  out.rpm = vs.engineRpm ?? 0;
  out.throttle = vs.throttle ?? 0;
  out.flapsAngle = vs.flapsAngle ?? 0;
  out.gear = vs.gearPosition ?? 1;
  out.g = vs.gForce ?? 1;
  out.aoa = vs.aoa ?? 0;
  out.mach = live?.mach ?? tas / 340;
  out.ab = vs.afterburner ?? 0;
  out.speedbrake = vs.speedbrake ?? 0;
  out.slip = live?.sideslip ?? 0;
  out.onGround = !!vs.onGround;
  out.brake = vs.brake ?? 0;
  out.time = (out.time ?? 0) + (dt || 0);
  out.x = pose.position.x;
  out.z = pose.position.z;
  return out;
}

// ------------------------------------------------------------------------------------- helpers
/** World offset (dx east, dz south) -> [right, forward] relative to a heading (deg). */
function relative(dx, dz, headingDeg) {
  const h = headingDeg * DEG;
  const e = dx;
  const n = -dz;
  return [e * Math.cos(h) - n * Math.sin(h), e * Math.sin(h) + n * Math.cos(h)];
}

function txt(g, s, x, y, size, color = '#fff', align = 'center', base = 'middle', font = 'Arial, Helvetica, sans-serif', bold = true) {
  g.font = `${bold ? 'bold ' : ''}${size}px ${font}`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = base;
  g.fillText(s, x, y);
}

function bezel(g, cx, cy, r) {
  const grd = g.createRadialGradient(cx, cy - r * 0.2, r * 0.6, cx, cy, r * 1.12);
  grd.addColorStop(0, '#2a2c2f');
  grd.addColorStop(1, '#0c0d0f');
  g.fillStyle = grd;
  g.beginPath();
  g.arc(cx, cy, r * 1.12, 0, TAU);
  g.fill();
  g.fillStyle = '#121315';
  g.beginPath();
  g.arc(cx, cy, r, 0, TAU);
  g.fill();
}

function glassGlint(g, cx, cy, r) {
  const grd = g.createLinearGradient(cx - r, cy - r, cx + r * 0.2, cy + r * 0.2);
  grd.addColorStop(0, 'rgba(255,255,255,0.10)');
  grd.addColorStop(0.5, 'rgba(255,255,255,0.02)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.beginPath();
  g.arc(cx, cy, r, 0, TAU);
  g.fill();
}

function needle(g, cx, cy, ang, len, w, color = '#f2f2f2', tail = 0.18) {
  g.save();
  g.translate(cx, cy);
  g.rotate(ang);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(-w, len * tail);
  g.lineTo(w, len * tail);
  g.lineTo(w * 0.5, -len);
  g.lineTo(-w * 0.5, -len);
  g.closePath();
  g.fill();
  g.restore();
  g.fillStyle = '#222';
  g.beginPath();
  g.arc(cx, cy, w * 1.6, 0, TAU);
  g.fill();
}

function ticks(g, cx, cy, r, a0, a1, n, len, w, color = '#eee') {
  g.strokeStyle = color;
  g.lineWidth = w;
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    g.moveTo(cx + Math.sin(a) * r, cy - Math.cos(a) * r);
    g.lineTo(cx + Math.sin(a) * (r - len), cy - Math.cos(a) * (r - len));
  }
  g.stroke();
}

function arcBand(g, cx, cy, r, a0, a1, w, color) {
  g.strokeStyle = color;
  g.lineWidth = w;
  g.beginPath();
  g.arc(cx, cy, r, a0 - Math.PI / 2, a1 - Math.PI / 2);
  g.stroke();
}

// ------------------------------------------------------------------------------- steam gauges
/** Airspeed indicator (kt) with the C172 arcs. */
export function asi(g, cx, cy, r, d) {
  bezel(g, cx, cy, r);
  const a = (kt) => (Math.min(Math.max(kt, 30), 200) - 30) / 170 * 320 * DEG + 20 * DEG;
  arcBand(g, cx, cy, r * 0.86, a(40), a(85), r * 0.05, '#e8e8e8');
  arcBand(g, cx, cy, r * 0.92, a(48), a(129), r * 0.07, '#1fa83a');
  arcBand(g, cx, cy, r * 0.92, a(129), a(163), r * 0.07, '#e3c21f');
  g.save();
  g.translate(cx, cy);
  g.rotate(a(163));
  g.fillStyle = '#d62020';
  g.fillRect(-r * 0.02, -r * 0.99, r * 0.04, r * 0.16);
  g.restore();
  ticks(g, cx, cy, r * 0.96, a(30), a(200), 34, r * 0.08, r * 0.02);
  ticks(g, cx, cy, r * 0.96, a(40), a(200), 8, r * 0.16, r * 0.035);
  for (let k = 40; k <= 200; k += 20) {
    const ang = a(k);
    txt(g, String(k), cx + Math.sin(ang) * r * 0.66, cy - Math.cos(ang) * r * 0.66, r * 0.17);
  }
  txt(g, 'KNOTS', cx, cy + r * 0.32, r * 0.12, '#ddd');
  needle(g, cx, cy, a(d.ias), r * 0.86, r * 0.04);
  glassGlint(g, cx, cy, r);
}

/** Attitude indicator (artificial horizon). */
export function attitude(g, cx, cy, r, d) {
  bezel(g, cx, cy, r);
  g.save();
  g.beginPath();
  g.arc(cx, cy, r * 0.97, 0, TAU);
  g.clip();
  g.translate(cx, cy);
  g.rotate(-d.roll * DEG);
  const pp = r * 0.035; // px per degree
  const off = Math.max(-30, Math.min(30, d.pitch)) * pp;
  g.fillStyle = '#2f7fd0';
  g.fillRect(-r * 2, -r * 2 + off, r * 4, r * 2);
  g.fillStyle = '#7a4a22';
  g.fillRect(-r * 2, off, r * 4, r * 2);
  g.strokeStyle = '#fff';
  g.lineWidth = r * 0.025;
  g.beginPath();
  g.moveTo(-r * 2, off);
  g.lineTo(r * 2, off);
  for (const p of [-20, -10, 10, 20]) {
    const y = off - p * pp;
    const w = Math.abs(p) === 10 ? r * 0.28 : r * 0.42;
    g.moveTo(-w / 2, y);
    g.lineTo(w / 2, y);
  }
  g.stroke();
  // bank scale on the rotating card
  for (const b of [-60, -30, -20, -10, 10, 20, 30, 60]) {
    g.save();
    g.rotate(b * DEG);
    g.fillStyle = '#fff';
    g.fillRect(-r * 0.012, -r * 0.95, r * 0.024, Math.abs(b) % 30 === 0 ? r * 0.14 : r * 0.08);
    g.restore();
  }
  g.restore();
  // fixed aircraft symbol + bank pointer
  g.strokeStyle = '#ffb21a';
  g.lineWidth = r * 0.05;
  g.beginPath();
  g.moveTo(cx - r * 0.5, cy);
  g.lineTo(cx - r * 0.16, cy);
  g.lineTo(cx - r * 0.08, cy + r * 0.08);
  g.moveTo(cx + r * 0.5, cy);
  g.lineTo(cx + r * 0.16, cy);
  g.lineTo(cx + r * 0.08, cy + r * 0.08);
  g.stroke();
  g.fillStyle = '#ffb21a';
  g.beginPath();
  g.arc(cx, cy, r * 0.04, 0, TAU);
  g.fill();
  g.beginPath();
  g.moveTo(cx, cy - r * 0.8);
  g.lineTo(cx - r * 0.06, cy - r * 0.68);
  g.lineTo(cx + r * 0.06, cy - r * 0.68);
  g.fill();
  glassGlint(g, cx, cy, r);
}

/** Three-pointer altimeter (ft). */
export function altimeter(g, cx, cy, r, d) {
  bezel(g, cx, cy, r);
  ticks(g, cx, cy, r * 0.96, 0, TAU, 50, r * 0.08, r * 0.02);
  ticks(g, cx, cy, r * 0.96, 0, TAU, 10, r * 0.16, r * 0.035);
  for (let k = 0; k < 10; k++) {
    const ang = (k / 10) * TAU;
    txt(g, String(k), cx + Math.sin(ang) * r * 0.66, cy - Math.cos(ang) * r * 0.66, r * 0.2);
  }
  // Kollsman window
  g.fillStyle = '#000';
  g.fillRect(cx + r * 0.3, cy - r * 0.08, r * 0.42, r * 0.17);
  txt(g, '29.92', cx + r * 0.51, cy + r * 0.005, r * 0.12, '#eee');
  const alt = Math.max(d.alt, -999);
  needle(g, cx, cy, (alt / 100000) * TAU, r * 0.9, r * 0.012, '#eee', 0);
  needle(g, cx, cy, (alt / 10000) * TAU, r * 0.5, r * 0.055);
  needle(g, cx, cy, (alt / 1000) * TAU, r * 0.84, r * 0.035);
  glassGlint(g, cx, cy, r);
}

/** Turn coordinator: banking aircraft symbol + inclinometer ball. */
export function turnCoordinator(g, cx, cy, r, d) {
  bezel(g, cx, cy, r);
  txt(g, 'L', cx - r * 0.72, cy + r * 0.32, r * 0.16);
  txt(g, 'R', cx + r * 0.72, cy + r * 0.32, r * 0.16);
  g.fillStyle = '#eee';
  for (const s of [-1, 1]) {
    g.save();
    g.translate(cx, cy);
    g.rotate(s * 15 * DEG);
    g.fillRect(r * 0.62 * s - (s > 0 ? 0 : r * 0.18), -r * 0.015, r * 0.18, r * 0.03);
    g.restore();
  }
  g.fillRect(cx - r * 0.8, cy - r * 0.015, r * 0.18, r * 0.03);
  g.fillRect(cx + r * 0.62, cy - r * 0.015, r * 0.18, r * 0.03);
  const bank = Math.max(-30, Math.min(30, (d.turnRate / 3) * 15));
  g.save();
  g.translate(cx, cy);
  g.rotate(bank * DEG);
  g.fillStyle = '#f0f0f0';
  g.fillRect(-r * 0.62, -r * 0.03, r * 1.24, r * 0.06);
  g.beginPath();
  g.arc(0, 0, r * 0.1, 0, TAU);
  g.fill();
  g.fillRect(-r * 0.02, -r * 0.2, r * 0.04, r * 0.14);
  g.restore();
  // inclinometer
  g.fillStyle = '#ddd';
  g.fillRect(cx - r * 0.45, cy + r * 0.48, r * 0.9, r * 0.18);
  const ball = Math.max(-1, Math.min(1, -d.slip / 8));
  g.fillStyle = '#111';
  g.beginPath();
  g.arc(cx + ball * r * 0.36, cy + r * 0.57, r * 0.075, 0, TAU);
  g.fill();
  txt(g, 'TURN COORDINATOR', cx, cy - r * 0.42, r * 0.09, '#bbb');
  glassGlint(g, cx, cy, r);
}

/** Heading indicator (rotating card). */
export function headingInd(g, cx, cy, r, d) {
  bezel(g, cx, cy, r);
  g.save();
  g.translate(cx, cy);
  g.rotate(-d.heading * DEG);
  for (let k = 0; k < 72; k++) {
    g.save();
    g.rotate((k * 5) * DEG);
    g.fillStyle = '#eee';
    g.fillRect(-r * 0.01, -r * 0.94, r * 0.02, k % 2 ? r * 0.07 : r * 0.13);
    g.restore();
  }
  const labels = { 0: 'N', 3: '3', 6: '6', 9: 'E', 12: '12', 15: '15', 18: 'S', 21: '21', 24: '24', 27: 'W', 30: '30', 33: '33' };
  for (const [k, s] of Object.entries(labels)) {
    g.save();
    g.rotate(k * 10 * DEG);
    txt(g, s, 0, -r * 0.68, r * (s.length > 1 ? 0.16 : 0.2));
    g.restore();
  }
  g.restore();
  // lubber line + aircraft
  g.fillStyle = '#ffb21a';
  g.beginPath();
  g.moveTo(cx, cy - r * 0.97);
  g.lineTo(cx - r * 0.05, cy - r * 0.85);
  g.lineTo(cx + r * 0.05, cy - r * 0.85);
  g.fill();
  g.strokeStyle = '#ffb21a';
  g.lineWidth = r * 0.04;
  g.beginPath();
  g.moveTo(cx, cy - r * 0.3);
  g.lineTo(cx, cy + r * 0.3);
  g.moveTo(cx - r * 0.25, cy - r * 0.02);
  g.lineTo(cx + r * 0.25, cy - r * 0.02);
  g.moveTo(cx - r * 0.1, cy + r * 0.26);
  g.lineTo(cx + r * 0.1, cy + r * 0.26);
  g.stroke();
  glassGlint(g, cx, cy, r);
}

/** Vertical speed indicator (±2000 fpm). */
export function vsi(g, cx, cy, r, d) {
  bezel(g, cx, cy, r);
  const a = (fpm) => -Math.PI / 2 + (Math.max(-2000, Math.min(2000, fpm)) / 2000) * 170 * DEG;
  ticks(g, cx, cy, r * 0.96, a(-2000) + Math.PI / 2 - Math.PI / 2, a(2000), 40, r * 0.08, r * 0.02);
  for (const k of [0, 5, 10, 15, 20]) {
    for (const s of k ? [-1, 1] : [1]) {
      const ang = a(s * k * 100);
      txt(g, String(k), cx + Math.sin(ang) * r * 0.68, cy - Math.cos(ang) * r * 0.68, r * 0.18);
    }
  }
  txt(g, 'UP', cx - r * 0.25, cy - r * 0.32, r * 0.11, '#ccc');
  txt(g, 'DOWN', cx - r * 0.25, cy + r * 0.32, r * 0.11, '#ccc');
  txt(g, 'FT/MIN ×100', cx + r * 0.18, cy, r * 0.08, '#aaa');
  needle(g, cx, cy, a(d.vs), r * 0.86, r * 0.04);
  glassGlint(g, cx, cy, r);
}

/** Tachometer (rpm × 100). */
export function tach(g, cx, cy, r, d, rpmMax = 2700) {
  bezel(g, cx, cy, r);
  const a = (rpm) => -130 * DEG + (Math.min(Math.max(rpm, 0), 3500) / 3500) * 260 * DEG;
  arcBand(g, cx, cy, r * 0.9, a(2100), a(2700), r * 0.07, '#1fa83a');
  ticks(g, cx, cy, r * 0.96, a(0), a(3500), 35, r * 0.07, r * 0.02);
  for (let k = 0; k <= 35; k += 5) {
    const ang = a(k * 100);
    txt(g, String(k), cx + Math.sin(ang) * r * 0.68, cy - Math.cos(ang) * r * 0.68, r * 0.17);
  }
  txt(g, 'RPM', cx, cy + r * 0.35, r * 0.12, '#ccc');
  const rpm = d.rpm * rpmMax;
  txt(g, String(Math.round(rpm / 10) * 10).padStart(4, ' '), cx, cy + r * 0.58, r * 0.13, '#ddd');
  needle(g, cx, cy, a(rpm), r * 0.86, r * 0.04);
  glassGlint(g, cx, cy, r);
}

/** Small engine gauge (fuel / oil). */
export function miniGauge(g, cx, cy, r, label, f) {
  bezel(g, cx, cy, r);
  arcBand(g, cx, cy, r * 0.8, -60 * DEG, 60 * DEG, r * 0.12, '#1fa83a');
  needle(g, cx, cy, (-60 + 120 * Math.min(Math.max(f, 0), 1)) * DEG, r * 0.8, r * 0.06);
  txt(g, label, cx, cy + r * 0.45, r * 0.24, '#ddd');
}

/** Avionics stack (COM/NAV + transponder): dark faces with glowing digits. */
export function radioStack(g, x, y, w, h) {
  g.fillStyle = '#16171a';
  g.fillRect(x, y, w, h);
  const rows = [
    ['COM1', '118.850', '121.800'],
    ['NAV1', '109.550', '115.800'],
    ['XPDR', '1200', 'ALT'],
  ];
  const rh = h / rows.length;
  rows.forEach(([a, b, c], i) => {
    const yy = y + i * rh;
    g.fillStyle = '#0b0c0d';
    g.fillRect(x + w * 0.04, yy + rh * 0.12, w * 0.92, rh * 0.76);
    txt(g, a, x + w * 0.1, yy + rh * 0.5, Math.min(rh * 0.2, w * 0.07), '#9aa', 'center');
    txt(g, b, x + w * 0.44, yy + rh * 0.5, Math.min(rh * 0.3, w * 0.085), '#38ff8a', 'center', 'middle', 'Courier New, monospace');
    txt(g, c, x + w * 0.79, yy + rh * 0.5, Math.min(rh * 0.26, w * 0.072), '#2bd16f', 'center', 'middle', 'Courier New, monospace');
  });
}

// ------------------------------------------------------------------------------- 737 displays
function frame(g, x, y, w, h) {
  g.fillStyle = '#050608';
  g.fillRect(x, y, w, h);
}

/** Primary flight display. */
export function pfd(g, x, y, w, h, d) {
  frame(g, x, y, w, h);
  const cx = x + w * 0.47;
  const cy = y + h * 0.47;
  const R = w * 0.3;
  const pp = R / 25; // px per degree
  // attitude sphere
  g.save();
  g.beginPath();
  g.rect(cx - R, cy - R * 1.05, R * 2, R * 2.1);
  g.clip();
  g.translate(cx, cy);
  g.rotate(-d.roll * DEG);
  const off = d.pitch * pp;
  g.fillStyle = '#2d78c8';
  g.fillRect(-w, -w + off, w * 2, w);
  g.fillStyle = '#8a5a2b';
  g.fillRect(-w, off, w * 2, w);
  g.strokeStyle = '#fff';
  g.fillStyle = '#fff';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(-w, off);
  g.lineTo(w, off);
  for (let p = -30; p <= 30; p += 2.5) {
    if (!p) continue;
    const yy = off - p * pp;
    const len = p % 10 === 0 ? R * 0.5 : p % 5 === 0 ? R * 0.25 : R * 0.12;
    g.moveTo(-len / 2, yy);
    g.lineTo(len / 2, yy);
    if (p % 10 === 0) {
      txt(g, String(Math.abs(p)), -len / 2 - 14, yy, 13, '#fff');
      txt(g, String(Math.abs(p)), len / 2 + 14, yy, 13, '#fff');
    }
  }
  g.stroke();
  g.restore();
  // aircraft symbol
  g.fillStyle = '#000';
  g.strokeStyle = '#fff';
  g.lineWidth = 2;
  for (const s of [-1, 1]) {
    g.fillRect(cx + s * R * 0.25 - (s > 0 ? 0 : R * 0.32), cy - 4, R * 0.32, 8);
    g.strokeRect(cx + s * R * 0.25 - (s > 0 ? 0 : R * 0.32), cy - 4, R * 0.32, 8);
  }
  g.fillRect(cx - 5, cy - 5, 10, 10);
  g.strokeRect(cx - 5, cy - 5, 10, 10);
  // speed tape
  const tw = w * 0.13;
  const tx = x + w * 0.04;
  const th = R * 2.1;
  const ty = cy - th / 2;
  g.fillStyle = '#3d4450';
  g.fillRect(tx, ty, tw, th);
  g.save();
  g.beginPath();
  g.rect(tx, ty, tw, th);
  g.clip();
  const kpp = th / 80;
  for (let k = Math.floor((d.ias - 45) / 10) * 10; k < d.ias + 45; k += 10) {
    if (k < 0) continue;
    const yy = cy - (k - d.ias) * kpp;
    g.fillStyle = '#fff';
    g.fillRect(tx + tw - 10, yy - 1, 10, 2);
    if (k % 20 === 0) txt(g, String(k), tx + tw - 14, yy, 14, '#fff', 'right');
  }
  g.restore();
  g.fillStyle = '#000';
  g.fillRect(tx, cy - 13, tw + 6, 26);
  g.strokeStyle = '#fff';
  g.strokeRect(tx, cy - 13, tw + 6, 26);
  txt(g, String(Math.round(Math.max(d.ias, 30))), tx + tw - 2, cy, 18, '#fff', 'right');
  // altitude tape
  const ax = x + w * 0.79;
  const aw = w * 0.15;
  g.fillStyle = '#3d4450';
  g.fillRect(ax, ty, aw, th);
  g.save();
  g.beginPath();
  g.rect(ax, ty, aw, th);
  g.clip();
  const fpp = th / 800;
  for (let k = Math.floor((d.alt - 450) / 100) * 100; k < d.alt + 450; k += 100) {
    const yy = cy - (k - d.alt) * fpp;
    g.fillStyle = '#fff';
    g.fillRect(ax, yy - 1, 9, 2);
    if (k % 200 === 0) txt(g, String(k), ax + 12, yy, 13, '#fff', 'left');
  }
  g.restore();
  g.fillStyle = '#000';
  g.fillRect(ax - 4, cy - 13, aw + 4, 26);
  g.strokeStyle = '#fff';
  g.strokeRect(ax - 4, cy - 13, aw + 4, 26);
  txt(g, String(Math.round(d.alt / 10) * 10), ax + aw - 3, cy, 16, '#fff', 'right');
  // VSI strip
  const vx = x + w * 0.955;
  g.fillStyle = '#2a2f37';
  g.fillRect(vx, ty + th * 0.15, w * 0.035, th * 0.7);
  const vsy = cy - Math.max(-1, Math.min(1, d.vs / 2000)) * th * 0.33;
  g.strokeStyle = '#fff';
  g.beginPath();
  g.moveTo(vx + w * 0.035, cy);
  g.lineTo(vx, vsy);
  g.stroke();
  // heading arc
  const hy = y + h * 0.93;
  g.fillStyle = '#3d4450';
  g.beginPath();
  g.arc(cx, hy + R * 0.7, R * 0.95, Math.PI * 1.2, Math.PI * 1.8);
  g.fill();
  for (let k = -30; k <= 30; k += 5) {
    const hd = Math.round(d.heading / 5) * 5 + k;
    const a = (hd - d.heading) * DEG * 1.0 - Math.PI / 2;
    const r0 = R * 0.95;
    g.strokeStyle = '#fff';
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r0, hy + R * 0.7 + Math.sin(a) * r0);
    g.lineTo(cx + Math.cos(a) * (r0 - (hd % 10 === 0 ? 10 : 5)), hy + R * 0.7 + Math.sin(a) * (r0 - (hd % 10 === 0 ? 10 : 5)));
    g.stroke();
    if (hd % 30 === 0) txt(g, String((((hd % 360) + 360) % 360) / 10), cx + Math.cos(a) * (r0 - 20), hy + R * 0.7 + Math.sin(a) * (r0 - 20), 12, '#fff');
  }
  txt(g, String(Math.round(d.heading)).padStart(3, '0'), cx, y + h * 0.985, 14, '#fff', 'center', 'bottom');
  // FMA
  txt(g, 'MCP SPD', x + w * 0.25, y + h * 0.04, 13, '#2ef06a');
  txt(g, 'HDG SEL', x + w * 0.5, y + h * 0.04, 13, '#2ef06a');
  txt(g, d.vs > 300 ? 'V/S' : 'ALT HOLD', x + w * 0.75, y + h * 0.04, 13, '#2ef06a');
  if (d.flapsAngle > 0 && d.ias < 200) txt(g, `FLAPS ${Math.round(d.flapsAngle)}`, x + w * 0.1, y + h * 0.88, 11, '#2ef06a', 'left');
}

/** Navigation display (map mode, heading-up): compass rose, range rings, SFO + a few fixes. */
export function nd(g, x, y, w, h, d) {
  frame(g, x, y, w, h);
  const cx = x + w * 0.5;
  const cy = y + h * 0.78;
  const R = h * 0.68;
  g.strokeStyle = '#fff';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(cx, cy, R, Math.PI * 1.15, Math.PI * 1.85);
  g.stroke();
  for (let k = 0; k < 360; k += 5) {
    const a = (k - d.heading) * DEG - Math.PI / 2;
    if (a < Math.PI * -0.86 || a > Math.PI * -0.14) continue;
    const l = k % 10 === 0 ? 12 : 6;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
    g.lineTo(cx + Math.cos(a) * (R - l), cy + Math.sin(a) * (R - l));
    g.stroke();
    if (k % 30 === 0) txt(g, String(k / 10), cx + Math.cos(a) * (R - 24), cy + Math.sin(a) * (R - 24), 14, '#fff');
  }
  // range ring + track line
  g.setLineDash([6, 6]);
  g.beginPath();
  g.arc(cx, cy, R / 2, Math.PI * 1.15, Math.PI * 1.85);
  g.stroke();
  g.setLineDash([]);
  g.strokeStyle = '#fff';
  g.beginPath();
  g.moveTo(cx, cy);
  g.lineTo(cx, cy - R);
  g.stroke();
  // fixes around the Bay (local metres -> ND, range 20 NM full scale)
  const fixes = [['SFO', 1500, 500], ['OAK', 15500, -13500], ['GGB', -8791, -22042], ['SAU', -10500, -26000], ['PORTE', -8000, -12000]];
  const scale = R / (20 * 1852);
  for (const [name, fx, fz] of fixes) {
    const dx = fx - d.x;
    const dz = fz - d.z;
    const [rx, ry] = relative(dx, dz, d.heading);
    const px = cx + rx * scale;
    const py = cy - ry * scale;
    if (py > cy || Math.hypot(px - cx, py - cy) > R) continue;
    g.strokeStyle = name.length === 3 ? '#5ad5ff' : '#e05ae0';
    g.beginPath();
    if (name.length === 3) g.arc(px, py, 6, 0, TAU);
    else {
      g.moveTo(px, py - 7);
      g.lineTo(px + 6, py + 5);
      g.lineTo(px - 6, py + 5);
      g.closePath();
    }
    g.stroke();
    txt(g, name, px + 9, py - 8, 11, g.strokeStyle, 'left');
  }
  // own aircraft
  g.strokeStyle = '#fff';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(cx, cy - 16);
  g.lineTo(cx - 9, cy + 6);
  g.lineTo(cx + 9, cy + 6);
  g.closePath();
  g.stroke();
  txt(g, `GS ${Math.round(d.gs)}`, x + 8, y + 14, 13, '#fff', 'left');
  txt(g, `TAS ${Math.round(d.tas)}`, x + 8, y + 30, 13, '#fff', 'left');
  txt(g, `HDG ${String(Math.round(d.heading)).padStart(3, '0')} MAG`, x + w * 0.5, y + 14, 13, '#2ef06a');
  txt(g, '20', cx - R / 2 - 4, cy - 10, 11, '#ccc', 'right');
}

/** Upper EICAS: N1/EGT dials, flaps + gear. */
export function eicas(g, x, y, w, h, d) {
  frame(g, x, y, w, h);
  const dial = (cx, cy, r, f, label, val) => {
    g.strokeStyle = '#fff';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx, cy, r, -Math.PI, Math.PI * 0.2);
    g.stroke();
    g.fillStyle = 'rgba(200,200,200,0.25)';
    g.beginPath();
    g.moveTo(cx, cy);
    g.arc(cx, cy, r, -Math.PI, -Math.PI + f * Math.PI * 1.2);
    g.closePath();
    g.fill();
    const a = -Math.PI + f * Math.PI * 1.2;
    g.strokeStyle = '#fff';
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    g.stroke();
    g.strokeStyle = '#ccc';
    g.strokeRect(cx + 4, cy - r * 0.62, r * 1.05, r * 0.42);
    txt(g, val, cx + 4 + r * 1.0, cy - r * 0.41, r * 0.34, '#fff', 'right');
    txt(g, label, cx, cy + r * 0.45, r * 0.25, '#5ad5ff');
  };
  const n1 = 20 + d.rpm * 80;
  for (const sx of [0.27, 0.73]) {
    dial(x + w * sx, y + h * 0.27, w * 0.15, n1 / 110, 'N1', n1.toFixed(1));
    const egt = 400 + d.rpm * 450;
    dial(x + w * sx, y + h * 0.6, w * 0.12, egt / 1000, 'EGT', String(Math.round(egt)));
  }
  // flaps gauge
  const fx = x + w * 0.5;
  g.strokeStyle = '#fff';
  g.strokeRect(fx - 8, y + h * 0.12, 16, h * 0.4);
  g.fillStyle = '#2ef06a';
  g.fillRect(fx - 6, y + h * 0.12, 12, (h * 0.4 * Math.min(d.flapsAngle, 40)) / 40);
  txt(g, 'FLAPS', fx, y + h * 0.56, 11, '#5ad5ff');
  // gear indications
  const gearOn = d.gear > 0.99;
  const transit = d.gear > 0.01 && !gearOn;
  for (const sx of [0.5, 0.42, 0.58]) {
    const gx = x + w * sx;
    const gy = y + h * (sx === 0.5 ? 0.78 : 0.86);
    if (gearOn || transit) {
      g.fillStyle = gearOn ? '#1fd65a' : '#ffb21a';
      g.fillRect(gx - 16, gy - 9, 32, 18);
      txt(g, gearOn ? 'DOWN' : 'TRAN', gx, gy, 10, '#000');
    } else {
      g.strokeStyle = '#fff';
      g.strokeRect(gx - 16, gy - 9, 32, 18);
      txt(g, 'UP', gx, gy, 10, '#fff');
    }
  }
  txt(g, 'TAT +15c', x + 8, y + 14, 12, '#fff', 'left');
}

/** Mode control panel (glareshield): a wide, short strip (aspect ~ 12:1). */
export function mcp(g, x, y, w, h, d) {
  g.fillStyle = '#596068';
  g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,255,255,0.08)';
  g.fillRect(x, y, w, h * 0.06);
  const win = (fx, label, val, ww = 0.075) => {
    const wx = x + w * fx;
    g.fillStyle = '#0a0b0c';
    g.fillRect(wx - w * ww / 2, y + h * 0.34, w * ww, h * 0.36);
    txt(g, val, wx, y + h * 0.53, h * 0.3, '#ffcf6a', 'center', 'middle', 'Courier New, monospace');
    txt(g, label, wx, y + h * 0.18, h * 0.15, '#eef0f2');
  };
  win(0.08, 'COURSE', String(Math.round(d.heading / 10) * 10 % 360).padStart(3, '0'), 0.05);
  win(0.25, 'IAS/MACH', String(Math.round(d.ias / 5) * 5 || 250));
  win(0.45, 'HEADING', String(Math.round(d.heading)).padStart(3, '0'), 0.055);
  win(0.63, 'ALTITUDE', String(Math.max(0, Math.round(d.alt / 100) * 100 + 1000)), 0.085);
  win(0.79, 'VERT SPEED', String(Math.round(d.vs / 100) * 100));
  win(0.93, 'COURSE', String(Math.round(d.heading / 10) * 10 % 360).padStart(3, '0'), 0.05);
  // mode buttons (some lit)
  const btn = ['N1', 'SPD', 'LVL CHG', 'HDG SEL', 'LNAV', 'VNAV', 'APP', 'ALT HLD', 'V/S', 'CMD A', 'CWS A'];
  btn.forEach((b, i) => {
    const bx = x + w * (0.14 + i * 0.073);
    g.fillStyle = '#2b2e33';
    g.fillRect(bx, y + h * 0.78, w * 0.055, h * 0.16);
    if (i === 3 || (i === 7 && Math.abs(d.vs) < 300)) {
      g.fillStyle = '#7cff9a';
      g.fillRect(bx + w * 0.005, y + h * 0.8, w * 0.045, h * 0.03);
    }
  });
}

/** EFIS control panel (one per pilot, on the glareshield). */
export function efisPanel(g, x, y, w, h) {
  g.fillStyle = '#596068';
  g.fillRect(x, y, w, h);
  for (let i = 0; i < 4; i++) {
    const cx = x + w * (0.15 + i * 0.23);
    g.fillStyle = '#16181a';
    g.beginPath();
    g.arc(cx, y + h * 0.55, h * 0.22, 0, TAU);
    g.fill();
    g.fillStyle = '#ddd';
    g.fillRect(cx - 1, y + h * 0.36, 2, h * 0.14);
  }
  txt(g, 'MINS', x + w * 0.15, y + h * 0.15, h * 0.13, '#eef0f2');
  txt(g, 'MODE', x + w * 0.38, y + h * 0.15, h * 0.13, '#eef0f2');
  txt(g, 'RANGE', x + w * 0.61, y + h * 0.15, h * 0.13, '#eef0f2');
  txt(g, 'BARO', x + w * 0.84, y + h * 0.15, h * 0.13, '#eef0f2');
}

/** FMC control display unit: screen + key grid. */
export function cdu(g, x, y, w, h, d) {
  g.fillStyle = '#3b4046';
  g.fillRect(x, y, w, h);
  const sx = x + w * 0.12;
  const sw = w * 0.76;
  const sh = h * 0.42;
  g.fillStyle = '#050608';
  g.fillRect(sx, y + h * 0.05, sw, sh);
  const line = (i, l, r, c = '#e8e8e8') => {
    txt(g, l, sx + 4, y + h * 0.09 + i * sh * 0.13, sh * 0.1, c, 'left');
    if (r) txt(g, r, sx + sw - 4, y + h * 0.09 + i * sh * 0.13, sh * 0.1, c, 'right');
  };
  line(0, '     POS INIT', '1/3');
  line(1, 'REF AIRPORT', 'KSFO', '#5ad5ff');
  line(2, 'GPS POS', '', '#e8e8e8');
  line(3, `N37${(37.6 + (-d.z || 0) / 111000).toFixed(2).slice(2)}`, 'W122', '#e8e8e8');
  line(5, 'SET IRS POS', `${String(Math.round(d.heading)).padStart(3, '0')}`, '#e8e8e8');
  line(6, '<INDEX', 'ROUTE>', '#e8e8e8');
  // key grid
  g.fillStyle = '#1b1d20';
  for (let j = 0; j < 6; j++) {
    for (let i = 0; i < 6; i++) g.fillRect(x + w * (0.08 + i * 0.145), y + h * (0.52 + j * 0.077), w * 0.11, h * 0.055);
  }
}

// ----------------------------------------------------------------------------------- Hornet HUD
/**
 * Conformal HUD symbology on a transparent canvas (drawn green on black for additive blending).
 * pxPerDeg: pixels per degree of view angle on the combiner as seen from the design eye.
 */
export function hud(g, W, H, d, pxPerDeg, boreY) {
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  const col = '#5dff7a';
  g.strokeStyle = col;
  g.fillStyle = col;
  g.lineWidth = 3.5;
  const cx = W / 2;
  const cy = boreY ?? H * 0.42;
  // pitch ladder (rotates with roll)
  g.save();
  g.beginPath();
  g.rect(W * 0.12, H * 0.08, W * 0.76, H * 0.84);
  g.clip();
  g.translate(cx, cy);
  g.rotate(-d.roll * DEG);
  for (let p = -90; p <= 90; p += 5) {
    const yy = -(p - d.pitch) * pxPerDeg;
    if (Math.abs(yy) > H) continue;
    const half = p === 0 ? W * 0.42 : W * 0.15;
    const gap = W * 0.06;
    g.setLineDash(p < 0 ? [8, 6] : []);
    g.beginPath();
    g.moveTo(-half, yy);
    g.lineTo(-gap, yy);
    g.moveTo(gap, yy);
    g.lineTo(half, yy);
    if (p !== 0) {
      const tick = p > 0 ? 10 : -10;
      g.moveTo(-half, yy);
      g.lineTo(-half, yy + tick);
      g.moveTo(half, yy);
      g.lineTo(half, yy + tick);
    }
    g.stroke();
    g.setLineDash([]);
    if (p !== 0) {
      txt(g, String(Math.abs(p)), -half - 18, yy, 24, col);
      txt(g, String(Math.abs(p)), half + 18, yy, 24, col);
    }
  }
  g.restore();
  // waterline + flight path marker (velocity vector: offset by AoA)
  g.beginPath();
  g.moveTo(cx - 30, cy);
  g.lineTo(cx - 12, cy);
  g.lineTo(cx - 6, cy + 8);
  g.lineTo(cx, cy);
  g.lineTo(cx + 6, cy + 8);
  g.lineTo(cx + 12, cy);
  g.lineTo(cx + 30, cy);
  g.stroke();
  const fy = cy + Math.max(-12, Math.min(25, d.onGround ? 0 : d.aoa)) * pxPerDeg;
  g.beginPath();
  g.arc(cx, fy, 9, 0, TAU);
  g.moveTo(cx - 9, fy);
  g.lineTo(cx - 24, fy);
  g.moveTo(cx + 9, fy);
  g.lineTo(cx + 24, fy);
  g.moveTo(cx, fy - 9);
  g.lineTo(cx, fy - 18);
  g.stroke();
  // airspeed / altitude boxes
  g.strokeRect(W * 0.05, cy - 21, W * 0.18, 42);
  txt(g, String(Math.round(d.ias)), W * 0.2, cy, 33, col, 'right');
  g.strokeRect(W * 0.74, cy - 21, W * 0.22, 42);
  txt(g, String(Math.round(d.alt / 10) * 10), W * 0.94, cy, 33, col, 'right');
  txt(g, `M ${d.mach.toFixed(2)}`, W * 0.07, cy + 46, 24, col, 'left');
  txt(g, `G ${d.g.toFixed(1)}`, W * 0.07, cy + 76, 24, col, 'left');
  txt(g, `α ${d.aoa.toFixed(1)}`, W * 0.07, cy - 46, 24, col, 'left');
  txt(g, `${d.vs >= 0 ? '' : '-'}${Math.abs(Math.round(d.vs / 10) * 10)}`, W * 0.94, cy + 46, 22, col, 'right');
  // heading tape at the top
  const hy = H * 0.07;
  for (let k = -25; k <= 25; k += 5) {
    const hd = Math.round(d.heading / 5) * 5 + k;
    const xx = cx + (hd - d.heading) * pxPerDeg * 0.5;
    if (xx < W * 0.25 || xx > W * 0.75) continue;
    g.beginPath();
    g.moveTo(xx, hy);
    g.lineTo(xx, hy + (hd % 10 === 0 ? 12 : 6));
    g.stroke();
    if (hd % 10 === 0) txt(g, String(((hd % 360) + 360) % 360 / 10 | 0).padStart(2, '0'), xx, hy + 24, 22, col);
  }
  g.beginPath();
  g.moveTo(cx, hy - 2);
  g.lineTo(cx - 6, hy - 10);
  g.lineTo(cx + 6, hy - 10);
  g.closePath();
  g.stroke();
  if (d.ab > 0.05) txt(g, 'AB', W * 0.5, H * 0.9, 24, col);
  if (d.gear > 0.5) txt(g, 'GEAR', W * 0.3, H * 0.9, 21, col);
}

/** Hornet DDI page: 'adi' (attitude + engine), 'sa' (situation map). */
export function ddi(g, x, y, w, h, d, page) {
  g.fillStyle = '#020403';
  g.fillRect(x, y, w, h);
  const col = '#6dff8a';
  // OSB push-button labels around the edge
  for (let i = 0; i < 5; i++) {
    txt(g, ['HUD', 'SA', 'FCS', 'ENG', 'BIT'][i], x + w * (0.15 + i * 0.175), y + h * 0.05, h * 0.045, col);
  }
  if (page === 'adi') {
    const cx = x + w * 0.5;
    const cy = y + h * 0.48;
    const r = w * 0.3;
    g.save();
    g.beginPath();
    g.arc(cx, cy, r, 0, TAU);
    g.clip();
    g.translate(cx, cy);
    g.rotate(-d.roll * DEG);
    const off = d.pitch * (r / 40);
    g.fillStyle = '#e8e8e8';
    g.fillRect(-r * 2, -r * 2 + off, r * 4, r * 2);
    g.fillStyle = '#3a3a3a';
    g.fillRect(-r * 2, off, r * 4, r * 2);
    g.restore();
    g.strokeStyle = '#ffd04a';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx - r * 0.45, cy);
    g.lineTo(cx - r * 0.12, cy);
    g.moveTo(cx + r * 0.45, cy);
    g.lineTo(cx + r * 0.12, cy);
    g.stroke();
    txt(g, `RPM ${Math.round(60 + d.rpm * 40)}`, x + w * 0.08, y + h * 0.9, h * 0.05, col, 'left');
    txt(g, d.ab > 0.05 ? 'AB' : 'MIL', x + w * 0.92, y + h * 0.9, h * 0.05, col, 'right');
  } else {
    const cx = x + w * 0.5;
    const cy = y + h * 0.62;
    g.strokeStyle = col;
    g.lineWidth = 1.5;
    for (const rr of [0.15, 0.3, 0.45]) {
      g.beginPath();
      g.arc(cx, cy, w * rr, 0, TAU);
      g.stroke();
    }
    // SFO and the Golden Gate relative to the aircraft (heading up, 30 NM ring = 0.45 w)
    const scale = (w * 0.45) / (30 * 1852);
    for (const [name, fx, fz] of [['SFO', 1500, 500], ['GG', -8791, -22042], ['OAK', 15500, -13500]]) {
      const dx = fx - d.x;
      const dz = fz - d.z;
      const [rx, ry] = relative(dx, dz, d.heading);
      const px = cx + rx * scale;
      const py = cy - ry * scale;
      if (px < x || px > x + w || py < y || py > y + h) continue;
      g.strokeRect(px - 5, py - 5, 10, 10);
      txt(g, name, px + 8, py - 9, h * 0.04, col, 'left');
    }
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(cx, cy - 10);
    g.lineTo(cx - 7, cy + 8);
    g.lineTo(cx + 7, cy + 8);
    g.closePath();
    g.fill();
    txt(g, `${String(Math.round(d.heading)).padStart(3, '0')}`, cx, y + h * 0.14, h * 0.06, col);
  }
}

export { txt, bezel };
