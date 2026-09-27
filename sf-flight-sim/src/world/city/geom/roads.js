// Worker-side road geometry: ribbons draped on the terrain patch (bridges at their deck
// elevation), implied sidewalks on urban streets, per-vertex attributes for the road shader
// (along/across coordinates, class, lanes, depth priority) + the global street-light set.
// Self-contained factory (stringified into Web Workers) — no free references to module scope.

export function makeRoads(core, C) {
  const jobs = core.jobs || (core.jobs = {});
  const PRIO = C.ROAD_PRIORITY;

  // ------------------------------------------------------------------ writer
  // pos Int16×4 (x,y,z quantised, along s×8 mod 1536 m) · nrm Int8×4 (normal, prio)
  // rd Int16×4 (t×64, hwRoad×64, hwTot×64, seed) · info Uint8×4 (cls, lanes, flags, marking mask)
  const w = { nv: 0, ni: 0, capV: 0, capI: 0 };
  function reset(q, ox, oz, cv, ci) {
    w.q = q; w.ox = ox; w.oz = oz; w.nv = 0; w.ni = 0;
    if (!w.pos || w.capV < cv) {
      w.capV = cv; w.pos = new Int16Array(cv * 4); w.nrm = new Int8Array(cv * 4); w.rd = new Int16Array(cv * 4); w.info = new Uint8Array(cv * 4);
    }
    if (!w.idx || w.capI < ci) { w.capI = ci; w.idx = new Uint32Array(ci); }
    w.bb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  }
  function ensure(nv, ni) {
    if (w.nv + nv > w.capV) {
      const cv = Math.max(w.capV * 2, w.nv + nv + 1024);
      const g = (A, T) => { const x = new T(cv * 4); x.set(A); return x; };
      w.pos = g(w.pos, Int16Array); w.nrm = g(w.nrm, Int8Array); w.rd = g(w.rd, Int16Array); w.info = g(w.info, Uint8Array);
      w.capV = cv;
    }
    if (w.ni + ni > w.capI) { const ci = Math.max(w.capI * 2, w.ni + ni + 4096); const x = new Uint32Array(ci); x.set(w.idx); w.idx = x; w.capI = ci; }
  }
  const c16 = (v) => (v > 32767 ? 32767 : v < -32767 ? -32767 : Math.round(v));
  let cur = { cls: 0, lanes: 2, flags: 0, mark: 0, prio: 3, hwR: 3, hwT: 3, seed: 0 };
  function vert(x, y, z, nx, ny, nz, s, t, prio) {
    const i = w.nv++, o = 4 * i, q = w.q;
    const lx = x - w.ox, lz = z - w.oz;
    w.pos[o] = c16(lx * q); w.pos[o + 1] = c16(y * q); w.pos[o + 2] = c16(lz * q);
    w.pos[o + 3] = Math.round((((s % 1536) + 1536) % 1536) * 8);
    w.nrm[o] = Math.round(nx * 127); w.nrm[o + 1] = Math.round(ny * 127); w.nrm[o + 2] = Math.round(nz * 127); w.nrm[o + 3] = prio;
    w.rd[o] = c16(t * 64); w.rd[o + 1] = c16(cur.hwR * 64); w.rd[o + 2] = c16(cur.hwT * 64); w.rd[o + 3] = cur.seed;
    w.info[o] = cur.cls; w.info[o + 1] = cur.lanes; w.info[o + 2] = cur.flags; w.info[o + 3] = cur.mark;
    const b = w.bb;
    if (lx < b[0]) b[0] = lx; if (lx > b[3]) b[3] = lx; if (y < b[1]) b[1] = y; if (y > b[4]) b[4] = y; if (lz < b[2]) b[2] = lz; if (lz > b[5]) b[5] = lz;
    return i;
  }
  function tri(a, b, c) { const k = w.ni; w.idx[k] = a; w.idx[k + 1] = b; w.idx[k + 2] = c; w.ni = k + 3; }
  function finish() {
    if (!w.nv) return null;
    const nv = w.nv, ni = w.ni;
    return {
      q: w.q, ox: w.ox, oz: w.oz, nv, ni, bounds: w.bb.slice(),
      pos: w.pos.slice(0, 4 * nv), nrm: w.nrm.slice(0, 4 * nv), rd: w.rd.slice(0, 4 * nv), info: w.info.slice(0, 4 * nv),
      idx: nv < 65536 ? Uint16Array.from(w.idx.subarray(0, ni)) : w.idx.slice(0, ni),
    };
  }

  // ------------------------------------------------------------------ class table
  // default visual widths when data width is missing / implausible
  const WDEF = [22, 18, 14, 12, 10, 9, 5, 7, 2, 3, 3.4, 2.8, 4, 6];
  function roadWidth(cls, wData) {
    let wd = wData > 0.5 ? wData : WDEF[cls] || 6;
    if (cls === 8) wd = Math.min(Math.max(wd, 1.6), 3.5);
    if (cls === 10) wd = 3.4; else if (cls === 11) wd = 2.8;
    return Math.min(wd, 40);
  }

  // scratch polyline arrays
  let PX = new Float64Array(4096), PY = new Float64Array(4096), PZ = new Float64Array(4096), PS = new Float64Array(4096);
  let LX = new Float64Array(4096), LZ = new Float64Array(4096), LM = new Float64Array(4096), NX = new Float64Array(4096);
  function grow(n) {
    if (PX.length >= n) return;
    const m = n + 1024;
    PX = new Float64Array(m); PY = new Float64Array(m); PZ = new Float64Array(m); PS = new Float64Array(m);
    LX = new Float64Array(m); LZ = new Float64Array(m); LM = new Float64Array(m); NX = new Float64Array(m);
  }

  /** densify road ri into PX/PY/PZ/PS (along distance); returns point count */
  function densify(ri, maxSeg, terr, bridge) {
    const R = core.D.r, P = R.pts, s = R.start[ri], n = R.npts[ri];
    let m = 0, acc = 0;
    for (let k = 0; k < n; k++) {
      const ax = P[3 * (s + k)], ay = P[3 * (s + k) + 1], az = P[3 * (s + k) + 2];
      if (k === n - 1) { grow(m + 2); PX[m] = ax; PY[m] = ay; PZ[m] = az; PS[m] = acc; m++; break; }
      const bx = P[3 * (s + k + 1)], by = P[3 * (s + k + 1) + 1], bz = P[3 * (s + k + 1) + 2];
      const L = Math.hypot(bx - ax, bz - az);
      const parts = Math.max(1, Math.ceil(L / maxSeg));
      grow(m + parts + 2);
      for (let j = 0; j < parts; j++) {
        const f = j / parts;
        PX[m] = ax + (bx - ax) * f; PZ[m] = az + (bz - az) * f; PY[m] = ay + (by - ay) * f; PS[m] = acc + L * f; m++;
      }
      acc += L;
    }
    if (!bridge && terr) for (let k = 0; k < m; k++) PY[k] = terr(PX[k], PZ[k]);
    if (!bridge) for (let k = 0; k < m; k++) if (PY[k] < 0.4) PY[k] = 0.4;
    // lateral frames (left normal, miter scale)
    for (let k = 0; k < m; k++) {
      let t1x = 0, t1z = 0, t2x = 0, t2z = 0;
      if (k > 0) { t1x = PX[k] - PX[k - 1]; t1z = PZ[k] - PZ[k - 1]; const l = Math.hypot(t1x, t1z) || 1; t1x /= l; t1z /= l; }
      if (k < m - 1) { t2x = PX[k + 1] - PX[k]; t2z = PZ[k + 1] - PZ[k]; const l = Math.hypot(t2x, t2z) || 1; t2x /= l; t2z /= l; }
      if (k === 0) { t1x = t2x; t1z = t2z; }
      if (k === m - 1) { t2x = t1x; t2z = t1z; }
      let tx = t1x + t2x, tz = t1z + t2z;
      const tl = Math.hypot(tx, tz);
      if (tl < 1e-4) { tx = t2x; tz = t2z; } else { tx /= tl; tz /= tl; }
      LX[k] = -tz; LZ[k] = tx; LM[k] = 1 / Math.max(0.55, tx * t2x + tz * t2z);
    }
    return m;
  }

  const OFFS = new Float64Array(6), PRI = new Int8Array(6);
  let emitted = 0;
  /** emit ribbon of the current densified road for sub-segments whose midpoint is in the node */
  function ribbon(m, x0, z0, size, terr, bridge, sidewalk, checkZones) {
    const nOff = sidewalk ? 6 : 2;
    const hwR = cur.hwR, hwT = cur.hwT;
    if (sidewalk) {
      OFFS[0] = -hwT; OFFS[1] = -hwR; OFFS[2] = -hwR; OFFS[3] = hwR; OFFS[4] = hwR; OFFS[5] = hwT;
      PRI[0] = 0; PRI[1] = 0; PRI[2] = cur.prio; PRI[3] = cur.prio; PRI[4] = 0; PRI[5] = 0;
    } else { OFFS[0] = -hwR; OFFS[1] = hwR; PRI[0] = cur.prio; PRI[1] = cur.prio; }
    const lift = bridge ? 0.02 : 0.1;
    let prevBase = -1;
    for (let k = 0; k + 1 < m; k++) {
      const mx = (PX[k] + PX[k + 1]) * 0.5, mz = (PZ[k] + PZ[k + 1]) * 0.5;
      if (!(mx >= x0 && mx < x0 + size && mz >= z0 && mz < z0 + size) || (checkZones && core.inZone(mx, mz))) { prevBase = -1; continue; }
      ensure(2 * nOff, 6 * nOff);
      // along-direction for normals
      let dx = PX[k + 1] - PX[k], dy = PY[k + 1] - PY[k], dz = PZ[k + 1] - PZ[k];
      const dl = Math.hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
      const base = [];
      for (const kk of [k, k + 1]) {
        if (kk === k && prevBase >= 0) { base.push(prevBase); continue; }
        const b0 = w.nv;
        for (let j = 0; j < nOff; j++) {
          const off = OFFS[j] * LM[kk];
          const x = PX[kk] + LX[kk] * off, z = PZ[kk] + LZ[kk] * off;
          let y = PY[kk];
          if (!bridge && terr) { y = terr(x, z); if (y < 0.4) y = 0.4; }
          // normal: lateral x along
          const lx = LX[kk], lz = LZ[kk];
          let nx = dy * lz - dz * 0, ny = dz * lx - dx * lz, nz = dx * 0 - dy * lx;
          if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const nl = Math.hypot(nx, ny, nz) || 1;
          vert(x, y + lift, z, nx / nl, ny / nl, nz / nl, PS[kk], OFFS[j], PRI[j]);
        }
        base.push(b0);
      }
      const A = base[0], B = base[1];
      for (let j = 0; j + 1 < nOff; j++) {
        if (sidewalk && (j === 1 || j === 3)) continue; // curb duplicates
        const a0 = A + j, a1 = A + j + 1, b0 = B + j, b1 = B + j + 1;
        // up-facing orientation
        const ax = PX[k] + LX[k] * OFFS[j], az = PZ[k] + LZ[k] * OFFS[j];
        const bx = PX[k + 1] + LX[k + 1] * OFFS[j], bz = PZ[k + 1] + LZ[k + 1] * OFFS[j];
        const cx = PX[k] + LX[k] * OFFS[j + 1], cz = PZ[k] + LZ[k] * OFFS[j + 1];
        const cy = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
        if (cy > 0) { tri(a0, b0, a1); tri(a1, b0, b1); } else { tri(a0, a1, b0); tri(a1, b1, b0); }
      }
      prevBase = B;
      emitted++;
    }
  }

  /** job = { kind: 'chunk'|'tile', x0, z0, size, q, terr, lc } */
  jobs.road = function (job) {
    const D = core.D, R = D.r;
    if (!R || !D.rIdx) return { result: { geo: null }, transfer: [] };
    const terr = core.makeSampler(job.terr);
    const lcs = core.makeClassSampler(job.lc);
    const { x0, z0, size, q } = job;
    const far = job.kind === 'tile', nearK = job.kind === 'near';
    const REG = core.REG, CH = C.CHUNK;
    const c0 = Math.floor((x0 - REG.minX) / CH), r0 = Math.floor((z0 - REG.minZ) / CH), mm = Math.round(size / CH);
    reset(q, x0 + size / 2, z0 + size / 2, 65536, 131072);
    emitted = 0;
    const seen = new Set();
    for (let r = r0; r < r0 + mm; r++) for (let c = c0; c < c0 + mm; c++) {
      if (c < 0 || r < 0 || c >= REG.cols || r >= REG.rows) continue;
      const ci = r * REG.cols + c;
      for (let k = D.rIdx.start[ci]; k < D.rIdx.start[ci + 1]; k++) {
        const ri = D.rIdx.items[k];
        if (seen.has(ri)) continue;
        seen.add(ri);
        const cls = R.cls[ri], fl = R.flags[ri];
        if (fl & 2) continue;                       // tunnel
        if (D.roadSkip && D.roadSkip[ri]) continue;  // landmark bridge decks (drawn by landmarks)
        if (far && !(cls <= 4 || cls === 10)) continue;
        const minor = cls === 6 || cls === 8 || cls === 9 || cls === 13;
        if (minor && !nearK) continue;           // alleys, driveways, paths: near chunks only
        const bridge = (fl & 1) !== 0;
        const m = densify(ri, far ? 60 : nearK ? 12 : cls >= 5 ? 24 : 18, terr, bridge);
        if (m < 2) continue;
        const hw = roadWidth(cls, R.width[ri]) * 0.5;
        let sidewalk = false;
        if (!far && !bridge && !(fl & 8) && (cls >= 2 && cls <= 7 && cls !== 6)) {
          const lc = lcs ? lcs(PX[m >> 1], PZ[m >> 1]) : 1;
          sidewalk = lc === 1 || lc === 2 || lc === 12 || lc === 15;
        }
        cur.cls = cls; cur.lanes = R.lanes[ri] || 0; cur.flags = fl; cur.prio = PRIO[cls] || 3;
        cur.hwR = hw; cur.hwT = sidewalk ? hw + (cls <= 3 ? 3.2 : 2.6) : hw;
        cur.seed = ri & 0x7fff;
        // marking mask: bit0 centre double-yellow, bit1 lane dashes, bit2 edge lines
        let mark = 0;
        if (cls <= 1) mark = 2 | 4 | ((fl & 4) ? 0 : 1);
        else if (cls <= 3) mark = 1 | (hw >= 7 ? 2 : 0);
        else if (cls === 4 && hw >= 5) mark = 1;
        if (fl & 8) mark = 4;
        cur.mark = mark;
        ribbon(m, x0, z0, size, terr, bridge, sidewalk, bridge);
      }
    }
    const geo = finish();
    return { result: { geo, segments: emitted }, transfer: geo ? [geo.pos.buffer, geo.nrm.buffer, geo.rd.buffer, geo.info.buffer, geo.idx.buffer] : [] };
  };

  // Lamp placement is deterministic and mirrored exactly by the road shader's light pools
  // (materials.js): same spacing (divides the 1536 m along-wrap), phase, side and type hashes.
  const hU = core.hashU;
  const ch1 = (a) => hU(((a | 0) + 1000000) >>> 0) / 4294967296;
  const ch3 = (a, b, c) => {
    const h1 = hU(Math.imul((a | 0) + 1000000, 747796405) >>> 0);
    const h2 = hU((Math.imul((b | 0) + 1000000, -1403630843) + ((c | 0) + 1000000)) >>> 0);
    return hU((h1 ^ h2) >>> 0) / 4294967296;
  };
  function lampType(h, fw) { return fw ? (h < 0.35 ? 0 : h < 0.95 ? 2 : 1) : (h < 0.6 ? 0 : h < 0.95 ? 2 : 1); }

  /** Global street lights: Float32 x, y, z, packed (type + 8·rand + 64·freeway) */
  jobs.lights = function () {
    const D = core.D, R = D.r;
    if (!R) return { result: { lights: new Float32Array(0) }, transfer: [] };
    const out = [];
    const P = R.pts;
    for (let ri = 0; ri < R.count; ri++) {
      const cls = R.cls[ri], fl = R.flags[ri];
      if (fl & 2) continue;
      if (D.roadSkip && D.roadSkip[ri]) continue;
      if (cls > 7 && cls !== 13) continue;
      const seed = ri & 0x7fff;
      const link = (fl & 8) !== 0;
      const fw = cls <= 1 || link;
      const both = !link && (cls === 2 || cls === 3);
      const svc = cls === 6 || cls === 13;
      const sp = fw ? 48 : both ? 32 : svc ? 51.2 : 38.4;
      const n = Math.round(1536 / sp);
      const ph = ch1(seed + 11) * sp;
      const ss = ch1(seed + 13) >= 0.5 ? 1 : 0;
      const pole = fw ? 13 : both ? 9.5 : svc ? 6 : 8;
      const off = roadWidth(cls, R.width[ri]) * 0.5 + 0.6;
      const s0 = R.start[ri], np = R.npts[ri];
      for (let set = 0; set < (both ? 2 : 1); set++) {
        let seg = 0, acc = 0;
        for (let k = 0; ; k++) {
          const sL = ph + (k + (set ? 0.5 : 0)) * sp;
          // advance the segment cursor to the one containing sL
          let L = 0;
          while (seg + 1 < np) {
            const ax = P[3 * (s0 + seg)], az = P[3 * (s0 + seg) + 2], bx = P[3 * (s0 + seg + 1)], bz = P[3 * (s0 + seg + 1) + 2];
            L = Math.hypot(bx - ax, bz - az);
            if (acc + L >= sL) break;
            acc += L; seg++;
          }
          if (seg + 1 >= np) break;
          const i0 = 3 * (s0 + seg), i1 = 3 * (s0 + seg + 1);
          const ax = P[i0], ay = P[i0 + 1], az = P[i0 + 2], bx = P[i1], by = P[i1 + 1], bz = P[i1 + 2];
          const f = L > 1e-6 ? (sL - acc) / L : 0;
          const lx = -(bz - az) / (L || 1), lz = (bx - ax) / (L || 1);
          const sideA = both ? (ss ? -1 : 1) : ((k + ss) % 2 === 0 ? 1 : -1);
          const side = set ? -sideA : sideA;
          const kk = k % n;
          const type = svc ? 4 : lampType(ch3(seed, kk + (set ? 97 : 0), 5), fw);
          const rnd8 = Math.floor(ch3(seed, kk + (set ? 97 : 0), 7) * 8);
          const x = ax + (bx - ax) * f, z = az + (bz - az) * f;
          const y = Math.max(ay + (by - ay) * f, 0.4);
          out.push(x + lx * off * side, y + pole, z + lz * off * side, type + rnd8 * 8 + (fw ? 64 : 0));
        }
      }
    }
    const Lf = new Float32Array(out);
    return { result: { lights: Lf }, transfer: [Lf.buffer] };
  };

  return jobs;
}
