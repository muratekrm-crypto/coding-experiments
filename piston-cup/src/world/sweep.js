// Sweep a 2D cross-section profile along the track (s) at a lateral offset n0. Profile points are
// [dn, y] where dn is added to n0 (+ = towards the infield) and y is metres above baseY(s).
// Produces non-indexed geometry with hard edges between profile segments (flat-ish shading across, smooth
// along s), uv = (u along s in metres * uScale, v along the profile in metres * vScale), vertex colours.
import * as THREE from 'three';

const P = {};
export function sweep(track, { s0, s1, step = 4, n0, profile, baseY, color = [1, 1, 1], colors = null, uScale = 0.25, vScale = 0.25, closed = false, flipFaces = false, segColor = null }) {
  const L = track.length;
  const span = s1 - s0;
  const n = Math.max(1, Math.round(span / step));
  const rows = [];
  for (let i = 0; i <= n; i++) {
    const s = s0 + (span * i) / n;
    const c = track.sample(s);
    const by = baseY(s);
    const row = [];
    for (const [dn, y] of profile) {
      const nn = n0 + dn;
      row.push([c.x + c.lx * nn, by + y, c.z + c.lz * nn]);
    }
    rows.push({ s, row, lx: c.lx, lz: c.lz });
  }
  const segs = profile.length - 1 + (closed ? 1 : 0);
  const pos = [], nor = [], uv = [], col = [];
  // profile cumulative length for v
  const vacc = [0];
  for (let j = 1; j < profile.length; j++) vacc.push(vacc[j - 1] + Math.hypot(profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]));
  for (let j = 0; j < segs; j++) {
    const ja = j, jb = (j + 1) % profile.length;
    // segment normal in profile space (dn, y) rotated: for a segment going a->b, outward normal is (dy, -ddn) or (-dy, ddn)
    const ddn = profile[jb][0] - profile[ja][0], dy = profile[jb][1] - profile[ja][1];
    const len = Math.hypot(ddn, dy) || 1;
    const pn = flipFaces ? [dy / len, -ddn / len] : [-dy / len, ddn / len]; // (in n dir, in y dir)
    const cA = segColor ? segColor(j) : colors ? colors[j] : color;
    const va = vacc[ja] * vScale, vb = (jb === 0 ? vacc[vacc.length - 1] + Math.hypot(ddn, dy) : vacc[jb]) * vScale;
    for (let i = 0; i < n; i++) {
      const r0 = rows[i], r1 = rows[i + 1];
      const A = r0.row[ja], B = r0.row[jb], C = r1.row[ja], D = r1.row[jb];
      const nA = [r0.lx * pn[0], pn[1], r0.lz * pn[0]], nC = [r1.lx * pn[0], pn[1], r1.lz * pn[0]];
      const u0 = r0.s * uScale, u1 = r1.s * uScale;
      // two triangles: A C B, B C D  (winding chosen so the face normal matches pn; fixed below)
      const tri = [[A, nA, u0, va], [C, nC, u1, va], [B, nA, u0, vb], [B, nA, u0, vb], [C, nC, u1, va], [D, nC, u1, vb]];
      for (const [p, nn, u, v] of tri) { pos.push(p[0], p[1], p[2]); nor.push(nn[0], nn[1], nn[2]); uv.push(u, v); col.push(cA[0], cA[1], cA[2]); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  fixWinding(g);
  return g;
}

// make each triangle's winding agree with its vertex normals
export function fixWinding(g) {
  const p = g.attributes.position.array, nr = g.attributes.normal.array;
  const attrs = Object.values(g.attributes);
  for (let t = 0; t < p.length / 9; t++) {
    const a = t * 9;
    const ux = p[a + 3] - p[a], uy = p[a + 4] - p[a + 1], uz = p[a + 5] - p[a + 2];
    const vx = p[a + 6] - p[a], vy = p[a + 7] - p[a + 1], vz = p[a + 8] - p[a + 2];
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
    if (fx * nr[a] + fy * nr[a + 1] + fz * nr[a + 2] < 0) {
      for (const at of attrs) {
        const s = at.itemSize, arr = at.array, i1 = (t * 3 + 1) * s, i2 = (t * 3 + 2) * s;
        for (let k = 0; k < s; k++) { const tmp = arr[i1 + k]; arr[i1 + k] = arr[i2 + k]; arr[i2 + k] = tmp; }
      }
    }
  }
  return g;
}

// Ground height under the outside of the track (berm model of the Track, then 0)
export function groundOutside(track, s, n) { return Math.max(0, track.heightAt(s, n)); }
