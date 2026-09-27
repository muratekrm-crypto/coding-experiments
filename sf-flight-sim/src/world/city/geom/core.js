// Worker-side core for the city builders: dataset + spatial indices, compact vertex writers,
// hashing, polygon helpers (area, simplification, OBB, clipping, inset), terrain patch sampling.
// Self-contained factory (no free references to module scope): it is stringified into Web Workers.

/**
 * @param {object} C CITY_CONST (see ../config.js)
 */
export function makeCore(C) {
  const CH = C.CHUNK;
  const core = { D: null, C };

  // ------------------------------------------------------------------ hashing
  function hashU(x) {
    x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
    x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
    return (x ^ (x >>> 16)) >>> 0;
  }
  /** deterministic [0,1) from an integer seed and a salt */
  function rnd(seed, salt) { return hashU((seed * 747796405 + salt * 2891336453) | 0) / 4294967296; }
  core.hashU = hashU; core.rnd = rnd;

  // ------------------------------------------------------------------ dataset / indices
  const REG = { minX: -18000, minZ: -18000, cols: 36, rows: 36 };
  core.REG = REG;
  /** chunk index of a point, or -1 outside the region */
  function chunkOf(x, z) {
    const c = Math.floor((x - REG.minX) / CH), r = Math.floor((z - REG.minZ) / CH);
    if (c < 0 || r < 0 || c >= REG.cols || r >= REG.rows) return -1;
    return r * REG.cols + c;
  }
  core.chunkOf = chunkOf;

  function countingIndex(n, cellsOfItem) {
    const nc = REG.cols * REG.rows;
    const counts = new Uint32Array(nc + 1);
    const tmp = [];
    for (let i = 0; i < n; i++) { const cs = cellsOfItem(i, tmp); for (let k = 0; k < cs; k++) counts[tmp[k] + 1]++; }
    const start = new Uint32Array(nc + 1);
    for (let k = 0; k < nc; k++) start[k + 1] = start[k] + counts[k + 1];
    const fill = start.slice(0, nc);
    const items = new Uint32Array(start[nc]);
    for (let i = 0; i < n; i++) { const cs = cellsOfItem(i, tmp); for (let k = 0; k < cs; k++) items[fill[tmp[k]]++] = i; }
    return { start, items };
  }

  /** msg = { b: buildings arrays, r: roads arrays, excluded: Uint8Array, zones: [...] } */
  core.init = function init(msg) {
    const D = msg;
    core.D = D;
    const B = D.b, R = D.r;
    const skyH = C.SKYLINE_MIN_H;
    D.sky = [];
    if (B) {
      D.isSky = new Uint8Array(B.count);
      for (let i = 0; i < B.count; i++) {
        if (D.excluded && D.excluded[i]) continue;
        if (B.height[i] >= skyH) { D.isSky[i] = 1; D.sky.push(i); }
      }
      D.bIdx = countingIndex(B.count, (i, out) => {
        if ((D.excluded && D.excluded[i]) || D.isSky[i]) return 0;
        const c = chunkOf(B.cx[i], B.cz[i]);
        if (c < 0) return 0;
        out[0] = c; return 1;
      });
    }
    if (R) {
      // A road is listed in every chunk overlapped by the bbox of any of its segments.
      const seen = new Set();
      D.rIdx = countingIndex(R.count, (i, out) => {
        seen.clear();
        const s = R.start[i], n = R.npts[i], P = R.pts;
        for (let k = 0; k + 1 < n; k++) {
          const ax = P[3 * (s + k)], az = P[3 * (s + k) + 2], bx = P[3 * (s + k + 1)], bz = P[3 * (s + k + 1) + 2];
          const c0 = Math.floor((Math.min(ax, bx) - 40 - REG.minX) / CH), c1 = Math.floor((Math.max(ax, bx) + 40 - REG.minX) / CH);
          const r0 = Math.floor((Math.min(az, bz) - 40 - REG.minZ) / CH), r1 = Math.floor((Math.max(az, bz) + 40 - REG.minZ) / CH);
          for (let r = Math.max(0, r0); r <= Math.min(REG.rows - 1, r1); r++) {
            for (let c = Math.max(0, c0); c <= Math.min(REG.cols - 1, c1); c++) seen.add(r * REG.cols + c);
          }
        }
        let m = 0;
        for (const c of seen) out[m++] = c;
        return m;
      });
    }
    // zone bboxes for road exclusion
    for (const z of D.zones || []) {
      if (z.poly) {
        let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
        for (let k = 0; k < z.poly.length; k += 2) {
          x0 = Math.min(x0, z.poly[k]); x1 = Math.max(x1, z.poly[k]); z0 = Math.min(z0, z.poly[k + 1]); z1 = Math.max(z1, z.poly[k + 1]);
        }
        z.bbox = [x0, z0, x1, z1];
      }
    }
    const nc = REG.cols * REG.rows;
    const bCount = new Uint32Array(nc), rCount = new Uint32Array(nc);
    if (D.bIdx) for (let c = 0; c < nc; c++) bCount[c] = D.bIdx.start[c + 1] - D.bIdx.start[c];
    if (D.rIdx) for (let c = 0; c < nc; c++) rCount[c] = D.rIdx.start[c + 1] - D.rIdx.start[c];
    return { bCount, rCount, sky: D.sky.length };
  };

  core.inZone = function inZone(x, z) {
    const zones = core.D.zones;
    if (!zones) return false;
    for (let i = 0; i < zones.length; i++) {
      const e = zones[i];
      if (e.poly) {
        const b = e.bbox;
        if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
        if (pipFlat(x, z, e.poly, e.poly.length >> 1)) return true;
      } else if ((x - e.x) * (x - e.x) + (z - e.z) * (z - e.z) < e.r * e.r) return true;
    }
    return false;
  };

  // ------------------------------------------------------------------ terrain / landclass patches
  /** patch = { x0, z0 (centre of texel 0,0), cell, cols, rows, data } -> bilinear sampler or null */
  core.makeSampler = function makeSampler(p) {
    if (!p || !p.data) return null;
    const { x0, z0, cell, cols, rows, data } = p;
    const inv = 1 / cell;
    return function sample(x, z) {
      let fx = (x - x0) * inv, fz = (z - z0) * inv;
      if (fx < 0) fx = 0; else if (fx > cols - 1.001) fx = cols - 1.001;
      if (fz < 0) fz = 0; else if (fz > rows - 1.001) fz = rows - 1.001;
      const ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz;
      const o = iz * cols + ix;
      const a = data[o], b = data[o + 1], c = data[o + cols], d = data[o + cols + 1];
      return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
    };
  };
  core.makeClassSampler = function makeClassSampler(p) {
    if (!p || !p.data) return null;
    const { x0, z0, cell, cols, rows, data } = p;
    return function cls(x, z) {
      let c = Math.round((x - x0) / cell), r = Math.round((z - z0) / cell);
      c = c < 0 ? 0 : c >= cols ? cols - 1 : c; r = r < 0 ? 0 : r >= rows ? rows - 1 : r;
      return data[r * cols + c];
    };
  };

  // ------------------------------------------------------------------ building-format writer
  // Per vertex: pos Int16×4 (x,y,z quantised, seed) · nrm Int8×4 (normal, kind) ·
  //             fac Int16×4 (u,v,L,H ×16) · col Uint8×4 (sRGB rgb, floorHeight/8·255)
  function makeBWriter() {
    const w = { nv: 0, ni: 0, capV: 0, capI: 0, q: 32, ox: 0, oz: 0, seed: 0, H: 0, fh: 96, far: false, rr: 0, rg: 0, rb: 0, bb: [0, 0, 0, 0, 0, 0] };
    function alloc(cv, ci) {
      w.capV = cv; w.capI = ci;
      w.pos = new Int16Array(cv * 4); w.nrm = new Int8Array(cv * 4); w.fac = new Int16Array(cv * 4); w.col = new Uint8Array(cv * 4);
      w.idx = new Uint32Array(ci);
    }
    w.reset = function (q, ox, oz, cv, ci, far) {
      w.nv = 0; w.ni = 0; w.q = q; w.ox = ox; w.oz = oz; w.far = !!far;
      if (!w.pos || w.capV < cv || w.capV > cv * 8) alloc(cv, ci);
      else if (w.capI < ci) w.idx = new Uint32Array((w.capI = ci));
      const b = w.bb; b[0] = b[1] = b[2] = Infinity; b[3] = b[4] = b[5] = -Infinity;
    };
    w.ensure = function (nv, ni) {
      if (w.nv + nv > w.capV) {
        const cv = Math.max(w.capV * 2, w.nv + nv + 1024);
        const p = w.pos, n = w.nrm, f = w.fac, c = w.col;
        w.pos = new Int16Array(cv * 4); w.pos.set(p);
        w.nrm = new Int8Array(cv * 4); w.nrm.set(n);
        w.fac = new Int16Array(cv * 4); w.fac.set(f);
        w.col = new Uint8Array(cv * 4); w.col.set(c);
        w.capV = cv;
      }
      if (w.ni + ni > w.capI) {
        const ci = Math.max(w.capI * 2, w.ni + ni + 4096);
        const x = w.idx; w.idx = new Uint32Array(ci); w.idx.set(x); w.capI = ci;
      }
    };
    const clamp16 = (v) => (v > 32767 ? 32767 : v < -32767 ? -32767 : Math.round(v));
    /** add a vertex; x,y,z world metres; kind = style/surface id; u,v,L metres; r,g,b sRGB bytes */
    w.v = function (x, y, z, nx, ny, nz, kind, u, v, L, r, g, b) {
      const i = w.nv++, o = i * 4, q = w.q;
      const lx = x - w.ox, lz = z - w.oz;
      w.pos[o] = clamp16(lx * q); w.pos[o + 1] = clamp16(y * q); w.pos[o + 2] = clamp16(lz * q);
      if (w.far) {
        // compact far format: no normal (derivative flat shading), kind packed with the seed,
        // roof colour in the unused facade slots
        w.pos[o + 3] = ((kind & 63) << 9) | (w.seed & 511);
        w.fac[o] = w.rr; w.fac[o + 1] = clamp16(v * 16); w.fac[o + 2] = w.rg; w.fac[o + 3] = w.rb;
      } else {
        w.pos[o + 3] = w.seed;
        w.nrm[o] = Math.round(nx * 127); w.nrm[o + 1] = Math.round(ny * 127); w.nrm[o + 2] = Math.round(nz * 127); w.nrm[o + 3] = kind;
        w.fac[o] = clamp16(u * 16); w.fac[o + 1] = clamp16(v * 16); w.fac[o + 2] = clamp16(L * 16); w.fac[o + 3] = clamp16(w.H * 16);
      }
      w.col[o] = r; w.col[o + 1] = g; w.col[o + 2] = b; w.col[o + 3] = w.fh;
      const bb = w.bb;
      if (lx < bb[0]) bb[0] = lx; if (lx > bb[3]) bb[3] = lx;
      if (y < bb[1]) bb[1] = y; if (y > bb[4]) bb[4] = y;
      if (lz < bb[2]) bb[2] = lz; if (lz > bb[5]) bb[5] = lz;
      return i;
    };
    w.t = function (a, b, c) { const k = w.ni; w.idx[k] = a; w.idx[k + 1] = b; w.idx[k + 2] = c; w.ni = k + 3; };
    /** trimmed copies (transferable) */
    w.finish = function () {
      if (w.nv === 0) return null;
      const nv = w.nv, ni = w.ni;
      const idx = nv < 65536 ? Uint16Array.from(w.idx.subarray(0, ni)) : w.idx.slice(0, ni);
      return {
        q: w.q, ox: w.ox, oz: w.oz, nv, ni, bounds: w.bb.slice(), far: w.far,
        pos: w.pos.slice(0, nv * 4), nrm: w.far ? null : w.nrm.slice(0, nv * 4), fac: w.fac.slice(0, nv * 4), col: w.col.slice(0, nv * 4), idx,
      };
    };
    return w;
  }
  core.makeBWriter = makeBWriter;

  // ------------------------------------------------------------------ polygon helpers (flat x,z arrays)
  function areaFlat(p, n) {
    let a = 0;
    for (let i = 0, j = n - 1; i < n; j = i++) a += p[2 * j] * p[2 * i + 1] - p[2 * i] * p[2 * j + 1];
    return a * 0.5;
  }
  core.areaFlat = areaFlat;

  function pipFlat(x, z, p, n) {
    let inside = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = p[2 * i], zi = p[2 * i + 1], xj = p[2 * j], zj = p[2 * j + 1];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  }
  core.pipFlat = pipFlat;

  /** squared distance from point to segment */
  function segDist2(px, pz, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const l2 = dx * dx + dz * dz;
    let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = ax + dx * t - px, ez = az + dz * t - pz;
    return ex * ex + ez * ez;
  }

  /** Douglas–Peucker simplification of a closed ring. Returns a new Float64Array (or the input when nothing changes). */
  core.simplifyRing = function simplifyRing(p, n, tol) {
    if (n <= 4) return { p, n };
    // anchor: vertex 0 and the vertex farthest from it
    let far = 0, fd = -1;
    for (let i = 1; i < n; i++) {
      const dx = p[2 * i] - p[0], dz = p[2 * i + 1] - p[1], d = dx * dx + dz * dz;
      if (d > fd) { fd = d; far = i; }
    }
    const keep = new Uint8Array(n);
    keep[0] = 1; keep[far] = 1;
    const tol2 = tol * tol;
    const stack = [0, far, far, n];
    while (stack.length) {
      const b = stack.pop(), a = stack.pop();
      const ia = a % n, ib = b % n;
      let md = -1, mi = -1;
      for (let k = a + 1; k < b; k++) {
        const ik = k % n;
        const d = segDist2(p[2 * ik], p[2 * ik + 1], p[2 * ia], p[2 * ia + 1], p[2 * ib], p[2 * ib + 1]);
        if (d > md) { md = d; mi = k; }
      }
      if (md > tol2) { keep[mi % n] = 1; stack.push(a, mi, mi, b); }
    }
    let m = 0;
    for (let i = 0; i < n; i++) m += keep[i];
    if (m === n) return { p, n };
    if (m < 3) return null;
    const out = new Float64Array(2 * m);
    for (let i = 0, k = 0; i < n; i++) if (keep[i]) { out[2 * k] = p[2 * i]; out[2 * k + 1] = p[2 * i + 1]; k++; }
    if (areaFlat(out, m) <= 1) return null;
    return { p: out, n: m };
  };

  /** Minimum-area oriented bounding box. Returns {cx, cz, sx, sz (unit long axis), hs >= ht}. */
  core.obb = function obb(p, n) {
    let best = Infinity, bdx = 1, bdz = 0, bs0 = 0, bs1 = 0, bt0 = 0, bt1 = 0;
    const step = n > 40 ? Math.ceil(n / 40) : 1;
    for (let e = 0; e < n; e += step) {
      const e1 = (e + 1) % n;
      let dx = p[2 * e1] - p[2 * e], dz = p[2 * e1 + 1] - p[2 * e + 1];
      const l = Math.hypot(dx, dz);
      if (l < 0.25) continue;
      dx /= l; dz /= l;
      let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity;
      for (let k = 0; k < n; k++) {
        const x = p[2 * k], z = p[2 * k + 1];
        const s = x * dx + z * dz, t = -x * dz + z * dx;
        if (s < s0) s0 = s; if (s > s1) s1 = s; if (t < t0) t0 = t; if (t > t1) t1 = t;
      }
      const a = (s1 - s0) * (t1 - t0);
      if (a < best) { best = a; bdx = dx; bdz = dz; bs0 = s0; bs1 = s1; bt0 = t0; bt1 = t1; }
    }
    const cs = (bs0 + bs1) / 2, ct = (bt0 + bt1) / 2;
    const cx = cs * bdx - ct * bdz, cz = cs * bdz + ct * bdx;
    let hs = (bs1 - bs0) / 2, ht = (bt1 - bt0) / 2, sx = bdx, sz = bdz;
    if (hs < ht) { const t = hs; hs = ht; ht = t; const ox = sx; sx = -sz; sz = ox; }
    return { cx, cz, sx, sz, hs: Math.max(hs, 0.1), ht: Math.max(ht, 0.1) };
  };

  /** 4-corner ring (positive area) of an OBB */
  core.obbRing = function obbRing(o) {
    const tx = -o.sz, tz = o.sx, r = new Float64Array(8);
    const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let k = 0; k < 4; k++) {
      const s = cs[k][0] * o.hs, t = cs[k][1] * o.ht;
      r[2 * k] = o.cx + s * o.sx + t * tx; r[2 * k + 1] = o.cz + s * o.sz + t * tz;
    }
    return r;
  };

  /** Inset a positive-area ring by d metres (miter). Returns Float64Array. */
  core.insetRing = function insetRing(p, n, d) {
    const out = new Float64Array(2 * n);
    for (let i = 0; i < n; i++) {
      const h = (i + n - 1) % n, j = (i + 1) % n;
      let ax = p[2 * i] - p[2 * h], az = p[2 * i + 1] - p[2 * h + 1];
      let bx = p[2 * j] - p[2 * i], bz = p[2 * j + 1] - p[2 * i + 1];
      const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1;
      ax /= la; az /= la; bx /= lb; bz /= lb;
      // inward (left) normals
      const n1x = -az, n1z = ax, n2x = -bz, n2z = bx;
      let mx = n1x + n2x, mz = n1z + n2z;
      const ml = Math.hypot(mx, mz);
      if (ml < 1e-4) { mx = n2x; mz = n2z; } else { mx /= ml; mz /= ml; }
      const k = d / Math.max(0.35, mx * n2x + mz * n2z);
      out[2 * i] = p[2 * i] + mx * k; out[2 * i + 1] = p[2 * i + 1] + mz * k;
    }
    return out;
  };

  /** Sutherland–Hodgman clip of polygon (flat s,t array) by half-plane a*s + b*t + c <= 0 */
  core.clipHalf = function clipHalf(poly, a, b, c) {
    const n = poly.length >> 1;
    if (n < 3) return poly;
    const out = [];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ps = poly[2 * i], pt = poly[2 * i + 1], qs = poly[2 * j], qt = poly[2 * j + 1];
      const fp = a * ps + b * pt + c, fq = a * qs + b * qt + c;
      if (fp <= 0) out.push(ps, pt);
      if ((fp < 0 && fq > 0) || (fp > 0 && fq < 0)) {
        const t = fp / (fp - fq);
        out.push(ps + (qs - ps) * t, pt + (qt - pt) * t);
      }
    }
    return out;
  };

  return core;
}
