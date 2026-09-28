// F — light layout from runway data (FAA HIRL / CL / TDZ / threshold-end, ALSF-2 / SALS / SSALF / MALSR,
// REIL, PAPI / VASI) and apt.dat lighting codes along linear features (taxi centre/edge, guard lights).
import { COL } from './lights.js';

const FT = 0.3048;
/** Runway frame helper: A→B unit f, right r, length L, and end-local transforms. */
export function runwayFrame(rw) {
  const A = rw.ends[0], B = rw.ends[1];
  const dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz), fx = dx / L, fz = dz / L;
  return { A, B, L, fx, fz, rx: -fz, rz: fx, W: rw.width };
}
/** End frame: landing direction f, right r, physical end position, threshold (displaced) distance. */
export function endFrame(fr, which) {
  const e = which ? fr.B : fr.A, s = which ? -1 : 1;
  return { e, fx: fr.fx * s, fz: fr.fz * s, rx: fr.rx * s, rz: fr.rz * s, x: e.x, z: e.z, D: e.displaced || 0 };
}

export function layoutRunwayLights(set, rw, ground, { koak = false, piers = null } = {}) {
  const fr = runwayFrame(rw), { L, W } = fr, hw = W / 2;
  const P = (u, v, h) => { const x = fr.A.x + fr.fx * u + fr.rx * v, z = fr.A.z + fr.fz * u + fr.rz * v; return [x, ground(x, z) + h, z]; };
  const dirA = [-fr.fx, 0, -fr.fz];   // faces observers landing from A (they are on the A side)
  const DA = fr.A.displaced || 0, DB = fr.B.displaced || 0;
  const inst = !koak || true;
  const day = koak ? 0.0 : 0.08;
  // edge lights (HIRL), both sides, ~60 m
  const n = Math.max(2, Math.round(L / 60));
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * L;
    const colFor = (dist, disp, fromEnd) => (fromEnd < disp ? COL.red : inst && dist < 610 && L > 1300 ? COL.yellow : COL.white);
    const cA = colFor(L - u, DA, u), cB = colFor(u, DB, L - u);
    for (const sgn of [-1, 1]) set.add(P(u, sgn * (hw + 0.9), 0.35), dirA, cA, 26, cB, 26, { size: 0.45, beam: 1.5, day });
  }
  if (koak) { thresholdLights(set, fr, P, false); thresholdLights(set, fr, P, true); return; }
  // centreline lights, 15 m, bidirectional; colour by distance to the far end
  if (rw.lights?.centerline) {
    const m = Math.round(L / 15.24);
    for (let i = 1; i < m; i++) {
      const u = (i / m) * L;
      const c = (rem) => (rem < 305 ? COL.red : rem < 914 ? (i % 2 ? COL.red : COL.white) : COL.white);
      set.add(P(u, 0.6, 0.05), dirA, c(L - u), 16, c(u), 16, { size: 0.3, beam: 5, day: 0.15 });
    }
  }
  thresholdLights(set, fr, P, false); thresholdLights(set, fr, P, true);
  // TDZ barrettes
  for (const which of [0, 1]) {
    const e = which ? fr.B : fr.A; if (!e.tdzLights) continue;
    const D = e.displaced || 0, sgn = which ? -1 : 1;
    for (let s = D + 30.5; s <= D + 914; s += 30.5) {
      const u = which ? L - s : s;
      for (const side of [-1, 1]) for (let k = 0; k < 3; k++) set.add(P(u, side * (11 + k * 1.5), 0.05), [-fr.fx * sgn, 0, -fr.fz * sgn], COL.white, 18, undefined, 0, { size: 0.3, beam: 6, day: 0.15 });
    }
  }
}

function thresholdLights(set, fr, P, which) {
  const e = which ? fr.B : fr.A, L = fr.L, hw = fr.W / 2, D = e.displaced || 0, sgn = which ? -1 : 1;
  const toApp = [-fr.fx * sgn, 0, -fr.fz * sgn];
  const uAt = (s) => (which ? L - s : s);
  const nL = Math.round(fr.W / 3);
  for (let k = 0; k <= nL; k++) {
    const v = -hw + (k / nL) * fr.W;
    if (D > 0) {
      set.add(P(uAt(D), v, 0.05), toApp, COL.green, 30, undefined, 0, { size: 0.4, beam: 3, day: 0.2 });
      set.add(P(uAt(0.5), v, 0.25), toApp, [0, 0, 0], 0, COL.red, 24, { size: 0.4, beam: 3, day: 0.2 });
    } else {
      set.add(P(uAt(0.5), v, 0.25), toApp, COL.green, 30, COL.red, 24, { size: 0.4, beam: 3, day: 0.2 });
    }
  }
  // wing bars (precision thresholds): 5 green each side outboard
  if (e.approachLights || D > 0) for (const side of [-1, 1]) for (let k = 0; k < 5; k++) set.add(P(uAt(D), side * (hw + 3 + k * 3), 0.4), toApp, COL.green, 34, undefined, 0, { size: 0.45, beam: 3, day: 0.2 });
}

/** Approach lighting system per apt.dat code. Returns structure pieces [{x,z,y,over water}] for piers. */
export function layoutApproach(set, rw, which, ground, isWater, structures, { koak = false } = {}) {
  const fr = runwayFrame(rw), ef = endFrame(fr, which), code = ef.e.approachLights | 0;
  const hw = fr.W / 2;
  const T = { x: ef.x + ef.fx * ef.D, z: ef.z + ef.fz * ef.D };
  const Ty = ef.e.y ?? ground(T.x, T.z);
  const toApp = [-ef.fx, 0, -ef.fz];
  const day = koak ? 0 : 0.2;
  const pos = (s, t, h = 0.6) => {
    const x = T.x - ef.fx * s + ef.rx * t, z = T.z - ef.fz * s + ef.rz * t;
    const g = ground(x, z), water = isWater(x, z) || g < Ty - 1.2;
    return [x, (water ? Ty + 0.4 : g) + h, z, water];
  };
  const bar = (s, t0, t1, nl, col, I, opt = {}) => {
    for (let k = 0; k < nl; k++) { const t = nl === 1 ? t0 : t0 + ((t1 - t0) * k) / (nl - 1); const p = pos(s, t); set.add(p, toApp, col, I, undefined, 0, { size: 0.55, beam: 4, day, ...opt }); }
  };
  const station = (s, halfW = 2.1) => { bar(s, -halfW, halfW, 5, COL.alsWhite, 110); const p = pos(s, 0, 0); structures?.push({ x: p[0], z: p[2], y: p[1], water: p[3], s, halfW, fx: ef.fx, fz: ef.fz, rx: ef.rx, rz: ef.rz }); };
  const flashers = (s0, s1, step) => { const list = []; for (let s = s1; s >= s0 - 0.1; s -= step) list.push(s); list.forEach((s, i) => set.add(pos(s, 0, 1.1), toApp, COL.strobe, 260, undefined, 0, { size: 0.7, mode: 1, a: i / (list.length * 2 + 2), b: 2, beam: 6, day: 0.4 })); };
  const sq = code;
  if (sq === 1 || sq === 2) {          // ALSF-1 / ALSF-2: 2400 ft
    for (let s = 100; s <= 2400; s += 100) station(s * FT);
    bar(1000 * FT, -15, -3.5, 8, COL.alsWhite, 110); bar(1000 * FT, 3.5, 15, 8, COL.alsWhite, 110);
    if (sq === 2) {
      bar(500 * FT, -7.5, -3.5, 4, COL.alsWhite, 110); bar(500 * FT, 3.5, 7.5, 4, COL.alsWhite, 110);
      for (let s = 100; s <= 1000; s += 100) for (const side of [-1, 1]) bar(s * FT, side * 11, side * 14, 3, COL.red, 80);
    } else {
      bar(100 * FT, -8, -3.5, 3, COL.red, 80); bar(100 * FT, 3.5, 8, 3, COL.red, 80);
    }
    flashers(1100 * FT, 2400 * FT, 100 * FT);
  } else if (sq === 5 || sq === 6 || sq === 7) {   // SSALR / SSALF / SALS: 1400-1500 ft
    const step = sq === 7 ? 100 : 200, len = sq === 7 ? 1500 : 1400;
    for (let s = step; s <= len; s += step) station(s * FT);
    bar(1000 * FT, -7.5, -3.5, 4, COL.alsWhite, 110); bar(1000 * FT, 3.5, 7.5, 4, COL.alsWhite, 110);
    if (sq === 6) flashers(1000 * FT, 1400 * FT, 200 * FT);
    if (sq === 5) flashers(1600 * FT, 2400 * FT, 200 * FT);
    if (sq === 7) { bar(100 * FT, -8, -3.5, 3, COL.red, 80); bar(100 * FT, 3.5, 8, 3, COL.red, 80); }
  } else if (sq === 8 || sq === 9 || sq === 10) {  // MALSR / MALSF / MALS
    for (let s = 200; s <= 1400; s += 200) station(s * FT);
    bar(1000 * FT, -7.5, -3.5, 4, COL.alsWhite, 110); bar(1000 * FT, 3.5, 7.5, 4, COL.alsWhite, 110);
    if (sq === 8) flashers(1600 * FT, 2400 * FT, 200 * FT);
    if (sq === 9) flashers(1000 * FT, 1400 * FT, 200 * FT);
  } else if (sq === 11) {                          // ODALS
    flashers(300 * FT, 1500 * FT, 300 * FT);
  }
  // REIL where there is no ALS
  if (!sq && ef.e.reil && !koak) for (const side of [-1, 1]) {
    const x = T.x + ef.rx * side * (hw + 12), z = T.z + ef.rz * side * (hw + 12);
    set.add([x, ground(x, z) + 0.8, z], toApp, COL.strobe, 220, undefined, 0, { size: 0.6, mode: 1, a: 0, b: 1, beam: 3, day: 0.8 });
  }
}

/** PAPI (type 2) / VASI (type 1) from engine.data.airport.visualApproachLights. */
export function layoutPapi(set, vis, runways, ground) {
  for (const p of vis || []) {
    // match the runway end by heading and distance
    let best = null;
    for (const rw of runways) {
      const fr = runwayFrame(rw);
      for (const which of [0, 1]) {
        const ef = endFrame(fr, which), h = (Math.atan2(ef.fx, -ef.fz) * 180) / Math.PI;
        const dh = Math.abs(((p.heading - h + 540) % 360) - 180);
        const d = Math.hypot(p.x - ef.x, p.z - ef.z);
        if (dh < 10 && (!best || d < best.d)) best = { d, ef };
      }
    }
    if (!best) continue;
    const { ef } = best, gs = ((p.glideslope || 3) * Math.PI) / 180, toApp = [-ef.fx, 0, -ef.fz];
    // which side of the runway is the box on? unit lateral axis pointing toward the runway centreline
    const side = (p.x - ef.x) * ef.rx + (p.z - ef.z) * ef.rz;   // < 0: left of the landing direction
    const tx = side < 0 ? ef.rx : -ef.rx, tz = side < 0 ? ef.rz : -ef.rz;
    if (p.type === 2 || p.type === 3) {
      const offs = [0.5, 0.1667, -0.1667, -0.5];
      for (let k = 0; k < 4; k++) {
        const o = (1.5 - k) * 9, x = p.x + tx * o, z = p.z + tz * o;
        set.add([x, ground(x, z) + 0.9, z], toApp, COL.white, 120, COL.red, 110, { size: 1.0, mode: 2, a: gs + (offs[k] * Math.PI) / 180, beam: 6, day: 0.4 });
      }
    } else if (p.type === 1) {
      for (const [ds, off] of [[-75, -0.5], [75, 0.5]]) for (let k = 0; k < 3; k++) {
        const x = p.x + ef.fx * ds + tx * (k - 1) * 3, z = p.z + ef.fz * ds + tz * (k - 1) * 3;
        set.add([x, ground(x, z) + 0.9, z], toApp, COL.white, 110, COL.red, 100, { size: 0.9, mode: 2, a: gs + (off * Math.PI) / 180, beam: 6, day: 0.4 });
      }
    }
  }
}

/** Lights along apt.dat linear features: 101 green CL (bidir), 102 blue edge, 103 amber, 104 amber pulsing,
 * 105 alternating amber/green, 106 red, 107 green unidir, 108 alternating green/amber unidir. */
export function layoutLineLights(set, lightLines, ground) {
  for (const ll of lightLines || []) {
    const pts = ll.pts, code = ll.l;
    const spacing = code === 102 ? 30 : code === 103 || code === 104 ? 3 : 15;
    let carry = spacing * 0.5, idx = 0;
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const x0 = pts[i], z0 = pts[i + 1], x1 = pts[i + 2], z1 = pts[i + 3];
      const L = Math.hypot(x1 - x0, z1 - z0); if (L < 1e-3) continue;
      const fx = (x1 - x0) / L, fz = (z1 - z0) / L;
      let s = carry;
      for (; s <= L; s += spacing) {
        const x = x0 + fx * s, z = z0 + fz * s, y = ground(x, z);
        const dir = [fx, 0, fz];
        if (code === 101) set.add([x, y + 0.05, z], dir, COL.green, 9, COL.green, 9, { size: 0.28, beam: 2, day: 0.0 });
        else if (code === 102) set.add([x, y + 0.35, z], null, COL.blue, 7, undefined, 0, { size: 0.35, day: 0.0 });
        else if (code === 103) set.add([x, y + 0.05, z], [-fz, 0, fx], COL.amber, 10, undefined, 0, { size: 0.28, beam: 2, day: 0.0 });
        else if (code === 104) set.add([x, y + 0.05, z], [-fz, 0, fx], COL.amber, 14, [0, 0, 0], 0, { size: 0.3, beam: 1.5, mode: 3, a: (idx % 2) * 0.5, b: 0.9, day: 0.3 });
        else if (code === 105) { const c = idx % 2 ? COL.amber : COL.green; set.add([x, y + 0.05, z], dir, c, 9, c, 9, { size: 0.28, beam: 2, day: 0.0 }); }
        else if (code === 106) set.add([x, y + 0.35, z], null, COL.red, 10, undefined, 0, { size: 0.35, day: 0.0 });
        else if (code === 107) set.add([x, y + 0.05, z], dir, COL.green, 9, undefined, 0, { size: 0.28, beam: 2, day: 0.0 });
        else if (code === 108) set.add([x, y + 0.05, z], dir, idx % 2 ? COL.amber : COL.green, 9, undefined, 0, { size: 0.28, beam: 2, day: 0.0 });
        idx++;
      }
      carry = s - L;
    }
  }
}

/** Elevated runway guard lights (wig-wags) at both ends of runway hold lines (line type 4). */
export function layoutGuardLights(set, lines, ground) {
  for (const l of lines || []) {
    if ((l.t === 6 || l.t === 56) && !l.e) {   // ILS critical-area hold lines: red stop bar, 3 m spacing
      const p = l.pts;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const L = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); if (L < 0.5) continue;
        const ux = (p[i + 2] - p[i]) / L, uz = (p[i + 3] - p[i + 1]) / L;
        for (let s = 1.5; s < L; s += 3) { const x = p[i] + ux * s, z = p[i + 1] + uz * s; set.add([x, ground(x, z) + 0.05, z], [-uz, 0, ux], COL.red, 12, COL.red, 12, { size: 0.28, beam: 2, day: 0.0 }); }
      }
      continue;
    }
    if (l.t !== 4 || l.e) continue;
    const p = l.pts, n = p.length;
    if (n < 4) continue;
    const ends = [[p[0], p[1], p[2], p[3]], [p[n - 2], p[n - 1], p[n - 4], p[n - 3]]];
    for (const [x, z, xi, zi] of ends) {
      const L = Math.hypot(xi - x, zi - z) || 1, ux = (x - xi) / L, uz = (z - zi) / L;
      const bx = x + ux * 3, bz = z + uz * 3, y = ground(bx, bz) + 0.8;
      // faces the taxiing aircraft: perpendicular to the line; show both sides
      const dir = [-uz, 0, ux];
      set.add([bx + ux * 0.25, y, bz + uz * 0.25], dir, COL.amber, 45, COL.amber, 45, { size: 0.4, mode: 3, a: 0, b: 0.8, beam: 3, day: 0.15 });
      set.add([bx - ux * 0.25, y, bz - uz * 0.25], dir, COL.amber, 45, COL.amber, 45, { size: 0.4, mode: 3, a: 0.5, b: 0.8, beam: 3, day: 0.15 });
    }
  }
}
