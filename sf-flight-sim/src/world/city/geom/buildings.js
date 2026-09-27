// Worker-side building geometry: extruded footprints with facade coordinates, flat roofs with
// parapets + rooftop clutter, pitched roofs (gabled/hipped/pyramidal/skillion/gambrel/mansard/
// round as the lower envelope of planes in the footprint's OBB frame; dome/onion as ring fans),
// multi-part buildings (minHeight), freeway bridge structures, LOD simplification.
// Self-contained factory (stringified into Web Workers) — no free references to module scope.

export function makeBuildings(core, earcut, C) {
  const S = C.S, K = C.K;
  const rnd = core.rnd;
  const W = core.makeBWriter();
  const jobs = core.jobs || (core.jobs = {});
  let terr = null;

  // ------------------------------------------------------------------ palettes (sRGB bytes)
  const PAL = [];
  PAL[S.HOUSE] = [[244, 242, 234], [240, 230, 206], [228, 216, 190], [188, 206, 220], [170, 192, 210], [238, 224, 166], [226, 196, 172], [196, 214, 226], [238, 214, 150], [202, 222, 206], [232, 190, 180],
    [198, 220, 198], [178, 202, 182], [236, 204, 198], [216, 206, 224], [206, 206, 202], [234, 208, 178], [150, 164, 176],
    [216, 198, 170], [250, 247, 240], [190, 178, 162], [226, 232, 236], [200, 186, 150], [174, 196, 196], [240, 236, 214]];
  PAL[S.HOUSE_SUB] = [[228, 216, 192], [216, 202, 178], [238, 232, 218], [192, 188, 178], [204, 192, 170], [172, 162, 152], [226, 220, 206], [186, 196, 204]];
  PAL[S.APT] = [[234, 228, 214], [222, 210, 188], [208, 198, 182], [192, 188, 182], [238, 234, 224], [216, 192, 162], [178, 162, 146], [202, 208, 210], [226, 214, 196], [196, 180, 160]];
  PAL[S.OFFICE_STONE] = [[208, 198, 178], [192, 188, 180], [170, 168, 162], [216, 208, 192], [152, 148, 142], [188, 162, 132], [124, 122, 120], [226, 220, 206]];
  PAL[S.RETAIL] = [[228, 220, 202], [212, 202, 186], [192, 182, 172], [238, 234, 224], [202, 172, 142], [180, 186, 190]];
  PAL[S.INDUSTRIAL] = [[178, 182, 184], [208, 208, 202], [192, 180, 158], [142, 152, 162], [162, 122, 98], [222, 218, 208], [196, 192, 180]];
  PAL[S.CIVIC] = [[216, 210, 198], [198, 192, 182], [228, 222, 210], [182, 174, 162]];
  PAL[S.PARKING] = [[178, 176, 170], [192, 190, 184], [166, 166, 162]];
  PAL[S.PLAIN] = [[192, 192, 188], [212, 210, 202], [172, 170, 162], [152, 158, 162], [200, 196, 186]];
  PAL[S.TOWER_RES] = [[228, 226, 220], [208, 206, 200], [192, 186, 174], [216, 208, 192], [182, 184, 186]];
  PAL[S.BRICK] = [[152, 80, 60], [136, 74, 56], [170, 102, 74], [122, 66, 50], [178, 122, 92], [146, 96, 78]];
  PAL[S.RIBBON] = [[228, 224, 214], [202, 200, 194], [216, 208, 190], [186, 188, 188]];
  PAL[S.CONCRETE] = [[180, 178, 172], [168, 166, 160]];
  PAL[S.TRANSPORT] = [[202, 206, 210], [180, 186, 192]];
  PAL[S.OFFICE_GLASS] = [[160, 168, 176], [128, 136, 146], [186, 188, 190], [104, 108, 114], [150, 146, 136]];

  let cr = 0, cg = 0, cb = 0; // current wall colour
  let rr = 0, rg = 0, rb = 0; // current roof colour

  function setWall(i, style, seed) {
    const B = core.D.b, wc = B.wallColor;
    if (wc[3 * i] || wc[3 * i + 1] || wc[3 * i + 2]) { cr = wc[3 * i]; cg = wc[3 * i + 1]; cb = wc[3 * i + 2]; return; }
    const pal = PAL[style] || PAL[S.APT];
    const c = pal[(rnd(seed, 3) * pal.length) | 0];
    const j = 0.93 + 0.12 * rnd(seed, 4);
    cr = Math.min(255, c[0] * j) | 0; cg = Math.min(255, c[1] * j) | 0; cb = Math.min(255, c[2] * j) | 0;
  }
  function setRoof(i, style, seed, pitched) {
    const rc = core.D.b.roofColor;
    let r = rc[3 * i], g = rc[3 * i + 1], b = rc[3 * i + 2];
    if (!(r || g || b)) {
      const t = rnd(seed, 5);
      if (pitched) { if (t < 0.45) { r = 92; g = 92; b = 94; } else if (t < 0.75) { r = 116; g = 96; b = 78; } else { r = 172; g = 96; b = 66; } }
      else if (t < 0.5) { r = 196; g = 194; b = 188; } else if (t < 0.8) { r = 150; g = 148; b = 144; } else { r = 214; g = 208; b = 196; }
    }
    rr = r; rg = g; rb = b;
  }

  function pickStyle(cls, H, area, seed, pitched) {
    const r = rnd(seed, 1);
    switch (cls) {
      case 1: return pitched ? S.HOUSE_SUB : S.HOUSE;
      case 2: return H >= 38 ? S.TOWER_RES : r < 0.12 ? S.BRICK : S.APT;
      case 3: return H >= 30 ? (r < 0.62 ? S.OFFICE_GLASS : S.OFFICE_STONE) : r < 0.5 ? S.OFFICE_STONE : r < 0.75 ? S.RIBBON : S.OFFICE_GLASS;
      case 4: return area > 4000 && H < 14 ? (r < 0.5 ? S.RETAIL : S.INDUSTRIAL) : S.RETAIL;
      case 5: return r < 0.3 ? S.BRICK : S.INDUSTRIAL;
      case 6: case 8: return S.CIVIC;
      case 17: return r < 0.3 ? S.BRICK : S.CIVIC;
      case 7: case 9: return r < 0.6 ? S.RIBBON : S.APT;
      case 10: return S.TRANSPORT;
      case 11: case 13: return S.PLAIN;
      case 12: return S.PARKING;
      case 14: return S.CONCRETE;
      case 15: return H >= 30 ? (r < 0.5 ? S.TOWER_RES : S.OFFICE_STONE) : S.APT;
      case 16: return r < 0.8 ? S.OFFICE_GLASS : S.OFFICE_STONE;
      default:
        if (H >= 45) return r < 0.55 ? S.OFFICE_GLASS : r < 0.8 ? S.OFFICE_STONE : S.TOWER_RES;
        if (H >= 16) return r < 0.45 ? S.APT : r < 0.72 ? S.OFFICE_STONE : r < 0.86 ? S.RIBBON : r < 0.94 ? S.OFFICE_GLASS : S.BRICK;
        if (area > 1800 && H < 14) return r < 0.7 ? S.INDUSTRIAL : S.RETAIL;
        if (H <= 13.5 && area < 450) return pitched ? S.HOUSE_SUB : S.HOUSE;
        return r < 0.62 ? S.APT : r < 0.85 ? S.RETAIL : S.BRICK;
    }
  }
  const FH = [3.2, 3.0, 3.0, 3.9, 3.8, 3.6, 5.5, 4.6, 3.0, 6.0, 3.0, 4.2, 3.8, 5.0, 5.0];

  // ------------------------------------------------------------------ scratch
  let ring = new Float64Array(2048);
  let en = new Float64Array(2048), el = new Float64Array(1024), sharp = new Uint8Array(1024);
  function loadRing(i) {
    const B = core.D.b, V = B.verts, s = B.ringStart[i], n0 = B.ringCount[i];
    if (ring.length < 2 * n0) ring = new Float64Array(2 * n0 + 64);
    let n = 0;
    for (let k = 0; k < n0; k++) {
      const x = V[2 * (s + k)], z = V[2 * (s + k) + 1];
      if (n > 0 && Math.abs(x - ring[2 * n - 2]) < 0.05 && Math.abs(z - ring[2 * n - 1]) < 0.05) continue;
      ring[2 * n] = x; ring[2 * n + 1] = z; n++;
    }
    if (n > 1 && Math.abs(ring[0] - ring[2 * n - 2]) < 0.05 && Math.abs(ring[1] - ring[2 * n - 1]) < 0.05) n--;
    return n;
  }

  // ------------------------------------------------------------------ emitters
  let lastTop = 0;
  /** Far format: shared bottom/top rings (flat shading from derivatives). */
  function emitFarWalls(p, n, yBot, tops, yTop, vBase, kind, r, g, b) {
    W.ensure(2 * n, 6 * n);
    const b0 = W.nv;
    for (let k = 0; k < n; k++) W.v(p[2 * k], yBot, p[2 * k + 1], 0, 0, 0, kind, 0, yBot - vBase, 0, r, g, b);
    const t0 = W.nv;
    for (let k = 0; k < n; k++) { const y = tops ? tops[k] : yTop; W.v(p[2 * k], y, p[2 * k + 1], 0, 0, 0, kind, 0, y - vBase, 0, r, g, b); }
    for (let i = 0; i < n; i++) {
      const j = i + 1 === n ? 0 : i + 1;
      const dx = p[2 * j] - p[2 * i], dz = p[2 * j + 1] - p[2 * i + 1];
      if (dx * dx + dz * dz < 4e-4) continue;
      W.t(b0 + i, t0 + j, b0 + j); W.t(b0 + i, t0 + i, t0 + j);
    }
    lastTop = t0;
  }
  function emitFlatShared(p, n, top) {
    const tri = earcut(p, n);
    W.ensure(0, tri.length);
    for (let t = 0; t < tri.length; t += 3) {
      const a = tri[t], bb = tri[t + 1], c = tri[t + 2];
      const cy = (p[2 * bb + 1] - p[2 * a + 1]) * (p[2 * c] - p[2 * a]) - (p[2 * bb] - p[2 * a]) * (p[2 * c + 1] - p[2 * a + 1]);
      if (cy > 0) W.t(top + a, top + bb, top + c); else W.t(top + a, top + c, top + bb);
    }
  }

  /** Walls of a ring. tops: per-vertex top y (or null → yTop). v = y − vBase. Smooth corners (<25°) share normals & u. */
  function emitWalls(p, n, yBot, tops, yTop, vBase, kind, r, g, b) {
    if (W.far) { emitFarWalls(p, n, yBot, tops, yTop, vBase, kind, r, g, b); return; }
    if (en.length < 2 * n) { en = new Float64Array(2 * n + 64); el = new Float64Array(n + 32); sharp = new Uint8Array(n + 32); }
    for (let i = 0; i < n; i++) {
      const j = i + 1 === n ? 0 : i + 1;
      const dx = p[2 * j] - p[2 * i], dz = p[2 * j + 1] - p[2 * i + 1];
      const l = Math.sqrt(dx * dx + dz * dz);
      el[i] = l;
      if (l > 1e-6) { en[2 * i] = dz / l; en[2 * i + 1] = -dx / l; } else { en[2 * i] = i ? en[2 * i - 2] : 1; en[2 * i + 1] = i ? en[2 * i - 1] : 0; }
    }
    let first = -1;
    for (let i = 0; i < n; i++) {
      const h = i === 0 ? n - 1 : i - 1;
      const d = en[2 * h] * en[2 * i] + en[2 * h + 1] * en[2 * i + 1];
      sharp[i] = d < 0.906 ? 1 : 0;
      if (sharp[i] && first < 0) first = i;
    }
    const s = first < 0 ? 0 : first;
    W.ensure(4 * n, 6 * n);
    let u = 0, runLen = 1;
    for (let k = 0; k < n; k++) {
      const i = (s + k) % n, j = i + 1 === n ? 0 : i + 1, h = i === 0 ? n - 1 : i - 1;
      if (k === 0 || sharp[i]) {
        u = 0; runLen = el[i];
        let m = j;
        while (m !== s && !sharp[m]) { runLen += el[m]; m = m + 1 === n ? 0 : m + 1; }
      }
      const l = el[i];
      if (l < 0.02) continue;
      let nax = en[2 * i], naz = en[2 * i + 1], nbx = nax, nbz = naz;
      if (!sharp[i]) { nax += en[2 * h]; naz += en[2 * h + 1]; const q = Math.hypot(nax, naz) || 1; nax /= q; naz /= q; }
      if (!sharp[j]) { nbx += en[2 * j]; nbz += en[2 * j + 1]; const q = Math.hypot(nbx, nbz) || 1; nbx /= q; nbz /= q; }
      const ta = tops ? tops[i] : yTop, tb = tops ? tops[j] : yTop;
      const xa = p[2 * i], za = p[2 * i + 1], xb = p[2 * j], zb = p[2 * j + 1];
      const a = W.v(xa, yBot, za, nax, 0, naz, kind, u, yBot - vBase, runLen, r, g, b);
      const bI = W.v(xb, yBot, zb, nbx, 0, nbz, kind, u + l, yBot - vBase, runLen, r, g, b);
      const c = W.v(xb, tb, zb, nbx, 0, nbz, kind, u + l, tb - vBase, runLen, r, g, b);
      const d = W.v(xa, ta, za, nax, 0, naz, kind, u, ta - vBase, runLen, r, g, b);
      W.t(a, c, bI); W.t(a, d, c);
      u += l;
    }
  }

  /** Horizontal polygon (roof / underside) */
  function emitFlat(p, n, y, vBase, kind, r, g, b, down) {
    const tri = earcut(p, n);
    if (!tri.length) return;
    W.ensure(n, tri.length);
    const v0 = W.nv;
    const ny = down ? -1 : 1;
    for (let k = 0; k < n; k++) W.v(p[2 * k], y, p[2 * k + 1], 0, ny, 0, kind, 0, y - vBase, 0, r, g, b);
    for (let t = 0; t < tri.length; t += 3) {
      const a = tri[t], bb = tri[t + 1], c = tri[t + 2];
      const cy = (p[2 * bb + 1] - p[2 * a + 1]) * (p[2 * c] - p[2 * a]) - (p[2 * bb] - p[2 * a]) * (p[2 * c + 1] - p[2 * a + 1]);
      if ((cy > 0) === !down) W.t(v0 + a, v0 + bb, v0 + c); else W.t(v0 + a, v0 + c, v0 + bb);
    }
  }

  /** Roof planes (a,b,c: h = a·s + b·t + c above the eave) in the OBB frame; null for fan shapes. */
  function roofPlanes(shape, o, R) {
    const hs = o.hs, ht = o.ht;
    switch (shape) {
      case 1: { const k = R / ht; return [0, -k, R, 0, k, R]; }
      case 2: { const k = R / ht; return [0, -k, R, 0, k, R, -k, 0, k * hs, k, 0, k * hs]; }
      case 3: { const ks = R / hs, kt = R / ht; return [0, -kt, R, 0, kt, R, -ks, 0, R, ks, 0, R]; }
      case 5: { const k = R / (2 * ht); return [0, k, R * 0.5]; }
      case 6: { const k1 = 1.75 * R / ht, k2 = 0.5 * R / ht; return [0, -k1, 1.75 * R, 0, k1, 1.75 * R, 0, -k2, R, 0, k2, R]; }
      case 7: { const d = Math.min(0.35 * ht, 3), k = R / d; return [0, -k, k * ht, 0, k, k * ht, -k, 0, k * hs, k, 0, k * hs, 0, 0, R]; }
      case 8: {
        const out = [];
        const angs = [0, 0.38, 0.73, 1.05, 1.33];
        for (const th of angs) {
          const t0 = ht * Math.sin(th), h0 = R * Math.cos(th), m = -(R / ht) * Math.tan(th);
          out.push(0, m, h0 - m * t0);
          if (th > 0) out.push(0, -m, h0 - m * t0);
        }
        return out;
      }
      default: return null;
    }
  }

  const _st = [], _aug = [], _augXZ = [], _tops = [], _lams = [];
  function evalMin(pl, np, s, t) {
    let m = Infinity;
    for (let k = 0; k < np; k++) { const h = pl[3 * k] * s + pl[3 * k + 1] * t + pl[3 * k + 2]; if (h < m) m = h; }
    return m;
  }

  function emitPitched(p, n, o, eaveY, vBase, R, shape, yBot, wallKind, roofKind) {
    const pl = roofPlanes(shape, o, R);
    if (!pl) return false;
    const np = pl.length / 3;
    const tx = -o.sz, tz = o.sx;
    _st.length = 0;
    for (let k = 0; k < n; k++) {
      const dx = p[2 * k] - o.cx, dz = p[2 * k + 1] - o.cz;
      _st.push(dx * o.sx + dz * o.sz, dx * tx + dz * tz);
    }
    _aug.length = 0; _augXZ.length = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const si = _st[2 * i], ti = _st[2 * i + 1], sj = _st[2 * j], tj = _st[2 * j + 1];
      _aug.push(si, ti); _augXZ.push(p[2 * i], p[2 * i + 1]);
      _lams.length = 0;
      for (let a = 0; a < np; a++) {
        for (let b = a + 1; b < np; b++) {
          const di = (pl[3 * a] - pl[3 * b]) * si + (pl[3 * a + 1] - pl[3 * b + 1]) * ti + (pl[3 * a + 2] - pl[3 * b + 2]);
          const dj = (pl[3 * a] - pl[3 * b]) * sj + (pl[3 * a + 1] - pl[3 * b + 1]) * tj + (pl[3 * a + 2] - pl[3 * b + 2]);
          if (di * dj < 0) { const lam = di / (di - dj); if (lam > 1e-3 && lam < 1 - 1e-3) _lams.push(lam); }
        }
      }
      if (_lams.length) {
        _lams.sort((x, y) => x - y);
        for (const lam of _lams) {
          _aug.push(si + (sj - si) * lam, ti + (tj - ti) * lam);
          _augXZ.push(p[2 * i] + (p[2 * j] - p[2 * i]) * lam, p[2 * i + 1] + (p[2 * j + 1] - p[2 * i + 1]) * lam);
        }
      }
    }
    const m = _aug.length >> 1;
    _tops.length = m;
    for (let k = 0; k < m; k++) _tops[k] = eaveY + Math.max(0, evalMin(pl, np, _aug[2 * k], _aug[2 * k + 1]));
    emitWalls(_augXZ, m, yBot, _tops, 0, vBase, wallKind, cr, cg, cb);
    // roof faces: region of each plane = ring ∩ {P_k <= P_j}
    for (let k = 0; k < np; k++) {
      let poly = _aug.slice(0);
      for (let j = 0; j < np && poly.length >= 6; j++) {
        if (j === k) continue;
        poly = core.clipHalf(poly, pl[3 * k] - pl[3 * j], pl[3 * k + 1] - pl[3 * j + 1], pl[3 * k + 2] - pl[3 * j + 2]);
      }
      if (poly.length < 6) continue;
      const pn = poly.length >> 1;
      const tri = earcut(poly, pn);
      if (!tri.length) continue;
      const a = pl[3 * k], b = pl[3 * k + 1], c = pl[3 * k + 2];
      const gx = a * o.sx + b * tx, gz = a * o.sz + b * tz;
      const nl = Math.hypot(gx, 1, gz);
      W.ensure(pn, tri.length);
      const v0 = W.nv;
      for (let q = 0; q < pn; q++) {
        const s = poly[2 * q], t = poly[2 * q + 1];
        const x = o.cx + s * o.sx + t * tx, z = o.cz + s * o.sz + t * tz;
        const y = eaveY + Math.max(0, a * s + b * t + c);
        W.v(x, y, z, -gx / nl, 1 / nl, -gz / nl, roofKind, s, y - vBase, t, rr, rg, rb);
      }
      for (let q = 0; q < tri.length; q += 3) {
        const i0 = tri[q], i1 = tri[q + 1], i2 = tri[q + 2];
        const s0 = poly[2 * i0], t0 = poly[2 * i0 + 1];
        const x0 = o.cx + s0 * o.sx + t0 * tx, z0 = o.cz + s0 * o.sz + t0 * tz;
        const x1 = o.cx + poly[2 * i1] * o.sx + poly[2 * i1 + 1] * tx, z1 = o.cz + poly[2 * i1] * o.sz + poly[2 * i1 + 1] * tz;
        const x2 = o.cx + poly[2 * i2] * o.sx + poly[2 * i2 + 1] * tx, z2 = o.cz + poly[2 * i2] * o.sz + poly[2 * i2 + 1] * tz;
        const cy = (z1 - z0) * (x2 - x0) - (x1 - x0) * (z2 - z0);
        if (cy > 0) W.t(v0 + i0, v0 + i1, v0 + i2); else W.t(v0 + i0, v0 + i2, v0 + i1);
      }
    }
    return true;
  }

  /** Dome / onion: scaled rings toward the centroid (star-shaped footprints). */
  function emitDome(p, n, eaveY, vBase, R, onion, roofKind) {
    let cx = 0, cz = 0;
    for (let k = 0; k < n; k++) { cx += p[2 * k]; cz += p[2 * k + 1]; }
    cx /= n; cz /= n;
    const sc = onion ? [1, 1.12, 1.05, 0.75, 0.35, 0] : [1, 0.924, 0.707, 0.383, 0];
    const hh = onion ? [0, 0.2, 0.45, 0.7, 0.9, 1] : [0, 0.383, 0.707, 0.924, 1];
    W.ensure(4 * n * sc.length, 6 * n * sc.length);
    for (let L = 0; L + 1 < sc.length; L++) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const ax = cx + (p[2 * i] - cx) * sc[L], az = cz + (p[2 * i + 1] - cz) * sc[L], ay = eaveY + R * hh[L];
        const bx = cx + (p[2 * j] - cx) * sc[L], bz = cz + (p[2 * j + 1] - cz) * sc[L];
        const dx = cx + (p[2 * i] - cx) * sc[L + 1], dz = cz + (p[2 * i + 1] - cz) * sc[L + 1], dy = eaveY + R * hh[L + 1];
        const ex = cx + (p[2 * j] - cx) * sc[L + 1], ez = cz + (p[2 * j + 1] - cz) * sc[L + 1];
        // normal from (b - a) x (d - a), flipped outward/up
        const ux = bx - ax, uz = bz - az, vx = dx - ax, vy = dy - ay, vz = dz - az;
        let nx = 0 * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - 0 * vx;
        if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
        const a = W.v(ax, ay, az, nx, ny, nz, roofKind, 0, ay - vBase, 0, rr, rg, rb);
        const b = W.v(bx, ay, bz, nx, ny, nz, roofKind, 0, ay - vBase, 0, rr, rg, rb);
        const e = W.v(ex, dy, ez, nx, ny, nz, roofKind, 0, dy - vBase, 0, rr, rg, rb);
        const d = W.v(dx, dy, dz, nx, ny, nz, roofKind, 0, dy - vBase, 0, rr, rg, rb);
        // front face must point along n: (b-a)x(e-a) has +y for CCW-from-above rings → check
        const cy = (bz - az) * (ex - ax) - (bx - ax) * (ez - az);
        if (cy > 0 || (Math.abs(cy) < 1e-9 && ny >= 0)) { W.t(a, b, e); W.t(a, e, d); } else { W.t(a, e, b); W.t(a, d, e); }
      }
    }
  }

  function emitBoxRing(r4, y0, y1, kind, r, g, b) {
    emitWalls(r4, 4, y0, null, y1, y0, kind, r, g, b);
    emitFlat(r4, 4, y1, y0, kind, r, g, b, false);
  }

  function emitTank(x, z, y0, rad, h, seed) {
    const N = 8, r8 = new Float64Array(2 * N);
    for (let k = 0; k < N; k++) { const a = (k / N) * Math.PI * 2; r8[2 * k] = x + Math.cos(a) * rad; r8[2 * k + 1] = z + Math.sin(a) * rad; }
    // CCW check: cos/sin with +a gives positive area in (x,z) math frame
    const wood = rnd(seed, 77) < 0.6;
    const r = wood ? 120 : 170, g = wood ? 92 : 170, b = wood ? 70 : 168;
    emitWalls(r8, N, y0, null, y0 + h, y0, K.TANK, r, g, b);
    // conical cap
    W.ensure(N * 3, N * 3);
    const top = y0 + h, apex = top + rad * 0.55;
    for (let k = 0; k < N; k++) {
      const j = (k + 1) % N;
      const mx = (r8[2 * k] + r8[2 * j]) * 0.5 - x, mz = (r8[2 * k + 1] + r8[2 * j + 1]) * 0.5 - z;
      const ml = Math.hypot(mx, mz) || 1;
      const nx = mx / ml * 0.5, nz = mz / ml * 0.5, ny = 0.87;
      const a = W.v(r8[2 * k], top, r8[2 * k + 1], nx, ny, nz, K.TANK, 0, h, 0, r * 0.8, g * 0.8, b * 0.8);
      const bI = W.v(r8[2 * j], top, r8[2 * j + 1], nx, ny, nz, K.TANK, 0, h, 0, r * 0.8, g * 0.8, b * 0.8);
      const c = W.v(x, apex, z, nx, ny, nz, K.TANK, 0, h + rad * 0.55, 0, r * 0.8, g * 0.8, b * 0.8);
      W.t(a, c, bI);
    }
  }

  function boxFits(p, n, o, s, t, hw, hd) {
    const tx = -o.sz, tz = o.sx;
    for (let k = 0; k < 4; k++) {
      const ss = s + (k & 1 ? hw : -hw), tt = t + (k & 2 ? hd : -hd);
      const x = o.cx + ss * o.sx + tt * tx, z = o.cz + ss * o.sz + tt * tz;
      if (!core.pipFlat(x, z, p, n)) return false;
    }
    return true;
  }

  function clutter(p, n, o, yRoof, area, height, style, seed) {
    const cnt = Math.min(7, 1 + Math.floor(area / 420 + rnd(seed, 30) * 2));
    for (let k = 0; k < cnt; k++) {
      for (let tr = 0; tr < 5; tr++) {
        const q = seed * 31 + k * 7 + tr * 131;
        const hw = 0.6 + 1.4 * rnd(q, 1), hd = 0.6 + 1.6 * rnd(q, 2), h = 0.8 + 1.3 * rnd(q, 3);
        if (o.hs < hw + 1 || o.ht < hd + 1) break;
        const s = (rnd(q, 4) * 2 - 1) * (o.hs - hw - 0.8), t = (rnd(q, 5) * 2 - 1) * (o.ht - hd - 0.8);
        if (!boxFits(p, n, o, s, t, hw + 0.4, hd + 0.4)) continue;
        const r4 = core.obbRing({ cx: o.cx + s * o.sx - t * o.sz, cz: o.cz + s * o.sz + t * o.sx, sx: o.sx, sz: o.sz, hs: hw, ht: hd });
        const c = 180 + (rnd(q, 6) * 50) | 0;
        emitBoxRing(r4, yRoof, yRoof + h, K.HVAC, c, c, c - 4);
        break;
      }
    }
    if (height > 17 && area > 220) {
      const hw = Math.min(2.6, o.hs * 0.3), hd = Math.min(2.0, o.ht * 0.3);
      const s = (rnd(seed, 40) - 0.5) * o.hs * 0.5, t = (rnd(seed, 41) - 0.5) * o.ht * 0.5;
      if (boxFits(p, n, o, s, t, hw, hd)) {
        const r4 = core.obbRing({ cx: o.cx + s * o.sx - t * o.sz, cz: o.cz + s * o.sz + t * o.sx, sx: o.sx, sz: o.sz, hs: hw, ht: hd });
        emitBoxRing(r4, yRoof, yRoof + 3.2, K.BULKHEAD, cr, cg, cb);
      }
    }
    if ((style === S.OFFICE_STONE || style === S.BRICK || style === S.APT) && height > 18 && height < 90 && area > 250 && rnd(seed, 50) < 0.22) {
      const s = (rnd(seed, 51) - 0.5) * o.hs, t = (rnd(seed, 52) - 0.5) * o.ht;
      if (boxFits(p, n, o, s, t, 2.8, 2.8)) {
        const x = o.cx + s * o.sx - t * o.sz, z = o.cz + s * o.sz + t * o.sx;
        emitTank(x, z, yRoof + 1.6, 2.2, 3.8, seed);
        const r4 = core.obbRing({ cx: x, cz: z, sx: o.sx, sz: o.sz, hs: 1.6, ht: 1.6 });
        emitBoxRing(r4, yRoof, yRoof + 1.6, K.HVAC, 90, 88, 86);
      }
    }
  }

  function emitParapetRoof(p, n, yTop, vBase, par, area) {
    const ins = core.insetRing(p, n, 0.32);
    const ia = core.areaFlat(ins, n);
    if (!(ia > 0.55 * area)) { emitFlat(p, n, yTop, vBase, K.ROOF_FLAT, rr, rg, rb, false); return yTop; }
    const yRoof = yTop - par;
    emitFlat(ins, n, yRoof, vBase, K.ROOF_FLAT, rr, rg, rb, false);
    const rev = new Float64Array(2 * n);
    for (let k = 0; k < n; k++) { rev[2 * k] = ins[2 * (n - 1 - k)]; rev[2 * k + 1] = ins[2 * (n - 1 - k) + 1]; }
    emitWalls(rev, n, yRoof, null, yTop, vBase, K.CAP, cr, cg, cb);
    return yRoof;
  }

  // ------------------------------------------------------------------ one building
  const stats = { buildings: 0 };
  function building(i, lod) {
    const B = core.D.b;
    let n = loadRing(i);
    if (n < 3) return;
    let p = ring;
    const area = core.areaFlat(p, n);
    if (!(area > 3)) return;
    const baseY = B.baseY[i];
    let height = B.height[i];
    if (!(height > 0.5)) height = 6;
    const minH = B.minHeight[i] > 0.3 && B.minHeight[i] < height - 0.5 ? B.minHeight[i] : 0;
    let shape = B.roofShape[i], R = B.roofHeight[i];
    const seed = core.hashU(i * 2654435761 + 7919) & 0x7fff;
    if (lod === 3 && height < 15 && area < 2500) return;
    if (lod === 2 && height < 4.5 && area < 70) return;
    let o = null;
    if (lod === 1 && n > 4) {
      if (area < 170 && !shape) { o = core.obb(p, n); p = core.obbRing(o); n = 4; }
      else { const r = core.simplifyRing(p, n, 1.0); if (r) { p = r.p; n = r.n; } }
    }
    else if (lod >= 2) {
      if (area < (lod === 2 ? 400 : 1500) || n > 80) { o = core.obb(p, n); p = core.obbRing(o); n = 4; }
      else if (n > 4) { const r = core.simplifyRing(p, n, lod === 2 ? 1.5 : 3); if (r) { p = r.p; n = r.n; } }
    }
    if (shape === 4 || shape === 9) { if (!(R > 0.5)) R = Math.min(height * 0.4, Math.sqrt(area / Math.PI)); }
    else if (shape) {
      if (!o) o = core.obb(p, n);
      if (!(R > 0.3)) R = Math.max(1, Math.min(o.ht * 0.7, height * 0.45));
    }
    if (lod >= 2 && shape) { height -= R * 0.5; shape = 0; R = 0; }
    if (R > height * 0.85) R = height * 0.85;
    if (minH > 0 && R > height - minH - 0.5) R = Math.max(0, height - minH - 0.5);
    const style = pickStyle(B.cls[i], height, area, seed, shape !== 0);
    setWall(i, style, seed);
    setRoof(i, style, seed, shape !== 0);
    W.rr = rr; W.rg = rg; W.rb = rb;
    const wallTop = shape ? height - R : height;
    const lv = B.levels[i];
    let fh = lv > 0 ? (wallTop - (style === S.RETAIL || style === S.OFFICE_GLASS || style === S.OFFICE_STONE ? 1 : 0)) / lv : FH[style] || 3.2;
    if (style === S.HOUSE || style === S.HOUSE_SUB) fh = Math.min(fh, 3.6);
    fh = fh < 2.6 ? 2.6 : fh > 6 ? 6 : fh;
    W.seed = seed; W.fh = Math.round((fh / 8) * 255); W.H = wallTop;
    let yBot;
    if (minH > 0) yBot = baseY + minH;
    else {
      let tmin = baseY;
      if (terr) for (let k = 0; k < n; k++) { const h = terr(p[2 * k], p[2 * k + 1]); if (h < tmin) tmin = h; }
      yBot = Math.min(baseY, tmin) - 1.5;
    }
    const yTop = baseY + height;
    const pitchedKind = rr > rg * 1.25 && rr > rb * 1.4 ? K.ROOF_TILE : K.ROOF_PITCH;
    if (shape === 4 || shape === 9) {
      emitWalls(p, n, yBot, null, yTop - R, baseY, style, cr, cg, cb);
      emitDome(p, n, yTop - R, baseY, R, shape === 9, pitchedKind);
    } else if (shape && emitPitched(p, n, o, yTop - R, baseY, R, shape, yBot, style, pitchedKind)) {
      // done
    } else if (W.far) {
      emitFarWalls(p, n, yBot, null, yTop, baseY, style, cr, cg, cb);
      emitFlatShared(p, n, lastTop);
    } else {
      emitWalls(p, n, yBot, null, yTop, baseY, style, cr, cg, cb);
      const isHouse = style === S.HOUSE || style === S.HOUSE_SUB;
      const par = lod === 0 && !isHouse && area >= 100 && height >= 6 ? (height > 30 ? 1.1 : 0.8) : 0;
      let yRoof = yTop;
      if (par > 0) yRoof = emitParapetRoof(p, n, yTop, baseY, par, area);
      else emitFlat(p, n, yTop, baseY, K.ROOF_FLAT, rr, rg, rb, false);
      if (lod === 0 && !isHouse && area >= 140 && height >= 7 && style !== S.PARKING) {
        if (!o) o = core.obb(p, n);
        clutter(p, n, o, yRoof, area, height, style, seed);
      }
    }
    if (minH > 3 && lod <= 1) emitFlat(p, n, yBot, baseY, K.CAP, cr, cg, cb, true);
    stats.buildings++;
  }

  // ------------------------------------------------------------------ bridge structures
  const _fr = [];
  /** per-point miter frames of a polyline: returns flat [lx, lz, scale] per point */
  function frames(P, s, n) {
    _fr.length = 0;
    for (let k = 0; k < n; k++) {
      const a = k > 0 ? k - 1 : k, b = k < n - 1 ? k + 1 : k;
      let t1x = 0, t1z = 0, t2x = 0, t2z = 0;
      if (k > 0) { t1x = P[3 * (s + k)] - P[3 * (s + k - 1)]; t1z = P[3 * (s + k) + 2] - P[3 * (s + k - 1) + 2]; const l = Math.hypot(t1x, t1z) || 1; t1x /= l; t1z /= l; }
      if (k < n - 1) { t2x = P[3 * (s + k + 1)] - P[3 * (s + k)]; t2z = P[3 * (s + k + 1) + 2] - P[3 * (s + k) + 2]; const l = Math.hypot(t2x, t2z) || 1; t2x /= l; t2z /= l; }
      if (a === k) { t1x = t2x; t1z = t2z; } if (b === k) { t2x = t1x; t2z = t1z; }
      let tx = t1x + t2x, tz = t1z + t2z;
      const tl = Math.hypot(tx, tz);
      if (tl < 1e-4) { tx = t2x; tz = t2z; } else { tx /= tl; tz /= tl; }
      const cosh = Math.max(0.5, tx * t2x + tz * t2z);
      _fr.push(-tz, tx, 1 / cosh); // left lateral (x,z) and miter scale
    }
    return _fr;
  }

  let stamp = null;
  let stampId = 1;
  function bridges(x0, z0, size, lod) {
    const D = core.D, R = D.r;
    if (!R || !D.rIdx) return;
    if (!stamp || stamp.length < R.count) stamp = new Uint32Array(R.count);
    stampId++;
    const REG = core.REG, CH = C.CHUNK;
    const c0 = Math.floor((x0 - REG.minX) / CH), r0 = Math.floor((z0 - REG.minZ) / CH), m = Math.round(size / CH);
    const P = R.pts;
    const saveH = W.H, saveFh = W.fh;
    W.H = 0; W.fh = 100;
    for (let rr0 = r0; rr0 < r0 + m; rr0++) {
      for (let cc = c0; cc < c0 + m; cc++) {
        if (cc < 0 || rr0 < 0 || cc >= REG.cols || rr0 >= REG.rows) continue;
        const ci = rr0 * REG.cols + cc;
        for (let q = D.rIdx.start[ci]; q < D.rIdx.start[ci + 1]; q++) {
          const ri = D.rIdx.items[q];
          if (stamp[ri] === stampId) continue;
          stamp[ri] = stampId;
          const fl = R.flags[ri], cls = R.cls[ri];
          if (!(fl & 1) || (fl & 2)) continue;
          if (cls === 8 || cls === 9 || cls === 12 || cls === 13) continue;
          if (lod >= 2 && cls > 2 && cls !== 10) continue;
          const s = R.start[ri], n = R.npts[ri];
          if (n < 2) continue;
          const fr = frames(P, s, n);
          const hwIn = Math.max(1.5, R.width[ri] * 0.5), hwOut = hwIn + 0.45, hw = hwOut;
          const th = cls <= 2 ? 1.6 : 1.1;
          W.seed = ri & 0x7fff;
          let acc = 0;
          for (let k = 0; k + 1 < n; k++) {
            const ax = P[3 * (s + k)], ay = P[3 * (s + k) + 1], az = P[3 * (s + k) + 2];
            const bx = P[3 * (s + k + 1)], by = P[3 * (s + k + 1) + 1], bz = P[3 * (s + k + 1) + 2];
            const segL = Math.hypot(bx - ax, bz - az);
            const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
            const inside = mx >= x0 && mx < x0 + size && mz >= z0 && mz < z0 + size;
            if (!inside || core.inZone(mx, mz)) { acc += segL; continue; }
            const sa = fr[3 * k + 2], sb = fr[3 * (k + 1) + 2];
            const Lax = fr[3 * k], Laz = fr[3 * k + 1], Lbx = fr[3 * (k + 1)], Lbz = fr[3 * (k + 1) + 1];
            for (let side = -1; side <= 1; side += 2) {
              const oA = side * sa, oB = side * sb;
              const oax = ax + Lax * hwOut * oA, oaz = az + Laz * hwOut * oA, obx = bx + Lbx * hwOut * oB, obz = bz + Lbz * hwOut * oB;
              const iax = ax + Lax * hwIn * oA, iaz = az + Laz * hwIn * oA, ibx = bx + Lbx * hwIn * oB, ibz = bz + Lbz * hwIn * oB;
              if (side < 0) {
                quadWall(oax, oaz, obx, obz, ay - th, by - th, ay + 0.95, by + 0.95, K.BRIDGE_SIDE);
                quadWall(ibx, ibz, iax, iaz, by, ay, by + 0.95, ay + 0.95, K.BRIDGE_SIDE);
              } else {
                quadWall(obx, obz, oax, oaz, by - th, ay - th, by + 0.95, ay + 0.95, K.BRIDGE_SIDE);
                quadWall(iax, iaz, ibx, ibz, ay, by, ay + 0.95, by + 0.95, K.BRIDGE_SIDE);
              }
              upQuad(oax, ay + 0.95, oaz, obx, by + 0.95, obz, ibx, by + 0.95, ibz, iax, ay + 0.95, iaz, 1);
            }
            const lax = Lax * hwOut * sa, laz = Laz * hwOut * sa, lbx = Lbx * hwOut * sb, lbz = Lbz * hwOut * sb;
            upQuad(ax + lax, ay - th, az + laz, bx + lbx, by - th, bz + lbz, bx - lbx, by - th, bz - lbz, ax - lax, ay - th, az - laz, -1);
            // piers every ~38 m
            const next = acc + segL;
            const spacing = 38;
            for (let d = Math.ceil(acc / spacing) * spacing; d < next; d += spacing) {
              const f = (d - acc) / segL;
              const px = ax + (bx - ax) * f, pz = az + (bz - az) * f, py = ay + (by - ay) * f - th;
              const g = terr ? terr(px, pz) : 0;
              if (py - g < 3) continue;
              const dx = (bx - ax) / (segL || 1), dz = (bz - az) / (segL || 1);
              const cols = hw > 8 ? 2 : 1;
              for (let cI = 0; cI < cols; cI++) {
                const off = cols === 1 ? 0 : (cI ? 1 : -1) * hw * 0.45;
                const cx = px - dz * off, cz = pz + dx * off;
                const r4 = core.obbRing({ cx, cz, sx: dx, sz: dz, hs: 0.9, ht: cols === 1 ? Math.min(hw * 0.6, 3) : 1.0 });
                emitWalls(r4, 4, Math.min(g, 0) - 2, null, py, py - 20, K.BRIDGE_SIDE, 160, 158, 152);
              }
            }
            acc = next;
          }
        }
      }
    }
    W.H = saveH; W.fh = saveFh;
  }
  /** horizontal-ish quad a,b,c,d facing up (dir=1) or down (dir=-1) */
  function upQuad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, dir) {
    W.ensure(4, 6);
    const col = dir > 0 ? 176 : 150;
    const a = W.v(ax, ay, az, 0, dir, 0, K.BRIDGE_SIDE, 0, 0, 0, col, col - 2, col - 8);
    const b = W.v(bx, by, bz, 0, dir, 0, K.BRIDGE_SIDE, 0, 0, 0, col, col - 2, col - 8);
    const c = W.v(cx, cy, cz, 0, dir, 0, K.BRIDGE_SIDE, 0, 0, 0, col, col - 2, col - 8);
    const d = W.v(dx, dy, dz, 0, dir, 0, K.BRIDGE_SIDE, 0, 0, 0, col, col - 2, col - 8);
    const cr = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    if ((cr > 0) === (dir > 0)) { W.t(a, b, c); W.t(a, c, d); } else { W.t(a, c, b); W.t(a, d, c); }
  }
  /** vertical quad from (x1,z1)→(x2,z2) (outward = right of direction), bottoms y1b,y2b, tops y1t,y2t */
  function quadWall(x1, z1, x2, z2, y1b, y2b, y1t, y2t, kind) {
    const dx = x2 - x1, dz = z2 - z1, l = Math.hypot(dx, dz);
    if (l < 0.01) return;
    const nx = dz / l, nz = -dx / l;
    W.ensure(4, 6);
    const a = W.v(x1, y1b, z1, nx, 0, nz, kind, 0, 0, l, 176, 174, 168);
    const b = W.v(x2, y2b, z2, nx, 0, nz, kind, l, 0, l, 176, 174, 168);
    const c = W.v(x2, y2t, z2, nx, 0, nz, kind, l, y2t - y2b, l, 176, 174, 168);
    const d = W.v(x1, y1t, z1, nx, 0, nz, kind, 0, y1t - y1b, l, 176, 174, 168);
    W.t(a, c, b); W.t(a, d, c);
  }

  // ------------------------------------------------------------------ jobs
  function transfer(g) { return g ? [g.pos.buffer, g.fac.buffer, g.col.buffer, g.idx.buffer].concat(g.nrm ? [g.nrm.buffer] : []) : []; }

  /** job = { lod 0..3, x0, z0, size, q, terr } */
  jobs.bld = function (job) {
    const D = core.D, B = D.b;
    terr = core.makeSampler(job.terr);
    const { lod, x0, z0, size, q } = job;
    const REG = core.REG, CH = C.CHUNK;
    const c0 = Math.floor((x0 - REG.minX) / CH), r0 = Math.floor((z0 - REG.minZ) / CH), m = Math.round(size / CH);
    let cnt = 0;
    for (let r = r0; r < r0 + m; r++) for (let c = c0; c < c0 + m; c++) {
      if (c < 0 || r < 0 || c >= REG.cols || r >= REG.rows) continue;
      const ci = r * REG.cols + c; cnt += D.bIdx.start[ci + 1] - D.bIdx.start[ci];
    }
    const per = lod === 0 ? 60 : lod === 1 ? 14 : 9;
    W.reset(q, x0 + size / 2, z0 + size / 2, Math.max(4096, cnt * per), Math.max(8192, cnt * per * 1.6), lod >= 1);
    stats.buildings = 0;
    if (B) {
      for (let r = r0; r < r0 + m; r++) for (let c = c0; c < c0 + m; c++) {
        if (c < 0 || r < 0 || c >= REG.cols || r >= REG.rows) continue;
        const ci = r * REG.cols + c;
        for (let k = D.bIdx.start[ci]; k < D.bIdx.start[ci + 1]; k++) building(D.bIdx.items[k], lod);
      }
    }
    if (lod <= 2) bridges(x0, z0, size, lod);
    const geo = W.finish();
    terr = null;
    return { result: { geo, buildings: stats.buildings }, transfer: transfer(geo) };
  };

  /** Skyline: every tall building (full detail), grouped per tile. Also aviation light positions. */
  jobs.sky = function (job) {
    const D = core.D, B = D.b;
    const groups = new Map();
    for (const i of D.sky) {
      const key = Math.floor((B.cx[i] + 18000) / (2 * C.TILE)) + ',' + Math.floor((B.cz[i] + 18000) / (2 * C.TILE));
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(i);
    }
    const out = [], tr = [], lights = [];
    for (const [key, list] of groups) {
      const [tc, trr] = key.split(',').map(Number);
      const x0 = -18000 + tc * 2 * C.TILE, z0 = -18000 + trr * 2 * C.TILE;
      W.reset(job.q, x0 + C.TILE, z0 + C.TILE, list.length * 400, list.length * 800, false);
      for (const i of list) {
        building(i, 0);
        const top = B.baseY[i] + B.height[i];
        if (B.height[i] >= 70) {
          lights.push(B.cx[i], top + 1.5, B.cz[i], B.height[i]);
          if (B.height[i] >= 150) lights.push(B.cx[i], B.baseY[i] + B.height[i] * 0.55, B.cz[i], -B.height[i]);
        }
      }
      const geo = W.finish();
      if (geo) { out.push({ key, x0, z0, geo, count: list.length }); tr.push(...transfer(geo)); }
    }
    const L = new Float32Array(lights);
    tr.push(L.buffer);
    return { result: { groups: out, lights: L }, transfer: tr };
  };

  /** Pier decks over the water: deck + dark skirt down into the water, grouped per tile. job = { piers: [{poly: flat x,z, y}], q } */
  jobs.piers = function (job) {
    const groups = new Map();
    for (const p of job.piers) {
      let cx = 0, cz = 0; const n = p.poly.length >> 1;
      for (let k = 0; k < n; k++) { cx += p.poly[2 * k]; cz += p.poly[2 * k + 1]; }
      const key = Math.floor((cx / n + 18000) / (2 * C.TILE)) + ',' + Math.floor((cz / n + 18000) / (2 * C.TILE));
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p);
    }
    const out = [], tr = [];
    for (const [key, list] of groups) {
      const [tc, trr] = key.split(',').map(Number);
      const x0 = -18000 + tc * 2 * C.TILE, z0 = -18000 + trr * 2 * C.TILE;
      W.reset(job.q, x0 + C.TILE, z0 + C.TILE, list.length * 64, list.length * 128, false);
      for (const p of list) {
        let poly = Float64Array.from(p.poly), n = poly.length >> 1;
        if (n < 3) continue;
        if (core.areaFlat(poly, n) < 0) {
          const r = new Float64Array(2 * n);
          for (let k = 0; k < n; k++) { r[2 * k] = poly[2 * (n - 1 - k)]; r[2 * k + 1] = poly[2 * (n - 1 - k) + 1]; }
          poly = r;
        }
        const y = Math.max(0.8, p.y || 2.5);
        W.seed = core.hashU(n * 131 + ((poly[0] * 10) | 0)) & 0x7fff; W.H = 0; W.fh = 100;
        emitWalls(poly, n, -3, null, y, y - 1.2, K.BRIDGE_SIDE, 84, 80, 74);
        emitFlat(poly, n, y, y, K.DECK, 120, 104, 88, false);
      }
      const geo = W.finish();
      if (geo) { out.push({ key, geo }); tr.push(...transfer(geo)); }
    }
    return { result: { groups: out }, transfer: tr };
  };

  return jobs;
}
