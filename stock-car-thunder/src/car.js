import * as THREE from 'three';
import { TAU, clamp, lerp, makeCanvas, canvasTex, mulberry32 } from './util.js';

// Cup-car proportions (meters)
export const CAR_LEN = 5.30, CAR_W = 1.95, WHEELBASE = 2.79;
export const AXLE_F = 1.40, AXLE_R = -1.39, TIRE_R = 0.335;

export const ROSTER = [
  { num: 24, sponsor: 'VOLT ENERGY', team: 'Apex Motorsports', driver: 'Riley Vance', make: 'FALCON GT', style: 'rainbow', primary: '#1a4fd6', secondary: '#ffd214', accent: '#ffffff', stats: { top: 0.92, acc: 0.78, han: 0.85, dra: 0.80 } },
  { num: 3, sponsor: 'NIGHTHAWK TOOLS', team: 'Midnight Racing', driver: 'Dana Cole', make: 'STALLION V8', style: 'intimidator', primary: '#0c0c0f', secondary: '#b9bcc4', accent: '#ffffff', numStroke: '#e8342a', stats: { top: 0.97, acc: 0.72, han: 0.80, dra: 0.88 } },
  { num: 48, sponsor: 'POWERPRO', team: 'Summit Racing', driver: 'Marcus Webb', make: 'FALCON GT', style: 'swoosh', primary: '#0f3e9a', secondary: '#f2f4f8', accent: '#ffffff', numStroke: '#8fd0ff', stats: { top: 0.88, acc: 0.85, han: 0.92, dra: 0.72 } },
  { num: 11, sponsor: 'SWIFTSHIP', team: 'Meridian Racing', driver: 'Kai Tanaka', make: 'COMET SS', style: 'split', primary: '#3f1a86', secondary: '#f26f0d', accent: '#ffffff', stats: { top: 0.90, acc: 0.88, han: 0.82, dra: 0.78 } },
  { num: 43, sponsor: 'SUNTRACK OIL', team: 'Boone Bros. Racing', driver: 'Wyatt Boone', make: 'STALLION V8', style: 'petty', primary: '#1e60c4', secondary: '#ff3d1f', accent: '#ffffff', numStroke: '#ff3d1f', stats: { top: 0.94, acc: 0.75, han: 0.88, dra: 0.75 } },
  { num: 18, sponsor: 'SUGAR RUSH', team: 'Vantage Motorsports', driver: 'Elena Cruz', make: 'COMET SS', style: 'candy', primary: '#ffd21c', secondary: '#ffffff', accent: '#ffffff', numStroke: '#e8342a', stats: { top: 0.86, acc: 0.92, han: 0.86, dra: 0.70 } },
  { num: 9, sponsor: 'AUTOCORE', team: 'Horizon Racing', driver: 'Jesse Hart', make: 'FALCON GT', style: 'napa', primary: '#0a2a8a', secondary: '#ffd214', accent: '#ffffff', numStroke: '#ffd214', stats: { top: 0.89, acc: 0.82, han: 0.90, dra: 0.74 } },
  { num: 22, sponsor: 'APEX FUEL', team: 'Redline Racing', driver: 'Nova Reyes', make: 'STALLION V8', style: 'shell', primary: '#ffcc00', secondary: '#d8141c', accent: '#ffffff', numStroke: '#d8141c', stats: { top: 0.95, acc: 0.80, han: 0.78, dra: 0.85 } },
  { num: 88, sponsor: 'MEADOW FRESH', team: 'Prairie Motorsports', driver: 'Colt Maddox', make: 'COMET SS', style: 'amp', primary: '#1f9f3a', secondary: '#ffffff', accent: '#ffffff', numStroke: '#0a0a0a', stats: { top: 0.85, acc: 0.86, han: 0.94, dra: 0.68 } },
  { num: 20, sponsor: 'BUILDMART', team: 'Blue Ridge Racing', driver: 'Sam Whitaker', make: 'FALCON GT', style: 'depot', primary: '#f96302', secondary: '#ffffff', accent: '#1a1a1a', numStroke: '#ffffff', stats: { top: 0.91, acc: 0.84, han: 0.83, dra: 0.82 } },
];

// Longitudinal stations: x, floor, beltline, top, body half-width, top half-width
const STATIONS = [
  { x: -2.65, yB: 0.26, yM: 0.74, yT: 0.92, wB: 0.84, wT: 0.60 },
  { x: -2.38, yB: 0.15, yM: 0.80, yT: 0.975, wB: 0.93, wT: 0.72 },
  { x: -1.90, yB: 0.11, yM: 0.83, yT: 1.00, wB: 0.965, wT: 0.76 },
  { x: -1.30, yB: 0.095, yM: 0.845, yT: 1.19, wB: 0.975, wT: 0.68 },
  { x: -0.80, yB: 0.09, yM: 0.85, yT: 1.325, wB: 0.975, wT: 0.625 },
  { x: -0.15, yB: 0.09, yM: 0.855, yT: 1.34, wB: 0.975, wT: 0.635 },
  { x: 0.45, yB: 0.09, yM: 0.86, yT: 1.29, wB: 0.97, wT: 0.62 },
  { x: 1.05, yB: 0.095, yM: 0.855, yT: 1.06, wB: 0.965, wT: 0.80 },
  { x: 1.45, yB: 0.10, yM: 0.81, yT: 0.95, wB: 0.95, wT: 0.81 },
  { x: 1.95, yB: 0.12, yM: 0.72, yT: 0.875, wB: 0.91, wT: 0.80 },
  { x: 2.38, yB: 0.125, yM: 0.62, yT: 0.80, wB: 0.85, wT: 0.71 },
  { x: 2.65, yB: 0.13, yM: 0.46, yT: 0.66, wB: 0.64, wT: 0.52 },
];

// Catmull-Rom through the design stations → smooth longitudinal surface.
function crVal(a, b, c, d, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
}

// Real wheel openings and fender flares are sculpted into the stations, and
// each manufacturer gets its own silhouette tweaks.
const ARCH_R = 0.30, FLARE = 0.03;
function makeTweak(make, st) {
  const s = { ...st };
  if (make === 'FALCON GT') { if (s.x > 1.0) s.yT += 0.015; if (s.x > 2.5) s.yT -= 0.02; }
  else if (make === 'STALLION V8') { if (s.x > 1.9) { s.wB += 0.015; s.yT -= 0.025; } if (s.x < -1.9) s.yT += 0.02; }
  else if (make === 'COMET SS') { if (s.x > -1.3 && s.x < 0.5) { s.yT += 0.02; s.wT += 0.02; } if (s.x > 2.3) { s.yT += 0.02; s.wB += 0.01; } }
  return s;
}

function smoothStations(make, per = 6) {
  const fields = ['x', 'yB', 'yM', 'yT', 'wB', 'wT'];
  // beltline raised through the cabin: short Cup-car side glass, fender lip above the arch
  const base = STATIONS.map(st => makeTweak(make, { ...st, yM: st.yM + (st.x > -1.95 && st.x < 1.5 ? 0.045 : 0) }));
  const n = base.length;
  const get = i => base[clamp(i, 0, n - 1)];
  const dense = [];
  for (let i = 0; i < n - 1; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const steps = i === n - 2 ? per + 1 : per;
    for (let k = 0; k < steps; k++) {
      const u = k / per;
      const st = {};
      for (const f of fields) st[f] = crVal(p0[f], p1[f], p2[f], p3[f], u);
      dense.push(st);
    }
  }
  // extra stations at the arches so the openings come out round
  const xs = dense.map(st => st.x);
  for (const ax of [AXLE_F, AXLE_R])
    for (const k of [-1, -0.92, -0.8, -0.65, -0.47, -0.25, 0, 0.25, 0.47, 0.65, 0.8, 0.92, 1]) xs.push(ax + k * ARCH_R);
  xs.sort((a, b) => a - b);
  const out = [];
  let j = 0;
  for (const x of xs) {
    if (out.length && x - out[out.length - 1].x < 0.02) continue;
    while (j < dense.length - 2 && dense[j + 1].x <= x) j++;
    const a = dense[j], b = dense[Math.min(j + 1, dense.length - 1)];
    const t = b.x === a.x ? 0 : clamp((x - a.x) / (b.x - a.x), 0, 1);
    const st = {};
    for (const f of fields) st[f] = lerp(a[f], b[f], t);
    st.x = x;
    for (const ax of [AXLE_F, AXLE_R]) {
      const dx = Math.abs(x - ax);
      if (dx < ARCH_R) {
        st.yB = Math.max(st.yB, TIRE_R + Math.sqrt(ARCH_R * ARCH_R - dx * dx) - 0.03);
        st.wB += FLARE * Math.cos(dx / ARCH_R * Math.PI / 2);
      }
    }
    out.push(st);
  }
  return out;
}

// Half-ring with fixed texture landmarks: each profile segment always maps to
// the same v-band regardless of point counts, so livery zones stay calibrated.
const V_MARKS = [0, 0.0909, 0.1818, 0.2955, 0.3636, 0.4545, 0.5];

function halfRing(st) {
  const pts = [], vs = [];
  const rB = 0.07, rSh = 0.10, rT = 0.09;
  const bulge = st.yT > 1.1 ? 0.012 : 0.006;
  const seg = (count, mark, fn) => {
    for (let i = 0; i < count; i++) {
      const t = (i + 1) / count;
      pts.push(fn(t));
      vs.push(lerp(V_MARKS[mark], V_MARKS[mark + 1], t));
    }
  };
  pts.push([0, st.yB]); vs.push(0);
  seg(6, 0, t => { // bottom corner
    const a = t * Math.PI / 2;
    return [st.wB - rB + Math.sin(a) * rB, st.yB + rB - Math.cos(a) * rB];
  });
  seg(6, 1, t => { // door side, slight barrel bulge
    const tt = t * 5 / 6;
    return [st.wB + Math.sin(tt * Math.PI) * bulge, lerp(st.yB + rB, st.yM - rSh, tt)];
  });
  seg(8, 2, t => { // shoulder roll-in
    const a = t * Math.PI / 2;
    return [st.wB - rSh + Math.cos(a) * rSh, st.yM - rSh + Math.sin(a) * rSh];
  });
  const shx = st.wB - rSh, shy = st.yM;
  const rex = st.wT + rT * 0.5, rey = st.yT - rT;
  seg(5, 3, t => { // greenhouse / hood slope
    const tt = t * 3 / 4;
    return [lerp(shx, rex, tt), lerp(shy, rey, tt)];
  });
  seg(6, 4, t => [lerp(rex, st.wT * 0.62, t), lerp(rey, st.yT, Math.sin(t * Math.PI / 2))]);
  seg(3, 5, t => [lerp(st.wT * 0.62, 0, t), st.yT]);
  return { pts, vs }; // 35 points per half
}

function buildBodyGeometry(make) {
  const stations = smoothStations(make);
  const rings = stations.map(st => {
    const { pts, vs } = halfRing(st);
    const ring = [], rv = [];
    for (let i = 0; i < pts.length; i++) { ring.push(pts[i]); rv.push(vs[i]); }
    for (let i = pts.length - 2; i >= 1; i--) { ring.push([-pts[i][0], pts[i][1]]); rv.push(1 - vs[i]); }
    return { ring, rv };
  });
  const R = rings[0].ring.length, S = stations.length;
  const pos = [], uv = [], idx = [];
  for (let s = 0; s < S; s++) {
    const st = stations[s];
    for (let r = 0; r <= R; r++) {
      const p = rings[s].ring[r % R];
      pos.push(st.x, p[1], p[0]);
      uv.push((st.x + 2.65) / 5.3, r === R ? 1 : rings[s].rv[r]);
    }
  }
  const C = R + 1;
  for (let s = 0; s < S - 1; s++)
    for (let r = 0; r < R; r++) {
      const a = s * C + r, b = a + 1, e = a + C, f = e + 1;
      idx.push(a, b, e, b, f, e);
    }
  // end caps (fans)
  const capCenter = st => { pos.push(st.x, (st.yB + st.yT) / 2, 0); uv.push(st.x > 0 ? 0.999 : 0.001, 0.5); return pos.length / 3 - 1; };
  const c0 = capCenter(stations[0]);
  for (let r = 0; r < R; r++) idx.push(c0, (r + 1) % R, r);
  const cN = capCenter(stations[S - 1]);
  const base = (S - 1) * C;
  for (let r = 0; r < R; r++) idx.push(cN, base + r, base + (r + 1) % R);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const _bodyGeos = {};

// ---------------------------------------------------------------------------
// Livery painting. Texture X = tail→nose, Y = around the ring (0 = underbody
// seam right, ~0.09-0.28 right door, 0.5 = roof center, mirrored above).
const X = x => (x + 2.65) / 5.3 * 1024;
const Yr = v => v * 1024;

function paintLivery(def) {
  const { cv, ctx } = makeCanvas(1024, 1024);
  const P = def.primary, S = def.secondary, A = def.accent;
  ctx.fillStyle = P; ctx.fillRect(0, 0, 1024, 1024);

  const sideBands = [[Yr(0.055), Yr(0.30)], [Yr(0.70), Yr(0.945)]];

  // paint scheme per style: side bands (clipped) + roof/hood zone
  const rngDots = mulberry32(def.num * 7 + 3);
  const SIDE = {
    rainbow() {
      const cols = ['#e8342a', '#f26f0d', '#ffd214', '#2fa84f', '#46b5ff'];
      cols.forEach((c, i) => {
        ctx.fillStyle = c;
        const x = X(-0.55) - i * 60;
        ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x + 46, y0); ctx.lineTo(x - 104, y1); ctx.lineTo(x - 150, y1); ctx.closePath(); ctx.fill();
      });
    },
    intimidator() {
      ctx.fillStyle = S; ctx.fillRect(0, y0 + h * 0.64, 1024, h * 0.36);
      ctx.fillStyle = '#e8342a'; ctx.fillRect(0, y0 + h * 0.615, 1024, h * 0.025);
    },
    swoosh() {
      ctx.fillStyle = S;
      ctx.beginPath(); ctx.moveTo(0, y0 + h * 0.64);
      ctx.bezierCurveTo(X(-1.2), y0 + h * 0.15, X(0.4), y1 + h * 0.15, 1024, y0 + h * 0.56);
      ctx.lineTo(1024, y1); ctx.lineTo(0, y1); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#8fd0ff'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(0, y0 + h * 0.62);
      ctx.bezierCurveTo(X(-1.2), y0 + h * 0.13, X(0.4), y1 + h * 0.13, 1024, y0 + h * 0.54); ctx.stroke();
    },
    split() {
      ctx.fillStyle = S;
      ctx.beginPath(); ctx.moveTo(X(-0.55), y0); ctx.lineTo(0, y0); ctx.lineTo(0, y1); ctx.lineTo(X(-0.95), y1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = A;
      ctx.beginPath(); ctx.moveTo(X(-0.55), y0); ctx.lineTo(X(-0.47), y0); ctx.lineTo(X(-0.87), y1); ctx.lineTo(X(-0.95), y1); ctx.closePath(); ctx.fill();
    },
    petty() {
      ctx.fillStyle = S;
      ctx.beginPath(); ctx.moveTo(X(0.85), y0); ctx.lineTo(1024, y0); ctx.lineTo(1024, y1); ctx.lineTo(X(0.55), y1); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = A; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(X(0.85), y0); ctx.lineTo(X(0.55), y1); ctx.stroke();
    },
    candy() {
      const cols = ['#e8342a', '#2fa84f', '#1e60c4', '#f26f0d', '#6b3a1e', '#ffffff'];
      for (let i = 0; i < 30; i++) {
        ctx.fillStyle = cols[i % cols.length];
        ctx.beginPath(); ctx.arc(X(-2.45 + rngDots() * 1.7), y0 + h * (0.12 + rngDots() * 0.8), 8 + rngDots() * 11, 0, TAU); ctx.fill();
      }
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = cols[i % cols.length];
        ctx.beginPath(); ctx.arc(X(1.25 + rngDots() * 1.25), y0 + h * (0.2 + rngDots() * 0.7), 7 + rngDots() * 9, 0, TAU); ctx.fill();
      }
    },
    napa() {
      ctx.fillStyle = S; ctx.fillRect(0, y0 + h * 0.74, 1024, h * 0.26);
      ctx.beginPath(); ctx.moveTo(X(1.55), y0); ctx.lineTo(1024, y0); ctx.lineTo(1024, y1); ctx.lineTo(X(1.25), y1); ctx.closePath(); ctx.fill();
    },
    shell() {
      ctx.fillStyle = S;
      ctx.beginPath(); ctx.moveTo(0, y0 + h * 0.58); ctx.lineTo(X(1.9), y0 + h * 0.70); ctx.lineTo(1024, y0 + h * 0.62);
      ctx.lineTo(1024, y1); ctx.lineTo(0, y1); ctx.closePath(); ctx.fill();
    },
    amp() {
      ctx.fillStyle = S;
      ctx.beginPath(); ctx.moveTo(0, y0 + h * 0.5); ctx.lineTo(1024, y0 + h * 0.66); ctx.lineTo(1024, y1); ctx.lineTo(0, y1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#0a0a0a';
      ctx.beginPath(); ctx.moveTo(0, y0 + h * 0.5); ctx.lineTo(1024, y0 + h * 0.66); ctx.lineTo(1024, y0 + h * 0.69); ctx.lineTo(0, y0 + h * 0.53); ctx.closePath(); ctx.fill();
    },
    depot() {
      ctx.fillStyle = S;
      ctx.beginPath(); ctx.moveTo(X(-0.95), y0 + h * 0.06); ctx.lineTo(X(0.6), y0 + h * 0.06); ctx.lineTo(X(0.4), y0 + h * 0.94); ctx.lineTo(X(-1.15), y0 + h * 0.94); ctx.closePath(); ctx.fill();
    },
  };
  let y0 = 0, y1 = 0, h = 0;
  for (const band of sideBands) {
    [y0, y1] = band; h = y1 - y0;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, y0, 1024, h); ctx.clip();
    (SIDE[def.style] || SIDE.napa)();
    ctx.restore();
  }
  // roof / hood zone
  ctx.save();
  ctx.beginPath(); ctx.rect(0, Yr(0.30), 1024, Yr(0.70) - Yr(0.30)); ctx.clip();
  const TOP = {
    rainbow() { y0 = Yr(0.30); y1 = Yr(0.70); h = y1 - y0; SIDE.rainbow(); },
    petty() { ctx.fillStyle = S; ctx.fillRect(X(0.85), Yr(0.30), 1024, Yr(0.70) - Yr(0.30)); ctx.fillRect(X(-1.25), Yr(0.36), X(0.45) - X(-1.25), Yr(0.64) - Yr(0.36)); },
    napa() { ctx.fillStyle = S; ctx.fillRect(X(1.25), Yr(0.30), 1024, Yr(0.70) - Yr(0.30)); },
    split() { ctx.fillStyle = S; ctx.fillRect(0, Yr(0.30), X(-0.75), Yr(0.70) - Yr(0.30)); },
    intimidator() { ctx.fillStyle = '#e8342a'; ctx.fillRect(0, Yr(0.30), 1024, 5); ctx.fillRect(0, Yr(0.70) - 5, 1024, 5); },
    shell() { ctx.fillStyle = S; ctx.fillRect(0, Yr(0.46), 1024, Yr(0.54) - Yr(0.46)); },
    swoosh() { ctx.fillStyle = S; ctx.fillRect(X(1.2), Yr(0.44), 1024, Yr(0.56) - Yr(0.44)); },
    candy() { y0 = Yr(0.30); y1 = Yr(0.70); h = y1 - y0; SIDE.candy(); },
    depot() { ctx.fillStyle = S; ctx.fillRect(X(1.25), Yr(0.40), X(2.3) - X(1.25), Yr(0.60) - Yr(0.40)); },
    amp() {},
  };
  (TOP[def.style] || TOP.amp)();
  ctx.restore();

  // rocker panels dark
  ctx.fillStyle = 'rgba(16,16,18,0.96)';
  ctx.fillRect(0, 0, 1024, Yr(0.052)); ctx.fillRect(0, Yr(0.948), 1024, 1024 - Yr(0.948));

  // shoulder pinstripes
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = A;
  ctx.fillRect(X(-2.2), Yr(0.287), X(2.35) - X(-2.2), 3);
  ctx.fillRect(X(-2.2), Yr(0.713), X(2.35) - X(-2.2), 3);
  ctx.globalAlpha = 1;

  // wheel-well shading on the fender lips (the openings are real geometry)
  for (const ax of [AXLE_F, AXLE_R]) {
    for (const yc of [Yr(0.046), Yr(0.954)]) {
      const g = ctx.createRadialGradient(X(ax), yc, 46, X(ax), yc, 122);
      g.addColorStop(0, 'rgba(0,0,0,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(X(ax) - 124, yc - 124, 248, 248);
    }
  }

  // glass ------------------------------------------------------------------
  const glassZone = (x0, x1, v0, v1) => {
    const gx = X(x0), gy = Yr(v0), gw = X(x1) - X(x0), gh = Yr(v1) - Yr(v0);
    // deep blue-gray base with a sky-reflection gradient
    const base = ctx.createLinearGradient(gx, 0, gx + gw, 0);
    base.addColorStop(0, '#141d28'); base.addColorStop(0.5, '#1c2836'); base.addColorStop(1, '#121a24');
    ctx.fillStyle = base; ctx.fillRect(gx, gy, gw, gh);
    // diagonal reflection streak
    ctx.save();
    ctx.beginPath(); ctx.rect(gx, gy, gw, gh); ctx.clip();
    ctx.fillStyle = 'rgba(165,190,215,0.20)';
    ctx.beginPath();
    ctx.moveTo(gx + gw * 0.15, gy); ctx.lineTo(gx + gw * 0.42, gy);
    ctx.lineTo(gx + gw * 0.20, gy + gh); ctx.lineTo(gx - gw * 0.07, gy + gh);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(165,190,215,0.10)';
    ctx.fillRect(gx + gw * 0.55, gy, gw * 0.09, gh);
    ctx.restore();
    ctx.strokeStyle = '#c6ccd6'; ctx.lineWidth = 5;
    ctx.strokeRect(gx, gy, gw, gh);
  };
  // windshield (cowl→A-pillar across the whole top)
  glassZone(0.45, 1.08, 0.30, 0.70);
  // dash shadow at the cowl + subtle roll-cage bars behind the windshield
  ctx.fillStyle = 'rgba(6,8,11,0.55)';
  ctx.fillRect(X(0.96), Yr(0.31), X(1.08) - X(0.96), Yr(0.69) - Yr(0.31));
  ctx.fillStyle = 'rgba(8,10,14,0.4)';
  ctx.fillRect(X(0.45), Yr(0.492), X(0.94) - X(0.45), Yr(0.508) - Yr(0.492));
  ctx.fillRect(X(0.52), Yr(0.325), X(0.55) - X(0.52), Yr(0.675) - Yr(0.325));
  // rear glass
  glassZone(-1.85, -1.28, 0.33, 0.67);
  // side windows
  glassZone(-1.10, 0.50, 0.295, 0.385);
  glassZone(-1.10, 0.50, 0.615, 0.705);
  // pillar paint between windshield and side glass stays body color: repaint A/C pillars
  ctx.fillStyle = P;
  ctx.fillRect(X(0.30), Yr(0.385), X(0.60) - X(0.30), Yr(0.615) - Yr(0.385));
  ctx.fillRect(X(-1.42), Yr(0.385), X(-1.08) - X(-1.42), Yr(0.615) - Yr(0.385));
  // window net (left side = driver)
  ctx.strokeStyle = 'rgba(58,60,66,0.9)'; ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const x = X(-1.05) + i * 22;
    ctx.beginPath(); ctx.moveTo(x, Yr(0.618)); ctx.lineTo(x + 18, Yr(0.700)); ctx.stroke();
  }
  // windshield banner
  ctx.fillStyle = '#0e1116';
  ctx.fillRect(X(0.86), Yr(0.40), X(1.08) - X(0.86), Yr(0.60) - Yr(0.40));
  ctx.save();
  ctx.translate(X(0.97), Yr(0.5)); ctx.rotate(Math.PI / 2); ctx.scale(1, -1);
  ctx.fillStyle = '#ffd214'; ctx.font = '900 italic 30px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('THUNDER SERIES', 0, 0);
  ctx.restore();
  // panel cut lines
  ctx.strokeStyle = 'rgba(10,10,14,0.32)'; ctx.lineWidth = 3;
  for (const px of [1.98, -2.12]) {
    ctx.beginPath(); ctx.moveTo(X(px), Yr(0.05)); ctx.lineTo(X(px), Yr(0.95)); ctx.stroke();
  }

  // interior seen through the glass: seat, dash, driver's helmet
  const helm = def.secondary === '#ffffff' || def.secondary === '#f2f4f8' ? def.primary : def.secondary;
  ctx.fillStyle = 'rgba(12,14,18,0.55)';
  ctx.fillRect(X(-1.05), Yr(0.618), X(0.50) - X(-1.05), Yr(0.702) - Yr(0.618));
  ctx.fillStyle = 'rgba(22,24,30,0.75)';
  ctx.fillRect(X(-0.62), Yr(0.622), X(-0.30) - X(-0.62), Yr(0.698) - Yr(0.622));
  ctx.fillStyle = helm; ctx.beginPath(); ctx.arc(X(-0.05), Yr(0.66), 26, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(8,8,12,0.92)'; ctx.fillRect(X(-0.05) + 6, Yr(0.66) - 10, 14, 20);
  ctx.fillStyle = helm; ctx.beginPath(); ctx.arc(X(0.62), Yr(0.585), 24, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(8,8,12,0.92)'; ctx.fillRect(X(0.62) + 8, Yr(0.585) - 9, 12, 18);
  ctx.fillStyle = 'rgba(30,32,38,0.7)'; ctx.fillRect(X(0.45), Yr(0.31), X(0.49) - X(0.45), Yr(0.69) - Yr(0.31));

  // numbers. Top-surface text needs a reflection (not just rotation) to read
  // correctly from outside the car — `flip` mirrors across the baseline.
  const numStroke = def.numStroke || (A === '#ffffff' ? '#0e0e12' : '#ffffff');
  const drawNum = (x, y, size, ang, flip = false) => {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(ang);
    if (flip) ctx.scale(1, -1);
    ctx.font = `900 italic ${size}px "Arial Black", Arial`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.20; ctx.strokeStyle = 'rgba(10,10,14,0.8)'; ctx.strokeText(def.num, 3, 4);
    ctx.lineWidth = size * 0.15; ctx.strokeStyle = numStroke; ctx.strokeText(def.num, 0, 0);
    ctx.fillStyle = A;
    ctx.fillText(def.num, 0, 0);
    ctx.restore();
  };
  drawNum(X(-0.18), Yr(0.178), 150, Math.PI / 2);           // right door
  drawNum(X(-0.18), Yr(0.822), 150, -Math.PI / 2);          // left door
  drawNum(X(-0.62), Yr(0.5), 150, 0, true);                 // roof (reads from the right)
  // small nose / tail numbers
  drawNum(X(2.30), Yr(0.28), 44, Math.PI / 2, true);
  drawNum(X(-2.52), Yr(0.5), 56, -Math.PI / 2, true);

  // sponsor text -----------------------------------------------------------
  const spTxt = (x, y, size, ang, txt, col, flip = false) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    if (flip) ctx.scale(1, -1);
    ctx.font = `900 italic ${size}px Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = size * 0.14; ctx.strokeStyle = 'rgba(10,10,14,0.85)';
    ctx.strokeText(txt, 0, 0);
    ctx.fillStyle = col; ctx.fillText(txt, 0, 0);
    ctx.restore();
  };
  // hood sponsor (readable from the front)
  spTxt(X(1.58), Yr(0.5), 56, Math.PI / 2, def.sponsor, A, true);
  // rear quarter sponsors
  spTxt(X(-1.78), Yr(0.155), 34, Math.PI / 2, def.sponsor, '#ffffff');
  spTxt(X(-1.78), Yr(0.845), 34, -Math.PI / 2, def.sponsor, '#ffffff');
  // deck lid (readable from behind)
  spTxt(X(-2.20), Yr(0.5), 44, -Math.PI / 2, def.sponsor, A, true);
  // make badge on nose
  spTxt(X(2.47), Yr(0.5), 30, Math.PI / 2, def.make, '#e8ecf2', true);
  // door name rail above rocker
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '700 22px Arial';
  ctx.save(); ctx.translate(X(0.62), Yr(0.083)); ctx.rotate(Math.PI / 2); ctx.textAlign = 'center'; ctx.fillText(def.driver.toUpperCase(), 0, 0); ctx.restore();
  ctx.save(); ctx.translate(X(0.62), Yr(0.917)); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.fillText(def.driver.toUpperCase(), 0, 0); ctx.restore();
  // contingency decal rows behind front wheels
  const conCols = ['#ffd214', '#e8342a', '#1279c2', '#2f9e41', '#f2f4f8', '#f26f0d'];
  for (const [vy, flip] of [[0.085, 1], [0.915, -1]]) {
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = conCols[i];
      const yy = Yr(vy) + (flip > 0 ? Math.floor(i / 3) * 26 : -22 - Math.floor(i / 3) * 26);
      ctx.fillRect(X(0.80) + (i % 3) * 27, yy, 20, 20);
    }
  }
  return cv;
}

function paintRoughness(def) {
  const { cv, ctx } = makeCanvas(512, 512);
  const Y2 = v => v * 512, X2 = x => (x + 2.65) / 5.3 * 512;
  ctx.fillStyle = 'rgb(88,88,88)'; ctx.fillRect(0, 0, 512, 512); // glossy paint
  for (let i = 0; i < 2600; i++) { // orange-peel speckle
    const v = 92 + Math.random() * 26;
    ctx.fillStyle = `rgba(${v},${v},${v},0.5)`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  ctx.fillStyle = 'rgb(28,28,28)'; // glass = near-mirror
  ctx.fillRect(X2(0.45), Y2(0.30), X2(1.08) - X2(0.45), Y2(0.70) - Y2(0.30));
  ctx.fillRect(X2(-1.85), Y2(0.33), X2(-1.28) - X2(-1.85), Y2(0.67) - Y2(0.33));
  ctx.fillRect(X2(-1.10), Y2(0.295), X2(0.50) - X2(-1.10), Y2(0.385) - Y2(0.295));
  ctx.fillRect(X2(-1.10), Y2(0.615), X2(0.50) - X2(-1.10), Y2(0.705) - Y2(0.615));
  ctx.fillStyle = 'rgb(215,215,215)'; // rockers + arches matte
  ctx.fillRect(0, 0, 512, Y2(0.052)); ctx.fillRect(0, Y2(0.948), 512, 512);
  for (const ax of [AXLE_F, AXLE_R]) for (const yc of [Y2(0.048), Y2(0.952)]) {
    ctx.beginPath(); ctx.ellipse(X2(ax), yc, 44, 31, 0, 0, TAU); ctx.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.flipY = false;
  return t;
}

// ---------------------------------------------------------------------------
function tireSidewall() {
  const { cv, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#151517'; ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#0c0c0e'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(128, 128, 96, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#d8d9dd';
  ctx.font = '900 26px Arial';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let k = 0; k < 2; k++) {
    ctx.save(); ctx.translate(128, 128); ctx.rotate(k * Math.PI);
    const txt = 'IRONHIDE';
    for (let i = 0; i < txt.length; i++) {
      const a = (i - (txt.length - 1) / 2) * 0.16 - Math.PI / 2;
      ctx.save(); ctx.rotate(a); ctx.translate(0, -100); ctx.fillText(txt[i], 0, 0); ctx.restore();
    }
    ctx.restore();
  }
  return canvasTex(cv);
}

let _sidewallTex = null, _shadowTex = null;

function buildWheel(defAccent) {
  const g = new THREE.Group();
  if (!_sidewallTex) _sidewallTex = tireSidewall();
  // tire: lathed profile with a real sidewall bulge and shoulder round
  const tirePts = [
    [0.225, -0.140], [0.298, -0.150], [0.324, -0.126], [0.335, -0.092],
    [0.335, 0.092], [0.324, 0.126], [0.298, 0.150], [0.225, 0.140],
  ].map(p => new THREE.Vector2(p[0], p[1]));
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.88, envMapIntensity: 0.4 });
  const tire = new THREE.Mesh(new THREE.LatheGeometry(tirePts, 26), tireMat);
  tire.rotation.x = Math.PI / 2;
  g.add(tire);
  // sidewall lettering rings
  const wallMat = new THREE.MeshStandardMaterial({ map: _sidewallTex, roughness: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 });
  for (const z of [0.153, -0.153]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.226, 0.322, 24), wallMat);
    ring.position.z = z;
    if (z < 0) ring.rotation.y = Math.PI;
    g.add(ring);
  }
  // rim: dished barrel + bright lip
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x3e424b, roughness: 0.26, metalness: 0.92, envMapIntensity: 1.2 });
  const lipMat = new THREE.MeshStandardMaterial({ color: 0xcdd1d9, roughness: 0.18, metalness: 1.0, envMapIntensity: 1.35 });
  const rimPts = [
    [0.052, 0.150], [0.185, 0.146], [0.216, 0.128], [0.224, 0.088],
    [0.224, -0.100], [0.196, -0.126], [0.062, -0.126],
  ].map(p => new THREE.Vector2(p[0], p[1]));
  const rim = new THREE.Mesh(new THREE.LatheGeometry(rimPts, 22), rimMat);
  rim.rotation.x = Math.PI / 2;
  g.add(rim);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.221, 0.014, 6, 22), lipMat);
  lip.position.z = 0.146;
  g.add(lip);
  const spokeG = new THREE.BoxGeometry(0.052, 0.180, 0.028);
  for (let i = 0; i < 7; i++) {
    const sp = new THREE.Mesh(spokeG, lipMat);
    const a = i / 7 * TAU;
    sp.position.set(Math.cos(a) * 0.118, Math.sin(a) * 0.118, 0.126);
    sp.rotation.z = a + Math.PI / 2;
    sp.rotation.y = 0.10;
    g.add(sp);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.30, 14), rimMat);
  hub.rotation.x = Math.PI / 2;
  g.add(hub);
  const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.030, 0.05, 6), lipMat);
  lug.rotation.x = Math.PI / 2;
  lug.position.z = 0.158;
  g.add(lug);
  return g;
}

function noseDecal(def) {
  const { cv, ctx } = makeCanvas(512, 128);
  ctx.clearRect(0, 0, 512, 128);
  const make = def.make;
  // grille
  ctx.fillStyle = 'rgba(8,8,10,0.94)';
  ctx.beginPath();
  if (make === 'COMET SS') ctx.roundRect(70, 66, 372, 50, 12);
  else if (make === 'STALLION V8') { ctx.roundRect(120, 82, 272, 32, 8); ctx.roundRect(150, 40, 212, 14, 6); }
  else ctx.roundRect(96, 76, 320, 38, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(110,114,124,0.6)'; ctx.lineWidth = 2;
  for (let x = 110; x < 410; x += 18) { ctx.beginPath(); ctx.moveTo(x, 78); ctx.lineTo(x + 8, 112); ctx.stroke(); }
  // headlight decals
  for (const [x, flip] of [[70, 1], [442, -1]]) {
    ctx.save(); ctx.translate(x, 40); ctx.scale(flip, 1);
    const grd = ctx.createLinearGradient(-52, 0, 60, 0);
    grd.addColorStop(0, '#eaf0f8'); grd.addColorStop(0.7, '#c3cfdf'); grd.addColorStop(1, '#7f8ea6');
    ctx.fillStyle = grd;
    ctx.beginPath();
    if (make === 'STALLION V8') { ctx.moveTo(-56, -8); ctx.lineTo(64, -16); ctx.lineTo(58, 8); ctx.lineTo(-56, 10); }
    else if (make === 'COMET SS') { ctx.moveTo(-56, -20); ctx.quadraticCurveTo(30, -30, 66, -6); ctx.lineTo(40, 20); ctx.lineTo(-56, 14); }
    else { ctx.moveTo(-56, -18); ctx.lineTo(58, -28); ctx.lineTo(48, 20); ctx.lineTo(-56, 16); }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(10,10,14,0.85)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.ellipse(-22, -2, 15, 10, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(18, -4, 11, 8, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#f2f4f8'; ctx.font = '900 italic 30px Arial'; ctx.textAlign = 'center';
  ctx.fillText(String(def.num), 256, 30);
  return canvasTex(cv);
}

function tailDecal(def) {
  const { cv, ctx } = makeCanvas(512, 128);
  ctx.clearRect(0, 0, 512, 128);
  const make = def.make;
  const lamp = (x, y, w, hh, r) => {
    const grd = ctx.createLinearGradient(x, 0, x + w, 0);
    grd.addColorStop(0, '#5f0a10'); grd.addColorStop(0.5, '#d21622'); grd.addColorStop(1, '#5f0a10');
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.roundRect(x, y, w, hh, r); ctx.fill();
    ctx.fillStyle = 'rgba(255,190,190,0.5)'; ctx.fillRect(x + 6, y + 5, w - 12, Math.max(4, hh * 0.18));
  };
  if (make === 'FALCON GT') { // tri-bar
    for (const base of [22, 398]) for (let i = 0; i < 3; i++) lamp(base + i * 32, 22, 24, 40, 5);
  } else if (make === 'STALLION V8') { // quad
    for (const base of [22, 396]) { lamp(base, 22, 44, 34, 8); lamp(base + 50, 22, 44, 34, 8); }
  } else { // full-width bar
    lamp(20, 26, 472, 22, 8);
  }
  ctx.fillStyle = '#f2f4f8'; ctx.font = '900 italic 40px Arial'; ctx.textAlign = 'center';
  ctx.fillText(def.make, 256, 82);
  ctx.font = '700 22px Arial'; ctx.fillStyle = '#d0d5de';
  ctx.fillText(def.team.toUpperCase(), 256, 112);
  return canvasTex(cv);
}

export function contactShadowTex() {
  if (_shadowTex) return _shadowTex;
  const { cv, ctx } = makeCanvas(128, 64);
  const g = ctx.createRadialGradient(64, 32, 4, 64, 32, 58);
  g.addColorStop(0, 'rgba(0,0,0,0.46)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.save(); ctx.translate(64, 32); ctx.scale(1, 0.62); ctx.translate(-64, -32);
  ctx.fillRect(0, 0, 128, 64);
  ctx.restore();
  _shadowTex = canvasTex(cv);
  return _shadowTex;
}

export function buildCar(def) {
  const geo = _bodyGeos[def.make] || (_bodyGeos[def.make] = buildBodyGeometry(def.make));
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: canvasTex(paintLivery(def), { aniso: 8, flipY: false }),
    roughnessMap: paintRoughness(def),
    roughness: 1.0,
    metalness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.10,
    envMapIntensity: 1.15,
  });
  const body = new THREE.Mesh(geo, bodyMat);
  body.castShadow = true;
  body.receiveShadow = false;
  group.add(body);

  // splitter + floor
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x131316, roughness: 0.7, metalness: 0.2 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.06, 1.55), darkMat);
  floor.position.set(-0.05, 0.085, 0);
  group.add(floor);
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.03, 1.46), darkMat);
  splitter.position.set(2.50, 0.11, 0);
  splitter.castShadow = true;
  group.add(splitter);
  // diffuser hint
  const diff = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 1.5), darkMat);
  diff.position.set(-2.40, 0.14, 0);
  diff.rotation.z = -0.16;
  group.add(diff);

  // spoiler
  const spoCol = new THREE.Color(def.secondary).multiplyScalar(0.8);
  const spoMat = new THREE.MeshPhysicalMaterial({ color: spoCol, roughness: 0.38, metalness: 0.35, clearcoat: 0.5, envMapIntensity: 0.9, side: THREE.DoubleSide });
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.23, 1.50), spoMat);
  spoiler.position.set(-2.55, 1.04, 0);
  spoiler.rotation.z = 0.32;
  spoiler.castShadow = true;
  group.add(spoiler);
  for (const z of [-0.74, 0.74]) {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.22, 0.015), darkMat);
    ep.position.set(-2.56, 1.04, z);
    group.add(ep);
  }

  // nose / tail decals
  const noseM = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.30),
    new THREE.MeshStandardMaterial({ map: noseDecal(def), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -1 }));
  noseM.position.set(2.66, 0.42, 0);
  noseM.rotation.y = Math.PI / 2; noseM.rotation.x = -0.12;
  group.add(noseM);
  const tailM = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 0.40),
    new THREE.MeshStandardMaterial({ map: tailDecal(def), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -1 }));
  tailM.position.set(-2.655, 0.62, 0);
  tailM.rotation.y = -Math.PI / 2; tailM.rotation.x = 0.1;
  group.add(tailM);

  // inner fender walls: the dark surface seen behind each tire
  for (const ax of [AXLE_F, AXLE_R]) for (const z of [-0.66, 0.66]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.50, 0.02), darkMat);
    wall.position.set(ax, 0.36, z);
    group.add(wall);
  }

  // roof rails, roof camera pod, hood pins, diffuser strakes
  for (const z of [-0.46, 0.46]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.02, 0.035), darkMat);
    rail.position.set(-0.35, 1.345, z);
    group.add(rail);
  }
  const pod = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.10), darkMat);
  pod.position.set(-1.05, 1.31, 0);
  group.add(pod);
  const pinMat = new THREE.MeshStandardMaterial({ color: 0xb8bcc4, roughness: 0.3, metalness: 0.9 });
  for (const [x, z] of [[1.95, -0.55], [1.95, 0.55], [1.15, -0.62], [1.15, 0.62]]) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 8), pinMat);
    const st = STATIONS.reduce((a, b) => Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a);
    pin.position.set(x, st.yT + 0.005, z);
    group.add(pin);
  }
  for (const z of [-0.5, 0, 0.5]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.09, 0.012), darkMat);
    fin.position.set(-2.35, 0.19, z);
    group.add(fin);
  }

  // mirror + antenna + exhaust
  const mir = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.20), darkMat);
  mir.position.set(0.62, 0.99, -0.97);
  group.add(mir);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.42, 4), darkMat);
  ant.position.set(-1.3, 1.42, 0.3);
  group.add(ant);
  const exMat = new THREE.MeshStandardMaterial({ color: 0x6a6e76, roughness: 0.3, metalness: 0.9 });
  for (const z of [0.94, -0.94]) {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.22, 8), exMat);
    ex.rotation.x = Math.PI / 2;
    ex.position.set(-0.35, 0.145, z);
    group.add(ex);
  }

  // wheels
  const wheels = [];
  const wPos = [
    [AXLE_F, 0.83], [AXLE_F, -0.83], [AXLE_R, 0.84], [AXLE_R, -0.84],
  ];
  for (let i = 0; i < 4; i++) {
    const steer = new THREE.Group();
    steer.position.set(wPos[i][0], TIRE_R, wPos[i][1]);
    const spin = buildWheel(def.accent);
    spin.rotation.y = wPos[i][1] > 0 ? 0 : Math.PI;
    const spinWrap = new THREE.Group();
    spinWrap.add(spin);
    steer.add(spinWrap);
    group.add(steer);
    wheels.push({ steer, spin: spinWrap });
  }

  // contact shadow
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5.7, 2.5),
    new THREE.MeshBasicMaterial({ map: contactShadowTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.rotation.z = Math.PI / 2;
  shadow.position.y = 0.012;
  shadow.renderOrder = 2;
  group.add(shadow);

  group.traverse(o => { if (o.isMesh && o !== shadow) o.castShadow = true; });
  return { group, wheels, body, def };
}
