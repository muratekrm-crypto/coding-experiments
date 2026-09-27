// Builds merged, indexed extrusion geometry for a set of buildings (one spatial group).
// Pure typed-array code (+ THREE.ShapeUtils for earcut) so it can run in a Web Worker.
//
// Vertex layout per building: bottom ring (m verts) + top ring (m verts) shared by walls and roof.
// Normals are NOT stored: the material uses flat shading (screen-space derivatives), which halves
// the vertex count compared with per-face normals.
//   position Float32 x3 (relative to the group origin ox, 0, oz)
//   color    Uint8   x3 normalized (linear tint; bottom ring slightly darker = fake ground AO)
//   binfo    Uint8   x4 (style, seed, floor height dm, window column width dm)
import { ShapeUtils, Vector2 } from 'three';
import { STYLE, LOD } from './prepare.js';

const MECH_COLOR = [92, 92, 90]; // linear bytes (~ #a5a5a3)
const tmpX = new Float64Array(4096);
const tmpZ = new Float64Array(4096);

function isConvex(m) {
  let sign = 0;
  for (let k = 0; k < m; k++) {
    const a = k;
    const b = (k + 1) % m;
    const c = (k + 2) % m;
    const cr = (tmpX[b] - tmpX[a]) * (tmpZ[c] - tmpZ[b]) - (tmpZ[b] - tmpZ[a]) * (tmpX[c] - tmpX[b]);
    if (Math.abs(cr) < 1e-6) continue;
    const s = cr > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

function pip(x, z, m) {
  let inside = false;
  for (let i = 0, j = m - 1; i < m; j = i++) {
    if (tmpZ[i] > z !== tmpZ[j] > z && x < ((tmpX[j] - tmpX[i]) * (z - tmpZ[i])) / (tmpZ[j] - tmpZ[i]) + tmpX[i]) inside = !inside;
  }
  return inside;
}

/**
 * @param {object} src  prepareBuildings() output (xs, zs, start, len, base, top, style, seed, fh, cw, col, lod, cx, cz, area)
 * @param {ArrayLike<number>} ids  building indices of this group
 * @param {number} ox  group origin x
 * @param {number} oz  group origin z
 * @param {{roofDetails?:boolean}} [opt]
 */
export function buildGroup(src, ids, ox, oz, opt = {}) {
  const roofDetails = opt.roofDetails ?? true;
  const { xs, zs, start, len, base, top, style, seed, fh, cw, col, lod, cx, cz, area } = src;
  // upper bounds for allocation
  let maxV = 0;
  let maxI = 0;
  for (let q = 0; q < ids.length; q++) {
    const i = ids[q];
    const m = Math.min(len[i], 4096);
    maxV += 2 * m + 16 + 2 * m; // + details (2 boxes) + crown ring
    maxI += 6 * m + 3 * m + 60 + 9 * m;
  }
  const pos = new Float32Array(maxV * 3);
  const colr = new Uint8Array(maxV * 3);
  const info = new Uint8Array(maxV * 4);
  const idx = new Uint32Array(maxI);
  let nv = 0;
  let ni = 0;
  let minY = Infinity;
  let maxY = -Infinity;
  let tris = 0;

  const vert = (x, y, z, r, g, b, st, sd, f, c) => {
    const o3 = nv * 3;
    pos[o3] = x - ox;
    pos[o3 + 1] = y;
    pos[o3 + 2] = z - oz;
    colr[o3] = r;
    colr[o3 + 1] = g;
    colr[o3 + 2] = b;
    const o4 = nv * 4;
    info[o4] = st;
    info[o4 + 1] = sd;
    info[o4 + 2] = f;
    info[o4 + 3] = c;
    return nv++;
  };

  // extrude the ring currently in tmpX/tmpZ (m verts, negative signed area) from y0 to y1
  const extrude = (m, y0, y1, r, g, b, st, sd, f, c, withRoof) => {
    const v0 = nv;
    const dark = 0.78;
    for (let k = 0; k < m; k++) vert(tmpX[k], y0, tmpZ[k], r * dark, g * dark, b * dark, st, sd, f, c);
    for (let k = 0; k < m; k++) vert(tmpX[k], y1, tmpZ[k], r, g, b, st, sd, f, c);
    for (let k = 0; k < m; k++) {
      const k1 = k + 1 < m ? k + 1 : 0;
      const b0 = v0 + k;
      const b1 = v0 + k1;
      const t0 = v0 + m + k;
      const t1 = v0 + m + k1;
      idx[ni++] = b0;
      idx[ni++] = b1;
      idx[ni++] = t1;
      idx[ni++] = b0;
      idx[ni++] = t1;
      idx[ni++] = t0;
    }
    tris += 2 * m;
    if (!withRoof) return;
    const tv = v0 + m;
    if (m === 3 || isConvex(m)) {
      for (let k = 1; k < m - 1; k++) {
        idx[ni++] = tv;
        idx[ni++] = tv + k;
        idx[ni++] = tv + k + 1;
      }
      tris += m - 2;
    } else {
      const contour = new Array(m);
      for (let k = 0; k < m; k++) contour[k] = new Vector2(tmpX[k], tmpZ[k]);
      let faces;
      try {
        faces = ShapeUtils.triangulateShape(contour, []);
      } catch {
        faces = [];
      }
      for (const [a, bb, cc] of faces) {
        // keep roof triangles facing up (negative signed area in x,z)
        const cr = (tmpX[bb] - tmpX[a]) * (tmpZ[cc] - tmpZ[a]) - (tmpZ[bb] - tmpZ[a]) * (tmpX[cc] - tmpX[a]);
        idx[ni++] = tv + a;
        if (cr > 0) {
          idx[ni++] = tv + cc;
          idx[ni++] = tv + bb;
        } else {
          idx[ni++] = tv + bb;
          idx[ni++] = tv + cc;
        }
      }
      tris += faces.length;
    }
  };

  const box = (x, z, hw, hd, ang, y0, y1, rgb, sd) => {
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    // CW in (x,z) math orientation => negative signed area
    const lx = [-hw, -hw, hw, hw];
    const lz = [-hd, hd, hd, -hd];
    for (let k = 0; k < 4; k++) {
      tmpX[k] = x + lx[k] * ca - lz[k] * sa;
      tmpZ[k] = z + lx[k] * sa + lz[k] * ca;
    }
    // ensure negative area
    const a2 = (tmpX[0] * tmpZ[1] - tmpX[1] * tmpZ[0]) + (tmpX[1] * tmpZ[2] - tmpX[2] * tmpZ[1]) + (tmpX[2] * tmpZ[3] - tmpX[3] * tmpZ[2]) + (tmpX[3] * tmpZ[0] - tmpX[0] * tmpZ[3]);
    if (a2 > 0) {
      let t = tmpX[1];
      tmpX[1] = tmpX[3];
      tmpX[3] = t;
      t = tmpZ[1];
      tmpZ[1] = tmpZ[3];
      tmpZ[3] = t;
    }
    extrude(4, y0, y1, rgb[0], rgb[1], rgb[2], STYLE.MECH, sd, 30, 30, true);
  };

  for (let q = 0; q < ids.length; q++) {
    const i = ids[q];
    if (lod[i] === LOD.SKIP) continue;
    const s = start[i];
    const m = Math.min(len[i], 4096);
    if (m < 3) continue;
    // load ring with negative signed area
    let a2 = 0;
    for (let k = 0, j = m - 1; k < m; j = k++) a2 += xs[s + j] * zs[s + k] - xs[s + k] * zs[s + j];
    if (a2 > 0) {
      for (let k = 0; k < m; k++) {
        tmpX[k] = xs[s + m - 1 - k];
        tmpZ[k] = zs[s + m - 1 - k];
      }
    } else {
      for (let k = 0; k < m; k++) {
        tmpX[k] = xs[s + k];
        tmpZ[k] = zs[s + k];
      }
    }
    const y0 = base[i];
    const y1 = top[i];
    if (y0 < minY) minY = y0;
    if (y1 > maxY) maxY = y1;
    const r = col[i * 3];
    const g = col[i * 3 + 1];
    const b = col[i * 3 + 2];
    const st = style[i];
    const sd = seed[i];
    extrude(m, y0, y1, r, g, b, st, sd, fh[i], cw[i], true);

    // roof details for bigger buildings
    const h = y1 - y0;
    const A = area ? area[i] : 0;
    if (!roofDetails || lod[i] === LOD.SMALL || A < 500 || h < 12) continue;
    const bx = cx[i];
    const bz = cz[i];
    // reload ring (extrude/box reuse tmp buffers) to test the centroid
    for (let k = 0; k < m; k++) {
      tmpX[k] = xs[s + k];
      tmpZ[k] = zs[s + k];
    }
    if (!pip(bx, bz, m)) continue;
    // dominant edge direction for alignment
    let bestL = 0;
    let ang = 0;
    for (let k = 0; k < m; k++) {
      const k1 = k + 1 < m ? k + 1 : 0;
      const dx = tmpX[k1] - tmpX[k];
      const dz = tmpZ[k1] - tmpZ[k];
      const l = dx * dx + dz * dz;
      if (l > bestL) {
        bestL = l;
        ang = Math.atan2(dz, dx);
      }
    }
    const rs = sd / 255;
    const tall = st === STYLE.GLASS && h > 90;
    if (tall) {
      // setback crown: footprint scaled towards the centroid (only if it stays inside)
      const sc = 0.62 + rs * 0.12;
      let ok = m <= 64;
      const rx = new Float64Array(m);
      const rz = new Float64Array(m);
      for (let k = 0; k < m && ok; k++) {
        rx[k] = bx + (tmpX[k] - bx) * sc;
        rz[k] = bz + (tmpZ[k] - bz) * sc;
        if (!pip(rx[k], rz[k], m)) ok = false;
      }
      if (ok) {
        const rev = a2 > 0;
        for (let k = 0; k < m; k++) {
          const kk = rev ? m - 1 - k : k;
          tmpX[k] = rx[kk];
          tmpZ[k] = rz[kk];
        }
        const ch = 6 + rs * 10;
        extrude(m, y1 - 1, y1 + ch, r, g, b, st, sd, fh[i], cw[i], true);
        if (y1 + ch > maxY) maxY = y1 + ch;
        continue;
      }
    }
    const size = Math.min(16, Math.max(3, Math.sqrt(A) * (0.14 + rs * 0.1)));
    const bh = 2.5 + rs * 3 + (h > 60 ? 3 : 0);
    box(bx, bz, size * 0.5, size * (0.35 + rs * 0.3), ang, y1 - 0.5, y1 + bh, MECH_COLOR, sd);
    if (A > 1500 && rs > 0.4) {
      const off = Math.sqrt(A) * 0.22;
      const ox2 = bx + Math.cos(ang) * off;
      const oz2 = bz + Math.sin(ang) * off;
      for (let k = 0; k < m; k++) {
        tmpX[k] = xs[s + k];
        tmpZ[k] = zs[s + k];
      }
      if (pip(ox2, oz2, m)) box(ox2, oz2, size * 0.3, size * 0.3, ang, y1 - 0.5, y1 + 2 + rs * 2, MECH_COLOR, sd ^ 91);
    }
    if (y1 + bh > maxY) maxY = y1 + bh;
  }

  const index = nv < 65536 ? new Uint16Array(ni) : new Uint32Array(ni);
  for (let k = 0; k < ni; k++) index[k] = idx[k];
  return {
    position: pos.slice(0, nv * 3),
    color: colr.slice(0, nv * 3),
    info: info.slice(0, nv * 4),
    index,
    vertexCount: nv,
    triangles: tris,
    minY: Number.isFinite(minY) ? minY : 0,
    maxY: Number.isFinite(maxY) ? maxY : 0,
  };
}
