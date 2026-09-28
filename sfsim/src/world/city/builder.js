// D — city geometry builder. SELF-CONTAINED (no imports, no outer references): the factory is stringified
// into a Web Worker (see workers.js) and also runs on the main thread as a time-sliced fallback.
//
//   const B = cityBuilderFactory(earcut);  B.buildNode(req) -> { geo, lights, trees, stats, ... } (+ transfer list)
//
// req = { id, mode: 'near'|'mid'|'far', ox, oz, tiles: [{ i, j, x0, z0, B, T, L }], excl, hmap, mask, opts }
// Vertex format (node-relative positions, see materials.js):
//   position f32x3 | normal i8x3 (normalized) | aWall f32x4 (u along edge m, h above ground m, hTop m, edge length m)
//   aPrm u8x4 (floorH*16, facade style, kind 0 wall / 1 roof / 2 blank party wall, flags) | aCol u8x4 (sRGB rgb, seed)
export function cityBuilderFactory(earcut) {
  // default floor height per facade style (A2 enum facadeStyle; mirrors materials.js STYLE table)
  const FLOOR_H = [3.2, 3.6, 3.0, 3.9, 3.8, 3.4, 4.2, 5.0, 5.0, 3.0, 3.0, 3.3, 5.0, 7.0, 3.8, 3.0, 2.8, 3.4];
  // roofShape enum: flat gabled hipped pyramidal dome skillion gambrel mansard half_hipped onion round cone
  const R_FLAT = 0, R_GABLE = 1, R_HIP = 2, R_PYR = 3, R_DOME = 4, R_SKILL = 5, R_GAMBREL = 6, R_MANSARD = 7, R_HALFHIP = 8, R_ONION = 9, R_ROUND = 10, R_CONE = 11;
  const F_OUTLINE = 8, F_ELEVATED = 64;

  function hash(n) { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; }
  function hash2(a, b) { return hash((Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663)) | 0); }

  // ------------------------------------------------------------------ growable output
  function makeOut(capV, capI) {
    return { pos: new Float32Array(capV * 3), nrm: new Int8Array(capV * 3), wall: new Float32Array(capV * 4), prm: new Uint8Array(capV * 4),
      col: new Uint8Array(capV * 4), idx: new Uint32Array(capI), nv: 0, ni: 0, capV, capI };
  }
  function grow(o, nv, ni) {
    if (o.nv + nv > o.capV) {
      const c = Math.max(o.capV * 2, o.nv + nv + 1024);
      const g = (a, k, T) => { const b = new T(c * k); b.set(a.subarray(0, o.nv * k)); return b; };
      o.pos = g(o.pos, 3, Float32Array); o.nrm = g(o.nrm, 3, Int8Array); o.wall = g(o.wall, 4, Float32Array); o.prm = g(o.prm, 4, Uint8Array); o.col = g(o.col, 4, Uint8Array);
      o.capV = c;
    }
    if (o.ni + ni > o.capI) { const c = Math.max(o.capI * 2, o.ni + ni + 4096); const b = new Uint32Array(c); b.set(o.idx.subarray(0, o.ni)); o.idx = b; o.capI = c; }
  }
  // current building state (set per building)
  const S = { g: 0, hTop: 0, fh16: 0, style: 0, flags: 0, seed: 0, wr: 0, wg: 0, wb: 0, rr: 0, rg: 0, rb: 0, minY: 1e9, maxY: -1e9 };
  function vtx(o, x, y, z, nx, ny, nz, u, L, kind) {
    const v = o.nv++;
    o.pos[3 * v] = x; o.pos[3 * v + 1] = y; o.pos[3 * v + 2] = z;
    o.nrm[3 * v] = Math.round(nx * 127); o.nrm[3 * v + 1] = Math.round(ny * 127); o.nrm[3 * v + 2] = Math.round(nz * 127);
    o.wall[4 * v] = u; o.wall[4 * v + 1] = y - S.g; o.wall[4 * v + 2] = S.hTop; o.wall[4 * v + 3] = L;
    o.prm[4 * v] = S.fh16; o.prm[4 * v + 1] = S.style; o.prm[4 * v + 2] = kind; o.prm[4 * v + 3] = S.flags;
    if (kind === 1) { o.col[4 * v] = S.rr; o.col[4 * v + 1] = S.rg; o.col[4 * v + 2] = S.rb; } else { o.col[4 * v] = S.wr; o.col[4 * v + 1] = S.wg; o.col[4 * v + 2] = S.wb; }
    o.col[4 * v + 3] = S.seed;
    if (y < S.minY) S.minY = y; if (y > S.maxY) S.maxY = y;
    return v;
  }
  function tri(o, a, b, c) { o.idx[o.ni++] = a; o.idx[o.ni++] = b; o.idx[o.ni++] = c; }

  /** Vertical wall quad a->b, outward normal (nx, nz). */
  function wallQuad(o, ax, az, bx, bz, yb, yt, nx, nz, kind) {
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
    if (L < 0.05 || yt - yb < 0.05) return;
    grow(o, 4, 6);
    const v = vtx(o, ax, yb, az, nx, 0, nz, 0, L, kind); vtx(o, bx, yb, bz, nx, 0, nz, L, L, kind);
    vtx(o, bx, yt, bz, nx, 0, nz, L, L, kind); vtx(o, ax, yt, az, nx, 0, nz, 0, L, kind);
    if (-dz * nx + dx * nz > 0) { tri(o, v, v + 1, v + 2); tri(o, v, v + 2, v + 3); } else { tri(o, v, v + 2, v + 1); tri(o, v, v + 3, v + 2); }
  }
  /** Generic planar polygon (3..n points, convex fan) with a normal computed from the points; 'out' chooses the side:
   *  up (roofs) or away from (cx, cz) for vertical faces. pts = [x,y,z, ...]. u/L for facade parametrisation of walls. */
  function face(o, pts, kind, cx, cz) {
    const n = pts.length / 3; if (n < 3) return;
    let nx = 0, ny = 0, nz = 0;
    for (let k = 0; k < n; k++) {   // Newell normal
      const a = 3 * k, b = 3 * ((k + 1) % n);
      nx += (pts[a + 1] - pts[b + 1]) * (pts[a + 2] + pts[b + 2]);
      ny += (pts[a + 2] - pts[b + 2]) * (pts[a] + pts[b]);
      nz += (pts[a] - pts[b]) * (pts[a + 1] + pts[b + 1]);
    }
    const len = Math.hypot(nx, ny, nz); if (len < 1e-6) return;
    nx /= len; ny /= len; nz /= len;
    let flip = false;
    if (Math.abs(ny) > 0.2) flip = ny < 0;
    else { let mx = 0, mz = 0; for (let k = 0; k < n; k++) { mx += pts[3 * k]; mz += pts[3 * k + 2]; } flip = (mx / n - cx) * nx + (mz / n - cz) * nz < 0; }
    if (flip) { nx = -nx; ny = -ny; nz = -nz; }
    grow(o, n, 3 * (n - 2));
    // facade u along the horizontal direction of the face (for gable walls)
    const hx = -nz, hz = nx, hl = Math.hypot(hx, hz) || 1;
    let umin = 1e9, umax = -1e9;
    for (let k = 0; k < n; k++) { const u = (pts[3 * k] * hx + pts[3 * k + 2] * hz) / hl; umin = Math.min(umin, u); umax = Math.max(umax, u); }
    const v0 = o.nv;
    for (let k = 0; k < n; k++) { const u = (pts[3 * k] * hx + pts[3 * k + 2] * hz) / hl - umin; vtx(o, pts[3 * k], pts[3 * k + 1], pts[3 * k + 2], nx, ny, nz, u, umax - umin, kind); }
    // winding: geometric normal of (0,1,2) must match n
    const ax = pts[3] - pts[0], ay = pts[4] - pts[1], az = pts[5] - pts[2], bx = pts[6] - pts[0], by = pts[7] - pts[1], bz = pts[8] - pts[2];
    const gx = ay * bz - az * by, gy = az * bx - ax * bz, gz = ax * by - ay * bx;
    const same = gx * nx + gy * ny + gz * nz >= 0;
    for (let k = 1; k < n - 1; k++) { if (same) tri(o, v0, v0 + k, v0 + k + 1); else tri(o, v0, v0 + k + 1, v0 + k); }
  }

  // ------------------------------------------------------------------ helpers
  function ringArea(xz, s, e) { let a = 0; for (let v = s, w = e - 1; v < e; w = v++) a += xz[2 * w] * xz[2 * v + 1] - xz[2 * v] * xz[2 * w + 1]; return a * 0.5; }
  function pip(xz, s, e, px, pz) {
    let inside = false;
    for (let v = s, w = e - 1; v < e; w = v++) {
      const xi = xz[2 * v], zi = xz[2 * v + 1], xj = xz[2 * w], zj = xz[2 * w + 1];
      if ((zi > pz) !== (zj > pz) && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  }
  function excluded(excl, x, z) {
    for (let k = 0; k < excl.length; k++) {
      const e = excl[k];
      if (e.polygon) {
        const b = e.bbox; if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
        let inside = false; const P = e.polygon;
        for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
          const xi = P[i][0], zi = P[i][1], xj = P[j][0], zj = P[j][1];
          if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
        }
        if (inside) return true;
      } else if ((x - e.x) * (x - e.x) + (z - e.z) * (z - e.z) < e.radius * e.radius) return true;
    }
    return false;
  }
  function heightSampler(hm) {
    if (!hm || !hm.data) return null;
    const N = hm.n || 129, sp = hm.size / (N - 1), d = hm.data;
    return (x, z) => {
      let fx = (x - hm.x0) / sp, fz = (z - hm.z0) / sp;
      fx = Math.min(Math.max(fx, 0), N - 1.001); fz = Math.min(Math.max(fz, 0), N - 1.001);
      const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * N + i;
      return (d[k] * (1 - tx) + d[k + 1] * tx) * (1 - tz) + (d[k + N] * (1 - tx) + d[k + N + 1] * tx) * tz;
    };
  }
  /** Oriented box of the outer ring along angle a: returns [cx, cz, ex, ez, s0, s1, t0, t1] (s along (cos a, sin a)). */
  function obb(xz, s, e, a, out) {
    const cx = Math.cos(a), cz = Math.sin(a);
    let s0 = 1e9, s1 = -1e9, t0 = 1e9, t1 = -1e9;
    for (let v = s; v < e; v++) {
      const x = xz[2 * v], z = xz[2 * v + 1], ps = x * cx + z * cz, pt = -x * cz + z * cx;
      if (ps < s0) s0 = ps; if (ps > s1) s1 = ps; if (pt < t0) t0 = pt; if (pt > t1) t1 = pt;
    }
    out[0] = cx; out[1] = cz; out[2] = s0; out[3] = s1; out[4] = t0; out[5] = t1;
    return out;
  }
  const _ob = new Float64Array(6);
  // rect-space -> local xz
  function rx(ob, s, t) { return s * ob[0] - t * ob[1]; }
  function rz(ob, s, t) { return s * ob[1] + t * ob[0]; }

  // ------------------------------------------------------------------ footprint simplification
  // Drops vertices closer than tol to the chord of their neighbours (and duplicate points); party-wall flags are kept
  // (a vertex is only removed when both adjacent edges have the same flag). Returns a per-building compact copy.
  const SB = { vertStart: new Uint32Array(65), xz: new Float64Array(8192), edge: new Uint8Array(4096), nr: 0 };
  function simplify(B, b, tol) {
    const r0 = B.ringStart[b], r1 = B.ringStart[b + 1], xz = B.xz, E = B.edge;
    const nr = r1 - r0, nvMax = B.vertStart[r1] - B.vertStart[r0];
    if (nr + 1 > SB.vertStart.length) SB.vertStart = new Uint32Array(nr * 2 + 1);
    if (nvMax * 2 > SB.xz.length) { SB.xz = new Float64Array(nvMax * 4); SB.edge = new Uint8Array(nvMax * 2); }
    const X = SB.xz, F = SB.edge;
    let out = 0, rr = 0;
    SB.vertStart[0] = 0;
    for (let r = r0; r < r1; r++) {
      const v0 = B.vertStart[r], n = B.vertStart[r + 1] - v0, start = out;
      for (let k = 0; k < n; k++) {
        const v = v0 + k, q = v0 + ((k + 1) % n);
        const kept = out - start, left = n - k - 1;
        if (tol > 0 && kept >= 1 && kept + left >= 3) {
          const ax = X[2 * (out - 1)], az = X[2 * (out - 1) + 1], ef = F[out - 1] & 1;
          const x = xz[2 * v], z = xz[2 * v + 1], bx = k + 1 < n ? xz[2 * q] : X[2 * start], bz = k + 1 < n ? xz[2 * q + 1] : X[2 * start + 1];
          const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
          const dev = L > 1e-6 ? Math.abs((x - ax) * dz - (z - az) * dx) / L : Math.hypot(x - ax, z - az);
          const same = !E || ((E[v] & 1) === ef);
          if (same && (dev < tol || Math.hypot(x - ax, z - az) < 0.05)) continue;
        }
        X[2 * out] = xz[2 * v]; X[2 * out + 1] = xz[2 * v + 1]; F[out] = E ? E[v] : 0; out++;
      }
      if (out - start < 3) { out = start; if (r === r0) return null; continue; }
      rr++; SB.vertStart[rr] = out;
    }
    SB.nr = rr;
    return SB;
  }

  // ------------------------------------------------------------------ building roofs
  function flatRoof(o, G, y, dx, dz) {
    const n = G.vertStart[G.nr]; if (n < 3) return;
    const data = G.xz.subarray(0, 2 * n); const holes = [];
    for (let r = 1; r < G.nr; r++) holes.push(G.vertStart[r]);
    let tris;
    try { tris = earcut(data, holes.length ? holes : null, 2); } catch (e) { return; }
    if (!tris.length) return;
    grow(o, n, tris.length);
    const base = o.nv;
    for (let k = 0; k < n; k++) vtx(o, data[2 * k] + dx, y, data[2 * k + 1] + dz, 0, 1, 0, 0, 0, 1);
    for (let k = 0; k < tris.length; k += 3) {
      const a = tris[k], c = tris[k + 1], d = tris[k + 2];
      const ux = data[2 * c] - data[2 * a], uz = data[2 * c + 1] - data[2 * a + 1], wx = data[2 * d] - data[2 * a], wz = data[2 * d + 1] - data[2 * a + 1];
      if (uz * wx - ux * wz >= 0) tri(o, base + a, base + c, base + d); else tri(o, base + a, base + d, base + c);
    }
  }

  /** Parametric roof over the oriented rectangle ob (rect coords s along the ridge, t across). */
  function shapedRoof(o, shape, ob, eave, top, dx, dz, cxl, czl) {
    const h = Math.max(0.3, top - eave);
    const s0 = ob[2] - 0.25, s1 = ob[3] + 0.25, t0 = ob[4] - 0.25, t1 = ob[5] + 0.25;   // small eave overhang
    const L = s1 - s0, W = t1 - t0, sm = (s0 + s1) / 2, tm = (t0 + t1) / 2;
    const P = (s, t, y) => [rx(ob, s, t) + dx, y, rz(ob, s, t) + dz];
    const cx = rx(ob, sm, tm) + dx, cz = rz(ob, sm, tm) + dz;
    const F = (kind, ...pp) => face(o, [].concat(...pp), kind, cx, cz);
    const E00 = P(s0, t0, eave), E10 = P(s1, t0, eave), E11 = P(s1, t1, eave), E01 = P(s0, t1, eave);
    if (shape === R_GABLE || shape === R_GAMBREL || (shape === R_HALFHIP && L < 1.3 * W)) {
      const R0 = P(s0, tm, top), R1 = P(s1, tm, top);
      if (shape === R_GAMBREL) {
        const k = W * 0.22, yk = eave + h * 0.7;
        const K00 = P(s0, t0 + k, yk), K10 = P(s1, t0 + k, yk), K01 = P(s0, t1 - k, yk), K11 = P(s1, t1 - k, yk);
        F(1, E00, E10, K10, K00); F(1, K00, K10, R1, R0); F(1, E11, E01, K01, K11); F(1, K11, K01, R0, R1);
        F(0, E01, E00, K00, R0, K01); F(0, E10, E11, K11, R1, K10);
      } else {
        F(1, E00, E10, R1, R0); F(1, E11, E01, R0, R1); F(0, E01, E00, R0); F(0, E10, E11, R1);
      }
    } else if (shape === R_HIP || shape === R_HALFHIP || shape === R_MANSARD) {
      const inset = shape === R_HALFHIP ? W * 0.25 : W * 0.5;
      if (shape === R_MANSARD) {
        const k = Math.min(W, L) * 0.18, yk = eave + h * 0.8;
        const K00 = P(s0 + k, t0 + k, yk), K10 = P(s1 - k, t0 + k, yk), K11 = P(s1 - k, t1 - k, yk), K01 = P(s0 + k, t1 - k, yk);
        F(1, E00, E10, K10, K00); F(1, E10, E11, K11, K10); F(1, E11, E01, K01, K11); F(1, E01, E00, K00, K01);
        const T00 = P(s0 + k, t0 + k, top), T10 = P(s1 - k, t0 + k, top), T11 = P(s1 - k, t1 - k, top), T01 = P(s0 + k, t1 - k, top);
        F(1, K00, K10, T10, T00); F(1, K10, K11, T11, T10); F(1, K11, K01, T01, T11); F(1, K01, K00, T00, T01); F(1, T00, T10, T11, T01);
      } else if (L - 2 * inset > 0.2) {
        const R0 = P(s0 + inset, tm, top), R1 = P(s1 - inset, tm, top);
        F(1, E00, E10, R1, R0); F(1, E11, E01, R0, R1); F(1, E01, E00, R0); F(1, E10, E11, R1);
      } else {
        const A = P(sm, tm, top); F(1, E00, E10, A); F(1, E10, E11, A); F(1, E11, E01, A); F(1, E01, E00, A);
      }
    } else if (shape === R_PYR) {
      const A = P(sm, tm, top); F(1, E00, E10, A); F(1, E10, E11, A); F(1, E11, E01, A); F(1, E01, E00, A);
    } else if (shape === R_SKILL) {
      const H0 = P(s0, t0, top), H1 = P(s1, t0, top);
      F(1, H0, H1, E11, E01); F(0, E00, E10, H1, H0); F(0, E01, E00, H0); F(0, E10, E11, H1);
    } else if (shape === R_ROUND) {
      const N = 6; let prev = null;
      for (let k = 0; k <= N; k++) {
        const a = (Math.PI * k) / N, t = tm - Math.cos(a) * W / 2, y = eave + Math.sin(a) * h;
        const cur = [P(s0, t, y), P(s1, t, y)];
        if (prev) F(1, prev[0], prev[1], cur[1], cur[0]);
        prev = cur;
      }
      const e0 = [], e1 = [];
      for (let k = 0; k <= N; k++) { const a = (Math.PI * k) / N, t = tm - Math.cos(a) * W / 2, y = eave + Math.sin(a) * h; e0.push(P(s0, t, y)); e1.push(P(s1, t, y)); }
      F(0, ...e0); F(0, ...e1);
    } else { // dome / onion / cone: elliptical, 12 segments
      const N = 12, rings = shape === R_CONE ? 1 : 4, a = L / 2, bb = W / 2;
      const prof = (k) => { // k 0..rings -> [radius factor, height factor]
        const f = k / rings;
        if (shape === R_CONE) return [1 - f, f];
        if (shape === R_ONION) { const r = f < 0.5 ? 1 + 0.25 * Math.sin(f * Math.PI * 2) : Math.cos((f - 0.5) * Math.PI) ; return [Math.max(0, r), f]; }
        return [Math.cos(f * Math.PI / 2), Math.sin(f * Math.PI / 2)];
      };
      for (let k = 0; k < rings; k++) {
        const [ra, ha] = prof(k), [rb, hb] = prof(k + 1);
        for (let m = 0; m < N; m++) {
          const p0 = (2 * Math.PI * m) / N, p1 = (2 * Math.PI * (m + 1)) / N;
          const A0 = P(sm + Math.cos(p0) * a * ra, tm + Math.sin(p0) * bb * ra, eave + ha * h), A1 = P(sm + Math.cos(p1) * a * ra, tm + Math.sin(p1) * bb * ra, eave + ha * h);
          const B0 = P(sm + Math.cos(p0) * a * rb, tm + Math.sin(p0) * bb * rb, eave + hb * h), B1 = P(sm + Math.cos(p1) * a * rb, tm + Math.sin(p1) * bb * rb, eave + hb * h);
          if (rb < 1e-3) F(1, A0, A1, B0); else F(1, A0, A1, B1, B0);
        }
      }
      // dome base: flat roof under it (covers the footprint/ellipse gap)
      F(1, E00, E10, E11, E01);
    }
  }

  // ------------------------------------------------------------------ per-tile processing
  function styleFor(B, b) {
    const s = B.style[b];
    if (s) return s;
    const c = B.cls[b], H = B.top[b] - B.ground[b];
    if (c === 5 || c === 6) return H > 45 ? 3 : 4;         // office / hotel
    if (c === 3 || c === 4) return 11;                     // commercial / retail
    if (c === 7 || c === 8) return H > 12 ? 6 : 7;         // industrial / warehouse
    if (c === 2) return 10;
    if (c === 15 || c === 16) return 15;
    if (c === 1) return 2;
    if (c === 11) return 13;
    if (c === 9 || c === 10 || c === 12) return 14;
    return 0;
  }

  function buildingGrid(B, x0, z0) {
    // CSR grid of building bboxes (16 m cells over the tile +-128 m)
    const C = 16, N = 80, off = 128, n = B.count;
    const bbox = new Float32Array(n * 4);
    const cnt = new Uint32Array(N * N + 1);
    const cells = (b, f) => {
      const v0 = B.vertStart[B.ringStart[b]], v1 = B.vertStart[B.ringStart[b] + 1];
      let a = 1e9, c = 1e9, d = -1e9, e = -1e9;
      for (let v = v0; v < v1; v++) { const x = B.xz[2 * v], z = B.xz[2 * v + 1]; if (x < a) a = x; if (x > d) d = x; if (z < c) c = z; if (z > e) e = z; }
      bbox[4 * b] = a; bbox[4 * b + 1] = c; bbox[4 * b + 2] = d; bbox[4 * b + 3] = e;
      const i0 = Math.max(0, Math.floor((a + off) / C)), i1 = Math.min(N - 1, Math.floor((d + off) / C));
      const j0 = Math.max(0, Math.floor((c + off) / C)), j1 = Math.min(N - 1, Math.floor((e + off) / C));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(j * N + i);
    };
    for (let b = 0; b < n; b++) { if (B.flags[b] & F_OUTLINE) continue; cells(b, (k) => cnt[k + 1]++); }
    for (let k = 0; k < N * N; k++) cnt[k + 1] += cnt[k];
    const fill = cnt.slice(0, N * N), list = new Uint32Array(cnt[N * N]);
    for (let b = 0; b < n; b++) { if (B.flags[b] & F_OUTLINE) continue; cells(b, (k) => { list[fill[k]++] = b; }); }
    return {
      bbox,
      /** max top of buildings (other than self) containing local point (px, pz); -1e9 if none */
      topAt(px, pz, self) {
        const i = Math.floor((px + off) / C), j = Math.floor((pz + off) / C);
        if (i < 0 || j < 0 || i >= N || j >= N) return -1e9;
        let best = -1e9;
        for (let k = cnt[j * N + i]; k < cnt[j * N + i + 1]; k++) {
          const b = list[k]; if (b === self) continue;
          if (px < bbox[4 * b] || px > bbox[4 * b + 2] || pz < bbox[4 * b + 1] || pz > bbox[4 * b + 3]) continue;
          const r = B.ringStart[b];
          if (pip(B.xz, B.vertStart[r], B.vertStart[r + 1], px, pz)) best = Math.max(best, B.top[b]);
        }
        return best;
      },
      inside(px, pz) { return this.topAt(px, pz, -1) > -1e8; },
    };
  }

  function processBuildings(o, tile, req, res) {
    const B = tile.B; if (!B || !B.count) return;
    const mode = req.mode, near = mode === 'near', near2 = mode === 'near2', opts = req.opts || {};
    const dx = tile.x0 - req.ox, dz = tile.z0 - req.oz, xz = B.xz;
    const hAt = near || near2 ? heightSampler(req.hmap) : null;
    const grid = near || near2 ? (res.grid = buildingGrid(B, tile.x0, tile.z0)) : null;
    const excl = req.excl || [];
    const tallH = opts.tallH || 60;
    const obst = res.obst;
    const midBoxMinH = opts.midBoxMinH ?? 0;
    const tol = near ? (opts.simplify ?? 0.3) : near2 ? 0.5 : 0.9;
    const skipLod3 = mode === 'near' && opts.lod3 === false;
    for (let b = 0; b < B.count; b++) {
      const fl = B.flags[b];
      if (fl & F_OUTLINE) continue;
      const lod = B.lod ? B.lod[b] : 1;
      let box = false;
      if (skipLod3 && lod > 2) continue;
      if (mode === 'mid') { if (lod > 2) continue; box = lod === 2; if (box && B.top[b] - B.ground[b] < midBoxMinH) continue; }
      else if (near2) { if (lod > 2) continue; box = lod === 2; }
      else if (mode === 'far') { if (lod > 1) continue; box = lod === 1; }
      const r0 = B.ringStart[b], r1 = B.ringStart[b + 1];
      const ov0 = B.vertStart[r0], ov1 = B.vertStart[r0 + 1];
      if (ov1 - ov0 < 3) continue;
      // centroid (vertex average) for the exclusion test
      let mx = 0, mz = 0; for (let v = ov0; v < ov1; v++) { mx += xz[2 * v]; mz += xz[2 * v + 1]; }
      mx /= ov1 - ov0; mz /= ov1 - ov0;
      if (excl.length && excluded(excl, mx + tile.x0, mz + tile.z0)) { res.excluded++; continue; }
      const g = B.ground[b], top = B.top[b];
      let eave = Math.min(B.eave[b], top), base = B.base[b];
      const shape = B.roofShape[b];
      const elevated = (fl & F_ELEVATED) !== 0;
      // wall bottom: sink below the lowest terrain point of the footprint
      let yb = base;
      if (!elevated) {
        yb = Math.min(base, g) - 1.5;
        if (hAt) for (let v = ov0; v < ov1; v++) yb = Math.min(yb, hAt(xz[2 * v] + tile.x0, xz[2 * v + 1] + tile.z0) - 1.0);
      }
      const style = styleFor(B, b);
      const levels = B.levels[b];
      let fh = FLOOR_H[style] || 3.2;
      const hWall = eave - g;
      if (levels > 0 && hWall > 2) fh = hWall / levels;
      else if (hWall > fh) fh = hWall / Math.max(1, Math.round(hWall / fh));
      fh = Math.min(Math.max(fh, 2.5), 15.5);
      S.g = g; S.hTop = eave - g; S.fh16 = Math.round(fh * 16); S.style = style; S.flags = (fl & 32 ? 1 : 0) | (B.cls[b] === 1 || B.cls[b] === 2 ? 2 : 0);
      S.seed = Math.floor(hash2(tile.i * 4096 + b, tile.j) * 255);
      S.wr = B.wallColor[3 * b]; S.wg = B.wallColor[3 * b + 1]; S.wb = B.wallColor[3 * b + 2];
      S.rr = B.roofColor[3 * b]; S.rg = B.roofColor[3 * b + 1]; S.rb = B.roofColor[3 * b + 2];
      res.buildings++;
      const H = top - g;
      if (H > res.maxH) res.maxH = H;
      if (H >= tallH) res.tall++;
      const a = B.roofDir[b];
      if (box) {
        obb(xz, ov0, ov1, a % Math.PI, _ob);
        const s0 = _ob[2], s1 = _ob[3], t0 = _ob[4], t1 = _ob[5];
        const c = [[s0, t0], [s1, t0], [s1, t1], [s0, t1]].map(([s, t]) => [rx(_ob, s, t) + dx, rz(_ob, s, t) + dz]);
        S.hTop = top - g;
        for (let k = 0; k < 4; k++) {
          const p = c[k], q = c[(k + 1) % 4];
          const ex = q[0] - p[0], ez = q[1] - p[1], el = Math.hypot(ex, ez) || 1;
          // rect corners CCW in (s,t) -> outward normal = (ez, -ex)/len (rect is positively oriented)
          wallQuad(o, p[0], p[1], q[0], q[1], yb, top, ez / el, -ex / el, 0);
        }
        face(o, [c[0][0], top, c[0][1], c[1][0], top, c[1][1], c[2][0], top, c[2][1], c[3][0], top, c[3][1]], 1, 0, 0);
      } else {
        // roof decision
        let roofShape = near ? shape : R_FLAT;
        let flatY = top;
        if (roofShape !== R_FLAT) {
          obb(xz, ov0, ov1, roofShape === R_SKILL ? a : a % Math.PI, _ob);
          if ((_ob[3] - _ob[2]) < (_ob[5] - _ob[4]) && roofShape !== R_SKILL) { obb(xz, ov0, ov1, (a % Math.PI) + Math.PI / 2, _ob); }
          const rectA = (_ob[3] - _ob[2]) * (_ob[5] - _ob[4]);
          const area = Math.abs(ringArea(xz, ov0, ov1));
          if (r1 - r0 > 1 || area < 0.75 * rectA || top - eave < 0.3) { roofShape = R_FLAT; flatY = eave + (top - eave) * 0.5; }
        } else eave = top;
        const wallTop = roofShape === R_FLAT ? flatY : eave;
        S.hTop = wallTop - g;
        // walls (outer ring + holes) on the simplified rings
        const G = simplify(B, b, tol);
        if (!G) continue;
        const gx = G.xz;
        for (let r = 0; r < G.nr; r++) {
          const v0 = G.vertStart[r], v1 = G.vertStart[r + 1];
          const A = ringArea(gx, v0, v1);
          const sgn = (A > 0 ? 1 : -1) * (r === 0 ? 1 : -1);
          for (let v = v0; v < v1; v++) {
            const w = v + 1 < v1 ? v + 1 : v0;
            const ax = gx[2 * v], az = gx[2 * v + 1], bx = gx[2 * w], bz = gx[2 * w + 1];
            const ex = bx - ax, ez = bz - az, el = Math.hypot(ex, ez);
            if (el < 0.05) continue;
            const nx = (ez / el) * sgn, nz = (-ex / el) * sgn;
            let bottom = yb, kind = 0;
            if (r === 0 && (G.edge[v] & 1)) {
              kind = 2;
              if (grid) {
                const nt = grid.topAt((ax + bx) / 2 + nx * 0.6, (az + bz) / 2 + nz * 0.6, b);
                if (nt > -1e8) { if (nt >= wallTop - 0.3) continue; bottom = Math.max(bottom, nt); }
              }
            }
            wallQuad(o, ax + dx, az + dz, bx + dx, bz + dz, bottom, wallTop, nx, nz, kind);
          }
        }
        if (roofShape === R_FLAT) flatRoof(o, G, flatY, dx, dz);
        else shapedRoof(o, roofShape, _ob, eave, top, dx, dz, mx, mz);
      }
      // obstruction lights
      if (H >= (opts.obstH || 100) && obst) {
        const y = top + 0.6;
        obb(xz, ov0, ov1, a % Math.PI, _ob);
        const ph = hash2(b, tile.i * 7 + tile.j);
        const wide = _ob[3] - _ob[2] > 22 || _ob[5] - _ob[4] > 22;
        const cs = [[_ob[2], _ob[4]], [_ob[3], _ob[5]], [_ob[3], _ob[4]], [_ob[2], _ob[5]]];
        if (wide) for (let c = 0; c < (H > 150 ? 4 : 2); c++) obst.push(rx(_ob, cs[c][0], cs[c][1]) + dx, y, rz(_ob, cs[c][0], cs[c][1]) + dz, 10 + ph * 0.99);
        else obst.push(mx + dx, y, mz + dz, 10 + ph * 0.99);
      }
    }
  }

  // ------------------------------------------------------------------ elevated road decks (viaducts, overpasses)
  const DECK_W = [15, 13, 11, 9];
  function quadN(o, p0, p1, p2, p3, nx, ny, nz, kind, L) {   // explicit normal; points CCW seen from the normal side
    grow(o, 4, 6);
    const v = vtx(o, p0[0], p0[1], p0[2], nx, ny, nz, 0, L, kind); vtx(o, p1[0], p1[1], p1[2], nx, ny, nz, L, L, kind);
    vtx(o, p2[0], p2[1], p2[2], nx, ny, nz, L, L, kind); vtx(o, p3[0], p3[1], p3[2], nx, ny, nz, 0, L, kind);
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2], bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    const gx = ay * bz - az * by, gy = az * bx - ax * bz, gz = ax * by - ay * bx;
    if (gx * nx + gy * ny + gz * nz >= 0) { tri(o, v, v + 1, v + 2); tri(o, v, v + 2, v + 3); } else { tri(o, v, v + 2, v + 1); tri(o, v, v + 3, v + 2); }
  }
  function box(o, cx, cz, hx, hz, ax, az, y0, y1) {   // vertical box, half sizes along (ax,az) and its perpendicular
    const px = -az, pz = ax;
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [cx + ax * hx * a + px * hz * b, cz + az * hx * a + pz * hz * b]);
    for (let k = 0; k < 4; k++) {
      const p = c[k], q = c[(k + 1) % 4], mx = (p[0] + q[0]) / 2 - cx, mz = (p[1] + q[1]) / 2 - cz, l = Math.hypot(mx, mz) || 1;
      wallQuad(o, p[0], p[1], q[0], q[1], y0, y1, mx / l, mz / l, 2);
    }
  }
  function processRoads(o, tile, req, res) {
    const R = tile.R; if (!R || !R.count) return;
    const hAt = heightSampler(req.hmap); if (!hAt) return;
    const dx = tile.x0 - req.ox, dz = tile.z0 - req.oz, excl = req.excl || [];
    for (let k = 0; k < R.count; k++) {
      const fl = R.flags[k], cls = R.cls[k];
      if (!(fl & 4) || (fl & 8) || cls > 3) continue;
      const w = Math.max(R.width[k] || 0, DECK_W[cls]) * (fl & 16 ? 0.6 : 1), hw = w / 2;
      S.style = 15; S.fh16 = 248; S.flags = 0; S.seed = (k * 37) & 255;
      S.wr = 168; S.wg = 165; S.wb = 158; S.rr = 96; S.rg = 96; S.rb = 98;
      let run = 0;
      for (let v = R.vertStart[k]; v < R.vertStart[k + 1] - 1; v++) {
        const ax = R.xz[2 * v], az = R.xz[2 * v + 1], bx = R.xz[2 * v + 2], bz = R.xz[2 * v + 3];
        const ex = bx - ax, ez = bz - az, L = Math.hypot(ex, ez); if (L < 0.5) continue;
        const ux = ex / L, uz = ez / L, nx = -uz, nz = ux;
        const ya = R.y[v], yb = R.y[v + 1];
        const ga = hAt(ax + tile.x0, az + tile.z0), gb = hAt(bx + tile.x0, bz + tile.z0);
        if (ya - ga < 3 && yb - gb < 3) { run = 0; continue; }          // at grade / not really elevated
        if (excl.length && excluded(excl, (ax + bx) / 2 + tile.x0, (az + bz) / 2 + tile.z0)) continue;
        // extend each segment by half a width so consecutive segments overlap at the joints
        const e0 = Math.min(hw, L * 0.5), sx = ax - ux * e0 + dx, sz = az - uz * e0 + dz, tx = bx + ux * e0 + dx, tz = bz + uz * e0 + dz;
        S.g = Math.min(ga, gb); S.hTop = Math.max(ya, yb) - S.g;
        const T = 1.5, P = 0.9;
        const A = (x, z, off, y) => [x + nx * off, y, z + nz * off];
        // deck top (orthophoto via the roof path), underside, sides with parapets
        quadN(o, A(sx, sz, -hw, ya + 0.05), A(tx, tz, -hw, yb + 0.05), A(tx, tz, hw, yb + 0.05), A(sx, sz, hw, ya + 0.05), 0, 1, 0, 1, L);
        quadN(o, A(sx, sz, hw, ya - T), A(tx, tz, hw, yb - T), A(tx, tz, -hw, yb - T), A(sx, sz, -hw, ya - T), 0, -1, 0, 2, L);
        quadN(o, A(sx, sz, hw, ya - T), A(sx, sz, hw, ya + P), A(tx, tz, hw, yb + P), A(tx, tz, hw, yb - T), nx, 0, nz, 2, L);
        quadN(o, A(tx, tz, -hw, yb - T), A(tx, tz, -hw, yb + P), A(sx, sz, -hw, ya + P), A(sx, sz, -hw, ya - T), -nx, 0, -nz, 2, L);
        // pillars every ~32 m where the deck is > 4 m above the ground
        for (let d = (32 - run % 32) % 32; d < L; d += 32) {
          const px = ax + ux * d, pz = az + uz * d, y = ya + (yb - ya) * (d / L), g = hAt(px + tile.x0, pz + tile.z0);
          if (y - g < 4) continue;
          if (w > 12) { box(o, px + dx + nx * hw * 0.55, pz + dz + nz * hw * 0.55, 0.9, 0.9, ux, uz, g - 1, y - T); box(o, px + dx - nx * hw * 0.55, pz + dz - nz * hw * 0.55, 0.9, 0.9, ux, uz, g - 1, y - T); }
          else box(o, px + dx, pz + dz, 0.9, Math.min(hw * 0.6, 2.5), ux, uz, g - 1, y - T);
        }
        run += L;
        res.decks++;
      }
    }
  }

  // ------------------------------------------------------------------ trees
  // types: 0 broadleaf, 1 conifer, 2 cypress, 3 palm, 4 eucalyptus, 5 shrub  (A2 treeType enum)
  function pushTree(tr, x, y, z, h, r, type, seed) { tr.push(x, y, z, h, r, type, seed); }
  function processTrees(tile, req, res) {
    const opts = req.opts || {}, dens = opts.treeDensity ?? 0.85;
    const dx = tile.x0 - req.ox, dz = tile.z0 - req.oz, tr = res.trees;
    const T = tile.T;
    if (T && T.count) {
      for (let k = 0; k < T.count; k++) {
        if (hash2(k, tile.i * 131 + tile.j) > dens) continue;
        const x = T.xz[2 * k], z = T.xz[2 * k + 1];
        if (req.excl?.length && excluded(req.excl, x + tile.x0, z + tile.z0)) continue;
        pushTree(tr, x + dx, T.y[k], z + dz, Math.max(2, T.height[k]), Math.max(0.8, T.radius[k]), T.type[k], hash2(k, tile.i * 31 + tile.j) * 255.99);
      }
      return;
    }
    // procedural fill from A1's canopy mask
    const M = req.mask, hAt = heightSampler(req.hmap);
    if (!M || !M.data || !hAt || dens <= 0) return;
    const grid = res.grid;
    const res256 = M.res || 256, bord = M.border ?? 2, W = res256 + 2 * bord, px = M.size / res256;
    const sp = 7.0 / Math.sqrt(Math.max(0.2, dens));
    const n = Math.floor(1024 / sp);
    const cap = opts.maxTreesPerTile || 40000;
    let count = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const h1 = hash2(i + tile.i * 1024, j + tile.j * 1024), h2 = hash(Math.floor(h1 * 4294967295) ^ 0x5bd1e995);
      const lx = (i + 0.15 + 0.7 * h1) * sp, lz = (j + 0.15 + 0.7 * h2) * sp;
      const wx = lx + tile.x0, wz = lz + tile.z0;
      const mi = Math.floor((wx - M.x0) / px) + bord, mj = Math.floor((wz - M.z0) / px) + bord;
      if (mi < 0 || mj < 0 || mi >= W || mj >= W) continue;
      const p = 4 * (mj * W + mi);
      const water = M.data[p], lc = M.data[p + 1], canopy = M.data[p + 2] / 255;
      if (water > 100 || canopy < 0.08 || lc === 101 || lc === 80) continue;
      const h3 = hash(Math.floor(h2 * 4294967295) ^ 0x68e31da4);
      if (h3 > canopy * 1.1) continue;
      if (grid && grid.inside(lx, lz)) continue;
      if (req.excl?.length && excluded(req.excl, wx, wz)) continue;
      const h4 = hash(Math.floor(h3 * 4294967295) ^ 0x1b873593), h5 = hash(Math.floor(h4 * 4294967295) ^ 0x2c1b3c6d);
      let type, h, r;
      if (canopy > 0.55) {        // parks / forests: cypress, pine, eucalyptus, some broadleaf
        type = h4 < 0.3 ? 2 : h4 < 0.55 ? 1 : h4 < 0.8 ? 4 : 0;
      } else type = h4 < 0.72 ? 0 : h4 < 0.84 ? 1 : h4 < 0.93 ? 3 : 4;
      if (type === 0) { h = 7 + 9 * h5; r = 2.6 + 2.6 * h5; }
      else if (type === 1) { h = 12 + 14 * h5; r = 2.4 + 2.0 * h5; }
      else if (type === 2) { h = 9 + 11 * h5; r = 3.5 + 3.5 * h5; }
      else if (type === 3) { h = 7 + 8 * h5; r = 1.8 + 1.0 * h5; }
      else { h = 16 + 18 * h5; r = 3.0 + 2.5 * h5; }
      pushTree(tr, lx + dx, hAt(wx, wz), lz + dz, h, r, type, h5 * 255.99);
      if (++count >= cap) return;
    }
  }

  const LAMP_H = [8, 10, 12, 4, 8];
  function processLights(tile, req, res) {
    const L = tile.L; if (!L || !L.count) return;
    const dens = req.opts?.lightsDensity ?? 1, dx = tile.x0 - req.ox, dz = tile.z0 - req.oz, out = res.lights;
    const hAt = req.mode === 'near' ? heightSampler(req.hmap) : null, pools = res.pools;
    for (let k = 0; k < L.count; k++) {
      const hs = hash2(k, tile.i * 977 + tile.j);
      if (hs > dens) continue;
      const x = L.xz[2 * k], z = L.xz[2 * k + 1], info = L.type[k] + hs * 0.99;
      out.push(x + dx, L.y[k], z + dz, info);
      if (req.mode === 'near') {
        // ground light pool: terrain point under the lamp + local slope
        const wx = x + tile.x0, wz = z + tile.z0;
        let gy = L.y[k] - (LAMP_H[L.type[k]] || 8), sx = 0, sz = 0;
        if (hAt) { gy = hAt(wx, wz); sx = (hAt(wx + 4, wz) - hAt(wx - 4, wz)) / 8; sz = (hAt(wx, wz + 4) - hAt(wx, wz - 4)) / 8; }
        pools.push(x + dx, gy, z + dz, info, sx, sz);
      }
    }
  }

  // ------------------------------------------------------------------ node
  function buildNode(req) {
    const t0 = Date.now();
    let estV = 0;
    for (const t of req.tiles) if (t.B) estV += t.B.xz.length * (req.mode === 'near' ? 3.2 : 1.6);
    const o = makeOut(Math.max(1024, estV | 0), Math.max(4096, (estV * 1.6) | 0));
    const res = { buildings: 0, excluded: 0, tall: 0, maxH: 0, decks: 0, obst: [], lights: [], pools: [], trees: [], grid: null };
    S.minY = 1e9; S.maxY = -1e9;
    for (const tile of req.tiles) {
      res.grid = null;
      processBuildings(o, tile, req, res);
      processLights(tile, req, res);
      if (req.mode === 'near' || req.mode === 'near2') { processRoads(o, tile, req, res); processTrees(tile, req, res); }
    }
    const nv = o.nv, ni = o.ni;
    const geo = { pos: o.pos.slice(0, nv * 3), nrm: o.nrm.slice(0, nv * 3), wall: o.wall.slice(0, nv * 4), prm: o.prm.slice(0, nv * 4), col: o.col.slice(0, nv * 4),
      idx: nv < 65536 ? Uint16Array.from(o.idx.subarray(0, ni)) : o.idx.slice(0, ni) };
    const lights = new Float32Array(res.lights.length + res.obst.length);
    lights.set(res.lights); lights.set(res.obst, res.lights.length);
    const tn = res.trees.length / 7, trees = { pos: new Float32Array(tn * 4), prm: new Float32Array(tn * 4), count: tn };
    const order = new Uint32Array(tn); for (let k = 0; k < tn; k++) order[k] = k;
    order.sort((a, b) => res.trees[7 * a + 6] - res.trees[7 * b + 6]);   // by seed: a prefix is a uniform random subset
    for (let kk = 0; kk < tn; kk++) {
      const s = res.trees, k0 = order[kk], k = kk;
      trees.pos[4 * k] = s[7 * k0]; trees.pos[4 * k + 1] = s[7 * k0 + 1]; trees.pos[4 * k + 2] = s[7 * k0 + 2]; trees.pos[4 * k + 3] = s[7 * k0 + 3];
      trees.prm[4 * k] = s[7 * k0 + 4]; trees.prm[4 * k + 1] = s[7 * k0 + 5]; trees.prm[4 * k + 2] = s[7 * k0 + 6] / 256; trees.prm[4 * k + 3] = 0;
    }
    const pools = new Float32Array(res.pools);
    const msg = { id: req.id, geo, lights, pools, trees, minY: nv ? S.minY : 0, maxY: nv ? S.maxY : 0,
      stats: { buildings: res.buildings, decks: res.decks, excluded: res.excluded, tall: res.tall, maxH: res.maxH, verts: nv, tris: ni / 3, lights: res.lights.length / 4, obst: res.obst.length / 4, trees: tn, ms: Date.now() - t0 } };
    const transfer = [geo.pos.buffer, geo.nrm.buffer, geo.wall.buffer, geo.prm.buffer, geo.col.buffer, geo.idx.buffer, lights.buffer, pools.buffer, trees.pos.buffer, trees.prm.buffer];
    return { msg, transfer };
  }
  return { buildNode };
}
