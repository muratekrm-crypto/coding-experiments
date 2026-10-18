// Loads the data agent's buildings / roads / landcover through its loaders in src/data/ and
// normalises them (see ./data.js). Every source is optional: missing modules or files degrade to
// "no buildings" / "no roads" / "no trees" without throwing.
//
// Heavy decoding runs off the main thread in ./sourceWorker.js (buildings.bin → prepared arrays;
// landcover PNGs → RGBA rasters), with a main-thread fallback when workers are unavailable.
import { prepareBuildings, markSolidStructures } from './data.js';
import { normalizeBuildings, normalizeRoads } from './normalize.js';

export { normalizeBuildings, normalizeRoads };

// LITERAL dynamic imports: Vite rewrites and bundles these in dev, in production/artifact builds and
// in Vitest, and Node resolves them natively. (An optional-chained `import.meta.glob?.()` is NOT
// transformed by Vite — the production build then shipped without any city data.) Each module
// loads in isolation: a broken data module only disables its own source.
const DATA_MODULES = {
  buildings: () => import('../../data/buildings.js'),
  roads: () => import('../../data/roads.js'),
  landcover: () => import('../../data/landcover.js'),
};
const DATA_PATHS = { buildings: '../../data/buildings.js', roads: '../../data/roads.js', landcover: '../../data/landcover.js' };

async function importModule(key) {
  try {
    return await DATA_MODULES[key]();
  } catch (err) {
    console.warn(`[city] ${DATA_PATHS[key]} failed to load`, err);
  }
  // dev only: the module may have been fixed/created since the server cached the failure
  if (import.meta.env?.DEV) {
    try {
      return await import(/* @vite-ignore */ `${new URL(DATA_PATHS[key], import.meta.url).href}?t=${Date.now()}`);
    } catch {
      return null;
    }
  }
  return null;
}

/** Finds the loader function of a data module (named export or default). */
function findLoader(mod, names) {
  if (!mod) return null;
  for (const n of names) if (typeof mod[n] === 'function') return mod[n];
  if (typeof mod.default === 'function') return mod.default;
  return null;
}

/**
 * Runs one decode job in a fresh source worker. Resolves with the worker's reply, or null when
 * workers are unavailable / the worker fails (the caller then decodes on the main thread).
 */
function runSourceWorker(msg, transfer) {
  if (typeof Worker === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    let w;
    try {
      w = new Worker(new URL('./sourceWorker.js', import.meta.url), { type: 'module' });
    } catch {
      resolve(null);
      return;
    }
    const done = (v) => {
      w.terminate();
      resolve(v);
    };
    w.onmessage = (e) => done(e.data && !e.data.error ? e.data : (console.warn('[city] source worker:', e.data?.error), null));
    w.onerror = (e) => {
      e.preventDefault?.();
      done(null);
    };
    w.postMessage(msg, transfer);
  });
}

const LANDCOVER_FILES = ['landcover.png', 'landcover-hi.png'];

/**
 * Loads all city sources. `onProgress(label, f)`.
 * @returns {Promise<{buildings:object|null, roads:object|null, roadsRaw:any, landcover:object|null, landcoverHi:object|null, timings:object}>}
 */
export async function loadSources(ctx, { onProgress } = {}) {
  const [bm, rm, lm] = await Promise.all([importModule('buildings'), importModule('roads'), importModule('landcover')]);
  let done = 0;
  const tick = (label) => onProgress?.(label, ++done / 3);
  const safe = async (label, fn) => {
    try {
      const r = await fn();
      tick(label);
      return r;
    } catch (err) {
      console.warn(`[city] ${label} unavailable:`, err?.message ?? err);
      tick(label);
      return null;
    }
  };
  const loadB = findLoader(bm, ['loadBuildings', 'load']);
  const loadR = findLoader(rm, ['loadRoads', 'load']);
  const loadL = findLoader(lm, ['loadLandcover', 'load']);
  const createL = typeof lm?.createLandcover === 'function' ? lm.createLandcover : null;
  // loaders decode an ArrayBuffer (src/data/*.js); fetch through ctx.data (artifact-safe)
  const bin = (name) => (ctx.data?.binary ? ctx.data.binary(name) : Promise.reject(new Error('no ctx.data')));
  // main-thread CPU (ms) spent decoding — reported in timings.mainThreadCpu by index.js
  const timings = { decodeMain: 0 };
  const mainThread = async (key, fn) => {
    const t = performance.now();
    const r = await fn();
    const ms = Math.round(performance.now() - t);
    timings[key] = (timings[key] ?? 0) + ms;
    timings.decodeMain += ms;
    return r;
  };

  // buildings: decode + normalise + prepare in a worker (≈ 0.1–1 s of CPU kept off the main thread)
  let preparedBuildings = null;
  const buildingsP = loadB
    ? safe('buildings', async () => {
        const buffer = await bin('buildings.bin');
        const t = performance.now();
        const copy = buffer.slice(0); // keep the original for the main-thread fallback
        const res = await runSourceWorker({ kind: 'buildings', buffer: copy }, [copy]);
        timings.decodeBuildingsWorker = Math.round(performance.now() - t);
        if (res?.B) {
          preparedBuildings = res.B;
          return null;
        }
        return mainThread('decodeBuildings', () => loadB(buffer));
      })
    : null;
  const roadsP = loadR ? safe('roads', async () => mainThread('decodeRoads', async () => loadR(await bin('roads.bin')))) : null;
  // landcover: both PNGs inflated + unfiltered in ONE worker (≈ 0.6 s of CPU and two 20–30 MB
  // RGBA buffers that never touch the main thread except as the transferred result)
  const landcoverP = loadL
    ? safe('landcover', async () => {
        const files = await Promise.all(LANDCOVER_FILES.map((f) => bin(f).catch(() => null)));
        const pngs = files.map((buffer, i) => (buffer ? { name: LANDCOVER_FILES[i], buffer } : null)).filter(Boolean);
        if (!pngs.length) return [null, null];
        const t = performance.now();
        const copies = pngs.map((p) => ({ name: p.name, buffer: p.buffer.slice(0) }));
        const res = createL ? await runSourceWorker({ kind: 'landcover', pngs: copies }, copies.map((p) => p.buffer)) : null;
        timings.decodeLandcoverWorker = Math.round(performance.now() - t);
        const out = [];
        for (const name of LANDCOVER_FILES) {
          const r = res?.rasters?.find((x) => x.name === name);
          const p = pngs.find((x) => x.name === name);
          if (r) out.push(await mainThread('wrapLandcover', () => createL({ width: r.width, height: r.height, data: r.data, bounds: r.bounds, meta: r.meta })));
          else if (p) out.push(await mainThread('decodeLandcover', () => loadL(p.buffer).catch(() => null)));
          else out.push(null);
        }
        return out;
      })
    : null;
  const [bRaw, rRaw, lcs] = await Promise.all([buildingsP, roadsP, landcoverP]);
  const [lc, lcHi] = lcs ?? [null, null];
  let t = performance.now();
  let buildings = preparedBuildings;
  if (!buildings) {
    buildings = normalizeBuildings(bRaw);
    if (buildings) {
      prepareBuildings(buildings);
      markSolidStructures(buildings);
    }
    timings.prepareBuildings = Math.round(performance.now() - t);
  }
  t = performance.now();
  const roads = normalizeRoads(rRaw);
  timings.prepareRoads = Math.round(performance.now() - t);
  return { buildings, roads, roadsRaw: rRaw, landcover: lc, landcoverHi: lcHi, timings };
}
