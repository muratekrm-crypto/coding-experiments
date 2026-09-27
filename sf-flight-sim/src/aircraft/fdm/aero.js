// Aerodynamics: component build-up with spanwise strips.
//
// Every lifting surface (wing halves, horizontal tail halves, vertical tail(s), LEX) is cut
// into strips. Each strip sees its LOCAL airflow: aircraft air-relative velocity + body
// rates (omega x r) + turbulence gradients + propeller slipstream + wing downwash (tail).
// The flow is split per simple-sweep theory into the spanwise part (ignored for lift) and
// the part in the section plane, which gives the local angle of attack. A section model
// (linear lift, rounded stall, flat-plate post-stall) yields cl/cd/cm; induced drag is
// added per strip from the local cl. This naturally produces roll/pitch/yaw damping,
// adverse yaw, dihedral effect (geometric + sweep), weathercock stability, wing-drop at
// asymmetric stall, and spin-like autorotation — no hand-written stability derivatives.
// The fuselage, gear, and wave drag are added as simple point loads.
//
// Body frame: +X right, +Y up, -Z forward, origin at CG (see defs).

import { DEG, clamp, smoothstep } from './util.js';

const PI = Math.PI;

/**
 * Section coefficients with smooth stall. `x` = effective angle (rad, already relative to the
 * zero-lift line, incl. control shifts); `alpha` = geometric chord angle (for post-stall).
 * Writes out.cl, out.cd, out.cm (quarter chord), out.sep (0 attached .. 1 separated).
 */
export function section(x, alpha, a, clMax, clMin, knee, width, cd0, cdK, cm0, cnMax, out) {
  // Attached flow: linear lift with a rounded knee up to the peak at x1.
  // Separated flow: Viterna-Corrigan post-stall anchored at the stall point (gentle lift loss,
  // realistic drag rise), flat plate beyond 90 deg / reverse flow.
  let clAtt, sep, clS, aS;
  const dA = x - alpha;                    // effective-angle offset (zero-lift + controls)
  if (x >= 0) {
    const as = clMax / a, x0 = knee * as, x1 = (2 - knee) * as;
    if (x <= x0) clAtt = a * x;
    else if (x <= x1) { const d = x - x0; clAtt = a * (x - (d * d) / (2 * (x1 - x0))); }
    else clAtt = clMax;
    sep = smoothstep(x1, x1 + width, x);
    clS = clMax; aS = x1 - dA;
  } else {
    const as = clMin / a, x0 = knee * as, x1 = (2 - knee) * as; // negative numbers
    if (x >= x0) clAtt = a * x;
    else if (x >= x1) { const d = x - x0; clAtt = a * (x - (d * d) / (2 * (x1 - x0))); }
    else clAtt = clMin;
    sep = smoothstep(-x1, -x1 + width, -x);
    clS = clMin; aS = x1 - dA;
  }
  const att = 1 - sep;
  let clSep = 0, cdSep = 0, cmSep = 0;
  if (sep > 0) {
    const sa = Math.sin(alpha), ca = Math.cos(alpha);
    const cdMax = cnMax;
    const aa = Math.abs(alpha);
    if (aa < 1.5 && Math.abs(aS) > 0.03 && Math.abs(aS) < 1.2 && Math.sign(aS) === Math.sign(alpha)) {
      const ss = Math.sin(aS), cs = Math.cos(aS);
      const KL = (clS - cdMax * ss * cs) * ss / (cs * cs);
      const cdS = cd0 + cdK * clS * clS;
      const KD = (cdS - cdMax * ss * ss) / cs;
      const w = smoothstep(1.2, 1.5, aa);  // fade Viterna's 1/sin term into the flat plate near 90 deg
      const clV = cdMax * sa * ca + KL * (ca * ca) / sa;
      const cdV = cdMax * sa * sa + KD * ca;
      clSep = (1 - w) * clV + w * cdMax * sa * ca;
      cdSep = Math.max(cd0, (1 - w) * cdV + w * (cd0 + cdMax * sa * sa));
    } else {
      clSep = cdMax * sa * ca;
      cdSep = cd0 + cdMax * sa * sa;
    }
    const cn = clSep * ca + cdSep * Math.abs(sa) * Math.sign(sa);
    cmSep = -(0.05 + 0.2 * Math.abs(sa)) * cn;
  }
  out.cl = att * clAtt + sep * clSep;
  out.cd = att * (cd0 + cdK * clAtt * clAtt) + sep * cdSep;
  out.cm = att * cm0 + sep * cmSep;
  out.sep = sep;
  return out;
}

// --------------------------------------------------------------------------------------
// Build

function orthoFrame(s, c, n) {
  // Gram-Schmidt: s unit; c_perp = c - (c.s)s; n_perp = n - (n.s)s - (n.c)c
  let d = c[0] * s[0] + c[1] * s[1] + c[2] * s[2];
  let cx = c[0] - d * s[0], cy = c[1] - d * s[1], cz = c[2] - d * s[2];
  let l = Math.hypot(cx, cy, cz); cx /= l; cy /= l; cz /= l;
  d = n[0] * s[0] + n[1] * s[1] + n[2] * s[2];
  let nx = n[0] - d * s[0], ny = n[1] - d * s[1], nz = n[2] - d * s[2];
  d = nx * cx + ny * cy + nz * cz;
  nx -= d * cx; ny -= d * cy; nz -= d * cz;
  l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
  return { cx, cy, cz, nx, ny, nz };
}

function unit(x, y, z) { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; }

function stations(half, breaks, maxW) {
  const pts = [0, half, ...breaks.filter((b) => b > 0.02 && b < half - 0.02)].sort((a, b) => a - b);
  const out = [0];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (b - a < 1e-3) continue;
    const n = Math.max(1, Math.round((b - a) / maxW));
    for (let k = 1; k <= n; k++) out.push(a + ((b - a) * k) / n);
  }
  return out;
}

const inSpan = (y, span) => !!span && y >= span[0] - 1e-6 && y <= span[1] + 1e-6;

/**
 * Build the aerodynamic model for an aircraft definition + FDM aero config.
 * Returns { strips, surfaces, ref, cfg } used by evaluate().
 */
export function buildAero(def, ac) {
  const g = def.geometry;
  const strips = [];
  const surfaces = {};
  const S = def.perf.wingArea;
  const b = g.wing.span;

  // ---------------- wing
  {
    const w = g.wing, half = w.span / 2, sw = ac.wing;
    const breaks = [...(w.flapSpan || []), ...(w.aileronSpan || []), ...(w.spoilerSpan || []), sw.chordBreak || 0];
    const st = stations(half, breaks, half / (sw.strips || 7));
    const chordAt = (y) => {
      if (sw.chordBreak && y <= sw.chordBreak) return w.rootChord;
      const y0 = sw.chordBreak || 0;
      return w.rootChord + ((w.tipChord - w.rootChord) * (y - y0)) / (half - y0);
    };
    let area = 0;
    for (let i = 1; i < st.length; i++) area += chordAt((st[i] + st[i - 1]) / 2) * (st[i] - st[i - 1]);
    const scale = S / (2 * area);
    const tanLE = Math.tan(w.sweepDeg * DEG), tanG = Math.tan(w.dihedralDeg * DEG);
    const surf = { name: 'wing', AR: (b * b) / S, e: sw.e, eL: sw.eL, a0: sw.a0, cosSweep: 1, area: S, list: [] };
    for (const side of [1, -1]) {
      for (let i = 1; i < st.length; i++) {
        const y0 = st[i - 1], y1 = st[i], ym = (y0 + y1) / 2;
        const ch = chordAt(ym) * scale;
        const zLE = w.leadingEdgeZ + ym * tanLE;
        const dcdy = (chordAt(y1) - chordAt(y0)) / (y1 - y0);
        const dzqc = tanLE + 0.25 * dcdy * scale;
        const inc = (w.incidenceDeg - (w.washoutDeg * ym) / half) * DEG;
        const s = unit(side, tanG, dzqc * 1);
        const f = orthoFrame(s, [0, -Math.sin(inc), Math.cos(inc)], [0, Math.cos(inc), Math.sin(inc)]);
        const cosL = 1 / Math.hypot(1, dzqc);
        surf.cosSweep = cosL;
        const strip = {
          surf: 'wing', side, px: side * ym, py: w.rootY + ym * tanG, pz: zLE + 0.25 * ch, area: ch * (y1 - y0), chord: ch,
          sx: s[0], sy: s[1], sz: s[2], ...f,
          ex: 0, ey: 0, ez: 0,
          a0: sw.a0, alpha0: sw.alpha0Deg * DEG, clMax: sw.clMax, clMin: sw.clMin, knee: sw.knee, width: sw.stallWidthDeg * DEG,
          cd0: sw.cd0, cdK: sw.cdK, cm0: sw.cm0, cnMax: sw.cnMax ?? 1.9,
          flap: inSpan(ym, w.flapSpan) ? 1 : 0, ail: inSpan(ym, w.aileronSpan) ? 1 : 0, spoil: inSpan(ym, w.spoilerSpan) ? 1 : 0,
          slat: sw.slats ? 1 : 0, elev: 0, rud: 0, dw: 0, slip: 0, tx: 0, ty: 0, asym: 1, eta: 1, stab: 0,
        };
        // Drooped ailerons (F/A-18) act as flaps too.
        if (strip.ail && sw.aileronDroop) strip.flap = sw.aileronDroop;
        strips.push(strip); surf.list.push(strip);
      }
    }
    surfaces.wing = surf;
    surf.mac = S / b;
    surf.yRoot = w.rootY;
  }

  // ---------------- horizontal tail
  {
    const h = g.htail, half = h.span / 2, at = ac.htail;
    const st = stations(half, [], half / (at.strips || 3));
    const tanLE = Math.tan((h.sweepDeg || 0) * DEG);
    let area = 0;
    const chordAt = (y) => h.rootChord + ((h.tipChord - h.rootChord) * y) / half;
    for (let i = 1; i < st.length; i++) area += chordAt((st[i] + st[i - 1]) / 2) * (st[i] - st[i - 1]);
    const surf = { name: 'htail', AR: (h.span * h.span) / (2 * area), e: 0.8, eL: at.eL ?? 0.9, a0: at.a0, cosSweep: 1, area: 2 * area, list: [] };
    const inc = (at.incidenceDeg || 0) * DEG;
    for (const side of [1, -1]) {
      for (let i = 1; i < st.length; i++) {
        const y0 = st[i - 1], y1 = st[i], ym = (y0 + y1) / 2, ch = chordAt(ym);
        const dzqc = tanLE + (0.25 * (h.tipChord - h.rootChord)) / half;
        const s = unit(side, 0, dzqc);
        const f = orthoFrame(s, [0, -Math.sin(inc), Math.cos(inc)], [0, Math.cos(inc), Math.sin(inc)]);
        surf.cosSweep = 1 / Math.hypot(1, dzqc);
        const strip = {
          surf: 'htail', side, px: side * ym, py: h.y, pz: h.z + ym * tanLE + 0.25 * ch, area: ch * (y1 - y0), chord: ch,
          sx: s[0], sy: s[1], sz: s[2], ...f, ex: 0, ey: 0, ez: 0,
          a0: at.a0, alpha0: 0, clMax: at.clMax, clMin: -at.clMax, knee: at.knee ?? 0.8, width: (at.stallWidthDeg ?? 8) * DEG,
          cd0: at.cd0, cdK: at.cdK ?? 0.01, cm0: 0, cnMax: 1.9,
          flap: 0, ail: 0, spoil: 0, slat: 0, elev: 1, rud: 0, dw: 1, slip: 0, tx: 0, ty: 0, asym: 1, eta: at.eta ?? 0.9, stab: 1,
        };
        strips.push(strip); surf.list.push(strip);
      }
    }
    surfaces.htail = surf;
  }

  // ---------------- vertical tail(s)
  {
    const v = g.vtail, av = ac.vtail;
    const fins = v.twin ? [1, -1] : [0];
    const cant = (v.cantDeg || 0) * DEG;
    const tanLE = Math.tan((v.sweepDeg || 0) * DEG);
    const n = av.strips || 3;
    const chordAt = (hh) => v.rootChord + ((v.tipChord - v.rootChord) * hh) / v.height;
    const surf = { name: 'vtail', AR: 0, e: 0.8, eL: av.eL ?? 0.9, a0: av.a0, cosSweep: 1, area: 0, list: [] };
    let areaOne = 0;
    for (const fs of fins) {
      const xo = fs * (v.xOffset || 0);
      const sdir = unit(fs * Math.sin(cant), Math.cos(cant), tanLE);
      const nrm = [Math.cos(cant), -fs * Math.sin(cant), 0];
      for (let i = 0; i < n; i++) {
        const h0 = (v.height * i) / n, h1 = (v.height * (i + 1)) / n, hm = (h0 + h1) / 2, ch = chordAt(hm);
        const f = orthoFrame(sdir, [0, 0, 1], nrm);
        const strip = {
          surf: 'vtail', side: fs, px: xo + fs * hm * Math.sin(cant), py: v.y + hm * Math.cos(cant), pz: v.z + hm * tanLE + 0.25 * ch,
          area: ch * (h1 - h0), chord: ch, sx: sdir[0], sy: sdir[1], sz: sdir[2], ...f, ex: 0, ey: 0, ez: 0,
          a0: av.a0, alpha0: 0, clMax: av.clMax, clMin: -av.clMax, knee: 0.8, width: 8 * DEG,
          cd0: av.cd0, cdK: 0.01, cm0: 0, cnMax: 1.9,
          flap: 0, ail: 0, spoil: 0, slat: 0, elev: 0, rud: 1, dw: 0, slip: 0, tx: 0, ty: 0, asym: 1, eta: av.eta ?? 0.95, stab: 0,
        };
        if (fs === fins[0]) areaOne += strip.area;
        strips.push(strip); surf.list.push(strip);
      }
    }
    surf.area = areaOne * fins.length;
    surf.AR = (2 * v.height * v.height) / areaOne;
    surf.cosSweep = 1 / Math.hypot(1, tanLE);
    surfaces.vtail = surf;
  }

  // ---------------- LEX (F/A-18): vortex-lift strips ahead of the wing root
  if (ac.lex) {
    const L = ac.lex;
    const surf = { name: 'lex', AR: 1.2, e: 0.6, eL: 1, a0: L.a0, cosSweep: 1, area: 2 * L.area, list: [] };
    for (const side of [1, -1]) {
      const s = unit(side, 0, -1.2);
      const f = orthoFrame(s, [0, 0, 1], [0, 1, 0]);
      const strip = {
        surf: 'lex', side, px: side * L.x, py: L.y, pz: L.z, area: L.area, chord: L.chord, sx: s[0], sy: s[1], sz: s[2], ...f, ex: 0, ey: 0, ez: 0,
        a0: L.a0, alpha0: 0, clMax: L.clMax, clMin: -L.clMax * 0.5, knee: 0.92, width: 15 * DEG, cd0: 0.004, cdK: 0.25, cm0: 0, cnMax: 1.6,
        flap: 0, ail: 0, spoil: 0, slat: 0, elev: 0, rud: 0, dw: 0, slip: 0, tx: 0, ty: 0, asym: 1, eta: 1, stab: 0,
      };
      strips.push(strip); surf.list.push(strip);
    }
    surfaces.lex = surf;
  }

  // Moment axes (e = n x c: rotation about e raises the leading edge), slipstream immersion.
  const prop = g.props?.[0];
  for (const s of strips) {
    s.ex = s.ny * s.cz - s.nz * s.cy;
    s.ey = s.nz * s.cx - s.nx * s.cz;
    s.ez = s.nx * s.cy - s.ny * s.cx;
    if (prop && ac.slipstream) {
      const dx = s.px - prop.position[0], dy = s.py - prop.position[1];
      const rr = Math.hypot(dx, dy), Rs = prop.diameter * 0.5 * 0.78;
      if (s.pz > prop.position[2]) s.slip = 1 - smoothstep(Rs * 0.75, Rs * 1.25, rr);
      if (s.surf === 'wing') s.slip *= 0.6;
      if (rr > 1e-3) { s.tx = (dy / rr) * prop.spin; s.ty = (-dx / rr) * prop.spin; }
    }
  }

  const ref = { S, b, cbar: surfaces.wing.mac, lt: surfaces.htail.list[0].pz };
  return { strips, surfaces, ref, cfg: ac };
}

// --------------------------------------------------------------------------------------
// Evaluate

const _sec = { cl: 0, cd: 0, cm: 0, sep: 0 };

function machLiftFactor(M, cosL) {
  const lim = (m) => 1 / Math.sqrt(Math.max(1 - m * m, 0.28));
  if (M < 0.95) return lim(M * cosL);
  const sub = lim(0.95 * cosL);
  return sub * (1 - 0.45 * smoothstep(0.95, 1.7, M));
}

/** Wave drag coefficient increment (on S) vs Mach. */
export function waveDrag(M, w) {
  if (!w || M < w.mcr) return 0;
  if (M <= 1) return Math.min(w.peak, 20 * (M - w.mcr) ** 4);
  const at1 = Math.min(w.peak, 20 * (1 - w.mcr) ** 4);
  const pk = Math.max(at1, w.peak);
  const rise = smoothstep(1, 1.12, M);
  return (at1 + (pk - at1) * rise) * (1 - 0.25 * smoothstep(1.2, 2.0, M));
}

/**
 * Evaluate all aerodynamic loads in the body frame.
 * c (context): { rho, mach, vbx, vby, vbz (air-relative velocity of CG, body), wx, wy, wz (body rates),
 *   dWdX, dWdZ, dVdZ (turbulence gradients), hWing (wing height above ground, m), eps (downwash, rad),
 *   slipDv (m/s), swirl (m/s), ctl: { elevator, aileron, rudder, stab, flapPos, flapDeg, slatDeg, spoiler, gearPos, lef, ailDiff } }
 * o (out): fx fy fz mx my mz (N, N·m), clWing, sepWing, sepMax, Bq Bp Br (control moment derivatives, N·m/rad),
 *   alphaWingEff (rad), clTail
 */
export function evaluate(model, c, o) {
  const { strips, surfaces, ref, cfg } = model;
  const rho = c.rho, ctl = c.ctl;
  let fx = 0, fy = 0, fz = 0, mx = 0, my = 0, mz = 0;
  let Bq = 0, Bp = 0, Br = 0;
  let wingLift = 0, sepSum = 0, sepMax = 0, areaW = 0, stallRatio = 0;

  // Ground effect factor (Wieselsberger / McCormick) on induced effects.
  const hh = Math.max(c.hWing, 0.05) * 16 / ref.b;
  const phi = c.hWing > ref.b * 2 ? 1 : (hh * hh) / (1 + hh * hh);
  const M = c.mach;
  const Vinf = Math.hypot(c.vbx, c.vby, c.vbz);

  // Per-surface effective lift slopes.
  for (const k in surfaces) {
    const s = surfaces[k];
    const ge = k === 'wing' || k === 'lex' ? phi : 1;
    s.aEff = (s.a0 / (1 + (ge * s.a0) / (PI * s.eL * s.AR))) * machLiftFactor(M, s.cosSweep);
    s.kInd = ge / (PI * s.e * s.AR);
  }
  const W = cfg.wing, F = W.flaps;
  // Flap increments (section), scaled by position.
  const fr = clamp(ctl.flapDeg / (F.maxDeg || 30), 0, 1.2);
  const flapDcl = F.dCl * Math.pow(fr, 0.85);
  const flapDclMax = F.dClMaxFrac * flapDcl;
  const flapDcd = F.dCd * Math.pow(fr, 1.5);
  const flapDcm = F.dCm * fr;
  const slr = W.slats ? clamp(ctl.slatDeg / W.slats.maxDeg, 0, 1) : 0;
  const slatDclMax = W.slats ? W.slats.dClMax * slr : 0;
  const slatDcd = W.slats ? W.slats.dCd * slr : 0;
  const lefDclMax = (cfg.lef ? cfg.lef.dClMax : 0) * (ctl.lef || 0);
  const machClMax = 1 - (cfg.buffet ?? 0.45) * smoothstep(0.3, 0.78, M * surfaces.wing.cosSweep);
  const machCm = -0.15 * smoothstep(0.9, 1.25, M);
  const ailTau = W.aileronTau, elTau = cfg.htail.elevatorTau, rdTau = cfg.vtail.rudderTau;
  const kDiff = cfg.htail.diffStab || 0;
  const eps = c.eps;
  const sw = c.swirl, dv = c.slipDv;

  for (let i = 0; i < strips.length; i++) {
    const s = strips[i];
    const rx = s.px, ry = s.py, rz = s.pz;
    // flow = air velocity relative to the strip
    let ux = -(c.vbx + (c.wy * rz - c.wz * ry));
    let uy = -(c.vby + (c.wz * rx - c.wx * rz));
    let uz = -(c.vbz + (c.wx * ry - c.wy * rx));
    uy += c.dWdX * rx + c.dWdZ * rz;
    ux += c.dVdZ * rz;
    if (s.dw) uy -= Vinf * eps;
    if (s.slip > 0) { uz += dv * s.slip; ux += sw * s.slip * s.tx; uy += sw * s.slip * s.ty; }
    const us = ux * s.sx + uy * s.sy + uz * s.sz;
    const fc = (ux - us * s.sx) * s.cx + (uy - us * s.sy) * s.cy + (uz - us * s.sz) * s.cz;
    const fn = (ux - us * s.sx) * s.nx + (uy - us * s.sy) * s.ny + (uz - us * s.sz) * s.nz;
    const V2sq = fc * fc + fn * fn;
    if (V2sq < 1e-4) continue;
    const V2 = Math.sqrt(V2sq);
    const alpha = Math.atan2(fn, fc);
    const q2 = 0.5 * rho * V2sq * s.eta;
    const surf = surfaces[s.surf];
    const a = surf.aEff;

    let dA = -s.alpha0, dClMax = 0, dCd = 0, dCm = 0, clMult = 1, sens = 0, sensKind = 0;
    if (s.surf === 'wing') {
      if (s.flap) { const k = s.flap; dA += (k * flapDcl) / a; dClMax += k * flapDclMax; dCd += k * flapDcd; dCm += k * flapDcm; }
      if (s.slat) { dClMax += slatDclMax; dCd += slatDcd; }
      dClMax += lefDclMax;
      if (s.ail) { const d = -s.side * ailTau; dA += d * ctl.aileron; sens = d; sensKind = 2; }
      if (s.spoil && ctl.spoiler > 0) { clMult = 1 - 0.75 * ctl.spoiler; dCd += 0.12 * ctl.spoiler; }
    } else if (s.surf === 'htail') {
      const del = ctl.elevator + s.side * kDiff * ctl.aileron;
      dA += -elTau * del + ctl.stab;
      sens = -elTau; sensKind = 1;
    } else if (s.surf === 'vtail') {
      dA += -rdTau * ctl.rudder;
      sens = -rdTau; sensKind = 3;
    }
    const clMaxS = (s.clMax + dClMax) * machClMax * s.asym;
    const clMinS = s.clMin * machClMax;
    // post-stall uses the physical chord angle: all-moving surfaces rotate fully, flap-type
    // controls add roughly half their attached-flow shift
    const ctrl = dA + s.alpha0;
    const alphaPS = alpha + ctrl * (s.stab && elTau >= 0.99 ? 1 : 0.5);
    section(alpha + dA, alphaPS, a, clMaxS, clMinS, s.knee, s.width, s.cd0, s.cdK, s.cm0 + dCm, s.cnMax, _sec);
    let cl = _sec.cl * clMult;
    const cd = _sec.cd + dCd + cl * cl * surf.kInd;
    const cm = _sec.cm + machCm * cl;
    const qa = q2 * s.area;
    // lift dir = (-fn*c + fc*n)/V2, drag dir = (fc*c + fn*n)/V2
    const Lx = (-fn * s.cx + fc * s.nx) / V2, Ly = (-fn * s.cy + fc * s.ny) / V2, Lz = (-fn * s.cz + fc * s.nz) / V2;
    const Dx = (fc * s.cx + fn * s.nx) / V2, Dy = (fc * s.cy + fn * s.ny) / V2, Dz = (fc * s.cz + fn * s.nz) / V2;
    const Fx = qa * (cl * Lx + cd * Dx), Fy = qa * (cl * Ly + cd * Dy), Fz = qa * (cl * Lz + cd * Dz);
    fx += Fx; fy += Fy; fz += Fz;
    const cmq = qa * s.chord * cm;
    mx += ry * Fz - rz * Fy + cmq * s.ex;
    my += rz * Fx - rx * Fz + cmq * s.ey;
    mz += rx * Fy - ry * Fx + cmq * s.ez;

    if (sensKind) {
      const k = qa * a * (1 - _sec.sep) * sens;
      const sx = Lx * k, sy = Ly * k, sz = Lz * k;
      if (sensKind === 1) Bq += ry * sz - rz * sy;                 // pitch (+x) per rad elevator
      else if (sensKind === 2) Bp += -(rx * sy - ry * sx);         // roll-right (-z) per rad aileron
      else Br += -(rz * sx - rx * sz);                             // yaw-right (-y) per rad rudder
      if (sensKind === 1 && kDiff) Bp += -(rx * sy - ry * sx) * kDiff * s.side;
    }
    if (s.surf === 'wing') {
      const xs = alpha + dA, pk = ((2 - s.knee) * clMaxS) / a;
      if (V2 > 3 && pk > 0) { const rr = xs / pk; if (rr > stallRatio) stallRatio = rr; }
      wingLift += cl * qa;
      sepSum += _sec.sep * s.area;
      areaW += s.area;
      if (_sec.sep > sepMax) sepMax = _sec.sep;
    }
  }

  // ---- fuselage, gear, misc and wave drag (point loads)
  const V = Vinf;
  if (V > 0.1) {
    const q = 0.5 * rho * V * V;
    const ivx = c.vbx / V, ivy = c.vby / V, ivz = c.vbz / V;
    const fu = cfg.fuselage;
    const cdw = waveDrag(M, cfg.wave);
    const dragArea = fu.dragArea + cfg.miscDragArea + cfg.gearDragArea * ctl.gearPos + cdw * ref.S + (cfg.speedbrakeArea || 0) * ctl.spoiler * (cfg.speedbrakeOnly ? 1 : 0);
    // drag opposes the air-relative velocity
    fx -= q * dragArea * ivx; fy -= q * dragArea * ivy; fz -= q * dragArea * ivz;
    // gear drag acts below the CG -> nose-down moment
    const gd = q * cfg.gearDragArea * ctl.gearPos, gy = cfg.gearDragY ?? -1;
    mx += gy * (-gd * ivz); mz -= gy * (-gd * ivx);
    // side force
    const sb = clamp(ivx, -1, 1);
    const side = -q * fu.sideArea * (fu.cyBeta * sb * Math.sqrt(1 - sb * sb + 1e-9) + sb * Math.abs(sb));
    fx += side;
    my += fu.zSide * side;   // side force ahead of CG (zSide<0) -> destabilising yaw
    // Munk-type destabilising pitch moment
    const al = Math.atan2(-c.vby, -c.vbz);
    mx += q * ref.S * ref.cbar * fu.cmAlpha * Math.sin(al) * Math.cos(al);
    // fuselage yaw moment (destabilising) + small body-rate damping
    my += q * ref.S * ref.b * fu.cnBeta * sb;
    const damp = 0.25 * rho * V * ref.S;
    mx -= damp * ref.cbar * ref.cbar * (fu.pitchDamp || 0.4) * c.wx;
    my -= damp * ref.b * ref.b * (fu.yawDamp || 0.01) * c.wy;
  }

  o.fx = fx; o.fy = fy; o.fz = fz; o.mx = mx; o.my = my; o.mz = mz;
  o.Bq = Bq; o.Bp = Bp; o.Br = Br;
  const qInf = 0.5 * rho * Math.max(V * V, 1);
  o.clWing = wingLift / (qInf * ref.S);
  o.sepWing = areaW > 0 ? sepSum / areaW : 0;
  o.sepMax = sepMax;
  o.stallRatio = stallRatio;
  o.phi = phi;
  return o;
}
