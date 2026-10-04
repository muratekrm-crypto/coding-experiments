// Procedural geometry toolkit for the aircraft models.
//
// Every builder returns an INDEXED BufferGeometry with position / normal / uv in MODEL space
// (body frame of the design: nose -> -Z, up +Y, right wing +X). Parts are merged into a single
// SkinnedMesh per aircraft by PartBuilder (each part rigidly bound to one bone = one pivot), so a
// whole aircraft with ~30 moving surfaces renders in one draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * Monotone cubic (Fritsch–Carlson) interpolation through keys [[x, y], …] (x ascending).
 * Smooth, no overshoot — ideal for fuselage station tables.
 */
export function monotone(keys) {
  const n = keys.length;
  const xs = keys.map((k) => k[0]);
  const ys = keys.map((k) => k[1]);
  if (n === 1) return () => ys[0];
  const d = new Array(n - 1);
  for (let i = 0; i < n - 1; i++) d[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
  const m = new Array(n);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

/** Builds a station table function: keys { name: [[z, v], …] } -> f(z, out) filling out[name]. */
export function stationTable(keys) {
  const fns = Object.entries(keys).map(([k, v]) => [k, Array.isArray(v) ? monotone(v) : () => v]);
  return (z, out = {}) => {
    for (const [k, f] of fns) out[k] = f(z);
    return out;
  };
}

// ---------------------------------------------------------------------------------------------
// Fuselage-type lofts
// ---------------------------------------------------------------------------------------------

/**
 * Point of a super-elliptic cross-section. theta: 0 = bottom centre, π/2 = right side (+X),
 * π = top, 3π/2 = left side. Section: { cy, hTop, hBot, w, n, nBot?, wTop?, wBot?, cx? }.
 */
export function sectionPoint(sec, theta, out) {
  if (sec.point) return sec.point(sec, theta, out); // custom cross-section (e.g. the Hornet's body)
  return superellipsePoint(sec, theta, out);
}

/** The plain super-elliptic section point (see sectionPoint). */
export function superellipsePoint(sec, theta, out) {
  const s = Math.sin(theta);
  const c = -Math.cos(theta); // +1 top, -1 bottom
  const top = c >= 0;
  const n = top ? sec.n : sec.nBot ?? sec.n;
  const e = 2 / n;
  const ys = Math.sign(c) * Math.pow(Math.abs(c), e);
  const xs = Math.sign(s) * Math.pow(Math.abs(s), e);
  let w = sec.w;
  if (top && sec.wTop !== undefined) w = lerp(sec.w, sec.wTop, ys * ys);
  else if (!top && sec.wBot !== undefined) w = lerp(sec.w, sec.wBot, ys * ys);
  out.x = (sec.cx ?? 0) + w * xs;
  out.y = sec.cy + (top ? sec.hTop : sec.hBot) * ys;
  return out;
}

/**
 * Lofted surface through cross-sections along Z.
 * @param {object} o
 * @param {number[]} o.zs          stations (ascending)
 * @param {(z:number, out:object)=>object} o.section  section params at z (see sectionPoint)
 * @param {number} [o.radial=48]   segments around
 * @param {[number,number]} [o.theta=[0, 2π]]  partial lofts (e.g. only the upper half)
 * @param {{x,y,w,h}} [o.uv]       UV rect (0..1 atlas space; u along z, v along theta)
 * @param {boolean} [o.flip]       inward-facing (interior shells)
 * @returns {THREE.BufferGeometry} with userData.loft = { z0, z1, thetaAt… }
 */
export function loftGeometry({ zs, section, radial = 48, theta = [0, TAU], uv = { x: 0, y: 0, w: 1, h: 1 }, flip = false, capStart = false, capEnd = false }) {
  const rows = zs.length;
  const cols = radial + 1;
  const pos = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const z0 = zs[0];
  const z1 = zs[rows - 1];
  const full = Math.abs(theta[1] - theta[0] - TAU) < 1e-6;
  const sec = {};
  const p = { x: 0, y: 0 };
  for (let j = 0; j < rows; j++) {
    const z = zs[j];
    section(z, sec);
    for (let i = 0; i < cols; i++) {
      const t = theta[0] + ((theta[1] - theta[0]) * i) / radial;
      sectionPoint(sec, t, p);
      const k = j * cols + i;
      pos[k * 3] = p.x;
      pos[k * 3 + 1] = p.y;
      pos[k * 3 + 2] = z;
      uvs[k * 2] = uv.x + ((z - z0) / (z1 - z0 || 1)) * uv.w;
      uvs[k * 2 + 1] = uv.y + ((t - theta[0]) / (theta[1] - theta[0])) * uv.h;
    }
  }
  // grid normals by central differences (wraps around for full lofts -> no seam crease)
  const nrm = new Float32Array(pos.length);
  const ta = new THREE.Vector3();
  const tb = new THREE.Vector3();
  const n = new THREE.Vector3();
  const P = (j, i, v) => v.set(pos[(j * cols + i) * 3], pos[(j * cols + i) * 3 + 1], pos[(j * cols + i) * 3 + 2]);
  const A = new THREE.Vector3();
  const B = new THREE.Vector3();
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      let ip = i + 1;
      let im = i - 1;
      if (full) {
        if (ip >= cols) ip = 1;
        if (im < 0) im = cols - 2;
      } else {
        ip = Math.min(ip, cols - 1);
        im = Math.max(im, 0);
      }
      P(j, ip, A);
      P(j, im, B);
      ta.subVectors(A, B);
      const jp = Math.min(j + 1, rows - 1);
      const jm = Math.max(j - 1, 0);
      P(jp, i, A);
      P(jm, i, B);
      tb.subVectors(A, B);
      n.crossVectors(ta, tb);
      if (n.lengthSq() < 1e-12) {
        // degenerate (pointed tip): axial normal, blended slightly with the ring's direction
        n.set(0, 0, j === 0 ? -1 : 1);
      }
      n.normalize();
      if (flip) n.negate();
      const k = (j * cols + i) * 3;
      nrm[k] = n.x;
      nrm[k + 1] = n.y;
      nrm[k + 2] = n.z;
    }
  }
  // pointed tips: the ring right next to a degenerate ring gets a blended normal for a rounded look
  const index = [];
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < radial; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const d = a + cols;
      const c = d + 1;
      if (flip) index.push(a, d, b, b, d, c);
      else index.push(a, b, d, b, c, d);
    }
  }
  let geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(index);
  const caps = [];
  if (capStart) caps.push(capGeometry(geo, 0, cols, true, flip, capStart.u !== undefined ? capStart : null));
  if (capEnd) caps.push(capGeometry(geo, rows - 1, cols, false, flip, capEnd.u !== undefined ? capEnd : null));
  if (caps.length) geo = mergeGeometries([geo, ...caps]);
  return geo;
}

function capGeometry(src, row, cols, start, flip, sw) {
  const sp = src.attributes.position;
  const su = src.attributes.uv;
  const pos = [];
  const uv = [];
  const cx = new THREE.Vector3();
  for (let i = 0; i < cols - 1; i++) cx.add(new THREE.Vector3().fromBufferAttribute(sp, row * cols + i));
  cx.divideScalar(cols - 1);
  pos.push(cx.x, cx.y, cx.z);
  uv.push(su.getX(row * cols), su.getY(row * cols));
  for (let i = 0; i < cols; i++) {
    pos.push(sp.getX(row * cols + i), sp.getY(row * cols + i), sp.getZ(row * cols + i));
    uv.push(su.getX(row * cols + i), su.getY(row * cols + i));
  }
  const index = [];
  for (let i = 0; i < cols - 1; i++) {
    if (start !== flip) index.push(0, i + 2, i + 1);
    else index.push(0, i + 1, i + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nz = start !== flip ? -1 : 1;
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(cols + 1).fill(0).flatMap(() => [0, 0, nz]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  if (sw) swatchUV(g, sw);
  return g;
}

/**
 * Helpers to paint on a loft: maps (z, theta) <-> region-local (a, b) and solves theta for a
 * side-view height y (right side theta in [0, π], left side in [π, 2π]).
 */
export function loftMapper(zs, section, theta = [0, TAU]) {
  const z0 = zs[0];
  const z1 = zs[zs.length - 1];
  const sec = {};
  const p = { x: 0, y: 0 };
  const api = {
    z0,
    z1,
    a: (z) => (z - z0) / (z1 - z0),
    b: (t) => (t - theta[0]) / (theta[1] - theta[0]),
    /** theta on the right (side=1) or left (side=-1) at height y (clamped to the section). */
    thetaAtY(z, y, side = 1) {
      section(z, sec);
      let lo = 0;
      let hi = Math.PI;
      // y increases monotonically from bottom (0) to top (π) on the right side
      for (let k = 0; k < 30; k++) {
        const m = (lo + hi) / 2;
        sectionPoint(sec, m, p);
        if (p.y < y) lo = m;
        else hi = m;
      }
      const t = (lo + hi) / 2;
      return side > 0 ? t : TAU - t;
    },
    /** theta on the top half at lateral x. */
    thetaAtXTop(z, x) {
      section(z, sec);
      // x decreases monotonically over the top half (custom sections say where that half starts)
      let lo = sec.topStart ?? Math.PI / 2;
      let hi = 2 * Math.PI - lo;
      for (let k = 0; k < 30; k++) {
        const m = (lo + hi) / 2;
        sectionPoint(sec, m, p);
        if (p.x > x) lo = m;
        else hi = m;
      }
      return (lo + hi) / 2;
    },
    /** theta on the bottom half at lateral x (bottom centre = 0 / 2π). */
    thetaAtXBottom(z, x) {
      section(z, sec);
      // right half bottom: theta in [0, π/2], x increases from 0 to w
      let lo = 0;
      let hi = sec.botEnd ?? Math.PI / 2;
      const ax = Math.abs(x);
      for (let k = 0; k < 30; k++) {
        const m = (lo + hi) / 2;
        sectionPoint(sec, m, p);
        if (p.x < ax) lo = m;
        else hi = m;
      }
      const t = (lo + hi) / 2;
      return x >= 0 ? t : TAU - t;
    },
    point(z, t, out = { x: 0, y: 0, z: 0 }) {
      section(z, sec);
      sectionPoint(sec, t, p);
      out.x = p.x;
      out.y = p.y;
      out.z = z;
      return out;
    },
    section(z) {
      return { ...section(z, {}) };
    },
  };
  return api;
}

// ---------------------------------------------------------------------------------------------
// Lifting surfaces
// ---------------------------------------------------------------------------------------------

/** NACA 4-digit half thickness (closed trailing edge) at chord fraction x. */
export function nacaThickness(x, t) {
  const sx = Math.sqrt(Math.max(x, 0));
  return 5 * t * (0.2969 * sx - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x);
}

/** NACA camber line y and slope at chord fraction x. */
export function nacaCamber(x, m, p) {
  if (m <= 0) return [0, 0];
  if (x < p) return [(m / (p * p)) * (2 * p * x - x * x), ((2 * m) / (p * p)) * (p - x)];
  return [(m / ((1 - p) * (1 - p))) * (1 - 2 * p + 2 * p * x - x * x), ((2 * m) / ((1 - p) * (1 - p))) * (p - x)];
}

/**
 * A wing-like surface lofted through span stations.
 * Each station: { le: [x,y,z] (leading edge), chord, t (thickness ratio), twist (rad, + = nose up),
 *   up?: [x,y,z] (surface normal direction, default +Y), dir?: [x,y,z] (chord direction, default +Z aft),
 *   s?: span param 0..1 for UVs }.
 * Options: c0/c1 chord slice (control surfaces), m/p camber, nChord points per surface,
 *   capRoot/capTip, uv rect { x, y, w, h } (u = span s, v = wrap: 0 TE-upper … 0.5 LE … 1 TE-lower),
 *   symmetric: zero camber (fins), roundNose for slices with c0 > 0, teThick (fraction of chord).
 */
export function wingGeometry({ stations, c0 = 0, c1 = 1, m = 0.02, p = 0.4, nChord = 14, capRoot = true, capTip = true, uv = { x: 0, y: 0, w: 1, h: 1 }, roundNose, teThick = 0.004, mirror = false, noseScale = 1, capSw = null }) {
  const trueLE = c0 <= 0.001 && stations.every((st) => (st.c0 ?? c0) <= 0.001);
  roundNose ??= !trueLE;
  const thick = (x, t) => Math.max(nacaThickness(x, t), (teThick * x) / 2);
  const upper = (x, t) => {
    const [yc] = nacaCamber(x, m, p);
    return [x, yc + thick(x, t)];
  };
  const lower = (x, t) => {
    const [yc] = nacaCamber(x, m, p);
    return [x, yc - thick(x, t)];
  };
  // profile loop per station (same topology everywhere; slice bounds may vary per station)
  const buildLoop = (t, a0, a1) => {
    const cs = [];
    for (let k = 0; k <= nChord; k++) {
      const f = k / nChord;
      const g = trueLE ? 1 - Math.cos((f * Math.PI) / 2) : f;
      cs.push(lerp(a0, a1, g));
    }
    const L = [];
    for (let k = cs.length - 1; k >= 0; k--) {
      const [x, y] = upper(cs[k], t);
      L.push({ x, y, v: 0.5 * (1 - cs[k]), hard: k === cs.length - 1 });
    }
    if (trueLE) {
      for (let k = 1; k < cs.length; k++) {
        const [x, y] = lower(cs[k], t);
        L.push({ x, y, v: 0.5 * (1 + cs[k]), hard: k === cs.length - 1 });
      }
    } else {
      const [, yu] = upper(a0, t);
      const [, yl] = lower(a0, t);
      const yc = (yu + yl) / 2;
      const r = Math.max((yu - yl) / 2, 1e-4);
      const segs = roundNose ? 6 : 1;
      L[L.length - 1].hard = !roundNose;
      for (let k = 1; k < segs; k++) {
        const a = Math.PI / 2 + (Math.PI * k) / segs;
        L.push({ x: a0 + Math.cos(a) * r * noseScale, y: yc + Math.sin(a) * r, v: 0.5 * (1 - a0) + (k / segs) * a0, hard: false });
      }
      for (let k = 0; k < cs.length; k++) {
        const [x, y] = lower(cs[k], t);
        L.push({ x, y, v: 0.5 * (1 + cs[k]), hard: (k === 0 && !roundNose) || k === cs.length - 1 });
      }
    }
    return L;
  };
  // rear closure: when c1 < 1 the slice ends in a flat face between lower TE and upper TE
  const closedTE = stations.every((st) => (st.c1 ?? c1) >= 0.999);

  const pos = [];
  const uvs = [];
  const index = [];
  const ns = stations.length;
  const tmpUp = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const tmpSide = new THREE.Vector3();
  const rowsVerts = []; // per station: array of vertex indices (duplicated at hard points)
  let vcount = 0;
  const frames = stations.map((st) => {
    const up = tmpUp.fromArray(st.up ?? [0, 1, 0]).clone().normalize();
    const dir = tmpDir.fromArray(st.dir ?? [0, 0, 1]).clone();
    // orthogonalise dir against up
    dir.addScaledVector(up, -dir.dot(up)).normalize();
    // twist: rotate dir and up about the span axis (side = dir x up)
    const side = tmpSide.crossVectors(dir, up).clone().normalize();
    if (st.twist) {
      const q = new THREE.Quaternion().setFromAxisAngle(side, -(st.twist || 0));
      dir.applyQuaternion(q);
      up.applyQuaternion(q);
    }
    return { up, dir };
  });
  let loopLen = 0;
  for (let j = 0; j < ns; j++) {
    const st = stations[j];
    const L = buildLoop(st.t, st.c0 ?? c0, st.c1 ?? c1);
    loopLen = L.length;
    const { up, dir } = frames[j];
    const le = new THREE.Vector3().fromArray(st.le);
    const row = [];
    const s = st.s ?? j / (ns - 1);
    for (let k = 0; k < L.length; k++) {
      const q = L[k];
      const P = le.clone().addScaledVector(dir, q.x * st.chord).addScaledVector(up, q.y * st.chord);
      const reps = q.hard ? 2 : 1;
      const ids = [];
      for (let r = 0; r < reps; r++) {
        pos.push(P.x, P.y, P.z);
        uvs.push(uv.x + s * uv.w, uv.y + q.v * uv.h);
        ids.push(vcount++);
      }
      row.push(ids);
    }
    rowsVerts.push(row);
  }
  // Quads between consecutive loop points, using the "outgoing" copy of hard vertices for the
  // segment starting there and the "incoming" copy for the segment ending there.
  const outId = (ids) => ids[ids.length - 1];
  const inId = (ids) => ids[0];
  for (let j = 0; j < ns - 1; j++) {
    const A = rowsVerts[j];
    const B = rowsVerts[j + 1];
    for (let k = 0; k < loopLen - 1; k++) {
      const a = outId(A[k]);
      const b = inId(A[k + 1]);
      const c = inId(B[k + 1]);
      const d = outId(B[k]);
      index.push(a, d, b, b, d, c);
    }
    if (!closedTE) {
      // rear face: last (lower TE) -> first (upper TE)
      const a = outId(A[loopLen - 1]);
      const b = inId(A[0]);
      const c = inId(B[0]);
      const d = outId(B[loopLen - 1]);
      index.push(a, d, b, b, d, c);
    }
  }
  let geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(index);
  // fix orientation: normals must point away from the chord plane on the upper surface
  geo.computeVertexNormals();
  const n0 = new THREE.Vector3().fromBufferAttribute(geo.attributes.normal, outId(rowsVerts[0][Math.floor(loopLen / 4)]));
  if (n0.dot(frames[0].up) < 0) {
    for (let i = 0; i < index.length; i += 3) {
      const t = index[i + 1];
      index[i + 1] = index[i + 2];
      index[i + 2] = t;
    }
    geo.setIndex(index);
    geo.computeVertexNormals();
  }
  const caps = [];
  const capAt = (j, outward) => {
    const g = new THREE.BufferGeometry();
    const p = [];
    const u = [];
    const row = rowsVerts[j];
    const ids = row.map((r) => r[0]);
    const c = new THREE.Vector3();
    for (const id of ids) c.add(new THREE.Vector3(pos[id * 3], pos[id * 3 + 1], pos[id * 3 + 2]));
    c.divideScalar(ids.length);
    p.push(c.x, c.y, c.z);
    u.push(uvs[ids[0] * 2], uvs[ids[0] * 2 + 1] * 0 + uv.y + 0.25 * uv.h);
    for (const id of ids) {
      p.push(pos[id * 3], pos[id * 3 + 1], pos[id * 3 + 2]);
      u.push(uvs[id * 2], uvs[id * 2 + 1]);
    }
    const idx = [];
    for (let k = 0; k < ids.length; k++) idx.push(0, 1 + k, 1 + ((k + 1) % ids.length));
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const nn = new THREE.Vector3().fromBufferAttribute(g.attributes.normal, 0);
    if (nn.dot(outward) < 0) {
      for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
      g.setIndex(idx);
      g.computeVertexNormals();
    }
    // flat cap: force the face normal on all cap vertices
    const nrm = g.attributes.normal;
    g.computeVertexNormals();
    const fn = new THREE.Vector3().fromBufferAttribute(nrm, 0).normalize();
    for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, fn.x, fn.y, fn.z);
    if (capSw) swatchUV(g, capSw);
    return g;
  };
  const spanDir = (j0, j1) =>
    new THREE.Vector3().fromArray(stations[j1].le).sub(new THREE.Vector3().fromArray(stations[j0].le)).normalize();
  if (capRoot) caps.push(capAt(0, spanDir(1, 0)));
  if (capTip) caps.push(capAt(ns - 1, spanDir(ns - 2, ns - 1)));
  if (caps.length) geo = mergeGeometries([geo, ...caps]);
  if (mirror) geo = mirrorX(geo);
  return geo;
}

/** Mirror a geometry across X = 0 (flips winding so faces stay outward). */
export function mirrorX(geo) {
  const g = geo.clone();
  const p = g.attributes.position;
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    p.setX(i, -p.getX(i));
    if (n) n.setX(i, -n.getX(i));
  }
  const idx = g.index.array;
  for (let i = 0; i < idx.length; i += 3) {
    const t = idx[i + 1];
    idx[i + 1] = idx[i + 2];
    idx[i + 2] = t;
  }
  g.index.needsUpdate = true;
  return g;
}

// ---------------------------------------------------------------------------------------------
// Small parts
// ---------------------------------------------------------------------------------------------

/** Lathe around the local Y axis from a profile [[r, y], …]; then orient with a matrix. */
export function lathe(profile, segments = 24, uvRect = null) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0), y));
  const g = new THREE.LatheGeometry(pts, segments);
  if (uvRect) remapUV(g, uvRect);
  return g;
}

/** Remap a geometry's 0..1 UVs into an atlas rect. */
export function remapUV(g, r) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, r.x + uv.getX(i) * r.w, r.y + uv.getY(i) * r.h);
  return g;
}

/** Point all UVs at one atlas texel area (solid-colour swatch). */
export function swatchUV(g, sw) {
  let uv = g.attributes.uv;
  if (!uv) {
    uv = new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2);
    g.setAttribute('uv', uv);
  }
  for (let i = 0; i < uv.count; i++) uv.setXY(i, sw.u, sw.v);
  return g;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/** Cylinder-like strut between two points. radius may be [rx, rz] for an elliptic (streamlined) strut. */
export function strut(a, b, radius, { segments = 10, sw = null, chordDir = null, capped = true, r1 = null } = {}) {
  const A = new THREE.Vector3().fromArray(a);
  const B = new THREE.Vector3().fromArray(b);
  const len = A.distanceTo(B);
  const rx = Array.isArray(radius) ? radius[0] : radius;
  const rz = Array.isArray(radius) ? radius[1] : radius;
  const g = new THREE.CylinderGeometry(1, 1, len, segments, 1, !capped);
  // scale to elliptic + taper
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const top = p.getY(i) > 0;
    const k = top && r1 != null ? r1 / rx : 1;
    p.setXYZ(i, p.getX(i) * rx * k, p.getY(i), p.getZ(i) * rz * k);
  }
  g.computeVertexNormals();
  const dir = B.clone().sub(A).normalize();
  _q.setFromUnitVectors(_up, dir);
  // align the ellipse's long axis (local Z after rotation) with chordDir when given
  if (chordDir) {
    const cd = new THREE.Vector3().fromArray(chordDir);
    const localZ = new THREE.Vector3(0, 0, 1).applyQuaternion(_q);
    const target = cd.addScaledVector(dir, -cd.dot(dir)).normalize();
    const ang = Math.atan2(new THREE.Vector3().crossVectors(localZ, target).dot(dir), localZ.dot(target));
    _q.premultiply(new THREE.Quaternion().setFromAxisAngle(dir, ang));
  }
  _m.compose(A.clone().add(B).multiplyScalar(0.5), _q, _s.set(1, 1, 1));
  g.applyMatrix4(_m);
  if (sw) swatchUV(g, sw);
  return g;
}

/** Ellipsoid / sphere. */
export function ellipsoid(center, radii, { w = 16, h = 10, sw = null } = {}) {
  const g = new THREE.SphereGeometry(1, w, h);
  g.scale(radii[0], radii[1], radii[2]);
  g.translate(center[0], center[1], center[2]);
  if (sw) swatchUV(g, sw);
  return g;
}

/** Box with optional swatch. */
export function box(center, size, { sw = null, rot = null } = {}) {
  const g = new THREE.BoxGeometry(size[0], size[1], size[2]);
  if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
  g.translate(center[0], center[1], center[2]);
  if (sw) swatchUV(g, sw);
  return g;
}

/** Rounded box via a superellipse loft along Z (nice bevelled boxes for panels, seats, pods). */
export function roundedBox(center, size, { n = 6, radial = 24, sw = null, uv = null, rows = 2 } = {}) {
  const [w, h, d] = size;
  const zs = [];
  for (let i = 0; i <= rows; i++) zs.push(center[2] - d / 2 + (d * i) / rows);
  const g = loftGeometry({ zs, section: (z, o) => Object.assign(o, { cy: center[1], hTop: h / 2, hBot: h / 2, w: w / 2, n, cx: center[0] }), radial, capStart: true, capEnd: true, uv: uv ?? { x: 0, y: 0, w: 1, h: 1 } });
  if (sw) swatchUV(g, sw);
  return g;
}

/**
 * Tyre + hub as one lathe about the X axis. Returns geometry centred at `center`.
 * rOut: tyre radius, width, rHub: rim radius. Tyre and hub use separate swatches.
 */
export function wheel(center, rOut, width, { rHub = rOut * 0.55, segments = 24, tyreSw, hubSw, spokes = 5 } = {}) {
  const hw = width / 2;
  // tyre: rounded profile (r, y) with y along the axle
  const tyre = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / steps;
    const r = rHub * 1.02 + (rOut - rHub * 1.02) * (0.62 + 0.38 * Math.cos(a));
    const y = hw * Math.sin(a) * (0.75 + 0.25 * Math.cos(a));
    tyre.push([r, y]);
  }
  // close the tyre inner rim
  tyre.unshift([rHub * 1.02, -hw * 0.82]);
  tyre.push([rHub * 1.02, hw * 0.82]);
  const gT = lathe(tyre, segments);
  if (tyreSw) swatchUV(gT, tyreSw);
  // hub: dished disc on both sides
  const hub = [
    [0.001, hw * 0.55],
    [rHub * 0.35, hw * 0.6],
    [rHub * 0.55, hw * 0.45],
    [rHub * 1.02, hw * 0.8],
    [rHub * 1.02, -hw * 0.8],
    [rHub * 0.55, -hw * 0.45],
    [rHub * 0.35, -hw * 0.6],
    [0.001, -hw * 0.55],
  ];
  const gH = lathe(hub.reverse(), Math.max(12, segments - 6));
  if (hubSw) swatchUV(gH, hubSw);
  const parts = [gT, gH];
  // bolt bumps make rotation readable
  for (let k = 0; k < spokes; k++) {
    const a = (k / spokes) * TAU;
    for (const side of [1, -1]) {
      const b = new THREE.CylinderGeometry(rHub * 0.09, rHub * 0.09, hw * 0.25, 6);
      b.translate(Math.cos(a) * rHub * 0.42, side * hw * 0.6, Math.sin(a) * rHub * 0.42);
      if (hubSw) swatchUV(b, tyreSw ?? hubSw);
      parts.push(b);
    }
  }
  const g = mergeGeometries(parts.map(cleanAttrs));
  g.rotateZ(-Math.PI / 2); // axle along X
  g.translate(center[0], center[1], center[2]);
  return g;
}

/** Keep only position/normal/uv (so heterogeneous primitives merge). Ensures indexed. */
export function cleanAttrs(g) {
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (!g.index) {
    const n = g.attributes.position.count;
    const idx = new (n > 65535 ? Uint32Array : Uint16Array)(n);
    for (let i = 0; i < n; i++) idx[i] = i;
    g.setIndex(new THREE.BufferAttribute(idx, 1));
  }
  g.morphAttributes = {};
  return g;
}

// ---------------------------------------------------------------------------------------------
// Part assembly -> one SkinnedMesh
// ---------------------------------------------------------------------------------------------

/**
 * Collects geometries per bone (pivot) and builds a single SkinnedMesh.
 *   const pb = new PartBuilder();
 *   pb.bone('gearL', 'root', [x,y,z]);   // pivot in model space; parent by name
 *   pb.add(geometry, 'gearL');
 *   const { mesh, bones } = pb.build(material);
 * Bones have identity rest rotation, so an animation is just bone.quaternion.setFromAxisAngle(axis, a)
 * (axis in model space at rest) and/or bone.position = rest + offset.
 */
export class PartBuilder {
  constructor() {
    this.boneDefs = [{ name: 'root', parent: null, pivot: [0, 0, 0] }];
    this.byName = new Map([['root', 0]]);
    this.geoms = [];
    this.extra = []; // { name, geometry } non-skinned (e.g. glass) parts
  }

  bone(name, parent = 'root', pivot = [0, 0, 0]) {
    if (this.byName.has(name)) return this.byName.get(name);
    if (!this.byName.has(parent)) throw new Error(`PartBuilder: unknown parent bone ${parent}`);
    this.boneDefs.push({ name, parent, pivot });
    this.byName.set(name, this.boneDefs.length - 1);
    return this.boneDefs.length - 1;
  }

  has(name) {
    return this.byName.has(name);
  }

  add(geometry, boneName = 'root') {
    if (!geometry) return;
    const bi = this.byName.get(boneName);
    if (bi === undefined) throw new Error(`PartBuilder: unknown bone ${boneName}`);
    const g = cleanAttrs(geometry);
    const n = g.attributes.position.count;
    const si = new Uint16Array(n * 4);
    const sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      si[i * 4] = bi;
      sw[i * 4] = 1;
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    this.geoms.push(g);
  }

  /** Builds { mesh (SkinnedMesh), bones {name: Bone}, skeleton, geometry }. */
  build(material, { name = 'aircraft' } = {}) {
    const geometry = mergeGeometries(this.geoms);
    for (const g of this.geoms) g.dispose();
    this.geoms = [];
    const bones = [];
    const byName = {};
    for (const def of this.boneDefs) {
      const b = new THREE.Bone();
      b.name = def.name;
      const parent = def.parent === null ? null : bones[this.byName.get(def.parent)];
      const pp = def.parent === null ? [0, 0, 0] : this.boneDefs[this.byName.get(def.parent)].pivot;
      b.position.set(def.pivot[0] - pp[0], def.pivot[1] - pp[1], def.pivot[2] - pp[2]);
      b.userData.rest = b.position.clone();
      if (parent) parent.add(b);
      bones.push(b);
      byName[def.name] = b;
    }
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.name = name;
    mesh.add(bones[0]);
    mesh.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(bones);
    mesh.bind(skeleton, new THREE.Matrix4());
    geometry.computeBoundingSphere();
    mesh.boundingSphere = geometry.boundingSphere.clone();
    mesh.boundingSphere.radius *= 1.15; // moving parts never leave this
    mesh.boundingBox = null;
    return { mesh, bones: byName, skeleton, geometry };
  }
}

/** Triangle count of a geometry. */
export function triCount(g) {
  return g.index ? g.index.count / 3 : g.attributes.position.count / 3;
}
