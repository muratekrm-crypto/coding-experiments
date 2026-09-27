// World data loader (Agent A). Loads the baked files listed in data/manifest.json and returns the
// `engine.data` object described in ARCHITECTURE.md §7. Every field may be missing (file absent or
// failed to decode) — consumers must fall back. Never throws; returns null only without a manifest.
//
//   import { loadWorldData } from './data/index.js';
//   engine.data = await loadWorldData(engine, (fraction, label) => ...);
import { fetchArrayBuffer, fetchJSON, nextFrame } from '../core/net.js';
import { decodeRaster, decodeTable } from './codec.js';
import { LANDCLASS } from './enums.js';

export * from './enums.js';

const DATA_DIR = 'data/';

/**
 * Load all baked world data.
 * @param {object} engine  (unused except for engine.params.data === '0' to skip loading)
 * @param {(fraction:number, label:string)=>void} [onProgress]
 * @returns {Promise<object|null>} WorldData
 */
export async function loadWorldData(engine, onProgress) {
  const progress = (f, label) => { try { onProgress?.(Math.max(0, Math.min(1, f)), label); } catch { /* ignore */ } };
  if (engine?.params?.data === '0') { progress(1, 'no data'); return null; }
  let manifest;
  try {
    manifest = await fetchJSON(DATA_DIR + 'manifest.json');
  } catch (err) {
    console.warn('[data] no data/manifest.json — running without baked world data', err?.message || err);
    progress(1, 'no data');
    return null;
  }
  const files = manifest.files || {};
  const keys = Object.keys(files);
  const totalBytes = keys.reduce((a, k) => a + (files[k].bytes || 0), 0) || 1;
  const loaded = Object.fromEntries(keys.map((k) => [k, 0]));
  let decodeDone = 0;
  const report = (label) => {
    const b = keys.reduce((a, k) => a + loaded[k], 0);
    // 85% of the bar for bytes, 15% for decoding
    progress(0.85 * (b / totalBytes) + 0.15 * (decodeDone / Math.max(1, keys.length)), label);
  };

  const data = { manifest };
  const t0 = performance.now();
  const warn = (k, err) => console.warn(`[data] ${k} failed:`, err?.message || err);

  // Fetch everything in parallel (the browser caps concurrent connections), decode as they arrive.
  const fetchOne = async (k) => {
    const f = files[k];
    const buf = await fetchArrayBuffer(f.path, (l) => { loaded[k] = l; report(`${f.label || k}`); });
    loaded[k] = f.bytes || buf.byteLength;
    return buf;
  };
  const tasks = keys.map(async (k) => {
    try {
      const buf = await fetchOne(k);
      await decodeInto(data, k, buf, files[k]);
    } catch (err) { warn(k, err); }
    decodeDone++;
    report(k);
  });
  await Promise.all(tasks);

  finalize(data);
  const secs = ((performance.now() - t0) / 1000).toFixed(1);
  console.info(`[data] ${keys.length} files, ${(totalBytes / 1048576).toFixed(1)} MB loaded + decoded in ${secs} s`);
  data.loadSeconds = Number(secs);
  progress(1, 'data ready');
  return data;
}

async function decodeInto(data, key, buf, meta) {
  switch (key) {
    case 'terrainInner': (data.terrain ??= {}).inner = strip(await decodeRaster(buf)); break;
    case 'terrainOuter': (data.terrain ??= {}).outer = strip(await decodeRaster(buf)); break;
    case 'sdfInner': (data.waterSdf ??= {}).inner = strip(await decodeRaster(buf)); break;
    case 'sdfOuter': (data.waterSdf ??= {}).outer = strip(await decodeRaster(buf)); break;
    case 'landclassInner': (data.landclass ??= {}).inner = strip(await decodeRaster(buf)); break;
    case 'landclassOuter': (data.landclass ??= {}).outer = strip(await decodeRaster(buf)); break;
    case 'imageryInner': (data.imagery ??= {}).inner = { image: await toBitmap(buf, meta), ...bounds(meta) }; break;
    case 'imageryOuter': (data.imagery ??= {}).outer = { image: await toBitmap(buf, meta), ...bounds(meta) }; break;
    case 'buildings': data.buildings = buildBuildings(await decodeTable(buf)); break;
    case 'roads': data.roads = buildRoads(await decodeTable(buf)); break;
    case 'trees': data.trees = buildTrees(await decodeTable(buf)); break;
    case 'features': {
      const j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf)));
      for (const k of ['airport', 'landmarks', 'piers', 'places']) if (j[k]) data[k] = j[k];
      break;
    }
    default: {
      // unknown extra file: JSON goes to data.extra[key], binaries are ignored
      if (meta.path?.endsWith('.json')) (data.extra ??= {})[key] = JSON.parse(new TextDecoder().decode(new Uint8Array(buf)));
    }
  }
  await nextFrame();
}

const strip = (r) => ({ cols: r.cols, rows: r.rows, minX: r.minX, minZ: r.minZ, maxX: r.maxX, maxZ: r.maxZ, data: r.data });
const bounds = (m) => ({ minX: m.minX, minZ: m.minZ, maxX: m.maxX, maxZ: m.maxZ });

async function toBitmap(buf, meta) {
  const blob = new Blob([buf], { type: meta.mime || 'image/jpeg' });
  return createImageBitmap(blob, { imageOrientation: 'from-image', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}

// ------------------------------------------------------------------------------------ grids
/** Build a uniform grid index over item centers (counting sort). */
export function buildGrid(cx, cz, count, g) {
  const { cellSize, cols, rows, minX, minZ } = g;
  const cellOf = new Uint32Array(count);
  const counts = new Uint32Array(cols * rows + 1);
  for (let i = 0; i < count; i++) {
    let c = Math.floor((cx[i] - minX) / cellSize), r = Math.floor((cz[i] - minZ) / cellSize);
    c = c < 0 ? 0 : c >= cols ? cols - 1 : c;
    r = r < 0 ? 0 : r >= rows ? rows - 1 : r;
    const cell = r * cols + c;
    cellOf[i] = cell;
    counts[cell + 1]++;
  }
  const start = new Uint32Array(cols * rows + 1);
  for (let k = 0; k < cols * rows; k++) start[k + 1] = start[k] + counts[k + 1];
  const fill = start.slice(0, cols * rows);
  const items = new Uint32Array(count);
  for (let i = 0; i < count; i++) items[fill[cellOf[i]]++] = i;
  return { cellSize, cols, rows, minX, minZ, start, items };
}

function gridParams(h) {
  return h.grid || { cellSize: 250, cols: 144, rows: 144, minX: -18000, minZ: -18000 };
}

// ------------------------------------------------------------------------------------ buildings
function buildBuildings({ header: h, columns: c }) {
  const count = h.count;
  const ringCount = new Uint16Array(count);
  const ringStart = new Uint32Array(count);
  let tot = 0;
  for (let i = 0; i < count; i++) { ringCount[i] = c.ringCount[i]; ringStart[i] = tot; tot += ringCount[i]; }
  const verts = new Float32Array(2 * tot);
  for (let v = 0; v < tot; v++) { verts[2 * v] = c.vx[v]; verts[2 * v + 1] = c.vz[v]; }
  const cx = new Float32Array(count), cz = new Float32Array(count), radius = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const s = ringStart[i], n = ringCount[i];
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let k = 0; k < n; k++) {
      const x = verts[2 * (s + k)], z = verts[2 * (s + k) + 1];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    let r2 = 0;
    for (let k = 0; k < n; k++) {
      const dx = verts[2 * (s + k)] - mx, dz = verts[2 * (s + k) + 1] - mz;
      const d = dx * dx + dz * dz; if (d > r2) r2 = d;
    }
    cx[i] = mx; cz[i] = mz; radius[i] = Math.sqrt(r2);
  }
  const u8 = (a, n) => (a && a.length >= n ? a : new Uint8Array(n));
  const f32 = (a) => (a && a.length >= count ? a : new Float32Array(count));
  const name = new Int32Array(count);
  if (c.name) for (let i = 0; i < count; i++) name[i] = c.name[i]; else name.fill(-1);
  const B = {
    count, ringStart, ringCount, verts,
    height: f32(c.height), minHeight: f32(c.minHeight), roofHeight: f32(c.roofHeight),
    roofShape: u8(c.roofShape, count), baseY: f32(c.baseY), cls: u8(c.cls, count), levels: u8(c.levels, count),
    roofColor: u8(c.roofColor, 3 * count), wallColor: u8(c.wallColor, 3 * count), flags: u8(c.flags, count),
    cx, cz, radius, name, names: h.names || [],
  };
  B.grid = buildGrid(cx, cz, count, gridParams(h));
  return B;
}

// ------------------------------------------------------------------------------------ roads
function buildRoads({ header: h, columns: c }) {
  const count = h.count;
  const npts = new Uint16Array(count), start = new Uint32Array(count);
  let tot = 0;
  for (let i = 0; i < count; i++) { npts[i] = c.npts[i]; start[i] = tot; tot += npts[i]; }
  const pts = new Float32Array(3 * tot);
  for (let p = 0; p < tot; p++) { pts[3 * p] = c.px[p]; pts[3 * p + 1] = c.py[p]; pts[3 * p + 2] = c.pz[p]; }
  const cx = new Float32Array(count), cz = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let k = 0; k < npts[i]; k++) {
      const x = pts[3 * (start[i] + k)], z = pts[3 * (start[i] + k) + 2];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    cx[i] = (x0 + x1) / 2; cz[i] = (z0 + z1) / 2;
  }
  const name = new Int32Array(count);
  if (c.name) for (let i = 0; i < count; i++) name[i] = c.name[i]; else name.fill(-1);
  const R = {
    count, start, npts, pts, cls: c.cls, width: c.width, lanes: c.lanes || new Uint8Array(count), flags: c.flags,
    name, names: h.names || [], cx, cz,
  };
  // Roads are long: index each road in the cell of its center AND every cell its points touch.
  R.grid = buildLineGrid(R, gridParams(h));
  return R;
}

function buildLineGrid(R, g) {
  const { cellSize, cols, rows, minX, minZ } = g;
  const cellsOf = [];
  const counts = new Uint32Array(cols * rows + 1);
  const seen = new Set();
  for (let i = 0; i < R.count; i++) {
    seen.clear();
    const s = R.start[i];
    for (let k = 0; k < R.npts[i]; k++) {
      let c = Math.floor((R.pts[3 * (s + k)] - minX) / cellSize), r = Math.floor((R.pts[3 * (s + k) + 2] - minZ) / cellSize);
      c = c < 0 ? 0 : c >= cols ? cols - 1 : c; r = r < 0 ? 0 : r >= rows ? rows - 1 : r;
      seen.add(r * cols + c);
    }
    const arr = [...seen];
    cellsOf.push(arr);
    for (const cell of arr) counts[cell + 1]++;
  }
  const start = new Uint32Array(cols * rows + 1);
  for (let k = 0; k < cols * rows; k++) start[k + 1] = start[k] + counts[k + 1];
  const fill = start.slice(0, cols * rows);
  const items = new Uint32Array(start[cols * rows]);
  for (let i = 0; i < R.count; i++) for (const cell of cellsOf[i]) items[fill[cell]++] = i;
  return { cellSize, cols, rows, minX, minZ, start, items };
}

// ------------------------------------------------------------------------------------ trees
function buildTrees({ header: h, columns: c }) {
  const count = h.count;
  const T = { count, x: c.x, y: c.y, z: c.z, height: c.height, type: c.type };
  T.grid = buildGrid(c.x, c.z, count, gridParams(h));
  return T;
}

// ------------------------------------------------------------------------------------ samplers
function rasterSampler(r, bilinear = true) {
  if (!r) return null;
  const { cols, rows, minX, minZ, maxX, maxZ, data } = r;
  const sx = cols / (maxX - minX), sz = rows / (maxZ - minZ);
  const inside = (x, z) => x >= minX && x <= maxX && z >= minZ && z <= maxZ;
  if (!bilinear) {
    return {
      inside,
      sample(x, z) {
        let c = Math.floor((x - minX) * sx), rr = Math.floor((z - minZ) * sz);
        c = c < 0 ? 0 : c >= cols ? cols - 1 : c; rr = rr < 0 ? 0 : rr >= rows ? rows - 1 : rr;
        return data[rr * cols + c];
      },
    };
  }
  return {
    inside,
    sample(x, z) {
      let fx = (x - minX) * sx - 0.5, fz = (z - minZ) * sz - 0.5;
      fx = fx < 0 ? 0 : fx > cols - 1 ? cols - 1 : fx;
      fz = fz < 0 ? 0 : fz > rows - 1 ? rows - 1 : fz;
      const c0 = Math.floor(fx), r0 = Math.floor(fz);
      const c1 = c0 + 1 < cols ? c0 + 1 : c0, r1 = r0 + 1 < rows ? r0 + 1 : r0;
      const tx = fx - c0, tz = fz - r0;
      const a = data[r0 * cols + c0], b = data[r0 * cols + c1], c = data[r1 * cols + c0], d = data[r1 * cols + c1];
      return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
    },
  };
}

function finalize(data) {
  const hi = rasterSampler(data.terrain?.inner), ho = rasterSampler(data.terrain?.outer);
  const si = rasterSampler(data.waterSdf?.inner), so = rasterSampler(data.waterSdf?.outer);
  const ci = rasterSampler(data.landclass?.inner, false), co = rasterSampler(data.landclass?.outer, false);
  /** Terrain height (m MSL): inner if inside, else outer, else 0. */
  data.sampleHeight = (x, z) => (hi && hi.inside(x, z) ? hi.sample(x, z) : ho && ho.inside(x, z) ? ho.sample(x, z) : 0);
  /** Signed distance to the coastline in meters (+ land, − water). Open ocean beyond the data. */
  data.sampleSdf = (x, z) => (si && si.inside(x, z) ? si.sample(x, z) : so && so.inside(x, z) ? so.sample(x, z) : -10000);
  /** LANDCLASS at (x, z) (nearest texel). */
  data.sampleClass = (x, z) => (ci && ci.inside(x, z) ? ci.sample(x, z) : co && co.inside(x, z) ? co.sample(x, z) : LANDCLASS.WATER);
}
