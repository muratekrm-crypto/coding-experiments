// Signed-distance modelling + naive surface nets, used to sculpt organic
// shapes (heads, hair, torsos, hands) as smooth blended forms.
import * as THREE from "../vendor/three.module.min.js";

// ---- primitives (p = [x,y,z]) ------------------------------------------
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
export const sphere = (c, r) => (x, y, z) => len3(x - c[0], y - c[1], z - c[2]) - r;

// Ellipsoid (IQ's bound approximation, good enough for blending).
export const ellipsoid = (c, r) => (x, y, z) => {
  const px = (x - c[0]) / r[0], py = (y - c[1]) / r[1], pz = (z - c[2]) / r[2];
  const k0 = len3(px, py, pz);
  const k1 = len3(px / r[0], py / r[1], pz / r[2]);
  return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
};

export const capsule = (a, b, ra, rb = ra) => (x, y, z) => {
  const pax = x - a[0], pay = y - a[1], paz = z - a[2];
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz)));
  return len3(pax - bax * h, pay - bay * h, paz - baz * h) - (ra + (rb - ra) * h);
};

// Chain of capsules through points with per-point radius.
export const chain = (pts, radii) => {
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) segs.push(capsule(pts[i], pts[i + 1], radii[i], radii[i + 1]));
  return (x, y, z) => { let d = Infinity; for (const s of segs) d = Math.min(d, s(x, y, z)); return d; };
};

export const roundBox = (c, half, r) => (x, y, z) => {
  const qx = Math.abs(x - c[0]) - half[0] + r, qy = Math.abs(y - c[1]) - half[1] + r, qz = Math.abs(z - c[2]) - half[2] + r;
  return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
};

export const plane = (n, d) => (x, y, z) => x * n[0] + y * n[1] + z * n[2] - d;

// ---- operators -----------------------------------------------------------
export function smin(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }
export function smax(a, b, k) { return -smin(-a, -b, k); }

export const U = (k, ...fs) => (x, y, z) => { let d = fs[0](x, y, z); for (let i = 1; i < fs.length; i++) d = smin(d, fs[i](x, y, z), k); return d; };
export const Uhard = (...fs) => (x, y, z) => { let d = Infinity; for (const f of fs) d = Math.min(d, f(x, y, z)); return d; };
export const Sub = (k, a, ...bs) => (x, y, z) => { let d = a(x, y, z); for (const b of bs) d = smax(d, -b(x, y, z), k); return d; };
export const I = (k, a, b) => (x, y, z) => smax(a(x, y, z), b(x, y, z), k);
export const offset = (f, o) => (x, y, z) => f(x, y, z) - o;
export const warp = (f, w) => (x, y, z) => { const p = w(x, y, z); return f(p[0], p[1], p[2]); };
export const mirrorX = (f) => (x, y, z) => f(Math.abs(x), y, z);

// ---- surface nets --------------------------------------------------------
// bounds: [[x0,y0,z0],[x1,y1,z1]], step: voxel size. Returns BufferGeometry.
export function mesh(f, bounds, step) { return toGeometry(meshData(f, bounds, step)); }

export function toGeometry(d) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(d.pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(d.nor, 3));
  if (d.skinIndex) g.setAttribute("skinIndex", new THREE.BufferAttribute(d.skinIndex, 4));
  if (d.skinWeight) g.setAttribute("skinWeight", new THREE.BufferAttribute(d.skinWeight, 4));
  g.setIndex(new THREE.BufferAttribute(d.idx, 1));
  if (d.groups) for (let i = 0; i < d.groups.length; i += 3) g.addGroup(d.groups[i + 1], d.groups[i + 2], d.groups[i]);
  g.computeBoundingSphere();
  return g;
}

// Raw arrays (transferable from a worker).
export function meshData(f, bounds, step) {
  const [b0, b1] = bounds;
  const nx = Math.ceil((b1[0] - b0[0]) / step) + 1;
  const ny = Math.ceil((b1[1] - b0[1]) / step) + 1;
  const nz = Math.ceil((b1[2] - b0[2]) / step) + 1;
  const field = new Float32Array(nx * ny * nz);
  const id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    field[id(i, j, k)] = f(b0[0] + i * step, b0[1] + j * step, b0[2] + k * step);

  const cellVert = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const cid = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k);
  const pos = [];
  const corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) {
      const val = field[id(i + corner[c][0], j + corner[c][1], k + corner[c][2])];
      v[c] = val;
      if (val < 0) mask |= 1 << c;
    }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of edges) {
      const va = v[a], vb = v[b];
      if ((va < 0) === (vb < 0)) continue;
      const t = va / (va - vb);
      sx += corner[a][0] + (corner[b][0] - corner[a][0]) * t;
      sy += corner[a][1] + (corner[b][1] - corner[a][1]) * t;
      sz += corner[a][2] + (corner[b][2] - corner[a][2]) * t;
      n++;
    }
    cellVert[cid(i, j, k)] = pos.length / 3;
    pos.push(b0[0] + (i + sx / n) * step, b0[1] + (j + sy / n) * step, b0[2] + (k + sz / n) * step);
  }
  const idx = [];
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
  };
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const inside = field[id(i, j, k)] < 0;
    if (i < nx - 1 && j > 0 && k > 0 && j < ny - 1 + 1 && k < nz) {
      const o = field[id(i + 1, j, k)] < 0;
      if (inside !== o && j <= ny - 2 + 1 && k <= nz - 1) {
        if (j - 1 >= 0 && k - 1 >= 0 && j <= ny - 2 && k <= nz - 2)
          quad(cellVert[cid(i, j - 1, k - 1)], cellVert[cid(i, j, k - 1)], cellVert[cid(i, j, k)], cellVert[cid(i, j - 1, k)], !inside);
      }
    }
    if (j < ny - 1 && i > 0 && k > 0 && i <= nx - 2 && k <= nz - 2) {
      const o = field[id(i, j + 1, k)] < 0;
      if (inside !== o) quad(cellVert[cid(i - 1, j, k - 1)], cellVert[cid(i - 1, j, k)], cellVert[cid(i, j, k)], cellVert[cid(i, j, k - 1)], !inside);
    }
    if (k < nz - 1 && i > 0 && j > 0 && i <= nx - 2 && j <= ny - 2) {
      const o = field[id(i, j, k + 1)] < 0;
      if (inside !== o) quad(cellVert[cid(i - 1, j - 1, k)], cellVert[cid(i, j - 1, k)], cellVert[cid(i, j, k)], cellVert[cid(i - 1, j, k)], !inside);
    }
  }
  // normals from the field gradient
  const nor = new Float32Array(pos.length);
  const e = step * 0.5;
  for (let p = 0; p < pos.length; p += 3) {
    const x = pos[p], y = pos[p + 1], z = pos[p + 2];
    let gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1;
    nor[p] = gx / l; nor[p + 1] = gy / l; nor[p + 2] = gz / l;
  }
  // make triangle winding agree with the gradient normal
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * nor[a] + cy * nor[a + 1] + cz * nor[a + 2] < 0) { const tmp = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = tmp; }
  }
  return { pos: new Float32Array(pos), nor, idx: new Uint32Array(idx) };
}
