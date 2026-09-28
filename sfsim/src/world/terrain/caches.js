// GPU tile caches for the terrain (owner: T): heights (+normals/bathymetry), surface masks, imagery.
// All caches are fixed-size texture arrays with LRU replacement (a tile used in the current frame is never
// evicted). Heights and masks are CPU-resident in engine.data.tiles and uploaded synchronously under a
// per-frame budget; imagery is fetched asynchronously through tiles.loadImagery and uploaded with mips.
import * as THREE from 'three';
import { LayerArray } from './gpu.js';

export const tkey = (L, i, j) => L * 16777216 + i * 4096 + j;
/** tiles.json content (A1 exposes it as tiles.manifest; tiles.index is A1's internal Map). */
export const tileMeta = (tiles) => tiles?.manifest || (tiles?.index && !(tiles.index instanceof Map) ? tiles.index : null) || {};
export const HSAMPLES = 129;

/** Fixed-capacity slot allocator with LRU eviction. */
class Slots {
  constructor(cap) {
    this.cap = cap;
    this.key = new Float64Array(cap).fill(-1);
    this.used = new Int32Array(cap).fill(-1);   // frame of last use
    this.pinned = new Uint8Array(cap);
    this.free = new Int32Array(cap); this.nFree = cap;
    for (let i = 0; i < cap; i++) this.free[i] = cap - 1 - i;
    this.map = new Map();
  }
  /** Returns a free slot, or evicts the least recently used unpinned slot not used in `frame`; -1 if none. */
  alloc(frame, onEvict) {
    if (this.nFree > 0) return this.free[--this.nFree];
    let best = -1, bu = frame;
    for (let s = 0; s < this.cap; s++) if (!this.pinned[s] && this.used[s] < bu) { bu = this.used[s]; best = s; }
    if (best < 0) return -1;
    const k = this.key[best];
    this.map.delete(k);
    if (onEvict) onEvict(k, best);
    this.key[best] = -1;
    return best;
  }
  assign(slot, key, frame) { this.key[slot] = key; this.used[slot] = frame; this.map.set(key, slot); }
  release(slot) { if (slot < 0) return; this.map.delete(this.key[slot]); this.key[slot] = -1; this.pinned[slot] = 0; this.free[this.nFree++] = slot; }
}

// ---------------------------------------------------------------------------------------------------
/** Height tiles (R32F 129²) + derived normal/bathymetry tiles (RGBA8 129²). Same slot index in both. */
export class HeightCache {
  constructor(renderer, tiles, cap) {
    this.tiles = tiles;
    this.cap = cap;
    this.slots = new Slots(cap);
    this.h = new LayerArray(renderer, { width: HSAMPLES, height: HSAMPLES, layers: cap, format: THREE.RedFormat, type: THREE.FloatType, filter: THREE.NearestFilter, name: 'T-height' });
    this.n = new LayerArray(renderer, { width: HSAMPLES, height: HSAMPLES, layers: cap, format: THREE.RGBAFormat, type: THREE.UnsignedByteType, filter: THREE.LinearFilter, name: 'T-normal' });
    this.scratch = new Uint8Array(HSAMPLES * HSAMPLES * 4);
    this.uploads = 0;       // this frame
    this.totalUploads = 0;
  }
  /** Slot of height tile (L,i,j) or -1. Uploads it when missing and `allowUpload`. */
  get(L, i, j, frame, allowUpload) {
    const k = tkey(L, i, j);
    let s = this.slots.map.get(k);
    if (s !== undefined) { this.slots.used[s] = frame; return s; }
    if (!allowUpload) return -1;
    const data = this.tiles.getHeightTile(L, i, j);
    if (!data) return -1;
    s = this.slots.alloc(frame, null);
    if (s < 0) return -1;
    this.h.upload(s, data);
    this._normals(L, i, j, data);
    this.n.upload(s, this.scratch);
    this.slots.assign(s, k, frame);
    this.uploads++; this.totalUploads++;
    return s;
  }
  pin(L, i, j, frame) { const s = this.get(L, i, j, frame, true); if (s >= 0) this.slots.pinned[s] = 1; return s; }

  _normals(L, i, j, h) {
    const N = HSAMPLES, out = this.scratch, tiles = this.tiles;
    const S = tiles.root.size / (1 << L), d = S / 128, x0 = tiles.root.x0 + i * S, z0 = tiles.root.z0 + j * S;
    const inv2d = 1 / (2 * d);
    for (let l = 0; l < N; l++) {
      for (let k = 0; k < N; k++) {
        const c = h[l * N + k];
        const hl = k > 0 ? h[l * N + k - 1] : edge(tiles, x0 + (k - 1) * d, z0 + l * d, c);
        const hr = k < N - 1 ? h[l * N + k + 1] : edge(tiles, x0 + (k + 1) * d, z0 + l * d, c);
        const hu = l > 0 ? h[(l - 1) * N + k] : edge(tiles, x0 + k * d, z0 + (l - 1) * d, c);
        const hd = l < N - 1 ? h[(l + 1) * N + k] : edge(tiles, x0 + k * d, z0 + (l + 1) * d, c);
        let nx = (hl - hr) * inv2d, nz = (hu - hd) * inv2d;
        const len = Math.sqrt(nx * nx + 1 + nz * nz);
        nx /= len; nz /= len;
        const o = (l * N + k) * 4;
        out[o] = Math.round((nx * 0.5 + 0.5) * 255);
        out[o + 1] = Math.round((nz * 0.5 + 0.5) * 255);
        const depth = c < 0 ? Math.min(-c, 100) : 0;           // bathymetry for the water shader
        out[o + 2] = Math.round(Math.sqrt(depth / 100) * 255);
        out[o + 3] = Math.round(Math.min(Math.max(c, 0), 25.5) * 10);   // land height 0..25.5 m (shoreline)
      }
    }
  }
  dispose() { this.h.dispose(); this.n.dispose(); }
}
function edge(tiles, x, z, fallback) {
  const r = tiles.root;
  if (x < r.x0 || z < r.z0 || x > r.x0 + r.size || z > r.z0 + r.size) return fallback;
  const v = tiles.getHeight(x, z);
  return Number.isFinite(v) ? v : fallback;
}

// ---------------------------------------------------------------------------------------------------
/** Surface masks (RGBA8 260², mipmapped): R water, G landcover class, B canopy, A built-up. */
export class MaskCache {
  constructor(renderer, tiles, cap, size) {
    this.tiles = tiles; this.cap = cap; this.size = size;
    this.slots = new Slots(cap);
    this.arr = new LayerArray(renderer, { width: size, height: size, layers: cap, format: THREE.RGBAFormat, type: THREE.UnsignedByteType, mipmaps: true, name: 'T-mask' });
    this.uploads = 0; this.pending = 0;
  }
  get(L, i, j, frame, allowUpload) {
    const k = tkey(L, i, j);
    let s = this.slots.map.get(k);
    if (s !== undefined) { this.slots.used[s] = frame; return s; }
    if (!allowUpload) return -1;
    const img = this.tiles.getMaskTile(L, i, j);     // A1: null while the bitmap is being decoded
    if (!img) { this.pending++; return -1; }
    if (img.width !== this.size || img.height !== this.size) return -1;
    s = this.slots.alloc(frame, null);
    if (s < 0) return -1;
    this.arr.upload(s, img);
    this.slots.assign(s, k, frame);
    this.uploads++;
    return s;
  }
  pin(L, i, j, frame) { const s = this.get(L, i, j, frame, true); if (s >= 0) this.slots.pinned[s] = 1; return s; }
  dispose() { this.arr.dispose(); }
}

// ---------------------------------------------------------------------------------------------------
const IDLE = 0, LOADING = 1, READY = 2, RESIDENT = 3, FAILED = 4;
export const PT_LEVEL = 8;              // page table resolution (L8 grid = 256 x 256 texels over the root)
const PT_N = 1 << PT_LEVEL;

class ImgEntry {
  constructor(L, i, j) {
    this.L = L; this.i = i; this.j = j; this.key = tkey(L, i, j);
    this.slot = -1; this.state = IDLE; this.bitmap = null;
    this.fadeStart = -1e9; this.wantFrame = -1; this.priority = 1e9; this.reqFrame = -1; this.fails = 0;
  }
}

/** Imagery virtual texture: 516² sRGB layers with full mip chains, async streaming, fades, page table. */
export class ImageryCache {
  constructor(renderer, tiles, cap, anisotropy) {
    this.tiles = tiles; this.cap = cap;
    const im = tileMeta(tiles).imagery || {};
    this.inner = im.size || 512; this.border = im.border ?? 2;
    this.size = this.inner + 2 * this.border;
    this.slots = new Slots(cap);
    this.arr = new LayerArray(renderer, { width: this.size, height: this.size, layers: cap, format: THREE.RGBAFormat, type: THREE.UnsignedByteType,
      colorSpace: THREE.SRGBColorSpace, mipmaps: true, anisotropy, name: 'T-imagery' });
    this.entries = new Map();
    this.slotEntry = new Array(cap).fill(null);
    this.req = []; this.nReq = 0;          // requests collected this frame
    this.ready = [];                       // entries with a bitmap awaiting upload
    this.inFlight = 0; this.maxInFlight = 8;
    this.uploadsPerFrame = 4; this.uploadBudgetMs = 6;
    this.uploads = 0; this.totalUploads = 0; this.failed = 0;
    this.pending = 0;                      // wanted this frame but not resident
    this._sortFn = (a, b) => a.priority - b.priority;
    // page table: RGBA8 per L8 cell = (slot lo, slot hi, level, valid)
    this.pt = new Uint8Array(PT_N * PT_N * 4);
    this.ptTex = new THREE.DataTexture(this.pt, PT_N, PT_N, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.ptTex.magFilter = this.ptTex.minFilter = THREE.NearestFilter; this.ptTex.generateMipmaps = false; this.ptTex.needsUpdate = true;
    this.ptDirty = false;
    this._evict = (k, slot) => this._onEvict(slot);
  }

  entry(L, i, j) {
    const k = tkey(L, i, j);
    let e = this.entries.get(k);
    if (!e) { e = new ImgEntry(L, i, j); this.entries.set(k, e); }
    return e;
  }
  resident(L, i, j) { const e = this.entries.get(tkey(L, i, j)); return e && e.state === RESIDENT ? e : null; }
  /** Best resident tile at or above (L,i,j) (strict: start at the parent). */
  bestResident(L, i, j, strict) {
    for (let l = strict ? L - 1 : L; l >= 0; l--) {
      const d = L - l, e = this.entries.get(tkey(l, i >> d, j >> d));
      if (e && e.state === RESIDENT) return e;
    }
    return null;
  }
  touch(e, frame) { if (e.slot >= 0) this.slots.used[e.slot] = frame; }

  /** Ask for tile e this frame with priority p (lower = sooner). */
  want(e, p, frame) {
    e.wantFrame = frame;
    if (e.state === RESIDENT) { this.slots.used[e.slot] = frame; return; }
    if (e.state === FAILED) return;
    this.pending++;
    if (e.reqFrame !== frame) { e.reqFrame = frame; e.priority = p; if (this.nReq < this.req.length) this.req[this.nReq] = e; else this.req.push(e); this.nReq++; }
    else if (p < e.priority) e.priority = p;
  }

  /** Launch loads (by priority) and upload ready bitmaps under the frame budget. */
  update(frame, time) {
    this.uploads = 0;
    // uploads first (most urgent ready tiles)
    if (this.ready.length) {
      this.ready.sort(this._sortFn);
      const t0 = performance.now();
      let n = 0;
      while (n < this.ready.length && this.uploads < this.uploadsPerFrame && performance.now() - t0 < this.uploadBudgetMs) {
        const e = this.ready[n];
        if (frame - e.wantFrame > 90) { try { e.bitmap.close?.(); } catch { /**/ } e.bitmap = null; e.state = IDLE; n++; continue; }   // no longer needed
        const s = this.slots.alloc(frame, this._evict);
        if (s < 0) break;                                                           // cache full of in-use tiles
        this.arr.upload(s, e.bitmap);
        try { e.bitmap.close?.(); } catch { /* not ours to close */ }
        e.bitmap = null; e.slot = s; e.state = RESIDENT; e.fadeStart = time;
        this.slots.assign(s, e.key, frame); this.slotEntry[s] = e;
        if (e.L <= PT_LEVEL) this._ptAdd(e);
        this.uploads++; this.totalUploads++; n++;
      }
      if (n) { const r = this.ready; for (let k = n; k < r.length; k++) r[k - n] = r[k]; r.length -= n; }
    }
    // requests
    const nReq = this.nReq;
    if (nReq > 1) { this.req.length = Math.max(this.req.length, nReq); sortPrefix(this.req, nReq, this._sortFn); }
    for (let r = 0; r < nReq && this.inFlight < this.maxInFlight; r++) {
      const e = this.req[r];
      if (e.state !== IDLE) continue;
      if (!this._roomFor(frame) && e.L > 1) break;
      this._load(e);
    }
    for (let r = 0; r < nReq; r++) this.req[r] = null;
    this.nReq = 0;
  }
  _roomFor(frame) {
    const sl = this.slots;
    if (sl.nFree > this.ready.length + this.inFlight) return true;
    let evictable = 0;
    for (let s = 0; s < sl.cap; s++) if (!sl.pinned[s] && sl.used[s] < frame - 1) { if (++evictable > this.ready.length + this.inFlight) return true; }
    return false;
  }
  _load(e) {
    e.state = LOADING; this.inFlight++;
    let p;
    // engine.data.tiles: higher priority = sooner (ours: lower = sooner)
    try { p = this.tiles.loadImagery(e.L, e.i, e.j, { priority: 100 - e.priority }); } catch (err) { p = Promise.reject(err); }
    Promise.resolve(p).then((bmp) => {
      this.inFlight--;
      if (e.state !== LOADING) return;
      if (!bmp) { e.state = FAILED; this.failed++; return; }
      e.bitmap = bmp; e.state = READY; this.ready.push(e);
    }, (err) => {
      this.inFlight--;
      e.fails++; e.state = e.fails < 3 ? IDLE : FAILED;
      if (e.fails === 1) console.warn('[terrain] imagery load failed', e.L, e.i, e.j, String(err?.message || err));
    });
  }
  pin(e) { if (e.slot >= 0) this.slots.pinned[e.slot] = 1; }
  _onEvict(slot) {
    const e = this.slotEntry[slot];
    if (!e) return;
    this.slotEntry[slot] = null;
    e.slot = -1; e.state = IDLE;
    if (e.L <= PT_LEVEL) this._ptRemove(e);
  }

  // ---- page table (for groundAlbedo) ----
  _ptWrite(L, i, j, e, onlyLevel) {
    const d = PT_LEVEL - L, n = 1 << d, pt = this.pt;
    const x0 = i << d, y0 = j << d;
    for (let y = y0; y < y0 + n; y++) {
      let o = (y * PT_N + x0) * 4;
      for (let x = 0; x < n; x++, o += 4) {
        const cur = pt[o + 3] ? pt[o + 2] : -1;
        if (onlyLevel >= 0 ? cur !== onlyLevel : cur > L) continue;
        if (e) { pt[o] = e.slot & 255; pt[o + 1] = e.slot >> 8; pt[o + 2] = e.L; pt[o + 3] = 255; }
        else { pt[o] = pt[o + 1] = pt[o + 2] = pt[o + 3] = 0; }
      }
    }
    this.ptDirty = true;
  }
  _ptAdd(e) { this._ptWrite(e.L, e.i, e.j, e, -1); }
  _ptRemove(e) { const a = this.bestResident(e.L, e.i, e.j, true); this._ptWrite(e.L, e.i, e.j, a, e.L); }
  flushPageTable() { if (this.ptDirty) { this.ptTex.needsUpdate = true; this.ptDirty = false; } }

  dispose() { this.arr.dispose(); this.ptTex.dispose(); }
}

/** In-place insertion sort of arr[0..n) (small n, no allocation). */
function sortPrefix(arr, n, cmp) {
  for (let i = 1; i < n; i++) {
    const v = arr[i]; let j = i - 1;
    while (j >= 0 && cmp(arr[j], v) > 0) { arr[j + 1] = arr[j]; j--; }
    arr[j + 1] = v;
  }
}
export const IMG_STATE = { IDLE, LOADING, READY, RESIDENT, FAILED };
