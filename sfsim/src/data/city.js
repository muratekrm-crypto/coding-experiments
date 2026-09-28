// A2 — city data loader: engine.data.city
// Buildings (footprints + LiDAR heights/roof shapes), roads, rails, trees, street lights, land-use areas,
// tiled on the L7 grid (1024 m; root x0 = z0 = -65536). Binary layouts: docs/agents/A2.md.
//
//   const city = await loadCityData(engine, onProgress)   // -> engine.data.city (null if no data)
//   city.tilesNear(x, z, radius)       -> [{ i, j, x0, z0, dist, buildings, trees, roadKm, lights }] nearest first
//   await city.loadTile(i, j)          -> CityTile | null (decoded typed arrays, cached, deduplicated)
//   city.getTile(i, j)                 -> CityTile | null if not decoded yet (sync)
//   await city.loadRoadGraph()         -> { nodes, edges, ... } routable graph of drivable roads (see docs)
//   await city.lightsNear(x, z, r)     -> { count, pos: Float32Array(3n) world, type: Uint8Array(n) }
//   await city.roadsNear(x, z, r)      -> [{ tile, index }] road polylines with a vertex within r
import { fetchJSON, fetchArrayBuffer, inflate } from '../core/net.js';

const MAGIC = 0x31543241; // 'A2T1'

export async function loadCityData(engine, onProgress) {
  let index;
  try { index = await fetchJSON('data/city/index.json'); } catch (err) {
    console.warn('[city] no city data (data/city/index.json):', err?.message || err);
    onProgress?.(1, 'city: no data');
    return null;
  }
  const city = new CityData(index);
  try { await city.preload(onProgress); } catch (err) { console.warn('[city] preload failed', err); }
  onProgress?.(1, 'city');
  return city;
}

export class CityData {
  constructor(index) {
    this.index = index;
    this.enums = index.enums || {};
    const g = index.grid;
    this.x0 = g.x0; this.z0 = g.z0; this.tileSize = g.size; this.level = g.level;
    this.hOffset = index.heights?.offset ?? -100; this.hScale = index.heights?.scale ?? 0.02;
    this.tiles = new Map();                 // key -> tile info
    const F = index.tileFields || ['i', 'j', 'pack', 'offset', 'length', 'buildings', 'trees', 'roadKm', 'lights'];
    let iMin = Infinity, iMax = -Infinity, jMin = Infinity, jMax = -Infinity;
    for (const t of index.tiles) {
      const o = {}; F.forEach((k, n) => { o[k] = t[n]; });
      o.x0 = this.x0 + o.i * this.tileSize; o.z0 = this.z0 + o.j * this.tileSize;
      this.tiles.set(key(o.i, o.j), o);
      iMin = Math.min(iMin, o.i); iMax = Math.max(iMax, o.i); jMin = Math.min(jMin, o.j); jMax = Math.max(jMax, o.j);
    }
    this.bounds = { iMin, iMax, jMin, jMax };
    this._packs = new Map();                // pack index -> Promise<ArrayBuffer>
    this._decoded = new Map();              // key -> Promise<CityTile|null>
    this._lru = [];
    this.maxCachedTiles = 96;
    this._graph = null;
    const pal = (p) => { const a = new Uint8Array(256 * 3); (p || []).forEach((c, k) => { a[k * 3] = c[0]; a[k * 3 + 1] = c[1]; a[k * 3 + 2] = c[2]; }); return a; };
    this._wallPal = pal(this.enums.wallPalette); this._roofPal = pal(this.enums.roofPalette);
    this.stats = index.stats || {};
    this.useWorker = typeof Worker !== 'undefined' && typeof Blob !== 'undefined' && typeof DecompressionStream !== 'undefined';
    this.attribution = index.attribution || [];
  }

  tileKeyAt(x, z) { return [Math.floor((x - this.x0) / this.tileSize), Math.floor((z - this.z0) / this.tileSize)]; }
  hasTile(i, j) { return this.tiles.has(key(i, j)); }
  tileInfo(i, j) { return this.tiles.get(key(i, j)) || null; }

  /** Tiles whose square intersects the circle (x, z, radius), nearest first. */
  tilesNear(x, z, radius) {
    const S = this.tileSize, out = [];
    const i0 = Math.floor((x - radius - this.x0) / S), i1 = Math.floor((x + radius - this.x0) / S);
    const j0 = Math.floor((z - radius - this.z0) / S), j1 = Math.floor((z + radius - this.z0) / S);
    for (let j = Math.max(j0, this.bounds.jMin); j <= Math.min(j1, this.bounds.jMax); j++) {
      for (let i = Math.max(i0, this.bounds.iMin); i <= Math.min(i1, this.bounds.iMax); i++) {
        const t = this.tiles.get(key(i, j)); if (!t) continue;
        const dx = Math.max(t.x0 - x, 0, x - (t.x0 + S)), dz = Math.max(t.z0 - z, 0, z - (t.z0 + S));
        const dist = Math.hypot(dx, dz);
        if (dist <= radius) out.push({ ...t, dist });
      }
    }
    out.sort((a, b) => a.dist - b.dist);
    return out;
  }

  async preload(onProgress) {
    const pre = this.index.packs.map((p, k) => (p.preload ? k : -1)).filter((k) => k >= 0);
    let done = 0;
    await Promise.all(pre.map((k) => this._pack(k).then(() => { done++; onProgress?.(done / pre.length, 'city'); })));
  }

  /** Warm the packs around a point (no decoding). */
  prefetch(x, z, radius = 3000) {
    const packs = new Set(this.tilesNear(x, z, radius).map((t) => t.pack));
    for (const k of packs) this._pack(k).catch(() => {});
  }

  _pack(k) {
    let p = this._packs.get(k);
    if (!p) {
      const info = this.index.packs[k];
      p = fetchArrayBuffer(info.file).catch((err) => { this._packs.delete(k); throw err; });
      this._packs.set(k, p);
    }
    return p;
  }

  getTile(i, j) { const p = this._decoded.get(key(i, j)); return p && p.value !== undefined ? p.value : null; }

  loadTile(i, j) {
    const k = key(i, j);
    let p = this._decoded.get(k);
    if (p) { this._touch(k); return p; }
    const info = this.tiles.get(k);
    if (!info) return Promise.resolve(null);
    p = (async () => {
      const buf = await this._pack(info.pack);
      const bytes = new Uint8Array(buf, info.offset, info.length);
      if (this.useWorker) {
        try { return await this._decodeInWorker(bytes, info); } catch (err) { console.warn('[city] worker decode failed, using main thread', err?.message || err); this.useWorker = false; }
      }
      const raw = await inflate(bytes, 'deflate');
      return decodeTile(raw, info, this);
    })();
    p.then((v) => { p.value = v; }, (err) => { console.warn(`[city] tile ${i},${j} failed`, err); this._decoded.delete(k); });
    this._decoded.set(k, p); this._touch(k);
    return p;
  }

  /** Decode a tile blob in a (lazily created) Blob worker; typed arrays are transferred back. */
  _decodeInWorker(bytes, info) {
    if (!this._workers) {
      const src = workerSource();
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      const n = Math.max(1, Math.min(2, (globalThis.navigator?.hardwareConcurrency || 2) - 1));
      this._workers = []; this._jobs = new Map(); this._jobId = 0; this._rr = 0;
      for (let k = 0; k < n; k++) {
        const w = new Worker(url);
        w.onmessage = (e) => { const job = this._jobs.get(e.data.id); if (!job) return; this._jobs.delete(e.data.id); if (e.data.error) job.reject(new Error(e.data.error)); else job.resolve(e.data.tile); };
        w.onerror = (e) => { e.preventDefault?.(); for (const [id, job] of this._jobs) { if (job.w === w) { this._jobs.delete(id); job.reject(new Error(e.message || 'worker error')); } } };
        this._workers.push(w);
      }
      this._ctx = { hOffset: this.hOffset, hScale: this.hScale, tileSize: this.tileSize, enums: { roofShape: this.enums.roofShape }, _wallPal: this._wallPal, _roofPal: this._roofPal };
    }
    const w = this._workers[this._rr++ % this._workers.length];
    const id = ++this._jobId, copy = bytes.slice();
    return new Promise((resolve, reject) => {
      this._jobs.set(id, { resolve, reject, w });
      w.postMessage({ id, bytes: copy, info: { i: info.i, j: info.j, x0: info.x0, z0: info.z0 }, ctx: this._ctx }, [copy.buffer]);
    });
  }

  dispose() { for (const w of this._workers || []) w.terminate(); this._workers = null; }

  _touch(k) {
    const n = this._lru.indexOf(k); if (n >= 0) this._lru.splice(n, 1);
    this._lru.push(k);
    while (this._lru.length > this.maxCachedTiles) this._decoded.delete(this._lru.shift());
  }

  /** Global routable graph of drivable roads (lazy). null if absent. */
  loadRoadGraph() {
    if (this._graph) return this._graph;
    const ref = this.index.global?.roadGraph;
    if (!ref) return (this._graph = Promise.resolve(null));
    this._graph = (async () => {
      const buf = await this._pack(ref[0]);
      const raw = await inflate(new Uint8Array(buf, ref[1], ref[2]), 'deflate');
      return decodeGraph(raw, this);
    })().catch((err) => { console.warn('[city] road graph failed', err); return null; });
    return this._graph;
  }

  async lightsNear(x, z, radius) {
    const tiles = await Promise.all(this.tilesNear(x, z, radius).map((t) => this.loadTile(t.i, t.j)));
    let n = 0; const r2 = radius * radius;
    for (const t of tiles) if (t?.lights) n += t.lights.count;
    const pos = new Float32Array(n * 3), type = new Uint8Array(n); let m = 0;
    for (const t of tiles) {
      const L = t?.lights; if (!L) continue;
      for (let k = 0; k < L.count; k++) {
        const wx = t.x0 + L.xz[2 * k], wz = t.z0 + L.xz[2 * k + 1];
        if ((wx - x) ** 2 + (wz - z) ** 2 > r2) continue;
        pos[3 * m] = wx; pos[3 * m + 1] = L.y[k]; pos[3 * m + 2] = wz; type[m] = L.type[k]; m++;
      }
    }
    return { count: m, pos: pos.subarray(0, 3 * m), type: type.subarray(0, m) };
  }

  async roadsNear(x, z, radius) {
    const tiles = await Promise.all(this.tilesNear(x, z, radius).map((t) => this.loadTile(t.i, t.j)));
    const out = [], r2 = radius * radius;
    for (const t of tiles) {
      const R = t?.roads; if (!R) continue;
      const lx = x - t.x0, lz = z - t.z0;
      for (let k = 0; k < R.count; k++) {
        for (let v = R.vertStart[k]; v < R.vertStart[k + 1]; v++) {
          if ((R.xz[2 * v] - lx) ** 2 + (R.xz[2 * v + 1] - lz) ** 2 <= r2) { out.push({ tile: t, index: k }); break; }
        }
      }
    }
    return out;
  }
}

function key(i, j) { return i * 65536 + j; }

/** Collect the ArrayBuffers of all typed arrays in a decoded tile (for transfer). */
function transferList(tile) {
  const set = new Set();
  for (const layer of Object.values(tile)) {
    if (!layer || typeof layer !== 'object') continue;
    for (const v of Object.values(layer)) if (ArrayBuffer.isView(v)) set.add(v.buffer);
  }
  return [...set];
}

// Worker source = the decoder functions below (self-contained, referenced by their runtime names so bundler
// renaming stays consistent) + a message handler: { id, bytes (zlib), info, ctx } -> { id, tile } | { id, error }.
function workerSource() {
  const fns = [parseBlob, decodeXZ, decodeRuns, prefix, heights, decodeTile, transferList];
  return fns.map((f) => f.toString()).join('\n') + `
self.onmessage = async (e) => {
  const { id, bytes, info, ctx } = e.data;
  try {
    const raw = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
    const tile = ${decodeTile.name}(raw, info, ctx);
    self.postMessage({ id, tile }, ${transferList.name}(tile));
  } catch (err) { self.postMessage({ id, error: String((err && err.message) || err) }); }
};`;
}

// ---------------------------------------------------------------- decoding
function parseBlob(raw) {
  const dv = new DataView(raw);
  if (dv.getUint32(0, true) !== 0x31543241) throw new Error('city tile: bad magic'); // 'A2T1'
  const hlen = dv.getUint32(4, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 8, hlen)));
  const base = 8 + hlen;
  const A = {};
  const CT = { u8: Uint8Array, i8: Int8Array, u16: Uint16Array, i16: Int16Array, u32: Uint32Array, i32: Int32Array, f32: Float32Array, vz: Uint8Array, d16: Uint8Array };
  for (const [name, [t, off, len]] of Object.entries(header.arrays)) {
    const T = CT[t];
    A[name] = (base + off) % T.BYTES_PER_ELEMENT === 0 ? new T(raw, base + off, len) : new T(raw.slice(base + off, base + off + len * T.BYTES_PER_ELEMENT));
  }
  return { header, A };
}

/** zigzag LEB128 cm-deltas -> tile-local metres. runLen[k] vertices per run; each run restarts at the tile origin. */
function decodeXZ(bytes, runLen, nVerts) {
  const out = new Float32Array(nVerts * 2);
  let p = 0, v = 0;
  const next = () => { let r = 0, s = 0, b; do { b = bytes[p++]; r |= (b & 0x7f) << s; s += 7; } while (b & 0x80); return (r >>> 1) ^ -(r & 1); };
  for (let k = 0; k < runLen.length; k++) {
    let x = 0, z = 0;
    for (let n = 0; n < runLen[k]; n++, v++) { x += next(); z += next(); out[2 * v] = x * 0.01; out[2 * v + 1] = z * 0.01; }
  }
  return out;
}

/** Runs (rings/polylines): startBytes = zigzag LEB128 cm deltas between consecutive run starts (first: tile origin), planes = [lo bytes | hi bytes] of Int16 cm deltas
 *  (x,z interleaved) for vertices 1..n-1 of every run -> tile-local metres. */
function decodeRuns(startBytes, planes, runLen, nVerts) {
  const out = new Float32Array(nVerts * 2), nd = planes.length >> 1;
  let nRuns = 0; for (let k = 0; k < runLen.length; k++) if (runLen[k]) nRuns++;
  const start = new Int32Array(nRuns * 2);
  { let p = 0, x = 0, z = 0; const next = () => { let r = 0, s = 0, b; do { b = startBytes[p++]; r |= (b & 0x7f) << s; s += 7; } while (b & 0x80); return (r >>> 1) ^ -(r & 1); };
    for (let k = 0; k < nRuns; k++) { x += next(); z += next(); start[2 * k] = x; start[2 * k + 1] = z; } }
  let v = 0, d = 0, r = 0;
  const val = () => { const x = planes[d] | (planes[d + nd] << 8); d++; return (x << 16) >> 16; };
  for (let k = 0; k < runLen.length; k++) {
    const n = runLen[k]; if (!n) continue;
    let x = start[2 * r], z = start[2 * r + 1]; r++;
    out[2 * v] = x * 0.01; out[2 * v + 1] = z * 0.01; v++;
    for (let m = 1; m < n; m++, v++) { x += val(); z += val(); out[2 * v] = x * 0.01; out[2 * v + 1] = z * 0.01; }
  }
  return out;
}

function prefix(lens) { const o = new Uint32Array(lens.length + 1); for (let k = 0; k < lens.length; k++) o[k + 1] = o[k] + lens[k]; return o; }
function heights(u16, off, scale) { const o = new Float32Array(u16.length); for (let k = 0; k < u16.length; k++) o[k] = off + scale * u16[k]; return o; }

function decodeTile(raw, info, city) {
  const { header, A } = parseBlob(raw);
  const S = header.strings || [], ho = city.hOffset, hs = city.hScale;
  const tile = { i: info.i, j: info.j, x0: info.x0, z0: info.z0, size: city.tileSize, counts: header.counts, strings: S };
  if (A['b.rings']) {
    const n = A['b.rings'].length;
    const ringStart = prefix(A['b.rings']), vertStart = prefix(A['b.ringLen']);
    const nv = vertStart[vertStart.length - 1];
    const ground = heights(A['b.ground'], ho, hs);
    const base = new Float32Array(n), top = new Float32Array(n), eave = new Float32Array(n), roofDir = new Float32Array(n);
    const wallColor = new Uint8Array(n * 3), roofColor = new Uint8Array(n * 3);
    const skill = city.enums.roofShape ? city.enums.roofShape.indexOf('skillion') : 5;
    for (let k = 0; k < n; k++) {
      base[k] = ground[k] + hs * A['b.base'][k];
      top[k] = ground[k] + hs * A['b.top'][k];
      eave[k] = top[k] - hs * A['b.eave'][k];
      roofDir[k] = A['b.roof'][k] === skill ? (A['b.roofDir'][k] / 256) * 2 * Math.PI : (A['b.roofDir'][k] / 256) * Math.PI;
      const w = A['b.wallPal'][k] * 3, r = A['b.roofPal'][k] * 3;
      wallColor[3 * k] = city._wallPal[w]; wallColor[3 * k + 1] = city._wallPal[w + 1]; wallColor[3 * k + 2] = city._wallPal[w + 2];
      roofColor[3 * k] = city._roofPal[r]; roofColor[3 * k + 1] = city._roofPal[r + 1]; roofColor[3 * k + 2] = city._roofPal[r + 2];
    }
    const parent = new Int32Array(n).fill(-1);
    if (A['b.parent']) parent.set(A['b.parent']);
    const names = new Map();
    if (A['b.nameIdx']) for (let k = 0; k < A['b.nameIdx'].length; k++) names.set(A['b.nameIdx'][k], S[A['b.nameStr'][k]]);
    tile.buildings = {
      count: n, ringStart, vertStart, xz: decodeRuns(A['b.start'], A['b.xz'], A['b.ringLen'], nv), edge: A['b.edge'],
      ground, base, eave, top, roofShape: A['b.roof'], roofDir, cls: A['b.cls'], style: A['b.style'], levels: A['b.levels'],
      flags: A['b.flags'], lod: A['b.lod'], wallColor, roofColor, parent, names,
    };
  }
  const polylines = (p, extra) => {
    if (!A[p + '.len']) return null;
    const vertStart = prefix(A[p + '.len']);
    const o = { count: A[p + '.len'].length, vertStart, xz: decodeRuns(A[p + '.start'], A[p + '.xz'], A[p + '.len'], vertStart[vertStart.length - 1]),
      y: heights(A[p + '.y'], ho, hs), cls: A[p + '.cls'], flags: A[p + '.flags'], layer: A[p + '.layer'] };
    if (A[p + '.name']) o.name = A[p + '.name'];
    extra?.(o);
    return o;
  };
  tile.roads = polylines('r', (o) => {
    o.lanes = A['r.lanes'];
    o.width = new Float32Array(o.count); for (let k = 0; k < o.count; k++) o.width[k] = A['r.width'][k] * 0.25;
    o.edge = A['r.edge'] || null;
  });
  tile.rails = polylines('rl');
  if (A['a.rings']) {
    const vertStart = prefix(A['a.ringLen']);
    tile.areas = { count: A['a.rings'].length, ringStart: prefix(A['a.rings']), vertStart,
      xz: decodeRuns(A['a.start'], A['a.xz'], A['a.ringLen'], vertStart[vertStart.length - 1]), cls: A['a.cls'], y: heights(A['a.y'], ho, hs) };
  }
  if (A['t.xz']) {
    const n = A['t.h'].length, h = new Float32Array(n), r = new Float32Array(n);
    for (let k = 0; k < n; k++) { h[k] = A['t.h'][k] * 0.25; r[k] = A['t.r'][k] * 0.1; }
    tile.trees = { count: n, xz: decodeXZ(A['t.xz'], [n], n), y: heights(A['t.y'], ho, hs), height: h, radius: r, type: A['t.type'] };
  }
  if (A['l.xz']) {
    const n = A['l.type'].length;
    tile.lights = { count: n, xz: decodeXZ(A['l.xz'], [n], n), y: heights(A['l.y'], ho, hs), type: A['l.type'] };
  }
  return tile;
}

function decodeGraph(raw, city) {
  // 'A2G2' | u32 nNodes | u32 nEdges | u32 nPts | u32 xzBytes | nodes: f32 x,y,z * nNodes
  // | edges (20 B): u32 a, u32 b, u32 ptStart, u8 cls, u8 flags, u8 lanes, u8 width*4, f32 length
  // | pts xz: zigzag LEB128 cm varints (each edge restarts absolute world cm, then deltas) | pad to 2 | pts y: u16 (h = -100 + 0.02 u)
  const dv = new DataView(raw);
  if (dv.getUint32(0, true) !== 0x32473241) throw new Error('road graph: bad magic');
  const nN = dv.getUint32(4, true), nE = dv.getUint32(8, true), nP = dv.getUint32(12, true), xzBytes = dv.getUint32(16, true);
  let o = 20;
  const nodes = new Float32Array(raw.slice(o, o + nN * 12)); o += nN * 12;
  const ea = new Uint32Array(nE), eb = new Uint32Array(nE), ep = new Uint32Array(nE + 1), cls = new Uint8Array(nE), flags = new Uint8Array(nE),
    lanes = new Uint8Array(nE), width = new Float32Array(nE), length = new Float32Array(nE);
  for (let k = 0; k < nE; k++, o += 20) {
    ea[k] = dv.getUint32(o, true); eb[k] = dv.getUint32(o + 4, true); ep[k] = dv.getUint32(o + 8, true);
    cls[k] = dv.getUint8(o + 12); flags[k] = dv.getUint8(o + 13); lanes[k] = dv.getUint8(o + 14); width[k] = dv.getUint8(o + 15) * 0.25;
    length[k] = dv.getFloat32(o + 16, true);
  }
  ep[nE] = nP;
  const runs = new Uint32Array(nE); for (let k = 0; k < nE; k++) runs[k] = ep[k + 1] - ep[k];
  const xz = decodeXZ(new Uint8Array(raw, o, xzBytes), runs, nP); o += xzBytes; o += o & 1;
  const yq = new Uint16Array(raw.slice(o, o + nP * 2));
  const pts = new Float32Array(nP * 3);
  for (let k = 0; k < nP; k++) { pts[3 * k] = xz[2 * k]; pts[3 * k + 1] = city.hOffset + city.hScale * yq[k]; pts[3 * k + 2] = xz[2 * k + 1]; }
  // adjacency (CSR): outgoing edges per node respecting one-way flags (1 = oneway along a->b, 2 = oneway b->a)
  const deg = new Uint32Array(nN + 1);
  for (let k = 0; k < nE; k++) { if (!(flags[k] & 2)) deg[ea[k] + 1]++; if (!(flags[k] & 1)) deg[eb[k] + 1]++; }
  for (let k = 0; k < nN; k++) deg[k + 1] += deg[k];
  const adj = new Int32Array(deg[nN]), fill = deg.slice(0, nN);
  for (let k = 0; k < nE; k++) { if (!(flags[k] & 2)) adj[fill[ea[k]]++] = k; if (!(flags[k] & 1)) adj[fill[eb[k]]++] = ~k; }
  return { nodeCount: nN, edgeCount: nE, nodes, edgeA: ea, edgeB: eb, ptStart: ep, pts, cls, flags, lanes, width, length,
    adjStart: deg, adj, roadClass: city.enums.roadClass };
}
