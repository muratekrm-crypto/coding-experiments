// Road geometry (pure, unit-tested): split polylines into tiles, drape ribbons on the terrain,
// place street lights. Heights/masks come from callbacks so this runs without three.js or terrain.
import { ROAD, RF, ROAD_STEP, ROAD_LIFT, LIGHT_SPACING } from './config.js';

/**
 * Splits a polyline into pieces that each lie inside one grid cell (tile). Crossing points are
 * inserted exactly on the cell borders so neighbouring tiles' ribbons meet.
 * @param {ArrayLike<number>} xz flat x,z array
 * @param {number} s first vertex index
 * @param {number} e end vertex index (exclusive)
 * @param {number} size cell size
 * @param {number} ox grid origin x
 * @param {number} oz grid origin z
 * @param {(tx:number, tz:number, pts:number[]) => void} emit receives each piece (flat x,z)
 */
export function splitPolylineByGrid(xz, s, e, size, ox, oz, emit) {
  if (e - s < 2) return;
  const inv = 1 / size;
  let x0 = xz[2 * s];
  let z0 = xz[2 * s + 1];
  let tx = Math.floor((x0 - ox) * inv);
  let tz = Math.floor((z0 - oz) * inv);
  let piece = [x0, z0];
  for (let i = s + 1; i < e; i++) {
    const x1 = xz[2 * i];
    const z1 = xz[2 * i + 1];
    // walk the segment cell by cell (segments are short compared to tiles, usually 0–1 crossings)
    let guard = 0;
    for (;;) {
      const tx1 = Math.floor((x1 - ox) * inv);
      const tz1 = Math.floor((z1 - oz) * inv);
      if ((tx1 === tx && tz1 === tz) || guard++ > 64) {
        piece.push(x1, z1);
        break;
      }
      // parametric distance to the next vertical / horizontal border of the current cell
      const dx = x1 - x0;
      const dz = z1 - z0;
      let tX = Infinity;
      let tZ = Infinity;
      if (dx > 0) tX = (ox + (tx + 1) * size - x0) / dx;
      else if (dx < 0) tX = (ox + tx * size - x0) / dx;
      if (dz > 0) tZ = (oz + (tz + 1) * size - z0) / dz;
      else if (dz < 0) tZ = (oz + tz * size - z0) / dz;
      const t = Math.max(0, Math.min(1, Math.min(tX, tZ)));
      const cx = x0 + dx * t;
      const cz = z0 + dz * t;
      piece.push(cx, cz);
      if (piece.length >= 4) emit(tx, tz, piece);
      if (tX < tZ) tx += dx > 0 ? 1 : -1;
      else if (tZ < tX) tz += dz > 0 ? 1 : -1;
      else {
        tx += dx > 0 ? 1 : -1;
        tz += dz > 0 ? 1 : -1;
      }
      piece = [cx, cz];
      x0 = cx;
      z0 = cz;
    }
    x0 = x1;
    z0 = z1;
  }
  if (piece.length >= 4) emit(tx, tz, piece);
}

/**
 * Resamples a polyline so no segment is longer than `step` (draping follows the terrain).
 * @returns {number[]} flat x,z
 */
export function resample(pts, step = ROAD_STEP) {
  const out = [pts[0], pts[1]];
  for (let i = 2; i < pts.length; i += 2) {
    const ax = pts[i - 2];
    const az = pts[i - 1];
    const bx = pts[i];
    const bz = pts[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.05) continue;
    const n = Math.ceil(len / step);
    for (let k = 1; k <= n; k++) out.push(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n);
  }
  return out;
}

/** Mask bits returned by maskAt(x, z). */
export const MASK = Object.freeze({ WATER: 1, PAVEMENT: 2 });

/**
 * Drapes one road piece: resample, sample heights, cut out water / airport pavement / tunnels.
 * Bridges over water are dropped entirely; bridges over land are straight between their ends.
 * @returns {Array<Float32Array>} runs of x,y,z points (y = road surface)
 */
export function drapePiece(pts, cls, flags, heightAt, maskAt) {
  if (flags & RF.TUNNEL) return [];
  const r = resample(pts);
  const n = r.length / 2;
  const lift = ROAD_LIFT[cls] ?? 0.3;
  const ys = new Float32Array(n);
  const ok = new Uint8Array(n);
  let water = false;
  for (let i = 0; i < n; i++) {
    const x = r[2 * i];
    const z = r[2 * i + 1];
    const m = maskAt ? maskAt(x, z) : 0;
    if (m & MASK.WATER) water = true;
    ok[i] = m === 0 ? 1 : 0;
    ys[i] = heightAt(x, z) + lift;
  }
  if (flags & RF.BRIDGE) {
    if (water) return [];
    // overpass / creek bridge: straight deck between the ends, never under the ground
    const y0 = ys[0];
    const y1 = ys[n - 1];
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) : 0;
      ys[i] = Math.max(ys[i], y0 + (y1 - y0) * t);
    }
  }
  const runs = [];
  let cur = [];
  for (let i = 0; i < n; i++) {
    if (ok[i]) cur.push(r[2 * i], ys[i], r[2 * i + 1]);
    else {
      if (cur.length >= 6) runs.push(Float32Array.from(cur));
      cur = [];
    }
  }
  if (cur.length >= 6) runs.push(Float32Array.from(cur));
  return runs;
}

/**
 * Appends a ribbon for a draped run to growable arrays.
 * Vertex: position (tile-local), uv (lateral m, along m), aRoad (cls, lanes, flags, width·4).
 * `sidewalk` (m) widens the ribbon on both sides beyond the carriageway `width` (shader: concrete).
 * Triangles face up (+Y). Joints use clamped miters.
 */
export function appendRibbon(out, run, width, cls, lanes, flags, ox, oz, v0 = 0, sidewalk = 0) {
  const n = run.length / 3;
  if (n < 2) return v0;
  const hw = width / 2 + sidewalk;
  const base = out.vertexCount;
  let along = v0;
  for (let i = 0; i < n; i++) {
    const x = run[3 * i];
    const y = run[3 * i + 1];
    const z = run[3 * i + 2];
    // segment directions in/out of this point
    const pi = Math.max(0, i - 1);
    const ni = Math.min(n - 1, i + 1);
    let ax = x - run[3 * pi];
    let az = z - run[3 * pi + 2];
    let bx = run[3 * ni] - x;
    let bz = run[3 * ni + 2] - z;
    let la = Math.hypot(ax, az);
    let lb = Math.hypot(bx, bz);
    if (la < 1e-6) {
      ax = bx;
      az = bz;
      la = lb;
    }
    if (lb < 1e-6) {
      bx = ax;
      bz = az;
      lb = la;
    }
    if (la < 1e-6) {
      ax = 1;
      az = 0;
      la = 1;
      bx = 1;
      bz = 0;
      lb = 1;
    }
    ax /= la;
    az /= la;
    bx /= lb;
    bz /= lb;
    // left normals (north of an eastbound road): (dz, -dx)
    let nx = az + bz;
    let nz = -(ax + bx);
    let nl = Math.hypot(nx, nz);
    if (nl < 1e-6) {
      nx = az;
      nz = -ax;
      nl = 1;
    }
    nx /= nl;
    nz /= nl;
    // miter length: 1 / cos(half angle) = 1 / dot(n, segment normal), clamped
    const dot = nx * bz - nz * bx;
    const miter = Math.min(2, 1 / Math.max(0.5, Math.abs(dot) || 1));
    const ex = nx * hw * miter;
    const ez = nz * hw * miter;
    if (i > 0) along += la;
    out.push(x + ex - ox, y, z + ez - oz, -hw, along, cls, lanes, flags, width);
    out.push(x - ex - ox, y, z - ez - oz, hw, along, cls, lanes, flags, width);
  }
  for (let i = 0; i < n - 1; i++) {
    const L0 = base + 2 * i;
    const R0 = L0 + 1;
    const L1 = L0 + 2;
    const R1 = L0 + 3;
    out.tri(L0, R0, R1);
    out.tri(L0, R1, L1);
  }
  return along;
}

/** Growable vertex/index buffers for ribbons. */
export class RibbonBuffer {
  constructor(cap = 4096) {
    this.pos = new Float32Array(cap * 3);
    this.uv = new Float32Array(cap * 2);
    this.info = new Uint8Array(cap * 4);
    this.idx = new Uint32Array(cap * 3);
    this.vertexCount = 0;
    this.indexCount = 0;
    this.minY = Infinity;
    this.maxY = -Infinity;
  }
  /** Empties the buffer, keeping its capacity (one buffer is reused for every tile). */
  reset() {
    this.vertexCount = 0;
    this.indexCount = 0;
    this.minY = Infinity;
    this.maxY = -Infinity;
  }
  _grow() {
    const g = (a, n) => {
      const b = new a.constructor(n);
      b.set(a);
      return b;
    };
    const cap = (this.pos.length / 3) * 2;
    this.pos = g(this.pos, cap * 3);
    this.uv = g(this.uv, cap * 2);
    this.info = g(this.info, cap * 4);
  }
  push(x, y, z, u, v, cls, lanes, flags, width) {
    if (this.vertexCount * 3 + 3 > this.pos.length) this._grow();
    const i = this.vertexCount++;
    this.pos[3 * i] = x;
    this.pos[3 * i + 1] = y;
    if (y < this.minY) this.minY = y;
    if (y > this.maxY) this.maxY = y;
    this.pos[3 * i + 2] = z;
    this.uv[2 * i] = u;
    this.uv[2 * i + 1] = v;
    this.info[4 * i] = cls;
    this.info[4 * i + 1] = lanes;
    this.info[4 * i + 2] = flags;
    this.info[4 * i + 3] = Math.min(255, Math.round(width * 4));
  }
  tri(a, b, c) {
    if (this.indexCount + 3 > this.idx.length) {
      const b2 = new Uint32Array(this.idx.length * 2);
      b2.set(this.idx);
      this.idx = b2;
    }
    this.idx[this.indexCount++] = a;
    this.idx[this.indexCount++] = b;
    this.idx[this.indexCount++] = c;
  }
  result() {
    const v = this.vertexCount;
    let index;
    if (v > 65535) index = this.idx.slice(0, this.indexCount);
    else {
      index = new Uint16Array(this.indexCount);
      index.set(this.idx.subarray(0, this.indexCount)); // native narrowing copy
    }
    return { position: this.pos.slice(0, v * 3), uv: this.uv.slice(0, v * 2), info: this.info.slice(0, v * 4), index, vertices: v, triangles: this.indexCount / 3, minY: this.minY, maxY: this.maxY };
  }
}

/**
 * Deck of a bridge piece as drapePiece draws it: straight between the road heights at its ends,
 * never under the terrain. null when the piece crosses water (its ribbon is dropped: the big
 * bridges are landmark models with their own lights).
 * @returns {null | {y0:number, y1:number, len:number, lift:number}}
 */
export function bridgeDeck(pts, cls, heightAt, maskAt) {
  const r = resample(pts);
  const n = r.length / 2;
  if (maskAt) for (let i = 0; i < n; i++) if (maskAt(r[2 * i], r[2 * i + 1]) & MASK.WATER) return null;
  let len = 0;
  for (let i = 2; i < pts.length; i += 2) len += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
  const lift = ROAD_LIFT[cls] ?? 0.3;
  return { y0: heightAt(r[0], r[1]) + lift, y1: heightAt(r[2 * n - 2], r[2 * n - 1]) + lift, len: Math.max(len, 1e-6), lift };
}

/**
 * Street lights along a (non-draped) road piece. Writes x, y, z, kind per light into `out` (number[]).
 * kind: 0 sodium, 1 warm LED, 2 cool LED, 3 freeway high-mast — the light shader picks colours.
 * `phase` (0..1) staggers the first pole so pieces don't all start with a light at their first vertex.
 * Bridge pieces: poles stand on the deck (bridgeDeck); none on bridges over water.
 */
export function placeLights(pts, cls, width, flags, heightAt, maskAt, rand, out, phase = 0.5) {
  const spacing = LIGHT_SPACING[cls] ?? 0;
  if (!spacing || flags & RF.TUNNEL) return;
  const deck = flags & RF.BRIDGE ? bridgeDeck(pts, cls, heightAt, maskAt) : null;
  if (flags & RF.BRIDGE && !deck) return;
  let acc = 0; // length of the previous segments
  const major = cls <= ROAD.PRIMARY;
  const pole = cls <= ROAD.TRUNK ? 11 : major ? 9.5 : 8;
  const off = width / 2 + (cls <= ROAD.TRUNK ? 0.8 : flags & RF.SIDEWALK ? 0.7 : 1.6);
  let d = spacing * phase;
  let side = rand() < 0.5 ? 1 : -1;
  for (let i = 2; i < pts.length; i += 2) {
    const ax = pts[i - 2];
    const az = pts[i - 1];
    const dx = pts[i] - ax;
    const dz = pts[i + 1] - az;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) continue;
    const ux = dx / len;
    const uz = dz / len;
    while (d <= len) {
      const cx = ax + ux * d;
      const cz = az + uz * d;
      // deck height at the road centre (bridges), else the terrain under the pole
      const yDeck = deck ? Math.max(heightAt(cx, cz) + deck.lift, deck.y0 + ((deck.y1 - deck.y0) * (acc + d)) / deck.len) : NaN;
      // freeways: both sides; others alternate sides (staggered arrangement)
      const sides = cls <= ROAD.TRUNK ? 2 : 1;
      for (let s = 0; s < sides; s++) {
        const sd = sides === 2 ? (s === 0 ? 1 : -1) : side;
        const x = cx + uz * off * sd;
        const z = cz - ux * off * sd;
        if (maskAt && maskAt(x, z)) continue;
        let kind;
        const r = rand();
        if (cls <= ROAD.TRUNK) kind = r < 0.55 ? 3 : 0;
        else if (cls <= ROAD.SECONDARY) kind = r < 0.7 ? 0 : r < 0.94 ? 1 : 2;
        else kind = r < 0.76 ? 0 : r < 0.95 ? 1 : 2;
        out.push(x, (deck ? yDeck : heightAt(x, z)) + pole, z, kind);
      }
      side = -side;
      d += spacing * (0.85 + 0.3 * rand());
    }
    d -= len;
    acc += len;
  }
}

/** Small deterministic PRNG (mulberry32). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
