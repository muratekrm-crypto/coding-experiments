// A1 — ground data tile pyramid runtime (ARCHITECTURE §4.4): heights, surface masks, imagery.
// Height tiles: codec 'h1'/'h2' (see docs/agents/A1.md), decoded lazily + synchronously into an LRU.
// Mask tiles: 260x260 RGBA PNG (R water, G landcover class, B canopy, A built-up); CPU queries decode
// the PNG synchronously (own inflate) into an LRU; getMaskTile() returns ImageBitmaps (lazy, cached).
// Imagery: 516x516 WebP tiles in packs (2-14 MB) fetched on demand with an LRU of packs.
import { fetchArrayBuffer } from '../core/net.js';

export const KIND_HEIGHT = 0, KIND_IMAGERY = 1, KIND_MASK = 2;
const HN = 129, HN2 = HN * HN;
const MASK_N = 260, MASK_B = 2;

const key = (kind, L, i, j) => ((kind * 16 + L) * 65536 + i) * 65536 + j;

class LRU {
  constructor(max, onEvict) { this.max = max; this.map = new Map(); this.onEvict = onEvict; }
  get(k) { const v = this.map.get(k); if (v !== undefined) { this.map.delete(k); this.map.set(k, v); } return v; }
  set(k, v) {
    if (this.map.has(k)) this.map.delete(k);
    this.map.set(k, v);
    while (this.map.size > this.max) { const [ok, ov] = this.map.entries().next().value; this.map.delete(ok); this.onEvict?.(ov, ok); }
  }
  has(k) { return this.map.has(k); }
}

export class GroundTiles {
  constructor(manifest, packBuffers, opts = {}) {
    this.manifest = manifest;
    const r = manifest.root;
    this.root = { x0: r.x0, z0: r.z0, size: r.size };
    this.hOff = manifest.height.offset; this.hScale = manifest.height.scale;
    this.packs = manifest.packs;
    this.packBuf = packBuffers;                // preloaded packs: index -> Uint8Array
    const n = manifest.tiles.length;
    this.tPack = new Int32Array(n); this.tOff = new Float64Array(n); this.tLen = new Int32Array(n);
    this.tKind = new Uint8Array(n); this.tL = new Uint8Array(n); this.tI = new Uint16Array(n); this.tJ = new Uint16Array(n);
    this.index = new Map();
    this.maxLevel = [0, 0, 0];
    manifest.tiles.forEach((t, k) => {
      const [kind, L, i, j, p, off, len] = t;
      this.tKind[k] = kind; this.tL[k] = L; this.tI[k] = i; this.tJ[k] = j; this.tPack[k] = p; this.tOff[k] = off; this.tLen[k] = len;
      this.index.set(key(kind, L, i, j), k);
      if (L > this.maxLevel[kind]) this.maxLevel[kind] = L;
    });
    // finest-level lookup grids: heights & masks at the finest-level grid of each kind
    this._finest = [0, 1, 2].map((kind) => this._buildFinest(kind));
    // caches
    this._hCache = new LRU(opts.heightCache || 768);           // tile idx -> Uint16Array(129*129)
    this._mCache = new LRU(opts.maskCache || 48);              // tile idx -> Uint8Array RGBA 260*260*4
    this._mBitmaps = new LRU(opts.maskBitmaps || 256, (bm) => { try { bm?.close?.(); } catch {} });
    this._mPending = new Map();
    this._last = { idx: -1, u16: null };                       // last height tile (fast path)
    this._lastM = { idx: -1, px: null };
    // imagery pack cache
    const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
    this.imageryBudget = opts.imageryBudget || (coarse ? 60e6 : 160e6);
    this._ipacks = new Map();   // packIndex -> { buf, bytes, state:'loading'|'ready'|'error', promise, used, pend }
    this._iBytes = 0; this._iQueue = []; this._iActive = 0; this._iTilePromises = new Map();
    this._uniformBitmap = new Map();
    this.stats = { heightDecodes: 0, maskDecodes: 0, imageryPackFetches: 0, imageryTiles: 0 };
  }

  _buildFinest(kind) {
    const Lmax = this.maxLevel[kind]; const n = 1 << Lmax;
    const g = new Uint8Array(n * n).fill(255);
    for (let k = 0; k < this.tKind.length; k++) {
      if (this.tKind[k] !== kind) continue;
      const L = this.tL[k], s = 1 << (Lmax - L), i0 = this.tI[k] * s, j0 = this.tJ[k] * s;
      for (let j = j0; j < j0 + s; j++) for (let i = i0; i < i0 + s; i++) {
        const o = j * n + i; if (g[o] === 255 || g[o] < L) g[o] = L;
      }
    }
    return { Lmax, n, g };
  }

  has(kind, L, i, j) { return this.index.has(key(kind, L, i, j)); }

  maxLevelAt(kind, x, z) {
    const f = this._finest[kind]; if (!f) return -1;
    const s = this.root.size / f.n;
    const i = Math.floor((x - this.root.x0) / s), j = Math.floor((z - this.root.z0) / s);
    if (i < 0 || j < 0 || i >= f.n || j >= f.n) return -1;
    const L = f.g[j * f.n + i]; return L === 255 ? -1 : L;
  }

  _blob(k) {
    const p = this.tPack[k]; const buf = this.packBuf[p];
    if (!buf) return null;
    return buf.subarray(this.tOff[k], this.tOff[k] + this.tLen[k]);
  }

  // ------------------------------------------------------------------ heights
  _heightU16(k) {
    let u = this._hCache.get(k);
    if (u) return u;
    const blob = this._blob(k); if (!blob) return null;
    const L = this.tL[k];
    let parent = null;
    if (blob[1] === 2) {
      const pk = this.index.get(key(KIND_HEIGHT, L - 1, this.tI[k] >> 1, this.tJ[k] >> 1));
      parent = pk !== undefined ? this._heightU16(pk) : null;
      if (!parent) return null;
    }
    u = decodeHeightBlob(blob, parent, this.tI[k] & 1, this.tJ[k] & 1);
    this.stats.heightDecodes++;
    this._hCache.set(k, u);
    return u;
  }

  /** Float32Array(129*129) of heights (m MSL), rows north->south, or null. */
  getHeightTile(L, i, j) {
    const k = this.index.get(key(KIND_HEIGHT, L, i, j)); if (k === undefined) return null;
    const u = this._heightU16(k); if (!u) return null;
    const out = new Float32Array(HN2), o = this.hOff, s = this.hScale;
    for (let q = 0; q < HN2; q++) out[q] = o + s * u[q];
    return out;
  }

  getHeight(x, z) {
    const f = this._finest[KIND_HEIGHT];
    const r = this.root, cs = r.size / f.n;
    let fx = (x - r.x0) / cs, fz = (z - r.z0) / cs;
    if (fx < 0) fx = 0; else if (fx > f.n - 1e-6) fx = f.n - 1e-6;
    if (fz < 0) fz = 0; else if (fz > f.n - 1e-6) fz = f.n - 1e-6;
    const L = f.g[Math.floor(fz) * f.n + Math.floor(fx)];
    if (L === 255) return 0;
    const ts = r.size / (1 << L);
    let tx = (x - r.x0) / ts, tz = (z - r.z0) / ts;
    const n = 1 << L;
    tx = Math.min(Math.max(tx, 0), n - 1e-9); tz = Math.min(Math.max(tz, 0), n - 1e-9);
    const i = Math.floor(tx), j = Math.floor(tz);
    let u;
    const kk = this.index.get(key(KIND_HEIGHT, L, i, j));
    if (kk === this._last.idx) u = this._last.u16;
    else { u = kk !== undefined ? this._heightU16(kk) : null; if (!u) return 0; this._last.idx = kk; this._last.u16 = u; }
    const gx = (tx - i) * 128, gz = (tz - j) * 128;
    let c = Math.floor(gx), rr = Math.floor(gz);
    if (c > 127) c = 127; if (rr > 127) rr = 127;
    const ax = gx - c, az = gz - rr, o = rr * HN + c;
    const h = (u[o] * (1 - ax) + u[o + 1] * ax) * (1 - az) + (u[o + HN] * (1 - ax) + u[o + HN + 1] * ax) * az;
    return this.hOff + this.hScale * h;
  }

  getNormal(x, z, out = {}) {
    const f = this._finest[KIND_HEIGHT];
    let L = this.maxLevelAt(KIND_HEIGHT, x, z); if (L < 0) L = 0;
    const d = Math.max(1, this.root.size / (1 << L) / 128);
    const hx = this.getHeight(x + d, z) - this.getHeight(x - d, z);
    const hz = this.getHeight(x, z + d) - this.getHeight(x, z - d);
    let nx = -hx, ny = 2 * d, nz = -hz;
    const l = Math.hypot(nx, ny, nz) || 1;
    if (out.set) out.set(nx / l, ny / l, nz / l); else { out.x = nx / l; out.y = ny / l; out.z = nz / l; }
    return out;
  }

  // ------------------------------------------------------------------ masks
  _maskPixels(k) {
    let px = this._mCache.get(k);
    if (px) return px;
    const blob = this._blob(k); if (!blob) return null;
    px = decodePNG(blob).data;
    this.stats.maskDecodes++;
    this._mCache.set(k, px);
    return px;
  }

  /** RGBA Uint8Array(260*260*4) of a mask tile (sync) or null. Uniform tiles return a filled array. */
  getMaskPixels(L, i, j) {
    const k = this.index.get(key(KIND_MASK, L, i, j)); if (k === undefined) return null;
    if (this.tPack[k] < 0) { const v = this.tOff[k]; const a = new Uint8Array(MASK_N * MASK_N * 4); for (let q = 0; q < a.length; q += 4) { a[q] = v & 255; a[q + 1] = (v >>> 8) & 255; a[q + 2] = (v >>> 16) & 255; a[q + 3] = (v >>> 24) & 255; } return a; }
    return this._maskPixels(k);
  }

  _surfaceRaw(x, z) {
    // returns packed RGBA (uint32) of the finest mask pixel at (x,z) or -1
    const f = this._finest[KIND_MASK];
    const r = this.root, cs = r.size / f.n;
    const fi = Math.floor((x - r.x0) / cs), fj = Math.floor((z - r.z0) / cs);
    if (fi < 0 || fj < 0 || fi >= f.n || fj >= f.n) return -1;
    const L = f.g[fj * f.n + fi]; if (L === 255) return -1;
    const ts = r.size / (1 << L);
    const i = Math.floor((x - r.x0) / ts), j = Math.floor((z - r.z0) / ts);
    const k = this.index.get(key(KIND_MASK, L, i, j)); if (k === undefined) return -1;
    if (this.tPack[k] < 0) return this.tOff[k];
    let px;
    if (k === this._lastM.idx) px = this._lastM.px; else { px = this._maskPixels(k); if (!px) return -1; this._lastM.idx = k; this._lastM.px = px; }
    const ps = ts / 256;
    let c = Math.floor((x - (r.x0 + i * ts)) / ps) + MASK_B, rr = Math.floor((z - (r.z0 + j * ts)) / ps) + MASK_B;
    if (c < 0) c = 0; else if (c > MASK_N - 1) c = MASK_N - 1;
    if (rr < 0) rr = 0; else if (rr > MASK_N - 1) rr = MASK_N - 1;
    const o = (rr * MASK_N + c) * 4;
    return (px[o] | (px[o + 1] << 8) | (px[o + 2] << 16) | (px[o + 3] << 24)) >>> 0;
  }

  getSurface(x, z, out = {}) {
    const v = this._surfaceRaw(x, z);
    if (v < 0) { out.water = 1; out.landcover = 80; out.canopy = 0; out.builtup = 0; return out; }
    out.water = (v & 255) / 255; out.landcover = (v >>> 8) & 255; out.canopy = ((v >>> 16) & 255) / 255; out.builtup = (v >>> 24) / 255;
    return out;
  }

  isWater(x, z) { const v = this._surfaceRaw(x, z); return v < 0 ? true : (v & 255) >= 128; }

  /** Sync: cached ImageBitmap of a mask tile, else null (decoding is started; call again later). */
  getMaskTile(L, i, j) {
    const k = this.index.get(key(KIND_MASK, L, i, j)); if (k === undefined) return null;
    const bm = this._mBitmaps.get(k);
    if (bm) return bm;
    this.loadMaskTile(L, i, j);
    return null;
  }

  /** Async: ImageBitmap (260x260 RGBA, not premultiplied) of a mask tile or null. */
  loadMaskTile(L, i, j) {
    const k = this.index.get(key(KIND_MASK, L, i, j)); if (k === undefined) return Promise.resolve(null);
    const bm = this._mBitmaps.get(k); if (bm) return Promise.resolve(bm);
    let p = this._mPending.get(k); if (p) return p;
    let src;
    if (this.tPack[k] < 0) src = new ImageData(new Uint8ClampedArray(this.getMaskPixels(L, i, j).buffer), MASK_N, MASK_N);
    else src = new Blob([this._blob(k)], { type: 'image/png' });
    p = createImageBitmap(src, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
      .then((b) => { this._mBitmaps.set(k, b); this._mPending.delete(k); return b; })
      .catch((e) => { this._mPending.delete(k); console.warn('[data] mask decode failed', L, i, j, e); return null; });
    this._mPending.set(k, p);
    return p;
  }

  // ------------------------------------------------------------------ imagery
  loadImagery(L, i, j, { priority = 0 } = {}) {
    const k = this.index.get(key(KIND_IMAGERY, L, i, j));
    if (k === undefined) return Promise.resolve(null);
    const pend = this._iTilePromises.get(k);
    if (pend) { this._bumpPack(this.tPack[k], priority); return pend; }
    const p = this._packReady(this.tPack[k], priority).then((pk) => {
      if (!pk) return null;
      pk.used = performance.now();
      const blob = new Blob([pk.buf.subarray(this.tOff[k], this.tOff[k] + this.tLen[k])], { type: 'image/webp' });
      return createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    }).then((bm) => { this._iTilePromises.delete(k); if (bm) this.stats.imageryTiles++; return bm; },
      (e) => { this._iTilePromises.delete(k); console.warn('[data] imagery tile failed', L, i, j, e?.message || e); return null; });
    this._iTilePromises.set(k, p);
    return p;
  }

  _bumpPack(pi, priority) {
    const e = this._ipacks.get(pi);
    if (e && e.state === 'queued' && priority > e.priority) { e.priority = priority; this._iQueue.sort((a, b) => b.priority - a.priority); }
  }

  _packReady(pi, priority) {
    let e = this._ipacks.get(pi);
    if (e) {
      e.used = performance.now();
      if (e.state === 'ready') return Promise.resolve(e);
      if (e.state === 'error') return Promise.resolve(null);
      this._bumpPack(pi, priority);
      return e.promise;
    }
    e = { pi, state: 'queued', priority, used: performance.now(), buf: null, bytes: 0 };
    e.promise = new Promise((res) => { e.resolve = res; });
    this._ipacks.set(pi, e);
    this._iQueue.push(e); this._iQueue.sort((a, b) => b.priority - a.priority);
    this._pump();
    return e.promise;
  }

  _pump() {
    while (this._iActive < 2 && this._iQueue.length) {
      const e = this._iQueue.shift();
      e.state = 'loading'; this._iActive++;
      const file = this.packs[e.pi].file;
      fetchArrayBuffer(file).then((ab) => {
        e.buf = new Uint8Array(ab); e.bytes = ab.byteLength; e.state = 'ready'; e.used = performance.now();
        this._iBytes += e.bytes; this.stats.imageryPackFetches++;
        e.resolve(e);
        this._evict(e.pi);
      }, (err) => { console.warn('[data] imagery pack failed', file, err?.message || err); e.state = 'error'; e.resolve(null); })
        .finally(() => { this._iActive--; this._pump(); });
    }
  }

  _evict(keep) {
    if (this._iBytes <= this.imageryBudget) return;
    const ready = [...this._ipacks.values()].filter((e) => e.state === 'ready' && e.pi !== keep).sort((a, b) => a.used - b.used);
    for (const e of ready) {
      if (this._iBytes <= this.imageryBudget) break;
      this._iBytes -= e.bytes; e.buf = null; this._ipacks.delete(e.pi);
    }
  }

  /** Hint: warm imagery packs around (x,z) within radius (m) for the finest 3 levels there. */
  prefetch(x, z, radius = 2000) {
    const Lmax = this.maxLevelAt(KIND_IMAGERY, x, z); if (Lmax < 0) return;
    const r = this.root;
    const seen = new Set();
    for (let L = Math.max(0, Lmax - 2); L <= Lmax; L++) {
      const ts = r.size / (1 << L);
      const i0 = Math.floor((x - radius - r.x0) / ts), i1 = Math.floor((x + radius - r.x0) / ts);
      const j0 = Math.floor((z - radius - r.z0) / ts), j1 = Math.floor((z + radius - r.z0) / ts);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = this.index.get(key(KIND_IMAGERY, L, i, j)); if (k === undefined) continue;
        const pi = this.tPack[k]; if (seen.has(pi)) continue; seen.add(pi);
        this._packReady(pi, -1 - (Lmax - L));
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Height codec (tools/A1/hcodec.py). blob = [0x68, ver, q, flags] + deflate-raw(zigzag LEB128 varints)
const _pred = new Int32Array(HN2), _R = new Int32Array(67 * HN);
const dd = (a, b, c, d) => Math.floor((-a + 9 * b + 9 * c - d + 8) / 16);

export function decodeHeightBlob(blob, parent, ci, cj) {
  const ver = blob[1], q = blob[2];
  const raw = inflateRaw(blob.subarray(4), HN2 * 2);
  const u = new Uint16Array(HN2);
  let p = 0;
  const next = () => {
    let z = 0, s = 0, b;
    do { b = raw[p++]; z += (b & 0x7f) * 2 ** s; s += 7; } while (b & 0x80);
    return (z % 2) ? -(z + 1) / 2 : z / 2;
  };
  if (ver === 1) {
    for (let l = 0; l < HN; l++) for (let k = 0; k < HN; k++) {
      let pred;
      if (l === 0 && k === 0) pred = 32768;
      else if (l === 0) pred = u[k - 1];
      else if (k === 0) pred = u[(l - 1) * HN];
      else {
        const a = u[l * HN + k - 1], b = u[(l - 1) * HN + k], c = u[(l - 1) * HN + k - 1];
        const mx = a > b ? a : b, mn = a < b ? a : b;
        pred = c >= mx ? mn : c <= mn ? mx : a + b - c;
      }
      u[l * HN + k] = pred + next() * q;
    }
    return u;
  }
  // ver 2: Deslauriers-Dubuc subdivision of the parent quadrant
  const R = _R;
  for (let rr = 0; rr < 67; rr++) {
    let pr = cj * 64 - 1 + rr; if (pr < 0) pr = 0; if (pr > 128) pr = 128;
    const row = pr * HN;
    for (let k = 0; k < HN; k++) {
      if ((k & 1) === 0) R[rr * HN + k] = parent[row + ci * 64 + (k >> 1)];
      else {
        const b0 = ci * 64 + ((k - 1) >> 1);
        let i0 = b0 - 1, i2 = b0 + 1, i3 = b0 + 2;
        if (i0 < 0) i0 = 0; if (i2 > 128) i2 = 128; if (i3 > 128) i3 = 128;
        R[rr * HN + k] = dd(parent[row + i0], parent[row + b0], parent[row + i2], parent[row + i3]);
      }
    }
  }
  for (let l = 0; l < HN; l++) {
    for (let k = 0; k < HN; k++) {
      let v;
      if ((l & 1) === 0) v = R[((l >> 1) + 1) * HN + k];
      else { const a = (l - 1) >> 1; v = dd(R[a * HN + k], R[(a + 1) * HN + k], R[(a + 2) * HN + k], R[(a + 3) * HN + k]); }
      if (v < 0) v = 0; else if (v > 65535) v = 65535;
      u[l * HN + k] = v + next() * q;
    }
  }
  return u;
}

// ---------------------------------------------------------------------------------------------
// Minimal synchronous raw-DEFLATE (RFC 1951) + PNG decoder (8-bit gray/RGB/RGBA, no interlace).
class Tree { constructor() { this.table = new Uint16Array(16); this.trans = new Uint16Array(288); } }
const sltree = new Tree(), sdtree = new Tree();
const lengthBits = new Uint8Array(30), lengthBase = new Uint16Array(30), distBits = new Uint8Array(30), distBase = new Uint16Array(30);
const clcidx = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
const codeTree = new Tree(), lengths = new Uint8Array(288 + 32), offs = new Uint16Array(16);
function buildBitsBase(bits, base, delta, first) {
  for (let i = 0; i < delta; ++i) bits[i] = 0;
  for (let i = 0; i < 30 - delta; ++i) bits[i + delta] = (i / delta) | 0;
  for (let sum = first, i = 0; i < 30; ++i) { base[i] = sum; sum += 1 << bits[i]; }
}
function buildFixed(lt, dt) {
  lt.table.fill(0); dt.table.fill(0);
  lt.table[7] = 24; lt.table[8] = 152; lt.table[9] = 112;
  for (let i = 0; i < 24; ++i) lt.trans[i] = 256 + i;
  for (let k = 0; k < 144; ++k) lt.trans[24 + k] = k;
  for (let k = 0; k < 8; ++k) lt.trans[24 + 144 + k] = 280 + k;
  for (let k = 0; k < 112; ++k) lt.trans[24 + 144 + 8 + k] = 144 + k;
  dt.table[5] = 30;
  for (let k = 0; k < 30; ++k) dt.trans[k] = k;
}
function buildTree(t, lens, off, num) {
  t.table.fill(0);
  for (let i = 0; i < num; ++i) t.table[lens[off + i]]++;
  t.table[0] = 0;
  for (let sum = 0, i = 0; i < 16; ++i) { offs[i] = sum; sum += t.table[i]; }
  for (let i = 0; i < num; ++i) if (lens[off + i]) t.trans[offs[lens[off + i]]++] = i;
}
buildFixed(sltree, sdtree);
buildBitsBase(lengthBits, lengthBase, 4, 3);
buildBitsBase(distBits, distBase, 2, 1);
lengthBits[28] = 0; lengthBase[28] = 258;
class InfState { constructor(src, dst) { this.src = src; this.si = 0; this.tag = 0; this.bitcount = 0; this.dst = dst; this.di = 0; this.lt = new Tree(); this.dt = new Tree(); } }
function need(d, n) { while (d.bitcount < n) { d.tag |= (d.src[d.si++] | 0) << d.bitcount; d.bitcount += 8; } }
function getbit(d) { need(d, 1); const b = d.tag & 1; d.tag >>>= 1; d.bitcount--; return b; }
function readBits(d, num, base) {
  if (!num) return base;
  need(d, num);
  const val = d.tag & ((1 << num) - 1);
  d.tag >>>= num; d.bitcount -= num;
  return val + base;
}
function decodeSym(d, t) {
  need(d, 16);
  let sum = 0, cur = 0, len = 0, tag = d.tag;
  const table = t.table;
  do { cur = 2 * cur + (tag & 1); tag >>>= 1; ++len; sum += table[len]; cur -= table[len]; } while (cur >= 0);
  d.tag = tag; d.bitcount -= len;
  return t.trans[sum + cur];
}
function decodeTrees(d, lt, dt) {
  const hlit = readBits(d, 5, 257), hdist = readBits(d, 5, 1), hclen = readBits(d, 4, 4);
  for (let i = 0; i < 19; ++i) lengths[i] = 0;
  for (let i = 0; i < hclen; ++i) lengths[clcidx[i]] = readBits(d, 3, 0);
  buildTree(codeTree, lengths, 0, 19);
  for (let num = 0; num < hlit + hdist;) {
    const sym = decodeSym(d, codeTree);
    let length, prev;
    switch (sym) {
      case 16: prev = lengths[num - 1]; for (length = readBits(d, 2, 3); length; --length) lengths[num++] = prev; break;
      case 17: for (length = readBits(d, 3, 3); length; --length) lengths[num++] = 0; break;
      case 18: for (length = readBits(d, 7, 11); length; --length) lengths[num++] = 0; break;
      default: lengths[num++] = sym; break;
    }
  }
  buildTree(lt, lengths, 0, hlit);
  buildTree(dt, lengths, hlit, hdist);
}
function ensure(d, n) {
  if (d.di + n <= d.dst.length) return;
  const nd = new Uint8Array(Math.max(d.dst.length * 2, d.di + n));
  nd.set(d.dst.subarray(0, d.di)); d.dst = nd;
}
function inflateBlock(d, lt, dt) {
  for (;;) {
    let sym = decodeSym(d, lt);
    if (sym === 256) return;
    if (sym < 256) { ensure(d, 1); d.dst[d.di++] = sym; continue; }
    sym -= 257;
    const length = readBits(d, lengthBits[sym], lengthBase[sym]);
    const dsym = decodeSym(d, dt);
    const o = d.di - readBits(d, distBits[dsym], distBase[dsym]);
    ensure(d, length);
    const dst = d.dst;
    for (let i = o; i < o + length; ++i) dst[d.di++] = dst[i];
  }
}
function uncompressedBlock(d) {
  d.si -= d.bitcount >> 3; d.tag = 0; d.bitcount = 0;
  const length = d.src[d.si] | (d.src[d.si + 1] << 8);
  d.si += 4;
  ensure(d, length);
  d.dst.set(d.src.subarray(d.si, d.si + length), d.di); d.di += length; d.si += length;
}
/** Inflate raw DEFLATE data (sync). Returns a Uint8Array view of the output. */
export function inflateRaw(src, sizeHint = src.length * 4) {
  const d = new InfState(src, new Uint8Array(Math.max(64, sizeHint)));
  let bfinal;
  do {
    bfinal = getbit(d);
    const btype = readBits(d, 2, 0);
    if (btype === 0) uncompressedBlock(d);
    else if (btype === 1) inflateBlock(d, sltree, sdtree);
    else if (btype === 2) { decodeTrees(d, d.lt, d.dt); inflateBlock(d, d.lt, d.dt); }
    else throw new Error('inflate: bad block type');
  } while (!bfinal);
  return d.dst.subarray(0, d.di);
}
/** Decode a PNG (8-bit, colour types 0/2/4/6, no interlace) -> { width, height, channels, data }. */
export function decodePNG(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let off = 8, width = 0, height = 0, ctype = 0, depth = 0, zlen = 0;
  const idat = [];
  while (off + 8 <= u8.length) {
    const len = dv.getUint32(off);
    const t = String.fromCharCode(u8[off + 4], u8[off + 5], u8[off + 6], u8[off + 7]);
    if (t === 'IHDR') { width = dv.getUint32(off + 8); height = dv.getUint32(off + 12); depth = u8[off + 16]; ctype = u8[off + 17]; }
    else if (t === 'IDAT') { idat.push(u8.subarray(off + 8, off + 8 + len)); zlen += len; }
    else if (t === 'IEND') break;
    off += 12 + len;
  }
  if (depth !== 8) throw new Error('PNG: only 8-bit supported');
  const ch = ctype === 6 ? 4 : ctype === 2 ? 3 : ctype === 4 ? 2 : 1;
  let z;
  if (idat.length === 1) z = idat[0]; else { z = new Uint8Array(zlen); let o = 0; for (const c of idat) { z.set(c, o); o += c.length; } }
  const stride = width * ch;
  const raw = inflateRaw(z.subarray(2), (stride + 1) * height + 16);
  const out = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const ft = raw[y * (stride + 1)], si = y * (stride + 1) + 1, oi = y * stride, pi = oi - stride;
    if (ft === 0) { out.set(raw.subarray(si, si + stride), oi); continue; }
    for (let x = 0; x < stride; x++) {
      const v = raw[si + x];
      const a = x >= ch ? out[oi + x - ch] : 0, b = y > 0 ? out[pi + x] : 0;
      let p;
      if (ft === 1) p = a;
      else if (ft === 2) p = b;
      else if (ft === 3) p = (a + b) >> 1;
      else { const c = x >= ch && y > 0 ? out[pi + x - ch] : 0; const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[oi + x] = (v + p) & 255;
    }
  }
  return { width, height, channels: ch, data: out };
}
