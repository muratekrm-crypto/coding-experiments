// Procedural geometry helpers for the aircraft models.
//
// Everything returns *indexed* BufferGeometry with position / normal / uv so the model builder can
// merge parts per material. Coordinates are model space (body frame: nose -Z, up +Y, right +X).
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const vec = V;

/** Signed power: sign(x)·|x|^p (superellipse helper). */
export function spow(x, p) {
  return Math.sign(x) * Math.pow(Math.abs(x), p);
}

/**
 * Monotone cubic (PCHIP) interpolation: no overshoot, so radii never go negative near the nose.
 * @param {number[]} xs strictly increasing
 * @param {number[]} ys
 * @returns {(x:number)=>number}
 */
export function pchip(xs, ys) {
  const n = xs.length;
  if (n === 1) return () => ys[0];
  const h = [];
  const d = [];
  for (let i = 0; i < n - 1; i++) {
    h[i] = xs[i + 1] - xs[i];
    d[i] = (ys[i + 1] - ys[i]) / h[i];
  }
  const m = new Array(n);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i];
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * ys[i] +
      (t3 - 2 * t2 + t) * h[i] * m[i] +
      (-2 * t3 + 3 * t2) * ys[i + 1] +
      (t3 - t2) * h[i] * m[i + 1]
    );
  };
}

function makeGeo(pos, uv, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Flip triangle winding of an indexed geometry (and recompute normals). */
function flipWinding(g) {
  const idx = g.index.array;
  for (let i = 0; i < idx.length; i += 3) {
    const t = idx[i + 1];
    idx[i + 1] = idx[i + 2];
    idx[i + 2] = t;
  }
  g.index.needsUpdate = true;
}

/**
 * Loft a surface through rings of points (all rings have the same number of points).
 * uv.x = ring index (0..1 along the stations), uv.y = point index (0..1 around the ring).
 * Orientation is fixed automatically so faces point away from `centers` (default: ring centroids).
 */
export function loft(rings, { closed = false, centers = null, flip = false } = {}) {
  const N = rings.length;
  const M = rings[0].length;
  const cols = closed ? M + 1 : M;
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < cols; j++) {
      const p = rings[i][j % M];
      pos.push(p.x, p.y, p.z);
      uv.push(N > 1 ? i / (N - 1) : 0, j / (cols - 1));
    }
  }
  for (let i = 0; i < N - 1; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + j + 1;
      const d = i * cols + j + 1;
      idx.push(a, b, d, b, c, d);
    }
  }
  const g = makeGeo(pos, uv, idx);
  // orientation test
  const cs = centers || rings.map((r) => r.reduce((acc, p) => acc.add(p), V()).multiplyScalar(1 / r.length));
  let s = 0;
  const pa = V(), pb = V(), pc = V(), n = V(), e1 = V(), e2 = V();
  const P = g.attributes.position;
  for (let t = 0; t < idx.length; t += 3) {
    pa.fromBufferAttribute(P, idx[t]);
    pb.fromBufferAttribute(P, idx[t + 1]);
    pc.fromBufferAttribute(P, idx[t + 2]);
    n.crossVectors(e1.subVectors(pb, pa), e2.subVectors(pc, pa));
    const ring = Math.min(N - 1, Math.floor(idx[t] / cols));
    s += n.dot(e1.copy(pa).add(pb).add(pc).multiplyScalar(1 / 3).sub(cs[ring]));
  }
  if ((s < 0) !== flip) flipWinding(g);
  g.computeVertexNormals();
  if (closed) {
    // weld normals across the uv seam
    const Nrm = g.attributes.normal;
    for (let i = 0; i < N; i++) {
      const a = i * cols;
      const b = i * cols + cols - 1;
      n.fromBufferAttribute(Nrm, a).add(e1.fromBufferAttribute(Nrm, b)).normalize();
      Nrm.setXYZ(a, n.x, n.y, n.z);
      Nrm.setXYZ(b, n.x, n.y, n.z);
    }
  }
  return g;
}

/** Triangle fan cap over a ring, facing `outward`. */
export function cap(ring, outward, center = null, capUV = [0.5, 0.5]) {
  const c = center || ring.reduce((acc, p) => acc.add(p), V()).multiplyScalar(1 / ring.length);
  const pos = [c.x, c.y, c.z];
  const uv = [capUV[0], capUV[1]];
  for (const p of ring) {
    pos.push(p.x, p.y, p.z);
    uv.push(capUV[0], capUV[1]);
  }
  const idx = [];
  const M = ring.length;
  for (let j = 0; j < M; j++) idx.push(0, 1 + j, 1 + ((j + 1) % M));
  const g = makeGeo(pos, uv, idx);
  // orient
  const e1 = V().subVectors(ring[1 % M], c);
  const e2 = V().subVectors(ring[2 % M], c);
  const nn = V().crossVectors(e1, e2);
  let s = 0;
  for (let j = 0; j < M; j++) {
    e1.subVectors(ring[j], c);
    e2.subVectors(ring[(j + 1) % M], c);
    s += nn.crossVectors(e1, e2).dot(outward);
  }
  if (s < 0) flipWinding(g);
  // flat normals
  const nrm = [];
  const o = outward.clone().normalize();
  for (let i = 0; i < M + 1; i++) nrm.push(o.x, o.y, o.z);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  return g;
}

/**
 * Superellipse-section body (fuselage, nacelle, tank, canopy...).
 * keys: [{ z, y, w, ht, hb, nt?, nb?, x? }] — w = half width, ht/hb = half height above/below y,
 * n = superellipse exponent (2 = ellipse, higher = boxier). Interpolated with PCHIP.
 * uv: u = along z (0 at first key), v = angle / 2π starting at the top, going over the LEFT side first
 * (so v 0..0.5 = left side, 0.5..1 = right side).
 * opts.arc = [a0, a1] (fractions of the full turn) builds only part of the ring (e.g. a canopy top).
 */
export function profileFns(keys) {
  const zs = keys.map((k) => k.z);
  const f = {};
  for (const name of ['y', 'w', 'ht', 'hb', 'nt', 'nb', 'x']) {
    const ys = keys.map((k) => k[name] ?? (name === 'nt' || name === 'nb' ? k.n ?? 2 : 0));
    f[name] = pchip(zs, ys);
  }
  f.z0 = zs[0];
  f.z1 = zs[zs.length - 1];
  /** v (0..0.5, left side) of the surface point at height y (clamped) at station z */
  f.v = (z, y) => {
    const yc = f.y(z);
    const up = y >= yc;
    const h = Math.max(1e-4, up ? f.ht(z) : f.hb(z));
    const n = up ? f.nt(z) : f.nb(z);
    const r = Math.min(1, Math.max(-1, (y - yc) / h));
    const c = spow(r, n / 2);
    return Math.acos(Math.min(1, Math.max(-1, c))) / (2 * Math.PI);
  };
  /** height of the surface point with left-side v at station z */
  f.yAt = (z, v) => {
    const th = v * 2 * Math.PI;
    const c = Math.cos(th);
    return f.y(z) + (c >= 0 ? f.ht(z) : f.hb(z)) * spow(c, 2 / (c >= 0 ? f.nt(z) : f.nb(z)));
  };
  return f;
}

export function body(keys, { stations = 40, radial = 32, arc = null, cluster = 0.35, capStart = false, capEnd = false, zRange = null } = {}) {
  const zs = keys.map((k) => k.z);
  const f = profileFns(keys);
  const z0 = zs[0];
  const z1 = zs[zs.length - 1];
  const rings = [];
  const zList = [];
  const za = zRange ? zRange[0] : z0;
  const zb = zRange ? zRange[1] : z1;
  for (let i = 0; i <= stations; i++) {
    const s = i / stations;
    const sc = (1 - Math.cos(Math.PI * s)) / 2;
    const z = za + (zb - za) * (s * (1 - cluster) + sc * cluster);
    zList.push(z);
  }
  const a0 = arc ? arc[0] : 0;
  const a1 = arc ? arc[1] : 1;
  const M = arc ? radial + 1 : radial;
  for (const z of zList) {
    const yc = f.y(z);
    const xc = f.x(z);
    const w = Math.max(f.w(z), 1e-4);
    const ht = Math.max(f.ht(z), 1e-4);
    const hb = Math.max(f.hb(z), 1e-4);
    const nt = f.nt(z);
    const nb = f.nb(z);
    const ring = [];
    for (let j = 0; j < M; j++) {
      const th = 2 * Math.PI * (a0 + ((a1 - a0) * j) / (arc ? radial : radial));
      const s = Math.sin(th);
      const c = Math.cos(th);
      const n = c >= 0 ? nt : nb;
      const x = xc - w * spow(s, 2 / n);
      const y = yc + (c >= 0 ? ht : hb) * spow(c, 2 / n);
      ring.push(V(x, y, z));
    }
    rings.push(ring);
  }
  const centers = zList.map((z) => V(f.x(z), f.y(z), z));
  const g = loft(rings, { closed: !arc, centers });
  // remap uv: x = along z, y = around (closed ring handled by loft's seam column)
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const ri = Math.round(uv.getX(i) * stations);
    const u = (zList[ri] - z0) / (z1 - z0 || 1);
    const v = a0 + (a1 - a0) * uv.getY(i);
    uv.setXY(i, u, v);
  }
  const parts = [g];
  if (capStart) parts.push(cap(rings[0], V(0, 0, -1), centers[0], [0.002, 0.25]));
  if (capEnd) parts.push(cap(rings[rings.length - 1], V(0, 0, 1), centers[centers.length - 1], [0.998, 0.25]));
  return parts.length > 1 ? merge(parts) : g;
}

/** NACA-ish airfoil (x in 0..1): returns [upperY, lowerY] as fraction of chord. */
export function airfoil(x, t, camber = 0.02, p = 0.4) {
  const xx = Math.min(Math.max(x, 0), 1);
  const yt = 5 * t * (0.2969 * Math.sqrt(xx) - 0.126 * xx - 0.3516 * xx * xx + 0.2843 * xx ** 3 - 0.1036 * xx ** 4);
  const yc = xx < p ? (camber / (p * p)) * (2 * p * xx - xx * xx) : (camber / ((1 - p) ** 2)) * (1 - 2 * p + 2 * p * xx - xx * xx);
  return [yc + yt + 0.0015, yc - yt - 0.0015];
}

/**
 * Wing / tail surface through span stations.
 * stations: [{ le: Vector3 (leading edge point), chord, t (thickness ratio), chordDir?, upDir? }]
 * f0..f1: chord window (0 = leading edge, 1 = trailing edge) so control surfaces can be cut out.
 * Returns merged geometry (smooth surfaces, sharp cut faces, capped ends).
 */
export function wing(stations, { f0 = 0, f1 = 1, n = 12, camber = 0.02, capRoot = true, capTip = true, round = 0 } = {}) {
  const xs = [];
  if (f0 === 0) {
    for (let k = 0; k <= n; k++) xs.push(f1 * (1 - Math.cos((k / n) * (Math.PI / 2))));
  } else {
    const m = Math.max(2, Math.round(n / 3));
    for (let k = 0; k <= m; k++) xs.push(f0 + ((f1 - f0) * k) / m);
  }
  const rings = [];
  const centers = [];
  let U = 0;
  for (const st of stations) {
    const cd = st.chordDir || V(0, 0, 1);
    const ud = st.upDir || V(0, 1, 0);
    const cam = st.camber ?? camber;
    const upper = [];
    const lower = [];
    for (let k = xs.length - 1; k >= 0; k--) {
      const [yu] = airfoil(xs[k], st.t, cam);
      upper.push(st.le.clone().addScaledVector(cd, xs[k] * st.chord).addScaledVector(ud, yu * st.chord));
    }
    for (let k = f0 === 0 ? 1 : 0; k < xs.length; k++) {
      const [, yl] = airfoil(xs[k], st.t, cam);
      lower.push(st.le.clone().addScaledVector(cd, xs[k] * st.chord).addScaledVector(ud, yl * st.chord));
    }
    U = upper.length;
    const ring = upper.concat(lower);
    rings.push(ring);
    const mid = (f0 + f1) / 2;
    const [a, b] = airfoil(mid, st.t, cam);
    centers.push(st.le.clone().addScaledVector(cd, mid * st.chord).addScaledVector(ud, ((a + b) / 2) * st.chord));
  }
  const sub = (i0, i1) => rings.map((r) => r.slice(i0, i1));
  const parts = [];
  if (f0 === 0) {
    parts.push(loft(rings, { centers }));
  } else {
    parts.push(loft(sub(0, U), { centers }));
    parts.push(loft(sub(U, rings[0].length), { centers }));
    parts.push(loft(rings.map((r) => [r[U - 1], r[U]]), { centers }));
  }
  // trailing edge (or aft cut) face
  const last = rings[0].length - 1;
  parts.push(loft(rings.map((r) => [r[last], r[0]]), { centers }));
  const spanDir = V().subVectors(stations[stations.length - 1].le, stations[0].le).normalize();
  if (capRoot) parts.push(cap(rings[0], spanDir.clone().negate(), centers[0]));
  if (capTip) {
    if (round > 0) {
      // rounded tip: shrink the section towards its mean line over a short distance
      const tipRing = rings[rings.length - 1];
      const c = centers[centers.length - 1];
      const r2 = [tipRing];
      const steps = 3;
      for (let s = 1; s <= steps; s++) {
        const k = s / steps;
        const scale = Math.cos((k * Math.PI) / 2);
        r2.push(
          tipRing.map((p) => {
            const q = p.clone().sub(c);
            const along = q.dot(stations[stations.length - 1].chordDir || V(0, 0, 1));
            const cd = (stations[stations.length - 1].chordDir || V(0, 0, 1)).clone().multiplyScalar(along);
            const perp = q.clone().sub(cd);
            return c.clone().add(cd.multiplyScalar(0.6 + 0.4 * scale)).add(perp.multiplyScalar(scale)).addScaledVector(spanDir, round * Math.sin((k * Math.PI) / 2));
          })
        );
      }
      const cc = r2.map((r) => r.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / r.length));
      parts.push(loft(r2, { centers: cc.map((x, i) => (i === 0 ? c : x.clone().addScaledVector(spanDir, -0.5 * round))) }));
    } else {
      parts.push(cap(rings[rings.length - 1], spanDir, centers[centers.length - 1]));
    }
  }
  return merge(parts);
}

/** Cylinder/cone between two points (radii r0 at a, r1 at b). */
export function cylinderBetween(a, b, r0, r1 = r0, radial = 10, capped = true) {
  const dir = V().subVectors(b, a);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, radial, 1, !capped);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.normalize());
  const m = new THREE.Matrix4().compose(V().addVectors(a, b).multiplyScalar(0.5), q, V(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}

/** Streamlined strut (elliptical section) between two points, flattened along `thinDir`. */
export function strut(a, b, width, thick, thinDir = V(1, 0, 0), radial = 10) {
  const g = new THREE.CylinderGeometry(0.5, 0.5, 1, radial, 1, false);
  const dir = V().subVectors(b, a);
  const len = dir.length();
  g.scale(width, len, thick); // local x = chord (wide), z = thin
  // orient: local y -> dir, local z -> thinDir (projected)
  const y = dir.normalize();
  const z = thinDir.clone().sub(y.clone().multiplyScalar(thinDir.dot(y))).normalize();
  const x = V().crossVectors(y, z);
  const m = new THREE.Matrix4().makeBasis(x, y, z).setPosition(V().addVectors(a, b).multiplyScalar(0.5));
  g.applyMatrix4(m);
  return g;
}

/** Tire (rounded torus-like lathe) + hub, axle along X, centred at c. */
export function tire(c, radius, width, { hub = 0.55, radial = 20 } = {}) {
  const hw = width / 2;
  const pts = [];
  const ri = radius * hub;
  const k = Math.min(hw, (radius - ri) / 2) * 0.9;
  // profile in (r, y) — lathe revolves around Y
  pts.push(new THREE.Vector2(ri, -hw * 0.8));
  pts.push(new THREE.Vector2(radius - k, -hw));
  for (let i = 1; i <= 5; i++) {
    const a = -Math.PI / 2 + (i / 6) * Math.PI;
    pts.push(new THREE.Vector2(radius - k + Math.cos(a) * k, Math.sin(a) * hw));
  }
  pts.push(new THREE.Vector2(radius - k, hw));
  pts.push(new THREE.Vector2(ri, hw * 0.8));
  const g = new THREE.LatheGeometry(pts, radial);
  g.rotateZ(Math.PI / 2);
  g.translate(c.x, c.y, c.z);
  return g;
}

export function hubDisc(c, radius, width, radial = 14) {
  const g = new THREE.CylinderGeometry(radius, radius, width, radial);
  g.rotateZ(Math.PI / 2);
  g.translate(c.x, c.y, c.z);
  return g;
}

export function box(c, sx, sy, sz, rot = null) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  if (rot) g.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])));
  g.translate(c.x, c.y, c.z);
  return g;
}

export function ellipsoid(c, rx, ry, rz, ws = 16, hs = 10) {
  const g = new THREE.SphereGeometry(1, ws, hs);
  g.scale(rx, ry, rz);
  g.translate(c.x, c.y, c.z);
  return g;
}

/** Lathe around the Z axis: profile [[r, z]...] (z along the body axis), centred on (cx, cy). */
export function latheZ(profile, { cx = 0, cy = 0, radial = 20, phiStart = 0, phiLength = Math.PI * 2 } = {}) {
  const pts = profile.map(([r, z]) => new THREE.Vector2(Math.max(r, 1e-4), z));
  const g = new THREE.LatheGeometry(pts, radial, phiStart, phiLength);
  g.rotateX(Math.PI / 2); // lathe Y -> Z
  g.translate(cx, cy, 0);
  return g;
}

/** Flat plate from a 2D polygon extruded by `depth`, then placed with a basis. */
export function plate(points2D, depth, matrix) {
  const shape = new THREE.Shape(points2D.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  if (matrix) g.applyMatrix4(matrix);
  return ensureIndexed(g);
}

export function ensureIndexed(g) {
  if (!g.index) {
    const n = g.attributes.position.count;
    const idx = new Array(n);
    for (let i = 0; i < n; i++) idx[i] = i;
    g.setIndex(idx);
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return g;
}

/** Merge geometries that only have position/normal/uv (+ optional others dropped). */
export function merge(list) {
  let vCount = 0;
  let iCount = 0;
  for (const g of list) {
    ensureIndexed(g);
    vCount += g.attributes.position.count;
    iCount += g.index.count;
  }
  const pos = new Float32Array(vCount * 3);
  const nrm = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2);
  const idx = vCount > 65535 ? new Uint32Array(iCount) : new Uint16Array(iCount);
  let vo = 0;
  let io = 0;
  for (const g of list) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array.subarray(0, n * 3), vo * 3);
    nrm.set(g.attributes.normal.array.subarray(0, n * 3), vo * 3);
    uv.set(g.attributes.uv.array.subarray(0, n * 2), vo * 2);
    const gi = g.index.array;
    for (let k = 0; k < g.index.count; k++) idx[io + k] = gi[k] + vo;
    vo += n;
    io += g.index.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/** Mirror a geometry across the X = 0 plane (left <-> right), fixing winding + normals. */
export function mirrorX(g) {
  const m = g.clone();
  m.scale(-1, 1, 1);
  flipWinding(m);
  const nn = m.attributes.normal;
  // scale(-1) already mirrored normals via normal matrix; nothing else to do
  nn.needsUpdate = true;
  return m;
}

/** Turn a surface inside out (for interior liners seen from inside). */
export function invert(g) {
  flipWinding(g);
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return g;
}

/** Point on a body() surface at station z, left-side v (0..0.5); side = -1 left, +1 right; inset scales toward the axis. */
export function surfacePoint(prof, z, v, side = -1, inset = 1) {
  const th = v * 2 * Math.PI;
  const s = Math.sin(th);
  const c = Math.cos(th);
  const up = c >= 0;
  const n = up ? prof.nt(z) : prof.nb(z);
  const x = prof.x(z) + side * prof.w(z) * spow(s, 2 / n) * inset;
  const y = prof.y(z) + (up ? prof.ht(z) : prof.hb(z)) * spow(c, 2 / n) * inset;
  return new THREE.Vector3(x, y, z);
}

/** Tube through a polyline of points (radius r). */
export function polyTube(points, r, radial = 6) {
  const parts = [];
  for (let i = 0; i < points.length - 1; i++) parts.push(cylinderBetween(points[i], points[i + 1], r, r, radial, true));
  return merge(parts);
}

/**
 * Strip over a body() surface (e.g. an interior liner): for each station z, points from left-side
 * v0(z) to v1(z) on `side` (-1 left, +1 right), pulled in by `inset`, faces pointing INWARD.
 */
export function surfaceStrip(prof, zs, v0, v1, side, { inset = 0.97, n = 6 } = {}) {
  const rings = zs.map((z) => {
    const a = v0(z);
    const b = v1(z);
    const r = [];
    for (let i = 0; i <= n; i++) r.push(surfacePoint(prof, z, a + ((b - a) * i) / n, side, inset));
    return r;
  });
  const centers = zs.map((z) => new THREE.Vector3(prof.x(z), prof.y(z), z));
  return loft(rings, { centers, flip: true });
}

/** Single-sided quad from 4 corners (in order around the edge), facing direction `facing`. */
export function quad(a, b, c, d, facing) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
  g.setIndex(facing && n.dot(facing) < 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return g;
}
