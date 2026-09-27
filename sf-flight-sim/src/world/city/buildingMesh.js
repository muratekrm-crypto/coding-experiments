// Tile geometry builder for buildings. Pure (no three.js, no DOM): runs in the Web Worker
// (buildingWorker.js) and on the main thread as a fallback, and is unit-tested.
//
// Layout (compact, 20 bytes/vertex): every footprint vertex k gets a bottom and a top vertex that
// are SHARED by the two walls meeting there and by the roof; the ring is closed with a duplicate
// of vertex 0 so the window-cell coordinate can run continuously round the building. Normals are
// NOT stored — the facade material is flat-shaded (normals from screen-space derivatives, exact
// for planar faces), which is what lets walls and roof share vertices.
//
// Per-vertex attributes (all integers, decoded in facadeMaterial.js):
//   aPos   Int16 ×4   [x, y, z] × POS_SCALE relative to the job origin (mesh.scale = 1/POS_SCALE),
//                     w = u window cells (integer at corners, running round the ring)
//   aCell  Uint16 ×2  [(height above street level + H_OFFSET) × H_SCALE, depth below roof × H_SCALE]
//   aStyle Uint8 ×4   [style id, palette index, flags (FLAG_*), variant byte]
//   aRoof  Uint8 ×4   [roof sRGB r, g, b, seed byte]
import earcut from 'three/src/extras/lib/earcut.js';
import { STYLES, STYLE, PALETTE_RANGE, chooseStyle } from './styles.js';
import { hash32, distSqPointRing, pointInRing } from './geom2d.js';

export const FLAG_SMALL = 1; // fades out (grows into the ground) with distance
export const FLAG_BOX = 2; // rooftop box / penthouse: no windows, never lit
export const FLAG_SHOP = 4; // ground floor is a shopfront
export const POS_SCALE = 16; // aPos fixed point: 1/16 m (±2 km around the job origin)
export const H_SCALE = 8; // aCell fixed-point scale (1/8 m)
export const H_OFFSET = 8; // aCell.x offset (m): walls reach up to 8 m below street level

/** Heights ≥ this get red aviation obstruction lights on the roof. */
export const AVIATION_LIGHT_MIN_HEIGHT = 90;

const q16 = (v) => {
  const r = Math.round(v * POS_SCALE);
  return r < -32767 ? -32767 : r > 32767 ? 32767 : r;
};

class PartWriter {
  constructor(verts = 4096, idx = 8192) {
    this.pos = new Int16Array(verts * 4);
    this.cell = new Uint16Array(verts * 2);
    this.style = new Uint8Array(verts * 4);
    this.roof = new Uint8Array(verts * 4);
    this.index = new Uint32Array(idx);
    this.nv = 0;
    this.ni = 0;
    this.minX = Infinity;
    this.maxX = -Infinity;
    this.minY = Infinity;
    this.maxY = -Infinity;
    this.minZ = Infinity;
    this.maxZ = -Infinity;
    this.buildings = 0;
  }

  reserve(v, i) {
    if (this.nv + v > this.pos.length / 4) {
      const cap = Math.max((this.pos.length / 4) * 2, this.nv + v);
      const grow = (a, k) => {
        const b = new a.constructor(cap * k);
        b.set(a.subarray(0, this.nv * k));
        return b;
      };
      this.pos = grow(this.pos, 4);
      this.cell = grow(this.cell, 2);
      this.style = grow(this.style, 4);
      this.roof = grow(this.roof, 4);
    }
    if (this.ni + i > this.index.length) {
      const b = new Uint32Array(Math.max(this.index.length * 2, this.ni + i));
      b.set(this.index.subarray(0, this.ni));
      this.index = b;
    }
  }

  /** Adds one vertex; `a` = per-building attribute record (see buildTileGeometry). */
  vertex(x, y, z, u, hb, ht, a) {
    const v = this.nv++;
    const p = v * 4;
    this.pos[p] = q16(x);
    this.pos[p + 1] = q16(y);
    this.pos[p + 2] = q16(z);
    this.pos[p + 3] = u > 32767 ? 32767 : u;
    const c = v * 2;
    this.cell[c] = Math.min(65535, Math.max(0, Math.round((hb + H_OFFSET) * H_SCALE)));
    this.cell[c + 1] = Math.min(65535, Math.max(0, Math.round(ht * H_SCALE)));
    const d = v * 4;
    this.style[d] = a.style;
    this.style[d + 1] = a.palette;
    this.style[d + 2] = a.flags;
    this.style[d + 3] = a.variant;
    this.roof[d] = a.r;
    this.roof[d + 1] = a.g;
    this.roof[d + 2] = a.b;
    this.roof[d + 3] = a.seed & 255;
    if (x < this.minX) this.minX = x;
    if (x > this.maxX) this.maxX = x;
    if (y < this.minY) this.minY = y;
    if (y > this.maxY) this.maxY = y;
    if (z < this.minZ) this.minZ = z;
    if (z > this.maxZ) this.maxZ = z;
    return v;
  }

  tri(a, b, c) {
    const i = this.ni;
    this.index[i] = a;
    this.index[i + 1] = b;
    this.index[i + 2] = c;
    this.ni += 3;
  }

  /** Trimmed, transferable result (null when empty). Bounds are in metres (origin-relative). */
  finish() {
    if (this.nv === 0 || this.ni === 0) return null;
    const nv = this.nv;
    const index = nv <= 65535 ? Uint16Array.from(this.index.subarray(0, this.ni)) : this.index.slice(0, this.ni);
    return {
      pos: this.pos.slice(0, nv * 4),
      cell: this.cell.slice(0, nv * 2),
      style: this.style.slice(0, nv * 4),
      roof: this.roof.slice(0, nv * 4),
      index,
      vertexCount: nv,
      triangleCount: this.ni / 3,
      buildings: this.buildings,
      bounds: { minX: this.minX, maxX: this.maxX, minY: this.minY, maxY: this.maxY, minZ: this.minZ, maxZ: this.maxZ },
    };
  }
}

// scratch (module-level: the builder is single-threaded per realm)
let RX = new Float64Array(256);
let RZ = new Float64Array(256);
let RU = new Uint32Array(257);
let FLAT = new Float64Array(512);

function ensureScratch(n) {
  if (RX.length >= n + 1) return;
  const cap = Math.max(n + 1, RX.length * 2);
  RX = new Float64Array(cap);
  RZ = new Float64Array(cap);
  RU = new Uint32Array(cap + 1);
  FLAT = new Float64Array(cap * 2);
}

/**
 * Copies building `b`'s ring (relative to the origin) into RX/RZ, dropping repeated vertices and
 * the closing duplicate. Returns the cleaned vertex count.
 */
function loadRing(data, b, ox, oz) {
  const s = data.start[b];
  const len = data.length[b];
  ensureScratch(len);
  let n = 0;
  for (let i = 0; i < len; i++) {
    const x = data.xs[s + i] - ox;
    const z = data.zs[s + i] - oz;
    if (n > 0) {
      const dx = x - RX[n - 1];
      const dz = z - RZ[n - 1];
      if (dx * dx + dz * dz < 0.0025) continue;
    }
    RX[n] = x;
    RZ[n] = z;
    n++;
  }
  while (n > 2) {
    const dx = RX[n - 1] - RX[0];
    const dz = RZ[n - 1] - RZ[0];
    if (dx * dx + dz * dz < 0.0025) n--;
    else break;
  }
  return n;
}

function shoelace(n) {
  let a = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) a += RX[j] * RZ[i] - RX[i] * RZ[j];
  return a;
}

/**
 * Emits walls (+ optional roof) for a prism over the ring currently in RX/RZ[0..n).
 * Returns the index of the first top vertex (tops are at first + 2k + 1).
 */
function emitPrism(w, n, area2, y0, y1, ground, cellW, a, withRoof) {
  // integer window cells per wall, accumulated round the ring (corners fall on cell borders)
  RU[0] = 0;
  for (let k = 0; k < n; k++) {
    const k1 = k + 1 === n ? 0 : k + 1;
    const len = Math.hypot(RX[k1] - RX[k], RZ[k1] - RZ[k]);
    const cells = len >= cellW * 0.6 ? Math.round(len / cellW) : 0;
    RU[k + 1] = Math.min(65535, RU[k] + cells);
  }
  const H = y1 - y0;
  w.reserve(2 * (n + 1), 6 * n + 3 * n);
  const first = w.nv;
  for (let k = 0; k <= n; k++) {
    const kk = k === n ? 0 : k;
    w.vertex(RX[kk], y0, RZ[kk], RU[k], y0 - ground, H, a);
    w.vertex(RX[kk], y1, RZ[kk], RU[k], y1 - ground, 0, a);
  }
  // walls: see header — (a_bot, b_bot, b_top) faces (-dz, dx), outward for area2 < 0
  const flip = area2 > 0;
  for (let k = 0; k < n; k++) {
    const ab = first + 2 * k;
    const at = ab + 1;
    const bb = ab + 2;
    const bt = ab + 3;
    if (!flip) {
      w.tri(ab, bb, bt);
      w.tri(ab, bt, at);
    } else {
      w.tri(ab, bt, bb);
      w.tri(ab, at, bt);
    }
  }
  if (withRoof) emitRoof(w, n, first);
  return first;
}

function emitRoof(w, n, first) {
  if (n === 3 || n === 4) {
    // convex fast path (checked below by orientation of the fan triangles)
    if (n === 3 || isConvexQuad()) {
      const up = roofUpOrder(0, 1, 2);
      for (let k = 1; k + 1 < n; k++) {
        if (up) w.tri(first + 1, first + 2 * k + 1, first + 2 * (k + 1) + 1);
        else w.tri(first + 1, first + 2 * (k + 1) + 1, first + 2 * k + 1);
      }
      return;
    }
  }
  for (let k = 0; k < n; k++) {
    FLAT[2 * k] = RX[k];
    FLAT[2 * k + 1] = RZ[k];
  }
  const tris = earcut(FLAT.subarray(0, 2 * n), null, 2);
  if (tris.length === 0) return;
  // earcut output has one consistent winding: find it on the first non-degenerate triangle
  let up = true;
  for (let t = 0; t < tris.length; t += 3) {
    const cr = crossY(tris[t], tris[t + 1], tris[t + 2]);
    if (Math.abs(cr) > 1e-6) {
      up = cr > 0;
      break;
    }
  }
  for (let t = 0; t < tris.length; t += 3) {
    const i0 = first + 2 * tris[t] + 1;
    const i1 = first + 2 * tris[t + 1] + 1;
    const i2 = first + 2 * tris[t + 2] + 1;
    if (up) w.tri(i0, i1, i2);
    else w.tri(i0, i2, i1);
  }
}

/** y component of (p1-p0) × (p2-p0) for ring points; > 0 means the triangle faces +y. */
function crossY(i0, i1, i2) {
  const ax = RX[i1] - RX[i0];
  const az = RZ[i1] - RZ[i0];
  const bx = RX[i2] - RX[i0];
  const bz = RZ[i2] - RZ[i0];
  return az * bx - ax * bz;
}

function roofUpOrder(i0, i1, i2) {
  return crossY(i0, i1, i2) > 0;
}

function isConvexQuad() {
  const s0 = crossY(0, 1, 2);
  const s1 = crossY(1, 2, 3);
  const s2 = crossY(2, 3, 0);
  const s3 = crossY(3, 0, 1);
  return (s0 > 0 && s1 > 0 && s2 > 0 && s3 > 0) || (s0 < 0 && s1 < 0 && s2 < 0 && s3 < 0);
}

// ----------------------------------------------------------------------------------------------
// rooftop boxes

const BOX_X = new Float64Array(4);
const BOX_Z = new Float64Array(4);

function emitBox(w, cx, cz, hw, hd, ang, y0, y1, ground, a) {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  // corners in a fixed (area2 < 0) order: see emitPrism
  const lx = [-hw, hw, hw, -hw];
  const lz = [hd, hd, -hd, -hd];
  for (let k = 0; k < 4; k++) {
    BOX_X[k] = cx + lx[k] * c - lz[k] * s;
    BOX_Z[k] = cz + lx[k] * s + lz[k] * c;
  }
  let area2 = 0;
  for (let i = 0, j = 3; i < 4; j = i++) area2 += BOX_X[j] * BOX_Z[i] - BOX_X[i] * BOX_Z[j];
  const flip = area2 > 0;
  w.reserve(8, 30);
  const first = w.nv;
  for (let k = 0; k < 4; k++) {
    w.vertex(BOX_X[k], y0, BOX_Z[k], 0, y0 - ground, y1 - y0, a);
    w.vertex(BOX_X[k], y1, BOX_Z[k], 0, y1 - ground, 0, a);
  }
  for (let k = 0; k < 4; k++) {
    const ab = first + 2 * k;
    const at = ab + 1;
    const bb = first + 2 * ((k + 1) % 4);
    const bt = bb + 1;
    if (!flip) {
      w.tri(ab, bb, bt);
      w.tri(ab, bt, at);
    } else {
      w.tri(ab, bt, bb);
      w.tri(ab, at, bt);
    }
  }
  // lid: tops are first+1, +3, +5, +7
  const t0 = first + 1;
  const t1 = first + 3;
  const t2 = first + 5;
  const t3 = first + 7;
  const ax = BOX_X[1] - BOX_X[0];
  const az = BOX_Z[1] - BOX_Z[0];
  const bx = BOX_X[2] - BOX_X[0];
  const bz = BOX_Z[2] - BOX_Z[0];
  if (az * bx - ax * bz > 0) {
    w.tri(t0, t1, t2);
    w.tri(t0, t2, t3);
  } else {
    w.tri(t0, t2, t1);
    w.tri(t0, t3, t2);
  }
}

/** Direction (radians, in the xz plane) of the ring's longest edge — boxes align with it. */
function dominantAngle(n) {
  let best = -1;
  let ang = 0;
  for (let k = 0; k < n; k++) {
    const k1 = k + 1 === n ? 0 : k + 1;
    const dx = RX[k1] - RX[k];
    const dz = RZ[k1] - RZ[k];
    const l = dx * dx + dz * dz;
    if (l > best) {
      best = l;
      ang = Math.atan2(dz, dx);
    }
  }
  return ang;
}

const BOX_COLORS = [
  [214, 216, 216],
  [190, 193, 195],
  [228, 227, 222],
  [160, 164, 168],
  [120, 124, 128],
];

function addRoofDetails(w, n, area, height, top, ground, style, seed, attr, box) {
  // ring bounds
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let k = 0; k < n; k++) {
    if (RX[k] < minX) minX = RX[k];
    if (RX[k] > maxX) maxX = RX[k];
    if (RZ[k] < minZ) minZ = RZ[k];
    if (RZ[k] > maxZ) maxZ = RZ[k];
  }
  const ang = dominantAngle(n);
  const inset2 = 2.2 * 2.2;
  let h = seed;
  const rnd = () => {
    h = hash32(h + 0x9e3779b9);
    return h / 4294967296;
  };
  box.seed = attr.seed;
  box.variant = attr.variant;
  box.flags = (attr.flags & FLAG_SMALL) | FLAG_BOX;
  box.style = STYLE.PLAIN;
  box.palette = PALETTE_RANGE[STYLE.PLAIN][0];

  // penthouse / mechanical screen on towers
  if (height >= 34 && area > 300) {
    let cx = 0;
    let cz = 0;
    for (let k = 0; k < n; k++) {
      cx += RX[k];
      cz += RZ[k];
    }
    cx /= n;
    cz /= n;
    if (pointInRing(cx, cz, RX, RZ, 0, n)) {
      const d = Math.sqrt(distSqPointRing(cx, cz, RX, RZ, 0, n));
      const side = Math.min(Math.sqrt(area) * 0.32, d * 0.9, 16);
      if (side > 2.5) {
        const col = style === STYLE.GLASS ? BOX_COLORS[4] : BOX_COLORS[1 + ((seed >>> 3) % 2)];
        box.r = col[0];
        box.g = col[1];
        box.b = col[2];
        const ph = 3.5 + rnd() * 3.5 + Math.min(height * 0.02, 3);
        emitBox(w, cx, cz, side * (0.8 + rnd() * 0.3), side * (0.7 + rnd() * 0.3), ang, top - 0.3, top + ph, ground, box);
      }
    }
  }
  // HVAC units / skylight boxes on big flat roofs
  if (area < 350) return;
  const want = Math.min(6, 1 + Math.floor(area / 700));
  let placed = 0;
  for (let t = 0; t < want * 4 && placed < want; t++) {
    const px = minX + rnd() * (maxX - minX);
    const pz = minZ + rnd() * (maxZ - minZ);
    if (!pointInRing(px, pz, RX, RZ, 0, n)) continue;
    const d2 = distSqPointRing(px, pz, RX, RZ, 0, n);
    if (d2 < inset2) continue;
    const maxHalf = Math.sqrt(d2) - 0.6;
    const hw = Math.min(0.9 + rnd() * 2.2, maxHalf);
    const hd = Math.min(0.8 + rnd() * 1.4, maxHalf);
    if (hw < 0.6 || hd < 0.6) continue;
    const col = BOX_COLORS[Math.floor(rnd() * 4)];
    box.r = col[0];
    box.g = col[1];
    box.b = col[2];
    emitBox(w, px, pz, hw, hd, ang, top - 0.2, top + 1.0 + rnd() * 1.6, ground, box);
    placed++;
  }
}

/**
 * Builds the merged meshes of one job (a super tile).
 *
 * @param {{xs:ArrayLike<number>, zs:ArrayLike<number>, start:ArrayLike<number>, length:ArrayLike<number>,
 *          height:ArrayLike<number>, kind:ArrayLike<number>|null, roof:ArrayLike<number>|null, seed?:ArrayLike<number>}} data
 *   building arrays (kind = KIND.* codes of styles.js; roof = sRGB triplets or null)
 * @param {{originX:number, originZ:number, indices:ArrayLike<number>, base:ArrayLike<number>,
 *          top:ArrayLike<number>, ground?:ArrayLike<number>, flags:ArrayLike<number>, subCount?:number,
 *          details?:boolean}} job
 *   per listed building: base/top/street-level heights (m MSL) and flags: bit 0 = small building,
 *   bits 1+ = small sub-tile index (0 … subCount-1)
 * @returns {{tall: object|null, small: Array<object|null>, lights: Float32Array}} merged parts
 *   (see PartWriter.finish) + aviation light positions (tile-relative xyz triplets)
 */
export function buildTileGeometry(data, job) {
  const count = job.indices.length;
  const subCount = job.subCount ?? 1;
  const smalls = [];
  const tall = new PartWriter(256, 512);
  const lights = [];
  const attr = { seed: 0, style: 0, palette: 0, flags: 0, variant: 0, r: 0, g: 0, b: 0 };
  const box = { ...attr };
  const ox = job.originX;
  const oz = job.originZ;
  const details = job.details !== false;
  const est = Math.max(64, Math.ceil((count * 12) / subCount));

  for (let j = 0; j < count; j++) {
    const b = job.indices[j];
    const n = loadRing(data, b, ox, oz);
    if (n < 3) continue;
    const area2 = shoelace(n);
    const area = Math.abs(area2) * 0.5;
    if (area < 4) continue;
    const y0 = job.base[j];
    const y1 = job.top[j];
    if (!(y1 - y0 > 0.5)) continue;
    const ground = job.ground ? job.ground[j] : y0;
    const height = data.height[b];
    const fl = job.flags[j];
    const isSmall = (fl & 1) === 1;
    const seed = hash32((data.seed ? data.seed[b] : b) + 0x51ed);
    const r01 = (seed & 0xffff) / 65536;
    const kind = data.kind ? data.kind[b] : 0;
    const style = chooseStyle(kind, height, area, r01);
    const [pal0, palN] = PALETTE_RANGE[style];
    attr.seed = (seed >>> 8) & 255;
    attr.style = style;
    attr.palette = pal0 + ((seed >>> 16) % palN);
    attr.variant = (seed >>> 24) & 255;
    attr.flags = (isSmall ? FLAG_SMALL : 0) | ((kind === 2 || kind === 4) && style !== STYLE.GLASS ? FLAG_SHOP : 0);
    let r = 0;
    let g = 0;
    let bl = 0;
    if (data.roof) {
      r = data.roof[3 * b];
      g = data.roof[3 * b + 1];
      bl = data.roof[3 * b + 2];
    }
    if (r + g + bl < 12) {
      // no imagery colour: light grey / tar / gravel roofs
      const v = 150 + ((seed >>> 5) % 70);
      r = v;
      g = v - 2;
      bl = v - 6;
    }
    attr.r = r;
    attr.g = g;
    attr.b = bl;

    let w = tall;
    if (isSmall) {
      const sub = Math.min(subCount - 1, fl >> 1);
      w = smalls[sub] ??= new PartWriter(est, est * 2);
    }
    w.buildings++;
    emitPrism(w, n, area2, y0, y1, ground, STYLES[style].cell, attr, true);
    if (details && style !== STYLE.PLAIN) addRoofDetails(w, n, area, height, y1, ground, style, seed, attr, box);

    if (height >= AVIATION_LIGHT_MIN_HEIGHT) {
      // obstruction lights on the roof's extreme corners (≤ 4)
      let iMinX = 0;
      let iMaxX = 0;
      let iMinZ = 0;
      let iMaxZ = 0;
      for (let k = 1; k < n; k++) {
        if (RX[k] < RX[iMinX]) iMinX = k;
        if (RX[k] > RX[iMaxX]) iMaxX = k;
        if (RZ[k] < RZ[iMinZ]) iMinZ = k;
        if (RZ[k] > RZ[iMaxZ]) iMaxZ = k;
      }
      const ids = [...new Set([iMinX, iMaxX, iMinZ, iMaxZ])];
      for (const k of ids) lights.push(RX[k], y1 + 1.2, RZ[k]);
    }
  }
  const small = [];
  for (let k = 0; k < subCount; k++) small.push(smalls[k] ? smalls[k].finish() : null);
  return { tall: tall.finish(), small, lights: new Float32Array(lights) };
}

/** Transferable buffers of a buildTileGeometry() result (for postMessage). */
export function transferList(result) {
  const out = [result.lights.buffer];
  for (const p of [...result.small, result.tall]) {
    if (!p) continue;
    out.push(p.pos.buffer, p.cell.buffer, p.style.buffer, p.roof.buffer, p.index.buffer);
  }
  return out;
}
