// Glass-cockpit HUD: PFD (attitude, tapes, heading, VSI, ILS) + systems panel (engine, flaps,
// gear, brakes, G, AoA) drawn on two small HiDPI canvases, plus DOM warning banners.
import { h } from './dom.js';
import {
  speedValue, speedUnit, knotsTo, altValue, altUnit, vsValue, distValue, distUnit,
  wrap360, angleDiff, formatHeading, clamp, isMetric, MPS_TO_FPM,
} from './units.js';
import { approachGeometry, selectApproach, glideslopeValid } from './ils.js';
import { createWarningMonitor, hasRetractableGear, stallSpeedKt, flapLimitKt, critAoaDeg } from './warnings.js';
import { headingFromDir, FT, KT } from '../core/geo.js';

const DEG = Math.PI / 180;
const MONO = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, "DejaVu Sans Mono", monospace';
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const C = {
  text: '#eef3f8',
  dim: '#9aa9ba',
  faint: 'rgba(255,255,255,0.35)',
  panel: 'rgba(9,13,19,0.50)',
  panelLine: 'rgba(255,255,255,0.10)',
  tape: 'rgba(6,9,14,0.55)',
  cyan: '#4fd1ff',
  magenta: '#ff5ce1',
  green: '#3ce37a',
  amber: '#ffb020',
  red: '#ff3b30',
  yellow: '#ffd23f',
  orange: '#e04a39',
};
const F = (size, weight = 600, fam = MONO) => `${weight} ${size}px ${fam}`;

// logical sizes
const PFD_W = 580;
const PFD_H = 296;
const SYS_W = 150;
const SYS_H = 296;
const STRIP_W = 580;
const STRIP_H = 60;

// PFD geometry (logical units)
const ADI = { x: 104, y: 14, w: 316, h: 240 };
const CX = ADI.x + ADI.w / 2;
const CY = ADI.y + ADI.h / 2;
const PPD = 5.6; // attitude px per degree
const SPD = { x: 12, y: 36, w: 72, h: 200 };
const ALT = { x: 432, y: 36, w: 82, h: 200 };
const VSI = { x: 522, y: 36, w: 46, h: 200 };
const HDG = { x: 104, y: 262, w: 316, h: 26 };

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function makeCanvas(cls) {
  const cv = h('canvas.sfui-hudcv', { class: cls });
  return { cv, g: cv.getContext('2d'), w: 0, h: 0, s: 1, dpr: 1 };
}

function sizeCanvas(c, lw, lh, s) {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const cssW = Math.round(lw * s);
  const cssH = Math.round(lh * s);
  if (c.w !== cssW || c.h !== cssH || c.dpr !== dpr) {
    c.cv.width = Math.round(cssW * dpr);
    c.cv.height = Math.round(cssH * dpr);
    c.cv.style.width = `${cssW}px`;
    c.cv.style.height = `${cssH}px`;
    c.w = cssW;
    c.h = cssH;
    c.dpr = dpr;
  }
  c.s = s;
}

/** Afterburner heuristic (flight config may expose it explicitly). */
export function afterburnerOn(s, cfg, id) {
  if (typeof s.afterburner === 'boolean') return s.afterburner;
  if (typeof s.afterburner === 'number' && (cfg?.afterburner || s.afterburner > 0)) return s.afterburner > 0.05;
  if (cfg?.afterburner === false) return false;
  const thr = cfg?.afterburnerThreshold ?? 0.95;
  return (cfg?.afterburner || (cfg?.id ?? id) === 'fa18') && (s.throttle ?? 0) >= thr;
}

/** Rotates world vector v by the inverse of quaternion q (body frame velocity). */
function toBody(q, v, out) {
  // q* v q  with q = (x,y,z,w) → conjugate
  const qx = -q.x, qy = -q.y, qz = -q.z, qw = q.w;
  const ix = qw * v.x + qy * v.z - qz * v.y;
  const iy = qw * v.y + qz * v.x - qx * v.z;
  const iz = qw * v.z + qx * v.y - qy * v.x;
  const iw = -qx * v.x - qy * v.y - qz * v.z;
  out.x = ix * qw + iw * -qx + iy * -qz - iz * -qy;
  out.y = iy * qw + iw * -qy + iz * -qx - ix * -qz;
  out.z = iz * qw + iw * -qz + ix * -qy - iy * -qx;
  return out;
}

export function createHud(ctx, { layer, t, getRunways, isTouch }) {
  const pfd = makeCanvas('sfui-pfd');
  const sys = makeCanvas('sfui-sys');
  const warnEl = h('div.sfui-warns', { role: 'alert', 'aria-live': 'assertive' });
  layer.append(pfd.cv, sys.cv, warnEl);

  const monitor = createWarningMonitor(ctx);
  let sysMode = 'vertical';
  let visible = true;
  let warnKey = '';
  let approach = null;
  let approachAcc = 1;
  let lastAirspeed = null;
  let speedTrend = 0; // display units per 10 s
  const bodyV = { x: 0, y: 0, z: 0 };
  const rects = { pfd: null, sys: null, map: null, warnTop: 0 };

  // cached gradients (defined relative to the horizon, used under transforms)
  const g0 = pfd.g;
  const sky = g0.createLinearGradient(0, -260, 0, 0);
  sky.addColorStop(0, 'rgba(24,78,170,0.62)');
  sky.addColorStop(1, 'rgba(78,150,235,0.50)');
  const ground = g0.createLinearGradient(0, 0, 0, 260);
  ground.addColorStop(0, 'rgba(128,78,36,0.55)');
  ground.addColorStop(1, 'rgba(70,40,16,0.66)');

  // ------------------------------------------------------------------ layout
  function layout() {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const touch = isTouch();
    const m = W < 500 ? 8 : 16;
    let s;
    if (!touch) {
      s = clamp(Math.min((W * 0.47) / PFD_W, (H * 0.4) / PFD_H), 0.45, 1.25);
      // cockpit view: the 3D panel carries the instruments, so keep the glass PFD compact
      if (ctx.cameraMode === 'cockpit') s = Math.max(0.45, s * 0.68);
      const fitsSide = (PFD_W + SYS_W) * s + m * 3 + 40 < W;
      sysMode = fitsSide ? 'vertical' : 'strip';
      sizeCanvas(pfd, PFD_W, PFD_H, s);
      place(pfd.cv, { left: m, bottom: m });
      if (sysMode === 'vertical') {
        sizeCanvas(sys, SYS_W, SYS_H, s);
        place(sys.cv, { right: m, bottom: m });
      } else {
        sizeCanvas(sys, STRIP_W, STRIP_H, s);
        place(sys.cv, { left: m, bottom: m + PFD_H * s + 6 });
      }
      rects.pfdTop = H - m - PFD_H * s;
      rects.map = { top: m, right: m, size: Math.round(clamp(H * 0.3, 140, 250)) };
      rects.warnTop = Math.round(H * 0.16);
      rects.toastTop = 14;
      rects.fps = true;
    } else if (H >= W) {
      // phone portrait: instruments on top, touch controls at the bottom
      s = Math.min((W - 2 * m) / PFD_W, (H * 0.27) / PFD_H);
      sysMode = 'strip';
      sizeCanvas(pfd, PFD_W, PFD_H, s);
      sizeCanvas(sys, STRIP_W, STRIP_H, s);
      const left = Math.round((W - PFD_W * s) / 2);
      place(pfd.cv, { left, top: m });
      place(sys.cv, { left, top: m + PFD_H * s + 4 });
      const below = m + (PFD_H + STRIP_H) * s + 12;
      rects.map = { top: below, right: m, size: Math.round(clamp(W * 0.3, 96, 140)) };
      rects.warnTop = Math.round(below + rects.map.size + 12);
      rects.toastTop = Math.round(below + rects.map.size + 60);
      rects.fps = false;
    } else {
      // phone landscape
      s = Math.min((W * 0.44) / PFD_W, (H - 200) / PFD_H);
      s = Math.max(s, 0.4);
      sysMode = 'strip';
      sizeCanvas(pfd, PFD_W, PFD_H, s);
      sizeCanvas(sys, STRIP_W, STRIP_H, s);
      place(pfd.cv, { left: m, top: m });
      place(sys.cv, { right: m, top: m });
      rects.map = { top: m + STRIP_H * s + 8, right: m, size: Math.round(clamp(H * 0.26, 80, 110)) };
      const pfdBottom = m + PFD_H * s;
      rects.toastTop = Math.round(pfdBottom + 8);
      rects.warnTop = Math.round(pfdBottom + 52);
      rects.fps = false;
    }
    warnEl.style.top = `${rects.warnTop}px`;
    return rects;
  }

  function place(el, pos) {
    el.style.left = el.style.right = el.style.top = el.style.bottom = '';
    for (const [k, v] of Object.entries(pos)) el.style[k] = `${Math.round(v)}px`;
  }

  // ------------------------------------------------------------------ helpers
  function text(g, str, x, y, font, color, align = 'left') {
    g.font = font;
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(str, x, y);
  }

  function tapeBg(g, r) {
    g.fillStyle = C.tape;
    roundRect(g, r.x, r.y, r.w, r.h, 8);
    g.fill();
  }

  function clipRect(g, r) {
    g.beginPath();
    g.rect(r[0], r[1], r[2], r[3]);
    g.clip();
  }

  /** Rolling last-digit readout (speed). rollClip / mainClip: [x, y, w, h]. */
  function drumSpeed(g, v, xRight, cy, lh, rollClip, mainClip) {
    v = Math.max(0, v);
    const n = Math.floor(v);
    const frac = v - n;
    const last = n % 10;
    const high = Math.floor(n / 10);
    g.font = F(19, 700);
    g.fillStyle = C.text;
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    g.save();
    clipRect(g, rollClip);
    for (let k = -2; k <= 2; k++) {
      const d = (((last + k) % 10) + 10) % 10;
      g.fillText(String(d), xRight, cy - (k - frac) * lh + 1);
    }
    g.restore();
    g.save();
    clipRect(g, mainClip);
    const hx = xRight - 12;
    if (last === 9) {
      if (high > 0) g.fillText(String(high), hx, cy + frac * lh + 1);
      g.fillText(String(high + 1), hx, cy - (1 - frac) * lh + 1);
    } else if (high > 0) g.fillText(String(high), hx, cy + 1);
    g.restore();
  }

  /** Altitude readout: big hundreds+ digits + rolling last two digits in `step` increments. */
  function drumAlt(g, a, xRight, cy, step, rollClip, mainClip) {
    g.textBaseline = 'middle';
    if (a < 0) {
      text(g, `−${Math.round(-a)}`, xRight, cy + 1, F(17, 700), C.text, 'right');
      return;
    }
    const lh = 17;
    const r = a % 100;
    const idx = Math.floor(r / step);
    const frac = (r - idx * step) / step;
    const count = 100 / step;
    g.font = F(14.5, 700);
    g.fillStyle = C.text;
    g.textAlign = 'right';
    g.save();
    clipRect(g, rollClip);
    for (let k = -2; k <= 2; k++) {
      const val = ((((idx + k) % count) + count) % count) * step;
      g.fillText(String(val).padStart(2, '0'), xRight, cy - (k - frac) * lh + 1);
    }
    g.restore();
    const high = Math.floor(a / 100);
    const hx = xRight - 21;
    g.save();
    clipRect(g, mainClip);
    g.font = F(19, 700);
    if (idx === count - 1) {
      if (high > 0) g.fillText(String(high), hx, cy + frac * lh + 1);
      g.fillText(String(high + 1), hx, cy - (1 - frac) * lh + 1);
    } else if (high > 0) g.fillText(String(high), hx, cy + 1);
    g.restore();
  }

  // ------------------------------------------------------------------ PFD parts
  function drawAttitude(g, s, fpv) {
    const pitch = s.pitch ?? 0;
    const roll = s.roll ?? 0;
    g.save();
    roundRect(g, ADI.x, ADI.y, ADI.w, ADI.h, 14);
    g.clip();
    g.translate(CX, CY);
    g.rotate(-roll * DEG);
    g.translate(0, pitch * PPD);
    g.fillStyle = sky;
    g.fillRect(-500, -1400, 1000, 1400);
    g.fillStyle = ground;
    g.fillRect(-500, 0, 1000, 1400);
    g.strokeStyle = '#fff';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(-500, 0);
    g.lineTo(500, 0);
    g.stroke();
    g.restore();

    // pitch ladder, clipped to a central window
    g.save();
    roundRect(g, CX - 106, CY - 104, 212, 178, 46);
    g.clip();
    g.translate(CX, CY);
    g.rotate(-roll * DEG);
    g.translate(0, pitch * PPD);
    g.strokeStyle = 'rgba(255,255,255,0.92)';
    g.fillStyle = '#fff';
    g.lineWidth = 1.4;
    g.font = F(10.5, 650);
    g.textBaseline = 'middle';
    const p0 = Math.ceil((pitch - 24) / 2.5) * 2.5;
    for (let p = p0; p <= pitch + 24; p += 2.5) {
      if (Math.abs(p) < 0.01 || p > 90 || p < -90) continue;
      const y = -p * PPD;
      const major = Math.abs(p % 10) < 0.01;
      const mid = !major && Math.abs(p % 5) < 0.01;
      const w = major ? 34 : mid ? 18 : 8;
      g.beginPath();
      if (p < 0 && major) {
        // negative pitch: dashed
        g.setLineDash([5, 4]);
      }
      g.moveTo(-w, y);
      g.lineTo(w, y);
      g.stroke();
      g.setLineDash([]);
      if (major) {
        // end ticks toward the horizon
        const tick = p > 0 ? 5 : -5;
        g.beginPath();
        g.moveTo(-w, y);
        g.lineTo(-w, y + tick);
        g.moveTo(w, y);
        g.lineTo(w, y + tick);
        g.stroke();
        const lbl = String(Math.abs(p));
        g.textAlign = 'right';
        g.fillText(lbl, -w - 5, y);
        g.textAlign = 'left';
        g.fillText(lbl, w + 5, y);
      }
    }
    g.restore();

    // bank scale (fixed) + sky pointer (rotates)
    const R = 108;
    g.save();
    g.translate(CX, CY);
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(0, 0, R, (-90 - 60) * DEG, (-90 + 60) * DEG);
    g.stroke();
    for (const a of [-60, -45, -30, -20, -10, 10, 20, 30, 45, 60]) {
      const len = Math.abs(a) === 30 || Math.abs(a) === 60 ? 10 : 6;
      const r = (a - 90) * DEG;
      g.beginPath();
      g.moveTo(Math.cos(r) * R, Math.sin(r) * R);
      g.lineTo(Math.cos(r) * (R + len), Math.sin(r) * (R + len));
      g.stroke();
    }
    // zero index
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(0, -R - 1);
    g.lineTo(-6, -R - 10);
    g.lineTo(6, -R - 10);
    g.closePath();
    g.fill();
    // pointer
    const bankWarn = Math.abs(roll) > 45 ? C.amber : C.text;
    g.rotate(-roll * DEG);
    g.fillStyle = bankWarn;
    g.beginPath();
    g.moveTo(0, -R + 1);
    g.lineTo(-7, -R + 11);
    g.lineTo(7, -R + 11);
    g.closePath();
    g.fill();
    // slip/skid brick
    const slip = clamp((s.sideslip ?? 0) * 1.6, -14, 14);
    g.fillStyle = Math.abs(slip) > 10 ? C.amber : bankWarn;
    g.fillRect(-7 - slip, -R + 13, 14, 4);
    g.restore();

    // flight path vector
    if (fpv) {
      g.save();
      g.translate(CX + fpv.x, CY + fpv.y);
      for (const [col, lw] of [['rgba(0,0,0,0.55)', 3.6], [C.green, 1.8]]) {
        g.strokeStyle = col;
        g.lineWidth = lw;
        g.beginPath();
        g.arc(0, 0, 6, 0, Math.PI * 2);
        g.moveTo(-6, 0);
        g.lineTo(-16, 0);
        g.moveTo(6, 0);
        g.lineTo(16, 0);
        g.moveTo(0, -6);
        g.lineTo(0, -12);
        g.stroke();
      }
      g.restore();
    }

    // aircraft reference symbol
    g.save();
    g.translate(CX, CY);
    g.fillStyle = C.yellow;
    g.strokeStyle = '#111';
    g.lineWidth = 1.5;
    for (const sx of [-1, 1]) {
      g.beginPath();
      g.moveTo(sx * 84, -3);
      g.lineTo(sx * 34, -3);
      g.lineTo(sx * 34, 12);
      g.lineTo(sx * 27, 12);
      g.lineTo(sx * 27, 3);
      g.lineTo(sx * 84, 3);
      g.closePath();
      g.fill();
      g.stroke();
    }
    g.fillRect(-4, -4, 8, 8);
    g.strokeRect(-4, -4, 8, 8);
    g.restore();
  }

  function drawSpeedTape(g, s, cfg, units, ias) {
    const r = SPD;
    const cy = CY;
    const metric = isMetric(units);
    const ppu = metric ? 1.75 : 3.2;
    const minor = metric ? 10 : 5;
    const major = metric ? 20 : 10;
    tapeBg(g, r);
    g.save();
    g.beginPath();
    g.rect(r.x, r.y, r.w + 20, r.h);
    g.clip();
    const range = r.h / 2 / ppu + minor;
    const yOf = (v) => cy - (v - ias) * ppu;
    // colour bands
    const vs = cfg?.vSpeeds ?? {};
    const bx = r.x + r.w - 5;
    const stall = stallSpeedKt(vs, s.flaps ?? 0);
    if (stall) {
      const vst = knotsTo(stall, units);
      g.fillStyle = C.red;
      g.fillRect(bx, yOf(vst), 5, Math.max(0, yOf(0) - yOf(vst)));
      g.fillStyle = C.amber;
      g.fillRect(bx, yOf(vst * 1.1), 5, yOf(vst) - yOf(vst * 1.1));
    }
    const vne = vs.vne ?? vs.vmo;
    const vfe = flapLimitKt(vs, s.flapsDetent ?? 0);
    const vmax = vfe && vne ? Math.min(vne, vfe) : vne ?? vfe;
    if (vmax) {
      const vn = knotsTo(vmax, units);
      const top = yOf(ias + range);
      const bottom = yOf(vn);
      if (bottom > top) {
        g.fillStyle = '#111';
        g.fillRect(bx, top, 5, bottom - top);
        g.fillStyle = C.red;
        for (let y = bottom - 6; y > top - 6; y -= 12) g.fillRect(bx, Math.max(top, y), 5, 6);
      }
    }
    // ticks + labels
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 1.3;
    g.font = F(12.5, 650);
    g.fillStyle = C.text;
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    const v0 = Math.max(0, Math.floor((ias - range) / minor) * minor);
    for (let v = v0; v <= ias + range; v += minor) {
      const y = yOf(v);
      const isMajor = v % major === 0;
      g.beginPath();
      g.moveTo(r.x + r.w - (isMajor ? 12 : 7), y);
      g.lineTo(r.x + r.w - 5, y);
      g.stroke();
      if (isMajor && Math.abs(y - cy) > 16) g.fillText(String(v), r.x + r.w - 15, y);
    }
    // speed trend
    if (Math.abs(speedTrend) > (metric ? 3 : 2) && !s.onGround) {
      const ty = clamp(yOf(ias + speedTrend), r.y + 4, r.y + r.h - 4);
      g.strokeStyle = C.green;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(r.x + r.w - 2, cy);
      g.lineTo(r.x + r.w - 2, ty);
      g.moveTo(r.x + r.w - 6, ty + (speedTrend > 0 ? 6 : -6));
      g.lineTo(r.x + r.w - 2, ty);
      g.lineTo(r.x + r.w + 2, ty + (speedTrend > 0 ? 6 : -6));
      g.stroke();
    }
    g.restore();
    // V-speed bugs (outside the tape, toward the ADI)
    // contextual bugs: take-off speeds on the ground / climbing, VREF when descending
    const takeoff = s.onGround || (s.verticalSpeed ?? 0) > 0.5;
    const bugs = takeoff ? [['v1', '1'], ['vr', 'R'], ['v2', '2'], ['vx', 'X'], ['vy', 'Y']] : [['vref', 'REF']];
    g.font = F(9.5, 750);
    g.textAlign = 'left';
    for (const [k, lbl] of bugs) {
      if (vs[k] == null) continue;
      const y = yOf(knotsTo(vs[k], units));
      if (y < r.y + 2 || y > r.y + r.h - 2) continue;
      g.strokeStyle = C.cyan;
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(r.x + r.w - 6, y);
      g.lineTo(r.x + r.w + 3, y);
      g.stroke();
      g.fillStyle = C.cyan;
      g.fillText(lbl, r.x + r.w + 4, y);
    }
    // readout box with pointer + taller rolling window for the last digit (Boeing style)
    const bw = r.w - 4;
    const hb = 15; // half height of the main box
    const hw = 24; // half height of the rolling window
    const x0 = r.x + bw - 21;
    const x1 = r.x + bw - 5;
    g.beginPath();
    g.moveTo(r.x + 1, cy - hb);
    g.lineTo(x0, cy - hb);
    g.lineTo(x0, cy - hw);
    g.lineTo(x1, cy - hw);
    g.lineTo(x1, cy - 7);
    g.lineTo(r.x + bw + 3, cy);
    g.lineTo(x1, cy + 7);
    g.lineTo(x1, cy + hw);
    g.lineTo(x0, cy + hw);
    g.lineTo(x0, cy + hb);
    g.lineTo(r.x + 1, cy + hb);
    g.closePath();
    const overspeed = vne && ias > knotsTo(vne, units);
    const slow = stall && !s.onGround && ias < knotsTo(stall, units) * 1.05;
    g.fillStyle = '#05080c';
    g.fill();
    g.strokeStyle = overspeed || slow ? C.red : 'rgba(255,255,255,0.85)';
    g.lineWidth = 1.4;
    g.stroke();
    drumSpeed(g, ias, x1 - 3, cy, 20, [x0 + 1, cy - hw + 1, x1 - x0 - 1, hw * 2 - 2], [r.x + 2, cy - hb + 1, x0 - r.x - 2, hb * 2 - 2]);
    // captions
    g.textBaseline = 'middle';
    text(g, speedUnit(units), r.x + r.w / 2, r.y - 11, F(11, 700, SANS), C.dim, 'center');
  }

  function drawAltTape(g, s, units, alt, groundAlt) {
    const r = ALT;
    const cy = CY;
    const metric = isMetric(units);
    const ppu = metric ? 1.0 : 0.32;
    const minor = metric ? 10 : 20;
    const major = metric ? 50 : 100;
    tapeBg(g, r);
    g.save();
    g.beginPath();
    g.rect(r.x, r.y, r.w, r.h);
    g.clip();
    const range = r.h / 2 / ppu + minor;
    const yOf = (v) => cy - (v - alt) * ppu;
    // ground band (hatched)
    if (groundAlt != null) {
      const gy = yOf(groundAlt);
      if (gy < r.y + r.h) {
        g.fillStyle = 'rgba(120,70,20,0.55)';
        g.fillRect(r.x, gy, r.w, r.y + r.h - gy);
        g.strokeStyle = C.amber;
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(r.x, gy);
        g.lineTo(r.x + r.w, gy);
        for (let x = r.x - 40; x < r.x + r.w; x += 9) {
          g.moveTo(x, gy + 40);
          g.lineTo(x + 40, gy);
        }
        g.stroke();
      }
    }
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 1.3;
    g.font = F(12, 650);
    g.fillStyle = C.text;
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    const a0 = Math.floor((alt - range) / minor) * minor;
    for (let a = a0; a <= alt + range; a += minor) {
      const y = yOf(a);
      const isMajor = a % major === 0;
      g.beginPath();
      g.moveTo(r.x, y);
      g.lineTo(r.x + (isMajor ? 12 : 6), y);
      g.stroke();
      if (isMajor && Math.abs(y - cy) > 16) g.fillText(String(a), r.x + r.w - 6, y);
    }
    g.restore();
    // readout box pointing left + taller window for the rolling last two digits
    const hb = 16;
    const hw = 26;
    const x0 = r.x + r.w - 27;
    const x1 = r.x + r.w - 1;
    g.beginPath();
    g.moveTo(r.x - 3, cy);
    g.lineTo(r.x + 6, cy - 7);
    g.lineTo(r.x + 6, cy - hb);
    g.lineTo(x0, cy - hb);
    g.lineTo(x0, cy - hw);
    g.lineTo(x1, cy - hw);
    g.lineTo(x1, cy + hw);
    g.lineTo(x0, cy + hw);
    g.lineTo(x0, cy + hb);
    g.lineTo(r.x + 6, cy + hb);
    g.lineTo(r.x + 6, cy + 7);
    g.closePath();
    g.fillStyle = '#05080c';
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 1.4;
    g.stroke();
    drumAlt(g, alt, x1 - 3, cy, metric ? 10 : 20, [x0 + 1, cy - hw + 1, x1 - x0 - 2, hw * 2 - 2], [r.x + 7, cy - hb + 1, x0 - r.x - 7, hb * 2 - 2]);
    text(g, altUnit(units), r.x + r.w / 2, r.y - 11, F(11, 700, SANS), C.dim, 'center');
    text(g, metric ? 'QNH 1013' : 'STD 29.92', r.x + r.w / 2, r.y + r.h + 12, F(10, 650), C.cyan, 'center');
  }

  function drawVsi(g, s, units) {
    const r = VSI;
    const cy = CY;
    const metric = isMetric(units);
    const v = vsValue(s.verticalSpeed ?? 0, units);
    const half = r.h / 2 - 6;
    const f = (x) => {
      const a = Math.abs(x);
      const sgn = Math.sign(x);
      if (metric) return sgn * (a <= 5 ? 0.5 * (a / 5) : a <= 10 ? 0.5 + 0.25 * ((a - 5) / 5) : 0.75 + 0.25 * Math.min((a - 10) / 20, 1));
      return sgn * (a <= 1000 ? 0.5 * (a / 1000) : a <= 2000 ? 0.5 + 0.25 * ((a - 1000) / 1000) : 0.75 + 0.25 * Math.min((a - 2000) / 4000, 1));
    };
    g.fillStyle = C.tape;
    roundRect(g, r.x, r.y + 10, r.w - 10, r.h - 20, 8);
    g.fill();
    const marks = metric ? [[5, '5'], [10, '10'], [30, '30']] : [[500, ''], [1000, '1'], [2000, '2'], [6000, '6']];
    g.strokeStyle = 'rgba(255,255,255,0.8)';
    g.lineWidth = 1.2;
    g.font = F(10, 650);
    g.fillStyle = C.dim;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.beginPath();
    g.moveTo(r.x + 2, cy);
    g.lineTo(r.x + 14, cy);
    for (const [m, lbl] of marks) {
      for (const sg of [1, -1]) {
        const y = cy - f(m * sg) * half;
        g.moveTo(r.x + 2, y);
        g.lineTo(r.x + (lbl ? 10 : 7), y);
        if (lbl) g.fillText(lbl, r.x + 13, y);
      }
    }
    g.stroke();
    // needle from a pivot to the right
    const y = cy - f(v) * half;
    g.strokeStyle = C.green;
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(r.x + r.w + 4, cy);
    g.lineTo(r.x + 3, y);
    g.stroke();
    // readout
    const stepR = metric ? 0.5 : 50;
    const shown = Math.round(v / stepR) * stepR;
    if (Math.abs(shown) >= (metric ? 0.5 : 100)) {
      const str = `${shown > 0 ? '+' : '−'}${metric ? Math.abs(shown).toFixed(1) : Math.abs(shown)}`;
      const ty = shown > 0 ? r.y - 11 : r.y + r.h + 11;
      text(g, str, r.x + r.w / 2 - 4, ty, F(11, 700), C.green, 'center');
    } else {
      text(g, metric ? 'M/S' : 'V/S', r.x + r.w / 2 - 4, r.y - 11, F(10, 700, SANS), C.dim, 'center');
    }
  }

  function drawHeading(g, s, track, course) {
    const r = HDG;
    const hdg = wrap360(s.heading ?? 0);
    const ppd = 3.3;
    tapeBg(g, r);
    g.save();
    g.beginPath();
    g.rect(r.x, r.y, r.w, r.h);
    g.clip();
    const cx = r.x + r.w / 2;
    g.strokeStyle = 'rgba(255,255,255,0.8)';
    g.lineWidth = 1.2;
    g.fillStyle = C.text;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const span = r.w / 2 / ppd + 5;
    const d0 = Math.ceil((hdg - span) / 5) * 5;
    for (let d = d0; d <= hdg + span; d += 5) {
      const x = cx + (d - hdg) * ppd;
      const w = wrap360(d);
      const major = w % 10 === 0;
      g.beginPath();
      g.moveTo(x, r.y + r.h);
      g.lineTo(x, r.y + r.h - (major ? 8 : 4));
      g.stroke();
      if (major) {
        const card = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[w];
        g.font = card ? F(13, 800, SANS) : F(11, 650);
        g.fillStyle = card ? C.text : 'rgba(238,243,248,0.85)';
        g.fillText(card ?? String(w / 10).padStart(2, '0'), x, r.y + 9);
      }
    }
    // ILS course bug
    if (course != null) {
      const x = cx + angleDiff(course, hdg) * ppd;
      g.fillStyle = C.magenta;
      g.beginPath();
      g.moveTo(x, r.y + r.h - 1);
      g.lineTo(x - 5, r.y + r.h - 9);
      g.lineTo(x + 5, r.y + r.h - 9);
      g.closePath();
      g.fill();
    }
    // track diamond
    if (track != null) {
      const x = cx + angleDiff(track, hdg) * ppd;
      g.strokeStyle = C.green;
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(x, r.y + r.h - 12);
      g.lineTo(x + 4, r.y + r.h - 7);
      g.lineTo(x, r.y + r.h - 2);
      g.lineTo(x - 4, r.y + r.h - 7);
      g.closePath();
      g.stroke();
    }
    g.restore();
    // current heading box (above the tape, overlapping the ADI bottom)
    const bw = 50;
    const by = r.y - 12;
    g.beginPath();
    g.moveTo(cx - bw / 2, by);
    g.lineTo(cx + bw / 2, by);
    g.lineTo(cx + bw / 2, by + 18);
    g.lineTo(cx + 5, by + 18);
    g.lineTo(cx, by + 24);
    g.lineTo(cx - 5, by + 18);
    g.lineTo(cx - bw / 2, by + 18);
    g.closePath();
    g.fillStyle = '#05080c';
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 1.3;
    g.stroke();
    text(g, `${formatHeading(hdg)}°`, cx + 2, by + 9.5, F(13, 750), C.text, 'center');
  }

  function drawIls(g, s, units, appr) {
    const { end, geom } = appr;
    // header block, top-left of the ADI
    const x = ADI.x + 10;
    const y = ADI.y + 16;
    g.textBaseline = 'middle';
    const kind = end.ils ? 'ILS' : 'APP';
    text(g, `${kind} ${end.ident}`, x, y, F(12.5, 800), C.magenta);
    const dist = distValue(geom.along > 0 ? geom.dist : 0, units);
    text(g, `${distUnit(units) === 'NM' ? 'DME' : 'DIST'} ${dist.toFixed(1)}`, x, y + 15, F(10.5, 650), C.text);
    text(g, `CRS ${formatHeading(end.heading)}`, x, y + 29, F(10.5, 650), C.text);
    if (end.ils?.freq) text(g, String(end.ils.freq), x, y + 43, F(10, 600), C.dim);

    // PAPI (4 lights) inside 5 NM
    if (geom.along > 0 && geom.along < 9300) {
      const ang = Math.atan2(geom.height, geom.along + 300) / DEG;
      const gs = end.gsDeg ?? 3;
      const th = [gs - 0.5, gs - 0.17, gs + 0.17, gs + 0.5];
      const px = ADI.x + ADI.w - 62;
      text(g, 'PAPI', px + 24, y, F(9, 700, SANS), C.dim, 'center');
      for (let i = 0; i < 4; i++) {
        const white = ang > th[3 - i];
        g.beginPath();
        g.arc(px + 6 + i * 12, y + 13, 4.2, 0, Math.PI * 2);
        g.fillStyle = white ? '#fff' : '#ff3b30';
        g.fill();
      }
    }

    // localizer scale (bottom of ADI)
    const ly = ADI.y + ADI.h - 38;
    const dot = 22;
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 1.3;
    for (const d of [-2, -1, 1, 2]) {
      g.beginPath();
      g.arc(CX + d * dot, ly, 3.2, 0, Math.PI * 2);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(CX, ly - 8);
    g.lineTo(CX, ly + 8);
    g.stroke();
    diamond(g, CX - clamp(geom.locDots, -2.4, 2.4) * dot, ly, Math.abs(geom.locDots) >= 2.4, true);

    // glideslope scale (right edge of ADI)
    if (glideslopeValid(geom)) {
      const gx = ADI.x + ADI.w - 14;
      for (const d of [-2, -1, 1, 2]) {
        g.beginPath();
        g.arc(gx, CY + d * dot, 3.2, 0, Math.PI * 2);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(gx - 8, CY);
      g.lineTo(gx + 8, CY);
      g.stroke();
      diamond(g, gx, CY + clamp(geom.gsDots, -2.4, 2.4) * dot, Math.abs(geom.gsDots) >= 2.4, false);
    }
  }

  function diamond(g, x, y, hollow, horizontal) {
    const a = horizontal ? 9 : 6;
    const b = horizontal ? 6 : 9;
    g.beginPath();
    g.moveTo(x, y - b);
    g.lineTo(x + a, y);
    g.lineTo(x, y + b);
    g.lineTo(x - a, y);
    g.closePath();
    g.lineWidth = 1.6;
    g.strokeStyle = C.magenta;
    if (!hollow) {
      g.fillStyle = C.magenta;
      g.fill();
    }
    g.stroke();
  }

  function drawRadioAlt(g, s, units) {
    const agl = s.altitudeAGL ?? 1e9;
    if (s.onGround || agl > 2500 * FT) return;
    const v = Math.max(0, altValue(agl, units));
    const shown = v > (isMetric(units) ? 150 : 500) ? Math.round(v / 10) * 10 : Math.round(v);
    const y = ADI.y + ADI.h - 16;
    const low = agl < 200 * FT;
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(5,8,12,0.6)';
    roundRect(g, CX - 34, y - 10, 68, 20, 6);
    g.fill();
    text(g, 'RA', CX - 26, y + 0.5, F(9.5, 750, SANS), C.dim, 'left');
    text(g, String(shown), CX + 28, y + 0.5, F(14, 750), low ? C.amber : C.green, 'right');
  }

  function drawInfo(g, s, units, windRel, windKt, gsDisp, mach) {
    const x = SPD.x;
    const y = SPD.y + SPD.h + 14;
    g.textBaseline = 'middle';
    text(g, 'GS', x + 2, y, F(10, 700, SANS), C.dim);
    text(g, String(Math.round(gsDisp)), x + SPD.w - 2, y, F(12, 700), C.text, 'right');
    if (mach != null) {
      text(g, 'M', x + 2, y + 16, F(10, 700, SANS), C.dim);
      text(g, mach.toFixed(2).replace(/^0/, ''), x + SPD.w - 2, y + 16, F(12, 700), C.text, 'right');
    } else if (windKt != null && windKt > 0.5) {
      // wind arrow relative to the nose (points where the wind blows TO)
      const ax = x + 9;
      const ay = y + 17;
      g.save();
      g.translate(ax, ay);
      g.rotate(windRel * DEG);
      g.strokeStyle = C.cyan;
      g.fillStyle = C.cyan;
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(0, -7);
      g.lineTo(0, 7);
      g.stroke();
      g.beginPath();
      g.moveTo(0, 8);
      g.lineTo(-3.5, 2);
      g.lineTo(3.5, 2);
      g.closePath();
      g.fill();
      g.restore();
      const w = isMetric(units) ? `${Math.round(windKt * KT * 3.6)}` : `${Math.round(windKt)}`;
      text(g, w, x + SPD.w - 2, y + 17, F(12, 700), C.cyan, 'right');
    }
  }

  function drawPfd(s, cfg, id) {
    const c = pfd;
    const g = c.g;
    const k = c.dpr * c.s;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, PFD_W, PFD_H);
    g.textBaseline = 'middle';
    // glass panel
    g.fillStyle = C.panel;
    roundRect(g, 0, 0, PFD_W, PFD_H, 18);
    g.fill();
    g.strokeStyle = C.panelLine;
    g.lineWidth = 1;
    g.stroke();

    const units = ctx.settings.units;
    const ias = speedValue(s.ias ?? s.airspeed ?? 0, units);
    const alt = altValue(s.altitudeMSL ?? s.position?.y ?? 0, units);
    const agl = s.altitudeAGL;
    const groundAlt = agl != null ? altValue((s.altitudeMSL ?? s.position?.y ?? 0) - agl, units) : null;

    // flight path vector (body-frame velocity)
    let fpv = null;
    const v = s.velocity;
    const spd = v ? Math.hypot(v.x, v.y, v.z) : 0;
    let track = null;
    if (v && Math.hypot(v.x, v.z) > 5) track = headingFromDir(v.x, v.z);
    if (v && spd > 12 && !(s.onGround && spd < 25)) {
      if (s.quaternion && typeof s.quaternion.w === 'number') {
        toBody(s.quaternion, v, bodyV);
        const fwd = -bodyV.z;
        if (fwd > 1) {
          fpv = {
            x: clamp((Math.atan2(bodyV.x, fwd) / DEG) * PPD, -120, 120),
            y: clamp((-Math.atan2(bodyV.y, fwd) / DEG) * PPD, -100, 100),
          };
        }
      } else if (track != null) {
        const fpa = Math.atan2(v.y, Math.hypot(v.x, v.z)) / DEG;
        fpv = { x: clamp(angleDiff(track, s.heading ?? 0) * PPD, -120, 120), y: clamp(-(fpa - (s.pitch ?? 0)) * PPD, -100, 100) };
      }
    }

    drawAttitude(g, s, fpv);
    if (approach) drawIls(g, s, units, approach);
    drawRadioAlt(g, s, units);
    drawSpeedTape(g, s, cfg, units, ias);
    drawAltTape(g, s, units, alt, groundAlt);
    drawVsi(g, s, units);
    drawHeading(g, s, track, approach ? approach.end.heading : null);

    // wind: the flight model's local wind vector (world m/s, where the air moves TO), else settings
    let windKt = null;
    let windTo = 0;
    const wv = s.wind;
    if (wv && typeof wv.x === 'number') {
      const ws = Math.hypot(wv.x, wv.z);
      windKt = ws / KT;
      windTo = ws > 0.05 ? headingFromDir(wv.x, wv.z) : 0;
    } else if (ctx.settings.wind) {
      windKt = ctx.settings.wind.speedKt ?? 0;
      windTo = (ctx.settings.wind.fromDeg ?? 0) + 180;
    }
    const windRel = wrap360(windTo - (s.heading ?? 0));
    const gsDisp = speedValue(s.groundSpeed ?? (v ? Math.hypot(v.x, v.z) : 0), units);
    let mach = null;
    if (cfg?.engine === 'jet' || id === 'b737' || id === 'fa18') {
      let m = s.mach;
      if (typeof m !== 'number' && spd > 0) {
        const a = 340.3 * Math.sqrt(Math.max(0.6, 1 - 2.2558e-5 * (s.altitudeMSL ?? 0)));
        m = spd / a;
      }
      if (m >= 0.4) mach = m;
    }
    drawInfo(g, s, units, windRel, windKt, gsDisp, mach);
  }

  // ------------------------------------------------------------------ systems panel
  function engineInfo(s, cfg, id) {
    const piston = (cfg?.engine ?? (id === 'c172' ? 'piston' : 'jet')) === 'piston';
    const frac = clamp(s.engineRpm ?? 0, 0, 1.15);
    if (piston) {
      const max = cfg?.powerplant?.maxRpm ?? cfg?.maxRpm ?? 2700;
      const rpm = frac * max;
      return { piston, label: 'RPM', value: String(Math.round(rpm / 10) * 10), frac: rpm / 3000, redline: max / 3000, green: [2100 / 3000, max / 3000] };
    }
    const n1 = frac * 100;
    return { piston, label: 'N1', value: n1.toFixed(1), frac: n1 / 110, redline: 104 / 110, green: null };
  }

  function drawGauge(g, cx, cy, r, info, thr, ab, small = false) {
    const a0 = 135 * DEG;
    const a1 = 405 * DEG;
    const at = (f) => a0 + (a1 - a0) * clamp(f, 0, 1);
    g.lineCap = 'butt';
    g.lineWidth = small ? 5 : 7;
    g.strokeStyle = 'rgba(255,255,255,0.10)';
    g.beginPath();
    g.arc(cx, cy, r, a0, a1);
    g.stroke();
    if (info.green) {
      g.strokeStyle = 'rgba(60,227,122,0.45)';
      g.beginPath();
      g.arc(cx, cy, r, at(info.green[0]), at(info.green[1]));
      g.stroke();
    }
    // value arc
    const over = info.frac > info.redline;
    g.strokeStyle = over ? C.red : ab ? C.orange : '#e9eef4';
    g.beginPath();
    g.arc(cx, cy, r, a0, at(info.frac));
    g.stroke();
    // redline
    g.strokeStyle = C.red;
    g.lineWidth = 2.5;
    const rl = at(info.redline);
    g.beginPath();
    g.moveTo(cx + Math.cos(rl) * (r - 6), cy + Math.sin(rl) * (r - 6));
    g.lineTo(cx + Math.cos(rl) * (r + 6), cy + Math.sin(rl) * (r + 6));
    g.stroke();
    // throttle command marker
    const ta = at(clamp(thr, 0, 1) * (info.piston ? info.redline : 100 / 110));
    g.fillStyle = C.cyan;
    g.beginPath();
    const ro = r + (small ? 5 : 7);
    g.moveTo(cx + Math.cos(ta) * (r - 1), cy + Math.sin(ta) * (r - 1));
    g.lineTo(cx + Math.cos(ta - 0.09) * (ro + 4), cy + Math.sin(ta - 0.09) * (ro + 4));
    g.lineTo(cx + Math.cos(ta + 0.09) * (ro + 4), cy + Math.sin(ta + 0.09) * (ro + 4));
    g.closePath();
    g.fill();
    g.textBaseline = 'middle';
    text(g, info.value, cx, cy + (small ? 1 : 2), F(small ? 12 : 17, 750), over ? C.red : C.text, 'center');
    text(g, ab ? 'A/B' : info.label, cx, cy + (small ? 14 : 20), F(small ? 8.5 : 10, 800, SANS), ab ? C.orange : C.dim, 'center');
  }

  function flapsInfo(s, cfg) {
    const det = cfg?.flapDetents;
    const labels = cfg?.flapLabels;
    const d = s.flapsDetent ?? 0;
    let label;
    if (Array.isArray(labels) && labels[d] != null) label = d === 0 && /^0°?$/.test(String(labels[0])) ? 'UP' : String(labels[d]);
    else if (Array.isArray(det) && det.length) {
      const deg = det[clamp(d, 0, det.length - 1)];
      label = deg === 0 ? 'UP' : `${deg}°`;
    } else label = d === 0 ? 'UP' : String(d);
    const n = Array.isArray(det) && det.length > 1 ? det.length - 1 : null;
    return { label, frac: clamp(s.flaps ?? 0, 0, 1), target: n ? clamp(d / n, 0, 1) : null, ticks: n };
  }

  function drawFlaps(g, x, y, w, fi) {
    text(g, 'FLAPS', x, y, F(10, 800, SANS), C.dim);
    text(g, fi.label, x + w, y, F(12, 750), fi.label === 'UP' || fi.label === 'AUTO' ? C.text : C.cyan, 'right');
    const by = y + 12;
    g.fillStyle = 'rgba(255,255,255,0.10)';
    roundRect(g, x, by, w, 6, 3);
    g.fill();
    g.fillStyle = '#e9eef4';
    roundRect(g, x, by, Math.max(6, w * fi.frac), 6, 3);
    g.fill();
    if (fi.ticks) {
      g.fillStyle = 'rgba(255,255,255,0.45)';
      for (let i = 0; i <= fi.ticks; i++) g.fillRect(x + (w * i) / fi.ticks - 0.5, by + 8, 1, 3);
    }
    if (fi.target != null) {
      const tx = x + w * fi.target;
      g.fillStyle = C.cyan;
      g.beginPath();
      g.moveTo(tx, by - 1);
      g.lineTo(tx - 4, by - 6);
      g.lineTo(tx + 4, by - 6);
      g.closePath();
      g.fill();
    }
  }

  function drawTrim(g, x, y, w, s) {
    const trim = s.trim ?? ctx.input?.controls?.trim;
    if (typeof trim !== 'number') return;
    text(g, 'TRIM', x, y, F(9, 800, SANS), C.dim);
    const bx = x + 34;
    const bw = w - 34;
    g.fillStyle = 'rgba(255,255,255,0.10)';
    roundRect(g, bx, y - 2, bw, 4, 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.fillRect(bx + bw / 2 - 0.5, y - 5, 1, 10);
    // nose-up trim to the right
    const tx = bx + bw / 2 + clamp(trim, -1, 1) * (bw / 2 - 3);
    g.fillStyle = s.autoTrim ? C.green : C.cyan;
    g.beginPath();
    g.arc(tx, y, 3.6, 0, Math.PI * 2);
    g.fill();
  }

  function gearInfo(s, cfg, id) {
    if (!hasRetractableGear(cfg, id)) return { fixed: true, color: C.green, label: 'FIXED' };
    const pos = s.gearPosition ?? (s.gearDown ? 1 : 0);
    if (pos >= 0.99 && s.gearDown !== false) return { color: C.green, label: 'DOWN' };
    if (pos <= 0.01 && !s.gearDown) return { color: null, label: 'UP' };
    return { color: C.red, label: 'TRANSIT' };
  }

  function drawGear(g, x, y, gi, compact) {
    // three boxes: nose + two mains
    const bs = compact ? 11 : 13;
    const pts = compact ? [[x + 14, y - 7], [x + 2, y + 7], [x + 26, y + 7]] : [[x + 16, y - 8], [x + 2, y + 9], [x + 30, y + 9]];
    for (const [px, py] of pts) {
      roundRect(g, px - 1, py - bs / 2, bs, bs, 3);
      if (gi.color) {
        g.fillStyle = gi.color;
        g.fill();
      } else {
        g.strokeStyle = 'rgba(255,255,255,0.35)';
        g.lineWidth = 1.2;
        g.stroke();
      }
    }
  }

  function pill(g, x, y, w, label, state) {
    // state: null (off) | 'amber' | 'red' | 'green'
    const col = state === 'red' ? C.red : state === 'amber' ? C.amber : state === 'green' ? C.green : null;
    roundRect(g, x, y - 9, w, 18, 9);
    if (col) {
      g.fillStyle = col;
      g.globalAlpha = 0.22;
      g.fill();
      g.globalAlpha = 1;
      g.strokeStyle = col;
    } else g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = 1.2;
    g.stroke();
    text(g, label, x + w / 2, y + 0.5, F(9.5, 800, SANS), col ?? 'rgba(255,255,255,0.4)', 'center');
  }

  function gColor(gf) {
    return gf > 6 || gf < -2 ? C.red : gf > 3.5 || gf < 0 ? C.amber : C.text;
  }

  function aoaColor(s, cfg) {
    const lim = critAoaDeg(cfg);
    const a = s.aoa ?? 0;
    return a > lim ? C.red : a > lim * 0.85 ? C.amber : C.text;
  }

  function drawSys(s, cfg, id) {
    const c = sys;
    const g = c.g;
    const k = c.dpr * c.s;
    g.setTransform(k, 0, 0, k, 0, 0);
    const W = sysMode === 'vertical' ? SYS_W : STRIP_W;
    const H = sysMode === 'vertical' ? SYS_H : STRIP_H;
    g.clearRect(0, 0, W, H);
    g.fillStyle = C.panel;
    roundRect(g, 0, 0, W, H, sysMode === 'vertical' ? 18 : 14);
    g.fill();
    g.strokeStyle = C.panelLine;
    g.lineWidth = 1;
    g.stroke();
    g.textBaseline = 'middle';

    const eng = engineInfo(s, cfg, id);
    const ab = afterburnerOn(s, cfg, id);
    const thr = s.throttle ?? ctx.input?.controls?.throttle ?? 0;
    const fi = flapsInfo(s, cfg);
    const gi = gearInfo(s, cfg, id);
    const gf = s.gForce ?? 1;
    const brk = (s.brake ?? 0) > 0.05;

    if (sysMode === 'vertical') {
      const short = { c172: 'C172', b737: 'B737', fa18: 'F/A-18' }[id] ?? String(id ?? '').toUpperCase();
      text(g, short, 14, 17, F(10.5, 800, SANS), C.dim);
      text(g, `THR ${Math.round(thr * 100)}%`, W - 14, 17, F(10.5, 700), C.cyan, 'right');
      drawGauge(g, 75, 78, 42, eng, thr, ab);
      drawTrim(g, 14, 128, W - 28, s);
      drawFlaps(g, 14, 152, W - 28, fi);
      text(g, 'GEAR', 14, 190, F(10, 800, SANS), C.dim);
      text(g, gi.label, W - 14, 190, F(10.5, 750), gi.color ?? C.text, 'right');
      drawGear(g, 57, 214, gi, false);
      pill(g, 14, 246, 36, 'BRK', brk ? 'amber' : null);
      pill(g, 55, 246, 42, 'PARK', s.parkingBrake ? 'red' : null);
      pill(g, 102, 246, 34, 'LT', s.lightsOn ? 'green' : null);
      text(g, 'G', 14, 276, F(10, 800, SANS), C.dim);
      text(g, gf.toFixed(1), 62, 276, F(13, 750), gColor(gf), 'right');
      text(g, 'AOA', 76, 276, F(10, 800, SANS), C.dim);
      text(g, `${(s.aoa ?? 0).toFixed(0)}°`, W - 14, 276, F(13, 750), aoaColor(s, cfg), 'right');
    } else {
      // compact strip: [gauge][thr][flaps][gear][pills][g/aoa]
      drawGauge(g, 34, 32, 20, eng, thr, ab, true);
      text(g, 'THR', 66, 20, F(9, 800, SANS), C.dim);
      text(g, `${Math.round(thr * 100)}%`, 66, 38, F(12.5, 750), C.cyan);
      drawFlaps(g, 118, 20, 110, fi);
      text(g, 'GEAR', 250, 20, F(9, 800, SANS), C.dim);
      drawGear(g, 250, 40, gi, true);
      text(g, gi.fixed ? 'FIXED' : gi.label, 284, 20, F(9, 750), gi.color ?? C.text);
      pill(g, 330, 20, 36, 'BRK', brk ? 'amber' : null);
      pill(g, 330, 42, 36, 'PARK', s.parkingBrake ? 'red' : null);
      text(g, 'G', 386, 20, F(9, 800, SANS), C.dim);
      text(g, gf.toFixed(1), 386, 40, F(14, 750), gColor(gf));
      text(g, 'AOA', 430, 20, F(9, 800, SANS), C.dim);
      text(g, `${(s.aoa ?? 0).toFixed(0)}°`, 430, 40, F(14, 750), aoaColor(s, cfg));
      const short = { c172: 'C172', b737: 'B737', fa18: 'F/A-18' }[id] ?? String(id ?? '').toUpperCase();
      text(g, short, W - 14, 20, F(9.5, 800, SANS), C.dim, 'right');
      if (s.lightsOn) text(g, 'LT', W - 14, 40, F(10, 800, SANS), C.green, 'right');
    }
  }

  // ------------------------------------------------------------------ warnings DOM
  function renderWarnings(list) {
    const key = list.map((w) => w.id).join('|');
    if (key === warnKey) return;
    warnKey = key;
    warnEl.replaceChildren(...list.slice(0, 3).map((w) => h(`div.sfui-warn.${w.level}`, w.id)));
  }

  // ------------------------------------------------------------------ update
  const api = {
    layout,
    get warnings() {
      return monitor.current;
    },
    get approach() {
      return approach;
    },
    setVisible(v) {
      visible = v;
      pfd.cv.classList.toggle('sfui-hidden', !v);
      sys.cv.classList.toggle('sfui-hidden', !v);
      warnEl.classList.toggle('sfui-hidden', !v);
    },
    update(dt) {
      const a = ctx.aircraft;
      const s = a?.state;
      const w = monitor.update(dt);
      if (!visible || !s) {
        renderWarnings([]);
        return;
      }
      renderWarnings(w.list);
      const cfg = a.config ?? s.config ?? {};
      const id = a.id ?? cfg.id;
      const units = ctx.settings.units;

      // speed trend (display units per 10 s), low-pass filtered
      const ias = speedValue(s.ias ?? s.airspeed ?? 0, units);
      if (lastAirspeed !== null && dt > 0) {
        const accel = (ias - lastAirspeed) / dt;
        speedTrend += (accel * 10 - speedTrend) * Math.min(1, dt * 2.5);
      }
      if (dt > 0) lastAirspeed = ias;

      // approach selection at 5 Hz
      approachAcc += dt;
      if (approachAcc > 0.2 || dt === 0) {
        approachAcc = 0;
        approach = null;
        const ends = getRunways();
        const p = s.position;
        const airborneOrRolling = !s.onGround || (s.ias ?? s.airspeed ?? 0) > 20;
        if (ends?.length && p && airborneOrRolling) {
          const v = s.velocity;
          const track = v && Math.hypot(v.x, v.z) > 5 ? headingFromDir(v.x, v.z) : s.heading ?? 0;
          const sel = selectApproach(ends, { x: p.x, y: p.y, z: p.z }, track);
          if (sel && (!s.onGround || sel.geom.along < 0)) approach = sel;
        }
      }
      if (approach && s.position) {
        const p = s.position;
        approach = { end: approach.end, geom: approachGeometry(approach.end, p.x, p.y, p.z) };
      }

      drawPfd(s, cfg, id);
      drawSys(s, cfg, id);
    },
  };
  return api;
}

// exported for tests / sandbox
export const _internals = { PFD_W, PFD_H, MPS_TO_FPM };
